import {
  COMMON_TYPOS,
  getSpellingSuggestions,
  isFullDictionaryLoaded,
  isValidWord,
  loadFullDictionary,
} from "./dictionaryEn.js";
import {
  decodeStorageJson,
  encodeStorageJson,
  isEncodedStorageString,
} from "./storageCrypto.js";

const CUSTOM_DICT_KEY = "scribyx-custom-dictionary:v1";
const CUSTOM_DICT_DB_KEY = "customDictionary";

// Match word tokens including internal apostrophes (e.g. don't, it's)
const WORD_REGEX = /[A-Za-z][A-Za-z'’]*/g;

const suggestionCache = new Map();

function normalizeWord(word) {
  return String(word || "")
    .replace(/[’]/g, "'")
    .toLowerCase()
    .trim();
}

export function mapIgnoredOccurrences(tr, occurrences) {
  if (!Array.isArray(occurrences) || occurrences.length === 0) return [];
  const docSize = tr.doc.content.size;
  return occurrences
    .map((occ) => ({
      ...occ,
      from: tr.mapping.map(occ.from, 1),
      to: tr.mapping.map(occ.to, -1),
    }))
    .filter((occ) => {
      if (occ.from >= occ.to || occ.to > docSize) return false;
      try {
        const currentText = normalizeWord(tr.doc.textBetween(occ.from, occ.to, "", ""));
        if (currentText !== occ.normalized) return false;
        const beforeChar =
          occ.from > 0 ? tr.doc.textBetween(occ.from - 1, occ.from, "\n", "\n") : "";
        const afterChar =
          occ.to < docSize ? tr.doc.textBetween(occ.to, occ.to + 1, "\n", "\n") : "";
        return !/[A-Za-z'’]/.test(beforeChar) && !/[A-Za-z'’]/.test(afterChar);
      } catch {
        return false;
      }
    });
}

export function getCustomDictionaryWords() {
  try {
    if (typeof localStorage === "undefined") return new Set();
    const raw = localStorage.getItem(CUSTOM_DICT_KEY);
    if (!raw) return new Set();
    const arr = decodeStorageJson(raw, null);
    if (!Array.isArray(arr)) return new Set();
    const set = new Set(arr.map(normalizeWord).filter(Boolean));
    if (!isEncodedStorageString(raw)) {
      try {
        localStorage.setItem(CUSTOM_DICT_KEY, encodeStorageJson(Array.from(set)));
      } catch {
        // Ignore storage quota errors
      }
    }
    return set;
  } catch {
    return new Set();
  }
}

export async function loadCustomDictionaryWords() {
  const localSet = getCustomDictionaryWords();
  try {
    if (typeof indexedDB === "undefined") return localSet;
    const { db } = await import("./db.js");
    const item = await db.settings.get(CUSTOM_DICT_DB_KEY);
    const dbRaw = item?.value;
    const parsedDbList = Array.isArray(dbRaw)
      ? dbRaw
      : typeof dbRaw === "string"
        ? decodeStorageJson(dbRaw, [])
        : [];
    const dbWords = Array.isArray(parsedDbList)
      ? parsedDbList.map(normalizeWord).filter(Boolean)
      : [];
    const merged = new Set([...localSet, ...dbWords]);
    const serialized = Array.from(merged);

    if (merged.size > localSet.size) {
      try {
        localStorage.setItem(CUSTOM_DICT_KEY, encodeStorageJson(serialized));
      } catch {
        // Ignore storage quota errors
      }
    }

    const dbNeedsEncoding =
      Array.isArray(dbRaw) ||
      (typeof dbRaw === "string" && !isEncodedStorageString(dbRaw));

    if ((dbNeedsEncoding || merged.size > dbWords.length) && serialized.length > 0) {
      await db.settings.put({
        key: CUSTOM_DICT_DB_KEY,
        value: encodeStorageJson(serialized),
      });
    }

    return merged;
  } catch {
    return localSet;
  }
}

export function saveCustomDictionaryWord(word) {
  const clean = normalizeWord(word);
  if (!clean) return getCustomDictionaryWords();
  const set = getCustomDictionaryWords();
  set.add(clean);
  const serialized = Array.from(set);
  const encoded = encodeStorageJson(serialized);
  try {
    localStorage.setItem(CUSTOM_DICT_KEY, encoded);
  } catch {
    // Ignore storage quota errors
  }
  if (typeof indexedDB !== "undefined") {
    import("./db.js")
      .then(({ db }) => db.settings.put({ key: CUSTOM_DICT_DB_KEY, value: encoded }))
      .catch(() => {});
  }
  return set;
}

export async function ensureSpellDictionaryReady() {
  if (isFullDictionaryLoaded()) return true;
  const loaded = await loadFullDictionary();
  suggestionCache.clear();
  return loaded;
}

function isSentenceStart(text, index) {
  let i = index - 1;
  while (i >= 0 && /\s/.test(text[i])) i -= 1;
  if (i < 0) return true;
  return /[.!?\n]/.test(text[i]);
}

function shouldSkipToken(text, matchIndex, word) {
  const before = text.slice(Math.max(0, matchIndex - 12), matchIndex);
  const after = text.slice(matchIndex + word.length, matchIndex + word.length + 12);

  // Extract full whitespace-delimited token to skip URLs, emails, and file paths reliably
  let tokStart = matchIndex;
  while (tokStart > 0 && !/\s/.test(text[tokStart - 1])) tokStart -= 1;
  let tokEnd = matchIndex + word.length;
  while (tokEnd < text.length && !/\s/.test(text[tokEnd])) tokEnd += 1;
  const fullToken = text.slice(tokStart, tokEnd);
  if (/^(https?:\/\/|mailto:|tel:|www\.)/i.test(fullToken)) return true;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+/.test(fullToken)) return true;

  // Skip handles, domains, paths, or tokens glued to numbers/slashes
  if (/^(?::\/\/|\.[a-z]{2,}|[@/\d_-])/i.test(after)) return true;
  if (/(https?:\/\/|www\.|[@/#\\.\d_-])$/i.test(before)) return true;

  // Skip single letters
  if (word.length <= 1) return true;

  // Skip ALL-CAPS acronyms (e.g. API, HTML, PWA, URL)
  if (word === word.toUpperCase() && word.length >= 2) return true;

  // Skip camelCase / PascalCase identifiers (e.g. TextEditor, useState)
  if (/[a-z][A-Z]/.test(word)) return true;

  const normalized = normalizeWord(word);

  // Always check known common misspellings regardless of capitalization
  if (COMMON_TYPOS[normalized]) return false;

  // Skip mid-sentence capitalized proper nouns (names, places, brands)
  const isTitleCase =
    word[0] === word[0].toUpperCase() && word.slice(1) === word.slice(1).toLowerCase();
  if (isTitleCase && !isSentenceStart(text, matchIndex)) {
    return true;
  }

  return false;
}

function getCachedSuggestions(word) {
  if (suggestionCache.has(word)) {
    return suggestionCache.get(word);
  }
  const suggestions = getSpellingSuggestions(word, 4);
  if (suggestionCache.size > 500) {
    const firstKey = suggestionCache.keys().next().value;
    suggestionCache.delete(firstKey);
  }
  suggestionCache.set(word, suggestions);
  return suggestions;
}

/**
 * Scan a TipTap/ProseMirror document for misspelled words.
 * Respects code blocks, inline code/links, active cursor typing word,
 * per-occurrence ignored warnings, and custom dictionary words.
 */
export function findSpellingIssuesInDoc(
  doc,
  {
    cursorPos = null,
    suppressActiveWord = false,
    ignoredOccurrences = [],
    ignoredWords = null,
    customWords = new Set(),
  } = {}
) {
  if (!doc) return [];

  const issues = [];

  doc.descendants((node, pos) => {
    if (node.type.name === "codeBlock") {
      return false;
    }

    if (!node.isTextblock) return true;

    // Collect contiguous text runs in this textblock excluding code & link marks
    let blockText = "";
    const indexToPos = [];

    node.descendants((child, childRelPos) => {
      if (!child.isText || !child.text) return true;

      const hasExcludedMark = child.marks?.some(
        (m) => m.type.name === "code" || m.type.name === "link"
      );

      const absStart = pos + 1 + childRelPos;
      for (let i = 0; i < child.text.length; i += 1) {
        blockText += hasExcludedMark ? " " : child.text[i];
        indexToPos.push(absStart + i);
      }
      return false;
    });

    if (!blockText.trim()) return false;

    WORD_REGEX.lastIndex = 0;
    let match;
    while ((match = WORD_REGEX.exec(blockText)) !== null) {
      let rawWord = match[0];
      let startIdx = match.index;

      while (rawWord.startsWith("'") || rawWord.startsWith("’")) {
        rawWord = rawWord.slice(1);
        startIdx += 1;
      }
      while (rawWord.endsWith("'") || rawWord.endsWith("’")) {
        rawWord = rawWord.slice(0, -1);
      }
      if (rawWord.length < 2) continue;

      const endIdx = startIdx + rawWord.length - 1;
      const from = indexToPos[startIdx];
      const to = indexToPos[endIdx] + 1;
      if (typeof from !== "number" || typeof to !== "number" || to <= from) {
        continue;
      }

      // Do not underline the incomplete word currently touching the user's cursor while typing
      if (suppressActiveWord && cursorPos !== null && cursorPos >= from && cursorPos <= to) {
        continue;
      }

      if (shouldSkipToken(blockText, startIdx, rawWord)) continue;

      const normalized = normalizeWord(rawWord);

      if (
        ignoredOccurrences.some(
          (occ) => occ.from === from && occ.to === to && occ.normalized === normalized
        )
      ) {
        continue;
      }
      if (ignoredWords && ignoredWords.has(normalized)) continue;

      if (isValidWord(rawWord, customWords)) continue;

      const suggestions = getCachedSuggestions(rawWord);
      issues.push({
        id: `${from}:${to}:${normalized}`,
        from,
        to,
        word: rawWord,
        normalized,
        suggestions,
      });
    }

    return false;
  });

  return issues;
}
