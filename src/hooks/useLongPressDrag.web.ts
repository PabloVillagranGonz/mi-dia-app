// Mantener pulsado y arrastrar en vertical (web / PWA), con dedo o ratón.
// Con eventos del DOM: es la única forma de que Safari (iOS) deje de desplazar la página al
// levantar la tarjeta (touchmove no pasivo + preventDefault) sin perder el scroll normal.

import { useEffect, useLayoutEffect, useRef } from 'react';

import type { ContainerRef, DragCallbacks, LongPressDrag } from './useLongPressDrag';

const LONG_PRESS_MS = 350;
/** Si el dedo se mueve más que esto antes de tiempo, es scroll y no una pulsación larga. */
const TOLERANCE = 8;
/** Cerca del borde de la zona visible, la pantalla se desplaza sola. */
const EDGE = 80;
const MAX_SPEED = 12;

const ROW_PREFIX = 'arrastrar-';

function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
  }
  return null;
}

export function useLongPressDrag(container: ContainerRef, callbacks: DragCallbacks): LongPressDrag {
  const latest = useRef(callbacks);
  useLayoutEffect(() => {
    latest.current = callbacks;
  });

  useEffect(() => {
    const el = container.current as unknown as HTMLElement | null;
    if (!el) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;
    let active = false;
    let suppressClick = false;
    let start = { x: 0, y: 0 };
    let y = 0;
    let scroller: HTMLElement | null = null;
    let startScroll = 0;

    const emit = () => latest.current.onMove(y - start.y + (scroller ? scroller.scrollTop - startScroll : 0));

    const autoScroll = () => {
      if (!active) return;
      if (scroller) {
        const box = scroller.getBoundingClientRect();
        const up = box.top + EDGE - y;
        const down = y - (box.bottom - EDGE);
        const push = up > 0 ? -up : down > 0 ? down : 0;
        if (push) {
          const before = scroller.scrollTop;
          scroller.scrollTop += Math.max(-1, Math.min(1, push / EDGE)) * MAX_SPEED;
          if (scroller.scrollTop !== before) emit();
        }
      }
      frame = requestAnimationFrame(autoScroll);
    };

    const press = (target: EventTarget | null, x: number, py: number) => {
      clearTimeout(timer);
      suppressClick = false;
      const row = (target as Element | null)?.closest?.(`[id^="${ROW_PREFIX}"]`);
      if (!row || active) return;
      const id = row.id.slice(ROW_PREFIX.length);
      start = { x, y: py };
      y = py;
      timer = setTimeout(() => {
        if (!latest.current.canDrag(id)) return;
        active = true;
        suppressClick = true;
        scroller = scrollParent(el);
        startScroll = scroller?.scrollTop ?? 0;
        latest.current.onStart(id);
        frame = requestAnimationFrame(autoScroll);
      }, LONG_PRESS_MS);
    };

    /** true si se está arrastrando (y hay que frenar el comportamiento normal). */
    const move = (x: number, py: number): boolean => {
      if (active) {
        y = py;
        emit();
        return true;
      }
      if (Math.hypot(x - start.x, py - start.y) > TOLERANCE) clearTimeout(timer);
      return false;
    };

    const release = (cancelled: boolean): boolean => {
      clearTimeout(timer);
      if (!active) return false;
      active = false;
      cancelAnimationFrame(frame);
      latest.current.onEnd(cancelled);
      return true;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 1) release(true);
      else press(e.target, e.touches[0].clientX, e.touches[0].clientY);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (move(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault();
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (release(false)) e.preventDefault(); // sin clic después de soltar
    };
    const onTouchCancel = () => release(true);
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0) press(e.target, e.clientX, e.clientY);
    };
    const onMouseMove = (e: MouseEvent) => move(e.clientX, e.clientY);
    const onMouseUp = () => release(false);
    const onClick = (e: MouseEvent) => {
      if (!suppressClick) return;
      suppressClick = false;
      e.stopPropagation();
      e.preventDefault();
    };
    const onContextMenu = (e: Event) => {
      if (active) e.preventDefault(); // Android: menú al mantener pulsado
    };

    // touchmove no pasivo y puesto desde el principio: Safari ignora los que se añaden a mitad de un toque
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchcancel', onTouchCancel);
    el.addEventListener('mousedown', onMouseDown);
    el.addEventListener('click', onClick, true);
    el.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchCancel);
      el.removeEventListener('mousedown', onMouseDown);
      el.removeEventListener('click', onClick, true);
      el.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [container]);

  return {
    containerProps: {},
    rowProps: (id) => ({ id: ROW_PREFIX + id }),
    pressProps: () => ({}),
  };
}
