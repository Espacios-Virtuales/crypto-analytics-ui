import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { combineLatest, defer, of } from 'rxjs';
import { catchError, filter, finalize, map, shareReplay, startWith, switchMap, tap } from 'rxjs/operators';

import { AssetsService } from '../../../core/services/assets.service';
import { AssetInfo } from '../../../core/models/assets.model';
import { HistoryService } from '../../../core/services/history.service';
import { VERSIONED_HISTORY_ENABLED } from '../../../core/config/history-capabilities';
import {
  FeaturesHistoryQuery,
  HistoryQuery,
  PredictionsHistoryQuery,
  VersionedInstrument,
} from '../../../core/models/history.model';
import {
  LineChartComponent,
  LineChartPoint,
  chartTimestamp,
  legacyReferenceKey,
} from '../../../shared/components/line-chart/line-chart.component';
import { HISTORY_LIMIT_OPTIONS } from '../../../shared/constants/market-options';

type HistoryFormValue = {
  asset: string;
  timeframe: string;
  horizon: string;
  limit: number;
  contract: string;
  instrument: number;
};

type PriceRow = {
  ts_utc: string;
  temporal_provenance?: string;
  close: number | null;
};

type FeatureRow = {
  ts_utc: string;
  temporal_provenance?: string;
  rsi: number | null;
  macd: number | null;
};

type PredictionRow = {
  ts_utc: string;
  temporal_provenance?: string;
  y_hat: number | null;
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
  readonly versionedHistoryEnabled = inject(VERSIONED_HISTORY_ENABLED);

  readonly historyLimitOptions = HISTORY_LIMIT_OPTIONS;
  readonly historyLoading = signal(true);
  readonly assetsError = signal<string | null>(null);
  readonly assetsEmpty = signal(false);
  readonly historyError = signal<string | null>(null);
  readonly instruments = signal<VersionedInstrument[]>([]);
  readonly instrumentCursor = signal<number | null>(null);
  readonly instrumentError = signal<string | null>(null);
  readonly instrumentLoading = signal(false);

  readonly form = this.fb.nonNullable.group({
    asset: this.fb.nonNullable.control<string>(''),
    timeframe: this.fb.nonNullable.control<string>(''),
    horizon: this.fb.nonNullable.control<string>(''),
    limit: this.fb.nonNullable.control<number>(25),
    contract: this.fb.nonNullable.control<string>('legacy'),
    instrument: this.fb.nonNullable.control<number>(0),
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

      if (value.contract === 'versioned') {
        const instrument = this.instruments().find(item => item.instrument_version_id === value.instrument && item.asset === value.asset && (item.timeframes.includes(value.timeframe) || item.timeframes_truncated));
        if (!instrument) { this.historyLoading.set(false); return of({prices: null, features: null, predictions: null}); }
        const request = (kind: 'prices' | 'features' | 'predictions') =>
          this.historyService.getVersionedSeries(kind, value.instrument, value.timeframe, value.limit, kind === 'predictions' ? value.horizon : undefined).pipe(
            map(page => ({meta: {asset: value.asset, timeframe: value.timeframe, horizon: value.horizon}, data: page.data.filter(row => !row.series_ambiguous).map(row => ({...row, close: row.close ?? null, rsi: row.rsi ?? null, macd: row.macd ?? null, y_hat: row.y_hat ?? null}))})),
            catchError(() => of(null))
          );
        return combineLatest({prices: request('prices'), features: request('features'),
          predictions: value.horizon ? request('predictions') : of(null)}).pipe(finalize(() => this.historyLoading.set(false)));
      }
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

  private latestValue<T extends { ts_utc: string; temporal_provenance?: string }>(rows: T[] | undefined, value: (row: T) => number | null): number | null {
    const source = rows ?? [];
    if (!source.some(row => row.temporal_provenance === 'VERIFIED' && chartTimestamp(row.ts_utc) !== null)) {
      const candidates = source.map(row => ({key: legacyReferenceKey(row.ts_utc), value: value(row)}));
      const counts = new Map<string, number>();
      candidates.forEach(row => { if (row.key !== null) counts.set(row.key, (counts.get(row.key) ?? 0) + 1); });
      return candidates.filter(row => row.key !== null && counts.get(row.key) === 1 && typeof row.value === 'number' && Number.isFinite(row.value))
        .sort((a, b) => b.key!.localeCompare(a.key!))[0]?.value ?? null;
    }
    const candidates = source.map(row => ({ time: row.temporal_provenance === 'VERIFIED' ? chartTimestamp(row.ts_utc) : null, value: value(row) }));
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
    const times = (rows: {ts_utc: string; temporal_provenance?: string}[]) => rows.map(row => row.temporal_provenance === 'VERIFIED' ? chartTimestamp(row.ts_utc) : null).filter((time): time is number => time !== null);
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
  toPriceSeries(rows: PriceRow[] | null | undefined = []): LineChartPoint[] { return (rows ?? []).map(row => ({xLabel: row.ts_utc, temporalProvenance: row.temporal_provenance, value: row.close})); }
  toPredictionSeries(rows: PredictionRow[] | null | undefined = []): LineChartPoint[] { return (rows ?? []).map(row => ({xLabel: row.ts_utc, temporalProvenance: row.temporal_provenance, value: row.y_hat})); }
  toRsiSeries(rows: FeatureRow[] | null | undefined = []): LineChartPoint[] { return (rows ?? []).map(row => ({xLabel: row.ts_utc, temporalProvenance: row.temporal_provenance, value: row.rsi})); }
  toMacdSeries(rows: FeatureRow[] | null | undefined = []): LineChartPoint[] { return (rows ?? []).map(row => ({xLabel: row.ts_utc, temporalProvenance: row.temporal_provenance, value: row.macd})); }

  onContractChange(): void {
    if (!this.versionedHistoryEnabled && this.form.controls.contract.value !== 'legacy') {
      this.form.controls.contract.setValue('legacy');
    }
    this.form.controls.instrument.setValue(0);
    if (this.form.controls.contract.value === 'versioned' && !this.instruments().length) this.loadInstruments();
  }
  loadInstruments(): void {
    if (!this.versionedHistoryEnabled || this.instrumentLoading()) return;
    this.instrumentLoading.set(true); this.instrumentError.set(null);
    this.historyService.getVersionedInstruments(this.instrumentCursor() ?? undefined).pipe(
      finalize(() => this.instrumentLoading.set(false))
    ).subscribe({next: page => {
      this.instruments.update(existing => [...existing, ...page.data]);
      this.instrumentCursor.set(page.meta.next_cursor);
    }, error: () => this.instrumentError.set('No se pudieron cargar instrumentos versionados.')});
  }
  hasSelectedVersionedInstrument(): boolean {
    return this.availableInstruments().some(item => item.instrument_version_id === Number(this.form.controls.instrument.value));
  }
  availableInstruments(): VersionedInstrument[] {
    return this.instruments().filter(item => item.asset === this.form.controls.asset.value && (item.timeframes.includes(this.form.controls.timeframe.value) || item.timeframes_truncated));
  }

  private normalizeFormValue(value: HistoryFormValue): HistoryFormValue {
    return {
      asset: value.asset,
      timeframe: value.timeframe,
      horizon: value.horizon,
      limit: this.normalizeLimit(value.limit),
      contract: this.versionedHistoryEnabled ? value.contract : 'legacy',
      instrument: Number(value.instrument),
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
