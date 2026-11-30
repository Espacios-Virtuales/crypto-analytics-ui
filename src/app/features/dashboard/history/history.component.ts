import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { combineLatest, defer, EMPTY } from 'rxjs';
import { catchError, filter, finalize, map, shareReplay, startWith, switchMap, tap } from 'rxjs/operators';

import { AssetsService } from '../../../core/services/assets.service';
import { AssetInfo } from '../../../core/models/assets.model';
import { HistoryService } from '../../../core/services/history.service';
import {
  FeaturesHistoryQuery,
  HistoryQuery,
  PredictionsHistoryQuery,
} from '../../../core/models/history.model';
import {
  LineChartComponent,
  LineChartPoint,
} from '../../../shared/components/line-chart/line-chart.component';
import { HISTORY_LIMIT_OPTIONS } from '../../../shared/constants/market-options';

type DisplayQuoteOption = 'USD' | 'CLP';

type HistoryFormValue = {
  asset: string;
  timeframe: string;
  horizon: string;
  limit: number;
  displayQuote: DisplayQuoteOption;
};

type PriceRow = {
  ts_utc: string;
  close: number;
};

type FeatureRow = {
  ts_utc: string;
  rsi: number;
  macd: number;
};

type PredictionRow = {
  ts_utc: string;
  y_hat: number;
};

type PricesResponse = {
  meta: {
    asset: string;
    timeframe: string;
  };
  data: PriceRow[];
};

type FeaturesResponse = {
  meta: {
    asset: string;
    timeframe: string;
  };
  data: FeatureRow[];
};

type PredictionsResponse = {
  meta: {
    asset: string;
    timeframe: string;
    horizon: string;
  };
  data: PredictionRow[];
};

type HistoryVm = {
  prices: PricesResponse;
  features: FeaturesResponse;
  predictions: PredictionsResponse;
};

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LineChartComponent],
  templateUrl: './history.component.html',
  styleUrl: './history.component.scss',
})
export class HistoryComponent {
  private readonly fb = inject(FormBuilder);
  private readonly assetsService = inject(AssetsService);
  private readonly historyService = inject(HistoryService);

