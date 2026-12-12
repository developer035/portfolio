export async function adminFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    credentials: "same-origin",
  });

  let parsed: { ok?: boolean; data?: T; error?: string } | null = null;
  try {
    parsed = (await response.json()) as { ok?: boolean; data?: T; error?: string };
  } catch {
    // Handle empty or non-JSON responses gracefully below
  }

  if (!response.ok || !parsed || parsed.ok === false) {
    throw new Error(parsed?.error || `Request failed (${response.status})`);
  }

  return parsed.data as T;
}

export async function adminPostRaw<T>(
  url: string,
  body: unknown,
  method: string = "POST"
): Promise<T> {
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  return adminFetch<T>(url, {
    method,
    headers: isFormData ? undefined : { "Content-Type": "application/json" },
    body: isFormData ? body : JSON.stringify(body),
  });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatTimestamp(iso: string): string {
  if (!iso) return "";
  try {
    return `${new Date(iso).toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
    })} UTC`;
  } catch {
    return iso;
  }
}

export function slugifyInput(raw: string): string {
  return (
    raw
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || ""
  );
}

export interface AdminNotifyFn {
  (message: string, tone?: "ok" | "error"): void;
}
