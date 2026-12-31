import { db } from '@/lib/db';
import { getSafeHref } from '@/lib/linkUtils';

const API_ENDPOINT = '/api/link-preview';
const CACHE_KEY_PREFIX = 'link-preview:';
const CACHE_VERSION = 4;
const FETCH_TIMEOUT_MS = 7000;
const REVALIDATE_COOLDOWN_MS = 15 * 1000; // Re-check online after 15s to stay fresh without hover spam
const ERROR_RETRY_MS = 30 * 1000; // Retry failed requests after 30s
const OFFLINE_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // Retain in IndexedDB for offline access
const MAX_MEMORY_ENTRIES = 120;
const MAX_DB_ENTRIES = 200;

const memoryCache = new Map();
/** @type {Map<string, { promise: Promise<any>, controller: AbortController, subscribers: Set<symbol> }>} */
const inflightRequests = new Map();

function sanitizeHttpUrl(candidate) {
  if (typeof candidate !== 'string' || !candidate.trim()) return null;
  try {
    const parsed = new URL(candidate.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function normalizePreviewKey(rawHref = '') {
  const safeHref = getSafeHref(rawHref);
  if (!safeHref) return null;
  try {
    const parsed = new URL(safeHref);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getPreviewCacheKey(rawHref = '') {
  const normalizedUrl = normalizePreviewKey(rawHref);
  return normalizedUrl ? `${CACHE_KEY_PREFIX}${normalizedUrl}` : null;
}

export function buildFallbackPreview(rawHref = '') {
  const safeHref = getSafeHref(rawHref);
  if (!safeHref) {
    return {
      url: '',
      canonicalUrl: '',
      domain: '',
      siteName: '',
      title: '',
      description: '',
      image: null,
      imageKind: null,
      favicon: null,
      type: 'generic',
      hasMetadata: false,
      fallback: true,
    };
  }

  try {
    const parsed = new URL(safeHref);
    if (parsed.protocol === 'mailto:') {
      const address = parsed.pathname || safeHref;
      return {
        url: safeHref,
        canonicalUrl: safeHref,
        domain: 'Email address',
        siteName: 'Email',
        title: address,
        description: 'Open in your default email app.',
        image: null,
        imageKind: null,
        favicon: null,
        type: 'mailto',
        hasMetadata: false,
        fallback: true,
      };
    }
    if (parsed.protocol === 'tel:') {
      const phone = parsed.pathname || safeHref;
      return {
        url: safeHref,
        canonicalUrl: safeHref,
        domain: 'Phone number',
        siteName: 'Phone',
        title: phone,
        description: 'Call using your default phone app.',
        image: null,
        imageKind: null,
        favicon: null,
        type: 'tel',
        hasMetadata: false,
        fallback: true,
      };
    }

    const domain = parsed.hostname.replace(/^www\./i, '');
    return {
      url: safeHref,
      canonicalUrl: safeHref,
      domain,
      siteName: domain,
      title: domain,
      description: '',
      image: null,
      imageKind: null,
      favicon: null,
      type: 'web',
      hasMetadata: false,
      fallback: true,
    };
  } catch {
    return {
      url: safeHref,
      canonicalUrl: safeHref,
      domain: safeHref,
      siteName: safeHref,
      title: safeHref,
      description: '',
      image: null,
      imageKind: null,
      favicon: null,
      type: 'generic',
      hasMetadata: false,
      fallback: true,
    };
  }
}

function setMemoryEntry(cacheKey, entry) {
  if (memoryCache.has(cacheKey)) {
    memoryCache.delete(cacheKey);
  } else if (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) memoryCache.delete(oldestKey);
  }
  memoryCache.set(cacheKey, entry);
}

function hasPreviewChanged(prev, next) {
  if (!prev) return true;
  return (
    prev.url !== next.url ||
    prev.title !== next.title ||
    prev.description !== next.description ||
    prev.image !== next.image ||
    prev.imageKind !== next.imageKind ||
    prev.favicon !== next.favicon ||
    prev.canonicalUrl !== next.canonicalUrl ||
    prev.domain !== next.domain ||
    prev.siteName !== next.siteName ||
    prev.hasMetadata !== next.hasMetadata
  );
}

function sanitizeServerPayload(payload, normalizedUrl, fallback) {
  if (!payload || typeof payload !== 'object') return fallback;
  const canonicalUrl = sanitizeHttpUrl(payload.canonicalUrl) || normalizedUrl;
  const image = sanitizeHttpUrl(payload.image);
  const imageKind = payload.imageKind === 'icon' ? 'icon' : image ? 'photo' : null;
  const favicon = sanitizeHttpUrl(payload.favicon);
  const domain =
    typeof payload.domain === 'string' && payload.domain.trim()
      ? payload.domain.trim().slice(0, 120)
      : fallback.domain;
  const title =
    typeof payload.title === 'string' && payload.title.trim()
      ? payload.title.trim().slice(0, 140)
      : domain;
  const description =
    typeof payload.description === 'string'
      ? payload.description.trim().slice(0, 240)
      : '';
  const siteName =
    typeof payload.siteName === 'string' && payload.siteName.trim()
      ? payload.siteName.trim().slice(0, 80)
      : domain;
  const hasMetadata = Boolean(payload.hasMetadata);

  return {
    // Always bind metadata strictly to the requested normalized URL
    url: normalizedUrl,
    canonicalUrl,
    domain,
    siteName,
    title,
    description,
    image,
    imageKind,
    favicon,
    type: 'web',
    hasMetadata,
    fallback: Boolean(payload.fallback) || !hasMetadata,
    cacheVersion: CACHE_VERSION,
  };
}

function isMatchingEntry(entry, normalizedUrl, cacheKey) {
  return Boolean(
    entry &&
      entry.url === cacheKey &&
      entry.data &&
      entry.data.url === normalizedUrl &&
      entry.data.cacheVersion === CACHE_VERSION
  );
}

async function readFromDb(cacheKey) {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const record = await db.linkPreviews.get(cacheKey);
    return record || null;
  } catch {
    return null;
  }
}

async function pruneDbIfNeeded() {
  if (typeof indexedDB === 'undefined') return;
  try {
    const count = await db.linkPreviews.count();
    if (count <= MAX_DB_ENTRIES) return;
    const toRemove = count - MAX_DB_ENTRIES;
    const oldest = await db.linkPreviews.orderBy('fetchedAt').limit(toRemove).primaryKeys();
    if (oldest.length > 0) {
      await db.linkPreviews.bulkDelete(oldest);
    }
  } catch {
    // Ignore cache pruning failures
  }
}

async function writeToDb(entry) {
  if (typeof indexedDB === 'undefined') return;
  try {
    await db.linkPreviews.put(entry);
    pruneDbIfNeeded();
  } catch {
    // Ignore IndexedDB quota/privacy errors
  }
}

export function getCachedLinkPreviewSync(rawHref = '') {
  const normalizedUrl = normalizePreviewKey(rawHref);
  if (!normalizedUrl) return null;
  const cacheKey = `${CACHE_KEY_PREFIX}${normalizedUrl}`;
  const entry = memoryCache.get(cacheKey);
  if (!isMatchingEntry(entry, normalizedUrl, cacheKey)) return null;
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  if (!isOnline && entry.data.hasMetadata) {
    return { ...entry.data, stale: true };
  }
  return entry.data;
}

function createAbortError() {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('Request aborted', 'AbortError');
  }
  const err = new Error('Request aborted');
  err.name = 'AbortError';
  return err;
}

async function performRemoteFetch(normalizedUrl, fallback, signal) {
  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), FETCH_TIMEOUT_MS);
  const combinedController = new AbortController();

  const forwardAbort = () => combinedController.abort();
  if (signal?.aborted) {
    clearTimeout(timeoutId);
    return { ok: false, aborted: true, data: fallback };
  }
  signal?.addEventListener('abort', forwardAbort, { once: true });
  timeoutController.signal.addEventListener('abort', forwardAbort, { once: true });

  try {
    const response = await fetch(`${API_ENDPOINT}?url=${encodeURIComponent(normalizedUrl)}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: combinedController.signal,
    });

    if (signal?.aborted) {
      return { ok: false, aborted: true, data: fallback };
    }

    const contentType = response.headers.get('content-type') || '';
    if (!response.ok || !contentType.toLowerCase().includes('application/json')) {
      return { ok: false, aborted: false, data: fallback };
    }

    const json = await response.json();
    if (signal?.aborted) {
      return { ok: false, aborted: true, data: fallback };
    }

    const sanitized = sanitizeServerPayload(json, normalizedUrl, fallback);
    return { ok: true, aborted: false, data: sanitized };
  } catch (err) {
    if (signal?.aborted || err?.name === 'AbortError') {
      return { ok: false, aborted: Boolean(signal?.aborted), data: fallback };
    }
    return { ok: false, aborted: false, data: fallback };
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', forwardAbort);
    timeoutController.signal.removeEventListener('abort', forwardAbort);
  }
}

function subscribeToFetch(cacheKey, normalizedUrl, fallback, previousData, signal) {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }

  let record = inflightRequests.get(cacheKey);
  if (!record) {
    const controller = new AbortController();
    const subscribers = new Set();

    const promise = (async () => {
      try {
        const result = await performRemoteFetch(normalizedUrl, fallback, controller.signal);
        if (result.aborted) {
          return { aborted: true, data: fallback };
        }

        const finishedAt = Date.now();
        if (result.ok) {
          const entry = {
            url: cacheKey,
            data: result.data,
            fetchedAt: finishedAt,
            revalidateAfter: finishedAt + REVALIDATE_COOLDOWN_MS,
            expiresAt: finishedAt + OFFLINE_CACHE_TTL_MS,
          };
          setMemoryEntry(cacheKey, entry);
          await writeToDb(entry);
          return { aborted: false, data: result.data };
        }

        // Preserve previously cached metadata ONLY for the exact same URL on transient errors
        if (previousData && previousData.url === normalizedUrl && previousData.hasMetadata) {
          const staleData = { ...previousData, stale: true };
          setMemoryEntry(cacheKey, {
            url: cacheKey,
            data: staleData,
            fetchedAt: finishedAt,
            revalidateAfter: finishedAt + ERROR_RETRY_MS,
            expiresAt: finishedAt + OFFLINE_CACHE_TTL_MS,
          });
          return { aborted: false, data: staleData };
        }

        // Do not persist failed responses into IndexedDB; brief negative retry cooldown in memory only
        setMemoryEntry(cacheKey, {
          url: cacheKey,
          data: { ...fallback, url: normalizedUrl, cacheVersion: CACHE_VERSION },
          fetchedAt: finishedAt,
          revalidateAfter: finishedAt + ERROR_RETRY_MS,
          expiresAt: finishedAt + ERROR_RETRY_MS,
        });
        return { aborted: false, data: { ...fallback, url: normalizedUrl } };
      } finally {
        if (inflightRequests.get(cacheKey)?.controller === controller) {
          inflightRequests.delete(cacheKey);
        }
      }
    })();

    record = { promise, controller, subscribers };
    inflightRequests.set(cacheKey, record);
  }

  return new Promise((resolve, reject) => {
    const subscriberId = Symbol('preview-subscriber');
    record.subscribers.add(subscriberId);

    let settled = false;
    const cleanup = () => {
      record.subscribers.delete(subscriberId);
      signal?.removeEventListener('abort', onCallerAbort);
    };

    const onCallerAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      // Cancel the underlying network request only when no active caller still needs this URL
      if (record.subscribers.size === 0 && inflightRequests.get(cacheKey) === record) {
        inflightRequests.delete(cacheKey);
        record.controller.abort();
      }
      reject(createAbortError());
    };

    signal?.addEventListener('abort', onCallerAbort, { once: true });

    record.promise.then(
      (outcome) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (signal?.aborted || outcome.aborted) {
          reject(createAbortError());
          return;
        }
        if (!outcome.data || outcome.data.url !== normalizedUrl) {
          resolve({ ...fallback, url: normalizedUrl });
          return;
        }
        resolve(outcome.data);
      },
      (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      }
    );
  });
}

/**
 * URL-scoped stale-while-revalidate link preview loader with AbortController support:
 * - Cache key is strictly `link-preview:<normalizedUrl>`.
 * - Every returned/cached record verifies `data.url === normalizedUrl`.
 * - Outdated requests abort cleanly when the last subscriber cancels.
 */
export async function fetchLinkPreviewMetadata(rawHref = '', { signal, onUpdate } = {}) {
  const fallback = buildFallbackPreview(rawHref);
  const normalizedUrl = normalizePreviewKey(rawHref);
  if (!normalizedUrl) {
    return fallback;
  }

  const cacheKey = `${CACHE_KEY_PREFIX}${normalizedUrl}`;
  const now = Date.now();
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;

  if (signal?.aborted) {
    throw createAbortError();
  }

  // 1. Read best matching cache entry for this exact URL key (memory first, then IndexedDB)
  let cachedEntry = memoryCache.get(cacheKey) || null;
  if (cachedEntry && !isMatchingEntry(cachedEntry, normalizedUrl, cacheKey)) {
    memoryCache.delete(cacheKey);
    cachedEntry = null;
  }

  if (!cachedEntry) {
    const dbEntry = await readFromDb(cacheKey);
    if (signal?.aborted) {
      throw createAbortError();
    }
    if (dbEntry && dbEntry.url === cacheKey && dbEntry.data && dbEntry.data.url === normalizedUrl) {
      const hydrated = sanitizeServerPayload(dbEntry.data, normalizedUrl, fallback);
      cachedEntry = {
        url: cacheKey,
        data: hydrated,
        fetchedAt: dbEntry.fetchedAt || now,
        revalidateAfter:
          dbEntry.data.cacheVersion === CACHE_VERSION
            ? (dbEntry.fetchedAt || 0) + REVALIDATE_COOLDOWN_MS
            : 0,
        expiresAt: dbEntry.expiresAt || now + OFFLINE_CACHE_TTL_MS,
      };
      if (dbEntry.data.cacheVersion === CACHE_VERSION) {
        setMemoryEntry(cacheKey, cachedEntry);
      }
    }
  }

  const hasCurrentVersion = cachedEntry?.data?.cacheVersion === CACHE_VERSION && cachedEntry.revalidateAfter > 0;
  const cachedData =
    cachedEntry && cachedEntry.data?.url === normalizedUrl && hasCurrentVersion
      ? cachedEntry.data
      : null;

  // 2. Offline: serve this URL's cached metadata (if any) or clean fallback without hitting network
  if (!isOnline) {
    return cachedEntry?.data?.url === normalizedUrl
      ? { ...cachedEntry.data, stale: true }
      : { ...fallback, url: normalizedUrl };
  }

  // 3. Recently verified online for this exact URL -> return immediately
  if (cachedData && cachedEntry.revalidateAfter && now < cachedEntry.revalidateAfter) {
    return cachedData;
  }

  // 4. Cached entry exists for this exact URL -> return immediately & revalidate in background
  if (cachedData) {
    subscribeToFetch(cacheKey, normalizedUrl, fallback, cachedData, signal)
      .then((fresh) => {
        if (signal?.aborted) return;
        if (onUpdate && fresh && fresh.url === normalizedUrl && hasPreviewChanged(cachedData, fresh)) {
          onUpdate(fresh);
        }
      })
      .catch(() => {
        // Ignore aborts / background revalidation failures; cached entry remains valid
      });
    return cachedData;
  }

  // 5. No cache entry for this URL -> fetch fresh metadata with cancellation support
  return subscribeToFetch(cacheKey, normalizedUrl, fallback, null, signal);
}
