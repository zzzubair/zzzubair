// The profile README as one live picture.
//
// It opens as the flat ruled sheet with six projects on it. But the sheet is a
// real surface in three dimensions, dented under each project, and the picture
// is taken by a camera. A moment after it loads the camera dives down, visits
// each project in turn, and climbs back out. Nobody has to click anything.
//
// A README cannot run code, so the whole flight is baked into the picture: the
// camera's route is worked out ahead of time, a handful of pictures are taken
// along each leg, and they are written into one SVG that plays them back.
import { SANS, THEMES, PROJECTS, STRIPS, THINGS, OBJECTS, resting, ZONES } from './objects.mjs';

export const W = 846, H = 208, KEYS = STRIPS.map(strip => strip[0]);
export { THEMES, PROJECTS, STRIPS, SANS };
const DROP = 10;      // how far the flat sheet sits below the top of the picture
const NEAR = 40;      // nothing closer to the camera than this is drawn

// ------------------------------------------------------------------ the surface
/** How deep the sheet is dented at a point. */
function dent(x, y) {
  let z = 0;
  for (const key of KEYS) { const t = THINGS[key], dx = x - t.x, dy = y - t.y; z -= 0.6 * t.r * Math.exp(-(dx * dx + dy * dy) / (1.7 * t.r * t.r)); }
  return z;
}
/** A point of the ruled sheet in space: pulled toward the projects, as in the flat drawing, and sunk into their dents. */
function onSheet(x, y) { const [sx, sy] = resting(x, y), px = x + sx, py = y + sy; return [px, py, dent(px, py)]; }

/** Where along a rule to place points: sparse on the open sheet, close together near a project where the rule bends. */
function stops(from, to, fixed, along) {
  const marks = new Set();
  for (let v = from; v <= to; v += 110) marks.add(v);
  marks.add(to);
  for (const key of KEYS) {
    const t = THINGS[key], [across, centre] = along === 'x' ? [t.y, t.x] : [t.x, t.y], wide = 1.9 * t.r + 18;
    if (Math.abs(fixed - across) > wide) continue;
    for (let v = Math.ceil((centre - wide) / 12) * 12; v <= centre + wide; v += 12) if (v >= from && v <= to) marks.add(v);
  }
  return [...marks].sort((a, b) => a - b);
}
const X0 = -363, X1 = 1221, Y0 = -649, Y1 = 407;
/** Every rule of the sheet, each point placed by `place` from where it sits on the flat sheet. */
function rulesBy(place) {
  const rules = [];
  for (let y = Y0; y <= Y1; y += 22) rules.push(stops(X0, X1, y, 'x').map(x => place(x, y)));
  for (let x = X0; x <= X1; x += 22) rules.push(stops(Y0, Y1, x, 'y').map(y => place(x, y)));
  return rules;
}
const RULES = rulesBy(onSheet);

// ------------------------------------------------------------------ the camera
// A pose: the point looked at, how far away, how high (90 is straight down), from which side, and the lens.
const VIEWS = { clash: { side: -54, size: 1.7 }, kite: { side: -50, size: 1.7 }, wake: { side: -48, size: 1.7 }, agenda: { side: 48, size: 1.7 }, nonogram: { side: 50, size: 1.7 }, airfoil: { side: 54, size: 1.7 } };
// Where the camera stops after the plain page has tipped over: low, square on, with the whole row ahead of it.
const LOW = { tx: 423, ty: 104, high: 32, side: 0, lens: 550, away: 540, cx: 423, cy: 128 };
// Where it stops first when there is a year of work to show: lower still, looking at the mountain range behind the projects.
const RANGE = { tx: 423, ty: -62, high: 15, side: 0, lens: 470, away: 500, cx: 423, cy: 150 };
const sideOf = key => VIEWS[key]?.side ?? 0;
function pose(key) {
  if (key === 'low') return LOW;
  if (key === 'range') return RANGE;
  if (!key) return { tx: 423, ty: 108, high: 90, side: 0, lens: 4000, away: 4000, cx: 423, cy: 108 + DROP };
  const t = THINGS[key], view = VIEWS[key];
  return { tx: t.x, ty: t.y, high: 26, side: view.side, lens: 430, away: 430 / view.size, cx: view.side < 0 ? 205 : 300, cy: 124 };
}
const mix = (a, b, u) => a + (b - a) * u;
function between(a, b, u) {
  const out = {};
  for (const k of ['tx', 'ty', 'high', 'side', 'cx', 'cy']) out[k] = mix(a[k], b[k], u);
  for (const k of ['lens', 'away']) out[k] = Math.exp(mix(Math.log(a[k]), Math.log(b[k]), u));
  return out;
}
function camera(p) {
  const e = p.high * Math.PI / 180, a = p.side * Math.PI / 180;
  const right = [Math.cos(a), -Math.sin(a), 0], ahead = [-Math.cos(e) * Math.sin(a), -Math.cos(e) * Math.cos(a), -Math.sin(e)];
  const up = [ahead[1] * right[2] - ahead[2] * right[1], ahead[2] * right[0] - ahead[0] * right[2], ahead[0] * right[1] - ahead[1] * right[0]];
  const at = [p.tx - ahead[0] * p.away, p.ty - ahead[1] * p.away, -ahead[2] * p.away];
  return { right, ahead, up, at, lens: p.lens, cx: p.cx, cy: p.cy };
}
/** A point in space as seen by the camera: across, up, and how far ahead. */
const seen = (cam, [x, y, z]) => { const v = [x - cam.at[0], y - cam.at[1], z - cam.at[2]]; return [v[0] * cam.right[0] + v[1] * cam.right[1] + v[2] * cam.right[2], v[0] * cam.up[0] + v[1] * cam.up[1] + v[2] * cam.up[2], v[0] * cam.ahead[0] + v[1] * cam.ahead[1] + v[2] * cam.ahead[2]]; };
const onScreen = (cam, [across, up, ahead]) => [cam.cx + cam.lens * across / ahead, cam.cy - cam.lens * up / ahead];

