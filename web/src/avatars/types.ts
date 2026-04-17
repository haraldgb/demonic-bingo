export interface Sprite {
  w: number;
  h: number;
  // Each frame is a flat array of length w*h, values are palette indices.
  frames: number[][];
}
