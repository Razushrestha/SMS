"use client";

import { LeaveRequestList } from "@/components/leave-request-list";

export default function PendingLeavePage() {
  return <LeaveRequestList title="Pending Leave Request" exportName="pending-leave" status="pending" />;
}
