import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { combineLatest, defer, of } from 'rxjs';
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
  chartTimestamp,
} from '../../../shared/components/line-chart/line-chart.component';
import { HISTORY_LIMIT_OPTIONS } from '../../../shared/constants/market-options';

type HistoryFormValue = {
  asset: string;
  timeframe: string;
  horizon: string;
  limit: number;
};

type PriceRow = {
  ts_utc: string;
  close: number;
};

type FeatureRow = {
  ts_utc: string;
  rsi: number | null;
  macd: number | null;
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
  prices: PricesResponse | null;
  features: FeaturesResponse | null;
  predictions: PredictionsResponse | null;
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

  readonly historyLimitOptions = HISTORY_LIMIT_OPTIONS;
  readonly historyLoading = signal(true);
  readonly assetsError = signal<string | null>(null);
  readonly assetsEmpty = signal(false);
  readonly historyError = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    asset: this.fb.nonNullable.control<string>(''),
    timeframe: this.fb.nonNullable.control<string>(''),
    horizon: this.fb.nonNullable.control<string>(''),
    limit: this.fb.nonNullable.control<number>(25),
  });

  readonly assets$ = this.assetsService.list().pipe(
    tap((assets: AssetInfo[]) => {
      this.assetsEmpty.set(!assets.length);
      if (!assets.length) { this.historyLoading.set(false); return; }

      const selected = this.resolveSelection(assets, this.form.getRawValue());

      this.patchSelection(selected);
    }),
    catchError(() => { this.assetsError.set('No se pudo cargar la lista de activos.'); this.historyLoading.set(false); return of([] as AssetInfo[]); }),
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
    filter((value) => !!value.asset && !!value.timeframe),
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
        prices: this.historyService.getPrices(pricesQuery).pipe(catchError(() => of(null))),
        features: this.historyService.getFeatures(featuresQuery).pipe(catchError(() => of(null))),
        predictions: value.horizon
          ? this.historyService.getPredictions(predictionsQuery).pipe(catchError(() => of(null)))
          : of(null),
      }).pipe(finalize(() => this.historyLoading.set(false)));
    }),
    shareReplay(1)
  );

  private latestValue<T extends { ts_utc: string }>(rows: T[] | undefined, value: (row: T) => number | null): number | null {
    const candidates = (rows ?? []).map(row => ({ time: chartTimestamp(row.ts_utc), value: value(row) }));
    const counts = new Map<number, number>();
    candidates.forEach(row => { if (row.time !== null) counts.set(row.time, (counts.get(row.time) ?? 0) + 1); });
    const valid = candidates.filter(row => row.time !== null && counts.get(row.time) === 1 &&
      typeof row.value === 'number' && Number.isFinite(row.value));
    valid.sort((a, b) => b.time! - a.time!);
    return valid[0]?.value ?? null;
  }
  latestClose(vm: HistoryVm): number | null { return this.latestValue(vm.prices?.data, p => p.close); }
  latestPrediction(vm: HistoryVm): number | null { return this.latestValue(vm.predictions?.data, p => p.y_hat); }
  latestRsi(vm: HistoryVm): number | null { return this.latestValue(vm.features?.data, p => p.rsi); }
  timeDomain(vm: HistoryVm): {start: number; end: number} | null {
    const points: LineChartPoint[] = [
      ...this.toPriceSeries(vm.prices?.data), ...this.toPredictionSeries(vm.predictions?.data),
      ...this.toRsiSeries(vm.features?.data), ...this.toMacdSeries(vm.features?.data),
    ];
    const times = points.filter(point => typeof point.value === 'number' && Number.isFinite(point.value))
      .map(point => chartTimestamp(point.xLabel)).filter((time): time is number => time !== null);
    return times.length ? {start: Math.min(...times), end: Math.max(...times)} : null;
  }
  periodMessage(vm: HistoryVm): string {
    const times = (rows: {ts_utc: string}[]) => rows.map(row => chartTimestamp(row.ts_utc)).filter((time): time is number => time !== null);
    const prices = times(vm.prices?.data ?? []), predictions = times(vm.predictions?.data ?? []);
    if (!prices.length || !predictions.length) return 'No hay períodos comparables con timestamps verificables.';
    if (Math.max(...prices) < Math.min(...predictions) || Math.max(...predictions) < Math.min(...prices)) return 'Las series no comparten un período temporal.';
    return 'Los períodos se solapan; las unidades aún no están verificadas.';
  }
  formatValue(value: number | null): string {
    return value === null ? '—' : value.toLocaleString('es-CL', {maximumSignificantDigits: 12});
  }
  intervalMs(): number | null {
    const match = /^(\d+)([mhd])$/.exec(this.form.controls.timeframe.value);
    return match ? Number(match[1]) * ({m: 60000, h: 3600000, d: 86400000}[match[2] as 'm' | 'h' | 'd']) : null;
  }
  toPriceSeries(rows: PriceRow[] | null | undefined = []): LineChartPoint[] { return (rows ?? []).map(row => ({xLabel: row.ts_utc, value: row.close})); }
  toPredictionSeries(rows: PredictionRow[] | null | undefined = []): LineChartPoint[] { return (rows ?? []).map(row => ({xLabel: row.ts_utc, value: row.y_hat})); }
  toRsiSeries(rows: FeatureRow[] | null | undefined = []): LineChartPoint[] { return (rows ?? []).map(row => ({xLabel: row.ts_utc, value: row.rsi})); }
  toMacdSeries(rows: FeatureRow[] | null | undefined = []): LineChartPoint[] { return (rows ?? []).map(row => ({xLabel: row.ts_utc, value: row.macd})); }

  private normalizeFormValue(value: HistoryFormValue): HistoryFormValue {
    return {
      asset: value.asset,
      timeframe: value.timeframe,
      horizon: value.horizon,
      limit: this.normalizeLimit(value.limit),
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