  // Stub temporal para piloto. Luego reemplazar por contrato FX real.
  readonly fxRateUsdClp = 950;
  readonly historyLimitOptions = HISTORY_LIMIT_OPTIONS;
  readonly historyLoading = signal(true);
  readonly historyError = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    asset: this.fb.nonNullable.control<string>(''),
    timeframe: this.fb.nonNullable.control<string>(''),
    horizon: this.fb.nonNullable.control<string>(''),
    limit: this.fb.nonNullable.control<number>(25),
    displayQuote: this.fb.nonNullable.control<DisplayQuoteOption>('USD'),
  });

  readonly assets$ = this.assetsService.list().pipe(
    tap((assets: AssetInfo[]) => {
      if (!assets.length) return;

      const selected = this.resolveSelection(assets, this.form.getRawValue());

      this.patchSelection(selected);
    }),
    shareReplay(1)
  );

  readonly selectedMarketOptions$ = combineLatest([
    this.assets$,
    this.form.controls.asset.valueChanges.pipe(
      startWith(this.form.controls.asset.value)
    ),
  ]).pipe(
    map(([assets, asset]) => {
      const selected = this.resolveSelection(assets, {
        ...this.form.getRawValue(),
        asset,
      });

      return selected;
    }),
    tap((selected) => {
      const currentTimeframe = this.form.controls.timeframe.value;
      const currentHorizon = this.form.controls.horizon.value;

      const nextTimeframe = selected.timeframes.includes(currentTimeframe)
        ? currentTimeframe
        : (selected.timeframes[0] ?? '');

      const nextHorizon = selected.horizons.includes(currentHorizon)
        ? currentHorizon
        : (selected.horizons[0] ?? '');

      this.patchSelection({
        asset: this.form.controls.asset.value,
        timeframe: nextTimeframe,
        horizon: nextHorizon,
      });
    }),
    shareReplay(1)
  );

  readonly vm$ = defer(() => this.form.valueChanges.pipe(
    startWith(this.form.getRawValue())
  )).pipe(
    map((value) => this.normalizeFormValue(value as HistoryFormValue)),
    filter((value) => !!value.asset && !!value.timeframe && !!value.horizon),
    switchMap((value) => {
      this.historyError.set(null);
      this.historyLoading.set(true);

      const pricesQuery: HistoryQuery = {
        asset: value.asset,
        timeframe: value.timeframe,
        limit: value.limit,
        offset: 0,
        order: 'desc',
      };

      const featuresQuery: FeaturesHistoryQuery = {
        asset: value.asset,
        timeframe: value.timeframe,
        limit: value.limit,
        offset: 0,
        order: 'desc',
      };

      const predictionsQuery: PredictionsHistoryQuery = {
        asset: value.asset,
        timeframe: value.timeframe,
        horizon: value.horizon,
        limit: value.limit,
        offset: 0,
        order: 'desc',
      };

      return combineLatest({
        prices: this.historyService.getPrices(pricesQuery),
        features: this.historyService.getFeatures(featuresQuery),
        predictions: this.historyService.getPredictions(predictionsQuery),
      }).pipe(
        catchError((error) => {
          console.error('[HistoryComponent] vm error', error);
          this.historyError.set('No se pudieron cargar los datos. Intenta actualizar nuevamente.');
          return EMPTY;
        }),
        finalize(() => this.historyLoading.set(false))
      );
    }),
    shareReplay(1)
  );

  latestClose(vm: HistoryVm): number {
    return this.convertMonetaryValue(vm?.prices?.data?.[0]?.close ?? 0);
  }

  latestPrediction(vm: HistoryVm): number {
    return this.convertMonetaryValue(vm?.predictions?.data?.[0]?.y_hat ?? 0);
  }

  latestRsi(vm: HistoryVm): number {
    return vm?.features?.data?.[0]?.rsi ?? 0;
  }

  monetaryCode(): DisplayQuoteOption {
    return this.form.controls.displayQuote.value;
  }

  monetaryContextLabel(): string {
    return this.monetaryCode() === 'CLP'
      ? `Conversión referencial USD→CLP`
      : 'Valores en USD';
  }

  formatMoney(value: number, currency: DisplayQuoteOption): string {
    if (currency === 'CLP') {
      return `${value.toLocaleString('es-CL', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      })} ${currency}`;
    }

    return `${value.toLocaleString('es-CL', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${currency}`;
  }

  toPriceSeries(rows: PriceRow[] = []): LineChartPoint[] {
    return [...rows].reverse().map((row) => ({
      xLabel: row.ts_utc,
      value: this.convertMonetaryValue(row.close),
    }));
  }

  toPredictionSeries(rows: PredictionRow[] = []): LineChartPoint[] {
    return [...rows].reverse().map((row) => ({
      xLabel: row.ts_utc,
      value: this.convertMonetaryValue(row.y_hat),
    }));
  }

  toRsiSeries(rows: FeatureRow[] = []): LineChartPoint[] {
    return [...rows].reverse().map((row) => ({
      xLabel: row.ts_utc,
      value: row.rsi,
    }));
  }

  toMacdSeries(rows: FeatureRow[] = []): LineChartPoint[] {
    return [...rows].reverse().map((row) => ({
      xLabel: row.ts_utc,
      value: row.macd,
    }));
  }

  private convertMonetaryValue(value: number): number {
    return this.monetaryCode() === 'CLP' ? value * this.fxRateUsdClp : value;
  }

  private normalizeFormValue(value: HistoryFormValue): HistoryFormValue {
    return {
      asset: value.asset,
      timeframe: value.timeframe,
      horizon: value.horizon,
      limit: this.normalizeLimit(value.limit),
      displayQuote: value.displayQuote ?? 'USD',
    };
  }

  private resolveSelection(assets: AssetInfo[], current: Partial<HistoryFormValue>) {
    const selectedAsset = assets.find((item) => item.asset === current.asset) ?? assets[0];
    const timeframes = selectedAsset?.timeframes ?? [];
    const horizons = selectedAsset?.horizons ?? [];

    return {
      asset: selectedAsset?.asset ?? '',
      timeframe: timeframes.includes(current.timeframe ?? '')
        ? current.timeframe ?? ''
        : timeframes[0] ?? '',
      horizon: horizons.includes(current.horizon ?? '')
        ? current.horizon ?? ''
        : horizons[0] ?? '',
      timeframes,
      horizons,
    };
  }

  private patchSelection(selection: { asset: string; timeframe: string; horizon: string }): void {
    const current = this.form.getRawValue();
    const updates: Partial<typeof selection> = {};
    if (current.asset !== selection.asset) updates.asset = selection.asset;
    if (current.timeframe !== selection.timeframe) updates.timeframe = selection.timeframe;
    if (current.horizon !== selection.horizon) updates.horizon = selection.horizon;

    if (Object.keys(updates).length) this.form.patchValue(updates);
  }

  private normalizeLimit(limit: number): number {
    const parsed = Number(limit);
    if (Number.isNaN(parsed)) return 25;
    return this.historyLimitOptions.includes(parsed as any) ? parsed : 25;
  }

}
