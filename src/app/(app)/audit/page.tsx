import { CheckIcon, CircleHelpIcon, HistoryIcon, XIcon } from "lucide-react";
import { LocalTime } from "@/components/local-time";
import { PageTitle } from "@/components/page-title";
import { PLATFORMS } from "@/components/release-board";
import { environmentName } from "@/lib/audit";
import { getDeps, requireSession } from "@/lib/server";
import { cn } from "@/lib/utils";
import { FIELDS, showValue } from "@/lib/version";

const RESULT = {
  success: { label: "Saved", Icon: CheckIcon, tone: "bg-emerald-100 text-emerald-800" },
  failed: { label: "Failed", Icon: XIcon, tone: "bg-red-100 text-red-800" },
  unknown: { label: "Unconfirmed", Icon: CircleHelpIcon, tone: "bg-amber-100 text-amber-900" },
} as const;

const LIMIT = 100;

export default async function AuditPage() {
  await requireSession();
  const entries = await (await getDeps()).audit.list(LIMIT);
  return (
    <>
      <PageTitle title="Audit log" description={`Every change published from this dashboard, newest first. Shows the latest ${LIMIT}.`} />
      {entries.length === 0 ? (
        <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed bg-card px-4 py-8 text-center">
          <HistoryIcon aria-hidden className="size-8 text-muted-foreground" />
          <p className="font-medium">No changes yet</p>
          <p className="text-sm text-muted-foreground">Publish from the Versions page and it will appear here.</p>
        </div>
      ) : (
        <ol className="divide-y rounded-2xl border bg-card shadow-sm">
          {entries.map((entry) => {
            const { label, Icon, tone } = RESULT[entry.result];
            const changed = FIELDS.filter(([k]) => entry.before?.[k] !== entry.after[k]);
            return (
              <li key={entry.id} className="flex gap-3 px-4 py-4 sm:px-5">
                <span aria-hidden className={cn("mt-0.5 grid size-7 shrink-0 place-items-center rounded-full", tone)}>
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <p className="font-medium">
                      {PLATFORMS[entry.platform]} {entry.after.latest_version_name}
                      <span className={cn("ml-2 rounded-full px-2 py-0.5 text-xs font-medium", tone)}>{label}</span>
                      {entry.environment && (
                        <span className={cn("ml-2 rounded-full border px-2 py-0.5 text-xs font-medium", environmentName(entry.environment) === "Production" ? "border-primary bg-primary text-primary-foreground" : "bg-muted text-foreground")}>
                          {environmentName(entry.environment)}
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-muted-foreground"><LocalTime iso={entry.at.toISOString()} /></p>
                  </div>
                  <p className="text-sm break-all text-muted-foreground">
                    {entry.email}
                    {entry.environment && <span className="block text-xs">Sent to {entry.environment}</span>}
                  </p>
                  {entry.error && <p className="mt-1 text-sm break-words text-destructive">{entry.error}</p>}
                  <details className="mt-1 text-sm">
                    <summary className="cursor-pointer rounded text-primary">Changed: {changed.map(([, name]) => name).join(", ")}</summary>
                    <dl className="mt-2 grid gap-2">
                      {changed.map(([key, name]) => (
                        <div key={key} className="grid gap-1 sm:grid-cols-2 sm:gap-x-2">
                          <dt className="font-medium sm:col-span-2">{name}</dt>
                          <dd className="rounded-lg bg-muted px-3 py-1.5 break-all whitespace-pre-line text-muted-foreground line-through">{entry.before ? showValue(entry.before[key]) : "(not set up)"}</dd>
                          <dd className="rounded-lg border border-primary/30 bg-accent px-3 py-1.5 break-all whitespace-pre-line">{showValue(entry.after[key])}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
