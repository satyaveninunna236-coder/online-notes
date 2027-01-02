import React, { useEffect, useRef } from 'react';

const END_PADDING_PX = 10;
const SCROLL_SPEED_PX_PER_SEC = 48;
const MIN_DURATION_SEC = 1.8;
const MAX_DURATION_SEC = 10;

/**
 * Renders a single-line sidebar title that truncates cleanly at rest and
 * smoothly translates horizontally to reveal the full text on hover/focus
 * when it overflows its container. Measures via ResizeObserver and updates
 * CSS custom properties directly on the DOM to avoid React re-renders.
 */
export default function MarqueeNoteTitle({ title = '', className = '' }) {
  const trackRef = useRef(null);
  const textRef = useRef(null);

  useEffect(() => {
    const trackEl = trackRef.current;
    const textEl = textRef.current;
    if (!trackEl || !textEl) return undefined;

    let rafId = null;

    const measureOverflow = () => {
      rafId = null;
      const availableWidth = trackEl.clientWidth;
      const fullWidth = textEl.scrollWidth;
      const overflowPx = Math.ceil(fullWidth - availableWidth);

      if (availableWidth > 0 && overflowPx > 1) {
        const travelPx = overflowPx + END_PADDING_PX;
        const durationSec = Math.min(
          MAX_DURATION_SEC,
          Math.max(MIN_DURATION_SEC, travelPx / SCROLL_SPEED_PX_PER_SEC)
        );
        trackEl.setAttribute('data-overflow', 'true');
        trackEl.style.setProperty('--marquee-distance', `-${travelPx}px`);
        trackEl.style.setProperty('--marquee-duration', `${durationSec.toFixed(2)}s`);
        textEl.setAttribute('title', title);
      } else {
        trackEl.setAttribute('data-overflow', 'false');
        trackEl.style.removeProperty('--marquee-distance');
        trackEl.style.removeProperty('--marquee-duration');
        textEl.removeAttribute('title');
      }
    };

    const scheduleMeasure = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(measureOverflow);
    };

    scheduleMeasure();

    let observer;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(scheduleMeasure);
      observer.observe(trackEl);
      observer.observe(textEl);
    } else {
      window.addEventListener('resize', scheduleMeasure);
    }

    let fontsActive = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (fontsActive) scheduleMeasure();
      });
    }

    return () => {
      fontsActive = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (observer) {
        observer.disconnect();
      } else {
        window.removeEventListener('resize', scheduleMeasure);
      }
    };
  }, [title]);

  return (
    <div ref={trackRef} data-overflow="false" className="sidebar-title-track flex-1 min-w-0">
      <h2 ref={textRef} className={`sidebar-title-marquee ${className}`}>
        {title}
      </h2>
    </div>
  );
}
