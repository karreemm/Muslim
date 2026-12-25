import crypto from "crypto";
import { DeceasedPerson } from "@/types/sadaqa";
import { getSupabaseEnv } from "@/lib/env";
import { createCachedQuery, invalidateCacheTag } from "@/lib/cache/cachedQuery";

const SADAQA_CACHE_TAG = "sadaqa-garya";
const SADAQA_READ_REVALIDATE_SECONDS = 60 * 60 * 24;
const SADAQA_SLUG_QUERY_CHUNK_SIZE = 50;

function assertSupabaseRows(value: unknown): SupabaseRecord[] {
  if (!Array.isArray(value)) {
    throw new Error("Invalid Sadaqa response from Supabase");
  }
  if (
    !value.every(
      (row) =>
        Boolean(row) &&
        typeof row === "object" &&
        typeof (row as { slug?: unknown }).slug === "string",
    )
  ) {
    throw new Error("Malformed Sadaqa record from Supabase");
  }
  return value as SupabaseRecord[];
}

function invalidateSadaqaCache(): void {
  invalidateCacheTag(SADAQA_CACHE_TAG);
}

interface CreateDeceasedInput {
  nameEn: string;
  nameAr: string;
  messageEn?: string;
  messageAr?: string;
  slug?: string;
  indexable?: boolean;
}

