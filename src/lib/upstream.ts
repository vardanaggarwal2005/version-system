export type Platform = "ANDROID" | "IOS";
export type VersionInput = {
  latest_version_code: string;
  latest_version_name: string;
  update_title: string;
  update_message: string;
  update_url: string;
  is_active: boolean; // whether app users get the popup
};
export type VersionRecord = VersionInput & { platform: Platform; updated_at: string };
export type Tokens = { accessToken: string; refreshToken: string | null };

/** "unreachable" means we do not know whether the server acted on the request. */
export class UpstreamError extends Error {
  constructor(readonly kind: "unauthorized" | "rejected" | "unreachable", message: string, readonly status?: number) {
    super(message);
    this.name = "UpstreamError";
  }
}

type Body = { status?: string; message?: string | string[]; data?: Record<string, unknown> };

/** The server's explanation, whichever field it puts it in. */
function reasonIn(body: unknown): string | undefined {
  if (typeof body === "string") return body || undefined;
  if (Array.isArray(body)) return body.map(reasonIn).filter(Boolean).join(", ") || undefined;
  if (!body || typeof body !== "object") return undefined;
  const { message, error, errors } = body as Record<string, unknown>;
  // Validation errors can be keyed by field name.
  if (errors && typeof errors === "object" && !Array.isArray(errors) && !("message" in errors)) {
    return reasonIn(Object.values(errors));
  }
  // "errors" first: it usually says more than a general "message".
  return reasonIn(errors) ?? reasonIn(message) ?? reasonIn(error);
}

export function createUpstream(baseUrl: string, fetchFn: typeof fetch = fetch, log: (line: string) => void = () => {}, readOnly = false) {
  async function call(method: string, path: string, body?: unknown, token?: string): Promise<Body> {
    let res: Response;
    let json: Body;
    const url = `${baseUrl}/api/v1${path}`;
    const started = Date.now();
    // Method, address and status only: bodies and headers carry OTPs and tokens.
    const report = (outcome: string | number) => log(`${method} ${url} -> ${outcome} (${Date.now() - started} ms)`);
    try {
      res = await fetchFn(url, {
        method,
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
        headers: {
          accept: "application/json",
          ...(body ? { "content-type": "application/json" } : {}),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      report(res.status);
      json = (await res.json().catch(() => ({}))) as Body;
    } catch {
      report("no response");
      throw new UpstreamError("unreachable", "The API server did not respond");
    }
    const message = reasonIn(json);
    if (res.status === 401) throw new UpstreamError("unauthorized", message ?? "Not signed in");
    if (res.status >= 500) throw new UpstreamError("unreachable", message ?? `The API server failed (${res.status})`);
    if (!res.ok || (json.status && json.status !== "success")) {
      // Version calls carry no secrets, so their refusals can be shown in full. Sign-in replies never are.
      const version = path.startsWith("/app-settings/");
      if (!version) throw new UpstreamError("rejected", message ?? `The API refused the request (${res.status})`, res.status);
      const raw = JSON.stringify(json);
      log(`${method} ${url} refused: ${raw}`);
      throw new UpstreamError("rejected", `The API refused the request (${res.status}): ${message ?? raw.slice(0, 300)}`, res.status);
    }
    return json;
  }

  function tokens(json: Body): Tokens {
    const data = (json.data?.tokens ?? json.data ?? {}) as Record<string, unknown>;
    const pick = (...names: string[]) => names.map((n) => data[n]).find((v): v is string => typeof v === "string" && v !== "");
    const accessToken = pick("access_token", "accessToken", "token");
    if (!accessToken) throw new UpstreamError("rejected", "The login response had no access token");
    return { accessToken, refreshToken: pick("refresh_token", "refreshToken") ?? null };
  }

  return {
    async sendOtp(email: string, deviceId: string) {
      const json = await call("POST", "/auth/send-otp", {
        login_value: email, type: "email", device_id: deviceId, context: "login",
        otp_check: true, // false would put the OTP in the response
        resend_otp: false,
      });
      const otpVerifyToken = json.data?.otp_verify_token;
      if (typeof otpVerifyToken !== "string") throw new UpstreamError("rejected", "The OTP response had no verify token");
      return { otpVerifyToken };
    },
    async otpLogin(email: string, otp: string, otpVerifyToken: string, deviceId: string) {
      return tokens(await call("POST", "/auth/otp-login", {
        login_value: email, type: "email", otp, otp_verify_token: otpVerifyToken, device_id: deviceId,
        user_firebase_id: null,
        device_details: { device_type: "web", device_model: "dashboard", os_version: "web", app_version: "1.0.0" },
        latitude: 0, longitude: 0, primary_location: "", guest_id: "", referral_code: "",
        app_version_details: { device: "ANDROID", version_name: "1.0.0", version_code: 1 },
      }));
    },
    async refresh(refreshToken: string) {
      return tokens(await call("POST", "/auth/refresh-token", { refresh_token: refreshToken }));
    },
    async logout(accessToken: string, deviceId: string) {
      await call("POST", "/auth/logout", { device_id: deviceId, logout_all_devices: false }, accessToken);
    },
    async getVersions(accessToken: string) {
      const json = await call("GET", "/app-settings/get-version-data", undefined, accessToken);
      if (!Array.isArray(json.data)) throw new UpstreamError("rejected", "The version response had no data list");
      return json.data as unknown as VersionRecord[];
    },
    // The server insists on is_active, although Swagger lists no fields.
    async updateVersion(accessToken: string, platform: Platform, input: VersionInput) {
      // Checked here, the only place an update can be sent from.
      if (readOnly) throw new UpstreamError("rejected", "This copy is read-only. Nothing was sent.");
      await call("PUT", `/app-settings/update-app-version/${platform}`, { platform, ...input }, accessToken);
    },
  };
}

export type Upstream = ReturnType<typeof createUpstream>;
