import { useEffect, useRef } from 'react';
import type { FontMeta } from '../fontCatalog';

const RADIUS = 168;
const DRAG_PX = 0.34;

type Props = {
  fonts: FontMeta[];
  value: string;
  onChange: (id: string) => void;
};

export function FontWheel({ fonts, value, onChange }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const rotorRef = useRef<HTMLDivElement>(null);
  const angleRef = useRef(0);
  const indexRef = useRef(0);
  const dragRef = useRef<{ y: number; t: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const velRef = useRef(0);
  const rafRef = useRef(0);
  const busyRef = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const fontsRef = useRef(fonts);
  fontsRef.current = fonts;

  const step = 360 / Math.max(fonts.length, 1);

  function paint() {
    const rotor = rotorRef.current;
    if (!rotor) return;
    rotor.style.transform = `rotateX(${angleRef.current}deg)`;
    const faces = rotor.children;
    const n = faces.length;
    if (!n) return;
    const unit = 360 / n;
    for (let i = 0; i < n; i += 1) {
      let delta = i * unit + angleRef.current;
      delta = ((delta % 360) + 360) % 360;
      if (delta > 180) delta -= 360;
      const distance = Math.abs(delta);
      const face = faces[i] as HTMLElement;
      const onDrum = distance < 88;
      face.style.opacity = onDrum ? String(Math.max(0.18, 1 - distance / 72)) : '0';
      face.style.visibility = onDrum ? 'visible' : 'hidden';
    }
  }

  function centerIndex(angle: number): number {
    const list = fontsRef.current;
    const n = list.length;
    if (!n) return 0;
    const unit = 360 / n;
    const raw = Math.round(-angle / unit);
    return ((raw % n) + n) % n;
  }

  function publish(index: number) {
    const list = fontsRef.current;
    if (!list.length || index === indexRef.current) return;
    indexRef.current = index;
    const id = list[index].id;
    rootRef.current?.setAttribute('data-center', id);
    onChangeRef.current(id);
  }

  function stop() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    busyRef.current = false;
  }

  function settle(target: number) {
    stop();
    busyRef.current = true;
    const from = angleRef.current;
    const start = performance.now();
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220;
    const tick = (now: number) => {
      const t = duration === 0 ? 1 : Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      angleRef.current = from + (target - from) * eased;
      paint();
      publish(centerIndex(angleRef.current));
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
      else busyRef.current = false;
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  function coast(velocity: number) {
    stop();
    busyRef.current = true;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      settle(Math.round(angleRef.current / step) * step);
      return;
    }
    const tick = () => {
      angleRef.current += velocity;
      velocity *= 0.88;
      paint();
      publish(centerIndex(angleRef.current));
      if (Math.abs(velocity) > 0.18) rafRef.current = requestAnimationFrame(tick);
      else settle(Math.round(angleRef.current / step) * step);
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  function angleFor(index: number): number {
    const base = -index * step;
    const turns = Math.round((angleRef.current - base) / 360);
    return base + turns * 360;
  }

  useEffect(() => {
    const list = fonts;
    if (!list.length) return;
    const found = list.findIndex((font) => font.id === value);
    const index = found < 0 ? 0 : found;
    if (dragRef.current || busyRef.current) return;
    if (index === indexRef.current && rootRef.current?.getAttribute('data-center') === list[index].id) return;
    angleRef.current = -index * (360 / list.length);
    indexRef.current = index;
    paint();
    rootRef.current?.setAttribute('data-center', list[index].id);
  }, [value, fonts]);

  useEffect(() => () => stop(), []);

  return (
    <div
      className="drum"
      ref={rootRef}
      data-font-wheel=""
      data-center={fonts[indexRef.current]?.id ?? value}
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
        const next = (centerIndex(angleRef.current) + delta + list.length) % list.length;
        settle(angleFor(next));
      }}
      onPointerDown={(event) => {
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        stop();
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
        velRef.current = (dy / dt) * 16 * DRAG_PX;
        angleRef.current += dy * DRAG_PX;
        drag.y = event.clientY;
        drag.t = now;
        paint();
        publish(centerIndex(angleRef.current));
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
        if (!drag.moved) return;
        coast(velRef.current);
      }}
      onPointerCancel={() => {
        dragRef.current = null;
        settle(Math.round(angleRef.current / step) * step);
      }}
    >
      <div className="drum-rotor" ref={rotorRef}>
        {fonts.map((font, index) => (
          <button
            key={font.id}
            type="button"
            id={`font-${font.id}`}
            className="drum-face"
            role="option"
            aria-selected={font.id === value}
            style={{
              fontFamily: font.cssFamily,
              transform: `rotateX(${index * step}deg) translateZ(${RADIUS}px)`,
            }}
            onClick={() => {
              if (suppressClick.current) {
                suppressClick.current = false;
                return;
              }
              settle(angleFor(index));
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
