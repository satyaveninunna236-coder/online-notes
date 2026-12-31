import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import zlib from 'node:zlib';

const MAX_URL_LENGTH = 2048;
const MAX_REDIRECTS = 5;
const TOTAL_TIMEOUT_MS = 6000;
const REQUEST_TIMEOUT_MS = 4500;
const DNS_TIMEOUT_MS = 2000;
const MAX_HTML_BYTES = 256 * 1024;
const ALLOWED_PORTS = new Set(['', '80', '443']);

const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_REQUESTS = 30;
const MAX_RATE_ENTRIES = 1000;

const CACHE_SUCCESS_TTL_MS = 30 * 1000;
const CACHE_ERROR_TTL_MS = 15 * 1000;
const MAX_CACHE_ENTRIES = 250;

const USER_AGENT =
  'Mozilla/5.0 (compatible; ScribyxLinkPreview/1.0; +https://scribyx-notes.vercel.app)';

const rateLimitStore = new Map();
const previewCache = new Map();

function stripBrackets(hostname = '') {
  return hostname.startsWith('[') && hostname.endsWith(']')
    ? hostname.slice(1, -1)
    : hostname;
}

function isBlockedHostname(hostname = '') {
  const lower = stripBrackets(hostname).toLowerCase().replace(/\.+$/, '');
  if (!lower) return true;

  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.endsWith('.home.arpa') ||
    lower === 'metadata' ||
    lower === 'metadata.google.internal' ||
    lower === 'instance-data'
  ) {
    return true;
  }

  // Reject single-label hostnames unless they are valid IP literals handled elsewhere
  if (!net.isIP(lower) && !lower.includes('.')) {
    return true;
  }

  return false;
}

function parseIpv4(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  const nums = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    nums.push(n);
  }
  return nums;
}

function isBlockedIpv4(ip) {
  const octets = parseIpv4(ip);
  if (!octets) return true;
  const [a, b, c] = octets;

  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // 192.0.0.0/24 & TEST-NET-1
  if (a === 192 && b === 88 && c === 99) return true; // 192.88.99.0/24 (6to4 relay)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmark)
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return true; // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved
  return false;
}

function expandIpv6(rawIp) {
  const ip = rawIp.split('%')[0].toLowerCase();
  const hasIpv4Tail = ip.includes('.');
  let head = ip;
  let ipv4Groups = null;

  if (hasIpv4Tail) {
    const lastColon = ip.lastIndexOf(':');
    if (lastColon === -1) return null;
    const v4 = parseIpv4(ip.slice(lastColon + 1));
    if (!v4) return null;
    ipv4Groups = [(v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]];
    head = ip.slice(0, lastColon);
    if (head.endsWith(':')) {
      head += ':';
    }
  }

  const targetLen = ipv4Groups ? 6 : 8;
  const halves = head.split('::');
  if (halves.length > 2) return null;

  const parseGroups = (segment) => {
    if (!segment) return [];
    const tokens = segment.split(':');
    const out = [];
    for (const token of tokens) {
      if (!/^[0-9a-f]{1,4}$/.test(token)) return null;
      out.push(parseInt(token, 16));
    }
    return out;
  };

  let groups;
  if (halves.length === 2) {
    const left = parseGroups(halves[0]);
    const right = parseGroups(halves[1]);
    if (!left || !right) return null;
    const missing = targetLen - (left.length + right.length);
    if (missing < 1) return null;
    groups = [...left, ...new Array(missing).fill(0), ...right];
  } else {
    groups = parseGroups(head);
    if (!groups || groups.length !== targetLen) return null;
  }

  return ipv4Groups ? [...groups, ...ipv4Groups] : groups;
}

