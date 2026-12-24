/*
  MacroPulse AI: data and report-reading engine.

  Everything here is demo data: the price and risk series are generated from a
  seeded random number, the starting reports are samples, and the Simulate
  scenarios are fictional.

  Optional: set NEXT_PUBLIC_GEMINI_API_KEY to have Gemini read pasted reports.
  A NEXT_PUBLIC_ value ships to every visitor's browser, so restrict that key.
*/

/* ═══════════════════════════════════════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════════════════════════════════════ */

export type Sentiment = 'BULLISH_COMMODITY' | 'BEARISH_COMMODITY' | 'NEUTRAL';

export interface GeoPoint {
  name: string;
  lat: number;
  lng: number;
}

export interface RiskVector {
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
  /** True when the text came from the Simulate button, not from the visitor. */
  simulated?: boolean;
}

export interface ChartPoint {
  t: string;
  price: number;
  risk: number;
  projected: number | null;
}

export interface MacroTab {
  id: string;
  label: string;
  ticker: string;
  unit: string;
  data: ChartPoint[];
  chokepoint: string;
}

export interface AlphaSignal {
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
   SIMULATED PRICE AND RISK SERIES (seeded PRNG → zero hydration mismatch)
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

export function pearson(xs: number[], ys: number[]): number {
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

export const MACRO_TABS: MacroTab[] = [
  {
    id: 'oil',
    label: 'Crude Oil vs. Hormuz Chokepoints',
    ticker: '$CL_F',
    unit: '$/bbl',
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
    chokepoint: 'Suez · Panama · Ningbo-Zhoushan',
    data: genSeries(303, 1418, 0.014, 3.4, [
      { at: 18, riskDelta: 4.2, priceDrift: 3.0 },
      { at: 42, riskDelta: 5.6, priceDrift: 4.4 },
    ]),
  },
];

export const SIM_SCENARIOS: string[] = [
  `FLASH — MARITIME SECURITY DESK (04:12 UTC): Multiple LNG carriers holding position outside the Strait of Hormuz after unidentified drone reconnaissance was reported over the eastbound traffic separation scheme. QatarEnergy has instructed two laden Q-Max vessels to reduce speed and await escort. Regional war-risk insurance premiums quoted up 40bps within the hour. Approximately 20% of global LNG and 21M bbl/day of crude transits this chokepoint.`,
  `PORT OPS BULLETIN — NINGBO-ZHOUSHAN (Day 4): The customs terminal work stoppage at Ningbo-Zhoushan, the world's busiest port by tonnage, has extended into a fourth day with no resolution from provincial mediators. Container dwell times have tripled to 9.2 days. Maersk and ONE have announced omission of Ningbo calls on three Transpacific loops, diverting to Shanghai Yangshan where yard utilization already exceeds 94%. Spot rates on TPEB lanes up 11% w/w.`,
  `WEATHER/MINING WIRE — ATACAMA REGION, CHILE: Flash flooding across the Atacama desert has forced Codelco and Antofagasta Minerals to halt operations at three copper mining complexes, including partial evacuation of the Chuquicamata open pit. Access roads to two concentrator plants are washed out; initial assessment suggests 10-14 days of lost throughput. Chile supplies ~27% of global mined copper. LME 3M copper reacted +1.2% in Asian hours.`,
];

/* ═══════════════════════════════════════════════════════════════════════════
   RISK VECTOR ENGINE — Gemini structured outputs w/ local heuristic fallback
   ═══════════════════════════════════════════════════════════════════════════ */

const GEMINI_API_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY ?? '';
/** Without a key, pasted text is read by the keyword rules in localAnalyze. */
export const HAS_AI_KEY = GEMINI_API_KEY !== '';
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

export async function analyzeReport(text: string): Promise<RiskVector> {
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

export function deriveSignal(v: RiskVector): AlphaSignal {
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

export const SEED_VECTORS: RiskVector[] = [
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
   CHART OVERLAY: blends the newest report into the last nine ticks
   ═══════════════════════════════════════════════════════════════════════════ */

export function withLatestReport(data: ChartPoint[], latest: RiskVector | null): ChartPoint[] {
  if (!latest) return data;
  const n = data.length;
  const rampStart = n - 9;
  const dir = latest.sentiment === 'BEARISH_COMMODITY' ? -1 : latest.sentiment === 'BULLISH_COMMODITY' ? 1 : 0.15;
  const anchor = data[rampStart].price;
  return data.map((p, i) => {
    if (i < rampStart) return p;
    const k = i - rampStart;
    const blended = p.risk + (latest.severity_score - p.risk) * Math.min(1, k / 5);
    const projected = anchor * (1 + dir * (latest.severity_score / 10) * 0.011 * k * k * 0.35);
    return { ...p, risk: Number(blended.toFixed(2)), projected: Number(projected.toFixed(2)) };
  });
}
