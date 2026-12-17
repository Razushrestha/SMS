"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";

type Stop = { id: string; name: string };
type RouteRow = { id: string; name: string; stops: Stop[] };
type Home = { routes: RouteRow[] };
type Student = { id: string; name: string };

export default function AssignVehiclePage() {
  const [home, setHome] = useState<Home | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [routeId, setRouteId] = useState("");
  const [stopId, setStopId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [stopName, setStopName] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const [gps, people] = await Promise.all([api<Home>("/gps"), api<Student[]>("/students")]);
    setHome(gps);
    setStudents(people);
    if (!routeId && gps.routes[0]) setRouteId(gps.routes[0].id);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const route = useMemo(() => home?.routes.find((row) => row.id === routeId), [home, routeId]);

  async function addStop(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/gps/stops", {
        method: "POST",
        body: JSON.stringify({ routeId, name: stopName, latitude: 26.72, longitude: 86.48 }),
      });
      setStopName("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the stop.");
    }
  }

  async function assign(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/gps/assignments", { method: "POST", body: JSON.stringify({ stopId, studentId }) });
      setStudentId("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not assign the vehicle.");
    }
  }

  return (
    <StudentChrome topic="Transport" title="Assign Vehicle" error={error}>
      <div className="vb-layout">
        <div className="ls-side">
          <form className="aq-card vb-form" onSubmit={(event) => void addStop(event)}>
            <h2>Add Stop</h2>
            <label>
              <span className="vb-label">Route</span>
              <select className={control} value={routeId} onChange={(event) => setRouteId(event.target.value)}>
                {(home?.routes ?? []).map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="vb-label">Stop name</span>
              <input className={control} value={stopName} onChange={(event) => setStopName(event.target.value)} required />
            </label>
            <button className="esk-btn-primary vb-save" type="submit">
              Add stop
            </button>
          </form>
          <form className="aq-card vb-form" onSubmit={(event) => void assign(event)}>
            <h2>Assign Student</h2>
            <label>
              <span className="vb-label">Stop</span>
              <select className={control} value={stopId} onChange={(event) => setStopId(event.target.value)} required>
                <option value="">Select stop</option>
                {(route?.stops ?? []).map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="vb-label">Student</span>
              <select className={control} value={studentId} onChange={(event) => setStudentId(event.target.value)} required>
                <option value="">Select student</option>
                {students.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="esk-btn-primary vb-save" type="submit">
              Assign
            </button>
          </form>
        </div>
      </div>
    </StudentChrome>
  );
}
