"use client";

import { ShieldAlertIcon, TriangleAlertIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import type { LoginProblem } from "@/lib/login-problem";
import { requestOtpAction, verifyOtpAction } from "./actions";

const TONES = {
  error: { Icon: ShieldAlertIcon, style: "border-red-200 bg-red-50 text-red-800 *:data-[slot=alert-description]:text-red-800/90" },
  warning: { Icon: TriangleAlertIcon, style: "border-amber-300 bg-amber-50 text-amber-900 *:data-[slot=alert-description]:text-amber-900/90" },
};

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<LoginProblem | null>(null);
  const tone = error && TONES[error.tone];
  const [pending, start] = useTransition();

  const send = () =>
    start(async () => {
      setError(null);
      const result = await requestOtpAction(email);
      if ("error" in result) return setError(result.error);
      setOtp("");
      setSentTo(result.email);
    });

  const verify = () =>
    start(async () => {
      setError(null);
      const result = await verifyOtpAction(otp);
      if (result?.error) {
        setError(result.error);
        // Empty the boxes: a full code cannot be typed over, only its last digit would change.
        setOtp("");
        if (result.expired) setSentTo(null);
      }
    });

  return (
    <div className="grid gap-3">
      {error && tone && (
        <Alert className={`gap-y-1 rounded-xl px-3 py-2.5 ${tone.style}`}>
          <tone.Icon aria-hidden />
          <AlertTitle className="font-semibold">{error.title}</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
      {sentTo === null ? (
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <div className="grid gap-1.5">
            <Label htmlFor="email">Work email</Label>
            <Input id="email" type="email" autoComplete="email" required autoFocus className="h-11" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <Button type="submit" size="lg" className="h-11" disabled={pending}>{pending ? "Sending code…" : "Send code"}</Button>
        </form>
      ) : (
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); verify(); }}>
          <div className="grid gap-1.5">
            <Label htmlFor="otp">Code sent to {sentTo}</Label>
            <InputOTP id="otp" maxLength={6} inputMode="numeric" autoFocus value={otp} onChange={setOtp}>
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} className="size-11 text-base" />)}
              </InputOTPGroup>
            </InputOTP>
          </div>
          <Button type="submit" size="lg" className="h-11" disabled={pending || otp.length < 6}>{pending ? "Please wait…" : "Sign in"}</Button>
          <div className="flex justify-between">
            <Button type="button" variant="link" className="px-0" onClick={() => { setSentTo(null); setError(null); }}>Change email</Button>
            <Button type="button" variant="link" className="px-0" disabled={pending} onClick={send}>Resend code</Button>
          </div>
        </form>
      )}
    </div>
  );
}
