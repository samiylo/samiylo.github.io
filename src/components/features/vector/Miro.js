import React, { useEffect, useRef, useState } from 'react';
import './Miro.css';

const MAX_PX_PER_UNIT = 16;
const KEY_ZOOM = 1.12;

const readContentBox = (svg) => {
  const viewBox = svg.getAttribute('viewBox');
  if (viewBox) {
    const parts = viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0) {
      return { x: parts[0], y: parts[1], w: parts[2], h: parts[3] };
    }
  }
  const w = parseFloat(svg.getAttribute('width'));
  const h = parseFloat(svg.getAttribute('height'));
  if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
    return { x: 0, y: 0, w, h };
  }
  return null;
};

const containedView = (rect, content) => {
  const viewportAspect = rect.width / rect.height;
  const contentAspect = content.w / content.h;
  let w;
  let h;
  if (viewportAspect > contentAspect) {
    h = content.h;
    w = content.h * viewportAspect;
  } else {
    w = content.w;
    h = content.w / viewportAspect;
  }
  w *= 1.04;
  h *= 1.04;
  return {
    x: content.x + (content.w - w) / 2,
    y: content.y + (content.h - h) / 2,
    w,
    h,
  };
};

const formatZoom = (pxPerUnit) => {
  const pct = pxPerUnit * 100;
  if (pct >= 100) return `${Math.round(pct)}%`;
  return `${pct.toFixed(1)}%`;
};

const wheelPixelDelta = (event) => {
  if (event.deltaMode === 1) return event.deltaY * 16;
  if (event.deltaMode === 2) return event.deltaY * 400;
  return event.deltaY;
};

