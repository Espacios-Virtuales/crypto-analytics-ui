import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { VERSIONED_HISTORY_ENABLED } from '../config/history-capabilities';
import { ApiService } from './api.service';
import { HistoryService } from './history.service';

describe('HistoryService versioned capability', () => {
  let api: jasmine.SpyObj<ApiService>;

  beforeEach(() => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['get']);
    api.get.and.returnValue(of({}));
    TestBed.configureTestingModule({providers: [{provide: ApiService, useValue: api}]});
  });

  it('blocks versioned requests by default without calling the API', () => {
    const service = TestBed.inject(HistoryService);
    let errors = 0;
    service.getVersionedInstruments().subscribe({error: () => errors++});
    service.getVersionedSeries('prices', 1, '1m', 25).subscribe({error: () => errors++});
    expect(errors).toBe(2);
    expect(api.get).not.toHaveBeenCalled();
  });

  it('allows versioned requests only when explicitly enabled', () => {
    TestBed.overrideProvider(VERSIONED_HISTORY_ENABLED, {useValue: true});
    const service = TestBed.inject(HistoryService);
    service.getVersionedInstruments().subscribe();
    service.getVersionedSeries('prices', 1, '1m', 25).subscribe();
    expect(api.get).toHaveBeenCalledTimes(2);
  });
});
