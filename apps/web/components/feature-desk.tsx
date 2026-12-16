import Link from "next/link";
import { DataCard, PageChrome } from "@/components/page-chrome";

export function FeatureDesk({
  group,
  title,
  hint,
  columns,
  related,
}: {
  group: string;
  title: string;
  hint: string;
  columns: string[];
  related?: Array<{ label: string; href: string }>;
}) {
  return (
    <PageChrome icon="fa-light fa-folder" crumbs={[{ label: "Administration" }, { label: group }, { label: title }]}>
      <DataCard>
        <div className="esk-office-head">
          <div>
            <h2>{title}</h2>
            <p>{hint}</p>
          </div>
          {related?.length ? (
            <div className="esk-office-related">
              {related.map((item) => (
                <Link key={item.href} className="esk-btn-ghost" href={item.href}>
                  {item.label}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
        <div className="esk-table-scroll">
          <table className="esk-table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={columns.length}>
                  <div className="esk-empty esk-office-empty">
                    <div>
                      <i className="fa-light fa-inbox" />
                    </div>
                    <h5>No records yet</h5>
                    <p>This desk is ready. New rows you add here will belong to this school only.</p>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </DataCard>
    </PageChrome>
  );
}
