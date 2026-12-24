'use client';

import { useEffect, useRef } from 'react';
import type { RiskVector } from '../lib/engine';
import { LAND_PATH } from '../lib/land';
import { MAP, MAP_HEIGHT, project } from '../lib/projection';
import { LANES, PLACES, isNear, labelSide, lanesThrough } from '../lib/places';
import { Severity } from './Severity';

const at = (lat: number, lng: number) => {
  const { x, y } = project(lat, lng);
  return { left: `${(x / MAP.width) * 100}%`, top: `${(y / MAP_HEIGHT) * 100}%` };
};

const MERIDIANS = [-120, -90, -60, -30, 0, 30, 60, 90, 120, 150];
const PARALLELS = [60, 30, 0, -30];
const SEAS = [
  { name: 'Pacific Ocean', lat: -8, lng: -116 },
  { name: 'Atlantic Ocean', lat: 30, lng: -45 },
  { name: 'Indian Ocean', lat: -16, lng: 78 },
];

const degrees = (n: number, plus: string, minus: string) => (n === 0 ? '0°' : `${Math.abs(n)}°${n > 0 ? plus : minus}`);

export function ChokepointMap({
  vectors,
  focus,
  selectedId,
  activeTab,
  onSelect,
}: {
  vectors: RiskVector[];
  focus: RiskVector;
  selectedId: string | null;
  activeTab: string;
  onSelect: (id: string | null) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);

  // On narrow screens the map is wider than the page: bring the focused report into view.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const x = project(focus.location.lat, focus.location.lng).x / MAP.width;
    const still = !mounted.current || matchMedia('(prefers-reduced-motion: reduce)').matches;
    mounted.current = true;
    el.scrollTo({ left: x * el.scrollWidth - el.clientWidth * 0.42, behavior: still ? 'auto' : 'smooth' });
  }, [focus.id, focus.location.lat, focus.location.lng]);

  // One marker per location. It stands for the selected report there, or else the newest.
  const groups: RiskVector[][] = [];
  for (const v of vectors) {
    const group = groups.find((g) => isNear(g[0].location, v.location, 0.5));
    if (group) group.push(v);
    else groups.push([v]);
  }

  return (
    <div className="chart-frame">
      <div className="map-scroll" ref={scroller} tabIndex={0} role="group" aria-label="Map of shipping chokepoints and reports">
        <div className="map-sheet">
          <div className="graduation" aria-hidden="true" />
          <div className="map-plane">
            <svg viewBox={`0 0 ${MAP.width} ${MAP_HEIGHT}`} className="block h-auto w-full" aria-hidden="true">
              <g transform="scale(0.1)">
                <path d={LAND_PATH} className="shoal shoal-outer" />
                <path d={LAND_PATH} className="shoal shoal-inner" />
              </g>
              <g className="graticule">
                {MERIDIANS.map((lng) => {
                  const { x } = project(0, lng);
                  return <line key={lng} x1={x} x2={x} y1={0} y2={MAP_HEIGHT} />;
                })}
                {PARALLELS.map((lat) => {
                  const { y } = project(lat, 0);
                  return <line key={lat} x1={0} x2={MAP.width} y1={y} y2={y} />;
                })}
              </g>
              {LANES.map((lane) => (
                <path key={lane.id} d={lane.d} className="lane" />
              ))}
              <g key={focus.id}>
                {lanesThrough(focus.location).map((lane) => (
                  <path key={lane.id} d={lane.d} pathLength={1} className="lane-hit" />
                ))}
              </g>
              <g transform="scale(0.1)">
                <path d={LAND_PATH} className="land" />
              </g>
            </svg>

            {SEAS.map((s) => (
              <span key={s.name} className="sea-name" style={at(s.lat, s.lng)} aria-hidden="true">
                {s.name}
              </span>
            ))}
            {PARALLELS.map((lat) => (
              <span key={lat} className="degree degree-lat" style={{ top: at(lat, 0).top }} aria-hidden="true">
                {degrees(lat, 'N', 'S')}
              </span>
            ))}

            {PLACES.filter((p) => !vectors.some((v) => isNear(v.location, p, 2))).map((p) => (
              <div
                key={p.name}
                className={`place side-${p.side} ${p.tab === activeTab ? 'place-watched' : ''}`}
                style={at(p.lat, p.lng)}
              >
                <span className="place-dot" />
                <span className="place-name">{p.name}</span>
              </div>
            ))}

            {groups.map((group) => {
              const v = group.find((g) => g.id === selectedId) ?? group[0];
              const selected = v.id === selectedId;
              return (
                <div key={group[group.length - 1].id} className={`report side-${labelSide(v.location)}`} style={at(v.location.lat, v.location.lng)}>
                  <span className="report-ring" key={v.id} />
                  <button
                    type="button"
                    className="report-tag"
                    aria-pressed={selected}
                    aria-label={`${v.location.name}, severity ${v.severity_score.toFixed(1)}: ${v.headline}`}
                    onClick={() => onSelect(selected ? null : v.id)}
                  >
                    <Severity score={v.severity_score} />
                    <span>
                      {v.location.name}
                      {group.length > 1 && <span className="font-normal"> ({group.length} reports)</span>}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
          <div className="graduation" aria-hidden="true" />
          <div className="degree-row" aria-hidden="true">
            {MERIDIANS.map((lng) => (
              <span key={lng} style={{ left: at(0, lng).left }}>
                {degrees(lng, 'E', 'W')}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
