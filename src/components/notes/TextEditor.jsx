import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import { TextStyleKit } from '@tiptap/extension-text-style';
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table';
import { Image } from '@tiptap/extension-image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpenCheck, CheckCircle2 } from 'lucide-react';
import {
  ensureBodyHtml,
  joinNoteContent,
  serializeSliceToPlainText,
  splitNoteContent,
} from '@/lib/noteContent';
import { SearchExtension } from '@/lib/SearchExtension';
import { SpellCheckExtension } from '@/lib/SpellCheckExtension';
import { getSafeHref } from '@/lib/linkUtils';
import {
  ensureSpellDictionaryReady,
  findSpellingIssuesInDoc,
  getCustomDictionaryWords,
  loadCustomDictionaryWords,
  saveCustomDictionaryWord,
} from '@/lib/spellChecker';
import LinkPreviewTooltip from './LinkPreviewTooltip';
import SuggestionPopover from './SuggestionPopover';

const SPELLCHECK_PREF_KEY = 'scribyx-spellcheck-enabled:v1';

function normalizeComparableUrl(raw = '') {
  const safe = getSafeHref(raw);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    parsed.hash = '';
    return parsed.toString().replace(/\/+$/, '').toLowerCase();
  } catch {
    return safe.trim().replace(/\/+$/, '').toLowerCase();
  }
}

function isExplicitHttpUrlText(raw = '') {
  return /^https?:\/\/\S+$/i.test(String(raw || '').trim());
}

function isLikelyAutolinkText(raw = '') {
  const trimmed = String(raw || '').trim();
  return /^(https?:\/\/\S+|www\.[^\s]+\.[^\s]+)$/i.test(trimmed);
}

/**
 * When a user edits an autolinked URL directly in the editor (e.g. changing
 * `https://github.com/user1` to `https://github.com`), TipTap's Link mark keeps
 * the old `href` attribute. Sync it only when the visible text explicitly reads
 * as an http(s) URL so custom display labels remain untouched.
 */
function resolveEffectiveLinkHref(linkEl) {
  if (!linkEl) return null;
  const attrHref = getSafeHref(linkEl.getAttribute('href') || '');
  const text = (linkEl.textContent || '').trim();
  if (isExplicitHttpUrlText(text)) {
    const textHref = getSafeHref(text);
    if (textHref && normalizeComparableUrl(textHref) !== normalizeComparableUrl(attrHref || '')) {
      return textHref;
    }
  }
  return attrHref;
}

function findContiguousMarkRange(doc, pos, markType, targetHref) {
  const clamped = Math.max(0, Math.min(pos, doc.content.size));
  const $pos = doc.resolve(clamped);
  const parent = $pos.parent;
  if (!parent.isTextblock) return null;

  const blockStart = $pos.start();
  let start = null;
  let end = null;
  let text = '';
  let markAttrs = null;

  parent.forEach((child, offset) => {
    const childFrom = blockStart + offset;
    const childTo = childFrom + child.nodeSize;
    const matchMark = child.isText
      ? child.marks.find((m) => m.type === markType && m.attrs?.href === targetHref)
      : null;

    if (matchMark) {
      if (start === null) {
        start = childFrom;
        end = childTo;
        text = child.text || '';
        markAttrs = matchMark.attrs;
      } else if (end === childFrom) {
        end = childTo;
        text += child.text || '';
      } else if (clamped < start || clamped > end) {
        start = childFrom;
        end = childTo;
        text = child.text || '';
        markAttrs = matchMark.attrs;
      }
    }
  });

  if (start === null || end === null) return null;
  if (clamped < start || clamped > end) return null;
  return { from: start, to: end, text, markAttrs };
}

