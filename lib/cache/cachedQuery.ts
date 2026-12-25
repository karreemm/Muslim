import { revalidateTag, unstable_cache } from "next/cache";

const MISSING_INCREMENTAL_CACHE = "incrementalCache missing in unstable_cache";
const MISSING_STATIC_STORE = "static generation store missing in revalidateTag";

export interface CachedQueryOptions {
  keyParts: string[];
  revalidate: number;
  tags?: string[];
}

function isMissingNextCacheError(error: unknown, marker: string): boolean {
  return error instanceof Error && error.message.includes(marker);
}

/**
 * Wrap an async loader in Next's persistent data cache. Only resolved values
 * are stored: if the loader throws (upstream error, malformed or empty
 * payload), nothing is cached and the next request can retry.
 *
 * Outside a Next request/build context (for example in unit tests) Next has no
 * incremental cache; in that case the loader is called directly.
 */
export function createCachedQuery<Args extends unknown[], Result>(
  loader: (...args: Args) => Promise<Result>,
  options: CachedQueryOptions,
): (...args: Args) => Promise<Result> {
  const cached = unstable_cache(loader, options.keyParts, {
    revalidate: options.revalidate,
    tags: options.tags,
  });

  return async (...args: Args) => {
    try {
      return await cached(...args);
    } catch (error) {
      if (isMissingNextCacheError(error, MISSING_INCREMENTAL_CACHE)) {
        return loader(...args);
      }
      throw error;
    }
  };
}

/**
 * Invalidate a data-cache tag immediately. Mutations call this so owners see
 * their create/update/delete on the next request instead of waiting for TTL.
 * It is a no-op outside a Next cache context (unit tests / scripts).
 */
export function invalidateCacheTag(tag: string): void {
  try {
    revalidateTag(tag, { expire: 0 });
  } catch (error) {
    if (isMissingNextCacheError(error, MISSING_STATIC_STORE)) return;
    throw error;
  }
}