const EDGE = 380; // points are kept within this far of the picture, so no number in the file gets huge
/** One rule as the camera sees it. Always the same number of points, so one picture can be animated into the next. */
function drawRule(cam, rule) {
  const eye = rule.map(point => seen(cam, point)), count = rule.length;
  const first = eye.findIndex(v => v[2] > NEAR);
  if (first < 0) return null;
  // The part behind the camera is cut off where it passes the camera.
  const cut = (inside, outside) => { const u = (inside[2] - NEAR) / (inside[2] - outside[2]); return [mix(inside[0], outside[0], u), mix(inside[1], outside[1], u), NEAR]; };
  const points = [];
  let last = first;
  for (let i = 0; i < count; i++) {
    if (eye[i][2] > NEAR) { points.push(onScreen(cam, eye[i])); last = i; continue; }
    // Find the nearest point that is in front, and stop at the cut next to it.
    let k = i < first ? first : last;
    if (i > last) { let next = eye.findIndex((v, j) => j > i && v[2] > NEAR); if (next >= 0 && next - i < i - last) k = next; }
    points.push(onScreen(cam, cut(eye[k], eye[k > i ? k - 1 : k + 1])));
  }
  // Pull far-off points back along their own line to just outside the picture.
  const inside = ([x, y]) => x > -EDGE && x < W + EDGE && y > -EDGE && y < H + EDGE;
  const pulled = points.map((point, i) => {
    if (inside(point)) return point;
    const anchor = (i > 0 && inside(points[i - 1])) ? points[i - 1] : (i < count - 1 && inside(points[i + 1])) ? points[i + 1] : null;
    if (!anchor) return null;
    let u = 1;
    for (const [axis, low, highest] of [[0, -EDGE, W + EDGE], [1, -EDGE, H + EDGE]]) { const d = point[axis] - anchor[axis]; if (point[axis] < low) u = Math.min(u, (low - anchor[axis]) / d); if (point[axis] > highest) u = Math.min(u, (highest - anchor[axis]) / d); }
    return [mix(anchor[0], point[0], u), mix(anchor[1], point[1], u)];
  });
  // Points with no neighbour in reach sit on the nearest one that has a place.
  let visible = false;
  for (let i = 0; i < count; i++) {
    if (!pulled[i]) { let j = 1; while (j < count && !(pulled[i - j] || pulled[i + j])) j++; pulled[i] = pulled[i - j] || pulled[i + j] || [-EDGE, -EDGE]; }
    if (i > 0) { const [ax, ay] = pulled[i - 1], [bx, by] = pulled[i]; if (Math.max(ax, bx) > -4 && Math.min(ax, bx) < W + 4 && Math.max(ay, by) > -4 && Math.min(ay, by) < H + 4) visible = true; }
  }
  return { points: pulled, visible };
}

// The magnifying glass and the kite are drawn larger than the rest. These bring them down to the same size.
const SHRINK = { clash: 0.56, kite: 0.8 };

// ------------------------------------------------------------------ what to say
// The best things about each project, taken from its own README. Short enough to read while the camera is there.
const BEST = {
  clash: ['18,000 players tracked live', '6 TB of game data processed', '4M+ attacks analysed in 3 seasons', '21 GB of fresh data every day'],
  kite: ['83.4% on LoCoMo, 0 LLM calls to index', '87% on all 500 LongMemEval questions', '50,000 notes in just 52 MB on disk', 'Fully local and private. Free.'],
  wake: ['Your agent messages you first', 'Checks every 5 s, zero network calls', 'Nothing worth saying? 0 messages', '56 tests guard every wake'],
  agenda: ['One todo list, 9 coding agents', '~50 tokens per item that is due', '0 tokens when nothing is due', 'Never more than 300 tokens a turn'],
  nonogram: ['Solves 32×32 puzzles on a Zybo FPGA', 'Line checks in custom 100 MHz hardware', '512 patterns a line, 40 lines a batch', 'Puzzle in over UDP, answer out on HDMI'],
  airfoil: ['Simulates airflow over 262,144 cells', 'Written 3 ways: OpenMP, MPI and CUDA', '14 CUDA kernels, 256 threads a block', '1024 × 256 grid, NACA 2412 wing'],
};

