import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Globe,
  Mail,
  Phone,
  Share2,
  Unlink,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  copyTextToClipboard,
  getFaviconMeta,
  getSafeHref,
  shareLinkUrl,
} from '@/lib/linkUtils';

function notifyToast(message) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-toast', { detail: message }));
  }
}

export default function LinkPreviewTooltip({
  linkData,
  anchorRect,
  darkMode,
  onUnlink,
  onClose,
  onTooltipEnter,
  onTooltipLeave,
}) {
  const tooltipRef = useRef(null);
  const copiedTimerRef = useRef(null);
  const [position, setPosition] = useState({ top: 0, left: 0, ready: false });
  const [copied, setCopied] = useState(false);
  const [faviconLoaded, setFaviconLoaded] = useState(false);
  const [faviconFailed, setFaviconFailed] = useState(false);

  const safeHref = useMemo(() => getSafeHref(linkData?.href || ''), [linkData?.href]);
  const faviconMeta = useMemo(() => getFaviconMeta(safeHref || ''), [safeHref]);

  useEffect(() => {
    setCopied(false);
    setFaviconLoaded(false);
    setFaviconFailed(false);
    if (copiedTimerRef.current) {
      clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = null;
    }
  }, [safeHref]);

  useEffect(
    () => () => {
      if (copiedTimerRef.current) {
        clearTimeout(copiedTimerRef.current);
      }
    },
    []
  );

  useLayoutEffect(() => {
    if (!safeHref || !anchorRect) return;

    const el = tooltipRef.current;
    const width = el?.offsetWidth || 320;
    const height = el?.offsetHeight || 42;
    const margin = 12;

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;

    let left = anchorRect.left;
    if (left + width + margin > vw) {
      left = Math.max(margin, vw - width - margin);
    }
    if (left < margin) left = margin;

    // Prefer above the link (matching standard link-preview placement), flip below if near top edge
    let top = anchorRect.top - height - 8;
    if (top < margin && anchorRect.bottom + height + 8 < vh) {
      top = anchorRect.bottom + 8;
    } else if (top < margin) {
      top = margin;
    }

    setPosition({ top, left, ready: true });
  }, [safeHref, anchorRect]);

  useEffect(() => {
    if (!safeHref) return undefined;

    const handlePointerDown = (e) => {
      if (tooltipRef.current && tooltipRef.current.contains(e.target)) {
        return;
      }
      if (e.target?.closest?.('a.rte-link, .rte-prose a')) {
        return;
      }
      onClose();
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [safeHref, onClose]);

  if (!safeHref || !anchorRect) return null;

  const handleOpen = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (typeof window !== 'undefined') {
      window.open(safeHref, '_blank', 'noopener,noreferrer');
    }
  };

  const handleCopy = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const ok = await copyTextToClipboard(safeHref);
    if (ok) {
      setCopied(true);
      notifyToast('Link copied to clipboard');
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 1600);
    } else {
      notifyToast('Unable to copy link');
    }
  };

  const handleShare = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const result = await shareLinkUrl({
      url: safeHref,
      title: linkData?.text || safeHref,
    });
    if (result.status === 'copied') {
      setCopied(true);
      notifyToast('Link copied to share');
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 1600);
    } else if (result.status === 'failed') {
      notifyToast('Unable to share link');
    }
  };

  const renderFallbackIcon = () => {
    if (faviconMeta.type === 'mailto') return <Mail size={12} aria-hidden="true" />;
    if (faviconMeta.type === 'tel') return <Phone size={12} aria-hidden="true" />;
    return <Globe size={12} aria-hidden="true" />;
  };

  const actionBtnClass = `w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
    darkMode
      ? 'text-gray-300 hover:text-white hover:bg-white/10'
      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
  }`;

  return (
    <div
      ref={tooltipRef}
      role="dialog"
      aria-label={`Link actions for ${safeHref}`}
      onMouseEnter={onTooltipEnter}
      onMouseLeave={onTooltipLeave}
      style={{
        position: 'fixed',
        top: `${position.top}px`,
        left: `${position.left}px`,
        opacity: position.ready ? 1 : 0,
      }}
      className={`z-50 max-w-[min(430px,calc(100vw-24px))] flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 rounded-full border shadow-2xl backdrop-blur-md transition-opacity duration-100 ${
        darkMode
          ? 'bg-[#202124]/95 border-gray-700/80 text-gray-100'
          : 'bg-white/95 border-gray-200 text-gray-900'
      }`}
    >
      <div
        className={`relative w-5 h-5 rounded-full flex items-center justify-center shrink-0 overflow-hidden ${
          darkMode ? 'bg-gray-800 text-gray-300' : 'bg-gray-100 text-gray-600'
        }`}
      >
        {(!faviconLoaded || faviconFailed || !faviconMeta.faviconUrl) && renderFallbackIcon()}
        {faviconMeta.faviconUrl && !faviconFailed && (
          <img
            src={faviconMeta.faviconUrl}
            alt=""
            width={16}
            height={16}
            referrerPolicy="no-referrer"
            onLoad={() => setFaviconLoaded(true)}
            onError={() => setFaviconFailed(true)}
            className={`w-4 h-4 rounded-full object-contain ${
              faviconLoaded ? 'opacity-100' : 'opacity-0 absolute'
            }`}
          />
        )}
      </div>

      <button
        type="button"
        onClick={handleOpen}
        title={safeHref}
        className={`flex-1 min-w-0 text-left text-xs font-medium truncate underline underline-offset-2 decoration-dotted transition-colors ${
          darkMode
            ? 'text-gray-200 hover:text-white'
            : 'text-gray-700 hover:text-gray-950'
        }`}
      >
        {safeHref}
      </button>

      <div className="flex items-center gap-0.5 shrink-0">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label="Open link in new tab"
              onClick={handleOpen}
              className={actionBtnClass}
            >
              <ArrowUpRight size={15} />
            </button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Open link</p>
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={copied ? 'Copied link' : 'Copy link'}
              onClick={handleCopy}
              className={`${actionBtnClass} ${
                copied ? 'text-emerald-500 hover:text-emerald-400' : ''
              }`}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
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
              onClick={handleShare}
              className={actionBtnClass}
            >
              <Share2 size={14} />
            </button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Share link</p>
          </TooltipContent>
        </Tooltip>

        {onUnlink && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="Remove link"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onUnlink(linkData);
                }}
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                  darkMode
                    ? 'text-gray-400 hover:text-red-400 hover:bg-red-500/15'
                    : 'text-gray-500 hover:text-red-600 hover:bg-red-50'
                }`}
              >
                <Unlink size={14} />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Remove link</p>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}
