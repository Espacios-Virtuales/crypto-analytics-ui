import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { combineLatest, EMPTY, of } from 'rxjs';
import { catchError, filter, finalize, map, shareReplay, startWith, switchMap, tap } from 'rxjs/operators';

import { AssetsService } from '../../../core/services/assets.service';
import { CompareService } from '../../../core/services/compare.service';
import { HistoryService } from '../../../core/services/history.service';
import { AssetInfo } from '../../../core/models/assets.model';
import { CompareRow, CompareSignal } from '../../../core/models/compare.model';
import { CryptoTimestampPipe } from '../../../shared/pipes/crypto-timestamp.pipe';
import { chartTimestamp } from '../../../shared/components/line-chart/line-chart.component';
import { expectedReturnClass } from '../../../shared/utils/signal-reading.utils';

type CompareFormValue = {
  assets: string[];
  timeframe: string;
  horizon: string;
};

type CorrelationItem = {
  asset: string;
  against: string;
  value: number | null;
  label: string;
};

type CompareViewModel = {
  rows: CompareRow[];
  meta: {
    timeframe: string;
    horizon: string;
    count: number;
  };
  correlations: CorrelationItem[];
  leaderAsset: string | null;
};

@Component({
  selector: 'app-compare',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CryptoTimestampPipe],
  templateUrl: './compare.component.html',
  styleUrl: './compare.component.scss',
})
export class CompareComponent {
  private readonly fb = inject(FormBuilder);
  private readonly assetsService = inject(AssetsService);
  private readonly compareService = inject(CompareService);
  private readonly historyService = inject(HistoryService);
  readonly assetsLoading = signal(true);
  readonly assetsError = signal<string | null>(null);
  readonly compareLoading = signal(false);
  readonly compareError = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    assets: this.fb.nonNullable.control<string[]>([]),
    timeframe: this.fb.nonNullable.control<string>(''),
    horizon: this.fb.nonNullable.control<string>(''),
  });

  readonly assets$ = this.assetsService.list().pipe(
    tap((assets: AssetInfo[]) => {
      if (!assets.length) return;

      const nextAssets = this.form.controls.assets.value.filter((asset) =>
        assets.some((item) => item.asset === asset)
      );
      const selected = this.resolveSelection(assets, {
        asset: nextAssets[0] ?? assets[0].asset,
        timeframe: this.form.controls.timeframe.value,
        horizon: this.form.controls.horizon.value,
      });

      this.patchSelection(nextAssets, selected.timeframe, selected.horizon);
    }),
    catchError((error) => {
      console.error('[CompareComponent] assets error', error);
      this.assetsError.set('No se pudieron cargar los datos. Intenta actualizar nuevamente.');
      return of([] as AssetInfo[]);
    }),
    finalize(() => this.assetsLoading.set(false)),
    shareReplay(1)
  );

  readonly selectionSummary$ = combineLatest([
    this.assets$,
    this.form.valueChanges.pipe(startWith(this.form.getRawValue())),
  ]).pipe(
    map(([assets, formValue]) => {
      const selectedAssets = formValue.assets ?? [];
      const firstSelectedAsset =
        assets.find((item) => item.asset === selectedAssets[0]) ?? assets[0] ?? null;
      const selected = this.resolveSelection(assets, {
        asset: firstSelectedAsset?.asset ?? '',
        timeframe: formValue.timeframe,
        horizon: formValue.horizon,
      });

      return {
        availableAssets: assets,
        selectedAssets,
        timeframes: selected.timeframes,
        horizons: selected.horizons,
      };
    }),
    tap((summary) => {
      const availableAssetNames = new Set(summary.availableAssets.map((item) => item.asset));
      const nextAssets = summary.selectedAssets.filter((asset) => availableAssetNames.has(asset));
      const currentTimeframe = this.form.controls.timeframe.value;
      const currentHorizon = this.form.controls.horizon.value;

      const nextTimeframe = summary.timeframes.includes(currentTimeframe)
        ? currentTimeframe
        : (summary.timeframes[0] ?? '');

      const nextHorizon = summary.horizons.includes(currentHorizon)
        ? currentHorizon
        : (summary.horizons[0] ?? '');

      if (
        nextAssets.length !== summary.selectedAssets.length ||
        nextTimeframe !== currentTimeframe ||
        nextHorizon !== currentHorizon
      ) {
        this.patchSelection(nextAssets, nextTimeframe, nextHorizon);
      }
    }),
    shareReplay(1)
  );

  readonly vm$ = this.form.valueChanges.pipe(
    startWith(this.form.getRawValue()),
    map((value) => this.normalizeFormValue(value as CompareFormValue)),
    filter((value) => !!value.timeframe && !!value.horizon),
    switchMap((value) =>
      value.assets.length
        ? (() => {
            this.compareError.set(null);
            this.compareLoading.set(true);

            return combineLatest({
            compare: this.compareService.getCompare(value.assets, value.timeframe, value.horizon),
            correlations: this.getCorrelations(value.assets, value.timeframe),
          }).pipe(
            map(({ compare, correlations }) => ({
              rows: compare.rows,
              meta: compare.meta,
              correlations,
              leaderAsset: value.assets[0] ?? null,
            })),
            catchError((error) => {
              console.error('[CompareComponent] vm error', error);
              this.compareError.set('No se pudieron cargar los datos. Intenta actualizar nuevamente.');
              return EMPTY;
            }),
            finalize(() => this.compareLoading.set(false))
          );
          })()
        : of(this.emptyVm(value)).pipe(
            tap(() => {
              this.compareError.set(null);
              this.compareLoading.set(false);
            })
          )
    ),
    shareReplay(1)
  );

  toggleAsset(asset: string, checked: boolean): void {
    const current = this.form.controls.assets.value;

    if (checked) {
      if (current.includes(asset)) return;
      this.form.controls.assets.setValue([...current, asset]);
      return;
    }

    this.form.controls.assets.setValue(current.filter((item) => item !== asset));
  }

  isSelected(asset: string): boolean {
    return this.form.controls.assets.value.includes(asset);
  }

  badgeClass(signal: CompareSignal | null): string {
    switch (signal) {
      case null:
        return '';
      case 'BUY':
        return 'compare-badge-buy';
      case 'SELL':
        return 'compare-badge-sell';
      default:
        return 'compare-badge-hold';
    }
  }

  formatPrice(value: number | null): string {
    if (value === null) return '—';
    return value.toLocaleString('es-CL', {
      maximumSignificantDigits: 12,
    });
  }

  formatPercent(value: number | null): string {
    if (value == null) return '—';

    return value.toLocaleString('es-CL', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
      style: 'percent',
    });
  }

  formatSignedPercent(value: number | null): string {
    if (value === null) return '—';
    const formatted = Math.abs(value).toLocaleString('es-CL', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      style: 'percent',
    });

    if (value > 0) return `+${formatted}`;
    if (value < 0) return `-${formatted}`;
    return formatted;
  }

  expectedReturnClass(row: CompareRow): string {
    if (row.expectedReturn !== null && row.expectedReturn > 0) return expectedReturnClass('positive');
    if (row.expectedReturn !== null && row.expectedReturn < 0) return expectedReturnClass('negative');
    return expectedReturnClass('neutral');
  }

  combinedReading(row: CompareRow): string {
    return `${row.asset} · ${row.signal ?? 'Sin señal'} · ${row.confidenceLevel ?? 'Sin confianza'} · ${this.formatSignedPercent(row.expectedReturn)}`;
  }

  formatNumber(value: number | null, min = 2, max = 2): string {
    if (value == null) return '—';

    return value.toLocaleString('es-CL', {
      minimumFractionDigits: min,
      maximumFractionDigits: max,
    });
  }

  formatCorrelation(value: number | null): string {
    if (value === null) return '—';
    return value.toLocaleString('es-CL', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  signalCount(rows: CompareRow[], signal: CompareSignal): number {
    return rows.filter((row) => row.signal === signal).length;
  }

  strongestRow(rows: CompareRow[]): CompareRow | null {
    return rows.reduce<CompareRow | null>((best, row) => {
      if (row.signalStrength === null) return best;
      if (!best || best.signalStrength === null) return row;
      return row.signalStrength > best.signalStrength ? row : best;
    }, null);
  }

  formatStrength(value: number | null): string {
    if (value === null) return '—';
    return value.toLocaleString('es-CL', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
      style: 'percent',
    });
  }

  correlationBadgeClass(value: number | null): string {
    if (value === null) return 'compare-badge-hold';
    if (value > 0.7) return 'compare-badge-buy';
    if (value > 0.3) return 'compare-badge-hold';
    if (value > -0.3) return 'compare-badge-hold';
    return 'compare-badge-sell';
  }

  private getCorrelations(assets: string[], timeframe: string) {
    const normalized = [...new Set(assets.filter(Boolean))].slice(0, 6);

    if (normalized.length < 2) {
      return of([] as CorrelationItem[]);
    }

    const leaderAsset = normalized[0];
    const limit = 30;

    return combineLatest(
      normalized.map((asset) =>
        this.historyService.getPrices({
          asset,
          timeframe,
          limit,
          order: 'desc',
        }).pipe(
          map((response) => ({
            asset,
            values: (response?.data ?? []).map((row) => ({ time: chartTimestamp(row.ts_utc), value: row.close })),
          })),
          catchError((error) => {
            console.error(`[CompareComponent] correlation history error for ${asset}`, error);
            return of({
              asset,
              values: [],
            });
          })
        )
      )
    ).pipe(
      map((series) => {
        const leaderSeries = series.find((item) => item.asset === leaderAsset)?.values ?? [];

        return series
          .filter((item) => item.asset !== leaderAsset)
          .map((item) => {
            const value = this.correlation(leaderSeries, item.values);

            return {
              asset: item.asset,
              against: leaderAsset,
              value,
              label: this.correlationLabel(value),
            };
          });
      })
    );
  }

  private correlation(a: {time: number | null; value: number}[], b: {time: number | null; value: number}[]): number | null {
    const unique = (rows: typeof a) => {
      const counts = new Map<number, number>();
      rows.forEach(p => { if (p.time !== null) counts.set(p.time, (counts.get(p.time) ?? 0) + 1); });
      return new Map(rows.filter(p => p.time !== null && counts.get(p.time) === 1 && Number.isFinite(p.value)).map(p => [p.time!, p.value]));
    };
    const first = unique(a), second = unique(b);
    const pairs = [...first].filter(([time]) => second.has(time)).map(([time, value]) => [value, second.get(time)!]);
    if (pairs.length < 2) return null;
    const avgA = pairs.reduce((sum, p) => sum + p[0], 0) / pairs.length;
    const avgB = pairs.reduce((sum, p) => sum + p[1], 0) / pairs.length;
    let numerator = 0, denA = 0, denB = 0;
    pairs.forEach(([x, y]) => { const da = x - avgA, db = y - avgB; numerator += da * db; denA += da * da; denB += db * db; });
    return denA && denB ? numerator / Math.sqrt(denA * denB) : null;
  }

  private correlationLabel(value: number | null): string {
    if (value === null) return 'Datos insuficientes';
    if (value > 0.7) return 'Alta correlación';
    if (value > 0.3) return 'Media correlación';
    if (value > -0.3) return 'Neutral';
    if (value > -0.7) return 'Inversa media';
    return 'Inversa fuerte';
  }

  private normalizeFormValue(value: CompareFormValue): CompareFormValue {
    return {
      assets: [...new Set((value.assets ?? []).filter(Boolean))].slice(0, 6),
      timeframe: value.timeframe ?? '',
      horizon: value.horizon ?? '',
    };
  }

  private resolveSelection(
    assets: AssetInfo[],
    current: { asset?: string; timeframe?: string; horizon?: string }
  ) {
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

  private patchSelection(assets: string[], timeframe: string, horizon: string): void {
    const current = this.form.getRawValue();
    const changed =
      current.timeframe !== timeframe ||
      current.horizon !== horizon ||
      current.assets.length !== assets.length ||
      current.assets.some((asset, index) => asset !== assets[index]);

    if (!changed) return;

    this.form.patchValue(
      {
        assets,
        timeframe,
        horizon,
      },
      { emitEvent: true }
    );
  }

  private emptyVm(value: CompareFormValue): CompareViewModel {
    return {
      rows: [],
      meta: {
        timeframe: value.timeframe,
        horizon: value.horizon,
        count: 0,
      },
      correlations: [],
      leaderAsset: value.assets[0] ?? null,
    };
  }
}