function isBlockedIpv6(rawIp) {
  if (rawIp.includes('%')) return true; // Reject scoped zone identifiers
  const groups = expandIpv6(rawIp);
  if (!groups) return true;

  const [g0, g1, g2, g3, g4, g5, g6, g7] = groups;

  // :: (unspecified) and ::1 (loopback)
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0 && g6 === 0 && (g7 === 0 || g7 === 1)) {
    return true;
  }

  // ::/96 deprecated IPv4-compatible
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
    return true;
  }

  // ::ffff:0:0/96 IPv4-mapped -> check embedded IPv4
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) {
    const v4 = `${g6 >> 8}.${g6 & 0xff}.${g7 >> 8}.${g7 & 0xff}`;
    return isBlockedIpv4(v4);
  }

  // 64:ff9b::/96 (RFC 6052 well-known NAT64/DNS64 prefix used by IPv6-only mobile/ISP networks)
  // Allow ONLY when the embedded IPv4 address is a public routable address.
  if (g0 === 0x0064 && g1 === 0xff9b && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
    const v4 = `${g6 >> 8}.${g6 & 0xff}.${g7 >> 8}.${g7 & 0xff}`;
    return isBlockedIpv4(v4);
  }

  // 64:ff9b:1::/48 (local-use NAT64) remains blocked
  if (g0 === 0x0064 && g1 === 0xff9b && g2 === 0x0001) {
    return true;
  }

  // 100::/64 (discard)
  if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) return true;

  // 2001:db8::/32 (documentation)
  if (g0 === 0x2001 && g1 === 0x0db8) return true;

  // 2002::/16 (6to4 relay — may embed private IPv4)
  if (g0 === 0x2002) return true;

  // fc00::/7 (unique local)
  if ((g0 & 0xfe00) === 0xfc00) return true;

  // fe80::/10 (link-local) & fec0::/10 (site-local)
  if ((g0 & 0xffc0) === 0xfe80 || (g0 & 0xffc0) === 0xfec0) return true;

  // ff00::/8 (multicast)
  if ((g0 & 0xff00) === 0xff00) return true;

  return false;
}

export function isBlockedIp(ip = '') {
  const clean = stripBrackets(ip.trim());
  const family = net.isIP(clean);
  if (family === 4) return isBlockedIpv4(clean);
  if (family === 6) return isBlockedIpv6(clean);
  return true;
}

export function validatePreviewUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;
  // Reject ASCII control characters & whitespace inside URL
  if (/[\p{Cc}\s]/u.test(trimmed)) return null;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  if (!ALLOWED_PORTS.has(parsed.port)) return null;

  const hostname = stripBrackets(parsed.hostname);
  const ipFamily = net.isIP(hostname);
  if (ipFamily) {
    if (isBlockedIp(hostname)) return null;
  } else if (isBlockedHostname(hostname)) {
    return null;
  }

  // Strip fragment before fetching
  parsed.hash = '';
  return parsed;
}

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        const err = new Error(label);
        err.code = 'ETIMEDOUT';
        reject(err);
      }, ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

async function resolveAndPinHost(hostname) {
  const clean = stripBrackets(hostname);
  const ipFamily = net.isIP(clean);
  if (ipFamily) {
    if (isBlockedIp(clean)) {
      const err = new Error('Target address is not allowed');
      err.code = 'ERR_SSRF_BLOCKED';
      throw err;
    }
    return { address: clean, family: ipFamily };
  }

  if (isBlockedHostname(clean)) {
    const err = new Error('Target host is not allowed');
    err.code = 'ERR_SSRF_BLOCKED';
    throw err;
  }

  const records = await withTimeout(
    dns.lookup(clean, { all: true, verbatim: true }),
    DNS_TIMEOUT_MS,
    'DNS lookup timed out'
  );

  if (!Array.isArray(records) || records.length === 0) {
    const err = new Error('Host could not be resolved');
    err.code = 'ERR_DNS_EMPTY';
    throw err;
  }

  // Reject if ANY resolved address is private/reserved to prevent round-robin SSRF
  for (const record of records) {
    if (!record?.address || isBlockedIp(record.address)) {
      const err = new Error('Resolved address is not allowed');
      err.code = 'ERR_SSRF_BLOCKED';
      throw err;
    }
  }

  return { address: records[0].address, family: records[0].family };
}

