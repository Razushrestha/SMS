"use client";

import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";

type Room = { id: string; name: string; capacity: number; dormitoryName: string; typeName: string | null };
type Dorm = { id: string; name: string };
type Type = { id: string; name: string };

export default function DormitoryRoomsPage() {
  const [rows, setRows] = useState<Room[]>([]);
  const [dorms, setDorms] = useState<Dorm[]>([]);
  const [types, setTypes] = useState<Type[]>([]);
  const [name, setName] = useState("");
  const [dormitoryId, setDormitoryId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [capacity, setCapacity] = useState("4");
  const [error, setError] = useState("");

  async function load() {
    const [rooms, dormRows, typeRows] = await Promise.all([
      api<Room[]>("/dormitory-rooms"),
      api<Dorm[]>("/dormitory"),
      api<Type[]>("/dormitory/types"),
    ]);
    setRows(rooms);
    setDorms(dormRows);
    setTypes(typeRows);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/dormitory-rooms", { method: "POST", body: JSON.stringify({ name, dormitoryId, typeId, capacity: Number(capacity) }) });
      setName("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the room.");
    }
  }

  return (
    <StudentChrome topic="Dormitory" title="Dormitory Rooms" error={error}>
      <div className="vb-layout">
        <form className="aq-card vb-form ls-side" onSubmit={(event) => void onSave(event)}>
          <h2>Add Room</h2>
          <label>
            <span className="vb-label">Dormitory</span>
            <select className={control} value={dormitoryId} onChange={(event) => setDormitoryId(event.target.value)} required>
              <option value="">Select</option>
              {dorms.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Room</span>
            <input className={control} value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <label>
            <span className="vb-label">Type</span>
            <select className={control} value={typeId} onChange={(event) => setTypeId(event.target.value)}>
              <option value="">Select</option>
              {types.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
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
                <th>Dormitory</th>
                <th>Room</th>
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
                    <td>{row.dormitoryName}</td>
                    <td>{row.name}</td>
                    <td>{row.typeName || "—"}</td>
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
