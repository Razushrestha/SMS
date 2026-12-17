"use client";

import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";

type Vehicle = { id: string; name: string };
type RouteRow = { id: string; name: string; vehicleId: string; driver: string; stops: Array<{ id: string; name: string }> };
type Home = { vehicles: Vehicle[]; routes: RouteRow[] };

export default function TransportRoutesPage() {
  const [home, setHome] = useState<Home | null>(null);
  const [name, setName] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setHome(await api<Home>("/gps"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/gps/routes", { method: "POST", body: JSON.stringify({ name, vehicleId }) });
      setName("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the route.");
    }
  }

  return (
    <StudentChrome topic="Transport" title="Routes" error={error}>
      <div className="vb-layout">
        <form className="aq-card vb-form ls-side" onSubmit={(event) => void onSave(event)}>
          <h2>Add Route</h2>
          <label>
            <span className="vb-label">Name</span>
            <input className={control} value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <label>
            <span className="vb-label">Vehicle</span>
            <select className={control} value={vehicleId} onChange={(event) => setVehicleId(event.target.value)} required>
              <option value="">Select vehicle</option>
              {(home?.vehicles ?? []).map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <button className="esk-btn-primary vb-save" type="submit">
            Save
          </button>
        </form>
        <div className="aq-card">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                <th>Route</th>
                <th>Stops</th>
              </tr>
            </thead>
            <tbody>
              {(home?.routes ?? []).length === 0 ? (
                <tr>
                  <td colSpan={2}>No Data Available in Table</td>
                </tr>
              ) : (
                home?.routes.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.stops.map((stop) => stop.name).join(", ") || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </StudentChrome>
  );
}
