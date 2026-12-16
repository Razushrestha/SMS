"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type SearchSelectOption = { value: string; label: string };

export function SearchSelect({
  value,
  onChange,
  options,
  placeholder,
  heading,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SearchSelectOption[];
  placeholder: string;
  heading: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = options.find((item) => item.value === value);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((item) => item.label.toLowerCase().includes(needle));
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const timer = window.setTimeout(() => searchRef.current?.focus(), 0);
    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  return (
    <div className={`ss-wrap${open ? " is-open" : ""}`} ref={root}>
      <button
        className={`ss-trigger${selected ? " has-value" : ""}`}
        type="button"
        onClick={() => setOpen((current) => !current)}
      >
        <span>{selected?.label ?? placeholder}</span>
        <i className="fa-solid fa-chevron-down" />
      </button>
      {open ? (
        <div className="ss-menu">
          <label className="ss-search">
            <input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search..." />
          </label>
          <p className="ss-heading">{heading}</p>
          <ul>
            {filtered.length === 0 ? (
              <li className="ss-empty">No match</li>
            ) : (
              filtered.map((item) => (
                <li key={item.value}>
                  <button
                    className={`ss-option${item.value === value ? " is-active" : ""}`}
                    type="button"
                    onClick={() => {
                      onChange(item.value);
                      setOpen(false);
                    }}
                  >
                    {item.label}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
