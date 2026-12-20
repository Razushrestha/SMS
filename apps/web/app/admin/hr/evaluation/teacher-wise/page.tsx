"use client";

import { EvaluationReport } from "@/components/evaluation-report";

export default function TeacherWiseEvaluationPage() {
  return <EvaluationReport title="Teacher Wise Evaluation Report" layout="teacher" exportName="teacher-wise-evaluations" />;
}