// On a phone the words are drawn much larger, so there each project gets three shorter lines.
const PHONE = {
  clash: ['18,000 players tracked live', '6 TB of game data processed', '4M+ attacks in 3 seasons'],
  kite: ['83.4% on LoCoMo', '0 LLM calls to index', 'Local, private and free'],
  wake: ['Your agent messages first', 'Checks every 5 s, offline', 'Nothing to say? 0 messages'],
  agenda: ['1 todo list, 9 coding agents', '~50 tokens per due item', '0 tokens when nothing is due'],
  nonogram: ['32×32 puzzles on an FPGA', 'Custom 100 MHz hardware', '512 patterns a line'],
  airfoil: ['262,144 cells of airflow', 'OpenMP, MPI and CUDA', '14 CUDA kernels'],
};

// ------------------------------------------------------------------ the route
// The camera starts on the flat sheet, visits each project, and ends on the flat sheet. Then it does it again.
// With `intro` the picture first poses as a page of plain text, which then tips over backward and turns out to be the sheet.
// Once the page has tipped over, the empty landscape is shown by itself for a moment. Then the projects rise out of it one at a time.
const HOLD = 86400;   // once the tour is over the row stays in view for a day, which is as good as forever
const ALONE = 0.9, EACH = 0.5, RISE = 0.75, AFTER = 0.6;
const plans = {};
/** The timetable. With `year` the camera first stops at the mountain range of the last year's work. */
function plan(intro, year = false, tour = true) {
  return plans[`${intro}${year}${tour}`] ??= (() => {
    // With the intro the tour runs once and ends back on the whole row, where it stays. Without the tour it goes straight there.
    const stops = intro ? [null, ...(year ? ['range'] : []), 'low', ...(tour ? [...KEYS, 'low'] : [])] : [null, ...KEYS, null], legs = [];
    let at = intro ? 3 : 1.3;   // how long the picture sits still before anything moves
    for (let i = 0; i + 1 < stops.length; i++) {
      const [from, to] = [stops[i], stops[i + 1]], turn = sideOf(from) * sideOf(to) < 0;
      const long = to === 'range' ? 2.1 : to === 'low' ? 1.8 : from === 'low' ? 1.6 : !from || !to ? 1.9 : turn ? 1.8 : 1.4;
      const stay = intro && i + 2 === stops.length ? 0 : to === 'range' ? 2.2 : to === 'low' ? (year ? 0.3 : ALONE) + EACH * (KEYS.length - 1) + RISE + AFTER : to ? 3.4 : 3.6;
      legs.push({ from, to, at, long, shots: long > 1.5 ? 7 : 6, stay });
      at += long + stay;
    }
    // When each project rises, as seconds into the loop.
    const land = legs.find(leg => leg.to === 'low'), rise = intro ? Object.fromEntries(KEYS.map((key, i) => [key, land.at + land.long + (year ? 0.3 : ALONE) + EACH * i])) : {};
    /** When the camera is at a stop, as seconds into the loop. */
    const visit = key => { const i = legs.findIndex(leg => leg.to === key); return i < 0 ? null : [legs[i].at + legs[i].long, legs[i + 1].at]; };
    // The end is when the last thing happens: the last landing, or without the tour the last project rising.
    const end = Math.max(at, ...Object.values(rise).map(t => t + RISE));
    return { legs, loop: intro ? HOLD : +at.toFixed(2), end: +end.toFixed(2), rise, visit };
  })();
}

// ------------------------------------------------------------------ the picture
const escape = string => String(string).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const words = (x, y, string, size, weight, fill, anchor = 'start', extra = '') => `<text x="${x}" y="${y}" font-family="${SANS}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${extra}>${escape(string)}</text>`;
/** Breaks a sentence into lines of at most `most` letters. */
const wrap = (string, most) => string.split(' ').reduce((lines, word) => { if ((lines.at(-1) + ' ' + word).trim().length > most) lines.push(word); else lines[lines.length - 1] = (lines.at(-1) + ' ' + word).trim(); return lines; }, ['']);
const ease = u => u * u * u * (u * (u * 6 - 15) + 10);
const one = v => +v.toFixed(2);
// Everything is timed from one clock that restarts itself, so the whole route loops.
const when = seconds => `clock.begin+${one(seconds)}s`;
const clock = loop => `<rect width="0" height="0"><animate id="clock" attributeName="x" begin="0s;clock.end" dur="${loop}s" values="0;0"/></rect>`;
/** Shows something only between two moments of the loop. */
const during = (from, to, show = 'inline') => `<set attributeName="display" to="${show}" begin="${when(from)}" dur="${one(to - from)}s"/>`;
/** Plays a list of values over one leg and then holds the last one. */
const over = (leg, attribute, values, kind = '') => `<animate${kind ? 'Transform' : ''} attributeName="${attribute}"${kind ? ` type="${kind}"` : ''} begin="${when(leg.at)}" dur="${leg.long}s" values="${values.join(';')}" fill="freeze"/>`;

