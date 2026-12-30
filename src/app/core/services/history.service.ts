  import { Injectable, inject } from '@angular/core';
  import { Observable, throwError } from 'rxjs';
  import { VERSIONED_HISTORY_ENABLED } from '../config/history-capabilities';
  import { ApiService } from './api.service';
  import {
    FeaturesHistoryQuery,
    FeaturesHistoryResponse,
    HistoryQuery,
    PredictionsHistoryQuery,
    PredictionsHistoryResponse,
    PricesHistoryResponse,
    VersionedInstrument, VersionedPage, VersionedPoint,
  } from '../models/history.model';
  
  @Injectable({ providedIn: 'root' })
  export class HistoryService {
    private readonly versionedHistoryEnabled = inject(VERSIONED_HISTORY_ENABLED);
    constructor(private api: ApiService) {}
  
    getPrices(query: HistoryQuery): Observable<PricesHistoryResponse> {
      return this.api.get<PricesHistoryResponse>('/history/prices', query);
    }
    
    getFeatures(query: FeaturesHistoryQuery): Observable<FeaturesHistoryResponse> {
      return this.api.get<FeaturesHistoryResponse>('/history/features', query);
    }
    
    getPredictions(query: PredictionsHistoryQuery): Observable<PredictionsHistoryResponse> {
      return this.api.get<PredictionsHistoryResponse>('/history/predictions', query);
    }
    getVersionedInstruments(cursor?: number): Observable<VersionedPage<VersionedInstrument>> {
      if (!this.versionedHistoryEnabled) return throwError(() => new Error('Versioned history is disabled'));
      return this.api.get('/versioned/instruments', {limit: 200, cursor});
    }

    getVersionedSeries(kind: 'prices' | 'features' | 'predictions', instrument: number, timeframe: string, limit: number, horizon?: string): Observable<VersionedPage<VersionedPoint>> {
      if (!this.versionedHistoryEnabled) return throwError(() => new Error('Versioned history is disabled'));
      return this.api.get(`/versioned/${kind}`, {instrument_version_id: instrument, timeframe, limit: Math.min(limit, 200), horizon});
    }

  }
