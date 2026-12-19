import { useEffect, useLayoutEffect, useRef } from 'react';
import type { FontMeta } from '../fontCatalog';

const SLOT = 56;
const ITEM_H = 44;

type Props = {
  fonts: FontMeta[];
  value: string;
  onChange: (id: string) => void;
};

export function FontWheel({ fonts, value, onChange }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const rotorRef = useRef<HTMLDivElement>(null);
  const posRef = useRef(0);
  const indexRef = useRef(-1);
  const dragRef = useRef<{ y: number; t: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const velRef = useRef(0);
  const rafRef = useRef(0);
  const busyRef = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const fontsRef = useRef(fonts);
  fontsRef.current = fonts;

  function count(): number {
    return Math.max(fontsRef.current.length, 1);
  }

  function wrap(delta: number): number {
    const n = count();
    return delta - n * Math.round(delta / n);
  }

  function paint() {
    const rotor = rotorRef.current;
    if (!rotor) return;
    const n = rotor.children.length;
    if (!n) return;
    const step = (2 * Math.PI) / n;
    const reach = SLOT / Math.sin(step);
    const pos = posRef.current;
    for (let i = 0; i < n; i += 1) {
      const delta = wrap(i - pos);
      const rad = delta * step;
      const y = Math.sin(rad) * reach;
      const tilt = (delta * 360) / n;
      const face = rotor.children[i] as HTMLElement;
      const distance = Math.abs(delta);
      const onDrum = Math.abs(tilt) < 72 && distance < n / 2;
      face.style.transform = `translateY(${y}px) rotateX(${tilt}deg)`;
      face.style.opacity = onDrum ? String(Math.max(0.2, Math.cos(rad))) : '0';
      face.style.visibility = onDrum ? 'visible' : 'hidden';
    }
  }

  function centerIndex(pos: number): number {
    const n = count();
    return ((Math.round(pos) % n) + n) % n;
  }

  function publish(index: number) {
    const list = fontsRef.current;
    if (!list.length || index === indexRef.current) return;
    indexRef.current = index;
    rootRef.current?.setAttribute('data-center', list[index].id);
    onChangeRef.current(list[index].id);
  }

  function mark(spinning: boolean) {
    rootRef.current?.setAttribute('data-spinning', spinning ? '1' : '0');
  }

  function stop() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    busyRef.current = false;
  }

  function settle(target: number) {
    stop();
    busyRef.current = true;
    mark(true);
    const from = posRef.current;
    const start = performance.now();
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220;
    const tick = (now: number) => {
      const t = duration === 0 ? 1 : Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      posRef.current = from + (target - from) * eased;
      paint();
      publish(centerIndex(posRef.current));
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
      else {
        posRef.current = target;
        paint();
        publish(centerIndex(target));
        busyRef.current = false;
        mark(false);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  function coast(velocity: number) {
    stop();
    busyRef.current = true;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || Math.abs(velocity) < 0.012) {
      settle(Math.round(posRef.current));
      return;
    }
    const tick = () => {
      posRef.current += velocity;
      velocity *= 0.9;
      paint();
      publish(centerIndex(posRef.current));
      if (Math.abs(velocity) > 0.01) rafRef.current = requestAnimationFrame(tick);
      else settle(Math.round(posRef.current));
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  function syncToValue() {
    const list = fontsRef.current;
    if (!list.length) return;
    if (dragRef.current || busyRef.current) {
      paint();
      return;
    }
    const found = list.findIndex((font) => font.id === value);
    const index = found < 0 ? 0 : found;
    const already = index === indexRef.current && rootRef.current?.getAttribute('data-center') === list[index].id;
    if (!already) {
      posRef.current = index;
      indexRef.current = index;
      rootRef.current?.setAttribute('data-center', list[index].id);
    }
    // A category filter can center a font the label is not using yet.
    if (found < 0) onChangeRef.current(list[index].id);
    paint();
  }

  useLayoutEffect(() => {
    syncToValue();
  }, [value, fonts]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const redo = () => paint();
    const observer = new ResizeObserver(redo);
    observer.observe(root);
    window.addEventListener('resize', redo);
    window.addEventListener('orientationchange', redo);
    let cancel = false;
    document.fonts?.ready.then(() => {
      if (!cancel) redo();
    });
    return () => {
      cancel = true;
      observer.disconnect();
      window.removeEventListener('resize', redo);
      window.removeEventListener('orientationchange', redo);
    };
  }, [fonts]);

  useEffect(() => () => stop(), []);

  return (
    <div
      className="drum"
      ref={rootRef}
      data-font-wheel=""
      data-center={fonts[Math.max(indexRef.current, 0)]?.id ?? value}
      tabIndex={0}
      role="listbox"
      aria-label="Font wheel"
      aria-activedescendant={value}
      onKeyDown={(event) => {
        const list = fontsRef.current;
        if (!list.length) return;
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        settle(Math.round(posRef.current) + delta);
      }}
      onPointerDown={(event) => {
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        stop();
        mark(true);
        dragRef.current = { y: event.clientY, t: performance.now(), moved: false };
        velRef.current = 0;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const drag = dragRef.current;
        if (!drag) return;
        const dy = event.clientY - drag.y;
        if (Math.abs(dy) > 3) drag.moved = true;
        const now = performance.now();
        const dt = Math.max(8, now - drag.t);
        velRef.current = -(dy / dt) * 16 / SLOT;
        posRef.current -= dy / SLOT;
        drag.y = event.clientY;
        drag.t = now;
        paint();
        publish(centerIndex(posRef.current));
        if (event.cancelable) event.preventDefault();
      }}
      onPointerUp={(event) => {
        const drag = dragRef.current;
        if (!drag) return;
        suppressClick.current = drag.moved;
        dragRef.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        if (!drag.moved) {
          mark(false);
          return;
        }
        coast(velRef.current);
      }}
      onPointerCancel={() => {
        dragRef.current = null;
        settle(Math.round(posRef.current));
      }}
    >
      <div className="drum-rotor" ref={rotorRef}>
        {fonts.map((font) => (
          <button
            key={font.id}
            type="button"
            id={`font-${font.id}`}
            className="drum-face"
            role="option"
            aria-selected={font.id === value}
            style={{ fontFamily: font.cssFamily, height: ITEM_H, marginTop: -ITEM_H / 2 }}
            onClick={() => {
              if (suppressClick.current) {
                suppressClick.current = false;
                return;
              }
              const index = fontsRef.current.findIndex((item) => item.id === font.id);
              if (index < 0) return;
              onChangeRef.current(font.id);
              const n = fontsRef.current.length;
              let delta = index - posRef.current;
              delta -= n * Math.round(delta / n);
              if (Math.abs(delta) < 0.001) return;
              settle(posRef.current + delta);
            }}
          >
            {font.label}
          </button>
        ))}
      </div>
      <div className="drum-window" aria-hidden="true" />
    </div>
  );
}