// How the lines fade toward the edges. When the camera is down at a project the right side fades too, to leave room for words.
const FADES = {
  flat: { across: [[0, 0], [0.07, 1], [0.5, 1], [0.93, 1], [1, 0]], down: [[0, 0], [0.14, 1], [0.7, 1], [0.875, 0]] },
  down: { across: [[0, 0], [0.05, 1], [0.5, 1], [0.64, 0.22], [1, 0.1]], down: [[0, 0], [0.24, 1], [0.86, 1], [0.99, 0]] },
  low: { across: [[0, 0], [0.07, 1], [0.5, 1], [0.93, 1], [1, 0]], down: [[0, 0], [0.24, 1], [0.86, 1], [0.99, 0]] },
  range: { across: [[0, 0], [0.04, 1], [0.5, 1], [0.96, 1], [1, 0]], down: [[0, 0], [0.08, 1], [0.86, 1], [0.99, 0]] },
};
const fadeAt = stop => FADES[!stop ? 'flat' : stop === 'low' || stop === 'range' ? stop : 'down'];

/** The ruled sheet as a list of camera positions sees it, keeping only the stretch of each rule that ever shows. */
function sheetFor(cams, sheets = null, fine = false) {
  const shots = cams.map(() => []);
  for (const [r, rule] of RULES.entries()) {
    // `sheets` gives the sheet a different shape for each picture, for when the sheet itself moves.
    const drawn = cams.map((cam, k) => drawRule(cam, sheets ? sheets[k][r] : rule));
    if (!drawn.some(d => d && d.visible)) continue;
    // A rule the camera cannot see at one moment waits where it was last seen, so it never sweeps across the picture.
    const filled = drawn.map((d, k) => { for (let j = 0; j < cams.length; j++) { const near = drawn[k - j] || drawn[k + j]; if (near) return near.points; } });
    let first = Infinity, last = -1;
    for (const points of filled) for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i];
      if (Math.max(ax, bx) > -8 && Math.min(ax, bx) < W + 8 && Math.max(ay, by) > -8 && Math.min(ay, by) < H + 8) { first = Math.min(first, i - 1); last = Math.max(last, i); }
    }
    if (last < 0) continue;
    filled.forEach((points, k) => {
      // Whole numbers on the way, tenths at the end. Each point is written as its step from the one before, which is shorter.
      const unit = fine || k === cams.length - 1 ? 10 : 1, at = points.slice(first, last + 1).map(([x, y]) => [Math.round(x * unit), Math.round(y * unit)]);
      shots[k].push(`M${at[0][0] / unit} ${at[0][1] / unit}l` + at.slice(1).map(([x, y], i) => `${(x - at[i][0]) / unit} ${(y - at[i][1]) / unit}`).join(' ').replace(/ -/g, '-'));
    });
  }
  return shots.map(lines => lines.join(''));
}

/**
 * A year of work as a mountain range: one ridge for each day of the week, one peak for each day, taller for a busier day.
 * It stands just behind the projects. Each ridge is returned as the camera sees it at each moment.
 */
function ridgesFor(cams, year) {
  const ridges = [];
  for (let day = 0; day < 7; day++) {   // Sunday is the far ridge, Saturday the near one
    const y = -108 + day * 13, points = [[-8, y, 0], ...year.weeks.map((week, w) => [8 + w * 16, y, TALL * Math.sqrt(week[day] || 0)]), [8 + year.weeks.length * 16, y, 0]];
    ridges.push(cams.map((cam, k) => {
      const unit = k === cams.length - 1 ? 10 : 1;
      const at = points.map(point => { const eye = seen(cam, point), [x, py] = onScreen(cam, [eye[0], eye[1], Math.max(eye[2], NEAR)]); return [Math.round(Math.max(-1500, Math.min(W + 1500, x)) * unit), Math.round(Math.max(-1500, Math.min(H + 1500, py)) * unit)]; });
      return `M${at[0][0] / unit} ${at[0][1] / unit}l` + at.slice(1).map(([x, py], i) => `${(x - at[i][0]) / unit} ${(py - at[i][1]) / unit}`).join(' ').replace(/ -/g, '-');
    }));
  }
  return ridges;
}
const TALL = 7;   // how tall one contribution makes a peak (the height grows with the square root of the count)

/** The camera's route and everything fixed as seen along it. It only changes when the year's numbers do, so it is worked out once and kept. */
const kept = new Map();
function route(intro = false, year = null, tour = true) {
  const id = `${intro}${tour}${year ? JSON.stringify(year.weeks) : ''}`;
  if (!kept.has(id)) {
    if (kept.size > 5) kept.clear();
    const planned = plan(intro, !!year, tour);
    kept.set(id, {
      ...planned, flatSheet: sheetFor([camera(pose(null))])[0],
      legs: planned.legs.map(leg => { const poses = Array.from({ length: leg.shots }, (_, k) => between(pose(leg.from), pose(leg.to), ease(k / (leg.shots - 1)))), cams = poses.map(camera); return { ...leg, poses, cams, paths: sheetFor(cams), ridges: year ? ridgesFor(cams, year) : [] }; }),
    });
  }
  return kept.get(id);
}

