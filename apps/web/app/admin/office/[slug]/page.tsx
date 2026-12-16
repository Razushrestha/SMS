import { notFound } from "next/navigation";
import { FeatureDesk } from "@/components/feature-desk";
import { officeModule } from "@/lib/office-modules";

const relatedBySlug: Record<string, Array<{ label: string; href: string }>> = {
  videos: [{ label: "Live courses", href: "/admin/live" }],
  "pending-courses": [{ label: "All courses", href: "/admin/live" }],
  "enroll-history": [{ label: "All courses", href: "/admin/live" }],
  "purchase-log": [{ label: "Fee invoices", href: "/admin/fees/invoices" }],
  "vimeo-settings": [{ label: "Live class", href: "/admin/live" }],
  "content-list": [{ label: "Assignments", href: "/admin/office/assignment" }],
};

export default async function OfficeModulePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const module = officeModule(slug);
  if (!module) notFound();
  return (
    <FeatureDesk
      group={module.group}
      title={module.title}
      hint={module.hint}
      columns={module.columns}
      related={relatedBySlug[slug]}
    />
  );
}
