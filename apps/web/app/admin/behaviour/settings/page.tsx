"use client";

import { useEffect, useState } from "react";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";

type Catalog = { affective: string[]; psychomotor: string[]; scale: string };

export default function BehaviourSettingsPage() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Catalog>("/behaviour/catalog")
      .then(setCatalog)
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <StudentChrome topic="Behaviour Records" title="Settings" error={error}>
      <div className="aq-card">
        <p className="mb-3 text-sm text-[var(--esk-muted)]">Rating scale {catalog?.scale ?? "1 to 5"}. Incidents are managed under Behaviour Records → Incidents.</p>
        <div className="aq-grid-2">
          <div>
            <h2>Affective</h2>
            <ul>
              {(catalog?.affective ?? []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2>Psychomotor</h2>
            <ul>
              {(catalog?.psychomotor ?? []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </StudentChrome>
  );
}
