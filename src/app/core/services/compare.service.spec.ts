import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { CompareService } from './compare.service';
import { LatestService } from './latest.service';

describe('CompareService partial data', () => {
  let latest: jasmine.SpyObj<LatestService>; let service: CompareService;
  const price = {meta: {asof_ts_utc: '2026-01-01T00:00:00Z'}, data: {close: 10, quote_currency: 'CAD'}};
  const prediction = {data: {y_hat: 11, quote_currency: 'CAD', confidence: 0.8}};
  const feature = {data: {rsi: 50, macd: 1, volatility: 0.002}};
  beforeEach(() => {
    latest = jasmine.createSpyObj('LatestService', ['getPrice', 'getPrediction', 'getFeature']);
    TestBed.configureTestingModule({providers: [CompareService, {provide: LatestService, useValue: latest}]});
    service = TestBed.inject(CompareService);
  });
  it('keeps a partial row and does not invent a signal when a request fails', () => {
    latest.getPrice.and.returnValue(of(price as any)); latest.getPrediction.and.returnValue(throwError(() => ({status: 503}))); latest.getFeature.and.returnValue(of(feature as any));
    service.getCompare(['EURCAD'], '1m', '5m').subscribe(vm => {
      const row = vm.rows[0]; expect(row.status).toBe('partial'); expect(row.price).toBe(10); expect(row.prediction).toBeNull(); expect(row.signal).toBeNull(); expect(row.issues).toContain('Error de predicción');
    });
  });
  it('distinguishes missing and errors and requires compatible currency metadata', () => {
    latest.getPrice.and.returnValue(throwError(() => ({status: 404}))); latest.getPrediction.and.returnValue(throwError(() => ({status: 404}))); latest.getFeature.and.returnValue(throwError(() => ({status: 404})));
    service.getCompare(['BTC'], '1m', '5m').subscribe(vm => {expect(vm.rows[0].status).toBe('empty'); expect(vm.rows[0].price).toBeNull(); expect(vm.rows[0].signal).toBeNull();});
    latest.getPrice.and.returnValue(of(price as any)); latest.getPrediction.and.returnValue(of(prediction as any)); latest.getFeature.and.returnValue(of(feature as any));
    service.getCompare(['EURCAD'], '1m', '5m').subscribe(vm => {expect(vm.rows[0].signal).toBeNull(); expect(vm.rows[0].status).toBe('partial');});
    latest.getPrice.and.returnValue(of(price as any)); latest.getPrediction.and.returnValue(of({data: {...prediction.data, quote_currency: 'JPY'}} as any)); latest.getFeature.and.returnValue(of(feature as any));
    service.getCompare(['EURJPY'], '1m', '5m').subscribe(vm => {expect(vm.rows[0].signal).toBeNull(); expect(vm.rows[0].issues).toContain('Unidades no verificadas o incompatibles');});
  });
  it('keeps a selected asset with an error and no synthetic zero values', () => {
    latest.getPrice.and.returnValue(throwError(() => ({status: 503}))); latest.getPrediction.and.returnValue(throwError(() => ({status: 503}))); latest.getFeature.and.returnValue(throwError(() => ({status: 503})));
    service.getCompare(['BTC'], '1m', '5m').subscribe(vm => {
      expect(vm.rows.length).toBe(1); expect(vm.rows[0].status).toBe('error');
      expect(vm.rows[0].price).toBeNull(); expect(vm.rows[0].prediction).toBeNull(); expect(vm.rows[0].signal).toBeNull(); expect(vm.rows[0].expectedReturn).toBeNull();
    });
  });

  it('does not treat matching global currency labels as verified instrument metadata', () => {
    for (const quote of ['USD', 'USDT', 'CAD', 'JPY', 'UNKNOWN']) {
      latest.getPrice.and.returnValue(of({ ...price, data: { ...price.data, quote_currency: quote } } as any));
      latest.getPrediction.and.returnValue(of({ ...prediction, data: { ...prediction.data, quote_currency: quote } } as any));
      latest.getFeature.and.returnValue(of(feature as any));
      service.getCompare(['ASSET'], '1m', '5m').subscribe(vm => {
        expect(vm.rows[0].signal).withContext(quote).toBeNull();
        expect(vm.rows[0].expectedReturn).withContext(quote).toBeNull();
        expect(vm.rows[0].issues).toContain('Unidades no verificadas o incompatibles');
      });
    }
  });

});
