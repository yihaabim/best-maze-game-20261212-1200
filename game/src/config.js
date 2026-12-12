// HEDGEMOTHER — one palette, one set of numbers, shared by every screen.
// Bright garden palette: cream sky, deep hedge green, sand paths, gold gate.
export const W = 768, H = 480;
export const PAL = {
  cream: '#fff6e0', paper: '#fdf3d8', ink: '#17301f', inkSoft: '#3d5a44',
  hedge: '#2e7d4f', hedgeDark: '#1e5b38', hedgeLight: '#57a773', leaf: '#7fc98f',
  path: '#f2d492', pathDark: '#e3bc6d', sand: '#f7e3ae',
  gold: '#f2b705', goldDark: '#c78f04', berry: '#d64550', berryDark: '#a92e3a',
  wren: '#e86a2c', wrenDark: '#c24e1a', sky: '#bfe6f2', panel: '#fffdf4',
  vine: '#6b3fa0', vineDark: '#4c2a75', danger: '#c62f3b',
};
export const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
// The 12 gardens: name, maze size (odd), mother speed (steps per player step), regrow delay.
export const GARDENS = [
  ['First Furrow', 15, 0.20, 26], ['Berry Hollow', 17, 0.24, 24], ['Snail Court', 17, 0.28, 22],
  ['Thorn Chapel', 19, 0.31, 21], ['Mole Gallery', 19, 0.34, 20], ['Bee Apiary', 21, 0.37, 19],
  ['Foxglove Rows', 21, 0.40, 18], ['Widow\'s Walk', 23, 0.43, 17], ['Root Cellar', 23, 0.46, 16],
  ['Night Conservatory', 25, 0.49, 15], ['The Green Vault', 25, 0.52, 14], ['Heartwood Throne', 27, 0.56, 12],
];
export const KEYS_PER_GARDEN = 3;
export const SHEARS_START = 3;
