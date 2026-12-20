"use client";

import { EvaluationReport } from "@/components/evaluation-report";

export default function PendingEvaluationPage() {
  return <EvaluationReport title="Teacher Pending Evaluation Report" status="pending" exportName="pending-evaluations" />;
}
