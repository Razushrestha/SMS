"use client";

import Link from "next/link";
import { IdCardDesigner } from "../id-card-shared";

export default function CreateIdCardPage() {
  return (
    <section className="vb-page ic-page">
      <div className="aq-top">
        <h1>Create Id Card</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Admin Section</span>
          <span>|</span>
          <Link href="/admin/administration/id-cards">ID Card</Link>
          <span>|</span>
          <strong>Create Id Card</strong>
        </nav>
      </div>
      <IdCardDesigner />
    </section>
  );
}
