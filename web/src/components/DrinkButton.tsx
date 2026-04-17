import { useEffect, useRef, useState } from 'react';
import type { ProfileId } from '../types';
import { api } from '../api/client';

export function DrinkButton({ profileId }: { profileId: ProfileId }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  const add = () => {
    void api.drinkUnits(profileId, 1);
    setMenuOpen(false);
  };
  const sub = () => {
    void api.drinkUnits(profileId, -1);
    setMenuOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        onClick={add}
        onContextMenu={(e) => {
          e.preventDefault();
          setMenuOpen((v) => !v);
        }}
        title="Click to add a unit. Right-click for options."
        className="flex h-14 w-14 items-center justify-center rounded-full bg-neutral-900 ring-1 ring-neutral-700 transition-colors hover:bg-neutral-800 active:scale-95"
      >
        <img
          src="https://oldschool.runescape.wiki/images/Wizard%27s_mind_bomb.png"
          alt="Add unit"
          className="h-10 w-10"
          style={{ imageRendering: 'pixelated' }}
        />
      </button>

      {menuOpen && (
        <div className="absolute left-1/2 top-full z-30 mt-1 min-w-[8rem] -translate-x-1/2 rounded-md bg-neutral-900 p-1 text-sm shadow-xl ring-1 ring-neutral-700">
          <button
            onClick={add}
            className="block w-full rounded px-3 py-1.5 text-left hover:bg-neutral-800"
          >
            Add unit
          </button>
          <button
            onClick={sub}
            className="block w-full rounded px-3 py-1.5 text-left hover:bg-neutral-800"
          >
            Subtract unit
          </button>
        </div>
      )}
    </div>
  );
}
