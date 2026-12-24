'use client';

import { useEffect, useState } from 'react';

function Clock() {
  const [clock, setClock] = useState('--:--:--');
  useEffect(() => {
    const tick = () => setClock(new Date().toISOString().slice(11, 19));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="tabular-nums">{clock} UTC</span>;
}

/** Two coasts and the ship in the gap between them. Same drawing as app/icon.svg. */
function Mark() {
  return (
    <svg width="36" height="36" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <rect width="32" height="32" rx="6" fill="#10273a" />
      <path d="M0 6a6 6 0 0 1 6-6h13c1 5-5 6-5 11s-4 7-8 7-4 3-6 3zM32 26a6 6 0 0 1-6 6H13c-1-5 5-6 5-11s4-7 8-7 4-3 6-3z" fill="#f2dc9f" />
      <circle cx="16" cy="16" r="4.6" fill="#e0318c" stroke="#10273a" strokeWidth="1.6" />
    </svg>
  );
}

export function Header() {
  return (
    <header className="border-b border-line bg-white">
      <div className="page flex items-center justify-between gap-4 py-3">
        <div className="flex items-center gap-3">
          <Mark />
          <div>
            <h1 className="wordmark">MacroPulse AI</h1>
            <p className="hidden text-sm text-muted sm:block">Supply chain sentiment and commodity prices</p>
          </div>
        </div>
        <div className="shrink-0 text-right text-sm">
          <p className="font-semibold">Demo data, not live</p>
          <p className="text-muted">
            <Clock />
          </p>
        </div>
      </div>
    </header>
  );
}
