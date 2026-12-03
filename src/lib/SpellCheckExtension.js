import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { mapIgnoredOccurrences } from "./spellChecker.js";

export const SpellCheckPluginKey = new PluginKey("spellCheck");

function normalizeWord(word) {
  return String(word || "")
    .replace(/[’]/g, "'")
    .toLowerCase()
    .trim();
}

function buildDecorations(doc, issues, enabled) {
  if (!enabled || !issues || issues.length === 0) {
    return DecorationSet.empty;
  }

  const docSize = doc.content.size;
  const decorations = [];

  for (const issue of issues) {
    if (issue.from < 0 || issue.to > docSize || issue.from >= issue.to) {
      continue;
    }
    decorations.push(
      Decoration.inline(issue.from, issue.to, {
        class: "spell-error-underline",
        "data-spell-id": issue.id,
        "data-spell-word": issue.word,
      })
    );
  }

  return DecorationSet.create(doc, decorations);
}

export const SpellCheckExtension = Extension.create({
  name: "spellCheck",

  addStorage() {
    return {
      enabled: true,
      issues: [],
      ignoredOccurrences: [],
    };
  },

  addCommands() {
    return {
      setSpellCheckIssues:
        (issues) =>
        ({ editor, tr }) => {
          editor.storage.spellCheck.issues = Array.isArray(issues) ? issues : [];
          tr.setMeta(SpellCheckPluginKey, { type: "setIssues" });
          tr.setMeta("addToHistory", false);
          return true;
        },

      setSpellCheckEnabled:
        (enabled) =>
        ({ editor, tr }) => {
          editor.storage.spellCheck.enabled = Boolean(enabled);
          if (!enabled) {
            editor.storage.spellCheck.issues = [];
          }
          tr.setMeta(SpellCheckPluginKey, { type: "toggle" });
          tr.setMeta("addToHistory", false);
          return true;
        },

      ignoreSpellOccurrence:
        ({ from, to, word }) =>
        ({ editor, tr }) => {
          const normalized = normalizeWord(word);
          if (!normalized || typeof from !== "number" || typeof to !== "number") {
            return false;
          }
          const storage = editor.storage.spellCheck;
          const alreadyIgnored = storage.ignoredOccurrences.some(
            (occ) => occ.from === from && occ.to === to && occ.normalized === normalized
          );
          if (!alreadyIgnored) {
            storage.ignoredOccurrences.push({ from, to, normalized });
          }
          storage.issues = storage.issues.filter(
            (item) => !(item.from === from && item.to === to && item.normalized === normalized)
          );
          tr.setMeta(SpellCheckPluginKey, { type: "setIssues" });
          tr.setMeta("addToHistory", false);
          return true;
        },

      removeCustomWordIssues:
        (word) =>
        ({ editor, tr }) => {
          const normalized = normalizeWord(word);
          if (!normalized) return false;
          const storage = editor.storage.spellCheck;
          storage.issues = storage.issues.filter((item) => item.normalized !== normalized);
          tr.setMeta(SpellCheckPluginKey, { type: "setIssues" });
          tr.setMeta("addToHistory", false);
          return true;
        },

      resetIgnoredSpellWords:
        () =>
        ({ editor, tr }) => {
          editor.storage.spellCheck.ignoredOccurrences = [];
          tr.setMeta(SpellCheckPluginKey, { type: "setIssues" });
          tr.setMeta("addToHistory", false);
          return true;
        },

      replaceSpellWord:
        ({ from, to, word, replacement }) =>
        ({ state, dispatch }) => {
          if (typeof from !== "number" || typeof to !== "number" || !replacement) {
            return false;
          }
          const docSize = state.doc.content.size;
          if (from < 0 || to > docSize || from >= to) return false;

          // Safety check: confirm target span still contains the expected misspelled word
          if (word) {
            const currentText = state.doc.textBetween(from, to, "", "");
            if (currentText !== word) return false;
          }

          if (!dispatch) return true;

          // Preserve all active rich-text marks (bold, italic, color, font, size, etc.)
          const samplePos = Math.min(from + 1, to);
          const existingMarks = state.doc.resolve(samplePos).marks();
          const tr = state.tr.replaceWith(
            from,
            to,
            state.schema.text(replacement, existingMarks)
          );
          const nextCursor = Math.min(from + replacement.length, tr.doc.content.size);
          tr.setSelection(TextSelection.create(tr.doc, nextCursor));
          tr.scrollIntoView();
          dispatch(tr);
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: SpellCheckPluginKey,
        state: {
          init: () => DecorationSet.empty,
          apply: (tr, oldDecorations) => {
            const storage = this.editor.storage.spellCheck;
            const meta = tr.getMeta(SpellCheckPluginKey);

            if (!storage.enabled) {
              return DecorationSet.empty;
            }

            if (meta) {
              return buildDecorations(tr.doc, storage.issues, storage.enabled);
            }

            if (tr.docChanged) {
              // Keep ignored occurrences pinned to their exact words as edits shift positions
              if (storage.ignoredOccurrences.length > 0) {
                storage.ignoredOccurrences = mapIgnoredOccurrences(
                  tr,
                  storage.ignoredOccurrences
                );
              }

              // Keep non-edited decorations aligned while removing any touched by active edit
              const mapped = oldDecorations.map(tr.mapping, tr.doc);
              const editedRanges = [];
              tr.mapping.maps.forEach((stepMap) => {
                stepMap.forEach((_oldStart, _oldEnd, newStart, newEnd) => {
                  editedRanges.push([newStart, newEnd]);
                });
              });
              if (editedRanges.length === 0) return mapped;

              const surviving = [];
              mapped.find().forEach((dec) => {
                const touched = editedRanges.some(
                  ([start, end]) => dec.from <= end && dec.to >= start
                );
                if (!touched) {
                  surviving.push(dec);
                }
              });

              storage.issues = storage.issues
                .map((issue) => ({
                  ...issue,
                  from: tr.mapping.map(issue.from, 1),
                  to: tr.mapping.map(issue.to, -1),
                }))
                .filter(
                  (issue) =>
                    issue.from < issue.to &&
                    !editedRanges.some(
                      ([start, end]) => issue.from <= end && issue.to >= start
                    )
                );

              return DecorationSet.create(tr.doc, surviving);
            }

            return oldDecorations;
          },
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
      }),
    ];
  },
});
