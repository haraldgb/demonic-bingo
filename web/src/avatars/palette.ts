// Index 0 must be transparent. All other indices are opaque RGB hex.
// Kept compact so every sprite file reuses the same palette.
export const palette = [
  '#00000000', // 0  transparent
  '#1a1a1a',   // 1  outline / black
  '#3a2a1d',   // 2  deep brown (hair shadow, dark accents)
  '#f4d7b0',   // 3  skin light
  '#d9a87a',   // 4  skin shadow
  '#ffe9a8',   // 5  blonde light
  '#e0b964',   // 6  blonde mid
  '#7a4b2a',   // 7  brown hair mid
  '#5a3320',   // 8  brown hair dark
  '#b8b8b8',   // 9  hoodie grey light
  '#7d7d7d',   // 10 hoodie grey shadow
  '#3a6ea5',   // 11 denim blue
  '#24425f',   // 12 denim dark
  '#ffffff',   // 13 shirt white / shoe sole
  '#2e2e2e',   // 14 shoe black / dark slacks
  '#c9b58a',   // 15 chino tan / cream sweater
  '#8a1a1a',   // 16 stain (wine red — drunk-state shirt marks, not used by any sober character)
] as const;

export type PaletteIndex = number;