function createPinnedLookup(pinned) {
  return (_hostname, opts, cb) => {
    const callback = typeof opts === 'function' ? opts : cb;
    const options = typeof opts === 'object' && opts !== null ? opts : {};
    if (options.all) {
      callback(null, [{ address: pinned.address, family: pinned.family }]);
      return;
    }
    callback(null, pinned.address, pinned.family);
  };
}

function createDecompressor(encoding = '') {
  const normalized = encoding.trim().toLowerCase();
  const maxOutputLength = MAX_HTML_BYTES + 1024;
  if (!normalized || normalized === 'identity') return null;
  if (normalized === 'gzip' || normalized === 'x-gzip') {
    return zlib.createGunzip({ chunkSize: 16 * 1024, maxOutputLength });
  }
  if (normalized === 'deflate') {
    return zlib.createInflate({ chunkSize: 16 * 1024, maxOutputLength });
  }
  if (normalized === 'br') {
    return zlib.createBrotliDecompress({ chunkSize: 16 * 1024, maxOutputLength });
  }
  return 'UNSUPPORTED';
}

function requestWithPinnedIp(targetUrl, pinned, timeoutMs) {
  return new Promise((resolve, reject) => {
    const isHttps = targetUrl.protocol === 'https:';
    const transport = isHttps ? https : http;
    const cleanHost = stripBrackets(targetUrl.hostname);

    let settled = false;
    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      if (err) reject(err);
      else resolve(value);
    };

    const req = transport.request(
      {
        protocol: targetUrl.protocol,
        hostname: cleanHost,
        port: targetUrl.port || (isHttps ? 443 : 80),
        path: `${targetUrl.pathname || '/'}${targetUrl.search || ''}`,
        method: 'GET',
        agent: false,
        lookup: createPinnedLookup(pinned),
        servername: isHttps && !net.isIP(cleanHost) ? cleanHost : undefined,
        headers: {
          Host: targetUrl.host,
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
          Connection: 'close',
        },
        timeout: timeoutMs,
      },
      (res) => {
        const status = res.statusCode || 0;
        const headers = res.headers || {};

        if (status >= 300 && status < 400 && headers.location) {
          res.resume();
          finish(null, {
            redirect: String(headers.location),
            status,
            headers,
            html: '',
            contentType: '',
          });
          return;
        }

        const contentType = String(headers['content-type'] || '').toLowerCase();
        const isHtml =
          contentType.includes('text/html') || contentType.includes('application/xhtml+xml');

        if (status < 200 || status >= 300 || !isHtml) {
          res.destroy();
          finish(null, {
            redirect: null,
            status,
            headers,
            html: '',
            contentType,
          });
          return;
        }

        const decompressor = createDecompressor(String(headers['content-encoding'] || ''));
        if (decompressor === 'UNSUPPORTED') {
          res.destroy();
          finish(null, {
            redirect: null,
            status,
            headers,
            html: '',
            contentType,
          });
          return;
        }

        const source = decompressor ? res.pipe(decompressor) : res;
        const chunks = [];
        let totalBytes = 0;
        let doneReading = false;

        const finalizeHtml = () => {
          if (doneReading) return;
          doneReading = true;
          const html = Buffer.concat(chunks).toString('utf8');
          try {
            source.destroy();
            res.destroy();
            req.destroy();
          } catch {
            // Ignore cleanup errors
          }
          finish(null, {
            redirect: null,
            status,
            headers,
            html,
            contentType,
          });
        };

        source.on('data', (chunk) => {
          if (doneReading) return;
          const remaining = MAX_HTML_BYTES - totalBytes;
          if (remaining <= 0) {
            finalizeHtml();
            return;
          }
          const slice = chunk.length > remaining ? chunk.subarray(0, remaining) : chunk;
          chunks.push(slice);
          totalBytes += slice.length;

          // Stop early once </head> closes if OG/Twitter image is already present,
          // otherwise read up to 128KB to catch streaming SSR <meta> tags in <body>.
          const textSoFar = Buffer.concat(chunks).toString('utf8');
          const headClosed = /<\/head\s*>/i.test(textSoFar);
          const hasPreviewImageTag = /(?:og:image|twitter:image|image_src)/i.test(textSoFar);
          if (
            (headClosed && (hasPreviewImageTag || totalBytes >= 128 * 1024)) ||
            totalBytes >= MAX_HTML_BYTES
          ) {
            finalizeHtml();
          }
        });

        source.on('end', finalizeHtml);
        source.on('error', () => finalizeHtml());
        res.on('error', () => finalizeHtml());
      }
    );

    req.on('timeout', () => {
      const err = new Error('Upstream request timed out');
      err.code = 'ETIMEDOUT';
      req.destroy(err);
    });

    req.on('error', (err) => {
      finish(err);
    });

    req.end();
  });
}

