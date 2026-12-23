import { ArrowUpIcon, BatteryFullIcon, SignalIcon, WifiIcon } from "lucide-react";
import type { VersionInput } from "@/lib/upstream";

/** A sketch of the update popup as app users would meet it: over a dimmed app screen. */
export function PhonePreview({ value }: { value: VersionInput }) {
  return (
    <figure className="grid justify-items-center gap-2">
      <div className="relative flex h-[32rem] w-full max-w-[16.5rem] flex-col overflow-hidden rounded-[2.4rem] border-8 border-[#e2e0f0] bg-[#f1efff] shadow-xl ring-1 shadow-primary/15 ring-border">
        {/* The app behind the popup, only suggested */}
        <div aria-hidden className="absolute inset-0 grid content-start gap-3 px-4 pt-14">
          <span className="h-5 w-28 rounded-full bg-primary/30" />
          <span className="h-28 rounded-2xl bg-primary/20" />
          <span className="h-16 rounded-2xl bg-primary/15" />
          <span className="h-16 rounded-2xl bg-primary/15" />
        </div>
        <div aria-hidden className="absolute inset-0 bg-foreground/20" />
        <div aria-hidden className="relative flex items-center justify-between px-6 pt-2.5 text-xs font-medium text-foreground">
          <span>9:41</span>
          <span className="absolute top-2 left-1/2 h-5 w-20 -translate-x-1/2 rounded-full bg-foreground/85" />
          <span className="flex items-center gap-1">
            <SignalIcon className="size-3" />
            <WifiIcon className="size-3" />
            <BatteryFullIcon className="size-4" />
          </span>
        </div>
        <div className="relative flex min-h-0 flex-1 items-center px-4 py-6">
          {!value.is_active && (
            <p className="absolute inset-x-4 top-2 z-10 rounded-full bg-card px-3 py-1.5 text-center text-xs font-semibold shadow">
              Popup is off. Users will not see this.
            </p>
          )}
          <div className={`${value.is_active ? "" : "invisible"} max-h-full w-full overflow-y-auto rounded-3xl bg-card p-4 text-center shadow-xl`}>
            <span aria-hidden className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-accent text-primary">
              <ArrowUpIcon className="size-6" />
            </span>
            <p className="font-heading text-lg leading-snug font-semibold break-words">{value.update_title || "Update title"}</p>
            <p className="mt-2 text-[0.8125rem] leading-relaxed break-words whitespace-pre-line text-muted-foreground">
              {value.update_message || "Your update message appears here."}
            </p>
            <span className="mt-4 block rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground">Update</span>
            <p className="mt-3 text-xs text-muted-foreground">Version {value.latest_version_name || "–"}</p>
          </div>
        </div>
      </div>
      <figcaption className="max-w-72 text-center text-xs text-muted-foreground">
        Preview as you type. The app may style the popup differently.
      </figcaption>
    </figure>
  );
}
