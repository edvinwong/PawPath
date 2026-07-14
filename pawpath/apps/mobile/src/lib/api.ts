import { ApiError, ErrorCode } from "./errors";
import { useAuth } from "./auth";
import { config } from "./config";

type FetchOpts = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  auth?: boolean;
  idempotencyKey?: string;
};

let refreshPromise: Promise<string | null> | null = null;

const refresh = async (): Promise<string | null> => {
  if (refreshPromise) return refreshPromise;
  const rt = useAuth.getState().refreshToken;
  if (!rt) return null;
  refreshPromise = (async () => {
    const res = await fetch(`${config.apiUrl}/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: rt }),
    });
    if (!res.ok) {
      await useAuth.getState().clear();
      return null;
    }
    const data = await res.json();
    await useAuth.getState().setSession({
      user: useAuth.getState().user!,
      access_token: data.access_token,
      refresh_token: data.refresh_token,
    });
    return data.access_token as string;
  })();
  try { return await refreshPromise; } finally { refreshPromise = null; }
};

export const api = async <T>(path: string, opts: FetchOpts = {}): Promise<T> => {
  const { method = "GET", body, query, auth = true, idempotencyKey } = opts;
  const url = new URL(`${config.apiUrl}${path}`);
  if (query) for (const [k, v] of Object.entries(query)) if (v !== undefined) url.searchParams.set(k, String(v));

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  if (auth) {
    let token = useAuth.getState().accessToken;
    if (!token) token = await refresh();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const doFetch = async () => fetch(url.toString(), {
    method, headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let res = await doFetch();
  if (res.status === 401 && auth) {
    const t = await refresh();
    if (t) {
      headers.Authorization = `Bearer ${t}`;
      res = await doFetch();
    }
  }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = (json.code ?? "INTERNAL_ERROR") as ErrorCode;
    throw new ApiError(code, res.status, json.message ?? code, json.request_id ?? "unknown", json.details);
  }
  return json as T;
};
