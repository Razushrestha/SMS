"use client";

import Link from "next/link";
import { FormEvent, Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ExamSection } from "@/components/exam-section";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { scheduleQuery, type ExamScheduleDraft } from "@/lib/exam-schedule";

type ExamType = { id: string; name: string };

function ExamScheduleCreateForm() {
  const search = useSearchParams();
  const [types, setTypes] = useState<ExamType[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [typeId, setTypeId] = useState(search.get("typeId") ?? "");
  const [classId, setClassId] = useState(search.get("classId") ?? "");
  const [sectionId, setSectionId] = useState(search.get("sectionId") ?? "");
  const [rows, setRows] = useState<ExamScheduleDraft[]>([]);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api<ExamType[]>("/learning/exam-types"), api<ClassOption[]>("/classes"), api<SectionOption[]>("/sections")])
      .then(([typeRows, classRows, sectionRows]) => {
        setTypes(typeRows);
        setClasses(classRows);
        setSections(sectionRows);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const sectionOptions = useMemo(() => sectionsForClass(classes, classId, sections), [classes, classId, sections]);

  async function loadDraft(nextType: string, nextClass: string, nextSection: string) {
    setRows(await api<ExamScheduleDraft[]>(`/learning/exam-schedules/draft${scheduleQuery(nextType, nextClass, nextSection)}`));
    setSearched(true);
  }

  useEffect(() => {
    if (!typeId || !classId || !sectionId) return;
    loadDraft(typeId, classId, sectionId).catch((err: Error) => setError(err.message));
  }, []);

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    if (!typeId || !classId || !sectionId) {
      setError("Exam, class, and section are required.");
      setSearched(false);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await loadDraft(typeId, classId, sectionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load subjects for this exam.");
      setSearched(false);
      setRows([]);
    } finally {
      setBusy(false);
    }
  }

  function update(subjectId: string, patch: Partial<ExamScheduleDraft>) {
    setRows((current) => current.map((row) => (row.subjectId === subjectId ? { ...row, ...patch } : row)));
  }

  async function onSave() {
    if (!searched) return;
    setBusy(true);
    setError("");
    try {
      await api("/learning/exam-schedules", {
        method: "PUT",
        body: JSON.stringify({
          typeId,
          classId,
          sectionId,
          rows: rows.map((row) => ({
            subjectId: row.subjectId,
            examDate: row.examDate,
            startsAt: row.startsAt,
            endsAt: row.endsAt,
            room: row.room,
          })),
        }),
      });
      await loadDraft(typeId, classId, sectionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the exam schedule.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ExamSection
      group="Examination"
      title="Exam Schedule Create"
      error={error}
      parent={{ label: "Exam Schedule", href: "/admin/exams/schedule" }}
    >
      <form className="sa-card ms-criteria esch-card print:hidden" onSubmit={(event) => void onSearch(event)}>
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="esch-filters">
          <label className="sa-field">
            <span>
              Exam <i>*</i>
            </span>
            <select
              value={typeId}
              onChange={(event) => {
                setTypeId(event.target.value);
                setSearched(false);
                setRows([]);
              }}
              required
            >
              <option value="">Select Exam *</option>
              {types.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>
              Class <i>*</i>
            </span>
            <select
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId("");
                setSearched(false);
                setRows([]);
              }}
              required
            >
              <option value="">Select Class *</option>
              {classes.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Section</span>
            <select
              value={sectionId}
              onChange={(event) => {
                setSectionId(event.target.value);
                setSearched(false);
                setRows([]);
              }}
              disabled={!classId}
              required
            >
              <option value="">Select Section</option>
              {sectionOptions.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-magnifying-glass" /> {busy ? "Searching…" : "Search"}
          </button>
        </div>
      </form>

      {searched ? (
        <div className="vb-list aq-card sec-list sm-list bc-list esch-list">
          <div className="sm-list-head print:hidden">
            <h2>Schedule Subjects</h2>
          </div>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>SL</th>
                  <th>Subject</th>
                  <th>Date</th>
                  <th>Start Time</th>
                  <th>End Time</th>
                  <th>Room</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No Data Available In Table</td>
                  </tr>
                ) : (
                  rows.map((row, index) => (
                    <tr key={row.subjectId}>
                      <td>{index + 1}</td>
                      <td>{row.subjectName}</td>
                      <td>
                        <input type="date" value={row.examDate} onChange={(event) => update(row.subjectId, { examDate: event.target.value })} />
                      </td>
                      <td>
                        <input type="time" value={row.startsAt} onChange={(event) => update(row.subjectId, { startsAt: event.target.value })} />
                      </td>
                      <td>
                        <input type="time" value={row.endsAt} onChange={(event) => update(row.subjectId, { endsAt: event.target.value })} />
                      </td>
                      <td>
                        <input value={row.room} onChange={(event) => update(row.subjectId, { room: event.target.value })} placeholder="Room" />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="bc-save esch-save">
            <button className="sa-save" type="button" disabled={busy || rows.length === 0} onClick={() => void onSave()}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      ) : null}
    </ExamSection>
  );
}

export default function ExamScheduleCreatePage() {
  return (
    <Suspense fallback={<ExamSection group="Examination" title="Exam Schedule Create" parent={{ label: "Exam Schedule", href: "/admin/exams/schedule" }} />}>
      <ExamScheduleCreateForm />
    </Suspense>
  );
}
