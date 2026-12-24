'use client';

import { useCallback, useMemo, useState } from 'react';
import { ChokepointMap } from './components/ChokepointMap';
import { Header } from './components/Header';
import { PricePanel } from './components/PricePanel';
import { ReportDesk } from './components/ReportDesk';
import { ReportLog, SentimentMark } from './components/ReportLog';
import { Severity } from './components/Severity';
import { SEED_VECTORS, SIM_SCENARIOS, analyzeReport, deriveSignal, type AlphaSignal, type RiskVector } from './lib/engine';
import { ACTION_LABEL, RISK_LEVEL, severityBand, sourceLabel } from './lib/format';

/** Moves keyboard focus to a heading when the control that was used disappears. */
const focusHeading = (id: string, preventScroll = false) => {
  const el = document.getElementById(id);
  el?.focus({ preventScroll: true });
  if (!preventScroll) el?.scrollIntoView();
};

export default function MacroPulsePage() {
  const [vectors, setVectors] = useState<RiskVector[]>(SEED_VECTORS);
  const [signals, setSignals] = useState<AlphaSignal[]>(SEED_VECTORS.map(deriveSignal));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('oil');
  const [rawText, setRawText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [latestVector, setLatestVector] = useState<RiskVector | null>(null);
  const [simIndex, setSimIndex] = useState(0);

  const worst = useMemo(() => vectors.reduce((a, b) => (b.severity_score > a.severity_score ? b : a)), [vectors]);
  const selected = vectors.find((v) => v.id === selectedId);
  // The page leads with the selected report, or else the most severe one.
  const focus = selected ?? worst;
  const focusSignal = signals.find((s) => s.vectorId === focus.id);

  const ingest = useCallback(
    async (text: string, simulated = false) => {
      const trimmed = text.trim();
      if (!trimmed || parsing) return;
      setParsing(true);
      setParseError(null);
      try {
        const vector = { ...(await analyzeReport(trimmed)), simulated };
        setVectors((prev) => [vector, ...prev].slice(0, 12));
        setSignals((prev) => [deriveSignal(vector), ...prev].slice(0, 12));
        setLatestVector(vector);
        setSelectedId(vector.id);
        setRawText('');
        // Stacked layout: the result appears above the form, so bring it into view.
        if (matchMedia('(max-width: 1023px)').matches) document.getElementById('lead')?.scrollIntoView();
      } catch (e) {
        setParseError(e instanceof Error ? e.message : 'Could not read that report.');
      } finally {
        setParsing(false);
      }
    },
    [parsing]
  );

  const simulate = useCallback(() => {
    if (parsing) return;
    const scenario = SIM_SCENARIOS[simIndex % SIM_SCENARIOS.length];
    setSimIndex((i) => i + 1);
    setRawText(scenario);
    void ingest(scenario, true);
  }, [simIndex, ingest, parsing]);

  return (
    <>
      <Header />
      <main className="page">
        <div className="overview">
          <section className="lead" aria-labelledby="lead">
            <p className="text-[15px]">
              Overall risk: <strong>{RISK_LEVEL[severityBand(worst.severity_score)]}</strong>
              {focus !== worst && ` (${worst.severity_score.toFixed(1)} at ${worst.location.name})`}
            </p>
            <h2 id="lead" tabIndex={-1} className="lead-title">{focus.headline}</h2>
            <p className="mt-3 flex items-center gap-2.5 text-[15px]">
              <Severity score={focus.severity_score} />
              <span>
                {focus.location.name}
                <span className="block text-sm text-muted">{sourceLabel(focus)}</span>
              </span>
            </p>
            {focusSignal && (
              <div className="lead-signal">
                <SentimentMark sentiment={focus.sentiment} /> for {focus.primary_commodity}
                <span className="block">
                  <strong>{ACTION_LABEL[focusSignal.action]}</strong> {focusSignal.instrument}, {focusSignal.tti}
                </span>
              </div>
            )}
          </section>

          <section id="map" className="map-area" aria-label="Where it is happening">
            <ChokepointMap
              vectors={vectors}
              focus={focus}
              selectedId={selectedId}
              activeTab={activeTab}
              onSelect={setSelectedId}
            />
            <div className="legend">
              <span>
                <i className="severity severity-high" /> Severity over 8
              </span>
              <span>
                <i className="severity severity-mid" /> Over 5
              </span>
              <span>
                <i className="severity severity-low" /> 5 or less
              </span>
              <span>
                <svg width="26" height="6" aria-hidden="true"><path d="M0 3h26" className="lane-hit" pathLength={1} /></svg>
                Usual lanes through this place
              </span>
              <span className="text-muted min-[850px]:hidden">Swipe the map for the rest</span>
              {selectedId && (
                <button
                  type="button"
                  className="link min-h-11"
                  onClick={() => {
                    setSelectedId(null);
                    focusHeading('lead', true);
                  }}
                >
                  Clear filter
                </button>
              )}
            </div>
          </section>

          <ReportDesk
            text={rawText}
            onText={setRawText}
            parsing={parsing}
            error={parseError}
            added={latestVector}
            onSubmit={() => void ingest(rawText)}
            onSimulate={simulate}
          />
        </div>

        <PricePanel activeTab={activeTab} onTab={setActiveTab} latest={latestVector} />

        <ReportLog
          vectors={selected ? [selected] : vectors}
          signals={signals}
          total={vectors.length}
          selectedId={selected ? selected.id : null}
          onShow={(id) => {
            setSelectedId(id);
            focusHeading('lead');
          }}
          onShowAll={() => {
            setSelectedId(null);
            focusHeading('reports', true);
          }}
        />
      </main>
      <footer className="page footer">
        Demo with sample reports and simulated prices. Not trading advice. Shipping lanes are schematic, not for
        navigation. Coastline: Natural Earth.
      </footer>
    </>
  );
}
