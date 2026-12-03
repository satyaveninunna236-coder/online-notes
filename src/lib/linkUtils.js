import { escapeHtml, normalizeUrl } from './noteContent.js';

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

export function getSafeHref(rawHref = '') {
  if (typeof rawHref !== 'string') return null;
  const trimmed = rawHref.trim();
  if (!trimmed) return null;

  let candidate = trimmed;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) {
    candidate = trimmed;
  } else if (/^localhost(?::\d+)?([/?#].*)?$/i.test(trimmed)) {
    candidate = `http://${trimmed}`;
  } else if (/^[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?([/?#].*)?$/i.test(trimmed)) {
    candidate = `https://${trimmed}`;
  } else {
    const normalized = normalizeUrl(trimmed);
    if (!normalized) return null;
    candidate = normalized;
  }

  try {
    const parsed = new URL(candidate);
    if (!SAFE_PROTOCOLS.has(parsed.protocol)) {
      return null;
    }
    return candidate;
  } catch {
    return null;
  }
}

export function getFaviconMeta(rawHref = '') {
  const safeHref = getSafeHref(rawHref);
  if (!safeHref) {
    return { type: 'generic', hostname: '', faviconUrl: null };
  }

  try {
    const parsed = new URL(safeHref);
    if (parsed.protocol === 'mailto:') {
      return { type: 'mailto', hostname: parsed.pathname || '', faviconUrl: null };
    }
    if (parsed.protocol === 'tel:') {
      return { type: 'tel', hostname: parsed.pathname || '', faviconUrl: null };
    }
    const hostname = parsed.hostname;
    const isLocal =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.endsWith('.local');
    return {
      type: 'web',
      hostname,
      faviconUrl: isLocal
        ? null
        : `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=64`,
    };
  } catch {
    return { type: 'generic', hostname: '', faviconUrl: null };
  }
}

export async function copyTextToClipboard(text) {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return Boolean(ok);
  } catch {
    return false;
  }
}

export async function shareLinkUrl({ url, title = '' }) {
  const safeUrl = getSafeHref(url);
  if (!safeUrl) return { status: 'invalid' };

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: title || safeUrl,
        url: safeUrl,
      });
      return { status: 'shared' };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { status: 'cancelled' };
      }
      // Fall through to clipboard copy if share fails cleanly
    }
  }

  const copied = await copyTextToClipboard(safeUrl);
  return { status: copied ? 'copied' : 'failed' };
}

export function buildLinkHtml(href, label) {
  const safeHref = getSafeHref(href);
  if (!safeHref) return '';
  const cleanLabel = (label || '').trim() || href.replace(/^https?:\/\//i, '').trim() || safeHref;
  const escapedHref = escapeHtml(safeHref);
  const escapedLabel = escapeHtml(cleanLabel);
  return `<a href="${escapedHref}" class="rte-link" target="_blank" rel="noopener noreferrer nofollow">${escapedLabel}</a>`;
}
