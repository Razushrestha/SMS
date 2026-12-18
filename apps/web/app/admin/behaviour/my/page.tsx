"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { PageChrome, StudentPanelHead } from "@/components/page-chrome";
import { api } from "@/lib/api";
import { incidentScore, type BehaviourAssignment, type BehaviourSettings } from "@/lib/behaviour";
import { usePortalStudent } from "@/lib/portal-student";

export default function MyBehaviourPage() {
  const { ready, isPortal, me, children, role } = usePortalStudent();
  const [settings, setSettings] = useState<BehaviourSettings | null>(null);
  const [rows, setRows] = useState<BehaviourAssignment[]>([]);
  const [studentId, setStudentId] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const canView = role === "parent" ? settings?.parentView !== false : settings?.studentView !== false;
  const canComment = role === "parent" ? Boolean(settings?.parentComment) : Boolean(settings?.studentComment);

  useEffect(() => {
    if (!ready) return;
    Promise.all([api<BehaviourSettings>("/behaviour/settings"), api<BehaviourAssignment[]>("/behaviour/assignments")])
      .then(([flags, assigned]) => {
        setSettings(flags);
        setRows(assigned);
      })
      .catch((err: Error) => setError(err.message));
  }, [ready]);

  useEffect(() => {
    if (me?.id && !studentId) setStudentId(me.id);
  }, [me, studentId]);

  const visible = useMemo(() => {
    const id = studentId || me?.id;
    return id ? rows.filter((row) => row.studentId === id) : rows;
  }, [rows, studentId, me]);

  async function saveComment(event: FormEvent, row: BehaviourAssignment) {
    event.preventDefault();
    setBusy(row.id);
    setError("");
    setNote("");
    try {
      const comment = (drafts[row.id] ?? (role === "parent" ? row.parentComment : row.studentComment) ?? "").trim();
      const body = role === "parent" ? { parentComment: comment } : { studentComment: comment };
      const next = await api<BehaviourAssignment[]>(`/behaviour/assignments/${row.id}`, { method: "PATCH", body: JSON.stringify(body) });
      setRows(next);
      setNote("Comment saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the comment.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <PageChrome className="inc-page brm-page" icon="fa-light fa-clipboard-list" crumbs={[{ label: "Behaviour Records" }]}>
      {isPortal && me ? <StudentPanelHead title="Behaviour Records" hint={`${me.name} · ${me.registrationNo}`} /> : null}
      {error ? <p className="esk-login-error">{error}</p> : null}
      {note ? <p className="brs-ok">{note}</p> : null}

      {children.length > 1 ? (
        <label className="sa-field brm-child">
          <span>Student</span>
          <select value={studentId} onChange={(event) => setStudentId(event.target.value)}>
            {children.map((child) => (
              <option key={child.id} value={child.id}>
                {child.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {!canView ? (
        <p className="sm-empty-msg">Incident view is turned off in Behaviour Records settings.</p>
      ) : (
        <div className="vb-list aq-card sec-list sm-list">
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Incident</th>
                  <th>Points</th>
                  <th>Description</th>
                  <th>Comment</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={5}>No incidents assigned.</td>
                  </tr>
                ) : (
                  visible.map((row) => {
                    const current = role === "parent" ? row.parentComment : row.studentComment;
                    return (
                      <tr key={row.id}>
                        <td>{row.assignedOn}</td>
                        <td>
                          {row.incidentName}
                          {row.incidentDescription ? <span className="brm-desc"> · {row.incidentDescription}</span> : null}
                        </td>
                        <td>{incidentScore(row)}</td>
                        <td>{row.note || "NONE"}</td>
                        <td>
                          {canComment ? (
                            <form className="brm-comment" onSubmit={(event) => void saveComment(event, row)}>
                              <textarea
                                rows={2}
                                value={drafts[row.id] ?? current ?? ""}
                                onChange={(event) => setDrafts((map) => ({ ...map, [row.id]: event.target.value }))}
                              />
                              <button className="esk-btn-primary" type="submit" disabled={busy === row.id}>
                                {busy === row.id ? "SAVING…" : "SAVE"}
                              </button>
                            </form>
                          ) : (
                            current || "—"
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </PageChrome>
  );
}
