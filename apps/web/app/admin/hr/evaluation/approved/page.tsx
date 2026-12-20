"use client";

import { EvaluationReport } from "@/components/evaluation-report";

export default function ApprovedEvaluationPage() {
  return <EvaluationReport title="Teacher Approved Evaluation Report" status="approved" exportName="approved-evaluations" />;
}
