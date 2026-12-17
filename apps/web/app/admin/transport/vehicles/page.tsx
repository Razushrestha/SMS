"use client";

import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";

type Vehicle = { id: string; name: string; plate: string; type: string; capacity: number; driver: string };
type Home = { vehicles: Vehicle[] };

export default function TransportVehiclesPage() {
  const [rows, setRows] = useState<Vehicle[]>([]);
  const [name, setName] = useState("");
  const [plate, setPlate] = useState("");
  const [type, setType] = useState("bus");
  const [capacity, setCapacity] = useState("30");
  const [error, setError] = useState("");

  async function load() {
    const home = await api<Home>("/gps");
    setRows(home.vehicles);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/gps/vehicles", { method: "POST", body: JSON.stringify({ name, plate, type, capacity: Number(capacity) }) });
      setName("");
      setPlate("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the vehicle.");
    }
  }

  return (
    <StudentChrome topic="Transport" title="Vehicle" error={error}>
      <div className="vb-layout">
        <form className="aq-card vb-form ls-side" onSubmit={(event) => void onSave(event)}>
          <h2>Add Vehicle</h2>
          <label>
            <span className="vb-label">Name</span>
            <input className={control} value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <label>
            <span className="vb-label">Plate</span>
            <input className={control} value={plate} onChange={(event) => setPlate(event.target.value)} required />
          </label>
          <label>
            <span className="vb-label">Type</span>
            <select className={control} value={type} onChange={(event) => setType(event.target.value)}>
              <option value="bus">Bus</option>
              <option value="van">Van</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label>
            <span className="vb-label">Capacity</span>
            <input className={control} type="number" min={1} value={capacity} onChange={(event) => setCapacity(event.target.value)} />
          </label>
          <button className="esk-btn-primary vb-save" type="submit">
            Save
          </button>
        </form>
        <div className="aq-card">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Plate</th>
                <th>Type</th>
                <th>Capacity</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4}>No Data Available in Table</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.plate}</td>
                    <td>{row.type}</td>
                    <td>{row.capacity}</td>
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