function normalizeText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function buildSlug(base: string): string {
  return base
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

interface SupabaseRecord {
  id: string;
  slug: string;
  name_en: string;
  name_ar: string;
  message_en: string;
  message_ar: string;
  created_at: string;
  delete_token_hash?: string | null;
  indexable?: boolean | null;
}

export interface CreateSadaqaRecordResult {
  deceased: DeceasedPerson;
  deleteToken: string;
}

export type DeleteSadaqaRecordResult = "deleted" | "unauthorized" | "not_found";

interface UpdateDeceasedInput {
  nameEn: string;
  nameAr: string;
  messageEn?: string;
  messageAr?: string;
  indexable?: boolean;
}

export type UpdateSadaqaRecordResult =
  | { status: "updated"; deceased: DeceasedPerson }
  | { status: "unauthorized" }
  | { status: "not_found" };

function mapSupabaseToApp(record: SupabaseRecord): DeceasedPerson {
  return {
    id: record.id,
    slug: record.slug,
    nameEn: record.name_en,
    nameAr: record.name_ar,
    messageEn: record.message_en,
    messageAr: record.message_ar,
    createdAt: record.created_at,
    indexable: record.indexable === true,
  };
}

function mapAppToSupabase(
  record: DeceasedPerson,
  deleteTokenHash: string,
): SupabaseRecord {
  return {
    id: record.id,
    slug: record.slug,
    name_en: record.nameEn,
    name_ar: record.nameAr,
    message_en: record.messageEn,
    message_ar: record.messageAr,
    created_at: record.createdAt,
    delete_token_hash: deleteTokenHash,
    indexable: record.indexable === true,
  };
}

function generateDeleteToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

function hashDeleteToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function supabaseHeaders(prefer?: string): HeadersInit {
  const { SUPABASE_SERVICE_ROLE_KEY } = getSupabaseEnv();
  const headers: HeadersInit = {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json",
  };

  if (prefer) {
    headers.Prefer = prefer;
  }

  return headers;
}

async function supabaseRequest(
  endpoint: string,
  options: RequestInit,
): Promise<Response> {
  const { SUPABASE_URL, SUPABASE_SADAQA_TABLE } = getSupabaseEnv();

  return fetch(`${SUPABASE_URL}/rest/v1/${SUPABASE_SADAQA_TABLE}${endpoint}`, {
    ...options,
    signal: options.signal ?? AbortSignal.timeout(8_000),
  });
}

async function supabaseSlugExists(slug: string): Promise<boolean> {
  const response = await supabaseRequest(
    `?slug=eq.${encodeURIComponent(slug)}&select=id&limit=1`,
    {
      method: "GET",
      headers: supabaseHeaders(),
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error("Failed checking existing slug in Supabase");
  }

  const rows = (await response.json()) as Array<{ id: string }>;
  return Array.isArray(rows) && rows.length > 0;
}

async function readSadaqaRecordsFromSupabase(): Promise<DeceasedPerson[]> {
  const response = await supabaseRequest("?select=*", {
    method: "GET",
    headers: supabaseHeaders(),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to load Sadaqa records from Supabase");
  }

  const rows = assertSupabaseRows(await response.json());
  return rows.map(mapSupabaseToApp);
}

async function readSadaqaRecordsBySlugsFromSupabase(
  slugs: string[],
): Promise<DeceasedPerson[]> {
  const unique = Array.from(
    new Set(slugs.map((slug) => normalizeText(slug)).filter(Boolean)),
  ).sort();
  if (unique.length === 0) return [];

  const records: DeceasedPerson[] = [];
  for (let offset = 0; offset < unique.length; offset += SADAQA_SLUG_QUERY_CHUNK_SIZE) {
    const chunk = unique.slice(offset, offset + SADAQA_SLUG_QUERY_CHUNK_SIZE);
    const filter = chunk.map((slug) => encodeURIComponent(slug)).join(",");
    const response = await supabaseRequest(`?slug=in.(${filter})&select=*`, {
      method: "GET",
      headers: supabaseHeaders(),
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error("Failed to load Sadaqa records from Supabase");
    }

    const rows = assertSupabaseRows(await response.json());
    records.push(...rows.map(mapSupabaseToApp));
  }
  return records;
}

async function getSadaqaRecordBySlugFromSupabase(
  slug: string,
): Promise<DeceasedPerson | null> {
  const response = await supabaseRequest(
    `?slug=eq.${encodeURIComponent(slug)}&select=*&limit=1`,
    {
      method: "GET",
      headers: supabaseHeaders(),
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error("Failed to fetch Sadaqa record from Supabase");
  }

  const rows = assertSupabaseRows(await response.json());
  if (rows.length === 0) {
    return null;
  }

  return mapSupabaseToApp(rows[0]);
}

async function createSadaqaRecordInSupabase(
  input: CreateDeceasedInput,
): Promise<CreateSadaqaRecordResult> {
  const nameEn = normalizeText(input.nameEn);
  const nameAr = normalizeText(input.nameAr);
  const messageEn = normalizeText(input.messageEn);
  const messageAr = normalizeText(input.messageAr);

  if (!nameEn || !nameAr) {
    throw new Error("nameEn and nameAr are required");
  }

  const requestedSlug = buildSlug(normalizeText(input.slug));
  const baseSlug = requestedSlug || buildSlug(nameEn) || "sadaqa";

  let slug = baseSlug;
  let counter = 1;
  // Keep app-level uniqueness behavior aligned across providers.
  while (await supabaseSlugExists(slug)) {
    slug = `${baseSlug}-${counter}`;
    counter += 1;
  }

  const createdAt = new Date().toISOString();
  const deceased: DeceasedPerson = {
    id: slug,
    nameEn,
    nameAr,
    messageEn,
    messageAr,
    slug,
    createdAt,
    indexable: input.indexable === true,
  };

  const deleteToken = generateDeleteToken();
  const deleteTokenHash = hashDeleteToken(deleteToken);

  const response = await supabaseRequest("", {
    method: "POST",
    headers: supabaseHeaders("return=representation"),
    body: JSON.stringify(mapAppToSupabase(deceased, deleteTokenHash)),
  });

  if (!response.ok) {
    throw new Error("Failed to create Sadaqa record in Supabase");
  }

  const rowsRaw: unknown = await response.json();
  if (!Array.isArray(rowsRaw)) {
    throw new Error("Invalid Sadaqa create response from Supabase");
  }
  const rows = rowsRaw as SupabaseRecord[];
  invalidateSadaqaCache();
  if (rows.length === 0) {
    return { deceased, deleteToken };
  }

  return {
    deceased: mapSupabaseToApp(rows[0]),
    deleteToken,
  };
}

async function deleteSadaqaRecordBySlugFromSupabase(
  slug: string,
  deleteToken: string,
): Promise<DeleteSadaqaRecordResult> {
  const normalizedSlug = normalizeText(slug);
  if (!normalizedSlug) {
    return "not_found";
  }

  const lookupResponse = await supabaseRequest(
    `?slug=eq.${encodeURIComponent(normalizedSlug)}&select=id,delete_token_hash&limit=1`,
    {
      method: "GET",
      headers: supabaseHeaders(),
      cache: "no-store",
    },
  );

  if (!lookupResponse.ok) {
    throw new Error("Failed to fetch Sadaqa record from Supabase");
  }

  const existingRows = (await lookupResponse.json()) as Array<{
    id: string;
    delete_token_hash?: string | null;
  }>;

  if (existingRows.length === 0) {
    return "not_found";
  }

  const storedHash = existingRows[0].delete_token_hash || "";
  // Legacy rows without token hash stay removable.
  if (storedHash && storedHash !== hashDeleteToken(deleteToken)) {
    return "unauthorized";
  }

  const response = await supabaseRequest(
    `?slug=eq.${encodeURIComponent(normalizedSlug)}&select=id`,
    {
      method: "DELETE",
      headers: supabaseHeaders("return=representation"),
    },
  );

  if (!response.ok) {
    throw new Error("Failed to delete Sadaqa record from Supabase");
  }

  const rowsRaw: unknown = await response.json();
  if (!Array.isArray(rowsRaw)) {
    throw new Error("Invalid Sadaqa delete response from Supabase");
  }
  const rows = rowsRaw as Array<{ id: string }>;
  if (rows.length === 0) return "not_found";
  invalidateSadaqaCache();
  return "deleted";
}

async function updateSadaqaRecordInSupabase(
  slug: string,
  deleteToken: string,
  input: UpdateDeceasedInput,
): Promise<UpdateSadaqaRecordResult> {
  const normalizedSlug = normalizeText(slug);
  const nameEn = normalizeText(input.nameEn);
  const nameAr = normalizeText(input.nameAr);
  if (!normalizedSlug) return { status: "not_found" };
  if (!nameEn || !nameAr) {
    throw new Error("nameEn and nameAr are required");
  }

  const lookupResponse = await supabaseRequest(
    `?slug=eq.${encodeURIComponent(normalizedSlug)}&select=id,delete_token_hash&limit=1`,
    {
      method: "GET",
      headers: supabaseHeaders(),
      cache: "no-store",
    },
  );

  if (!lookupResponse.ok) {
    throw new Error("Failed to fetch Sadaqa record from Supabase");
  }

  const existingRows = (await lookupResponse.json()) as Array<{
    id: string;
    delete_token_hash?: string | null;
  }>;

  if (existingRows.length === 0) {
    return { status: "not_found" };
  }

  const storedHash = existingRows[0].delete_token_hash || "";
  if (storedHash && storedHash !== hashDeleteToken(deleteToken)) {
    return { status: "unauthorized" };
  }

  const response = await supabaseRequest(
    `?slug=eq.${encodeURIComponent(normalizedSlug)}&select=*`,
    {
      method: "PATCH",
      headers: supabaseHeaders("return=representation"),
      body: JSON.stringify({
        name_en: nameEn,
        name_ar: nameAr,
        message_en: normalizeText(input.messageEn),
        message_ar: normalizeText(input.messageAr),
        indexable: input.indexable === true,
      }),
    },
  );

  if (!response.ok) {
    throw new Error("Failed to update Sadaqa record in Supabase");
  }

  const rowsRaw: unknown = await response.json();
  if (!Array.isArray(rowsRaw)) {
    throw new Error("Invalid Sadaqa update response from Supabase");
  }
  const rows = rowsRaw as SupabaseRecord[];
  if (rows.length === 0) {
    return { status: "not_found" };
  }

  invalidateSadaqaCache();
  return { status: "updated", deceased: mapSupabaseToApp(rows[0]) };
}

const loadAllSadaqaRecords = createCachedQuery(readSadaqaRecordsFromSupabase, {
  keyParts: ["sadaqa-records"],
  revalidate: SADAQA_READ_REVALIDATE_SECONDS,
  tags: [SADAQA_CACHE_TAG],
});

const loadSadaqaRecordsBySlugs = createCachedQuery(readSadaqaRecordsBySlugsFromSupabase, {
  keyParts: ["sadaqa-records-by-slugs"],
  revalidate: SADAQA_READ_REVALIDATE_SECONDS,
  tags: [SADAQA_CACHE_TAG],
});

const loadSadaqaRecordBySlug = createCachedQuery(getSadaqaRecordBySlugFromSupabase, {
  keyParts: ["sadaqa-record-by-slug"],
  revalidate: SADAQA_READ_REVALIDATE_SECONDS,
  tags: [SADAQA_CACHE_TAG],
});

export async function readSadaqaRecords(): Promise<DeceasedPerson[]> {
  return loadAllSadaqaRecords();
}

export async function readSadaqaRecordsBySlugs(
  slugs: string[],
): Promise<DeceasedPerson[]> {
  const unique = Array.from(
    new Set(slugs.map((slug) => normalizeText(slug)).filter(Boolean)),
  ).sort();
  if (unique.length === 0) return [];
  return loadSadaqaRecordsBySlugs(unique);
}

export async function getSadaqaRecordBySlug(
  slug: string,
): Promise<DeceasedPerson | null> {
  return loadSadaqaRecordBySlug(normalizeText(slug));
}

export async function createSadaqaRecord(
  input: CreateDeceasedInput,
): Promise<CreateSadaqaRecordResult> {
  return createSadaqaRecordInSupabase(input);
}

export async function deleteSadaqaRecordBySlug(
  slug: string,
  deleteToken: string,
): Promise<DeleteSadaqaRecordResult> {
  return deleteSadaqaRecordBySlugFromSupabase(slug, deleteToken);
}

export async function updateSadaqaRecord(
  slug: string,
  deleteToken: string,
  input: UpdateDeceasedInput,
): Promise<UpdateSadaqaRecordResult> {
  return updateSadaqaRecordInSupabase(slug, deleteToken, input);
}
