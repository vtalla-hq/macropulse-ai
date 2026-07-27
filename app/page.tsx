/*
  ─────────────────────────────────────────────────────────────────────────────
  MacroPulse AI — Supply Chain Sentiment & Commodity Market Correlation Engine
  Single-file Next.js 14 App Router page (app/page.tsx)

  INSTALL:
    npm install recharts framer-motion lucide-react clsx tailwind-merge

  SETUP:
    1. Drop this file into app/page.tsx of a Next.js 14 project with Tailwind.
    2. (Optional) Add a Gemini key to .env.local for live AI parsing:
         NEXT_PUBLIC_GEMINI_API_KEY=your_key_here
       Without a key, a built-in heuristic risk engine handles parsing so the
       app is fully functional out-of-the-box (no external deps required).
  ─────────────────────────────────────────────────────────────────────────────
*/

'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import {
  Activity,
  Radar,
  Zap,
  Globe2,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Satellite,
  Cpu,
  Ship,
  Droplets,
  Terminal,
  Loader2,
  Radio,
  Target,
  Clock,
  Sigma,
  ShieldAlert,
  Send,
  Sparkles,
  MinusCircle,
  X,
} from 'lucide-react';

/* ═══════════════════════════════════════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════════════════════════════════════ */

type Sentiment = 'BULLISH_COMMODITY' | 'BEARISH_COMMODITY' | 'NEUTRAL';

interface GeoPoint {
  name: string;
  lat: number;
  lng: number;
}

interface RiskVector {
  id: string;
  headline: string;
  location: GeoPoint;
  primary_commodity: string;
  severity_score: number;
  affected_tickers: string[];
  market_mechanism: string;
  sentiment: Sentiment;
  timestamp: string;
  source: 'GEMINI-1.5' | 'LOCAL-HEURISTIC' | 'SEED';
}

interface ChartPoint {
  t: string;
  price: number;
  risk: number;
  projected: number | null;
}

interface MacroTab {
  id: string;
  label: string;
  ticker: string;
  unit: string;
  icon: React.ReactNode;
  priceColor: string;
  data: ChartPoint[];
  chokepoint: string;
}

interface AlphaSignal {
  id: string;
  action: 'STRONG BUY' | 'BUY' | 'SELL' | 'STRONG SELL' | 'MONITOR';
  instrument: string;
  thesis: string;
  tti: string; // time-to-retail-impact
  r: number; // correlation coefficient
  confidence: number; // 0-100
  bullish: boolean;
  vectorId: string;
}

/* ═══════════════════════════════════════════════════════════════════════════
   DETERMINISTIC DATA ENGINE (seeded PRNG → zero hydration mismatch)
   ═══════════════════════════════════════════════════════════════════════════ */

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a 60-tick correlated price/risk series. Risk spikes lead price
 * moves by ~2 ticks to visualize the "supply-chain-signal-precedes-price"
 * thesis the whole terminal is built on.
 */
function genSeries(
  seed: number,
  basePrice: number,
  vol: number,
  baseRisk: number,
  spikes: Array<{ at: number; riskDelta: number; priceDrift: number }>
): ChartPoint[] {
  const rnd = mulberry32(seed);
  const out: ChartPoint[] = [];
  let price = basePrice;
  let drift = 0;

  for (let i = 0; i < 60; i++) {
    let risk = baseRisk + (rnd() - 0.5) * 1.2;
    for (const s of spikes) {
      const d = i - s.at;
      if (d >= 0 && d < 10) risk += s.riskDelta * Math.exp(-d / 3.5);
      // price reacts ~2 ticks after risk spike, decays slower
      const pd = i - (s.at + 2);
      if (pd >= 0 && pd < 16) drift += s.priceDrift * Math.exp(-pd / 6) * 0.18;
    }
    risk = Math.min(9.8, Math.max(0.4, risk));
    price = price * (1 + drift * 0.01 + (rnd() - 0.5) * vol);
    drift *= 0.86;
    out.push({
      t: i === 59 ? 'NOW' : `T-${59 - i}`,
      price: Number(price.toFixed(2)),
      risk: Number(risk.toFixed(2)),
      projected: null,
    });
  }
  return out;
}

function pearson(xs: number[], ys: number[]): number {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const den = Math.sqrt(dx * dy);
  return den === 0 ? 0 : num / den;
}

/* ═══════════════════════════════════════════════════════════════════════════
   STATIC MARKET CONFIGURATION
   ═══════════════════════════════════════════════════════════════════════════ */