async function fetchSafeHtml(initialUrl) {
  let currentUrl = initialUrl;
  const deadline = Date.now() + TOTAL_TIMEOUT_MS;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 100) {
      const err = new Error('Request deadline exceeded');
      err.code = 'ETIMEDOUT';
      throw err;
    }

    const pinned = await resolveAndPinHost(currentUrl.hostname);
    const result = await requestWithPinnedIp(
      currentUrl,
      pinned,
      Math.min(REQUEST_TIMEOUT_MS, remaining)
    );

    if (result.redirect) {
      if (hop === MAX_REDIRECTS) {
        const err = new Error('Too many redirects');
        err.code = 'ERR_TOO_MANY_REDIRECTS';
        throw err;
      }
      let nextCandidate;
      try {
        nextCandidate = new URL(result.redirect, currentUrl).toString();
      } catch {
        const err = new Error('Invalid redirect target');
        err.code = 'ERR_SSRF_BLOCKED';
        throw err;
      }
      const validatedNext = validatePreviewUrl(nextCandidate);
      if (!validatedNext) {
        const err = new Error('Redirect target is not allowed');
        err.code = 'ERR_SSRF_BLOCKED';
        throw err;
      }
      currentUrl = validatedNext;
      continue;
    }

    return { finalUrl: currentUrl, ...result };
  }

  const err = new Error('Too many redirects');
  err.code = 'ERR_TOO_MANY_REDIRECTS';
  throw err;
}

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  copy: '©',
  reg: '®',
  trade: '™',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  middot: '·',
};

function decodeHtmlEntities(input = '') {
  return String(input).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith('#x')) {
      const code = parseInt(lower.slice(2), 16);
      if (Number.isFinite(code) && code >= 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return match;
        }
      }
      return match;
    }
    if (lower.startsWith('#')) {
      const code = parseInt(lower.slice(1), 10);
      if (Number.isFinite(code) && code >= 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return match;
        }
      }
      return match;
    }
    return NAMED_ENTITIES[lower] ?? match;
  });
}

function cleanText(raw = '', maxLen = 240) {
  if (!raw) return '';
  const decoded = decodeHtmlEntities(raw);
  // Strip tags and control characters, collapse whitespace
  const stripped = decoded
    .replace(/<[^>]*>/g, ' ')
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (stripped.length <= maxLen) return stripped;
  return `${stripped.slice(0, maxLen - 1).trimEnd()}…`;
}

