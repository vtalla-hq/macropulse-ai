import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type { AlphaSignal, RiskVector, Sentiment } from '../lib/engine';
import { ACTION_LABEL, SENTIMENT_LABEL, sourceLabel } from '../lib/format';
import { Severity } from './Severity';

export function SentimentMark({ sentiment }: { sentiment: Sentiment }) {
  const Icon = sentiment === 'BULLISH_COMMODITY' ? TrendingUp : sentiment === 'BEARISH_COMMODITY' ? TrendingDown : Minus;
  const color = sentiment === 'BULLISH_COMMODITY' ? 'text-up' : sentiment === 'BEARISH_COMMODITY' ? 'text-down' : 'text-muted';
  return (
    <span className={`font-semibold whitespace-nowrap ${color}`}>
      <Icon size={16} aria-hidden="true" className="mr-1 inline align-[-2px]" />
      {SENTIMENT_LABEL[sentiment]}
    </span>
  );
}

export function ReportLog({
  vectors,
  signals,
  total,
  selectedId,
  onShow,
  onShowAll,
}: {
  vectors: RiskVector[];
  signals: AlphaSignal[];
  total: number;
  selectedId: string | null;
  onShow: (id: string) => void;
  onShowAll: () => void;
}) {
  return (
    <section aria-labelledby="reports">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div>
          <h2 id="reports" tabIndex={-1} className="heading">Reports and signals</h2>
          <p className="mt-1 max-w-[70ch] text-muted">
            Timing, r and confidence come from a formula on the severity score. They are not measured from market data.
          </p>
        </div>
        {selectedId ? (
          <button type="button" className="btn btn-secondary" onClick={onShowAll}>
            Show all {total} reports
          </button>
        ) : (
          <span className="text-muted">{total} reports</span>
        )}
      </div>

      <ul className="mt-5 border-t-2 border-ink">
        {vectors.map((v) => {
          const signal = signals.find((s) => s.vectorId === v.id);
          return (
            <li key={v.id} className="report-row">
              <Severity score={v.severity_score} large />
              <div>
                <h3 className="text-lg leading-snug font-semibold">{v.headline}</h3>
                <p className="mt-1.5 text-sm text-muted">
                  {v.location.name}, {v.timestamp}
                  <br />
                  {sourceLabel(v)}
                </p>
                {v.id !== selectedId && (
                  <button type="button" className="link min-h-11 text-sm" onClick={() => onShow(v.id)}>
                    Show on map<span className="sr-only">: {v.headline}</span>
                  </button>
                )}
              </div>
              <div className="col-body">
                <p className="text-[15px]">{v.market_mechanism}</p>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <SentimentMark sentiment={v.sentiment} />
                  <span>{v.primary_commodity}</span>
                  {v.affected_tickers.map((t) => (
                    <span key={t} className="text-muted">{t}</span>
                  ))}
                </p>
              </div>
              {signal && (
                <div className="col-body signal">
                  <p className="text-lg leading-snug">
                    <strong>{ACTION_LABEL[signal.action]}</strong> {signal.instrument}
                  </p>
                  <p className="mt-1 text-[15px]">{signal.thesis}</p>
                  <dl className="signal-facts">
                    <dt>Time to retail impact</dt>
                    <dd>{signal.tti}</dd>
                    <dt>Correlation r</dt>
                    <dd>{signal.r}</dd>
                    <dt>Model confidence</dt>
                    <dd>{signal.confidence}%</dd>
                  </dl>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
