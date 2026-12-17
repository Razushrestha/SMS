import Link from "next/link";
import type { ReactNode } from "react";

export function StudentChrome({
  topic,
  title,
  error,
  children,
}: {
  topic: string;
  title: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <section className="vb-page sec-page uc-page">
      <div className="aq-top print:hidden">
        <h1>{title}</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Student</span>
          <span>|</span>
          <span>{topic}</span>
          <span>|</span>
          <strong>{title}</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}
      {children}
    </section>
  );
}
