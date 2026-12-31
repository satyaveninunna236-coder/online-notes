import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Link as LinkIcon,
  Share2,
  Unlink,
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  buildLinkHtml,
  copyTextToClipboard,
  getSafeHref,
  shareLinkUrl,
} from '@/lib/linkUtils';

function notifyToast(message) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-toast', { detail: message }));
  }
}

export default function LinkPopoverControl({
  editor,
  darkMode,
  menuContentClass,
  saveCurrentSelection,
  savedSelectionRef,
}) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('');
  const [hasSelection, setHasSelection] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef(null);

  useEffect(
    () => () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    },
    []
  );

  const hasValidEditor = editor && !editor.isDestroyed;
  const isLinkActive = hasValidEditor ? editor.isActive('link') : false;
  const currentLinkHref = hasValidEditor ? editor.getAttributes('link').href || '' : '';
  const activeSafeHref = getSafeHref(currentLinkHref) || getSafeHref(linkUrl);

  const openLinkPopover = useCallback(() => {
    if (!editor || editor.isDestroyed) return;
    const { from, to } = editor.state.selection;
    if (savedSelectionRef) {
      savedSelectionRef.current = { from, to };
    } else if (saveCurrentSelection) {
      saveCurrentSelection();
    }
    const selectionNotEmpty = from !== to;
    setHasSelection(selectionNotEmpty);
    setLinkUrl(editor.getAttributes('link').href || '');
    setLinkText('');
    setLinkError('');
    setCopied(false);
  }, [editor, saveCurrentSelection, savedSelectionRef]);

  const applyLink = useCallback(() => {
    if (!editor || editor.isDestroyed) return;
    const safeHref = getSafeHref(linkUrl);
    if (!safeHref) {
      setLinkError('Enter a valid URL (e.g. https://example.com)');
      return;
    }

    const saved = savedSelectionRef?.current;
    const selection = saved || {
      from: editor.state.selection.from,
      to: editor.state.selection.to,
    };
    const isEmpty = selection.from === selection.to;

    if (isEmpty && !isLinkActive) {
      const html = buildLinkHtml(safeHref, linkText);
      editor
        .chain()
        .focus()
        .setTextSelection(selection)
        .insertContent(`${html} `)
        .run();
    } else if (isEmpty && isLinkActive) {
      const oldHref = editor.getAttributes('link').href || '';
      editor.chain().setTextSelection(selection).extendMarkRange('link').run();
      const { from: rangeFrom, to: rangeTo } = editor.state.selection;
      const existingText = editor.state.doc.textBetween(rangeFrom, rangeTo, '').trim();
      const normalize = (u) => (getSafeHref(u) || u.trim()).replace(/\/+$/, '').toLowerCase();
      if (
        existingText &&
        oldHref &&
        normalize(existingText) === normalize(oldHref) &&
        normalize(oldHref) !== normalize(safeHref)
      ) {
        const html = buildLinkHtml(safeHref, linkText || safeHref);
        editor.chain().focus().insertContentAt({ from: rangeFrom, to: rangeTo }, html).run();
      } else {
        editor.chain().focus().setTextSelection({ from: rangeFrom, to: rangeTo }).setLink({ href: safeHref }).run();
      }
    } else {
      editor
        .chain()
        .focus()
        .setTextSelection(selection)
        .extendMarkRange('link')
        .setLink({ href: safeHref })
        .run();
    }

    setLinkOpen(false);
    setLinkError('');
    setLinkText('');
  }, [editor, isLinkActive, linkText, linkUrl, savedSelectionRef]);

  const removeLink = useCallback(() => {
    if (!editor || editor.isDestroyed) return;
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    setLinkOpen(false);
  }, [editor]);

  const copyLink = useCallback(async () => {
    const safeHref = getSafeHref(currentLinkHref);
    if (!safeHref) return;
    const ok = await copyTextToClipboard(safeHref);
    if (ok) {
      setCopied(true);
      notifyToast('Link copied to clipboard');
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 1600);
    }
  }, [currentLinkHref]);

  const shareLink = useCallback(async () => {
    const safeHref = getSafeHref(currentLinkHref);
    if (!safeHref) return;
    const res = await shareLinkUrl({ url: safeHref, title: safeHref });
    if (res.status === 'copied') {
      setCopied(true);
      notifyToast('Link copied to share');
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 1600);
    }
  }, [currentLinkHref]);

  const triggerClass = `w-9 h-9 flex items-center justify-center rounded-2xl transition-all duration-150 active:scale-95 ${
    isLinkActive
      ? 'bg-blue-600 text-white'
      : darkMode
        ? 'hover:bg-gray-700 text-gray-400'
        : 'hover:bg-gray-200 text-gray-600'
  }`;

  return (
    <Popover
      open={linkOpen}
      onOpenChange={(open) => {
        setLinkOpen(open);
        if (open) openLinkPopover();
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={isLinkActive ? 'Edit link' : 'Insert link'}
              aria-pressed={isLinkActive}
              onPointerDown={saveCurrentSelection}
              className={triggerClass}
            >
              <LinkIcon size={16} />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>
          <p>{isLinkActive ? 'Edit link' : 'Insert link'}</p>
        </TooltipContent>
      </Tooltip>

      <PopoverContent
        align="start"
        className={`w-72 p-3 ${menuContentClass} border`}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          editor?.commands.focus();
        }}
      >
        <p className={`text-xs font-medium mb-2 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
          {isLinkActive ? 'Edit link' : 'Insert link'}
        </p>

        <input
          type="url"
          value={linkUrl}
          onChange={(e) => {
            setLinkUrl(e.target.value);
            setLinkError('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              applyLink();
            }
          }}
          placeholder="https://example.com"
          className={`w-full px-3 py-2 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
            darkMode
              ? 'bg-gray-900 border-gray-700 text-white placeholder-gray-500'
              : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
          }`}
          autoFocus
        />

        {!hasSelection && !isLinkActive && (
          <input
            type="text"
            value={linkText}
            onChange={(e) => setLinkText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyLink();
              }
            }}
            placeholder="Display text (optional)"
            className={`w-full mt-2 px-3 py-2 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
              darkMode
                ? 'bg-gray-900 border-gray-700 text-white placeholder-gray-500'
                : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
            }`}
          />
        )}

        {linkError && <p className="mt-1.5 text-xs text-red-500">{linkError}</p>}

        {isLinkActive && currentLinkHref && (
          <p
            className={`mt-2 text-xs truncate ${darkMode ? 'text-blue-400' : 'text-blue-600'}`}
            title={currentLinkHref}
          >
            Active: {currentLinkHref}
          </p>
        )}

        <div className="mt-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={applyLink}
            className="flex-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            {isLinkActive ? 'Update' : 'Apply'}
          </button>

          {isLinkActive && (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  {activeSafeHref ? (
                    <a
                      href={activeSafeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Open link"
                      onClick={(e) => e.stopPropagation()}
                      className={`p-1.5 rounded-lg inline-flex items-center justify-center ${
                        darkMode
                          ? 'hover:bg-gray-800 text-gray-300'
                          : 'hover:bg-gray-100 text-gray-600'
                      }`}
                    >
                      <ArrowUpRight size={16} />
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      aria-label="Open link"
                      className="p-1.5 rounded-lg opacity-40 pointer-events-none"
                    >
                      <ArrowUpRight size={16} />
                    </button>
                  )}
                </TooltipTrigger>
                <TooltipContent>
                  <p>Open link</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={copied ? 'Copied!' : 'Copy link'}
                    onClick={copyLink}
                    className={`p-1.5 rounded-lg ${
                      copied
                        ? 'text-emerald-500'
                        : darkMode
                          ? 'hover:bg-gray-800 text-gray-300'
                          : 'hover:bg-gray-100 text-gray-600'
                    }`}
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{copied ? 'Copied!' : 'Copy link'}</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label="Share link"
                    onClick={shareLink}
                    className={`p-1.5 rounded-lg ${
                      darkMode ? 'hover:bg-gray-800 text-gray-300' : 'hover:bg-gray-100 text-gray-600'
                    }`}
                  >
                    <Share2 size={16} />
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Share link</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label="Remove link"
                    onClick={removeLink}
                    className={`p-1.5 rounded-lg ${
                      darkMode
                        ? 'hover:bg-gray-800 text-red-400'
                        : 'hover:bg-gray-100 text-red-600'
                    }`}
                  >
                    <Unlink size={16} />
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Remove link</p>
                </TooltipContent>
              </Tooltip>
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