function parseAttributes(tagText) {
  const attrs = {};
  const attrRegex = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;
  while ((match = attrRegex.exec(tagText)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    if (!(key in attrs)) {
      attrs[key] = decodeHtmlEntities(val);
    }
  }
  return attrs;
}

function resolveSafeAssetUrl(rawCandidate, baseUrl) {
  if (!rawCandidate || typeof rawCandidate !== 'string') return null;
  const trimmed = rawCandidate.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;
  try {
    const resolved = new URL(trimmed, baseUrl).toString();
    const validated = validatePreviewUrl(resolved);
    return validated ? validated.toString() : null;
  } catch {
    return null;
  }
}

function extractJsonLdImage(html, baseUrl) {
  const scriptRegex = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const queue = Array.isArray(parsed) ? [...parsed] : [parsed];
      let steps = 0;
      while (queue.length > 0 && steps < 40) {
        steps += 1;
        const node = queue.shift();
        if (!node || typeof node !== 'object') continue;
        const rawImage = node.image || node.thumbnailUrl || node.logo;
        if (typeof rawImage === 'string') {
          const safe = resolveSafeAssetUrl(rawImage, baseUrl);
          if (safe) return safe;
        } else if (Array.isArray(rawImage)) {
          for (const item of rawImage) {
            const candidate = typeof item === 'string' ? item : item?.url;
            const safe = resolveSafeAssetUrl(candidate, baseUrl);
            if (safe) return safe;
          }
        } else if (rawImage && typeof rawImage === 'object' && typeof rawImage.url === 'string') {
          const safe = resolveSafeAssetUrl(rawImage.url, baseUrl);
          if (safe) return safe;
        }
        if (Array.isArray(node['@graph'])) {
          queue.push(...node['@graph']);
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return null;
}

function extractGoogleImgResUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl);
    if (!/(^|\.)google\.[a-z.]+$/i.test(parsed.hostname)) return null;
    if (parsed.pathname !== '/imgres') return null;
    const imgUrl = parsed.searchParams.get('imgurl');
    if (!imgUrl) return null;
    const validated = validatePreviewUrl(imgUrl);
    return validated ? validated.toString() : null;
  } catch {
    return null;
  }
}

