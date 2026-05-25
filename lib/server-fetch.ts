import { headers } from "next/headers";

function getBaseUrl(host: string) {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL;
  }
  const protocol = process.env.NODE_ENV === "production" ? "https" : "http";
  return `${protocol}://${host}`;
}

export async function fetchInternalApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const headersList = await headers();
  const host = headersList.get("host") ?? "localhost:3000";
  const url = `${getBaseUrl(host)}${endpoint}`;

  const res = await fetch(url, {
    ...options,
    headers: {
      cookie: headersList.get("cookie") ?? "",
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (!res.ok) {
    const error = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(error.error ?? `Request failed with status ${res.status}`);
  }

  return res.json() as Promise<T>;
}