// What the plain page says before it tips over: the same words as the real README's image descriptions.
const LINK = { dark: '#4493f8', light: '#0969da' };

/** The page of plain text, laid out the way GitHub lays out a README, and tipping over with the camera. */
function plainPage(c, theme, leg, loop) {
  const name = key => PROJECTS[key].name, link = LINK[theme];
  const lines = [
    { on: 'wide', y: 20, size: 20, weight: 600, parts: [["Stuff I've built", c.fg]] },
    ...KEYS.map((key, i) => ({ on: 'wide', y: 58 + 28 * i, x: 32, size: 16, weight: 400, dot: [20, -5.5, 2.8], parts: [[name(key), link], [': ' + PROJECTS[key].fact, c.fg]] })),
    // On a phone the picture is small, so there the page says less, in much bigger letters.
    { on: 'narrow', y: 52, size: 46, weight: 600, parts: [["Stuff I've built", c.fg]] },
    { on: 'narrow', y: 124, size: 34, weight: 400, parts: [[KEYS.slice(0, 4).map(name).join(', ') + ',', link]] },
    { on: 'narrow', y: 176, size: 34, weight: 400, parts: [[KEYS.slice(4).map(name).join(' and '), link]] },
  ];
  // A line of text lying on the sheet stays a straight, level line while the camera only tips, so each line needs just a place and a size.
  const play = (kind, values) => `<animateTransform attributeName="transform" type="${kind}" begin="${when(leg.at)}" dur="${leg.long}s" values="${values.join(';')}"/>`;
  const drawn = lines.map(l => {
    const lie = leg.cams.map(cam => { const at = y => onScreen(cam, seen(cam, [0, y - DROP, 0])), [x, y] = at(l.y), eye = seen(cam, [0, l.y - DROP, 0]); return { x, y, wide: cam.lens / eye[2], tall: y - at(l.y - 1)[1] }; });
    const dot = l.dot ? `<circle cx="${l.dot[0]}" cy="${l.dot[1]}" r="${l.dot[2]}" fill="${c.fg}"/>` : '';
    return `<g class="${l.on}"><g transform="translate(0 ${l.y})">${play('translate', lie.map(s => `${one(s.x)} ${one(s.y)}`))}<g>${play('scale', lie.map(s => `${+s.wide.toFixed(3)} ${+s.tall.toFixed(3)}`))}${dot}<text x="${l.x || 0}" y="0" font-family="${SANS}" font-size="${l.size}" font-weight="${l.weight}">${l.parts.map(([string, fill]) => `<tspan fill="${fill}">${escape(string)}</tspan>`).join('')}</text></g></g></g>`;
  }).join('\n');
  return `<g><animate attributeName="opacity" begin="${when(leg.at)}" dur="${leg.long}s" values="1;1;0;0" keyTimes="0;0.3;0.62;1" fill="freeze"/>
${drawn}</g>`;
}

