  import { Injectable } from '@angular/core';
  import { Observable } from 'rxjs';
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
      return this.api.get('/versioned/instruments', {limit: 200, cursor});
    }

    getVersionedSeries(kind: 'prices' | 'features' | 'predictions', instrument: number, timeframe: string, limit: number, horizon?: string): Observable<VersionedPage<VersionedPoint>> {
      return this.api.get(`/versioned/${kind}`, {instrument_version_id: instrument, timeframe, limit: Math.min(limit, 200), horizon});
    }

  }