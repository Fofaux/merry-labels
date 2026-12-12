import type { MarkId } from './types';

export type MarkFill = 'green' | 'trunk' | 'gold' | 'snow';

export type MarkShape = { d: string; fill: MarkFill };

export const MARK_HEX: Record<MarkFill, string> = {
  green: '#1e4d3a',
  trunk: '#6b3f24',
  gold: '#b5812f',
  snow: '#3d6d8c',
};

const TREE: MarkShape[] = [
  { fill: 'green', d: 'M50 4 L74 34 L26 34 Z' },
  { fill: 'green', d: 'M50 18 L82 50 L18 50 Z' },
  { fill: 'green', d: 'M50 34 L90 70 L10 70 Z' },
  { fill: 'trunk', d: 'M43 70 L57 70 L57 94 L43 94 Z' },
];

const STAR: MarkShape[] = [
  {
    fill: 'gold',
    d: 'M50 6 L61.8 36.5 L94 38.2 L68.5 58.2 L76.5 90 L50 73.5 L23.5 90 L31.5 58.2 L6 38.2 L38.2 36.5 Z',
  },
];

function snowArm(angleDeg: number): string {
  const rad = (angleDeg * Math.PI) / 180;
  const px = Math.cos(rad);
  const py = Math.sin(rad);
  const ox = -py;
  const oy = px;
  const cx = 50;
  const cy = 50;
  const tipX = cx + px * 46;
  const tipY = cy + py * 46;
  const leftX = cx + px * 10 + ox * 5.5;
  const leftY = cy + py * 10 + oy * 5.5;
  const rightX = cx + px * 10 - ox * 5.5;
  const rightY = cy + py * 10 - oy * 5.5;
  const n = (value: number) => value.toFixed(2);
  return `M ${n(tipX)} ${n(tipY)} L ${n(leftX)} ${n(leftY)} L ${n(rightX)} ${n(rightY)} Z`;
}

const SNOW: MarkShape[] = [
  { fill: 'snow', d: [-90, -30, 30, 90, 150, 210].map(snowArm).join(' ') },
];

export function markShapes(id: Exclude<MarkId, 'none'>): MarkShape[] {
  if (id === 'tree') return TREE;
  if (id === 'star') return STAR;
  return SNOW;
}
