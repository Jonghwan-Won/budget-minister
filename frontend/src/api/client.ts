// 백엔드 API 호출 래퍼. 화면은 fetch를 직접 쓰지 않고 이것만 쓴다(CLAUDE.md 프론트엔드).
// - 경로는 /api/v1 기준. 개발 서버는 next.config의 rewrites로 백엔드(API_ORIGIN)에 넘긴다.
// - CSRF: 서버가 준 XSRF-TOKEN 쿠키를 X-XSRF-TOKEN 헤더로 돌려보낸다. 쿠키가 없으면 GET 한 번으로 받아 온다.
// - 401이면 로그인 화면으로.

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

const BASE = "/api/v1";

function xsrfToken(): string | null {
  const m = /(?:^|;\s*)XSRF-TOKEN=([^;]+)/.exec(document.cookie);
  return m ? decodeURIComponent(m[1]) : null;
}

async function ensureXsrf(): Promise<string | null> {
  if (!xsrfToken()) await fetch(`${BASE}/me`, { credentials: "same-origin" });
  return xsrfToken();
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") {
    const token = await ensureXsrf();
    if (token) headers["X-XSRF-TOKEN"] = token;
  }
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      credentials: "same-origin",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "NETWORK", "서버에 연결하지 못했어요. 백엔드가 켜져 있는지 확인해 주세요.");
  }
  if (res.status === 401) {
    // 컴포넌트 밖(공용 fetch 래퍼)이라 라우터를 쓸 수 없어 전체 이동한다
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
    throw new ApiError(401, "UNAUTHENTICATED", "로그인이 필요해요.");
  }
  const text = await res.text();
  const data = text ? safeJson(text) : null;
  if (!res.ok) {
    const err = (data ?? {}) as { code?: string; message?: string; details?: unknown };
    const fallback = res.status >= 500 || res.status === 404 ? "서버에 연결하지 못했어요. 백엔드가 켜져 있는지 확인해 주세요." : "요청을 처리하지 못했어요.";
    throw new ApiError(res.status, err.code ?? "HTTP_" + res.status, err.message ?? fallback, err.details);
  }
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  patch: <T = void>(path: string, body: unknown) => request<T>("PATCH", path, body),
  del: <T = void>(path: string) => request<T>("DELETE", path),
};
