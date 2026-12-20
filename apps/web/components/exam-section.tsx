import Link from "next/link";
import type { ReactNode } from "react";

export function ExamSection({
  group,
  title,
  error,
  parent,
  children,
}: {
  group: string;
  title: string;
  error?: string;
  parent?: { label: string; href: string };
  children?: ReactNode;
}) {
  return (
    <section className="vb-page sec-page lb-page bc-page tr-page xm-section">
      <div className="aq-top">
        <h1>{title}</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>{group}</span>
          <span>|</span>
          {parent ? (
            <>
              <Link href={parent.href}>{parent.label}</Link>
              <span>|</span>
            </>
          ) : null}
          <strong>{title}</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      {children}
    </section>
  );
}
