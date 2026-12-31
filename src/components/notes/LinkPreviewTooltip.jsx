import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  autoUpdate,
  flip,
  hide,
  limitShift,
  offset,
  shift,
  useFloating,
} from '@floating-ui/react-dom';
import {
  ArrowUpRight,
  Check,
  Copy,
  Globe,
  Mail,
  Phone,
  Share2,
  Unlink,
  WifiOff,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import {
  copyTextToClipboard,
  getDisplayUrl,
  getSafeHref,
  isHttpUrl,
  shareLinkUrl,
} from '@/lib/linkUtils';
import {
  buildFallbackPreview,
  fetchLinkPreviewMetadata,
  getCachedLinkPreviewSync,
  normalizePreviewKey,
} from '@/services/linkMetadata';

function notifyToast(message) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-toast', { detail: message }));
  }
}

function getFragmentRect(anchorEl, fragmentIndex) {
  if (!anchorEl || typeof anchorEl.getBoundingClientRect !== 'function') {
    return {
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      width: 0,
      height: 0,
    };
  }
  const rects = anchorEl.getClientRects?.();
  if (rects && rects.length > 0) {
    const idx =
      typeof fragmentIndex === 'number' && fragmentIndex >= 0 && fragmentIndex < rects.length
        ? fragmentIndex
        : 0;
    return rects[idx];
  }
  return anchorEl.getBoundingClientRect();
}

function getVisibleContainerBounds(containerEl) {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  if (!containerEl || typeof containerEl.getBoundingClientRect !== 'function') {
    return { left: 0, top: 0, right: vw, bottom: vh, width: vw, height: vh };
  }
  const rect = containerEl.getBoundingClientRect();
  const left = Math.max(0, rect.left);
  const top = Math.max(0, rect.top);
  const right = Math.min(vw, rect.right);
  const bottom = Math.min(vh, rect.bottom);
  return {
    left,
    top,
    right,
    bottom,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
  };
}

function getSmartPlacement(anchorEl, fragmentIndex, containerEl) {
  const rect = getFragmentRect(anchorEl, fragmentIndex);
  const bounds = getVisibleContainerBounds(containerEl);
  const anchorCenterX = rect.left + rect.width / 2;
  const relativeX = (anchorCenterX - bounds.left) / bounds.width;

  const isWideContainer = bounds.width >= 480;
  if (!isWideContainer) {
    return { placement: 'bottom', crossOffset: 0 };
  }

  // Left side -> anchor near start and nudge slightly right into open space
  if (relativeX < 0.34) {
    return { placement: 'bottom-start', crossOffset: 10 };
  }
  // Right side -> flip toward the left so card stays comfortably inside editor
  if (relativeX > 0.66) {
    return { placement: 'bottom-end', crossOffset: -10 };
  }
  // Middle -> centered on the hovered link
  return { placement: 'bottom', crossOffset: 0 };
}

