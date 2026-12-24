import type { AlphaSignal, RiskVector, Sentiment } from './engine';

export type Band = 'high' | 'mid' | 'low';
export const severityBand = (s: number): Band => (s > 8 ? 'high' : s > 5 ? 'mid' : 'low');
export const RISK_LEVEL: Record<Band, string> = { high: 'Critical', mid: 'Elevated', low: 'Guarded' };

export const SENTIMENT_LABEL: Record<Sentiment, string> = {
  BULLISH_COMMODITY: 'Bullish',
  BEARISH_COMMODITY: 'Bearish',
  NEUTRAL: 'Neutral',
};

export const ACTION_LABEL: Record<AlphaSignal['action'], string> = {
  'STRONG BUY': 'Strong buy',
  BUY: 'Buy',
  SELL: 'Sell',
  'STRONG SELL': 'Strong sell',
  MONITOR: 'Monitor',
};

export const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** The keyword rules give this name when the text matches no known place. */
export const isUnplaced = (v: RiskVector) => v.location.name === 'Global / Unresolved';

/** Says plainly where a report came from. */
export function sourceLabel(v: RiskVector) {
  if (v.source === 'SEED') return 'Sample report';
  const reader =
    v.source === 'GEMINI-1.5'
      ? 'read by Gemini 1.5'
      : isUnplaced(v)
        ? 'scored by keywords'
        : 'matched by keyword to a stock scenario';
  return v.simulated ? `Simulated report, ${reader}` : `Your report, ${reader}`;
}
