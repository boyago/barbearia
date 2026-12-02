'use client';

import { useState } from 'react';
import { fmtBRL, fmtDateShort, WEEKDAYS_SHORT } from '@/lib/time';

/* Cor de série única: dourado validado contra a superfície escura (contraste ≥ 3:1). */
const SERIES = '#c59b2e';
const SERIES_HOVER = '#e8cf85';

/** Barras verticais de faturamento diário com tooltip ao passar o mouse. */
export function DailyRevenueChart({ data }: { data: { date: string; cents: number; count: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = 220, PL = 48, PR = 8, PT = 12, PB = 26;
  const max = Math.max(1, ...data.map((d) => d.cents));
  const nice = niceMax(max / 100) * 100;
  const iw = (W - PL - PR) / data.length;
  const bw = Math.max(3, iw - 4);
  const y = (v: number) => PT + (H - PT - PB) * (1 - v / nice);
  const ticks = [0, 0.5, 1].map((t) => t * nice);
  const h = hover != null ? data[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Faturamento diário dos últimos 30 dias"
        onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PL} x2={W - PR} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeDasharray={t ? '2 4' : undefined} />
            <text x={PL - 8} y={y(t) + 4} textAnchor="end" fontSize="10" fill="var(--color-text-3)">
              {t >= 100000 ? `${Math.round(t / 100000)}k` : Math.round(t / 100)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = PL + i * iw + (iw - bw) / 2;
          const top = y(d.cents);
          const hgt = Math.max(0, H - PB - top);
          const r = Math.min(4, bw / 2, hgt);
          return (
            <g key={d.date}>
              {/* área de acerto maior que a barra */}
              <rect x={PL + i * iw} y={PT} width={iw} height={H - PT - PB} fill="transparent" onMouseEnter={() => setHover(i)} />
              {hgt > 0 && (
                <path
                  d={`M${x},${H - PB} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${H - PB} Z`}
                  fill={hover === i ? SERIES_HOVER : SERIES}
                  pointerEvents="none"
                />
              )}
              {(i % 5 === 0 || i === data.length - 1) && (
                <text x={PL + i * iw + iw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--color-text-3)">
                  {d.date.slice(8)}/{d.date.slice(5, 7)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {h && hover != null && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-line-strong bg-surface-3 px-3 py-2 text-xs shadow-xl"
          style={{ left: `${((PL + hover * iw + iw / 2) / W) * 100}%` }}
        >
          <div className="text-text-3">{fmtDateShort(h.date)}</div>
          <div className="mt-0.5 font-semibold text-text">{fmtBRL(h.cents)}</div>
          <div className="text-text-2">{h.count} atendimento{h.count === 1 ? '' : 's'}</div>
        </div>
      )}
    </div>
  );
}

/** Barras horizontais com rótulo e valor diretos. */
export function RankBars({ rows }: { rows: { label: string; value: number; sub: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="py-6 text-center text-sm text-text-3">Sem dados no período.</p>;
  return (
    <ul className="space-y-3.5">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${fmtBRL(r.value)} · ${r.sub}`}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-text">{r.label}</span>
            <span className="shrink-0 tabular-nums text-text-2">{fmtBRL(r.value)} <span className="text-text-3">· {r.sub}</span></span>
          </div>
          <div className="h-2 rounded-full bg-surface-3">
            <div className="h-2 rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: SERIES }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Mapa de calor: dia da semana × hora (rampa sequencial de um único tom dourado). */
export function PeakHeatmap({ grid, hours }: { grid: number[][]; hours: number[] }) {
  const [hover, setHover] = useState<{ wd: number; h: number } | null>(null);
  const max = Math.max(1, ...grid.flat());
  const STEPS = 5;
  const level = (v: number) => (v === 0 ? 0 : Math.min(STEPS, Math.ceil((v / max) * STEPS)));
  const color = (l: number) => (l === 0 ? 'var(--color-surface-2)' : `color-mix(in oklab, #e8cf85 ${12 + l * 17}%, var(--color-surface-2))`);
  const days = [1, 2, 3, 4, 5, 6, 0];

  return (
    <div>
      <div className="scrollbar-thin overflow-x-auto">
        <table className="w-full border-separate" style={{ borderSpacing: 3 }}>
          <thead>
            <tr>
              <th />
              {hours.map((h) => (
                <th key={h} className="text-center text-[10px] font-normal text-text-3">{h}h</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((wd) => (
              <tr key={wd}>
                <th className="pr-2 text-left text-[11px] font-normal text-text-3">{WEEKDAYS_SHORT[wd]}</th>
                {hours.map((h) => {
                  const v = grid[wd][h];
                  const on = hover?.wd === wd && hover.h === h;
                  return (
                    <td
                      key={h}
                      onMouseEnter={() => setHover({ wd, h })}
                      onMouseLeave={() => setHover(null)}
                      title={`${WEEKDAYS_SHORT[wd]} ${h}h: ${v} atendimento${v === 1 ? '' : 's'}`}
                      className="h-6 min-w-6 rounded-[4px]"
                      style={{ background: color(level(v)), outline: on ? '2px solid var(--color-gold-200)' : undefined }}
                    />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 text-[11px] text-text-3">
        <span>{hover ? `${WEEKDAYS_SHORT[hover.wd]} às ${hover.h}h · ${grid[hover.wd][hover.h]} atendimentos` : 'Passe o mouse para ver o volume'}</span>
        <span className="flex items-center gap-1">
          Menos {Array.from({ length: STEPS + 1 }, (_, l) => <i key={l} className="inline-block h-3 w-3 rounded-[3px]" style={{ background: color(l) }} />)} Mais
        </span>
      </div>
    </div>
  );
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}
