"use client";

import { useMemo, useState } from "react";

type Month = { label: string; income: string; expense: string };

const INCOME = "#6d5efc";
const EXPENSE = "#ff6b8a";

function monthLabel(value: string) {
  const [year, month] = value.split("-").map(Number);
  if (!year || !month) return value;
  return new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
}

function niceMax(value: number) {
  if (value <= 0) return 1;
  const exp = Math.floor(Math.log10(value));
  const mag = 10 ** exp;
  const n = value / mag;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return nice * mag;
}

function formatTick(value: number, top: number) {
  if (top <= 1) return value.toFixed(1);
  if (top >= 1_000_000) {
    const n = value / 1_000_000;
    return `${n % 1 === 0 ? n.toFixed(0) : n.toFixed(1)}M`;
  }
  if (top >= 1000) {
    const n = value / 1000;
    return `${n % 1 === 0 ? n.toFixed(0) : n.toFixed(1)}k`;
  }
  return value % 1 === 0 ? String(value) : value.toFixed(1);
}

function money(symbol: string, value: number) {
  return `${symbol} ${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function IncomeExpenseChart({ months, symbol }: { months: Month[]; symbol: string }) {
  const [open, setOpen] = useState(true);
  const [hover, setHover] = useState<number | null>(null);

  const chart = useMemo(() => {
    const income = months.map((row) => Number(row.income) || 0);
    const expense = months.map((row) => Number(row.expense) || 0);
    const top = niceMax(Math.max(0, ...income, ...expense));
    const steps = top <= 1 ? 10 : 5;
    const ticks = Array.from({ length: steps + 1 }, (_, index) => (top * (steps - index)) / steps);
    const width = 720;
    const height = 268;
    const pad = { top: 12, right: 18, bottom: 36, left: 46 };
    const innerW = width - pad.left - pad.right;
    const innerH = height - pad.top - pad.bottom;
    const xAt = (index: number) => pad.left + (months.length <= 1 ? innerW / 2 : (index / (months.length - 1)) * innerW);
    const yAt = (value: number) => pad.top + innerH - (value / top) * innerH;
    const line = (values: number[]) =>
      values.map((value, index) => `${index === 0 ? "M" : "L"} ${xAt(index).toFixed(1)} ${yAt(value).toFixed(1)}`).join(" ");
    return { income, expense, top, ticks, width, height, pad, innerH, xAt, yAt, line };
  }, [months]);

  return (
    <section className="ie-card">
      <header className="ie-head">
        <div className="ie-head-left">
          <span className="ie-icon" aria-hidden>
            <i className="fa-light fa-chart-line" />
          </span>
          <div>
            <h2>Income vs Expense</h2>
            <p>Last 6 months trend</p>
          </div>
        </div>
        <button
          type="button"
          className="ie-toggle"
          aria-expanded={open}
          aria-label={open ? "Collapse chart" : "Expand chart"}
          onClick={() => setOpen((value) => !value)}
        >
          <i className={`fa-light ${open ? "fa-chevron-left" : "fa-chevron-right"}`} />
        </button>
      </header>

      {open ? (
        <>
          <div className="ie-legend">
            <span>
              <i className="ie-swatch expense" /> Expenses
            </span>
            <span>
              <i className="ie-swatch income" /> Income
            </span>
          </div>
          <div className="ie-chart-wrap">
            <svg
              className="ie-chart"
              viewBox={`0 0 ${chart.width} ${chart.height}`}
              role="img"
              aria-label="Income versus expense for the last six months"
            >
              {chart.ticks.map((tick) => {
                const y = chart.yAt(tick);
                return (
                  <g key={tick}>
                    <line className="ie-grid" x1={chart.pad.left} x2={chart.width - chart.pad.right} y1={y} y2={y} />
                    <text className="ie-axis" x={chart.pad.left - 8} y={y + 4} textAnchor="end">
                      {formatTick(tick, chart.top)}
                    </text>
                  </g>
                );
              })}
              {months.map((row, index) => (
                <text key={row.label} className="ie-axis ie-x" x={chart.xAt(index)} y={chart.height - 10} textAnchor="middle">
                  {monthLabel(row.label)}
                </text>
              ))}
              <path className="ie-line" stroke={EXPENSE} d={chart.line(chart.expense)} />
              <path className="ie-line" stroke={INCOME} d={chart.line(chart.income)} />
              {months.map((row, index) => (
                <g key={`${row.label}-pts`}>
                  <circle className="ie-pt" fill={EXPENSE} cx={chart.xAt(index)} cy={chart.yAt(chart.expense[index])} r={hover === index ? 5.5 : 4.5} />
                  <circle className="ie-pt" fill={INCOME} cx={chart.xAt(index)} cy={chart.yAt(chart.income[index])} r={hover === index ? 5.5 : 4.5} />
                </g>
              ))}
              {months.map((row, index) => {
                const left = index === 0 ? chart.pad.left : (chart.xAt(index) + chart.xAt(index - 1)) / 2;
                const right = index === months.length - 1 ? chart.width - chart.pad.right : (chart.xAt(index) + chart.xAt(index + 1)) / 2;
                return (
                  <rect
                    key={`${row.label}-hit`}
                    x={left}
                    y={chart.pad.top}
                    width={Math.max(8, right - left)}
                    height={chart.innerH}
                    fill="transparent"
                    onMouseEnter={() => setHover(index)}
                    onMouseLeave={() => setHover(null)}
                  />
                );
              })}
            </svg>
            {hover !== null ? (
              <div className="ie-tip" style={{ left: `${(chart.xAt(hover) / chart.width) * 100}%` }}>
                <strong>{monthLabel(months[hover].label)}</strong>
                <span>Income {money(symbol, chart.income[hover])}</span>
                <span>Expenses {money(symbol, chart.expense[hover])}</span>
              </div>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  );
}
