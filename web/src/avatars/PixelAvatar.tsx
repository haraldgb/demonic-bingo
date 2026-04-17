import { useEffect, useRef } from 'react';
import type { Team } from '../types';
import { palette } from './palette';
import { sprites, neutralSprite, type AvatarSlug } from './index';
import type { EffectiveDrunkState } from './drunk';

export interface PixelAvatarProps {
  slug: AvatarSlug | null;
  size: number;           // rendered height in CSS pixels
  team?: Team;            // tints the neutral fallback when slug is null
  state?: EffectiveDrunkState;  // defaults to 'sober'
  frameMs?: number;       // animation frame interval
  className?: string;
}

// Parse #RRGGBBAA / #RRGGBB / #RGBA / #RGB to [r, g, b, a].
function parseHex(hex: string): [number, number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (h.length === 4) h = h.split('').map(c => c + c).join('');
  if (h.length === 6) h = h + 'ff';
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const a = parseInt(h.slice(6, 8), 16);
  return [r, g, b, a];
}

const rgba = palette.map(parseHex);

export function PixelAvatar({
  slug,
  size,
  team,
  state = 'sober',
  frameMs = 500,
  className,
}: PixelAvatarProps) {
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  const sprite = slug === null ? neutralSprite : sprites[slug]![state]!;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameIdxRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { w, h, frames } = sprite;
    const img = ctx.createImageData(w, h);

    const draw = () => {
      const data = frames[frameIdxRef.current % frames.length]!;
      for (let i = 0; i < data.length; i++) {
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        const [r, g, b, a] = rgba[data[i]!]!;
        const o = i * 4;
        img.data[o]     = r;
        img.data[o + 1] = g;
        img.data[o + 2] = b;
        img.data[o + 3] = a;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.putImageData(img, 0, 0);
    };

    draw();
    if (frames.length <= 1) return;
    const id = window.setInterval(() => {
      frameIdxRef.current = (frameIdxRef.current + 1) % frames.length;
      draw();
    }, frameMs);
    return () => window.clearInterval(id);
  }, [sprite, frameMs]);

  const { w, h } = sprite;
  const aspect = w / h;
  const width = Math.round(size * aspect);

  // Team tint is only applied for the null/neutral case.
  const tintFilter =
    slug === null && team === 'RED'   ? 'hue-rotate(-20deg) saturate(1.4) sepia(0.4)' :
    slug === null && team === 'GREEN' ? 'hue-rotate(70deg) saturate(1.2)' :
    undefined;

  return (
    <canvas
      ref={canvasRef}
      width={w}
      height={h}
      className={className}
      style={{
        width,
        height: size,
        imageRendering: 'pixelated',
        filter: tintFilter,
      }}
    />
  );
}
