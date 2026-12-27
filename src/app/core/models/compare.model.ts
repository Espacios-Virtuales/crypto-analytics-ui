import type { ConfidenceLevel } from '../../shared/utils/signal-reading.utils';
import type {
  MacdContext,
  RsiContext,
  VolatilityLevel,
} from '../../shared/utils/technical-reading.utils';

export type CompareSignal = 'BUY' | 'SELL' | 'HOLD';

export interface CompareRow {
  asset: string;
  timeframe: string;
  horizon: string;
  status: 'valid' | 'partial' | 'empty' | 'error';
  issues: string[];
  price: number | null;
  prediction: number | null;
  expectedReturn: number | null;
  confidence: number | null;
  confidenceLevel: ConfidenceLevel | null;
  rsi: number | null;
  rsiContext: RsiContext;
  macd: number | null;
  macdContext: MacdContext;
  volatility: number | null;
  volatilityLevel: VolatilityLevel | null;
  signal: CompareSignal | null;
  signalStrength: number | null;
  asof_ts_utc: string | null;
}

export interface CompareVm {
  rows: CompareRow[];
  meta: {
    timeframe: string;
    horizon: string;
    count: number;
  };
}
