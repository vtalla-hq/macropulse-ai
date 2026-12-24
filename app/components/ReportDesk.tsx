'use client';

import { Loader2 } from 'lucide-react';
import { HAS_AI_KEY, type RiskVector } from '../lib/engine';

export function ReportDesk({
  text,
  onText,
  parsing,
  error,
  added,
  onSubmit,
  onSimulate,
}: {
  text: string;
  onText: (text: string) => void;
  parsing: boolean;
  error: string | null;
  added: RiskVector | null;
  onSubmit: () => void;
  onSimulate: () => void;
}) {
  return (
    <form
      className="desk"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <h2 className="heading-sm">
        <label htmlFor="report">Add a report</label>
      </h2>
      <p id="report-help" className="mt-1 text-[15px] text-muted">
        Paste a wire story or port bulletin to place it on the map.{' '}
        {HAS_AI_KEY ? 'Gemini reads it.' : 'This demo reads it with keyword rules, not an AI model.'}
      </p>
      <textarea
        id="report"
        aria-describedby="report-help"
        value={text}
        onChange={(e) => onText(e.target.value)}
        placeholder="Paste report text"
        className="field"
      />
      <div className="mt-3 flex gap-2">
        <button type="submit" disabled={parsing || !text.trim()} className="btn btn-primary flex-1">
          {parsing && <Loader2 size={16} className="motion-safe:animate-spin" aria-hidden="true" />}
          {parsing ? 'Reading' : 'Read report'}
        </button>
        <button type="button" onClick={onSimulate} disabled={parsing} className="btn btn-secondary flex-1">
          Simulate one
        </button>
      </div>
      <div role="status" className="text-sm">
        {!parsing && added && !error && (
          <p className="mt-3">
            Added {added.location.name}, severity {added.severity_score.toFixed(1)}.{' '}
            <a href="#lead" className="link inline-flex min-h-11 items-center lg:hidden">
              See it above
            </a>
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-down">
          {error}
        </p>
      )}
    </form>
  );
}
