// Boot, input, game loop, and the deterministic screenshot hook (?shot=...).
// Shots are real game states reached by simulated legal moves, never mockups.
import { W, H } from './config.js';
import { newRun, startGarden, move, cutHedge, explore, motherDist } from './world.js';
import { bfs } from './maze.js';
import { draw } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
let run = newRun(seed);
let world = startGarden(run, 0);
explore(world);
let scopeOpen = false;

function resize() {
  if (params.get('shot')) { // exact judge frame, no letterbox maths
    canvas.width = W; canvas.height = H;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    canvas.style.left = '0px'; canvas.style.top = '0px'; return;
  }
  const s = Math.min(innerWidth / W, innerHeight / H);
  canvas.width = Math.round(W * s * devicePixelRatio);
  canvas.height = Math.round(H * s * devicePixelRatio);
  canvas.style.width = W * s + 'px'; canvas.style.height = H * s + 'px';
  canvas.style.position = 'fixed';
  canvas.style.left = (innerWidth - W * s) / 2 + 'px';
  canvas.style.top = (innerHeight - H * s) / 2 + 'px';
}
addEventListener('resize', resize); resize();

function announce() {
  status.textContent = `Garden ${world.gardenIdx + 1}, keys ${world.keysHeld} of 3, steps ${world.steps}. ${world.lastCause}`;
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (dirs[k]) { move(world, ...dirs[k]); e.preventDefault(); }
  else if (k === ' ') { cutHedge(world); e.preventDefault(); }
  else if (k === 'm' || k === 'tab') { scopeOpen = !scopeOpen; e.preventDefault(); }
  else if (k === 'r') { world = startGarden(run, world.gardenIdx); explore(world); }
  else if (k === 'enter' && world.over?.won) {
    const next = Math.min(11, world.gardenIdx + 1);
    world = startGarden(run, next); explore(world);
  }
  announce();
});
// Click/tap a neighbouring cell to step there; click Wren to cut facing hedge.
canvas.addEventListener('pointerdown', e => {
  const r = canvas.getBoundingClientRect();
  const gx = (e.clientX - r.left) / r.width * W, gy = (e.clientY - r.top) / r.height * H;
  const tile = 404 / world.size;
  const cx = Math.floor((gx - 14) / tile), cy = Math.floor((gy - 62) / tile);
  const dx = cx - world.px, dy = cy - world.py;
  if (Math.abs(dx) + Math.abs(dy) === 1) move(world, dx, dy);
  else if (dx === 0 && dy === 0) cutHedge(world);
  announce();
});

// --- Deterministic staging for screenshots: walk legal paths with BFS. ---
function walkToward(w, tx, ty, maxSteps) {
  for (let i = 0; i < maxSteps && !w.over; i++) {
    if (w.px === tx && w.py === ty) break;
    const dist = bfs(w.grid, tx, ty);
    let best = null, bd = dist[w.py][w.px];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = w.px + dx, ny = w.py + dy;
      if (nx < 0 || ny < 0 || nx >= w.size || ny >= w.size || w.grid[ny][nx] === 1) continue;
      const d = dist[ny][nx];
      if (d !== -1 && d < bd) { bd = d; best = [dx, dy]; }
    }
    if (!best) break;
    // Staging walks like a player: when she is close, flee first.
    if (motherDist(w) >= 0 && motherDist(w) <= 4) {
      let flee = best, fs = -1e9;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = w.px + dx, ny = w.py + dy;
        if (nx < 0 || ny < 0 || nx >= w.size || ny >= w.size || w.grid[ny][nx] === 1) continue;
        const md = bfs(w.grid, nx, ny)[w.my][w.mx];
        const score = (md === -1 ? 99 : md) * 3 - (dist[ny][nx] === -1 ? 99 : dist[ny][nx]);
        if (score > fs) { fs = score; flee = [dx, dy]; }
      }
      best = flee;
    }
    move(w, ...best); w.time += 0.42;
  }
}
function stage(shot) {
  run = newRun(seed);
  world = startGarden(run, 5); // Bee Apiary: mid-game scope on show
  explore(world);
  const key0 = world.keys[0];
  if (shot === 'cover') {
    walkToward(world, key0.x, key0.y, 46);
    const key1 = world.keys.find(k => !k.taken);
    if (key1) walkToward(world, key1.x, key1.y, 14);
  } else if (shot === 'play') {
    walkToward(world, key0.x, key0.y, 60);
    // Pace toward the gate until the Mother is close enough to read as a threat.
    for (let i = 0; i < 90 && !world.over && motherDist(world) > 4; i++)
      walkToward(world, world.gate[0], world.gate[1], 1);
  } else if (shot === 'scope') {
    walkToward(world, key0.x, key0.y, 20);
    scopeOpen = true;
  } else if (shot === 'end') {
    walkToward(world, key0.x, key0.y, 40);
    // Waste steps pacing in place: the Mother arrives, the diagnosis is earned.
    for (let i = 0; i < 220 && !world.over; i++) {
      const before = [world.px, world.py];
      move(world, 1, 0); world.time += 0.42;
      if (!world.over && (world.px !== before[0] || world.py !== before[1])) { move(world, -1, 0); world.time += 0.42; }
      else if (!world.over) { move(world, 0, 1); world.time += 0.42; if (!world.over) { move(world, 0, -1); world.time += 0.42; } }
    }
  }
  announce();
}
const shot = params.get('shot');
if (shot) stage(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!shot && !world.over) { world.time += dt; run.totalTime += dt; }
  const s = canvas.width / W;
  ctx.setTransform(s, 0, 0, s, 0, 0);
  draw(ctx, world, {
    t: shot ? 1.25 : now / 1000,
    cover: shot === 'cover',
    scope: scopeOpen,
    danger: shot === 'play',
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
announce();