// ------------------------------------------------------------------ a living sheet
// Without the tour the picture settles on the whole row and stays there. These are ways for the sheet to keep moving.
const TAU = Math.PI * 2;
/** A path that plays `frames` over and over from `at`, after first playing `lead` once if there is one. */
function looping(frames, at, dur, look, lead = null) {
  const loop = `<path display="none" d="${frames[0]}" ${look}>${during(at + (lead ? dur : 0), HOLD)}<animate attributeName="d" begin="${when(at + (lead ? dur : 0))}" dur="${dur}s" values="${frames.join(';')}" repeatCount="indefinite"/></path>`;
  return (lead ? `<path display="none" d="${lead[0]}" ${look}>${during(at, at + dur)}<animate attributeName="d" begin="${when(at)}" dur="${dur}s" values="${lead.join(';')}" fill="freeze"/></path>` : '') + loop;
}
/** The sheet lifted by `rise(x, y, t)` at `count` moments of one period, plus the lead-in where the lift grows from nothing. */
function swaying(cam, rise, count) {
  const at = (t, grow) => rulesBy((x, y) => { const [px, py, pz] = onSheet(x, y); return [px, py, pz + grow * rise(px, py, t)]; });
  const moments = Array.from({ length: count + 1 }, (_, k) => k / count);
  const cams = moments.map(() => cam);
  return { loop: sheetFor(cams, moments.map(t => at(t, 1)), true), lead: sheetFor(cams, moments.map(t => at(t, t)), true) };
}
/** How far each project moves on screen as the sheet under it rises and falls. */
function bobbing(cam, rise, count, at, dur) {
  const bob = {};
  for (const key of KEYS) {
    const t = THINGS[key], [, , base] = onSheet(t.x, t.y), still = onScreen(cam, seen(cam, [t.x, t.y, base]));
    const shift = grow => Array.from({ length: count + 1 }, (_, k) => { const u = k / count, p = onScreen(cam, seen(cam, [t.x, t.y, base + (grow ? u : 1) * rise(t.x, t.y, u)])); return `${one(p[0] - still[0])} ${one(p[1] - still[1])}`; }).join(';');
    bob[key] = `<animateTransform attributeName="transform" type="translate" begin="${when(at)}" dur="${dur}s" values="${shift(true)}" fill="freeze"/><animateTransform attributeName="transform" type="translate" begin="${when(at + dur)}" dur="${dur}s" values="${shift(false)}" repeatCount="indefinite"/>`;
  }
  return bob;
}
const EFFECTS = {
  calm: { sheet: false, draw: () => ({ under: '', over: '', bob: {} }) },
  // The sheet keeps sliding toward you under the projects, like a slow conveyor, and its lines bend around each one as they pass.
  flow: {
    sheet: true,
    draw({ line, at, cam }) {
      const count = 10, frames = sheetFor(Array(count + 1).fill(cam), Array.from({ length: count + 1 }, (_, k) => rulesBy((x, y) => onSheet(x, y + 22 * k / count))), true);
      return { under: '', over: looping(frames, at, 2.6, line), bob: {} };
    },
  },
  // A long, slow swell rolls across the sheet and the projects ride it.
  swell: {
    sheet: true,
    draw({ line, at, cam }) {
      const count = 16, dur = 5.2, rise = (x, y, t) => 7 * Math.sin(TAU * ((0.55 * x + 0.84 * y) / 300 - t));
      const { loop, lead } = swaying(cam, rise, count);
      return { under: '', over: looping(loop, at, dur, line, lead), bob: bobbing(cam, rise, count, at, dur) };
    },
  },
  // Each project sends a ring out across the sheet in turn, like a drop landing in still water.
  ripple: {
    sheet: true,
    draw({ line, at, cam }) {
      const count = 28, dur = 7, speed = 45;
      const rise = (x, y, t) => KEYS.reduce((sum, key, i) => {
        const p = THINGS[key], age = ((t - i / KEYS.length) % 1 + 1) % 1 * dur, reach = speed * age, r = Math.hypot(x - p.x, y - p.y);
        return sum + 11 * Math.min(1, age / 0.4) * Math.exp(-reach / 170) * Math.exp(-(((r - reach) / 26) ** 2)) * Math.sin((r - reach) / 26 * Math.PI);
      }, 0);
      const { loop, lead } = swaying(cam, rise, count);
      return { under: '', over: looping(loop, at, dur, line, lead), bob: bobbing(cam, rise, count, at, dur) };
    },
  },
  // Light runs along the sheet's lines from the far distance into each project, one after another.
  signal: {
    sheet: false,
    draw({ c, at, cam }) {
      let over = '';
      KEYS.forEach((key, i) => {
        const t = THINGS[key], x = X0 + 22 * Math.round((t.x - X0) / 22);
        const drawn = drawRule(cam, stops(Y0, t.y, x, 'y').filter(y => y <= t.y).concat(t.y).map(y => onSheet(x, y)));
        if (!drawn) return;
        const d = 'M' + drawn.points.map(([px, py]) => `${one(px)} ${one(py)}`).join('L');
        const runner = (length, width, opacity) => `<path d="${d}" pathLength="1" fill="none" stroke="${c.purple}" stroke-width="${width}" stroke-linecap="round" stroke-opacity="${opacity}" stroke-dasharray="${length} 3" stroke-dashoffset="${length}"><animate attributeName="stroke-dashoffset" begin="${when(at + 0.45 * i)}" dur="2.7s" values="${length};${one(length - 1.3)}" repeatCount="indefinite"/></path>`;
        over += runner(0.3, 1.4, 0.3) + runner(0.05, 2.2, 0.95);
      });
      return { under: '', over, bob: {} };
    },
  },
  // Both at once: the sheet slides toward you while light runs along its lines into each project.
  stream: {
    sheet: true,
    draw(args) {
      const a = EFFECTS.flow.draw(args), b = EFFECTS.signal.draw(args);
      return { under: '', over: a.over + b.over, bob: {} };
    },
  },
};