const MACRO_TABS: MacroTab[] = [
  {
    id: 'oil',
    label: 'Crude Oil vs. Hormuz Chokepoints',
    ticker: '$CL_F',
    unit: '$/bbl',
    icon: <Droplets size={14} />,
    priceColor: '#fbbf24',
    chokepoint: 'Strait of Hormuz · Bab el-Mandeb',
    data: genSeries(101, 74.2, 0.011, 3.1, [
      { at: 14, riskDelta: 3.4, priceDrift: 2.1 },
      { at: 38, riskDelta: 5.1, priceDrift: 3.6 },
      { at: 52, riskDelta: 2.2, priceDrift: 1.4 },
    ]),
  },
  {
    id: 'chips',
    label: 'Semiconductors vs. Taiwan Strait / RE Bans',
    ticker: '$SMH',
    unit: '$/share',
    icon: <Cpu size={14} />,
    priceColor: '#818cf8',
    chokepoint: 'Taiwan Strait · Ganzhou RE Corridor',
    data: genSeries(202, 231.5, 0.013, 2.6, [
      { at: 10, riskDelta: 2.8, priceDrift: -2.4 },
      { at: 31, riskDelta: 4.6, priceDrift: -3.1 },
      { at: 49, riskDelta: 3.3, priceDrift: -2.0 },
    ]),
  },
  {
    id: 'freight',
    label: 'Global Freight vs. Canal Congestion',
    ticker: '$ZIM / $BDRY',
    unit: 'Index',
    icon: <Ship size={14} />,
    priceColor: '#34d399',
    chokepoint: 'Suez · Panama · Ningbo-Zhoushan',
    data: genSeries(303, 1418, 0.014, 3.4, [
      { at: 18, riskDelta: 4.2, priceDrift: 3.0 },
      { at: 42, riskDelta: 5.6, priceDrift: 4.4 },
    ]),
  },
];

const SIM_SCENARIOS: string[] = [
  `FLASH — MARITIME SECURITY DESK (04:12 UTC): Multiple LNG carriers holding position outside the Strait of Hormuz after unidentified drone reconnaissance was reported over the eastbound traffic separation scheme. QatarEnergy has instructed two laden Q-Max vessels to reduce speed and await escort. Regional war-risk insurance premiums quoted up 40bps within the hour. Approximately 20% of global LNG and 21M bbl/day of crude transits this chokepoint.`,
  `PORT OPS BULLETIN — NINGBO-ZHOUSHAN (Day 4): The customs terminal work stoppage at Ningbo-Zhoushan, the world's busiest port by tonnage, has extended into a fourth day with no resolution from provincial mediators. Container dwell times have tripled to 9.2 days. Maersk and ONE have announced omission of Ningbo calls on three Transpacific loops, diverting to Shanghai Yangshan where yard utilization already exceeds 94%. Spot rates on TPEB lanes up 11% w/w.`,
  `WEATHER/MINING WIRE — ATACAMA REGION, CHILE: Flash flooding across the Atacama desert has forced Codelco and Antofagasta Minerals to halt operations at three copper mining complexes, including partial evacuation of the Chuquicamata open pit. Access roads to two concentrator plants are washed out; initial assessment suggests 10-14 days of lost throughput. Chile supplies ~27% of global mined copper. LME 3M copper reacted +1.2% in Asian hours.`,
];

/* ═══════════════════════════════════════════════════════════════════════════
   RISK VECTOR ENGINE — Gemini structured outputs w/ local heuristic fallback
   ═══════════════════════════════════════════════════════════════════════════ */

const GEMINI_API_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY ?? '';
const GEMINI_MODEL = 'gemini-1.5-flash';

const RISK_VECTOR_SCHEMA = {
  type: 'OBJECT',
  properties: {
    headline: { type: 'STRING', description: 'Clean 8-14 word terminal-style summary of the disruption.' },
    location: {
      type: 'OBJECT',
      properties: {
        name: { type: 'STRING' },
        lat: { type: 'NUMBER' },
        lng: { type: 'NUMBER' },
      },
      required: ['name', 'lat', 'lng'],
    },
    primary_commodity: {
      type: 'STRING',
      description: 'Single most impacted commodity, e.g. Crude Oil, Copper, Wheat, Semiconductors, LNG, Container Freight.',
    },
    severity_score: { type: 'NUMBER', description: 'Supply chain risk severity from 1.0 to 10.0.' },
    affected_tickers: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Tickers prefixed with $, e.g. $CL_F, $ZIM, $TSM, $BDRY.' },
    market_mechanism: {
      type: 'STRING',
      description: '1-2 sentences on why this disruption moves the commodity price before retail traders notice.',
    },
    sentiment: { type: 'STRING', enum: ['BULLISH_COMMODITY', 'BEARISH_COMMODITY', 'NEUTRAL'] },
  },
  required: ['headline', 'location', 'primary_commodity', 'severity_score', 'affected_tickers', 'market_mechanism', 'sentiment'],
} as const;

