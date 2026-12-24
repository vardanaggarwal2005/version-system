"use client";

import { ExternalLinkIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { PhonePreview } from "@/components/phone-preview";
import { PLATFORMS as LABELS, ReleaseBoard } from "@/components/release-board";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Platform, VersionInput, VersionRecord } from "@/lib/upstream";
import { FIELDS, rebase, showValue, versionSchema } from "@/lib/version";
import { saveAction } from "./actions";

const EMPTY: VersionInput = { latest_version_code: "", latest_version_name: "", update_title: "", update_message: "", update_url: "", is_active: true };

type Draft = { base: VersionInput; value: VersionInput };

export function UpdateForm({ records, readOnly }: { records: VersionRecord[]; readOnly: boolean }) {
  const [platform, setPlatform] = useState<Platform>("ANDROID");
  // Held here so typing survives a platform switch or a refresh after a conflict.
  const [drafts, setDrafts] = useState<Partial<Record<Platform, Draft>>>({});
  return (
    <>
    <ReleaseBoard records={records} selected={platform} onSelect={setPlatform} />
    <Fields
      key={platform}
      readOnly={readOnly}
      platform={platform}
      record={records.find((r) => r.platform === platform)}
      draft={drafts[platform]}
      onDraft={(draft) => setDrafts((d) => ({ ...d, [platform]: draft }))}
      onPlatform={setPlatform}
    />
    </>
  );
}

type FieldsProps = {
  platform: Platform;
  readOnly: boolean;
  record?: VersionRecord;
  draft?: Draft;
  onDraft: (draft?: Draft) => void;
  onPlatform: (p: Platform) => void;
};

