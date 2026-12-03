import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BookPlus, Check, EyeOff, X } from "lucide-react";

export default function SuggestionPopover({
  issue,
  anchorRect,
  darkMode,
  onApply,
  onIgnore,
  onAddToDictionary,
  onClose,
}) {
  const popoverRef = useRef(null);
  const [position, setPosition] = useState({ top: 0, left: 0, ready: false });

  useLayoutEffect(() => {
    if (!issue || !anchorRect) return;

    const el = popoverRef.current;
    const width = el?.offsetWidth || 248;
    const height = el?.offsetHeight || 180;
    const margin = 12;

    const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
    const vh = typeof window !== "undefined" ? window.innerHeight : 768;

    let left = anchorRect.left;
    if (left + width + margin > vw) {
      left = Math.max(margin, vw - width - margin);
    }
    if (left < margin) left = margin;

    let top = anchorRect.bottom + 8;
    if (top + height + margin > vh && anchorRect.top - height - 8 > margin) {
      top = anchorRect.top - height - 8;
    }

    setPosition({ top, left, ready: true });
  }, [issue, anchorRect]);

  useEffect(() => {
    if (!issue) return undefined;

    const handlePointerDown = (e) => {
      if (popoverRef.current && popoverRef.current.contains(e.target)) {
        return;
      }
      if (e.target?.closest?.("[data-spell-id]")) {
        return;
      }
      onClose();
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [issue, onClose]);

  if (!issue || !anchorRect) return null;

  const suggestions = issue.suggestions || [];

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={`Spelling suggestions for ${issue.word}`}
      style={{
        position: "fixed",
        top: `${position.top}px`,
        left: `${position.left}px`,
        opacity: position.ready ? 1 : 0,
      }}
      className={`z-50 w-60 rounded-xl border shadow-2xl p-2.5 transition-opacity duration-100 ${
        darkMode
          ? "bg-[#18181b] border-gray-700/80 text-gray-100"
          : "bg-white border-gray-200 text-gray-900"
      }`}
    >
      <div
        className={`flex items-center justify-between gap-2 pb-2 mb-2 border-b ${
          darkMode ? "border-gray-800" : "border-gray-100"
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-red-500 shrink-0">
            Spelling
          </span>
          <span
            className={`text-xs line-through truncate ${
              darkMode ? "text-gray-400" : "text-gray-500"
            }`}
            title={issue.word}
          >
            {issue.word}
          </span>
        </div>
        <button
          type="button"
          aria-label="Close spelling suggestions"
          onClick={onClose}
          className={`p-1 rounded-md transition-colors ${
            darkMode
              ? "hover:bg-gray-800 text-gray-400"
              : "hover:bg-gray-100 text-gray-500"
          }`}
        >
          <X size={13} />
        </button>
      </div>

      {suggestions.length > 0 ? (
        <div className="flex flex-col gap-1 mb-2" role="listbox" aria-label="Correction suggestions">
          {suggestions.map((suggestion, index) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => onApply(issue, suggestion)}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm font-medium text-left transition-colors ${
                index === 0
                  ? darkMode
                    ? "bg-blue-600/20 text-blue-300 hover:bg-blue-600/30"
                    : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                  : darkMode
                    ? "text-gray-200 hover:bg-gray-800"
                    : "text-gray-800 hover:bg-gray-100"
              }`}
            >
              <span>{suggestion}</span>
              {index === 0 && <Check size={14} className="shrink-0 opacity-80" aria-hidden="true" />}
            </button>
          ))}
        </div>
      ) : (
        <p className={`text-xs px-1 py-2 mb-1 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
          No suggestions found
        </p>
      )}

      <div
        className={`flex items-center justify-between gap-1 pt-2 border-t text-xs ${
          darkMode ? "border-gray-800" : "border-gray-100"
        }`}
      >
        <button
          type="button"
          onClick={() => onIgnore(issue)}
          className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg font-medium transition-colors ${
            darkMode
              ? "text-gray-300 hover:bg-gray-800"
              : "text-gray-600 hover:bg-gray-100"
          }`}
        >
          <EyeOff size={13} aria-hidden="true" />
          <span>Ignore</span>
        </button>
        <button
          type="button"
          onClick={() => onAddToDictionary(issue)}
          className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg font-medium transition-colors ${
            darkMode
              ? "text-gray-300 hover:bg-gray-800"
              : "text-gray-600 hover:bg-gray-100"
          }`}
        >
          <BookPlus size={13} aria-hidden="true" />
          <span>Add word</span>
        </button>
      </div>
    </div>
  );
}
