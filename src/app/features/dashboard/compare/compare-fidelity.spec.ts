import { TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { CompareComponent } from './compare.component';
import { AssetsService } from '../../../core/services/assets.service';
import { CompareService } from '../../../core/services/compare.service';
import { HistoryService } from '../../../core/services/history.service';

describe('CompareComponent correlation fidelity', () => {
  it('matches timestamps and returns no correlation for unmatched or constant data', () => {
    TestBed.configureTestingModule({providers: [FormBuilder, {provide: AssetsService, useValue: {list: () => of([])}}, {provide: CompareService, useValue: {}}, {provide: HistoryService, useValue: {}}]});
    const component = TestBed.runInInjectionContext(() => new CompareComponent());
    const correlate = (component as any).correlation.bind(component);
    expect(correlate([{time: 1, value: 2}, {time: 2, value: 3}], [{time: 3, value: 2}, {time: 4, value: 3}])).toBeNull();
    expect(correlate([{time: 1, value: 2}, {time: 2, value: 2}], [{time: 1, value: 3}, {time: 2, value: 4}])).toBeNull();
    expect(correlate([{time: 2, value: 4}, {time: 1, value: 2}], [{time: 1, value: 1}, {time: 2, value: 2}])).toBeCloseTo(1);
  });
});
