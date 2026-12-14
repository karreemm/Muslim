import { getHadithEnv } from "@/lib/env";

export class HadithUpstreamError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(`Hadith upstream request failed with status ${status}`);
    this.name = "HadithUpstreamError";
    this.status = status;
    this.body = body;
  }
}

const HADITH_ALLOWED_KEYS = [
  "hadithEnglish",
  "hadithUrdu",
  "hadithArabic",
  "hadithNumber",
  "book",
  "chapter",
  "status",
  "paginate",
  "page",
] as const;

export async function fetchUpstreamHadith(
  params: Record<string, string | number | undefined>,
  options: { revalidate?: number } = {},
): Promise<Record<string, unknown>> {
  const { HADITH_API_BASE_URL: baseUrl, HADITH_API_KEY: apiKey } =
    getHadithEnv();

  const mode = String(params.mode ?? "").trim();
  if (!mode) {
    throw new Error("mode is required");
  }

  let endpoint = "";
  const upstreamParams = new URLSearchParams();
  upstreamParams.set("apiKey", apiKey);

  if (mode === "books") {
    endpoint = "/books";
  } else if (mode === "chapters") {
    const bookSlug = String(params.bookSlug ?? "").trim();
    if (!bookSlug) throw new Error("bookSlug is required");
    endpoint = `/${encodeURIComponent(bookSlug)}/chapters`;

    const paginate = params.paginate;
    const page = params.page;
    if (paginate !== undefined && paginate !== "" && !/^\d+$/.test(String(paginate))) {
      throw new Error("Invalid pagination value");
    }
    if (page !== undefined && page !== "" && !/^\d+$/.test(String(page))) {
      throw new Error("Invalid page value");
    }
    if (paginate !== undefined && paginate !== "") {
      upstreamParams.set("paginate", String(paginate));
    }
    if (page !== undefined && page !== "") {
      upstreamParams.set("page", String(page));
    }
  } else if (mode === "hadiths") {
    endpoint = "/hadiths";
    for (const key of HADITH_ALLOWED_KEYS) {
      const value = params[key];
      if (value !== undefined && value !== null && value !== "") {
        upstreamParams.set(key, String(value));
      }
    }
  } else {
    throw new Error("Invalid mode");
  }

  const normalizedBase = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const targetUrl = `${normalizedBase}${endpoint}?${upstreamParams.toString()}`;

  const response = await fetch(targetUrl, {
    method: "GET",
    ...(options.revalidate
      ? { next: { revalidate: options.revalidate } }
      : { cache: "force-cache" as RequestCache }),
    headers: {
      Accept: "application/json",
      "x-api-key": apiKey,
      apikey: apiKey,
      Authorization: `Bearer ${apiKey}`,
    },
  });

  const data = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;

  if (!response.ok) {
    throw new HadithUpstreamError(response.status, data);
  }

  return data;
}