export function extractMetadataFromHtml(html, finalUrl) {
  const withoutComments = html.replace(/<!--[\s\S]*?-->/g, '');
  const headMatch = withoutComments.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i);
  const bodyIdx = withoutComments.search(/<body\b/i);
  const headHtml = headMatch
    ? headMatch[1]
    : bodyIdx > -1
      ? withoutComments.slice(0, bodyIdx)
      : withoutComments;
  // Also inspect a bounded slice after </head> for frameworks that stream <meta>/<link> into <body>
  const scanHtml = headMatch
    ? `${headMatch[1]}\n${withoutComments.slice(headMatch.index + headMatch[0].length, headMatch.index + headMatch[0].length + 64 * 1024)}`
    : headHtml;

  const metaValuesByKey = new Map();
  const metaRegex = /<meta\b([^>]*?)>/gi;
  let match;
  while ((match = metaRegex.exec(scanHtml)) !== null) {
    const attrs = parseAttributes(match[1]);
    const key = (attrs.property || attrs.name || attrs.itemprop || attrs['http-equiv'] || '').toLowerCase().trim();
    const content = attrs.content?.trim();
    if (!key || !content) continue;
    const existing = metaValuesByKey.get(key);
    if (existing) existing.push(content);
    else metaValuesByKey.set(key, [content]);
  }

  const getFirstMeta = (key) => metaValuesByKey.get(key)?.[0] || '';
  const getAllMeta = (keys) => {
    const values = [];
    for (const key of keys) {
      const list = metaValuesByKey.get(key);
      if (list) values.push(...list);
    }
    return values;
  };

  const titleMatch = scanHtml.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  const htmlTitle = titleMatch ? titleMatch[1] : '';

  let canonicalRaw = '';
  const imageSrcCandidates = [];
  const iconCandidates = [];
  const linkRegex = /<link\b([^>]*?)>/gi;
  while ((match = linkRegex.exec(scanHtml)) !== null) {
    const attrs = parseAttributes(match[1]);
    const rel = (attrs.rel || '').toLowerCase().trim();
    const href = (attrs.href || '').trim();
    if (!rel || !href) continue;

    const relTokens = rel.split(/\s+/);
    if (!canonicalRaw && relTokens.includes('canonical')) {
      canonicalRaw = href;
    }
    if (relTokens.includes('image_src')) {
      imageSrcCandidates.push(href);
    }
    if (
      relTokens.includes('icon') ||
      relTokens.includes('apple-touch-icon') ||
      rel === 'shortcut icon'
    ) {
      const sizesStr = attrs.sizes || '';
      const sizeMatch = sizesStr.match(/(\d+)x(\d+)/i);
      const sizeScore = sizeMatch ? Number(sizeMatch[1]) : relTokens.includes('apple-touch-icon') ? 180 : 32;
      iconCandidates.push({ href, sizeScore, isAppleTouch: relTokens.includes('apple-touch-icon') });
    }
  }

  const faviconCandidates = [...iconCandidates].sort(
    (a, b) => Math.abs(a.sizeScore - 64) - Math.abs(b.sizeScore - 64)
  );
  const largeIconCandidates = [...iconCandidates]
    .filter((c) => c.isAppleTouch || c.sizeScore >= 128)
    .sort((a, b) => b.sizeScore - a.sizeScore);

  const canonicalUrl = resolveSafeAssetUrl(canonicalRaw, finalUrl) || finalUrl.toString();
  const baseForAssets = canonicalUrl || finalUrl.toString();

  const domain = finalUrl.hostname.replace(/^www\./i, '');
  const title =
    cleanText(getFirstMeta('og:title'), 140) ||
    cleanText(getFirstMeta('twitter:title'), 140) ||
    cleanText(htmlTitle, 140) ||
    domain;

  const description =
    cleanText(getFirstMeta('og:description'), 240) ||
    cleanText(getFirstMeta('twitter:description'), 240) ||
    cleanText(getFirstMeta('description'), 240) ||
    '';

  const siteName = cleanText(getFirstMeta('og:site_name'), 80) || domain;

  const imageCandidates = [
    ...getAllMeta([
      'og:image:secure_url',
      'og:image:url',
      'og:image',
      'twitter:image:src',
      'twitter:image',
      'image',
    ]),
    ...imageSrcCandidates,
  ];

  let image = null;
  for (const candidate of imageCandidates) {
    const resolved =
      resolveSafeAssetUrl(candidate, finalUrl) || resolveSafeAssetUrl(candidate, baseForAssets);
    if (resolved) {
      image = resolved;
      break;
    }
  }

  let imageKind = image ? 'photo' : null;

  // Handle Google Image share results (e.g. share.google -> google.*/imgres?imgurl=...)
  if (!image) {
    const googleImgUrl =
      extractGoogleImgResUrl(canonicalUrl) || extractGoogleImgResUrl(finalUrl.toString());
    if (googleImgUrl) {
      image = googleImgUrl;
      imageKind = 'photo';
    }
  }

  // Try structured JSON-LD artwork if OG/Twitter image tags are absent
  if (!image) {
    const ldImage = extractJsonLdImage(scanHtml, finalUrl);
    if (ldImage) {
      image = ldImage;
      imageKind = 'photo';
    }
  }

  // Last resort: high-res apple-touch-icon / large site icon
  if (!image) {
    for (const candidate of largeIconCandidates) {
      const resolved =
        resolveSafeAssetUrl(candidate.href, finalUrl) ||
        resolveSafeAssetUrl(candidate.href, baseForAssets);
      if (resolved) {
        image = resolved;
        imageKind = 'icon';
        break;
      }
    }
  }

  let favicon = null;
  for (const candidate of faviconCandidates) {
    const resolved =
      resolveSafeAssetUrl(candidate.href, finalUrl) ||
      resolveSafeAssetUrl(candidate.href, baseForAssets);
    if (resolved) {
      favicon = resolved;
      break;
    }
  }
  if (!favicon) {
    favicon = resolveSafeAssetUrl('/favicon.ico', finalUrl.origin);
  }

  return {
    url: finalUrl.toString(),
    canonicalUrl,
    domain,
    siteName,
    title,
    description,
    image,
    imageKind,
    favicon,
    hasMetadata: Boolean(
      getFirstMeta('og:title') ||
        getFirstMeta('og:description') ||
        getFirstMeta('og:image') ||
        getFirstMeta('twitter:image') ||
        image ||
        htmlTitle ||
        getFirstMeta('description')
    ),
  };
}

