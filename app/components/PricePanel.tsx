'use client';

import { useMemo } from 'react';
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { MACRO_TABS, pearson, withLatestReport, type ChartPoint, type RiskVector } from '../lib/engine';
import { money } from '../lib/format';

const INK = '#4a5b68';
const GRID = '#d9e3e8';
const PRICE = '#0b62a8';
const RISK = '#b01e6b';
const X_TICKS = ['T-59', 'T-45', 'T-30', 'T-15', 'NOW'];
const axis = { stroke: GRID, tick: { fill: INK, fontSize: 13 }, tickLine: false } as const;
const margin = { top: 8, right: 20, left: 0, bottom: 0 };

function PriceTooltip({ active, payload, unit }: { active?: boolean; payload?: readonly { payload?: ChartPoint }[]; unit: string }) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return (
    <div className="tooltip">
      <div className="text-muted">{p.t}</div>
      <dl>
        <dt>Price</dt>
        <dd>{money(p.price)} {unit}</dd>
        {p.projected !== null && (
          <>
            <dt>Projected</dt>
            <dd>{money(p.projected)} {unit}</dd>
          </>
        )}
        <dt>Risk index</dt>
        <dd>{p.risk.toFixed(2)}</dd>
      </dl>
    </div>
  );
}

export function PricePanel({
  activeTab,
  onTab,
  latest,
}: {
  activeTab: string;
  onTab: (id: string) => void;
  latest: RiskVector | null;
}) {
  const tab = MACRO_TABS.find((t) => t.id === activeTab) ?? MACRO_TABS[0];
  const data = useMemo(() => withLatestReport(tab.data, latest), [tab, latest]);
  const corr = useMemo(
    () => Math.abs(pearson(data.map((d) => d.price), data.map((d) => d.risk))).toFixed(2),
    [data]
  );
  const now = data[data.length - 1];

  return (
    <section aria-labelledby="prices">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <h2 id="prices" className="heading">Prices and risk</h2>
          <p className="mt-1 max-w-[62ch] text-muted">
            Simulated series, 60 ticks. Not market quotes.
            {latest && ' The projection uses only the latest report\u2019s severity and direction, whichever market it concerns.'}
          </p>
        </div>
        <div className="tabs" role="group" aria-label="Market">
          {MACRO_TABS.map((t) => (
            <button key={t.id} type="button" aria-pressed={t.id === tab.id} onClick={() => onTab(t.id)}>
              <span className="block font-semibold">{t.label.split(' vs. ')[0]}</span>
              <span className="block text-[13px]">{t.ticker}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-x-10 gap-y-6 lg:grid-cols-[250px_minmax(0,1fr)]">
        <div>
          <h3 className="font-semibold">{tab.label}</h3>
          <dl className="readouts">
            <div>
              <dt>Price now</dt>
              <dd>
                <strong>{money(now.price)}</strong> {tab.unit}
              </dd>
            </div>
            <div>
              <dt>Risk index now</dt>
              <dd>
                <strong>{now.risk.toFixed(2)}</strong> of 10
              </dd>
            </div>
            <div>
              <dt>Price and risk correlation, |r|</dt>
              <dd>
                <strong>{corr}</strong>
              </dd>
            </div>
            <div>
              <dt>Chokepoints</dt>
              <dd>{tab.chokepoint}</dd>
            </div>
          </dl>
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-5 text-sm">
            <span className="flex items-center gap-2">
              <svg width="20" height="4" aria-hidden="true"><path d="M0 2h20" stroke={PRICE} strokeWidth="2.5" /></svg>
              Price ({tab.unit})
            </span>
            {latest && (
              <span className="flex items-center gap-2">
                <svg width="20" height="4" aria-hidden="true"><path d="M0 2h20" stroke={PRICE} strokeWidth="2.5" strokeDasharray="5 3" /></svg>
                Projected from the latest report
              </span>
            )}
          </div>
          <div className="mt-1 h-[230px] lg:h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} syncId="market" margin={{ ...margin, bottom: 9 }} title={`${tab.label}: simulated price`}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="t" hide />
                <YAxis {...axis} axisLine={false} width={48} domain={['auto', 'auto']} interval={0} />
                <Tooltip content={<PriceTooltip unit={tab.unit} />} cursor={{ stroke: INK }} />
                <Line type="monotone" dataKey="price" stroke={PRICE} strokeWidth={2.5} dot={false} isAnimationActive={false} />
                {latest && (
                  <Line key={latest.id} type="monotone" dataKey="projected" stroke={PRICE} strokeWidth={2.5} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex items-center gap-2 text-sm">
            <svg width="20" height="4" aria-hidden="true"><path d="M0 2h20" stroke={RISK} strokeWidth="2.5" /></svg>
            Supply chain risk index (0-10)
          </div>
          <div className="mt-1 h-[150px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} syncId="market" margin={margin} title={`${tab.label}: simulated risk index`}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="t" {...axis} ticks={X_TICKS} interval={0} />
                <YAxis {...axis} axisLine={false} width={48} domain={[0, 10]} ticks={[0, 5, 10]} />
                <Tooltip content={() => null} cursor={{ stroke: INK }} />
                <Area type="monotone" dataKey="risk" stroke={RISK} strokeWidth={2.5} fill={RISK} fillOpacity={0.1} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <details className="mt-2 text-sm">
            <summary className="link inline-flex min-h-11 cursor-pointer items-center">Show the numbers</summary>
            <div className="max-h-72 overflow-auto border border-line bg-white" tabIndex={0} role="group" aria-label="Chart numbers">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Tick</th>
                    <th scope="col">Price</th>
                    <th scope="col">Risk</th>
                    {latest && <th scope="col">Projected</th>}
                  </tr>
                </thead>
                <tbody>
                  {data.map((d) => (
                    <tr key={d.t}>
                      <th scope="row">{d.t}</th>
                      <td>{money(d.price)}</td>
                      <td>{d.risk.toFixed(2)}</td>
                      {latest && <td>{d.projected === null ? '' : money(d.projected)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}
