// World state and rules. The one rule: THE HEDGE REGROWS BEHIND YOU.
// Every path cell Wren leaves starts a countdown; when it ends the hedge
// closes over it, so backtracking is a resource, not a right. Shears cut
// one hedge cell permanently. The Hedgemother hunts by scent (BFS) and
// moves a fraction of a step for every step Wren takes.
import { GARDENS, KEYS_PER_GARDEN, SHEARS_START } from './config.js';
import { genMaze, bfs, stepToward, farCells, rng, key } from './maze.js';

export function newRun(seed = 7) {
  return { seed, garden: 0, score: 0, totalTime: 0, totalSteps: 0, state: 'play', log: [] };
}
export function startGarden(run, gardenIdx) {
  const [name, size, motherSpeed, regrow] = GARDENS[gardenIdx];
  const rand = rng(run.seed * 1000 + gardenIdx * 37 + 11);
  const grid = genMaze(size, run.seed * 7919 + gardenIdx * 104729);
  const spots = farCells(grid, 1, 1, 1, rand);
  const gate = spots[0];
  // Keys live at mid-distance: a first key inside ~30 steps, never beside the gate.
  const distK = bfs(grid, 1, 1);
  const maxD = Math.max(...distK.flat());
  const cand = [];
  for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++)
    if (grid[y][x] === 0 && distK[y][x] >= 10 && distK[y][x] <= maxD * 0.72 &&
        !(x === gate[0] && y === gate[1])) cand.push([x, y, distK[y][x]]);
  cand.sort((a, b) => a[2] - b[2]);
  const keys = [];
  for (const c of cand) {
    if (keys.length >= KEYS_PER_GARDEN) break;
    if (keys.every(k => Math.abs(k.x - c[0]) + Math.abs(k.y - c[1]) >= 7) && rand() < 0.6)
      keys.push({ x: c[0], y: c[1], taken: false });
  }
  for (const c of cand) { if (keys.length >= KEYS_PER_GARDEN) break;
    if (!keys.some(k => k.x === c[0] && k.y === c[1])) keys.push({ x: c[0], y: c[1], taken: false }); }
  const dist0 = bfs(grid, 1, 1);
  let motherStart = [size - 2, size - 2], bestD = -1;
  for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++)
    if (grid[y][x] === 0 && dist0[y][x] > bestD) { bestD = dist0[y][x]; motherStart = [x, y]; }
  return {
    run, gardenIdx, name, size, motherSpeed, regrow, grid,
    px: 1, py: 1, facing: [1, 0], mx: motherStart[0], my: motherStart[1],
    gate, keys, keysHeld: 0, shears: SHEARS_START, berries: 0,
    steps: 0, time: 0, motherDebt: 0, explored: new Set(), regrowAt: new Map(),
    cut: new Set(), trail: [], lastCause: 'The hedge is listening.', flash: 0,
    over: null, // {won, cause, effect, fix}
  };
}
function explore(w) {
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = w.px + dx, y = w.py + dy;
    if (x >= 0 && y >= 0 && x < w.size && y < w.size) w.explored.add(key(x, y));
  }
}
export function motherDist(w) {
  const d = bfs(w.grid, w.px, w.py);
  return d[w.my][w.mx];
}
function endRun(w, won, cause, effect, fix) {
  w.over = { won, cause, effect, fix };
  w.run.state = won ? 'won' : 'lost';
}
export function move(w, dx, dy) {
  if (w.over) return;
  w.facing = [dx, dy];
  const nx = w.px + dx, ny = w.py + dy;
  if (nx < 0 || ny < 0 || nx >= w.size || ny >= w.size || w.grid[ny][nx] === 1) {
    w.lastCause = 'Hedge. It pushes back.';
    return;
  }
  // The cell we leave begins to regrow — unless we cut it or it is special.
  const leaving = key(w.px, w.py);
  if (!w.cut.has(leaving) && !(w.px === 1 && w.py === 1))
    w.regrowAt.set(leaving, w.steps + w.regrow);
  w.trail.push([w.px, w.py]); if (w.trail.length > 14) w.trail.shift();
  w.px = nx; w.py = ny; w.steps++; w.run.totalSteps++;
  explore(w);
  for (const k of w.keys) if (!k.taken && k.x === nx && k.y === ny) {
    k.taken = true; w.keysHeld++; w.run.score += 150; w.flash = 1;
    w.lastCause = `Brass key ${w.keysHeld} of ${KEYS_PER_GARDEN}. The gate loosens.`;
  }
  if (nx === w.gate[0] && ny === w.gate[1]) {
    if (w.keysHeld >= KEYS_PER_GARDEN) {
      const bonus = Math.max(0, 900 - w.steps * 2 - Math.floor(w.time) * 3);
      w.run.score += 500 + bonus;
      endRun(w, true, `Gate opened with ${w.keysHeld} keys in ${w.steps} steps.`,
        `Garden ${w.gardenIdx + 1} of 12 cleared. Bonus +${bonus}.`,
        'FIX → next garden: the Mother is faster. Cut shortcuts early.');
      return;
    }
    w.lastCause = `The Heartwood Gate needs ${KEYS_PER_GARDEN - w.keysHeld} more key(s).`;
  }
  tickMother(w);
  tickRegrow(w);
}
function tickMother(w) {
  w.motherDebt += w.motherSpeed;
  while (w.motherDebt >= 1) {
    w.motherDebt -= 1;
    const dist = bfs(w.grid, w.px, w.py);
    const [nx, ny] = stepToward(w.grid, dist, w.mx, w.my);
    w.mx = nx; w.my = ny;
    if (w.mx === w.px && w.my === w.py) {
      endRun(w, false, `Caught at step ${w.steps}: the Mother was ${0} cells away.`,
        `Keys held ${w.keysHeld}/${KEYS_PER_GARDEN}. The garden keeps them.`,
        'FIX → cut a shortcut (Space) before she corners you.');
      return;
    }
  }
  const d = motherDist(w);
  if (d >= 0 && d <= 4) w.lastCause = `She is ${d} cells away. Keep moving.`;
}
function tickRegrow(w) {
  for (const [k, at] of [...w.regrowAt]) {
    if (w.steps >= at) {
      const [x, y] = k.split(',').map(Number);
      const special = (x === w.px && y === w.py) || (x === w.mx && y === w.my) ||
        (x === w.gate[0] && y === w.gate[1]) || w.keys.some(kk => !kk.taken && kk.x === x && kk.y === y);
      if (!special) {
        // The hedge never seals the garden shut: if closing this cell would
        // cut Wren off from the Mother, the gate, or a key, it stays open.
        w.grid[y][x] = 1;
        const d = bfs(w.grid, w.px, w.py);
        const sealed = d[w.my][w.mx] === -1 || d[w.gate[1]][w.gate[0]] === -1 ||
          w.keys.some(kk => !kk.taken && d[kk.y][kk.x] === -1);
        if (sealed) w.grid[y][x] = 0;
      }
      w.regrowAt.delete(k);
    }
  }
}
export function cutHedge(w) {
  if (w.over || w.shears <= 0) { if (!w.over) w.lastCause = 'No shears left. The hedge knows.'; return; }
  const [dx, dy] = w.facing;
  const nx = w.px + dx, ny = w.py + dy;
  if (nx <= 0 || ny <= 0 || nx >= w.size - 1 || ny >= w.size - 1 || w.grid[ny][nx] !== 1) {
    w.lastCause = 'Face a hedge wall to cut it.'; return;
  }
  w.grid[ny][nx] = 0; w.cut.add(key(nx, ny)); w.shears--; w.steps++; w.run.totalSteps++;
  w.lastCause = `Cut through. ${w.shears} shear(s) left. This gap never regrows.`;
  explore(w); tickMother(w); tickRegrow(w);
}
export { explore };