function getClientIp(req) {
  const realIp = req.headers?.['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) return realIp.trim();
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(clientIp) {
  const now = Date.now();
  if (rateLimitStore.size > MAX_RATE_ENTRIES) {
    for (const [key, entry] of rateLimitStore.entries()) {
      if (now > entry.resetAt) rateLimitStore.delete(key);
    }
    if (rateLimitStore.size > MAX_RATE_ENTRIES) {
      rateLimitStore.clear();
    }
  }

  const current = rateLimitStore.get(clientIp);
  if (!current || now > current.resetAt) {
    rateLimitStore.set(clientIp, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return { allowed: true, retryAfter: 0 };
  }

  if (current.count >= RATE_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return { allowed: true, retryAfter: 0 };
}

function getCachedPreview(key) {
  const entry = previewCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    previewCache.delete(key);
    return null;
  }
  return entry;
}

function setCachedPreview(key, data, ttlMs) {
  if (previewCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = previewCache.keys().next().value;
    if (oldestKey !== undefined) previewCache.delete(oldestKey);
  }
  previewCache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(payload));
}

function getQueryUrl(req) {
  if (typeof req.query?.url === 'string') return req.query.url;
  try {
    const parsed = new URL(req.url || '/', 'http://localhost');
    return parsed.searchParams.get('url') || '';
  } catch {
    return '';
  }
}

export default async function handler(req, res) {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET') {
    sendJson(
      res,
      405,
      { error: 'Method not allowed' },
      { Allow: 'GET', 'Cache-Control': 'no-store' }
    );
    return;
  }

  const clientIp = getClientIp(req);
  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    sendJson(
      res,
      429,
      { error: 'Too many preview requests. Please try again shortly.' },
      { 'Retry-After': String(rate.retryAfter), 'Cache-Control': 'no-store' }
    );
    return;
  }

  const rawUrl = getQueryUrl(req);
  const validated = validatePreviewUrl(rawUrl);
  if (!validated) {
    sendJson(
      res,
      400,
      { error: 'A valid public HTTP or HTTPS URL is required.' },
      { 'Cache-Control': 'private, max-age=300' }
    );
    return;
  }

  const cacheKey = validated.toString();
  const cached = getCachedPreview(cacheKey);
  if (cached) {
    sendJson(res, 200, cached.data, {
      'Cache-Control': 'no-cache, must-revalidate',
    });
    return;
  }

  try {
    const fetched = await fetchSafeHtml(validated);
    const domain = fetched.finalUrl.hostname.replace(/^www\./i, '');

    let payload;
    if (fetched.html) {
      const meta = extractMetadataFromHtml(fetched.html, fetched.finalUrl);
      payload = {
        ...meta,
        url: validated.toString(),
        fallback: !meta.hasMetadata,
      };
    } else {
      payload = {
        url: validated.toString(),
        canonicalUrl: fetched.finalUrl.toString(),
        domain,
        siteName: domain,
        title: domain,
        description: '',
        image: null,
        favicon: resolveSafeAssetUrl('/favicon.ico', fetched.finalUrl.origin),
        hasMetadata: false,
        fallback: true,
      };
    }

    setCachedPreview(
      cacheKey,
      payload,
      payload.fallback ? CACHE_ERROR_TTL_MS : CACHE_SUCCESS_TTL_MS
    );

    sendJson(res, 200, payload, {
      'Cache-Control': 'no-cache, must-revalidate',
    });
  } catch (err) {
    if (err?.code === 'ERR_SSRF_BLOCKED') {
      sendJson(
        res,
        400,
        { error: 'URL target is not allowed.' },
        { 'Cache-Control': 'no-store' }
      );
      return;
    }

    const domain = validated.hostname.replace(/^www\./i, '');
    const fallbackPayload = {
      url: cacheKey,
      canonicalUrl: cacheKey,
      domain,
      siteName: domain,
      title: domain,
      description: '',
      image: null,
      favicon: null,
      hasMetadata: false,
      fallback: true,
    };

    setCachedPreview(cacheKey, fallbackPayload, CACHE_ERROR_TTL_MS);
    sendJson(res, 200, fallbackPayload, { 'Cache-Control': 'no-store' });
  }
}
