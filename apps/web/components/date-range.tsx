"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { daysAgo, iso, lastMonthRange, monthStart, today } from "@/lib/dates";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatRange(from: string, to: string) {
  return `${formatMdY(from)} - ${formatMdY(to)}`;
}

function formatMdY(value: string) {
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${month}/${day}/${year}`;
}

function addMonths(year: number, month: number, delta: number) {
  const date = new Date(year, month + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() };
}

function monthCells(year: number, month: number) {
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells: Array<string | null> = [];
  for (let i = 0; i < first; i += 1) cells.push(null);
  for (let day = 1; day <= days; day += 1) cells.push(iso(new Date(year, month, day)));
  while (cells.length % 7) cells.push(null);
  return cells;
}

const presets = [
  { label: "Today", range: () => ({ from: today(), to: today() }) },
  { label: "Yesterday", range: () => ({ from: daysAgo(1), to: daysAgo(1) }) },
  { label: "Last 7 Days", range: () => ({ from: daysAgo(6), to: today() }) },
  { label: "Last 30 Days", range: () => ({ from: daysAgo(29), to: today() }) },
  { label: "This Month", range: () => ({ from: monthStart(), to: today() }) },
  { label: "Last Month", range: () => lastMonthRange() },
];

export function DateRangePicker({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);
  const [picking, setPicking] = useState<"from" | "to">("from");
  const start = useMemo(() => {
    const date = new Date(`${from}T00:00:00`);
    return { year: date.getFullYear(), month: date.getMonth() };
  }, [from]);
  const [left, setLeft] = useState(start);
  const right = addMonths(left.year, left.month, 1);

  useEffect(() => {
    if (!open) return;
    setDraftFrom(from);
    setDraftTo(to);
    setPicking("from");
    const date = new Date(`${from}T00:00:00`);
    setLeft({ year: date.getFullYear(), month: date.getMonth() });
    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [open, from, to]);

  function pick(day: string) {
    if (picking === "from" || day < draftFrom) {
      setDraftFrom(day);
      setDraftTo(day);
      setPicking("to");
      return;
    }
    setDraftTo(day);
    setPicking("from");
  }

  function applyPreset(label: string) {
    const preset = presets.find((item) => item.label === label);
    if (!preset) return;
    const range = preset.range();
    setDraftFrom(range.from);
    setDraftTo(range.to);
    const date = new Date(`${range.from}T00:00:00`);
    setLeft({ year: date.getFullYear(), month: date.getMonth() });
    setPicking("from");
  }

  const custom = !presets.some((item) => {
    const range = item.range();
    return range.from === draftFrom && range.to === draftTo;
  });

  function monthGrid(year: number, month: number, side: "left" | "right") {
    return (
      <div className="dr-month">
        <div className="dr-month-head">
          {side === "left" ? (
            <button type="button" aria-label="Previous month" onClick={() => setLeft(addMonths(left.year, left.month, -1))}>
              ‹
            </button>
          ) : (
            <span />
          )}
          <strong>
            {MONTHS[month]} {year}
          </strong>
          {side === "right" ? (
            <button type="button" aria-label="Next month" onClick={() => setLeft(addMonths(left.year, left.month, 1))}>
              ›
            </button>
          ) : (
            <span />
          )}
        </div>
        <div className="dr-week">
          {WEEKDAYS.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        <div className="dr-grid">
          {monthCells(year, month).map((day, index) => {
            if (!day) return <span key={`e-${index}`} />;
            const inRange = day >= draftFrom && day <= draftTo;
            const isEdge = day === draftFrom || day === draftTo;
            return (
              <button
                className={`dr-day${inRange ? " is-in" : ""}${isEdge ? " is-edge" : ""}`}
                key={day}
                type="button"
                onClick={() => pick(day)}
              >
                {Number(day.slice(8))}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={`dr-wrap${open ? " is-open" : ""}`} ref={root}>
      <button className="dr-trigger" type="button" onClick={() => setOpen((current) => !current)}>
        {formatRange(from, to)}
      </button>
      {open ? (
        <div className="dr-panel">
          <div className="dr-presets">
            {presets.map((item) => {
              const range = item.range();
              const on = range.from === draftFrom && range.to === draftTo;
              return (
                <button className={on ? "is-on" : undefined} key={item.label} type="button" onClick={() => applyPreset(item.label)}>
                  {item.label}
                </button>
              );
            })}
            <button className={custom ? "is-on" : undefined} type="button">
              Custom Range
            </button>
          </div>
          <div className="dr-calendars">
            {monthGrid(left.year, left.month, "left")}
            {monthGrid(right.year, right.month, "right")}
            <div className="dr-foot">
              <span>
                {formatMdY(draftFrom)} - {formatMdY(draftTo)}
              </span>
              <button type="button" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button
                className="dr-apply"
                type="button"
                onClick={() => {
                  onChange(draftFrom, draftTo);
                  setOpen(false);
                }}
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
