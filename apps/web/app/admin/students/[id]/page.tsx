"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PageChrome } from "@/components/page-chrome";
import { StudentForm } from "@/components/student-form";
import { api } from "@/lib/api";

export default function EditStudentPage() {
  const params = useParams<{ id: string }>();
  const [student, setStudent] = useState<Record<string, string | null> & { registrationNo: string; classId: string } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Record<string, string | null> & { registrationNo: string; classId: string }>(`/students/${params.id}`)
      .then(setStudent)
      .catch((err: Error) => setError(err.message));
  }, [params.id]);

  if (error) {
    return (
      <PageChrome icon="fa-light fa-user" crumbs={[{ label: "Students", href: "/admin/students" }, { label: "Edit Student" }]}>
        <p className="text-sm text-red-600">{error}</p>
      </PageChrome>
    );
  }

  if (!student) {
    return (
      <PageChrome icon="fa-light fa-user" crumbs={[{ label: "Students", href: "/admin/students" }, { label: "Edit Student" }]}>
        <p className="text-sm text-[var(--esk-muted)]">Loading student…</p>
      </PageChrome>
    );
  }

  return <StudentForm student={{ ...student, id: params.id }} />;
}