/** Draws the picture: the flat sheet, and the whole flight around it. */
export function scene({ theme = 'dark', facts = {}, intro = false, year = null, sliced = false, tour = true, bg = 'calm' }) {
  if (!intro) tour = true;
  if (!intro) year = null;   // the range belongs to the version that starts as plain text
  const c = THEMES[theme], line = `fill="none" stroke="${c.border}" stroke-width="1"`;
  const { legs, flatSheet, loop, visit, rise } = route(intro, year, tour);
  const flight = [legs[0].at, intro ? HOLD : legs.at(-1).at + legs.at(-1).long];   // from the first move to the last landing

  // The ruled sheet: one still drawing for the flat view, and one moving drawing for each leg, shown in turn.
  let sheet = `<path d="${flatSheet}" ${line}>${during(flight[0], flight[1], 'none')}</path>`;
  const settled = legs.at(-1).at + legs.at(-1).long, effect = !tour ? EFFECTS[bg] : null;
  legs.forEach((leg, i) => {
    const paths = leg.paths;
    const shown = during(leg.at, i + 1 < legs.length ? legs[i + 1].at : effect?.sheet ? settled : flight[1]);
    sheet += `<path display="none" d="${paths.at(-1)}" ${line}>${shown}${over(leg, 'd', paths)}</path>`;
    // The year's ridges, far one first. Each is filled with the page colour, so it hides what is behind it.
    for (const ridge of leg.ridges) sheet += `<path display="none" d="${ridge.at(-1)}" fill="${c.canvas}" stroke="${c.purple}" stroke-width="1.3" stroke-linejoin="round">${shown}${over(leg, 'd', ridge)}</path>`;
  });

  // Once the page has settled, the sheet comes alive in one of a few ways.
  let extra = { under: '', over: '', bob: {} };
  if (effect) extra = effect.draw({ c, line, at: settled, cam: legs.at(-1).cams.at(-1), rise });

  // The fades toward the edges change from stop to stop.
  const fade = (id, x2, y2) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${x2}" y2="${y2}">${FADES.flat[id].map(([at, on], i) => {
    const moves = legs.map(leg => { const [a, b] = [fadeAt(leg.from)[id][i], fadeAt(leg.to)[id][i]]; return (a[0] !== b[0] ? over(leg, 'offset', [a[0], b[0]]) : '') + (a[1] !== b[1] ? over(leg, 'stop-opacity', [a[1], b[1]]) : ''); }).join('');
    return `<stop offset="${at}" stop-color="#fff" stop-opacity="${on}">${moves}</stop>`;
  }).join('')}</linearGradient><mask id="m${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="url(#${id})"/></mask>`;

  // The projects stand on the sheet and always face the camera.
  let css = '';
  const flat = camera(pose(null));
  const standing = {};
  for (const key of KEYS) {
    const t = THINGS[key], made = OBJECTS[key](c, ZONES[KEYS.indexOf(key)]);
    css += made.css + '\n';
    const track = (cam, p) => {
      const eye = seen(cam, [t.x, t.y, 0]), ahead = Math.max(eye[2], NEAR), [x, y] = onScreen(cam, [eye[0], eye[1], ahead]);
      // Anything well in front of what the camera is looking at fades out, so it does not block the view.
      return { x, y, size: cam.lens / ahead, show: Math.max(0, Math.min(1, (eye[2] / p.away - 0.72) / 0.2)) };
    };
    const rest = track(flat, pose(null));
    // While the plain page tips over there are no projects yet. Each one rises out of the landscape afterwards, in its turn.
    const land = legs.find(leg => leg.to === 'low'), early = legs.indexOf(land);
    const tracks = legs.map((leg, i) => leg.cams.map((cam, k) => { const s = track(cam, leg.poses[k]); return i <= early && (leg.to === 'low' || leg.to === 'range') ? { ...s, size: 0 } : s; }));
    const full = intro ? track(land.cams.at(-1), land.poses.at(-1)).size : 0;
    const rising = intro ? `<animateTransform attributeName="transform" type="scale" begin="${when(rise[key])}" dur="${RISE}s" values="0;${one(full * 1.1)};${one(full)}" keyTimes="0;0.62;1" calcMode="spline" keySplines=".2 .7 .3 1;.4 0 .6 1" fill="freeze"/>` : '';
    standing[key] = `<g>${extra.bob[key] || ''}<g transform="translate(${one(rest.x)} ${one(rest.y)})">${legs.map((leg, i) => over(leg, 'transform', tracks[i].map(s => `${one(s.x)} ${one(s.y)}`), 'translate') + over(leg, 'opacity', tracks[i].map(s => one(s.show)))).join('')}<g transform="scale(${one(rest.size)})">${legs.map((leg, i) => over(leg, 'transform', tracks[i].map(s => one(s.size)), 'scale')).join('')}${rising}${SHRINK[key] ? `<g transform="scale(${SHRINK[key]})">${made.svg}</g>` : made.svg}</g></g></g>`;
  }
  // Far ones are drawn first. Which end of the row is far depends on which side the camera is on, so there are two
  // stacks in opposite order, and the picture swaps them at the moment the camera crosses over.
  // Without the tour the camera stays square on, so one stack is enough.
  const cross = legs.find(leg => sideOf(leg.from) * sideOf(leg.to) < 0), swap = cross ? [cross.at + cross.long / 2, flight[1]] : [HOLD - 1, HOLD];
  const stacks = `<g>${during(swap[0], swap[1], 'none')}${[...KEYS].reverse().map(key => standing[key]).join('\n')}</g>
<g display="none">${during(swap[0], swap[1])}${KEYS.map(key => standing[key]).join('\n').replace(/id="(\w+)"/g, 'id="$1b"').replace(/url\(#(\w+)\)/g, 'url(#$1b)')}</g>`;

  // The words about each project, shown while the camera is there.
  const panels = KEYS.filter(key => visit(key)).map(key => {
    // `facts` are things the server has just checked, added after the fixed ones.
    const p = PROJECTS[key], lines = [...BEST[key], ...(facts[key] || [])].slice(0, 4), x = 540, [arrive, leave] = visit(key), start = arrive - 0.45, long = leave - start + 0.2;
    const body = (list, left, from, gap, size) => list.map((text, i) => `<circle cx="${left + 3.5}" cy="${from - size * 0.34 + i * gap}" r="3.5" fill="${c.purple}"/>` + words(left + 17, from + i * gap, text, size, 400, c.fg)).join('');
    // On a phone the picture is small, so the name and the first three lines are drawn much larger instead.
    return `<g opacity="0"><animate attributeName="opacity" begin="${when(start)}" dur="${one(long)}s" values="0;1;1;0" keyTimes="0;${one(0.5 / long)};${one(1 - 0.35 / long)};1"/><animateTransform attributeName="transform" type="translate" begin="${when(start)}" dur="0.6s" values="0 9;0 0" calcMode="spline" keySplines=".2 .8 .3 1"/>
<g class="wide">${words(x, 62, p.name, 28, 600, c.fg)}${body(lines, x, 96, 25, 14)}</g><g class="narrow" transform="translate(452 0) scale(1.75)">${words(0, 36, p.name, 24, 600, c.fg)}${body(PHONE[key], 0, 64, 24, 13)}</g></g>`;
  }).join('\n');
  css += `.still{display:none}.drift,.kfloat{animation:none}.narrow{display:none}@media (max-width:${sliced ? +(520 / KEYS.length).toFixed(1) : 520}px){.wide{display:none}.narrow{display:inline}}\n@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;
  let world = `${extra.under}<g mask="url(#macross)"><g mask="url(#mdown)">${sheet}${extra.over}</g></g>\n${stacks}`;
  // With the intro, the sheet and the projects are not there at first: they show up as the page tips, and leave again at the end.
  if (intro) world = `<g opacity="0"><animate attributeName="opacity" begin="${when(legs[0].at)}" dur="${one(legs[0].long * 0.5)}s" values="0;1" fill="freeze"/>\n${world}</g>\n${plainPage(c, theme, legs[0], loop)}`;
  // A sliced picture has no size of its own, so each slice takes its shape from the part of the picture it shows.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"${sliced ? '' : ` width="${W}" height="${H}"`} role="img" aria-label="${intro ? 'Stuff I\'ve built. A page of plain text that tips over backward and turns out to be a ruled sheet with six projects standing on it' : 'Six projects resting on one ruled sheet'}: ${KEYS.map(key => PROJECTS[key].name).join(', ')}. The camera flies down and visits each one.">
<!-- Not a video and not a GIF. No script runs here either: the camera's whole route is written into this file. -->
<style>${css}</style>
<defs>${fade('across', W, 0)}${fade('down', 0, H)}</defs>
${clock(loop)}
${world}
${panels}
</svg>
`;
}

