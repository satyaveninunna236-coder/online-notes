const STORAGE_PREFIX = 'scx:v1:';
const STORAGE_MARKER = '::SCX::';
const STORAGE_CIPHER_KEY = 'scrybyx::storage::cipher::v1::local';

export const NOTES_STORAGE_KEY = 'notes';
export const STORAGE_ENCODING_VERSION = 1;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();
const keyBytes = textEncoder.encode(STORAGE_CIPHER_KEY);

function bytesToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function transformBytes(input) {
  const output = new Uint8Array(input.length);
  for (let i = 0; i < input.length; i += 1) {
    const mask = (keyBytes[i % keyBytes.length] ^ ((i * 31) & 0xff)) & 0xff;
    output[i] = input[i] ^ mask;
  }
  return output;
}

function tryDecodePayload(value) {
  if (typeof value !== 'string' || !value.startsWith(STORAGE_PREFIX)) {
    return null;
  }
  try {
    const rawPayload = value.slice(STORAGE_PREFIX.length);
    const decoded = textDecoder.decode(transformBytes(base64ToBytes(rawPayload)));
    if (!decoded.startsWith(STORAGE_MARKER)) {
      return null;
    }
    return decoded.slice(STORAGE_MARKER.length);
  } catch {
    return null;
  }
}

export function isEncodedStorageString(value) {
  return tryDecodePayload(value) !== null;
}

export function encodeStorageString(value) {
  if (typeof value !== 'string') return value;
  if (isEncodedStorageString(value)) return value;
  const plainBytes = textEncoder.encode(STORAGE_MARKER + value);
  return STORAGE_PREFIX + bytesToBase64(transformBytes(plainBytes));
}

export function decodeStorageString(value) {
  if (typeof value !== 'string') return value;
  const decoded = tryDecodePayload(value);
  return decoded !== null ? decoded : value;
}

export function encodeStorageJson(data) {
  return encodeStorageString(JSON.stringify(data));
}

export function decodeStorageJson(raw, fallback = null) {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const text = decodeStorageString(raw);
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

export function encodeNoteChanges(changes) {
  if (!changes || typeof changes !== 'object') return changes;
  const next = { ...changes };
  if (Object.prototype.hasOwnProperty.call(next, 'title') && typeof next.title === 'string') {
    next.title = encodeStorageString(next.title);
  }
  if (Object.prototype.hasOwnProperty.call(next, 'content') && typeof next.content === 'string') {
    next.content = encodeStorageString(next.content);
  }
  if (Object.prototype.hasOwnProperty.call(next, 'images') && Array.isArray(next.images)) {
    next.images = next.images.map((img) =>
      typeof img === 'string' ? encodeStorageString(img) : img
    );
  }
  return next;
}

export function encodeNoteForStorage(note) {
  return encodeNoteChanges(note);
}

export function decodeNoteFromStorage(note) {
  if (!note || typeof note !== 'object') return note;
  const next = { ...note };
  if (Object.prototype.hasOwnProperty.call(next, 'title') && typeof next.title === 'string') {
    next.title = decodeStorageString(next.title);
  }
  if (Object.prototype.hasOwnProperty.call(next, 'content') && typeof next.content === 'string') {
    next.content = decodeStorageString(next.content);
  }
  if (Object.prototype.hasOwnProperty.call(next, 'images') && Array.isArray(next.images)) {
    next.images = next.images.map((img) =>
      typeof img === 'string' ? decodeStorageString(img) : img
    );
  }
  return next;
}

export function needsNoteStorageEncoding(note) {
  if (!note || typeof note !== 'object') return false;
  if (typeof note.title === 'string' && !isEncodedStorageString(note.title)) {
    return true;
  }
  if (typeof note.content === 'string' && !isEncodedStorageString(note.content)) {
    return true;
  }
  if (
    Array.isArray(note.images) &&
    note.images.some((img) => typeof img === 'string' && !isEncodedStorageString(img))
  ) {
    return true;
  }
  return false;
}

export function readNotesBackup() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = decodeStorageJson(raw, []);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === 'object')
      .map(decodeNoteFromStorage);
  } catch {
    return [];
  }
}

export function writeNotesBackup(notes) {
  try {
    if (typeof localStorage === 'undefined') return false;
    const normalized = Array.isArray(notes)
      ? notes
          .filter((item) => item && typeof item === 'object')
          .map(decodeNoteFromStorage)
      : [];
    localStorage.setItem(NOTES_STORAGE_KEY, encodeStorageJson(normalized));
    return true;
  } catch {
    return false;
  }
}