function syncEditedAutolinkHref(ed, transaction) {
  if (!ed || ed.isDestroyed || !transaction?.docChanged) return false;
  // Never override explicit mark changes (e.g. LinkPopoverControl setLink / unsetLink)
  const hasMarkStep = transaction.steps?.some((step) => {
    const type = step?.toJSON?.()?.stepType;
    return type === 'addMark' || type === 'removeMark';
  });
  if (hasMarkStep) return false;

  const linkType = ed.state.schema.marks.link;
  if (!linkType) return false;

  const { from, to } = ed.state.selection;
  if (from !== to) return false;

  const $pos = ed.state.doc.resolve(from);
  const activeMark =
    $pos.marks().find((m) => m.type === linkType) ||
    ($pos.nodeBefore?.marks?.find?.((m) => m.type === linkType) ?? null);
  if (!activeMark?.attrs?.href) return false;

  const oldHref = activeMark.attrs.href;
  const newRange = findContiguousMarkRange(ed.state.doc, from, linkType, oldHref);
  if (!newRange) return false;

  const newText = newRange.text.trim();
  if (!isLikelyAutolinkText(newText)) return false;

  const nextHref = getSafeHref(newText);
  if (!nextHref || normalizeComparableUrl(nextHref) === normalizeComparableUrl(oldHref)) {
    return false;
  }

  // Confirm the link text previously matched its href (so custom link labels are never overwritten)
  let oldRange = null;
  try {
    const mappedBeforePos = transaction.mapping.invert().map(from, -1);
    oldRange = findContiguousMarkRange(transaction.before, mappedBeforePos, linkType, oldHref);
  } catch {
    oldRange = null;
  }
  if (!oldRange) return false;

  const oldText = oldRange.text.trim();
  if (normalizeComparableUrl(oldText) !== normalizeComparableUrl(oldHref)) {
    return false;
  }

  const tr = ed.state.tr
    .removeMark(newRange.from, newRange.to, linkType)
    .addMark(newRange.from, newRange.to, linkType.create({ ...newRange.markAttrs, href: nextHref }))
    .setMeta('addToHistory', false);
  ed.view.dispatch(tr);
  return true;
}

const createExtensions = () => [
  StarterKit.configure({
    heading: { levels: [1, 2, 3, 4] },
    link: false,
  }),
  TextStyleKit,
  Table.configure({
    resizable: true,
    HTMLAttributes: {
      class: 'rte-table',
    },
  }),
  TableRow,
  TableHeader,
  TableCell,
  Image.configure({
    inline: true,
    allowBase64: true,
    HTMLAttributes: {
      class: 'rte-image',
    },
  }),
  Link.configure({
    openOnClick: false,
    autolink: true,
    linkOnPaste: true,
    defaultProtocol: 'https',
    HTMLAttributes: {
      class: 'rte-link',
      rel: 'noopener noreferrer nofollow',
      target: '_blank',
    },
  }),
  Placeholder.configure({
    placeholder: 'Start typing...',
  }),
  SearchExtension,
  SpellCheckExtension,
];

