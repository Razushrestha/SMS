"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { PhoneInput } from "@/components/phone-input";
import { api } from "@/lib/api";
import { phoneDigits } from "@/lib/phone";

type View = "all" | "active" | "inactive";
type Guardian = { id?: string; name: string; phone: string | null; relation: string; isPrimary: boolean };
type LinkedStudent = { id: string; registrationNo: string; name: string; className: string; status: string; familyId?: string | null };
type HistoryRow = { id: string; action: string; reason: string | null; actorName: string; createdAt: string };
type FamilyRow = {
  id: string;
  code: string;
  name: string;
  phone: string | null;
  guardianName: string | null;
  address: string | null;
  fatherName: string | null;
  fatherPhone: string | null;
  motherName: string | null;
  motherPhone: string | null;
  manualStatus: "active" | "inactive";
  effectiveStatus: "active" | "inactive";
  deactivatedAt: string | null;
  deactivateReason: string | null;
  linkedCount: number;
  enrolledActiveCount: number;
  students: LinkedStudent[];
  guardians: Guardian[];
  history?: HistoryRow[];
  linkableStudents?: LinkedStudent[];
};
type Records = {
  view: View;
  page: number;
  pageSize: number;
  total: number;
  counts: { all: number; active: number; inactive: number; linkedStudents: number };
  rows: FamilyRow[];
};

const emptyForm = {
  name: "",
  guardianName: "",
  phone: "",
  address: "",
  fatherName: "",
  fatherPhone: "",
  motherName: "",
  motherPhone: "",
};

function dash(value: string | null | undefined) {
  return value && value.trim() ? value : "—";
}

