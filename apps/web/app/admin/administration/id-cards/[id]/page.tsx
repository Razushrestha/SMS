"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { IdCardDesigner } from "../id-card-shared";

export default function EditIdCardPage() {
  const params = useParams<{ id: string }>();
  return (
    <section className="vb-page ic-page">
      <div className="aq-top">
        <h1>Edit Id Card</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Admin Section</span>
          <span>|</span>
          <Link href="/admin/administration/id-cards">ID Card</Link>
          <span>|</span>
          <strong>Edit Id Card</strong>
        </nav>
      </div>
      <IdCardDesigner cardId={params.id} />
    </section>
  );
}