function formatNoteTime(note) {
  if (!note) return '';

  const now = new Date();
  const hasBeenEdited = note.lastEditedAt && note.lastEditedAt !== null;
  const relevantDate = hasBeenEdited
    ? new Date(note.lastEditedAt)
    : new Date(note.createdAt || note.timestamp);
  const prefix = hasBeenEdited ? 'Last edited' : 'Created';

  const diffMs = now - relevantDate;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const noteDay = new Date(
    relevantDate.getFullYear(),
    relevantDate.getMonth(),
    relevantDate.getDate()
  );
  const diffDays = Math.floor((today - noteDay) / (1000 * 60 * 60 * 24));

  if (diffMins < 1) {
    return `${prefix} just now`;
  }
  if (diffMins < 60) {
    return `${prefix} ${diffMins} ${diffMins === 1 ? 'minute' : 'minutes'} ago`;
  }
  if (diffHours < 24) {
    return `${prefix} ${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
  }
  if (diffDays === 0) {
    return `${prefix} today at ${relevantDate.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    })}`;
  }
  if (diffDays === 1) {
    return `${prefix} yesterday`;
  }
  if (diffDays < 7) {
    return `${prefix} on ${relevantDate.toLocaleDateString('en-US', { weekday: 'long' })}`;
  }
  return `${prefix} on ${relevantDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: diffDays > 365 ? 'numeric' : undefined,
  })}`;
}

const TextEditor = ({
  contentRef,
  editorRef,
  currentNote,
  updateNoteContent,
  handlePaste,
  darkMode,
  onEditorReady,
}) => {
  const titleRef = useRef(null);
  const editorScrollRef = useRef(null);
  const noteIdRef = useRef(null);
  const skippingUpdateRef = useRef(false);
  const spellDebounceRef = useRef(null);
  const spellIdleRef = useRef(null);
  const hadRecentTypingRef = useRef(false);
  const linkShowTimerRef = useRef(null);
  const linkHideTimerRef = useRef(null);
  const hoveredLinkElRef = useRef(null);
  const hoveredLinkHrefRef = useRef(null);
  const [, setTimeTick] = useState(0);
  const [dictReady, setDictReady] = useState(false);
  const [spellCheckEnabled, setSpellCheckEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem(SPELLCHECK_PREF_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [customWords, setCustomWords] = useState(() => getCustomDictionaryWords());
  const [spellIssues, setSpellIssues] = useState([]);
  const [activeSpellPopup, setActiveSpellPopup] = useState(null);
  const [activeLinkPopup, setActiveLinkPopup] = useState(null);

  const { title: parsedTitle, body } = useMemo(
    () => splitNoteContent(currentNote?.content || '', currentNote?.title || ''),
    [currentNote?.content, currentNote?.title]
  );

  const [localTitle, setLocalTitle] = useState(() => parsedTitle || currentNote?.title || '');
  const latestNoteRef = useRef(currentNote);
  latestNoteRef.current = currentNote;

  useEffect(() => {
    const note = latestNoteRef.current;
    const { title } = splitNoteContent(note?.content || '', note?.title || '');
    setLocalTitle(title || note?.title || '');
  }, [currentNote?.id]);

  const extensions = useMemo(() => createExtensions(), []);

  const initialHtml = useMemo(() => ensureBodyHtml(body), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const interval = setInterval(() => setTimeTick((t) => t + 1), 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;
    ensureSpellDictionaryReady().then(() => {
      if (active) setDictReady(true);
    });
    loadCustomDictionaryWords().then((words) => {
      if (active && words.size > 0) {
        setCustomWords((prev) => new Set([...prev, ...words]));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const clearSpellTimers = useCallback(() => {
    if (spellDebounceRef.current) {
      clearTimeout(spellDebounceRef.current);
      spellDebounceRef.current = null;
    }
    if (spellIdleRef.current) {
      clearTimeout(spellIdleRef.current);
      spellIdleRef.current = null;
    }
  }, []);

  const runSpellCheckNow = useCallback(
    (ed, { suppressActiveWord = false } = {}) => {
      if (!ed || ed.isDestroyed || ed.view?.composing) return;
      if (!spellCheckEnabled || !dictReady) {
        if (!spellCheckEnabled) {
          ed.commands.setSpellCheckIssues([]);
          setSpellIssues([]);
        }
        return;
      }
      const cursorPos = ed.state.selection?.from ?? null;
      const ignoredOccurrences = ed.storage.spellCheck?.ignoredOccurrences || [];
      const issues = findSpellingIssuesInDoc(ed.state.doc, {
        cursorPos,
        suppressActiveWord,
        ignoredOccurrences,
        customWords,
      });

      const prevIssues = ed.storage.spellCheck?.issues || [];
      const unchanged =
        prevIssues.length === issues.length &&
        prevIssues.every(
          (item, idx) =>
            item.id === issues[idx].id &&
            item.from === issues[idx].from &&
            item.to === issues[idx].to
        );

      if (!unchanged) {
        ed.commands.setSpellCheckIssues(issues);
      }
      if (!suppressActiveWord) {
        hadRecentTypingRef.current = false;
      }
      setSpellIssues(issues);
    },
    [spellCheckEnabled, dictReady, customWords]
  );

  const scheduleSpellCheck = useCallback(
    (ed) => {
      clearSpellTimers();
      if (!ed || ed.isDestroyed || !spellCheckEnabled || !dictReady) return;

      const cursorPos = ed.state.selection?.from ?? 0;
      const charBefore =
        cursorPos > 0
          ? ed.state.doc.textBetween(Math.max(0, cursorPos - 1), cursorPos, '\n', '\n')
          : '';
      const wordCompleted = !charBefore || /[\s.,!?;:)\]"'/]/.test(charBefore);

      spellDebounceRef.current = setTimeout(
        () => {
          runSpellCheckNow(ed, { suppressActiveWord: true });
        },
        wordCompleted ? 180 : 380
      );

      // Only check the word directly at the cursor after a clear pause
      spellIdleRef.current = setTimeout(() => {
        runSpellCheckNow(ed, { suppressActiveWord: false });
      }, 1800);
    },
    [clearSpellTimers, runSpellCheckNow, spellCheckEnabled, dictReady]
  );

  const clearLinkTimers = useCallback(() => {
    if (linkShowTimerRef.current) {
      clearTimeout(linkShowTimerRef.current);
      linkShowTimerRef.current = null;
    }
    if (linkHideTimerRef.current) {
      clearTimeout(linkHideTimerRef.current);
      linkHideTimerRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      clearSpellTimers();
      clearLinkTimers();
    },
    [clearSpellTimers, clearLinkTimers]
  );

  const editor = useEditor({
    extensions,
    content: initialHtml,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: `rte-prose outline-none min-h-[240px] px-4 py-3 leading-relaxed tracking-wide ${darkMode ? 'text-gray-200' : 'text-gray-800'
          }`,
        spellcheck: 'false',
      },
      clipboardTextSerializer: (slice) => {
        return serializeSliceToPlainText(slice);
      },
      handlePaste: (_view, event) => {
        const items = event.clipboardData?.items;
        if (!items) return false;

        for (const item of items) {
          if (item.type.indexOf('image') !== -1) {
            if (handlePaste) handlePaste(event);
            return true;
          }
        }
        return false;
      },
    },
    onUpdate: ({ editor: ed, transaction }) => {
      if (skippingUpdateRef.current) return;
      if (syncEditedAutolinkHref(ed, transaction)) {
        return;
      }
      hadRecentTypingRef.current = true;
      clearLinkTimers();
      hoveredLinkElRef.current = null;
      hoveredLinkHrefRef.current = null;
      setActiveLinkPopup(null);
      setActiveSpellPopup(null);
      setSpellIssues([...(ed.storage.spellCheck?.issues || [])]);
      const html = ed.getHTML();
      const currentTitle = titleRef.current?.value ?? localTitle;
      updateNoteContent(joinNoteContent(currentTitle, html === '<p></p>' ? '' : html));
      scheduleSpellCheck(ed);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      if (hadRecentTypingRef.current) {
        scheduleSpellCheck(ed);
      }
    },
    onBlur: ({ editor: ed }) => {
      clearSpellTimers();
      runSpellCheckNow(ed, { suppressActiveWord: false });
    },
  });

  useEffect(() => {
    if (editorRef) editorRef.current = editor;
    if (onEditorReady) onEditorReady(editor);

    if (contentRef) {
      contentRef.current = editor
        ? {
          type: 'tiptap',
          editor,
          focus: () => editor.commands.focus(),
          insertText: (text) => {
            const needsSpace =
              editor.state.selection.from > 0 &&
              !/\s/.test(
                editor.state.doc.textBetween(
                  Math.max(0, editor.state.selection.from - 1),
                  editor.state.selection.from
                )
              );
            editor
              .chain()
              .focus()
              .insertContent(needsSpace ? ` ${text}` : text)
              .run();
          },
          insertTable: (options = { rows: 3, cols: 3, withHeaderRow: true }) => {
            editor.chain().focus().insertTable(options).run();
          },
          insertImage: (src) => {
            editor.chain().focus().setImage({ src }).run();
          },
          getText: () => editor.getText(),
          getHTML: () => editor.getHTML(),
        }
        : null;
    }

    const currentEditor = editor;
    return () => {
      if (editorRef && editorRef.current === currentEditor) {
        editorRef.current = null;
      }
      if (contentRef && contentRef.current && contentRef.current.editor === currentEditor) {
        contentRef.current = null;
      }
    };
  }, [editor, contentRef, editorRef, onEditorReady]);

  useEffect(() => {
    if (!editor || !currentNote) return;

    const { body: nextBody } = splitNoteContent(currentNote.content || '', currentNote.title || '');
    const html = ensureBodyHtml(nextBody);
    const switched = noteIdRef.current !== currentNote.id;

    const apply = () => {
      skippingUpdateRef.current = true;
      editor.commands.setContent(html || '', { emitUpdate: false });
      skippingUpdateRef.current = false;
    };

    if (switched) {
      noteIdRef.current = currentNote.id;
      clearLinkTimers();
      hoveredLinkElRef.current = null;
      setActiveLinkPopup(null);
      setActiveSpellPopup(null);
      editor.commands.resetIgnoredSpellWords();
      apply();
      runSpellCheckNow(editor, { suppressActiveWord: false });
      return;
    }

    // Do NOT wipe editor content if editor has tables or images with no plain text
    const hasVisualNodes = editor.getHTML().includes('<table') || editor.getHTML().includes('<img');
    const editorEmpty = !editor.getText().trim() && !hasVisualNodes;
    if (editorEmpty && nextBody && nextBody.trim()) {
      apply();
      runSpellCheckNow(editor, { suppressActiveWord: false });
    }
  }, [currentNote, editor, runSpellCheckNow, clearLinkTimers]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.commands.setSpellCheckEnabled(spellCheckEnabled);
    if (spellCheckEnabled && dictReady) {
      runSpellCheckNow(editor, { suppressActiveWord: false });
    } else if (!spellCheckEnabled) {
      setActiveSpellPopup(null);
      setSpellIssues([]);
    }
  }, [editor, spellCheckEnabled, dictReady, customWords, runSpellCheckNow]);

  const handleToggleSpellCheck = () => {
    const next = !spellCheckEnabled;
    setSpellCheckEnabled(next);
    try {
      localStorage.setItem(SPELLCHECK_PREF_KEY, String(next));
    } catch {
      // Ignore storage failures
    }
  };

  const findHoveredFragmentIndex = useCallback((linkEl, clientX, clientY) => {
    const rects = linkEl?.getClientRects?.();
    if (!rects || rects.length <= 1) return 0;
    if (typeof clientX !== 'number' || typeof clientY !== 'number') return 0;

    let bestIndex = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < rects.length; i += 1) {
      const r = rects[i];
      const inside =
        clientX >= r.left - 2 &&
        clientX <= r.right + 2 &&
        clientY >= r.top - 2 &&
        clientY <= r.bottom + 2;
      if (inside) return i;

      const dx = clientX < r.left ? r.left - clientX : clientX > r.right ? clientX - r.right : 0;
      const dy = clientY < r.top ? r.top - clientY : clientY > r.bottom ? clientY - r.bottom : 0;
      const dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        bestDist = dist;
        bestIndex = i;
      }
    }
    return bestIndex;
  }, []);

  const openLinkTooltipForElement = useCallback(
    (linkEl, { pinned = false, fragmentIndex = 0, focusCard = false } = {}) => {
      if (!editor || editor.isDestroyed || !linkEl) return;
      const safeHref = resolveEffectiveLinkHref(linkEl);
      if (!safeHref) return;

      let pos = null;
      try {
        pos = editor.view.posAtDOM(linkEl, 0);
      } catch {
        pos = null;
      }

      setActiveLinkPopup({
        href: safeHref,
        text: linkEl.textContent || '',
        anchorEl: linkEl,
        fragmentIndex,
        pos,
        pinned,
        focusCard,
      });
    },
    [editor]
  );

  const scheduleHideHoverLink = useCallback(() => {
    if (linkHideTimerRef.current) clearTimeout(linkHideTimerRef.current);
    linkHideTimerRef.current = setTimeout(() => {
      hoveredLinkElRef.current = null;
      hoveredLinkHrefRef.current = null;
      setActiveLinkPopup((prev) => (prev?.pinned ? prev : null));
    }, 300);
  }, []);

  const handleEditorMouseOver = useCallback(
    (e) => {
      if (!editor || editor.isDestroyed) return;
      const linkEl = e.target?.closest?.('a.rte-link, .rte-prose a');
      if (!linkEl) return;

      if (linkHideTimerRef.current) {
        clearTimeout(linkHideTimerRef.current);
        linkHideTimerRef.current = null;
      }

      const effectiveHref = resolveEffectiveLinkHref(linkEl);
      const fragmentIndex = findHoveredFragmentIndex(linkEl, e.clientX, e.clientY);
      if (hoveredLinkElRef.current === linkEl && hoveredLinkHrefRef.current === effectiveHref) {
        return;
      }
      hoveredLinkElRef.current = linkEl;
      hoveredLinkHrefRef.current = effectiveHref;

      if (linkShowTimerRef.current) clearTimeout(linkShowTimerRef.current);
      linkShowTimerRef.current = setTimeout(() => {
        if (!linkEl.isConnected) return;
        openLinkTooltipForElement(linkEl, { pinned: false, fragmentIndex });
      }, 220);
    },
    [editor, findHoveredFragmentIndex, openLinkTooltipForElement]
  );

  const handleEditorMouseOut = useCallback(
    (e) => {
      const leavingLink = e.target?.closest?.('a.rte-link, .rte-prose a');
      if (!leavingLink) return;
      const nextLink = e.relatedTarget?.closest?.('a.rte-link, .rte-prose a');
      if (leavingLink === nextLink) return;

      if (linkShowTimerRef.current) {
        clearTimeout(linkShowTimerRef.current);
        linkShowTimerRef.current = null;
      }
      scheduleHideHoverLink();
    },
    [scheduleHideHoverLink]
  );

  const handleEditorFocusIn = useCallback(
    (e) => {
      if (!editor || editor.isDestroyed) return;
      const linkEl = e.target?.closest?.('a.rte-link, .rte-prose a');
      if (!linkEl) return;
      openLinkTooltipForElement(linkEl, { pinned: false, fragmentIndex: 0 });
    },
    [editor, openLinkTooltipForElement]
  );

  const handleEditorKeyDown = useCallback(
    (e) => {
      if (!editor || editor.isDestroyed) return;
      // Alt+Enter opens & focuses the rich link preview card when the caret is inside a link
      if (e.altKey && e.key === 'Enter' && editor.isActive('link')) {
        const { from } = editor.state.selection;
        let domAt = null;
        try {
          domAt = editor.view.domAtPos(from);
        } catch {
          domAt = null;
        }
        const node = domAt?.node;
        const baseEl = node?.nodeType === 1 ? node : node?.parentElement;
        const linkEl = baseEl?.closest?.('a.rte-link, .rte-prose a');
        if (linkEl) {
          e.preventDefault();
          clearLinkTimers();
          hoveredLinkElRef.current = linkEl;
          hoveredLinkHrefRef.current = resolveEffectiveLinkHref(linkEl);
          openLinkTooltipForElement(linkEl, {
            pinned: true,
            fragmentIndex: 0,
            focusCard: true,
          });
        }
      }
    },
    [editor, clearLinkTimers, openLinkTooltipForElement]
  );

  const handleUnlinkFromTooltip = useCallback(
    (linkData) => {
      clearLinkTimers();
      hoveredLinkElRef.current = null;
      hoveredLinkHrefRef.current = null;
      setActiveLinkPopup(null);
      if (!editor || editor.isDestroyed) return;

      let chain = editor.chain().focus();
      if (typeof linkData?.pos === 'number') {
        try {
          const maxPos = editor.state.doc.content.size;
          const clampedPos = Math.min(Math.max(0, linkData.pos), maxPos);
          chain = chain.setTextSelection(clampedPos);
        } catch {
          // Fallback to active selection
        }
      }
      chain.extendMarkRange('link').unsetLink().run();
    },
    [editor, clearLinkTimers]
  );

  const handleEditorClick = (e) => {
    if (!editor || editor.isDestroyed) return;

    const linkEl = e.target?.closest?.('a.rte-link, .rte-prose a');
    if (linkEl) {
      const safeHref = resolveEffectiveLinkHref(linkEl);
      e.preventDefault();
      if (!safeHref) return;
      if ((e.metaKey || e.ctrlKey) && typeof window !== 'undefined') {
        window.open(safeHref, '_blank', 'noopener,noreferrer');
        return;
      }
      clearLinkTimers();
      setActiveSpellPopup(null);
      const fragmentIndex = findHoveredFragmentIndex(linkEl, e.clientX, e.clientY);
      hoveredLinkElRef.current = linkEl;
      hoveredLinkHrefRef.current = safeHref;
      openLinkTooltipForElement(linkEl, { pinned: true, fragmentIndex });
      return;
    }

    clearLinkTimers();
    hoveredLinkElRef.current = null;
    hoveredLinkHrefRef.current = null;
    setActiveLinkPopup(null);

    if (!spellCheckEnabled) return;
    const spellEl = e.target?.closest?.('[data-spell-id]');
    if (!spellEl) return;

    const spellId = spellEl.getAttribute('data-spell-id');
    const spellWord = spellEl.getAttribute('data-spell-word');
    const issues = editor.storage.spellCheck?.issues || [];
    let matched = issues.find((item) => item.id === spellId);
    if (!matched && spellWord) {
      try {
        const domPos = editor.view.posAtDOM(spellEl, 0);
        matched = issues.find(
          (item) => item.word === spellWord && domPos >= item.from - 1 && domPos <= item.to + 1
        );
      } catch {
        matched = issues.find((item) => item.word === spellWord);
      }
    }
    if (!matched) return;

    setActiveSpellPopup({
      issue: matched,
      anchorRect: spellEl.getBoundingClientRect(),
    });
  };

  const handleJumpToNextSpellIssue = () => {
    if (!editor || editor.isDestroyed || spellIssues.length === 0) return;
    const first = spellIssues[0];
    editor.chain().focus().setTextSelection({ from: first.from, to: first.to }).scrollIntoView().run();
    requestAnimationFrame(() => {
      const domEl = editor.view.dom.querySelector(`[data-spell-id="${CSS.escape(first.id)}"]`);
      const coords = editor.view.coordsAtPos(first.from);
      const anchorRect = domEl
        ? domEl.getBoundingClientRect()
        : {
            left: coords.left,
            right: coords.right,
            top: coords.top,
            bottom: coords.bottom,
          };
      setActiveSpellPopup({ issue: first, anchorRect });
    });
  };

  const handleApplyCorrection = useCallback(
    (issue, replacement) => {
      if (!editor || editor.isDestroyed) return;
      clearSpellTimers();
      editor
        .chain()
        .focus()
        .replaceSpellWord({
          from: issue.from,
          to: issue.to,
          word: issue.word,
          replacement,
        })
        .run();
      clearSpellTimers();
      setActiveSpellPopup(null);
      runSpellCheckNow(editor, { suppressActiveWord: false });
    },
    [editor, clearSpellTimers, runSpellCheckNow]
  );

  const handleIgnoreWord = useCallback(
    (issue) => {
      if (!editor || editor.isDestroyed) return;
      clearSpellTimers();
      editor.commands.ignoreSpellOccurrence({
        from: issue.from,
        to: issue.to,
        word: issue.word,
      });
      setSpellIssues([...(editor.storage.spellCheck?.issues || [])]);
      setActiveSpellPopup(null);
      editor.commands.focus();
    },
    [editor, clearSpellTimers]
  );

  const handleAddToDictionary = useCallback(
    (issue) => {
      clearSpellTimers();
      const nextSet = saveCustomDictionaryWord(issue.word);
      editor?.commands.removeCustomWordIssues(issue.word);
      setSpellIssues([...(editor?.storage.spellCheck?.issues || [])]);
      setCustomWords(nextSet);
      setActiveSpellPopup(null);
      editor?.commands.focus();
    },
    [editor, clearSpellTimers]
  );

  useEffect(() => {
    if (!editor) return;
    editor.setOptions({
      editorProps: {
        ...editor.options.editorProps,
        attributes: {
          ...editor.options.editorProps?.attributes,
          class: `rte-prose outline-none min-h-[240px] px-4 py-3 leading-relaxed tracking-wide ${darkMode ? 'text-gray-200' : 'text-gray-800'
            }`,
          spellcheck: 'false',
        },
        clipboardTextSerializer: (slice) => {
          return serializeSliceToPlainText(slice);
        },
      },
    });
  }, [darkMode, editor]);

  const handleTitleChange = (e) => {
    const newTitle = e.target.value.replace(/\n/g, '');
    setLocalTitle(newTitle);
    const html = editor?.getHTML() || ensureBodyHtml(body);
    updateNoteContent(joinNoteContent(newTitle, html === '<p></p>' ? '' : html));
  };

  const handleTitleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      editor?.commands.focus('start');
    }
  };

  const titleFontSize = 28;

  return (
    <div className="flex flex-col w-full h-full gap-1">
      <div className="px-4">
        <input
          ref={titleRef}
          type="text"
          aria-label="Note title"
          value={localTitle}
          onChange={handleTitleChange}
          onKeyDown={handleTitleKeyDown}
          placeholder="New Note"
          className={`w-full bg-transparent py-1 font-bold outline-none transition-colors duration-200 border-none ${darkMode
              ? 'text-gray-100 placeholder-gray-600'
              : 'text-gray-900 placeholder-gray-300'
            }`}
          style={{ fontSize: `${titleFontSize}px` }}
        />
        <div className="flex items-center justify-between gap-3 mt-0.5 flex-wrap">
          <p
            className={`text-xs font-medium tracking-wide ${darkMode ? 'text-gray-400' : 'text-gray-500'
              }`}
          >
            {formatNoteTime(currentNote)}
          </p>

          <div className="flex items-center gap-2">
            {spellCheckEnabled && dictReady && spellIssues.length > 0 && (
              <button
                type="button"
                onClick={handleJumpToNextSpellIssue}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                  darkMode
                    ? 'bg-red-500/15 text-red-300 hover:bg-red-500/25'
                    : 'bg-red-50 text-red-600 hover:bg-red-100'
                }`}
                title="Jump to misspelled word"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-red-500" aria-hidden="true" />
                <span>
                  {spellIssues.length} {spellIssues.length === 1 ? 'spelling issue' : 'spelling issues'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleSpellCheck}
              aria-pressed={spellCheckEnabled}
              aria-label={spellCheckEnabled ? 'Disable spell check' : 'Enable spell check'}
              title={spellCheckEnabled ? 'Spell check on (click to pause)' : 'Spell check off (click to enable)'}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                spellCheckEnabled
                  ? darkMode
                    ? 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
                    : 'text-gray-500 hover:text-gray-800 hover:bg-gray-100'
                  : darkMode
                    ? 'text-gray-600 hover:text-gray-300 hover:bg-gray-800'
                    : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100'
              }`}
            >
              {spellCheckEnabled && spellIssues.length === 0 && dictReady ? (
                <CheckCircle2 size={13} className="text-emerald-500" aria-hidden="true" />
              ) : (
                <BookOpenCheck size={13} aria-hidden="true" />
              )}
              <span>{spellCheckEnabled ? 'Spell check' : 'Spell off'}</span>
            </button>
          </div>
        </div>
      </div>

      <div
        ref={editorScrollRef}
        onClick={handleEditorClick}
        onMouseOver={handleEditorMouseOver}
        onMouseOut={handleEditorMouseOut}
        onFocus={handleEditorFocusIn}
        onKeyDown={handleEditorKeyDown}
        onScroll={() => {
          if (activeSpellPopup) setActiveSpellPopup(null);
        }}
        className={`w-full flex-1 rounded-2xl transition-colors duration-200 overflow-y-auto ${darkMode
            ? 'bg-[#0f0f0f] focus-within:bg-[#111111]'
            : 'bg-white focus-within:bg-white shadow-xs'
          }`}
        style={{
          fontSize: '16px',
          boxShadow: darkMode
            ? 'inset 0 0 0 1px rgba(255,255,255,0.05)'
            : 'inset 0 0 0 1px rgba(0,0,0,0.06)',
        }}
      >
        <EditorContent editor={editor} />
      </div>

      <LinkPreviewTooltip
        linkData={activeLinkPopup}
        anchorEl={activeLinkPopup?.anchorEl}
        containerEl={editorScrollRef.current}
        darkMode={darkMode}
        onUnlink={handleUnlinkFromTooltip}
        onClose={() => {
          clearLinkTimers();
          hoveredLinkElRef.current = null;
          hoveredLinkHrefRef.current = null;
          setActiveLinkPopup(null);
        }}
        onTooltipEnter={() => {
          if (linkHideTimerRef.current) {
            clearTimeout(linkHideTimerRef.current);
            linkHideTimerRef.current = null;
          }
        }}
        onTooltipLeave={scheduleHideHoverLink}
        onFocusRestore={() => editor?.commands.focus()}
      />

      <SuggestionPopover
        issue={activeSpellPopup?.issue}
        anchorRect={activeSpellPopup?.anchorRect}
        darkMode={darkMode}
        onApply={handleApplyCorrection}
        onIgnore={handleIgnoreWord}
        onAddToDictionary={handleAddToDictionary}
        onClose={() => {
          setActiveSpellPopup(null);
          editor?.commands.focus();
        }}
      />
    </div>
  );
};

export default TextEditor;