function when(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function FamiliesBoard({ view }: { view: View }) {
  const [data, setData] = useState<Records | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [extraGuardians, setExtraGuardians] = useState<Array<{ name: string; phone: string; relation: string }>>([]);
  const [detail, setDetail] = useState<FamilyRow | null>(null);
  const [deactivateId, setDeactivateId] = useState<string | null>(null);
  const [reactivateId, setReactivateId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [linkId, setLinkId] = useState("");
  const [saving, setSaving] = useState(false);

  const title = view === "active" ? "Active Families" : view === "inactive" ? "Inactive Families" : "Manage Families";
  const crumbs = [
    { label: "Students", href: "/admin/students" },
    { label: title },
  ];

  async function load() {
    setLoading(true);
    const records = await api<Records>(
      `/families/records?view=${view}&q=${encodeURIComponent(query)}&page=${page}&pageSize=${pageSize}`,
    );
    setData(records);
    setLoading(false);
  }

  useEffect(() => {
    load().catch((err: Error) => {
      setLoading(false);
      setError(err.message);
    });
  }, [view, query, page, pageSize]);

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize));
  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  const counts = data?.counts ?? { all: 0, active: 0, inactive: 0, linkedStudents: 0 };

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setExtraGuardians([]);
    setFormOpen(true);
    setError("");
  }

  async function openEdit(id: string) {
    const family = await api<FamilyRow>(`/families/${id}`);
    setEditingId(id);
    setForm({
      name: family.name,
      guardianName: family.guardianName ?? "",
      phone: phoneDigits(family.phone ?? ""),
      address: family.address ?? "",
      fatherName: family.fatherName ?? "",
      fatherPhone: phoneDigits(family.fatherPhone ?? ""),
      motherName: family.motherName ?? "",
      motherPhone: phoneDigits(family.motherPhone ?? ""),
    });
    setExtraGuardians(
      family.guardians
        .filter((row) => row.relation !== "father" && row.relation !== "mother" && !(row.isPrimary && row.name === family.guardianName))
        .map((row) => ({ name: row.name, phone: phoneDigits(row.phone ?? ""), relation: row.relation || "guardian" })),
    );
    setFormOpen(true);
  }

  async function openDetail(id: string) {
    setDetail(await api<FamilyRow>(`/families/${id}`));
    setLinkId("");
  }

  async function saveFamily(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNote("");
    try {
      const body = {
        ...form,
        guardians: extraGuardians.filter((row) => row.name.trim()),
      };
      if (editingId) {
        await api(`/families/${editingId}`, { method: "PATCH", body: JSON.stringify(body) });
        setNote("Family updated.");
      } else {
        await api("/families", { method: "POST", body: JSON.stringify(body) });
        setNote("Family saved.");
      }
      setFormOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the family");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeactivate() {
    if (!deactivateId) return;
    setSaving(true);
    setError("");
    try {
      await api(`/families/${deactivateId}/deactivate`, { method: "POST", body: JSON.stringify({ reason }) });
      setDeactivateId(null);
      setReason("");
      setDetail(null);
      setNote("Family deactivated. Student enrollment was not changed.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not deactivate the family");
    } finally {
      setSaving(false);
    }
  }

  async function confirmReactivate() {
    if (!reactivateId) return;
    setSaving(true);
    setError("");
    try {
      await api(`/families/${reactivateId}/reactivate`, { method: "POST" });
      setReactivateId(null);
      setDetail(null);
      setNote("Family reactivated. Student enrollment was not changed.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reactivate the family");
    } finally {
      setSaving(false);
    }
  }

  async function linkStudent() {
    if (!detail || !linkId) return;
    setSaving(true);
    try {
      const next = await api<FamilyRow>(`/families/${detail.id}/students`, {
        method: "POST",
        body: JSON.stringify({ studentId: linkId }),
      });
      setDetail(next);
      setLinkId("");
      setNote("Student linked to this family.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not link the student");
    } finally {
      setSaving(false);
    }
  }

  async function unlinkStudent(studentId: string) {
    if (!detail) return;
    setSaving(true);
    try {
      const next = await api<FamilyRow>(`/families/${detail.id}/students/${studentId}`, { method: "DELETE" });
      setDetail(next);
      setNote("Student unlinked. Records for that student were kept.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not unlink the student");
    } finally {
      setSaving(false);
    }
  }

  const emptyCopy = useMemo(() => {
    if (loading) return null;
    if (!data) return { title: "Could not load families", text: "Reload the page and try again." };
    if (data.total === 0 && query) return { title: "No Matching Families", text: "Try another family ID, name, guardian, or phone." };
    if (data.total === 0 && view === "active") return { title: "No Active Families", text: "A family is active when at least one linked student is enrolled and the family has not been deactivated." };
    if (data.total === 0 && view === "inactive") return { title: "No Inactive Families", text: "Inactive families have no enrolled students or were deactivated by an administrator." };
    return { title: "No Families Found", text: "Add a family, then link students from admission or this page." };
  }, [data, loading, query, view]);

  return (
    <PageChrome
      icon="fa-light fa-people-roof"
      crumbs={crumbs}
      actions={
        <div className="flex flex-wrap gap-2">
          <button className="esk-btn-ghost" type="button" onClick={() => void load().catch((err: Error) => setError(err.message))}>
            <i className="fa-light fa-rotate-right" /> Reload
          </button>
          {view === "all" ? (
            <button className="esk-btn-primary" type="button" onClick={openCreate}>
              <i className="fa-light fa-plus" /> Add New Family
            </button>
          ) : null}
        </div>
      }
    >
      {error ? <p className="sl-error">{error}</p> : null}
      {note ? <p className="sl-note">{note}</p> : null}

      <div className="fam-stats">
        <div className="pr-stat">
          <span className="pr-stat-icon"><i className="fa-light fa-people-roof" /></span>
          <div><strong>{counts.all}</strong><span>All Families</span></div>
        </div>
        <div className="pr-stat">
          <span className="pr-stat-icon"><i className="fa-light fa-user-check" /></span>
          <div><strong>{counts.active}</strong><span>Active</span></div>
        </div>
        <div className="pr-stat">
          <span className="pr-stat-icon"><i className="fa-light fa-user-slash" /></span>
          <div><strong>{counts.inactive}</strong><span>Inactive</span></div>
        </div>
        <div className="pr-stat">
          <span className="pr-stat-icon"><i className="fa-light fa-user" /></span>
          <div><strong>{counts.linkedStudents}</strong><span>Linked Students</span></div>
        </div>
      </div>

      <div className="pr-filters">
        <label>
          Search families
          <span className="pr-search">
            <i className="fa-light fa-magnifying-glass" />
            <input
              value={query}
              placeholder="Family ID, name, guardian, or phone"
              onChange={(event) => { setQuery(event.target.value); setPage(1); }}
            />
          </span>
        </label>
        <label>
          Show
          <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}>
            {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
        <button className="pr-reset" type="button" onClick={() => { setQuery(""); setPage(1); }}>
          <i className="fa-light fa-rotate-right" /> Reset
        </button>
      </div>

      {loading && !data ? (
        <div className="esk-empty"><h5>Loading families…</h5><p>Fetching family records for this school.</p></div>
      ) : !data?.rows.length ? (
        <div className="esk-empty">
          <div><i className="fa-light fa-people-roof" /></div>
          <h5>{emptyCopy?.title}</h5>
          <p>{emptyCopy?.text}</p>
          {view === "all" ? <button className="esk-btn-primary" type="button" onClick={openCreate}>Add New Family</button> : null}
        </div>
      ) : (
        <div className="esk-data-card">
          {loading ? <p className="fam-loading">Updating list…</p> : null}
          <div className="fam-table-wrap">
            <table className="esk-table">
              <thead>
                <tr>
                  <th>Family ID</th>
                  <th>Family</th>
                  <th>Primary Guardian</th>
                  <th>Phone</th>
                  <th>Address</th>
                  <th>Students</th>
                  {view === "inactive" ? <th>Deactivated</th> : null}
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.code}</td>
                    <td>
                      <strong>{row.name}</strong>
                      <div className="fam-sub">{row.students.map((student) => student.name).join(", ") || "No linked students"}</div>
                    </td>
                    <td>{dash(row.guardianName)}</td>
                    <td>{dash(row.phone)}</td>
                    <td>{dash(row.address)}</td>
                    <td>{row.linkedCount} · {row.enrolledActiveCount} enrolled</td>
                    {view === "inactive" ? (
                      <td>
                        {row.manualStatus === "inactive" ? when(row.deactivatedAt) : "No enrolled students"}
                        {row.deactivateReason ? <div className="fam-sub">{row.deactivateReason}</div> : null}
                      </td>
                    ) : null}
                    <td>
                      <span className={`fam-badge fam-badge-${row.effectiveStatus}`}>{row.effectiveStatus}</span>
                      {row.manualStatus === "inactive" ? <div className="fam-sub">Manual</div> : null}
                    </td>
                    <td className="text-right fam-actions">
                      <button className="esk-btn-ghost" type="button" onClick={() => void openDetail(row.id).catch((err: Error) => setError(err.message))}>View</button>
                      <button className="esk-btn-ghost" type="button" onClick={() => void openEdit(row.id).catch((err: Error) => setError(err.message))}>Edit</button>
                      {row.manualStatus === "inactive" ? (
                        <button className="esk-btn-primary" type="button" onClick={() => setReactivateId(row.id)}>Reactivate</button>
                      ) : (
                        <button className="esk-link-danger" type="button" onClick={() => { setDeactivateId(row.id); setReason(""); }}>Deactivate</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="sl-pager">
            <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Prev</button>
            <strong>{page}</strong>
            <span>of {pages}</span>
            <button type="button" disabled={page >= pages} onClick={() => setPage((current) => current + 1)}>Next</button>
          </div>
        </div>
      )}

      {formOpen ? (
        <div className="af-modal" role="dialog" aria-label={editingId ? "Edit family" : "Add family"}>
          <form className="fam-form" onSubmit={saveFamily}>
            <h2>{editingId ? "Edit family" : "Add new family"}</h2>
            <p>One family can include siblings and more than one guardian. Family status is separate from student enrollment.</p>
            <label className="af-field"><span>Family name</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
            <label className="af-field"><span>Primary guardian name</span><input value={form.guardianName} onChange={(event) => setForm({ ...form, guardianName: event.target.value })} /></label>
            <label className="af-field"><span>Primary contact number</span><PhoneInput value={form.phone} onChange={(phone) => setForm({ ...form, phone })} /></label>
            <label className="af-field"><span>Family address</span><input value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label>
            <div className="fam-grid">
              <label className="af-field"><span>Father name</span><input value={form.fatherName} onChange={(event) => setForm({ ...form, fatherName: event.target.value })} /></label>
              <label className="af-field"><span>Father phone</span><PhoneInput value={form.fatherPhone} onChange={(fatherPhone) => setForm({ ...form, fatherPhone })} /></label>
              <label className="af-field"><span>Mother name</span><input value={form.motherName} onChange={(event) => setForm({ ...form, motherName: event.target.value })} /></label>
              <label className="af-field"><span>Mother phone</span><PhoneInput value={form.motherPhone} onChange={(motherPhone) => setForm({ ...form, motherPhone })} /></label>
            </div>
            <h3>Additional guardians</h3>
            {extraGuardians.map((row, index) => (
              <div className="fam-grid" key={`g-${index}`}>
                <input placeholder="Name" value={row.name} onChange={(event) => setExtraGuardians((current) => current.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} />
                <PhoneInput value={row.phone} onChange={(phone) => setExtraGuardians((current) => current.map((item, i) => i === index ? { ...item, phone } : item))} />
                <input placeholder="Relation" value={row.relation} onChange={(event) => setExtraGuardians((current) => current.map((item, i) => i === index ? { ...item, relation: event.target.value } : item))} />
              </div>
            ))}
            <button className="esk-btn-ghost" type="button" onClick={() => setExtraGuardians((current) => [...current, { name: "", phone: "", relation: "guardian" }])}>
              Add guardian
            </button>
            <div className="af-footer">
              <button className="af-reset" type="button" onClick={() => setFormOpen(false)}>Cancel</button>
              <button className="af-submit" type="submit" disabled={saving}>{editingId ? "Save changes" : "Save family"}</button>
            </div>
          </form>
        </div>
      ) : null}

      {detail ? (
        <div className="af-modal" role="dialog" aria-label="Family details">
          <div className="fam-form">
            <h2>{detail.code} · {detail.name}</h2>
            <p>
              {detail.effectiveStatus === "active" ? "Active" : "Inactive"}
              {detail.manualStatus === "inactive" ? " · manually deactivated" : ""}
              {" · "}{detail.linkedCount} linked student{detail.linkedCount === 1 ? "" : "s"}
            </p>
            <p>Guardian: {dash(detail.guardianName)} · {dash(detail.phone)}</p>
            <p>Address: {dash(detail.address)}</p>
            <p>Father: {dash(detail.fatherName)} · {dash(detail.fatherPhone)}</p>
            <p>Mother: {dash(detail.motherName)} · {dash(detail.motherPhone)}</p>
            {detail.guardians.length ? (
              <ul>
                {detail.guardians.map((guardian) => (
                  <li key={`${guardian.name}-${guardian.relation}`}>{guardian.name} · {guardian.relation}{guardian.phone ? ` · ${guardian.phone}` : ""}{guardian.isPrimary ? " · primary" : ""}</li>
                ))}
              </ul>
            ) : null}
            <h3>Linked students</h3>
            {detail.students.length ? (
              <ul>
                {detail.students.map((student) => (
                  <li key={student.id}>
                    {student.registrationNo} {student.name} · {student.className} · {student.status}
                    <button className="esk-link-danger ml-2" type="button" onClick={() => void unlinkStudent(student.id)}>Unlink</button>
                  </li>
                ))}
              </ul>
            ) : <p>No students linked.</p>}
            <div className="fam-link">
              <select value={linkId} onChange={(event) => setLinkId(event.target.value)}>
                <option value="">Link an existing student</option>
                {(detail.linkableStudents ?? []).map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.registrationNo} {student.name} · {student.className}{student.familyId ? " (moves from another family)" : ""}
                  </option>
                ))}
              </select>
              <button className="esk-btn-primary" type="button" disabled={!linkId || saving} onClick={() => void linkStudent()}>Link</button>
            </div>
            {view === "inactive" || detail.manualStatus === "inactive" ? (
              <p>Deactivated: {when(detail.deactivatedAt)}{detail.deactivateReason ? ` · ${detail.deactivateReason}` : ""}</p>
            ) : null}
            <h3>Status history</h3>
            {detail.history?.length ? (
              <ul>
                {detail.history.map((row) => (
                  <li key={row.id}>{when(row.createdAt)} · {row.actorName} · {row.action}{row.reason ? ` · ${row.reason}` : ""}</li>
                ))}
              </ul>
            ) : <p>No manual status changes yet.</p>}
            <div className="af-footer">
              <button className="af-reset" type="button" onClick={() => setDetail(null)}>Close</button>
              <button className="esk-btn-ghost" type="button" onClick={() => { setDetail(null); void openEdit(detail.id); }}>Edit</button>
              {detail.manualStatus === "inactive" ? (
                <button className="esk-btn-primary" type="button" onClick={() => { setReactivateId(detail.id); }}>Reactivate</button>
              ) : (
                <button className="esk-link-danger" type="button" onClick={() => { setDeactivateId(detail.id); setReason(""); }}>Deactivate</button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {deactivateId ? (
        <div className="af-modal" role="dialog" aria-label="Deactivate family">
          <form onSubmit={(event) => { event.preventDefault(); void confirmDeactivate(); }}>
            <h2>Deactivate this family?</h2>
            <p>Student enrollment, attendance, exams, and fees stay on record. Only the family record is marked inactive.</p>
            <label className="af-field">
              <span>Reason</span>
              <textarea value={reason} onChange={(event) => setReason(event.target.value)} required rows={3} />
            </label>
            <div className="af-footer">
              <button className="af-reset" type="button" onClick={() => setDeactivateId(null)}>Cancel</button>
              <button className="af-submit" type="submit" disabled={saving || !reason.trim()}>Deactivate</button>
            </div>
          </form>
        </div>
      ) : null}

      {reactivateId ? (
        <div className="af-modal" role="dialog" aria-label="Reactivate family">
          <div>
            <h2>Reactivate this family?</h2>
            <p>This clears the manual deactivation. If no sibling is currently enrolled, the family still appears under Inactive Families until a student is enrolled.</p>
            <div className="af-footer">
              <button className="af-reset" type="button" onClick={() => setReactivateId(null)}>Cancel</button>
              <button className="af-submit" type="button" disabled={saving} onClick={() => void confirmReactivate()}>Reactivate</button>
            </div>
          </div>
        </div>
      ) : null}
    </PageChrome>
  );
}
