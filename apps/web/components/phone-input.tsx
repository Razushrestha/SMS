"use client";

import { FormEvent, KeyboardEvent, useState } from "react";
import { control } from "@/components/auth-card";
import { PHONE_LENGTH_WARN, PHONE_REQUIRED_WARN, PHONE_WARN, phoneDigits, phoneHasInvalid } from "@/lib/phone";

type Props = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  hint?: string;
  onHint?: (hint: string) => void;
  name?: string;
  required?: boolean;
  readOnly?: boolean;
  className?: string;
};

export function PhoneInput({
  value,
  defaultValue,
  onChange,
  hint,
  onHint,
  name,
  required,
  readOnly,
  className = control,
}: Props) {
  const controlled = value !== undefined;
  const [inner, setInner] = useState(phoneDigits(defaultValue ?? ""));
  const [innerHint, setInnerHint] = useState("");
  const current = controlled ? value : inner;
  const message = hint ?? innerHint;

  function warn(next: string) {
    onHint?.(next);
    if (!onHint) setInnerHint(next);
  }

  function apply(raw: string) {
    const next = phoneDigits(raw);
    warn(phoneHasInvalid(raw) ? PHONE_WARN : "");
    onChange?.(next);
    if (!controlled) setInner(next);
  }

  function rejectNonDigits(raw: string) {
    apply(raw);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (readOnly) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.length !== 1) return;
    if (event.key >= "0" && event.key <= "9") return;
    event.preventDefault();
    rejectNonDigits(event.key);
  }

  function onInvalid(event: FormEvent<HTMLInputElement>) {
    event.preventDefault();
    const raw = event.currentTarget.value;
    warn(!raw ? (required ? PHONE_REQUIRED_WARN : PHONE_WARN) : PHONE_LENGTH_WARN);
  }

  return (
    <>
      <input
        className={className}
        name={name}
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        maxLength={10}
        minLength={required ? 10 : undefined}
        pattern="[0-9]{10}"
        placeholder="98XXXXXXXX"
        title="Enter a 10-digit Nepal mobile number"
        required={required}
        readOnly={readOnly}
        aria-invalid={message ? true : undefined}
        value={current}
        onKeyDown={onKeyDown}
        onChange={(event) => apply(event.target.value)}
        onBeforeInput={(event) => {
          const data = event.data;
          if (data && phoneHasInvalid(data)) {
            event.preventDefault();
            rejectNonDigits(data);
          }
        }}
        onPaste={(event) => {
          const text = event.clipboardData.getData("text");
          event.preventDefault();
          apply(text);
        }}
        onInvalid={onInvalid}
      />
      {message ? <span className="aq-field-warn">{message}</span> : null}
    </>
  );
}
