import { PlusIcon } from "lucide-react";
import { LocalTime } from "@/components/local-time";
import type { Platform, VersionRecord } from "@/lib/upstream";
import { cn } from "@/lib/utils";

export const PLATFORMS: Record<Platform, string> = { ANDROID: "Android", IOS: "iOS" };

/** What app users get right now, laid out like a departure board. Choosing a platform edits it. */
export function ReleaseBoard({ records, selected, onSelect }: { records: VersionRecord[]; selected: Platform; onSelect: (p: Platform) => void }) {
  return (
    <section aria-labelledby="live-heading">
      <h2 id="live-heading" className="sr-only">Live now</h2>
      <ul className="grid gap-4 md:grid-cols-2">
        {(Object.keys(PLATFORMS) as Platform[]).map((platform) => {
          const record = records.find((r) => r.platform === platform);
          const active = selected === platform;
          return (
            <li key={platform} className="grid">
              <button type="button" aria-pressed={active} onClick={() => onSelect(platform)}
                className={cn(
                  "flex min-w-0 flex-col gap-2 rounded-2xl border bg-card px-4 py-4 sm:px-5 text-left shadow-sm outline-none transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring",
                  active && "border-primary bg-accent/50 ring-1 ring-primary",
                )}>
                <span className="flex items-center justify-between gap-3">
                  <span className="font-heading text-base font-semibold">{PLATFORMS[platform]}</span>
                  {record && (
                    <span className={cn("flex items-center gap-2 rounded-full px-2.5 py-0.5 text-xs font-medium", record.is_active ? "bg-emerald-100 text-emerald-800" : "bg-muted text-muted-foreground")}>
                      <span aria-hidden className={cn("size-1.5 rounded-full", record.is_active ? "bg-emerald-600" : "bg-muted-foreground")} />
                      {record.is_active ? "Popup on" : "Popup off"}
                    </span>
                  )}
                </span>
                {record ? (
                  <>
                    <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-heading text-3xl leading-none font-semibold tracking-tight break-all text-primary tabular-nums">
                        {record.latest_version_name}
                      </span>
                      <span className="text-sm text-muted-foreground tabular-nums">
                        Build <span className="font-medium text-foreground">{record.latest_version_code}</span>
                      </span>
                    </span>
                    <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 text-xs text-muted-foreground">
                      <span className="max-w-full truncate">{record.update_title}</span>
                      <span>Changed <LocalTime iso={record.updated_at} /></span>
                    </span>
                  </>
                ) : (
                  <span className="flex flex-1 flex-wrap items-center justify-between gap-2">
                    <span className="text-sm text-muted-foreground">No popup set up yet.</span>
                    <span className="flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm font-medium text-primary">
                      <PlusIcon aria-hidden className="size-4" /> Set up {PLATFORMS[platform]}
                    </span>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
