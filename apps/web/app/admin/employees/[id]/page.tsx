"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { EmployeeForm, type EmployeeRecord } from "@/components/employee-form";
import { api } from "@/lib/api";

export default function ViewEmployeePage() {
  const params = useParams<{ id: string }>();
  const [employee, setEmployee] = useState<EmployeeRecord | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<EmployeeRecord>(`/employees/${params.id}`)
      .then(setEmployee)
      .catch((err: Error) => setError(err.message));
  }, [params.id]);

  if (error) return <p className="sl-error">{error}</p>;
  if (!employee) return <p className="px-5 py-8 text-sm text-[var(--esk-muted)]">Loading staff profile…</p>;
  return <EmployeeForm employee={employee} readOnly />;
}
