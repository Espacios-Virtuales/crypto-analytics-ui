import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of, Subject, throwError } from 'rxjs';

import { AssetsService } from '../../../core/services/assets.service';
import { HistoryService } from '../../../core/services/history.service';
import { VERSIONED_HISTORY_ENABLED } from '../../../core/config/history-capabilities';
import { LineChartComponent } from '../../../shared/components/line-chart/line-chart.component';
import { HistoryComponent } from './history.component';

describe('HistoryComponent', () => {
  let fixture: ComponentFixture<HistoryComponent>;
  let component: HistoryComponent;
  let history: jasmine.SpyObj<HistoryService>;

  const assets = [
    { asset: 'BTC', timeframes: ['1m', '5m'], horizons: ['5m', '10m'] },
    { asset: 'ETH', timeframes: ['15m'], horizons: ['15m'] },
  ];
  const prices = {
    meta: { asset: 'BTC', timeframe: '1m' },
    data: [
      { temporal_provenance: 'VERIFIED', ts_utc: '2026-01-02T00:00:00Z', close: 120 },
      { temporal_provenance: 'VERIFIED', ts_utc: '2026-01-01T00:00:00Z', close: 110 },
    ],
  };
  const features = {
    meta: { asset: 'BTC', timeframe: '1m' },
    data: [
      { temporal_provenance: 'VERIFIED', ts_utc: '2026-01-02T00:00:00Z', rsi: 54, macd: 1.2 },
      { temporal_provenance: 'VERIFIED', ts_utc: '2026-01-01T00:00:00Z', rsi: 48, macd: 0.8 },
    ],
  };
  const predictions = {
    meta: { asset: 'BTC', timeframe: '1m', horizon: '5m' },
    data: [
      { temporal_provenance: 'VERIFIED', ts_utc: '2026-01-02T00:00:00Z', y_hat: 123 },
      { temporal_provenance: 'VERIFIED', ts_utc: '2026-01-01T00:00:00Z', y_hat: 113 },
    ],
  };

  beforeEach(async () => {
    history = jasmine.createSpyObj<HistoryService>('HistoryService', [
      'getPrices', 'getFeatures', 'getPredictions', 'getVersionedInstruments', 'getVersionedSeries',
    ]);
    history.getPrices.and.returnValue(of(prices as any));
    history.getFeatures.and.returnValue(of(features as any));
    history.getPredictions.and.returnValue(of(predictions as any));

    await TestBed.configureTestingModule({
      imports: [HistoryComponent],
      providers: [
        { provide: AssetsService, useValue: { list: () => of(assets) } },
        { provide: HistoryService, useValue: history },
      ],
    }).compileComponents();
  });

  function mount(): HTMLElement {
    fixture = TestBed.createComponent(HistoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('keeps three KPIs, independent charts and filters without table navigation', () => {
    const host = mount();
    expect(host.querySelectorAll('.history-metric-card').length).toBe(3);
    expect(host.querySelectorAll('app-line-chart').length).toBe(4);
    expect(host.textContent).toContain('Último cierre');
    expect(host.textContent).toContain('Última predicción');
    expect(host.textContent).toContain('Último RSI');
    expect(host.querySelectorAll('.history-filters select').length).toBe(4);
    expect(host.querySelector('label[for="history-limit"]')?.textContent).toBe('Observaciones en gráficos');
    expect(host.querySelector('table, .history-table-tabs, .history-pagination, .history-table-toolbar')).toBeNull();
    expect(host.textContent).not.toContain('Anterior');
    expect(host.textContent).not.toContain('Siguiente');
  });

  it('requests all three histories with the selected limit and offset zero', () => {
    history.getPrices.and.callFake(query => of({
      ...prices,
      data: query.limit === 50 ? prices.data.slice(0, 1) : prices.data,
    } as any));
    mount();
    component.form.controls.limit.setValue(50);
    fixture.detectChanges();

    expect(history.getPrices).toHaveBeenCalledWith(jasmine.objectContaining({
      asset: 'BTC', timeframe: '1m', limit: 50, offset: 0, order: 'desc',
    }));
    expect(history.getFeatures).toHaveBeenCalledWith(jasmine.objectContaining({
      asset: 'BTC', timeframe: '1m', limit: 50, offset: 0, order: 'desc',
    }));
    expect(history.getPredictions).toHaveBeenCalledWith(jasmine.objectContaining({
      asset: 'BTC', timeframe: '1m', horizon: '5m', limit: 50, offset: 0, order: 'desc',
    }));
    const priceChart = fixture.debugElement.queryAll(By.directive(LineChartComponent))[0]
      .componentInstance as LineChartComponent;
    expect(priceChart.seriesA.length).toBe(1);
  });

  it('loads price and indicator charts when the asset has no prediction horizon', () => {
    TestBed.overrideProvider(AssetsService, {useValue: {list: () => of([
      {asset: 'BTC', timeframes: ['1m'], horizons: []},
    ])}});
    mount();
    expect(history.getPrices).toHaveBeenCalled();
    expect(history.getFeatures).toHaveBeenCalled();
    expect(history.getPredictions).not.toHaveBeenCalled();
    const charts = fixture.debugElement.queryAll(By.directive(LineChartComponent))
      .map(item => item.componentInstance as LineChartComponent);
    expect(charts.map(chart => chart.pointsA.length)).toEqual([2, 0, 2, 2]);
    expect(fixture.nativeElement.textContent).toContain('UNKNOWN');
  });

  it('updates asset, timeframe and horizon without dropping the chart queries', () => {
    mount();
    component.form.controls.timeframe.setValue('5m');
    component.form.controls.horizon.setValue('10m');
    fixture.detectChanges();
    expect(history.getPredictions).toHaveBeenCalledWith(jasmine.objectContaining({
      asset: 'BTC', timeframe: '5m', horizon: '10m', offset: 0,
    }));

    component.form.controls.asset.setValue('ETH');
    fixture.detectChanges();
    expect(component.form.controls.timeframe.value).toBe('15m');
    expect(component.form.controls.horizon.value).toBe('15m');
    expect(history.getPrices).toHaveBeenCalledWith(jasmine.objectContaining({ asset: 'ETH', timeframe: '15m' }));
    expect(history.getFeatures).toHaveBeenCalledWith(jasmine.objectContaining({ asset: 'ETH', timeframe: '15m' }));
    expect(history.getPredictions).toHaveBeenCalledWith(jasmine.objectContaining({ asset: 'ETH', timeframe: '15m', horizon: '15m' }));
  });

  it('preserves native values, time order and separate indicator scales without unsupported FX', () => {
    const host = mount();
    const charts = fixture.debugElement.queryAll(By.directive(LineChartComponent))
      .map(item => item.componentInstance as LineChartComponent);
    expect(charts[0].pointsA.map(point => point.value)).toEqual([110, 120]);
    expect(charts[1].pointsA.map(point => point.value)).toEqual([113, 123]);
    expect(charts[2].pointsA.map(point => point.value)).toEqual([48, 54]);
    expect(charts[3].pointsA.map(point => point.value)).toEqual([0.8, 1.2]);
    expect(host.textContent).toContain('unidad de cotización no verificada');
    expect(host.querySelector('#history-currency')).toBeNull();
  });

  it('retains loading and empty chart states', () => {
    const pending = new Subject<any>();
    history.getPrices.and.returnValue(pending);
    history.getFeatures.and.returnValue(of({ ...features, data: [] } as any));
    history.getPredictions.and.returnValue(of({ ...predictions, data: [] } as any));
    const host = mount();
    expect(host.textContent).toContain('Cargando datos...');

    pending.next({ ...prices, data: [] });
    pending.complete();
    fixture.detectChanges();
    expect(host.textContent).toContain('Sin datos válidos suficientes para graficar.');
  });

  it('retains the historical query error state', () => {
    spyOn(console, 'error');
    history.getPrices.and.returnValue(throwError(() => new Error('offline')));
    const host = mount();
    expect(host.textContent).toContain('Datos parciales');
    expect(host.textContent).toContain('—');
  });
  it('shows unavailable KPIs for empty responses rather than zero', () => {
    history.getPrices.and.returnValue(of({...prices, data: []} as any));
    history.getPredictions.and.returnValue(of({...predictions, data: []} as any));
    history.getFeatures.and.returnValue(of({...features, data: []} as any));
    const host = mount();
    expect(Array.from(host.querySelectorAll('.history-metric-value'), el => el.textContent?.trim())).toEqual(['—', '—', '—']);
    expect(host.textContent).toContain('No hay períodos comparables');
    expect(host.querySelector('svg candlestick')).toBeNull();
  });

  it('uses the latest chartable observation for the KPI when newer points are invalid or duplicated', () => {
    history.getPrices.and.returnValue(of({...prices, data: [
      {temporal_provenance: 'VERIFIED', ts_utc: '2026-01-01T00:00:00Z', close: 100},
      {temporal_provenance: 'VERIFIED', ts_utc: '2026-01-02T00:00:00Z', close: 200},
      {temporal_provenance: 'VERIFIED', ts_utc: '2026-01-02T01:00:00+01:00', close: 201},
      {temporal_provenance: 'VERIFIED', ts_utc: '2026-01-03T00:00:00Z', close: null},
    ]} as any));
    const host = mount();
    const chart = fixture.debugElement.queryAll(By.directive(LineChartComponent))[0].componentInstance as LineChartComponent;
    expect(chart.pointsA.map(p => p.value)).toEqual([100]);
    expect(host.querySelector('.history-metric-value')?.textContent?.trim()).toBe('100');
  });

  it('shows legacy observations as separate unverified sequences and retains their latest values', () => {
    const unzone = (rows: any[]) => rows.map(row => ({...row, ts_utc: row.ts_utc.replace('Z', '')}));
    history.getPrices.and.returnValue(of({...prices, data: unzone(prices.data)} as any));
    history.getFeatures.and.returnValue(of({...features, data: unzone(features.data)} as any));
    history.getPredictions.and.returnValue(of({...predictions, data: unzone(predictions.data)} as any));
    const host = mount();
    const charts = fixture.debugElement.queryAll(By.directive(LineChartComponent)).map(item => item.componentInstance as LineChartComponent);
    expect(charts.every(chart => chart.unverifiedSequence)).toBeTrue();
    expect(charts.map(chart => chart.pointsA.map(p => p.value))).toEqual([[110,120],[113,123],[48,54],[0.8,1.2]]);
    expect(charts.every(chart => chart.segmentsA.every(segment => segment.length === 1))).toBeTrue();
    expect(host.textContent).toContain('Secuencia temporal no verificada');
    expect(host.textContent).toContain('horizonte 5m');
    expect(host.querySelector('.history-metric-value')?.textContent?.trim()).toBe('120');
  });

  it('uses a selected versioned instrument and excludes ambiguous observations', () => {
    TestBed.overrideProvider(VERSIONED_HISTORY_ENABLED, {useValue: true});
    history.getVersionedInstruments.and.returnValue(of({data: [{instrument_version_id: 7, asset: 'BTC', exchange: 'test', market_type: 'spot', market_symbol: 'BTC/X', reported_quote_currency: 'X', timeframes: ['1m'], timeframes_truncated: false}], meta: {limit: 200, next_cursor: null}}));
    history.getVersionedSeries.and.callFake((kind) => of({meta: {limit: 2, next_cursor: null}, data: [
      {ts_utc: '2026-01-01T00:00:00Z', temporal_provenance: 'VERIFIED', series_ambiguous: false, close: 4, rsi: 5, macd: 6, y_hat: 7},
      {ts_utc: '2026-01-01T00:01:00Z', temporal_provenance: 'VERIFIED', series_ambiguous: true, close: 40, rsi: 50, macd: 60, y_hat: 70},
    ]}));
    mount(); component.form.controls.contract.setValue('versioned'); component.onContractChange();
    component.form.controls.instrument.setValue(7); fixture.detectChanges();
    const charts = fixture.debugElement.queryAll(By.directive(LineChartComponent)).map(item => item.componentInstance as LineChartComponent);
    expect(charts.map(chart => chart.pointsA.map(point => point.value))).toEqual([[4], [7], [5], [6]]);
    expect(charts.every(chart => !chart.unverifiedSequence)).toBeTrue();
    expect(history.getVersionedSeries).toHaveBeenCalledWith('predictions', 7, '1m', 25, '5m');
  });

  it('hides versioned history and uses only legacy requests even when selection is forced', () => {
    const host = mount();
    expect(component.form.controls.contract.value).toBe('legacy');
    expect(host.querySelector('#history-contract')).toBeNull();
    expect(history.getVersionedInstruments).not.toHaveBeenCalled();
    expect(history.getVersionedSeries).not.toHaveBeenCalled();
    component.instruments.set([{instrument_version_id: 7, asset: 'BTC', exchange: 'test', market_type: 'spot', market_symbol: 'BTC/X', reported_quote_currency: 'X', timeframes: ['1m'], timeframes_truncated: false}]);
    component.form.controls.instrument.setValue(7);
    component.form.controls.contract.setValue('versioned');
    component.loadInstruments();
    component.onContractChange();
    fixture.detectChanges();
    expect(component.form.controls.contract.value).toBe('legacy');
    expect(history.getPrices).toHaveBeenCalled();
    expect(history.getVersionedInstruments).not.toHaveBeenCalled();
    expect(history.getVersionedSeries).not.toHaveBeenCalled();
  });

});
