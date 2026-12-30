import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

export const VERSIONED_HISTORY_ENABLED = new InjectionToken<boolean>('versioned history enabled', {
  providedIn: 'root',
  factory: () => environment.versionedHistoryEnabled,
});