export default function LinkPreviewTooltip({
  linkData,
  anchorEl,
  containerEl,
  darkMode,
  onUnlink,
  onClose,
  onTooltipEnter,
  onTooltipLeave,
  onFocusRestore,
}) {
  const cardInnerRef = useRef(null);
  const previewImgRef = useRef(null);
  const copiedTimerRef = useRef(null);
  const requestIdRef = useRef(0);
  const [copied, setCopied] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [faviconFailed, setFaviconFailed] = useState(false);
  const [previewState, setPreviewState] = useState(() => ({
    url: '',
    data: null,
    loading: false,
  }));

  const safeHref = useMemo(() => getSafeHref(linkData?.href || ''), [linkData?.href]);
  const isWebLink = useMemo(() => isHttpUrl(safeHref || ''), [safeHref]);
  const normalizedUrl = useMemo(() => normalizePreviewKey(safeHref || ''), [safeHref]);
  const displayUrl = useMemo(() => getDisplayUrl(safeHref || ''), [safeHref]);
  const fragmentIndex = linkData?.fragmentIndex ?? 0;

  const virtualReference = useMemo(() => {
    if (!anchorEl) return null;
    return {
      contextElement: anchorEl,
      getBoundingClientRect: () => getFragmentRect(anchorEl, fragmentIndex),
    };
  }, [anchorEl, fragmentIndex]);

  const { placement: preferredPlacement, crossOffset } = useMemo(() => {
    if (!anchorEl || typeof window === 'undefined') {
      return { placement: 'bottom', crossOffset: 0 };
    }
    return getSmartPlacement(anchorEl, fragmentIndex, containerEl);
  }, [anchorEl, fragmentIndex, containerEl]);

  const middleware = useMemo(() => {
    const boundary = containerEl || 'clippingAncestors';
    return [
      offset({ mainAxis: 10, crossAxis: crossOffset }),
      flip({
        padding: 12,
        fallbackAxisSideDirection: 'start',
        crossAxis: true,
        fallbackPlacements: ['top', 'top-start', 'top-end', 'bottom', 'bottom-start', 'bottom-end'],
      }),
      shift({
        padding: 12,
        limiter: limitShift({ offset: 6 }),
      }),
      hide({
        boundary,
        strategy: 'referenceHidden',
      }),
    ];
  }, [containerEl, crossOffset]);

  const { refs, floatingStyles, placement, middlewareData, isPositioned } = useFloating({
    elements: {
      reference: virtualReference,
    },
    placement: preferredPlacement,
    strategy: 'fixed',
    transform: true,
    whileElementsMounted: autoUpdate,
    middleware,
  });

  const referenceHidden = Boolean(middlewareData.hide?.referenceHidden);

  // Sync entrance animation cleanly once positioned
  useEffect(() => {
    if (!safeHref || !anchorEl) {
      setIsVisible(false);
      return undefined;
    }
    const frame = requestAnimationFrame(() => setIsVisible(true));
    return () => cancelAnimationFrame(frame);
  }, [safeHref, anchorEl]);

  // Auto-focus first action only when explicitly opened via keyboard shortcut
  useEffect(() => {
    if (!linkData?.focusCard || !isPositioned || !cardInnerRef.current) return;
    const firstInteractive = cardInnerRef.current.querySelector('a, button');
    firstInteractive?.focus?.();
  }, [linkData?.focusCard, isPositioned, safeHref]);

  // Reset transient media/copy state when link changes & fetch metadata safely with cancellation
  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    setCopied(false);
    setImageFailed(false);
    setImageLoaded(false);
    setFaviconFailed(false);
    if (copiedTimerRef.current) {
      clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = null;
    }

    if (!safeHref) {
      setPreviewState({ url: '', data: null, loading: false });
      return undefined;
    }

    const fallback = buildFallbackPreview(safeHref);
    if (!isWebLink || !normalizedUrl) {
      setPreviewState({ url: safeHref, data: fallback, loading: false });
      return undefined;
    }

    const syncCached = getCachedLinkPreviewSync(normalizedUrl);
    if (syncCached && syncCached.url === normalizedUrl) {
      setPreviewState({ url: normalizedUrl, data: syncCached, loading: false });
    } else {
      // Immediately clear previous URL's metadata while loading new URL
      setPreviewState({ url: normalizedUrl, data: null, loading: true });
    }

    const controller = new AbortController();
    let active = true;

    const applyIfLatest = (meta) => {
      if (!active || controller.signal.aborted || requestId !== requestIdRef.current) return;
      if (meta && meta.url === normalizedUrl) {
        setPreviewState({ url: normalizedUrl, data: meta, loading: false });
      } else {
        setPreviewState({ url: normalizedUrl, data: { ...fallback, url: normalizedUrl }, loading: false });
      }
    };

    fetchLinkPreviewMetadata(normalizedUrl, {
      signal: controller.signal,
      onUpdate: (fresh) => {
        applyIfLatest(fresh);
      },
    })
      .then((meta) => {
        applyIfLatest(meta);
      })
      .catch((err) => {
        if (!active || controller.signal.aborted || err?.name === 'AbortError') return;
        if (requestId !== requestIdRef.current) return;
        setPreviewState({ url: normalizedUrl, data: { ...fallback, url: normalizedUrl }, loading: false });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [safeHref, isWebLink, normalizedUrl]);

  // Reset media flags whenever background revalidation updates image/favicon URLs
  useEffect(() => {
    setImageFailed(false);
    const imgEl = previewImgRef.current;
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0 && imgEl.currentSrc === previewState.data?.image) {
      setImageLoaded(true);
    } else {
      setImageLoaded(false);
    }
  }, [previewState.data?.image]);

  useEffect(() => {
    setFaviconFailed(false);
  }, [previewState.data?.favicon]);

  useEffect(
    () => () => {
      if (copiedTimerRef.current) {
        clearTimeout(copiedTimerRef.current);
      }
    },
    []
  );

  // Close when reference scrolls completely outside the editor container
  useEffect(() => {
    if (referenceHidden && safeHref) {
      onClose?.();
    }
  }, [referenceHidden, safeHref, onClose]);

  // Outside click / Escape dismissal
  useEffect(() => {
    if (!safeHref) return undefined;

    const handlePointerDown = (e) => {
      const floatingEl = refs.floating.current;
      if (floatingEl && floatingEl.contains(e.target)) return;
      if (anchorEl && anchorEl.contains?.(e.target)) return;
      if (e.target?.closest?.('a.rte-link, .rte-prose a')) return;
      onClose?.();
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        const hadFocusInside = Boolean(refs.floating.current?.contains(document.activeElement));
        onClose?.();
        if (hadFocusInside) {
          onFocusRestore?.();
        }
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
  }, [safeHref, anchorEl, onClose, onFocusRestore, refs.floating]);

  if (!safeHref || !anchorEl || typeof document === 'undefined') return null;

  const fallbackData = buildFallbackPreview(safeHref);
  const expectedKey = isWebLink && normalizedUrl ? normalizedUrl : safeHref;
  const hasMatchingData =
    Boolean(previewState.data) &&
    previewState.url === expectedKey &&
    (!isWebLink || previewState.data.url === normalizedUrl);
  const preview = hasMatchingData ? previewState.data : fallbackData;
  const isLoading = isWebLink && (previewState.url !== normalizedUrl || previewState.loading);

  const showThumbnailImage = Boolean(preview.image && !imageFailed);
  const showFaviconImage = Boolean(preview.favicon && !faviconFailed && isWebLink);

  const stopOnly = (e) => {
    e.stopPropagation();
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
      title: preview.title || linkData?.text || safeHref,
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

  const renderFallbackIcon = (size = 13) => {
    if (preview.type === 'mailto') return <Mail size={size} aria-hidden="true" />;
    if (preview.type === 'tel') return <Phone size={size} aria-hidden="true" />;
    return <Globe size={size} aria-hidden="true" />;
  };

  const isTopPlacement = placement.startsWith('top');
  const displayTitle =
    preview.hasMetadata && preview.title
      ? preview.title
      : linkData?.text?.trim() && linkData.text.trim() !== safeHref
        ? linkData.text.trim()
        : preview.title || preview.domain || safeHref;

  const metaUrlLabel = preview.type === 'mailto' || preview.type === 'tel'
    ? preview.domain
    : displayUrl || preview.domain;

  const actionBaseClass = `inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-2 rounded-lg text-[11px] sm:text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
    darkMode
      ? 'text-zinc-300 hover:text-white hover:bg-white/[0.08]'
      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
  }`;

  const cardNode = (
    <div
      ref={refs.setFloating}
      style={{
        ...floatingStyles,
        visibility: isPositioned && !referenceHidden ? 'visible' : 'hidden',
        zIndex: 60,
      }}
      onMouseEnter={onTooltipEnter}
      onMouseLeave={onTooltipLeave}
      onMouseDown={stopOnly}
      role={linkData?.pinned ? 'dialog' : 'region'}
      aria-modal={linkData?.pinned ? 'false' : undefined}
      aria-label={`Link preview for ${preview.domain || safeHref}`}
    >
      {/* Invisible hover bridge across the 10px gap so diagonal mouse moves don't dismiss the card */}
      <div
        aria-hidden="true"
        className={`absolute left-0 right-0 h-3 ${isTopPlacement ? '-bottom-3' : '-top-3'}`}
      />

      <div
        ref={cardInnerRef}
        className={`w-[min(384px,calc(100vw-24px))] rounded-2xl border overflow-hidden transition-all duration-150 ease-out motion-reduce:transition-none motion-reduce:transform-none ${
          isVisible && isPositioned
            ? 'opacity-100 translate-y-0 scale-100'
            : `opacity-0 scale-[0.98] ${isTopPlacement ? 'translate-y-1' : '-translate-y-1'}`
        } ${
          darkMode
            ? 'bg-[#18181b]/95 border-zinc-700/80 text-zinc-100 shadow-[0_18px_42px_-10px_rgba(0,0,0,0.65),0_4px_12px_-4px_rgba(0,0,0,0.4)] backdrop-blur-md'
            : 'bg-white/98 border-gray-200/90 text-gray-900 shadow-[0_14px_38px_-10px_rgba(15,23,42,0.18),0_2px_10px_-2px_rgba(15,23,42,0.08)] backdrop-blur-md'
        }`}
      >
        {/* Main clickable preview body */}
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-busy={isLoading}
          onClick={stopOnly}
          className={`group block transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
            darkMode ? 'hover:bg-white/[0.03]' : 'hover:bg-gray-50/80'
          }`}
        >
          {/* Large preview banner image (3x taller than original 82px thumbnail) */}
          {isLoading ? (
            <div
              aria-hidden="true"
              className={`relative w-full h-[210px] sm:h-[240px] border-b overflow-hidden ${
                darkMode
                  ? 'bg-zinc-900 border-zinc-700/70'
                  : 'bg-gray-100/80 border-gray-200/70'
              }`}
            >
              <Skeleton
                className={`w-full h-full rounded-none motion-reduce:animate-none ${
                  darkMode ? 'bg-zinc-800/90' : 'bg-gray-200/80'
                }`}
              />
            </div>
          ) : showThumbnailImage ? (
            <div
              className={`relative w-full h-[210px] sm:h-[240px] overflow-hidden border-b flex items-center justify-center ${
                darkMode
                  ? 'bg-zinc-900 border-zinc-700/70'
                  : 'bg-gray-50 border-gray-200/80'
              }`}
            >
              {!imageLoaded && (
                <Skeleton
                  aria-hidden="true"
                  className={`absolute inset-0 w-full h-full rounded-none motion-reduce:animate-none ${
                    darkMode ? 'bg-zinc-800/90' : 'bg-gray-200/80'
                  }`}
                />
              )}
              <img
                ref={previewImgRef}
                src={preview.image}
                alt={displayTitle || preview.domain || ''}
                decoding="async"
                referrerPolicy="no-referrer"
                onLoad={() => setImageLoaded(true)}
                onError={() => {
                  setImageLoaded(false);
                  setImageFailed(true);
                }}
                className={`${
                  preview.imageKind === 'icon'
                    ? 'relative w-32 h-32 sm:w-36 sm:h-36 object-contain transition-all duration-200 group-hover:scale-[1.04] motion-reduce:transform-none'
                    : 'relative w-full h-full object-cover transition-all duration-200 group-hover:scale-[1.03] motion-reduce:transform-none'
                } ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
              />
            </div>
          ) : null}

          {/* Metadata content */}
          <div className="p-3.5 min-w-0">
            {isLoading ? (
              <div aria-hidden="true" className="space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton
                    className={`w-4 h-4 rounded-sm shrink-0 motion-reduce:animate-none ${
                      darkMode ? 'bg-zinc-800' : 'bg-gray-200/90'
                    }`}
                  />
                  <Skeleton
                    className={`h-3 w-40 max-w-[70%] rounded-md motion-reduce:animate-none ${
                      darkMode ? 'bg-zinc-800' : 'bg-gray-200/90'
                    }`}
                  />
                </div>
                <Skeleton
                  className={`h-4 w-4/5 rounded-md motion-reduce:animate-none ${
                    darkMode ? 'bg-zinc-800' : 'bg-gray-200/90'
                  }`}
                />
                <div className="space-y-1.5 pt-0.5">
                  <Skeleton
                    className={`h-3 w-full rounded-md motion-reduce:animate-none ${
                      darkMode ? 'bg-zinc-800/80' : 'bg-gray-200/70'
                    }`}
                  />
                  <Skeleton
                    className={`h-3 w-2/3 rounded-md motion-reduce:animate-none ${
                      darkMode ? 'bg-zinc-800/80' : 'bg-gray-200/70'
                    }`}
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1.5 min-w-0 mb-1">
                  <span
                    className={`w-4 h-4 rounded-sm flex items-center justify-center shrink-0 overflow-hidden ${
                      darkMode ? 'text-zinc-400' : 'text-gray-400'
                    }`}
                  >
                    {showFaviconImage ? (
                      <img
                        src={preview.favicon}
                        alt=""
                        width={14}
                        height={14}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() => setFaviconFailed(true)}
                        className="w-3.5 h-3.5 rounded-xs object-contain"
                      />
                    ) : (
                      renderFallbackIcon(13)
                    )}
                  </span>

                  <span
                    title={safeHref}
                    className={`text-[11.5px] font-medium truncate ${
                      darkMode ? 'text-zinc-400' : 'text-gray-500'
                    }`}
                  >
                    {metaUrlLabel}
                  </span>

                  {preview.stale && (
                    <span
                      title="Loaded from offline cache"
                      className={`inline-flex items-center gap-0.5 shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${
                        darkMode
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      <WifiOff size={9} aria-hidden="true" />
                      <span>Cached</span>
                    </span>
                  )}
                </div>

                <p
                  className={`text-[14px] font-semibold leading-snug line-clamp-2 break-words transition-colors ${
                    darkMode
                      ? 'text-zinc-100 group-hover:text-blue-300'
                      : 'text-gray-900 group-hover:text-blue-700'
                  }`}
                >
                  {displayTitle}
                </p>

                {preview.description ? (
                  <p
                    className={`mt-1 text-[12px] leading-[1.45] line-clamp-2 break-words ${
                      darkMode ? 'text-zinc-400' : 'text-gray-500'
                    }`}
                  >
                    {preview.description}
                  </p>
                ) : (
                  !preview.hasMetadata && (
                    <p
                      className={`mt-1 text-[11.5px] leading-[1.4] truncate ${
                        darkMode ? 'text-zinc-500' : 'text-gray-400'
                      }`}
                    >
                      {safeHref}
                    </p>
                  )
                )}
              </>
            )}
          </div>
        </a>

        {/* Bottom action bar matching reference layout + Open link */}
        <div
          className={`flex items-center justify-around gap-0.5 px-1.5 py-1 border-t ${
            darkMode ? 'border-zinc-800 bg-zinc-900/50' : 'border-gray-100 bg-gray-50/40'
          }`}
        >
          <button
            type="button"
            aria-label={copied ? 'Link copied' : 'Copy link'}
            onClick={handleCopy}
            className={`${actionBaseClass} ${
              copied
                ? darkMode
                  ? 'text-emerald-400 hover:text-emerald-300'
                  : 'text-emerald-600 hover:text-emerald-700'
                : ''
            }`}
          >
            {copied ? <Check size={14} className="shrink-0" aria-hidden="true" /> : <Copy size={14} className="shrink-0" aria-hidden="true" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            aria-label="Share link"
            onClick={handleShare}
            className={actionBaseClass}
          >
            <Share2 size={14} className="shrink-0" aria-hidden="true" />
            <span>Share</span>
          </button>

          <a
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open link in new tab"
            onClick={stopOnly}
            className={actionBaseClass}
          >
            <ArrowUpRight size={14} className="shrink-0" aria-hidden="true" />
            <span>Open</span>
          </a>

          {onUnlink && (
            <button
              type="button"
              aria-label="Remove link"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onUnlink(linkData);
              }}
              className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-2 rounded-lg text-[11px] sm:text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
                darkMode
                  ? 'text-zinc-400 hover:text-red-400 hover:bg-red-500/15'
                  : 'text-gray-600 hover:text-red-600 hover:bg-red-50'
              }`}
            >
              <Unlink size={14} className="shrink-0" aria-hidden="true" />
              <span>Link break</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(cardNode, document.body);
}
