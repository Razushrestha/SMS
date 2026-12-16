"use client";

import { useEffect, useRef } from "react";

const tools: Array<{ cmd: string; label: string; icon: string; arg?: string }> = [
  { cmd: "bold", label: "Bold", icon: "B" },
  { cmd: "italic", label: "Italic", icon: "I" },
  { cmd: "underline", label: "Underline", icon: "U" },
  { cmd: "insertUnorderedList", label: "List", icon: "☰" },
  { cmd: "insertOrderedList", label: "Numbered", icon: "1." },
  { cmd: "createLink", label: "Link", icon: "🔗" },
];

export function RichText({ value, onChange, minHeight = 140 }: { value: string; onChange: (value: string) => void; minHeight?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) ref.current.innerHTML = value || "";
  }, [value]);

  function run(cmd: string, arg?: string) {
    let extra = arg;
    if (cmd === "createLink") extra = window.prompt("Link") || undefined;
    document.execCommand(cmd, false, extra);
    onChange(ref.current?.innerHTML ?? "");
  }

  return (
    <div className="rt-box">
      <div className="rt-bar">
        {tools.map((tool) => (
          <button key={tool.cmd} type="button" title={tool.label} onMouseDown={(event) => event.preventDefault()} onClick={() => run(tool.cmd, tool.arg)}>
            {tool.icon}
          </button>
        ))}
      </div>
      <div
        ref={ref}
        className="rt-area"
        style={{ minHeight }}
        contentEditable
        suppressContentEditableWarning
        onInput={() => onChange(ref.current?.innerHTML ?? "")}
      />
    </div>
  );
}
