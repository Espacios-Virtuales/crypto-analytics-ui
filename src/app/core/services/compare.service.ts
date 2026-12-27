import { Injectable, inject } from '@angular/core';
import { Observable, combineLatest, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

import { LatestService } from './latest.service';
import { CompareRow, CompareVm } from '../models/compare.model';
import { confidenceLevel } from '../../shared/utils/signal-reading.utils';
import { buildTechnicalReading } from '../../shared/utils/technical-reading.utils';

@Injectable({ providedIn: 'root' })
export class CompareService {
  private readonly latestService = inject(LatestService);

  getCompare(
    assets: string[],
    timeframe: string,
    horizon: string
  ): Observable<CompareVm> {
    const normalizedAssets = this.normalizeAssets(assets);

    if (!normalizedAssets.length) {
      return of({
        rows: [],
        meta: {
          timeframe,
          horizon,
          count: 0,
        },
      });
    }

    return combineLatest(
      normalizedAssets.map((asset) => this.getCompareRow(asset, timeframe, horizon))
    ).pipe(
      map((rows) => ({
        rows: this.sortRows(rows),
        meta: {
          timeframe,
          horizon,
          count: rows.length,
        },
      }))
    );
  }

  private getCompareRow(
    asset: string,
    timeframe: string,
    horizon: string
  ): Observable<CompareRow> {
    const safe = <T>(request: Observable<T>) => request.pipe(
      map(data => ({ data, state: 'valid' as const })),
      catchError((error) => of({ data: null, state: error?.status === 404 ? 'empty' as const : 'error' as const }))
    );
    const finite = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) ? value : null;
    return combineLatest({
      price: safe(this.latestService.getPrice({asset, timeframe})),
      prediction: safe(this.latestService.getPrediction({asset, timeframe, horizon})),
      feature: safe(this.latestService.getFeature({asset, timeframe})),
    }).pipe(map(({price, prediction, feature}) => {
      const currentPrice = finite(price.data?.data?.close);
      const predictedPrice = finite(prediction.data?.data?.y_hat);
      const confidence = finite(prediction.data?.data?.confidence);
      const rsi = finite(feature.data?.data?.rsi), macd = finite(feature.data?.data?.macd), volatility = finite(feature.data?.data?.volatility);
      // A global quote is not evidence of the instrument's quote. Keep derived signals unavailable.
      const technical = buildTechnicalReading(rsi, macd, volatility);
      const states = [price.state, prediction.state, feature.state];
      const available = [currentPrice, predictedPrice, rsi, macd, volatility].some(value => value !== null);
      const status = available ? 'partial' : states.includes('error') ? 'error' : 'empty';
      const issues = [
        price.state === 'error' ? 'Error de precio' : price.state === 'empty' || currentPrice === null ? 'Sin precio' : null,
        prediction.state === 'error' ? 'Error de predicción' : prediction.state === 'empty' || predictedPrice === null ? 'Sin predicción' : null,
        feature.state === 'error' ? 'Error de indicadores' : feature.state === 'empty' || rsi === null || macd === null || volatility === null ? 'Indicadores incompletos' : null,
        currentPrice !== null && predictedPrice !== null ? 'Unidades no verificadas o incompatibles' : null,
      ].filter((item): item is string => item !== null);
      return {
        asset, timeframe, horizon, status, issues, price: currentPrice, prediction: predictedPrice,
        expectedReturn: null, confidence,
        confidenceLevel: confidence === null ? null : confidenceLevel(confidence),
        rsi, rsiContext: technical.rsiContext, macd, macdContext: technical.macdContext,
        volatility, volatilityLevel: volatility === null ? null : technical.volatilityLevel,
        signal: null, signalStrength: null,
        asof_ts_utc: price.data?.meta?.asof_ts_utc ?? prediction.data?.meta?.asof_ts_utc ?? feature.data?.meta?.asof_ts_utc ?? null,
      } satisfies CompareRow;
    }));
  }

  private sortRows(rows: CompareRow[]): CompareRow[] {
    return [...rows].sort((a, b) => {
      const confidenceA = a.confidence ?? -1;
      const confidenceB = b.confidence ?? -1;

      if (confidenceB !== confidenceA) {
        return confidenceB - confidenceA;
      }

      return (b.signalStrength ?? -1) - (a.signalStrength ?? -1);
    });
  }

  private normalizeAssets(assets: string[]): string[] {
    return [...new Set(assets.filter(Boolean))].slice(0, 6);
  }
}