export const Miro = ({ src = '/digital-architecture.svg', alt = 'Digital Architecture Diagram' }) => {
  const viewportRef = useRef(null);
  const stageRef = useRef(null);
  const viewRef = useRef(null);
  const pointersRef = useRef(new Map());
  const pinchRef = useRef(null);
  const pointerRef = useRef(null);
  const labelRef = useRef('');
  const rafRef = useRef(0);
  const [status, setStatus] = useState('loading');
  const [zoomLabel, setZoomLabel] = useState('—');
  const [isPanning, setIsPanning] = useState(false);

  const applyView = () => {
    const svg = stageRef.current?.querySelector('svg');
    const viewport = viewportRef.current;
    const view = viewRef.current;
    if (!svg || !viewport || !view) return;
    svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
    const rect = viewport.getBoundingClientRect();
    if (rect.width <= 0) return;
    const label = formatZoom(rect.width / view.w);
    if (label !== labelRef.current) {
      labelRef.current = label;
      setZoomLabel(label);
    }
  };

  const scheduleApply = () => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      applyView();
    });
  };

  const fit = () => {
    const viewport = viewportRef.current;
    const view = viewRef.current;
    if (!viewport || !view) return;
    const rect = viewport.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const next = containedView(rect, view.content);
    view.x = next.x;
    view.y = next.y;
    view.w = next.w;
    view.h = next.h;
    scheduleApply();
  };

  const zoomAt = (clientX, clientY, factor) => {
    const viewport = viewportRef.current;
    const view = viewRef.current;
    if (!viewport || !view || !Number.isFinite(factor) || factor <= 0) return;
    const rect = viewport.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = (clientX - rect.left) / rect.width;
    const py = (clientY - rect.top) / rect.height;
    const worldX = view.x + px * view.w;
    const worldY = view.y + py * view.h;
    const fitView = containedView(rect, view.content);
    const minW = rect.width / MAX_PX_PER_UNIT;
    const nextW = Math.min(fitView.w, Math.max(minW, view.w / factor));
    const nextH = nextW * (rect.height / rect.width);

    view.w = nextW;
    view.h = nextH;
    view.x = worldX - px * nextW;
    view.y = worldY - py * nextH;
    scheduleApply();
  };

  const zoomAtPointer = (factor) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const pointer = pointerRef.current;
    const inside = pointer
      && pointer.x >= rect.left
      && pointer.x <= rect.right
      && pointer.y >= rect.top
      && pointer.y <= rect.bottom;
    const origin = inside
      ? pointer
      : { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    zoomAt(origin.x, origin.y, factor);
  };

  const panByPixels = (dx, dy) => {
    const viewport = viewportRef.current;
    const view = viewRef.current;
    if (!viewport || !view) return;
    const rect = viewport.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    view.x += (dx / rect.width) * view.w;
    view.y += (dy / rect.height) * view.h;
    scheduleApply();
  };

  const actualSize = () => {
    const viewport = viewportRef.current;
    const view = viewRef.current;
    if (!viewport || !view) return;
    const rect = viewport.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const current = rect.width / view.w;
    zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 1 / current);
  };

  useEffect(() => {
    const viewport = viewportRef.current;
    const stage = stageRef.current;
    if (!viewport || !stage) return undefined;

    const controller = new AbortController();
    setStatus('loading');
    viewRef.current = null;

    fetch(src, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load diagram (${response.status})`);
        return response.text();
      })
      .then((text) => {
        if (controller.signal.aborted) return;
        const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
        const svg = doc.querySelector('svg');
        const content = svg && readContentBox(svg);
        if (!svg || !content) throw new Error('This file is not a readable SVG.');

        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', alt);
        svg.setAttribute('width', '100%');
        svg.setAttribute('height', '100%');
        svg.setAttribute('preserveAspectRatio', 'none');
        stage.replaceChildren(svg);

        const rect = viewport.getBoundingClientRect();
        const next = rect.width > 0 && rect.height > 0
          ? containedView(rect, content)
          : { x: content.x, y: content.y, w: content.w, h: content.h };
        viewRef.current = { ...next, content };
        applyView();
        setStatus('ready');
        viewport.focus();
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setStatus(error.message || 'Could not load diagram.');
      });

    return () => controller.abort();
  }, [src, alt]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return undefined;

    const onWheel = (event) => {
      if (!viewRef.current) return;
      event.preventDefault();
      const pinch = event.ctrlKey || event.metaKey;
      if (event.shiftKey && !pinch) {
        panByPixels(event.deltaX, event.deltaY);
        return;
      }
      const pixelDelta = wheelPixelDelta(event);
      const gain = pinch ? 0.01 : 0.0016;
      const factor = Math.exp(-pixelDelta * gain);
      zoomAt(event.clientX, event.clientY, factor);
    };

    const stopGesture = (event) => event.preventDefault();

    const onKeyDown = (event) => {
      if (!viewRef.current) return;
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || event.target?.isContentEditable) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const rect = viewport.getBoundingClientRect();
      const step = event.shiftKey ? 0.4 : 0.12;
      switch (event.key) {
        case '+':
        case '=':
          zoomAtPointer(KEY_ZOOM);
          break;
        case '-':
        case '_':
          zoomAtPointer(1 / KEY_ZOOM);
          break;
        case '0':
          fit();
          break;
        case '1':
          actualSize();
          break;
        case 'ArrowLeft':
          panByPixels(-rect.width * step, 0);
          break;
        case 'ArrowRight':
          panByPixels(rect.width * step, 0);
          break;
        case 'ArrowUp':
          panByPixels(0, -rect.height * step);
          break;
        case 'ArrowDown':
          panByPixels(0, rect.height * step);
          break;
        default:
          return;
      }
      event.preventDefault();
    };

    const observer = new ResizeObserver(() => {
      const view = viewRef.current;
      if (!view) return;
      const rect = viewport.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const pxPerUnit = rect.width / view.w;
      const cx = view.x + view.w / 2;
      const cy = view.y + view.h / 2;
      const fitView = containedView(rect, view.content);
      const minW = rect.width / MAX_PX_PER_UNIT;
      const nextW = Math.min(fitView.w, Math.max(minW, rect.width / pxPerUnit));
      view.w = nextW;
      view.h = nextW * (rect.height / rect.width);
      view.x = cx - view.w / 2;
      view.y = cy - view.h / 2;
      scheduleApply();
    });

    viewport.addEventListener('wheel', onWheel, { passive: false });
    document.addEventListener('gesturestart', stopGesture, { passive: false });
    document.addEventListener('gesturechange', stopGesture, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    observer.observe(viewport);

    return () => {
      viewport.removeEventListener('wheel', onWheel);
      document.removeEventListener('gesturestart', stopGesture);
      document.removeEventListener('gesturechange', stopGesture);
      window.removeEventListener('keydown', onKeyDown);
      observer.disconnect();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const onPointerDown = (event) => {
    if (!viewRef.current) return;
    if (event.target.closest('.miro-controls')) return;
    if (event.pointerType === 'mouse' && event.button !== 0 && event.button !== 1) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    pointerRef.current = { x: event.clientX, y: event.clientY };
    if (pointersRef.current.size === 1) setIsPanning(true);
    if (pointersRef.current.size === 2) {
      pinchRef.current = measurePinch(pointersRef.current);
    }
  };

  const onPointerMove = (event) => {
    pointerRef.current = { x: event.clientX, y: event.clientY };
    const pointers = pointersRef.current;
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 1) {
      panByPixels(previous.x - event.clientX, previous.y - event.clientY);
      return;
    }

    if (pointers.size !== 2 || !pinchRef.current) return;
    const next = measurePinch(pointers);
    const prev = pinchRef.current;
    if (!next || !prev) return;
    panByPixels(prev.midX - next.midX, prev.midY - next.midY);
    if (prev.dist > 0 && next.dist > 0) {
      zoomAt(next.midX, next.midY, next.dist / prev.dist);
    }
    pinchRef.current = next;
  };

  const endPointer = (event) => {
    const pointers = pointersRef.current;
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (pointers.size < 2) pinchRef.current = null;
    if (pointers.size === 0) setIsPanning(false);
  };

  const onDoubleClick = (event) => {
    if (!viewRef.current || event.target.closest('.miro-controls')) return;
    const factor = event.shiftKey ? 1 / 2 : 2;
    zoomAt(event.clientX, event.clientY, factor);
  };

  return (
    <div
      ref={viewportRef}
      className={`miro-viewport${isPanning ? ' is-panning' : ''}`}
      tabIndex={0}
      role="application"
      aria-label="Diagram viewer. Drag to pan. Scroll or pinch to zoom toward the pointer. Shift plus scroll pans. Arrow keys pan. Plus and minus zoom. Zero fits the diagram. One is actual size."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onDoubleClick={onDoubleClick}
      onPointerLeave={() => {
        pointerRef.current = null;
      }}
    >
      <div ref={stageRef} className="miro-stage" />
      {status === 'loading' && <div className="miro-status">Loading diagram…</div>}
      {status !== 'loading' && status !== 'ready' && <div className="miro-status">{status}</div>}
      {/* <div className="miro-controls">
        <button type="button" aria-label="Zoom out" title="Zoom out (−)" onClick={() => zoomAtPointer(1 / KEY_ZOOM)}>
          −
        </button>
        <span className="miro-zoom-label" aria-hidden="true">{zoomLabel}</span>
        <button type="button" aria-label="Zoom in" title="Zoom in (+)" onClick={() => zoomAtPointer(KEY_ZOOM)}>
          +
        </button>
        <span className="miro-controls-rule" />
        <button type="button" title="Fit to screen (0)" onClick={fit}>
          Fit
        </button>
        <button type="button" title="Actual size (1)" onClick={actualSize}>
          1:1
        </button>
        <span className="miro-hint">Drag to pan · Scroll or pinch to zoom · Shift+scroll pans</span>
      </div> */}
    </div>
  );
};

const measurePinch = (pointers) => {
  const points = [...pointers.values()];
  if (points.length < 2) return null;
  const [a, b] = points;
  return {
    dist: Math.hypot(b.x - a.x, b.y - a.y),
    midX: (a.x + b.x) / 2,
    midY: (a.y + b.y) / 2,
  };
};