const ANALYST_PROMPT = `You are a senior macro-economic risk analyst at an institutional quant fund. Parse the following unstructured supply chain / geopolitical report into a strict risk vector. Estimate precise lat/lng for the epicenter. Severity reflects global supply chain impact (10 = systemic shock). Sentiment is relative to the PRIMARY COMMODITY's price (a supply disruption of a commodity is BULLISH for that commodity's price; a demand collapse is BEARISH). Return ONLY the JSON object.

REPORT:
`;

async function geminiAnalyze(text: string): Promise<Omit<RiskVector, 'id' | 'timestamp' | 'source'>> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: ANALYST_PROMPT + text }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: RISK_VECTOR_SCHEMA,
        },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini API error ${res.status}`);
  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) throw new Error('Empty Gemini response');
  const parsed = JSON.parse(raw);
  return {
    headline: String(parsed.headline),
    location: {
      name: String(parsed.location?.name ?? 'Unknown'),
      lat: Number(parsed.location?.lat ?? 0),
      lng: Number(parsed.location?.lng ?? 0),
    },
    primary_commodity: String(parsed.primary_commodity),
    severity_score: Math.min(10, Math.max(1, Number(parsed.severity_score))),
    affected_tickers: Array.isArray(parsed.affected_tickers) ? parsed.affected_tickers.map(String) : [],
    market_mechanism: String(parsed.market_mechanism),
    sentiment: (['BULLISH_COMMODITY', 'BEARISH_COMMODITY', 'NEUTRAL'].includes(parsed.sentiment)
      ? parsed.sentiment
      : 'NEUTRAL') as Sentiment,
  };
}

/** Offline heuristic engine — keyword-scored so the terminal works without an API key. */
function localAnalyze(text: string): Omit<RiskVector, 'id' | 'timestamp' | 'source'> {
  const t = text.toLowerCase();
  const has = (...ws: string[]) => ws.some((w) => t.includes(w));

  if (has('hormuz', 'lng tanker', 'drone', 'qatarenergy', 'bab el-mandeb', 'red sea')) {
    return {
      headline: 'Drone reconnaissance halts LNG tanker transits at Strait of Hormuz',
      location: { name: 'Strait of Hormuz', lat: 26.57, lng: 56.25 },
      primary_commodity: 'Crude Oil / LNG',
      severity_score: 8.7,
      affected_tickers: ['$CL_F', '$NG_F', '$BNO', '$FLNG', '$XOM'],
      market_mechanism:
        'War-risk premium repricing and tanker slow-steaming remove effective supply from spot cargoes within 24-48h, tightening prompt-month contracts before physical shortage data is visible to retail flows.',
      sentiment: 'BULLISH_COMMODITY',
    };
  }
  if (has('ningbo', 'port', 'terminal strike', 'strike', 'container', 'dwell')) {
    return {
      headline: 'Ningbo-Zhoushan customs terminal strike extends into day 4, carriers omit calls',
      location: { name: 'Port of Ningbo-Zhoushan', lat: 29.87, lng: 121.55 },
      primary_commodity: 'Container Freight',
      severity_score: 7.4,
      affected_tickers: ['$ZIM', '$BDRY', '$MATX', '$GSL'],
      market_mechanism:
        'Vessel diversions cascade yard congestion across adjacent hubs, compressing effective capacity; spot rate futures reprice on booking-window data that leads published freight indices by ~1 week.',
      sentiment: 'BULLISH_COMMODITY',
    };
  }
  if (has('atacama', 'copper', 'codelco', 'chuquicamata', 'mining', 'mine')) {
    return {
      headline: 'Atacama flash floods halt Chilean copper mining; 10-14 day throughput loss',
      location: { name: 'Atacama Desert, Chile', lat: -22.45, lng: -68.92 },
      primary_commodity: 'Copper',
      severity_score: 6.8,
      affected_tickers: ['$HG_F', '$FCX', '$SCCO', '$COPX'],
      market_mechanism:
        'Concentrate delivery gaps hit smelter TC/RCs and LME warehouse draw expectations immediately, while equity and ETF flows only react after visible inventory declines 1-2 weeks later.',
      sentiment: 'BULLISH_COMMODITY',
    };
  }
  if (has('taiwan', 'semiconductor', 'rare earth', 'tsmc', 'export ban', 'chip')) {
    return {
      headline: 'Taiwan Strait tension and rare-earth export controls threaten fab logistics',
      location: { name: 'Taiwan Strait', lat: 24.5, lng: 119.5 },
      primary_commodity: 'Semiconductors',
      severity_score: 8.1,
      affected_tickers: ['$SMH', '$TSM', '$NVDA', '$ASML'],
      market_mechanism:
        'Foundry input hedging and air-freight substitution costs compress forward gross margins; supply-chain purchasing data leads sell-side estimate revisions by several weeks.',
      sentiment: 'BEARISH_COMMODITY',
    };
  }
  // Generic scoring path for arbitrary pasted text
  const sevHits =
    (has('halt', 'halts', 'halted', 'closure', 'blockade') ? 2.2 : 0) +
    (has('strike', 'flood', 'attack', 'explosion', 'sanction') ? 1.8 : 0) +
    (has('shortage', 'delay', 'congestion', 'diverted') ? 1.2 : 0);
  const severity = Math.min(9.5, 3.2 + sevHits);
  return {
    headline: text.split(/[.\n]/)[0].slice(0, 90) || 'Unclassified supply chain disruption detected',
    location: { name: 'Global / Unresolved', lat: 12, lng: 4 },
    primary_commodity: has('wheat', 'grain') ? 'Wheat' : has('gas', 'lng') ? 'Natural Gas' : 'Diversified Basket',
    severity_score: Number(severity.toFixed(1)),
    affected_tickers: ['$DBC', '$BDRY'],
    market_mechanism:
      'Logistics rerouting raises landed cost of the marginal cargo; physical desks reprice forwards before the disruption reaches mainstream financial media.',
    sentiment: severity >= 5 ? 'BULLISH_COMMODITY' : 'NEUTRAL',
  };
}

async function analyzeReport(text: string): Promise<RiskVector> {
  let core: Omit<RiskVector, 'id' | 'timestamp' | 'source'>;
  let source: RiskVector['source'] = 'LOCAL-HEURISTIC';
  if (GEMINI_API_KEY) {
    try {
      core = await geminiAnalyze(text);
      source = 'GEMINI-1.5';
    } catch {
      core = localAnalyze(text); // graceful degradation on quota/network errors
    }
  } else {
    core = localAnalyze(text);
    await new Promise((r) => setTimeout(r, 900)); // simulate inference latency
  }
  const now = new Date();
  return {
    ...core,
    id: `RV-${now.getTime().toString(36).toUpperCase()}`,
    timestamp: now.toISOString().slice(11, 19) + 'Z',
    source,
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
   SIGNAL GENERATION
   ═══════════════════════════════════════════════════════════════════════════ */

function deriveSignal(v: RiskVector): AlphaSignal {
  const bullish = v.sentiment === 'BULLISH_COMMODITY';
  const sev = v.severity_score;
  const action: AlphaSignal['action'] =
    v.sentiment === 'NEUTRAL' ? 'MONITOR' : sev >= 8 ? (bullish ? 'STRONG BUY' : 'STRONG SELL') : sev >= 5.5 ? (bullish ? 'BUY' : 'SELL') : 'MONITOR';
  const primaryTicker = v.affected_tickers[0] ?? '$DBC';
  const instrument =
    action === 'MONITOR'
      ? `${primaryTicker} watchlist`
      : bullish
      ? `${primaryTicker} ${sev >= 8 ? '30Δ call options' : 'futures long'}`
      : `${primaryTicker} ${sev >= 8 ? '30Δ put options' : 'futures short'}`;
  const tti = sev >= 8 ? '24–36 hrs' : sev >= 5.5 ? '36–48 hrs' : '3–5 days';
  const r = Number((0.62 + (sev / 10) * 0.3).toFixed(2));
  const confidence = Math.round(Math.min(97, 48 + sev * 5.2));
  return {
    id: `SIG-${v.id}`,
    action,
    instrument,
    thesis:
      action === 'MONITOR'
        ? `${v.primary_commodity} basis risk elevated — awaiting confirmation from physical market data.`
        : `${v.primary_commodity} ${bullish ? 'supply deficit' : 'demand/margin compression'} projected in T+${sev >= 8 ? 7 : 14} days.`,
    tti,
    r,
    confidence,
    bullish,
    vectorId: v.id,
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
   SEED STATE (deterministic — safe for SSR hydration)
   ═══════════════════════════════════════════════════════════════════════════ */

const SEED_VECTORS: RiskVector[] = [
  {
    id: 'RV-SEED-RS1',
    headline: 'Red Sea transit insurance premiums elevated; carriers maintain Cape routing',
    location: { name: 'Bab el-Mandeb Strait', lat: 12.58, lng: 43.33 },
    primary_commodity: 'Container Freight',
    severity_score: 6.4,
    affected_tickers: ['$ZIM', '$BDRY', '$FRO'],
    market_mechanism:
      'Cape of Good Hope routing adds 10-14 days per rotation, structurally removing ~9% of effective TEU-mile capacity from Asia-Europe lanes.',
    sentiment: 'BULLISH_COMMODITY',
    timestamp: '02:14:07Z',
    source: 'SEED',
  },
  {
    id: 'RV-SEED-TW1',
    headline: 'Elevated PLA naval activity logged near Taiwan Strait median line',
    location: { name: 'Taiwan Strait', lat: 24.5, lng: 119.5 },
    primary_commodity: 'Semiconductors',
    severity_score: 4.3,
    affected_tickers: ['$SMH', '$TSM'],
    market_mechanism:
      'Insurance and charter repricing on trans-strait logistics precedes any fab output disruption, pressuring forward hardware margins.',
    sentiment: 'BEARISH_COMMODITY',
    timestamp: '23:48:51Z',
    source: 'SEED',
  },
];

/* ═══════════════════════════════════════════════════════════════════════════
   SMALL UI PRIMITIVES
   ═══════════════════════════════════════════════════════════════════════════ */

function severityColor(sev: number): { dot: string; ring: string; text: string; border: string } {
  if (sev > 8)
    return { dot: 'bg-rose-500', ring: 'bg-rose-500/40', text: 'text-rose-400', border: 'border-rose-500/50' };
  if (sev > 5)
    return { dot: 'bg-orange-400', ring: 'bg-orange-400/40', text: 'text-orange-400', border: 'border-orange-400/50' };
  return { dot: 'bg-yellow-300', ring: 'bg-yellow-300/40', text: 'text-yellow-300', border: 'border-yellow-300/50' };
}

function sentimentBadge(s: Sentiment) {
  if (s === 'BULLISH_COMMODITY')
    return { label: 'BULLISH', cls: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30', icon: <TrendingUp size={11} /> };
  if (s === 'BEARISH_COMMODITY')
    return { label: 'BEARISH', cls: 'text-rose-400 bg-rose-500/10 border-rose-500/30', icon: <TrendingDown size={11} /> };
  return { label: 'NEUTRAL', cls: 'text-slate-400 bg-slate-500/10 border-slate-500/30', icon: <MinusCircle size={11} /> };
}

const GlassCard: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`bg-slate-900/60 backdrop-blur-md border border-slate-800 rounded-xl ${className}`}>{children}</div>
);

const PanelTitle: React.FC<{ icon: React.ReactNode; title: string; right?: React.ReactNode }> = ({ icon, title, right }) => (
  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/80">
    <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-slate-400 uppercase">
      <span className="text-cyan-400">{icon}</span>
      {title}
    </div>
    {right}
  </div>
);

/* ═══════════════════════════════════════════════════════════════════════════
   GEOPOLITICAL RISK BOARD (custom, no external map API)
   ═══════════════════════════════════════════════════════════════════════════ */

const RiskBoard: React.FC<{
  vectors: RiskVector[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}> = ({ vectors, selectedId, onSelect }) => {
  const project = (lat: number, lng: number) => ({
    left: `${4 + ((lng + 180) / 360) * 92}%`,
    top: `${6 + ((90 - lat) / 180) * 84}%`,
  });

  return (
    <div className="relative h-[320px] overflow-hidden rounded-b-xl">
      <div
        className="absolute inset-0 opacity-[0.55]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(56,189,248,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.06) 1px, transparent 1px)',
          backgroundSize: '48px 40px',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 30% 20%, rgba(14,165,233,0.08), transparent 55%), radial-gradient(ellipse at 75% 70%, rgba(99,102,241,0.07), transparent 50%)',
        }}
      />
      <div className="absolute left-0 right-0 border-t border-dashed border-slate-700/60" style={{ top: '48%' }} />
      <div className="absolute top-0 bottom-0 border-l border-dashed border-slate-700/60" style={{ left: '50%' }} />
      <div className="absolute top-[46%] left-2 text-[9px] font-mono text-slate-600">0° EQ</div>

      <motion.div
        className="absolute top-0 bottom-0 w-24 pointer-events-none"
        style={{ background: 'linear-gradient(to right, transparent, rgba(34,211,238,0.07), transparent)' }}
        animate={{ left: ['-10%', '105%'] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'linear' }}
      />

      {vectors.map((v) => {
        const pos = project(v.location.lat, v.location.lng);
        const c = severityColor(v.severity_score);
        const selected = selectedId === v.id;
        return (
          <button
            key={v.id}
            onClick={() => onSelect(selected ? null : v.id)}
            className="absolute -translate-x-1/2 -translate-y-1/2 group focus:outline-none"
            style={pos}
            aria-label={`Focus disruption: ${v.headline}`}
          >
            <motion.span
              className={`absolute -inset-4 rounded-full ${c.ring}`}
              animate={{ scale: [0.4, 1.6], opacity: [0.7, 0] }}
              transition={{ duration: 2.1, repeat: Infinity, ease: 'easeOut' }}
            />
            <motion.span
              className={`absolute -inset-4 rounded-full ${c.ring}`}
              animate={{ scale: [0.4, 1.6], opacity: [0.7, 0] }}
              transition={{ duration: 2.1, repeat: Infinity, ease: 'easeOut', delay: 0.9 }}
            />
            <span
              className={`relative block h-3 w-3 rounded-full ${c.dot} ${
                selected ? 'ring-2 ring-cyan-300 ring-offset-2 ring-offset-slate-950' : ''
              } shadow-[0_0_12px_2px_rgba(244,63,94,0.35)]`}
            />
            <div
              className={`absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap rounded border border-slate-700 bg-slate-950/95 px-2 py-1 text-left transition-opacity ${
                selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
              }`}
            >
              <div className="text-[10px] font-mono text-slate-200">{v.location.name}</div>
              <div className={`text-[10px] font-mono ${c.text}`}>SEV {v.severity_score.toFixed(1)} · {v.primary_commodity}</div>
            </div>
          </button>
        );
      })}

      <div className="absolute bottom-2 left-3 flex items-center gap-3 rounded-md border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 font-mono text-[9px] text-slate-400">
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" /> SEV &gt; 8</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-orange-400" /> SEV &gt; 5</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-yellow-300" /> SEV &lt; 5</span>
      </div>
      {selectedId && (
        <button
          onClick={() => onSelect(null)}
          className="absolute top-2 right-3 flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 font-mono text-[10px] text-cyan-300 hover:bg-cyan-500/20"
        >
          <X size={10} /> CLEAR FILTER
        </button>
      )}
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   CHART TOOLTIP
   ═══════════════════════════════════════════════════════════════════════════ */

const QuantTooltip: React.FC<any> = ({ active, payload, label, unit }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 font-mono text-[11px] shadow-xl">
      <div className="mb-1 text-slate-500">{label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-6">
          <span style={{ color: p.color }}>{p.name}</span>
          <span className="text-slate-200">
            {p.dataKey === 'risk' ? Number(p.value).toFixed(2) : `${Number(p.value).toFixed(2)} ${unit}`}
          </span>
        </div>
      ))}
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   MAIN PAGE
   ═══════════════════════════════════════════════════════════════════════════ */

export default function MacroPulsePage() {
  const [vectors, setVectors] = useState<RiskVector[]>(SEED_VECTORS);
  const [signals, setSignals] = useState<AlphaSignal[]>(SEED_VECTORS.map(deriveSignal));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>('oil');
  const [rawText, setRawText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [latestVector, setLatestVector] = useState<RiskVector | null>(null);
  const [clock, setClock] = useState('--:--:--');
  const [simIndex, setSimIndex] = useState(0);

  useEffect(() => {
    const tick = () => setClock(new Date().toISOString().slice(11, 19) + ' UTC');
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const tab = useMemo(() => MACRO_TABS.find((t) => t.id === activeTab) ?? MACRO_TABS[0], [activeTab]);

  const displayData = useMemo<ChartPoint[]>(() => {
    if (!latestVector) return tab.data;
    const n = tab.data.length;
    const rampStart = n - 9;
    const dir = latestVector.sentiment === 'BEARISH_COMMODITY' ? -1 : latestVector.sentiment === 'BULLISH_COMMODITY' ? 1 : 0.15;
    const anchor = tab.data[rampStart].price;
    return tab.data.map((p, i) => {
      if (i < rampStart) return p;
      const k = i - rampStart;
      const blended = p.risk + (latestVector.severity_score - p.risk) * Math.min(1, k / 5);
      const projected = anchor * (1 + dir * (latestVector.severity_score / 10) * 0.011 * k * k * 0.35);
      return { ...p, risk: Number(blended.toFixed(2)), projected: Number(projected.toFixed(2)) };
    });
  }, [tab, latestVector]);

  const corr = useMemo(() => {
    const r = pearson(displayData.map((d) => d.price), displayData.map((d) => d.risk));
    return Number(Math.abs(r).toFixed(2));
  }, [displayData]);

  const visibleVectors = useMemo(
    () => (selectedId ? vectors.filter((v) => v.id === selectedId) : vectors),
    [vectors, selectedId]
  );
  const visibleSignals = useMemo(
    () => (selectedId ? signals.filter((s) => s.vectorId === selectedId) : signals),
    [signals, selectedId]
  );

  const ingest = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || parsing) return;
      setParsing(true);
      setParseError(null);
      try {
        const vector = await analyzeReport(trimmed);
        setVectors((prev) => [vector, ...prev].slice(0, 12));
        setSignals((prev) => [deriveSignal(vector), ...prev].slice(0, 12));
        setLatestVector(vector);
        setSelectedId(vector.id);
        setRawText('');
      } catch (e) {
        setParseError(e instanceof Error ? e.message : 'Risk vector extraction failed.');
      } finally {
        setParsing(false);
      }
    },
    [parsing]
  );

  const simulate = useCallback(() => {
    const scenario = SIM_SCENARIOS[simIndex % SIM_SCENARIOS.length];
    setSimIndex((i) => i + 1);
    setRawText(scenario);
    void ingest(scenario);
  }, [simIndex, ingest]);

  const maxSev = vectors.reduce((m, v) => Math.max(m, v.severity_score), 0);
  const threatLevel = maxSev > 8 ? 'CRITICAL' : maxSev > 5 ? 'ELEVATED' : 'GUARDED';
  const threatCls = maxSev > 8 ? 'text-rose-400 border-rose-500/40 bg-rose-500/10' : maxSev > 5 ? 'text-orange-400 border-orange-400/40 bg-orange-400/10' : 'text-yellow-300 border-yellow-300/40 bg-yellow-300/10';

  return (
    <main className="min-h-screen bg-slate-950 text-slate-200 antialiased selection:bg-cyan-500/30">
      <div className="pointer-events-none fixed inset-0" style={{ background: 'radial-gradient(1100px 500px at 50% -10%, rgba(8,145,178,0.12), transparent 60%)' }} />

      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/10">
              <Activity size={18} className="text-cyan-400" />
              <motion.span
                className="absolute inset-0 rounded-lg border border-cyan-400/50"
                animate={{ opacity: [0.6, 0, 0.6] }}
                transition={{ duration: 2.4, repeat: Infinity }}
              />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-wide">
                MACROPULSE <span className="text-cyan-400">AI</span>
              </h1>
              <p className="font-mono text-[10px] text-slate-500">SUPPLY CHAIN SENTIMENT × COMMODITY CORRELATION ENGINE</p>
            </div>
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px]">
            <span className={`hidden items-center gap-1.5 rounded-md border px-2.5 py-1 md:flex ${threatCls}`}>
              <ShieldAlert size={12} /> THREAT: {threatLevel}
            </span>
            <span className="hidden items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-slate-400 sm:flex">
              <Radio size={12} className="text-emerald-400" /> FEED: LIVE
            </span>
            <span className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-cyan-300">
              <Clock size={12} /> {clock}
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1600px] p-5 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <GlassCard className="lg:col-span-8 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                {MACRO_TABS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-xs transition-all ${
                      activeTab === t.id
                        ? 'bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.15)]'
                        : 'border border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    {t.icon}
                    <span>{t.ticker}</span>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3 font-mono text-xs">
                <span className="text-slate-400">CHOKEPOINT: <strong className="text-slate-200">{tab.chokepoint}</strong></span>
                <span className="rounded bg-slate-800/80 px-2 py-0.5 text-cyan-400 border border-slate-700/60">
                  |r| = {corr}
                </span>
              </div>
            </div>

            <div className="p-4 flex-1 min-h-[360px]">
              <div className="mb-3 flex items-center justify-between font-mono text-xs text-slate-400">
                <span>{tab.label}</span>
                <span className="flex items-center gap-4">
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: tab.priceColor }} /> Price ({tab.unit})</span>
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-cyan-400" /> Supply Chain Risk Index (0-10)</span>
                </span>
              </div>
              <div className="h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={displayData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" opacity={0.6} />
                    <XAxis dataKey="t" stroke="#475569" fontSize={10} tickLine={false} />
                    <YAxis yAxisId="price" orientation="left" stroke={tab.priceColor} domain={['auto', 'auto']} fontSize={10} tickLine={false} />
                    <YAxis yAxisId="risk" orientation="right" stroke="#22d3ee" domain={[0, 10]} fontSize={10} tickLine={false} />
                    <Tooltip content={<QuantTooltip unit={tab.unit} />} />
                    <Area yAxisId="risk" type="monotone" dataKey="risk" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.08} strokeWidth={2} name="Risk Index" />
                    <Line yAxisId="price" type="monotone" dataKey="price" stroke={tab.priceColor} strokeWidth={2} dot={false} name="Commodity Price" />
                    {displayData.some((d) => d.projected !== null) && (
                      <Line yAxisId="price" type="monotone" dataKey="projected" stroke="#f43f5e" strokeWidth={2} strokeDasharray="4 4" dot={false} name="Projected Path" />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="lg:col-span-4 flex flex-col">
            <PanelTitle icon={<Zap size={14} />} title="AI Ingestion Desk" />
            <div className="p-4 flex-1 flex flex-col gap-3">
              <p className="font-mono text-xs text-slate-400">
                Paste any unstructured wire report, news flash, or maritime bulletin below to extract a real-time risk vector.
              </p>
              <textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste wire text here or click Simulate scenario..."
                className="w-full flex-1 min-h-[120px] rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200 placeholder-slate-600 focus:border-cyan-500/50 focus:outline-none resize-none"
              />
              {parseError && <div className="rounded bg-rose-500/10 border border-rose-500/30 p-2 font-mono text-xs text-rose-400">{parseError}</div>}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => void ingest(rawText)}
                  disabled={parsing || !rawText.trim()}
                  className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-cyan-500/20 border border-cyan-500/40 px-4 py-2.5 font-mono text-xs font-semibold text-cyan-300 hover:bg-cyan-500/30 disabled:opacity-50 transition-all shadow-[0_0_20px_rgba(6,182,212,0.1)]"
                >
                  {parsing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  <span>{parsing ? 'EXTRACTING VECTOR...' : 'PARSE RISK VECTOR'}</span>
                </button>
                <button
                  onClick={simulate}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 font-mono text-xs text-slate-300 hover:border-slate-600 hover:bg-slate-800 transition-all"
                >
                  <Terminal size={14} className="text-cyan-400" />
                  <span>SIMULATE</span>
                </button>
              </div>
            </div>
          </GlassCard>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <GlassCard className="lg:col-span-7 flex flex-col">
            <PanelTitle icon={<Globe2 size={14} />} title="Global Chokepoint Risk Radar" right={<span className="font-mono text-[10px] text-slate-500">Interactive Map</span>} />
            <RiskBoard vectors={vectors} selectedId={selectedId} onSelect={setSelectedId} />
          </GlassCard>

          <GlassCard className="lg:col-span-5 flex flex-col">
            <PanelTitle icon={<Target size={14} />} title="Alpha Signals & TTI Desk" right={<span className="font-mono text-[10px] text-slate-500">{visibleSignals.length} Active Signals</span>} />
            <div className="p-4 space-y-3 max-h-[320px] overflow-y-auto">
              {visibleSignals.map((sig) => {
                const vec = vectors.find((v) => v.id === sig.vectorId);
                const badge = sentimentBadge(vec?.sentiment ?? 'NEUTRAL');
                return (
                  <div key={sig.id} className="rounded-lg border border-slate-800 bg-slate-950 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${badge.cls}`}>
                        {badge.icon} {sig.action}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">TTI: <strong className="text-slate-200">{sig.tti}</strong></span>
                    </div>
                    <div className="font-mono text-xs text-slate-200 font-semibold">{sig.instrument}</div>
                    <p className="font-mono text-[11px] text-slate-400">{sig.thesis}</p>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-900 font-mono text-[10px] text-slate-500">
                      <span>Correlation r = {sig.r}</span>
                      <span>Model Confidence: {sig.confidence}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        </div>

        <GlassCard>
          <PanelTitle icon={<Satellite size={14} />} title="Active Risk Vectors & Mechanism Log" right={<span className="font-mono text-[10px] text-slate-500">{visibleVectors.vectors?.length ?? visibleVectors.length} vectors tracked</span>} />
          <div className="divide-y divide-slate-800/80">
            {visibleVectors.map((v) => {
              const c = severityColor(v.severity_score);
              const badge = sentimentBadge(v.sentiment);
              return (
                <div key={v.id} className="p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-4 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`inline-block h-2.5 w-2.5 rounded-full ${c.dot}`} />
                      <span className="font-mono text-[10px] text-slate-400">{v.timestamp} · {v.source}</span>
                    </div>
                    <div className="font-mono text-xs font-semibold text-slate-200">{v.headline}</div>
                    <div className="font-mono text-[10px] text-cyan-400">{v.location.name}</div>
                  </div>
                  <div className="md:col-span-2 flex flex-wrap gap-1">
                    {v.affected_tickers.map((t) => (
                      <span key={t} className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-300 border border-slate-800">
                        {t}
                      </span>
                    ))}
                  </div>
                  <div className="md:col-span-4 font-mono text-[11px] text-slate-400">
                    {v.market_mechanism}
                  </div>
                  <div className="md:col-span-2 flex items-center justify-end gap-3">
                    <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] ${badge.cls}`}>
                      {badge.icon} {badge.label}
                    </span>
                    <span className={`font-mono text-xs font-bold ${c.text}`}>SEV {v.severity_score.toFixed(1)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </GlassCard>
      </div>
    </main>
  );
}