function Fields({ platform, readOnly, record, draft, onDraft, onPlatform }: FieldsProps) {
  const initial = record ? (Object.fromEntries(FIELDS.map(([k]) => [k, record[k] ?? ""])) as VersionInput) : EMPTY;
  const value = draft ? rebase(draft.value, draft.base, initial) : initial;
  const [errors, setErrors] = useState<Partial<Record<keyof VersionInput, string>>>({});
  const [confirm, setConfirm] = useState<{ input: VersionInput; changes: (readonly [string, string, string])[] } | null>(null);
  const [preview, setPreview] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const changed = FIELDS.filter(([k]) => value[k] !== initial[k]).map(([k]) => k);

  function review(e: React.FormEvent) {
    e.preventDefault();
    const parsed = versionSchema.safeParse(value);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message]).reverse()));
      return;
    }
    setErrors({});
    const before = record ? versionSchema.safeParse(initial).data ?? initial : EMPTY;
    // A first-time setup also lists the popup setting, so switching it on is never silent.
    const changes = FIELDS.filter(([k]) => parsed.data[k] !== before[k] || (!record && k === "is_active")).map(
      ([k, label]) => [label, record ? showValue(before[k]) : "", showValue(parsed.data[k])] as const,
    );
    if (changes.length === 0) return void toast.info("Nothing to publish", { description: "These values are already live." });
    setConfirm({ input: parsed.data, changes });
  }

  function save() {
    if (!confirm) return;
    start(async () => {
      try {
        const outcome = await saveAction({ platform, input: confirm.input, expectedUpdatedAt: record?.updated_at ?? null });
        if (outcome.result === "success") onDraft(undefined);
        const notify = outcome.result === "failed" ? toast.error : outcome.result === "success" && !outcome.warning ? toast.success : toast.warning;
        notify(outcome.title, { description: outcome.message, duration: notify === toast.success ? 4000 : 10000 });
      } catch (e) {
        // A redirect to sign-in also arrives here and must keep going.
        if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e;
        toast.error("Connection lost", { description: "Check the audit log before publishing again.", duration: 10000 });
      }
      setConfirm(null);
      router.refresh();
    });
  }

  const section = (title: string, hint: string, children: React.ReactNode) => (
    <fieldset className="grid gap-3 py-4 first:pt-0 last:pb-0 xl:grid-cols-[11rem_minmax(0,1fr)] xl:gap-6">
      <legend className="sr-only">{title}</legend>
      <div>
        <p aria-hidden className="font-heading text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className="grid min-w-0 content-start gap-3">{children}</div>
    </fieldset>
  );

  const field = (key: Exclude<keyof VersionInput, "is_active">, label: string, props: React.ComponentProps<"input"> = {}) => {
    const shared = {
      id: key,
      value: value[key],
      "aria-invalid": !!errors[key],
      "aria-describedby": errors[key] ? `${key}-error` : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onDraft({ base: initial, value: { ...value, [key]: e.target.value } }),
    };
    return (
      <div className="grid content-start gap-1.5">
        <div className="flex min-h-5 items-center justify-between gap-2">
          <Label htmlFor={key}>{label}</Label>
          <div className="flex items-center gap-3 text-xs">
            {record && changed.includes(key) && (
              <span className="flex items-center gap-1.5 font-medium text-[#8a5800]">
                <span aria-hidden className="size-1.5 rounded-full bg-amber-500" />
                Changed
              </span>
            )}
            {(key === "update_title" || key === "update_message") && (
              <span className="text-muted-foreground tabular-nums">{value[key].length} / {key === "update_title" ? 120 : 2000}</span>
            )}
            {key === "update_url" && /^https:\/\/\S+\.\S+/.test(value.update_url) && (
              <a href={value.update_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline">
                Open link <ExternalLinkIcon aria-hidden className="size-3.5" />
              </a>
            )}
          </div>
        </div>
        {key === "update_message" ? <Textarea {...shared} rows={4} className="bg-card leading-relaxed" /> : <Input {...props} {...shared} className="h-11 bg-card md:h-10" />}
        {errors[key] && <p id={`${key}-error`} className="text-sm text-destructive">{errors[key]}</p>}
      </div>
    );
  };

  return (
    <section className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_17rem]">
      <form noValidate onSubmit={review} className="rounded-2xl border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b px-4 py-3 sm:px-5">
          <h2 className="font-heading text-base font-semibold">Update a version</h2>
          <div className="flex items-center gap-3">
            <Label htmlFor="platform" className="text-muted-foreground">Platform</Label>
            <Select value={platform} onValueChange={(p) => p && onPlatform(p as Platform)}>
              <SelectTrigger id="platform" className="w-36 data-[size=default]:h-11 md:data-[size=default]:h-9">
                <SelectValue>{LABELS[platform]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ANDROID">Android</SelectItem>
                <SelectItem value="IOS">iOS</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="divide-y px-4 py-4 sm:px-5">
          <div className="flex items-center justify-between gap-4 pb-4">
            <div>
              <Label htmlFor="is_active">Show the update popup</Label>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {value.is_active ? `On: ${LABELS[platform]} users are asked to update.` : `Off: ${LABELS[platform]} users see no popup.`}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {record && changed.includes("is_active") && <span className="text-xs font-medium text-[#8a5800]">Changed</span>}
              <Switch id="is_active" checked={value.is_active} onCheckedChange={(on) => onDraft({ base: initial, value: { ...value, is_active: on } })} />
            </div>
          </div>
          {section("Release", "The newest version available in the store.", (
            <div className="grid gap-3 sm:grid-cols-2">
              {field("latest_version_name", "Version name", { placeholder: "1.1.2" })}
              {field("latest_version_code", "Version code", { placeholder: "112", inputMode: "numeric" })}
            </div>
          ))}
          {section("Popup content", "What people read when the app asks them to update.", (
            <>
              {field("update_title", "Update title")}
              {field("update_message", "Update message")}
            </>
          ))}
          {section("Store link", "Where the Update button takes them.", field("update_url", "Update URL", { type: "url", placeholder: "https://" }))}
        </div>

        <div className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-b-2xl border-t bg-card/95 px-4 py-3 backdrop-blur sm:px-5 ${changed.length > 0 ? "sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] lg:bottom-0" : ""}`}>
          <p aria-live="polite" className="w-full text-xs text-muted-foreground sm:w-auto sm:text-sm">
            {readOnly ? "Read-only: publishing is turned off" : changed.length === 0 ? "No unpublished changes" : `${changed.length} unpublished ${changed.length === 1 ? "change" : "changes"}`}
          </p>
          <div className="flex w-full gap-2 *:h-11 sm:w-auto md:*:h-9">
            <Button type="button" variant="outline" size="lg" className="xl:hidden" onClick={() => setPreview(true)}>Preview</Button>
            {changed.length > 0 && (
              <Button type="button" variant="ghost" size="lg" onClick={() => { onDraft(undefined); setErrors({}); }}>Discard</Button>
            )}
            <Button type="submit" size="lg" className="flex-1" disabled={readOnly}><span>Review<span className="max-[359px]:hidden"> changes</span></span></Button>
          </div>
        </div>
      </form>

      <div className="hidden xl:sticky xl:top-6 xl:block">
        <PhonePreview value={value} />
      </div>

      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Popup preview</DialogTitle>
          </DialogHeader>
          <PhonePreview value={value} />
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirm} onOpenChange={(open) => !open && !pending && setConfirm(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Publish to {LABELS[platform]}?</DialogTitle>
            <DialogDescription>
              {confirm?.input.is_active
                ? "App users see these values as soon as you publish."
                : "The update popup will be off, so app users will not see it."}
            </DialogDescription>
          </DialogHeader>
          <dl className="grid max-h-[50dvh] gap-4 overflow-y-auto">
            {confirm?.changes.map(([label, before, after]) => (
              <div key={label} className="grid gap-1.5">
                <dt className="font-medium">{label}</dt>
                <dd className="rounded-lg bg-muted px-3 py-2 break-words whitespace-pre-line text-muted-foreground line-through">{before || "(empty)"}</dd>
                <dd className="rounded-lg border border-primary/30 bg-accent px-3 py-2 break-words whitespace-pre-line">{after}</dd>
              </div>
            ))}
          </dl>
          <DialogFooter className="*:h-11 sm:*:h-9">
            <Button variant="outline" disabled={pending} onClick={() => setConfirm(null)}>Keep editing</Button>
            <Button disabled={pending} onClick={save}>{pending ? "Publishing…" : "Publish"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
