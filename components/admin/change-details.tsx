import { PlainText, TextComparison } from "@/components/admin/text-comparison";
import { changedFields, type AuditSummaryEntry } from "@/lib/audit-log-summary";

/** What exactly an entry of the change history changed, field by field. */
export function ChangeDetails({ entry }: { entry: AuditSummaryEntry }) {
  const fields = changedFields(entry);
  if (fields.length === 0) return <p className="text-sm text-muted">The history holds no details about this.</p>;
  return (
    <dl className="flex flex-col gap-3">
      {fields.map(({ field, label, before, after }) => (
        <div key={field} className="grid gap-x-6 gap-y-1 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <dt className="text-sm leading-relaxed font-semibold">{label}</dt>
          <dd>{entry.action === "update" ? <TextComparison label={label} before={before} after={after} /> : <PlainText label={label} text={after || before} />}</dd>
        </div>
      ))}
    </dl>
  );
}
