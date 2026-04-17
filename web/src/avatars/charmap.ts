export function grid(
  rows: string[],
  map: Record<string, number>,
  w: number,
  h: number,
): number[] {
  if (rows.length !== h) {
    throw new Error(`sprite grid: expected ${h} rows, got ${rows.length}`);
  }
  const out = new Array<number>(w * h);
  for (let y = 0; y < h; y++) {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const row = rows[y]!;
    if (row.length !== w) {
      throw new Error(`sprite grid: row ${y} has length ${row.length}, expected ${w}`);
    }
    for (let x = 0; x < w; x++) {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const ch = row[x]!;
      const idx = map[ch];
      if (idx === undefined) {
        throw new Error(`sprite grid: unknown char '${ch}' at (${x},${y})`);
      }
      out[y * w + x] = idx;
    }
  }
  return out;
}

// Produce a "breathing" second frame by shifting the entire image down by 1px.
// Top row becomes transparent, bottom row is dropped.
export function bobFrame(base: number[], w: number, h: number): number[] {
  const out = new Array<number>(w * h).fill(0);
  for (let y = 1; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      out[y * w + x] = base[(y - 1) * w + x]!;
    }
  }
  return out;
}
