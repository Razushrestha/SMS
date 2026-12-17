"use client";

import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";

type Type = { id: string; name: string };
type Dorm = { id: string; name: string; address: string | null; typeId: string | null; typeName: string | null };

export default function DormitoryPage() {
  const [rows, setRows] = useState<Dorm[]>([]);
  const [types, setTypes] = useState<Type[]>([]);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [typeId, setTypeId] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const [dorms, typeRows] = await Promise.all([api<Dorm[]>("/dormitory"), api<Type[]>("/dormitory/types")]);
    setRows(dorms);
    setTypes(typeRows);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/dormitory", { method: "POST", body: JSON.stringify({ name, address, typeId }) });
      setName("");
      setAddress("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the dormitory.");
    }
  }

  return (
    <StudentChrome topic="Dormitory" title="Dormitory" error={error}>
      <div className="vb-layout">
        <form className="aq-card vb-form ls-side" onSubmit={(event) => void onSave(event)}>
          <h2>Add Dormitory</h2>
          <label>
            <span className="vb-label">Name</span>
            <input className={control} value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <label>
            <span className="vb-label">Room Type</span>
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
            <span className="vb-label">Address</span>
            <input className={control} value={address} onChange={(event) => setAddress(event.target.value)} />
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
                <th>Type</th>
                <th>Address</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={3}>No Data Available in Table</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.typeName || "—"}</td>
                    <td>{row.address || "—"}</td>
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
