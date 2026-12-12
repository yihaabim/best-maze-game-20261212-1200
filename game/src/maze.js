// Seeded maze generation + pathfinding. Deterministic: same seed, same garden,
// which is what makes the screenshot hook and the regrow rule reproducible.
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
// Recursive-backtracker maze on an odd grid. 1 = hedge wall, 0 = path.
// A few loops are knocked through so a wrong turn is costly, not fatal:
// the Hedgemother, not the maze, is what punishes you.
export function genMaze(size, seed) {
  const rand = rng(seed);
  const g = Array.from({ length: size }, () => Array(size).fill(1));
  const stack = [[1, 1]]; g[1][1] = 0;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const opts = dirs.filter(([dx, dy]) => {
      const nx = x + dx, ny = y + dy;
      return nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && g[ny][nx] === 1;
    });
    if (!opts.length) { stack.pop(); continue; }
    const [dx, dy] = opts[Math.floor(rand() * opts.length)];
    g[y + dy / 2][x + dx / 2] = 0; g[y + dy][x + dx] = 0;
    stack.push([x + dx, y + dy]);
  }
  // Knock loops: ~7% of inner walls that separate two paths.
  for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) {
    if (g[y][x] === 1 && rand() < 0.035 &&
      ((g[y][x - 1] === 0 && g[y][x + 1] === 0) || (g[y - 1][x] === 0 && g[y + 1][x] === 0))) g[y][x] = 0;
  }
  return g;
}
export const key = (x, y) => x + ',' + y;
// BFS distance field from (sx,sy) over path cells; -1 = unreachable.
export function bfs(grid, sx, sy) {
  const size = grid.length;
  const dist = Array.from({ length: size }, () => Array(size).fill(-1));
  const q = [[sx, sy]]; dist[sy][sx] = 0;
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      if (grid[ny][nx] === 1 || dist[ny][nx] !== -1) continue;
      dist[ny][nx] = dist[y][x] + 1; q.push([nx, ny]);
    }
  }
  return dist;
}
// One step from (x,y) toward the lowest distance in the field (the Mother's hunt).
export function stepToward(grid, dist, x, y) {
  let best = [x, y], bd = dist[y][x];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= grid.length || ny >= grid.length) continue;
    if (grid[ny][nx] === 1) continue;
    const d = dist[ny][nx];
    if (d !== -1 && d < bd) { bd = d; best = [nx, ny]; }
  }
  return best;
}
// Farthest reachable path cells, spread apart: where keys and the gate live.
export function farCells(grid, sx, sy, count, rand) {
  const dist = bfs(grid, sx, sy);
  const cells = [];
  for (let y = 1; y < grid.length - 1; y++) for (let x = 1; x < grid.length - 1; x++)
    if (grid[y][x] === 0 && dist[y][x] > 6) cells.push([x, y, dist[y][x]]);
  cells.sort((a, b) => b[2] - a[2]);
  const picked = [];
  for (const c of cells) {
    if (picked.length >= count) break;
    if (picked.every(p => Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) >= 6)) picked.push(c);
  }
  while (picked.length < count && cells.length) picked.push(cells[Math.floor(rand() * cells.length)]);
  return picked.map(([x, y]) => [x, y]);
}