/** The caption under each project. It lights up while the camera is visiting it. */
/** A caption too wide for its slot is split into two lines at the space that leaves them most even. */
function fit(text, most = 26) {
  if (text.length <= most) return [text];
  const cuts = [...text.matchAll(/ /g)].map(m => m.index);
  const at = cuts.reduce((best, i) => Math.abs(text.length - 2 * i) < Math.abs(text.length - 2 * best) ? i : best);
  return [text.slice(0, at), text.slice(at + 1)];
}
export function button({ theme = 'dark', key, intro = false, year = false, tour = true }) {
  if (!intro) tour = true;
  const c = THEMES[theme], [, from, to] = STRIPS.find(strip => strip[0] === key), wide = to - from, p = PROJECTS[key];
  // Without the tour the camera never visits a project, so no caption lights up.
  const { loop, end, visit, rise } = plan(intro, intro && year, tour), span = intro ? end + 1 : loop, [arrive, leave] = visit(key) || [-9, -9], pc = seconds => +(seconds / span * 100).toFixed(3) + '%';
  const run = intro ? `${span}s 1 forwards` : `${span}s infinite`;   // with the intro the tour runs once
  const lit = (name, off, on) => `@keyframes ${name}{0%,${pc(arrive - 0.5)}{${off}}${pc(arrive)},${pc(leave)}{${on}}${pc(leave + 0.5)},100%{${off}}}.${name}{animation:${name} ${run}}`;
  // With the intro there is no caption until its project has risen out of the landscape.
  const shown = intro ? `@keyframes shown{0%,${pc(rise[key] + 0.2)}{opacity:0}${pc(rise[key] + 0.8)},100%{opacity:1}}.shown{animation:shown ${run}}` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} 60" width="${wide}" height="60" role="img" aria-label="${escape(p.alt)}">
<style>${tour ? lit('name', `fill:${c.fg}`, `fill:${c.purple}`) + lit('mark', 'opacity:0', 'opacity:1') : ''}${shown}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<g${intro ? ' class="shown" opacity="0"' : ''}>${words(wide / 2, 19, p.name, 14.5, 600, c.fg, 'middle', ' class="name"')}${fit(p.fact).map((line, i) => words(wide / 2, 35 + 13.5 * i, line, 11, 400, c.muted, 'middle')).join('')}<path class="mark" opacity="0" d="M${wide / 2 - 16} 56.5h32" stroke="${c.purple}" stroke-width="2" stroke-linecap="round"/></g>
</svg>
`;
}
