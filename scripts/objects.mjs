// The six project drawings and the sheet's pull, shared with the flat build.
const SANS = `-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif`;
const THEMES = {
  dark: { fg: '#f0f6fc', muted: '#9198a1', border: '#3d444d', canvas: '#0d1117', purple: '#ab7df8' },
  light: { fg: '#1f2328', muted: '#59636e', border: '#d1d9e0', canvas: '#ffffff', purple: '#8250df' },
};
const PROJECTS = {
  clash: { name: 'Clash Lens', href: 'https://clashlens.net', fact: 'Clash of Clans ranked analytics', alt: 'Clash Lens. Every Legend League day in Clash of Clans, tracked live.' },
  kite: { name: 'Kite', href: 'https://github.com/zzzubair/kite', fact: 'Local memory for AI agents', alt: 'Kite. Memory for AI agents in one plain-text file.' },
  wake: { name: 'Wake', href: 'https://github.com/zzzubair/hermes-wake', fact: 'Agents that message you', alt: 'Wake. Lets an AI agent message you first.' },
  agenda: { name: 'Agenda', href: 'https://github.com/zzzubair/hermes-agenda', fact: 'A todo list for AI agents', alt: 'Agenda. A todo list an AI agent keeps for itself.' },
  nonogram: { name: 'Nonogram', href: 'https://github.com/zzzubair/embedded-nonogram-solver', fact: 'Custom FPGA puzzle solver', alt: 'Nonogram solver. Puzzle solver on a Zybo Z7 FPGA.' },
  airfoil: { name: 'Airfoil', href: 'https://github.com/zzzubair/parallel-airfoil-solver', fact: 'CFD simulation on CUDA', alt: 'Airfoil solver. One CFD solver written three ways.' },
};
const W = 846, H = 224;
// Six equal slots, one per project, so no project looks more important than another.
const STRIPS = ['clash', 'kite', 'wake', 'agenda', 'nonogram', 'airfoil'].map((key, i) => [key, 141 * i, 141 * (i + 1)]);
const THINGS = { clash: { x: 70.5, y: 96, r: 25 }, kite: { x: 211.5, y: 86, r: 25 }, wake: { x: 352.5, y: 100, r: 24 }, agenda: { x: 493.5, y: 94, r: 24 }, nonogram: { x: 634.5, y: 102, r: 25 }, airfoil: { x: 775.5, y: 94, r: 24 } };

const n = value => +value.toFixed(2);
const pct = value => +(value * 100).toFixed(3) + '%';
const text = (x, y, string, size, weight, fill) => `<text x="${x}" y="${y}" font-family="${SANS}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="middle">${string.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;

// ---------------------------------------------------------------- timing
const START = 0.3;
const landing = index => 0.25 + index * 0.14 + 0.45; // when each object touches the sheet
const SINE_OUT = 'cubic-bezier(.39,.58,.57,1)', SINE_IN = 'cubic-bezier(.47,0,.75,.72)', SWING = 'cubic-bezier(.4,0,.6,1)', SNAP = 'cubic-bezier(.2,.8,.3,1)';
const spline = css => css === 'linear' ? '0 0 1 1' : css.slice(13, -1).replace(/,/g, ' ');
/** Keyframes that swing there and back like a pendulum: rest, +1, rest, -1, rest. */
const swing = (name, at) => `@keyframes ${name}{0%{transform:${at(0)};animation-timing-function:${SINE_OUT}}25%{transform:${at(1)};animation-timing-function:${SINE_IN}}50%{transform:${at(0)};animation-timing-function:${SINE_OUT}}75%{transform:${at(-1)};animation-timing-function:${SINE_IN}}100%{transform:${at(0)}}}`;
const SWING_EASES = [SINE_OUT, SINE_IN, SINE_OUT, SINE_IN];
/** Keyframes from a list of [seconds, css, easing to the next] over a loop of `period` seconds. */
const frames = (name, period, list) => `@keyframes ${name}{${list.map(([at, css, ease]) => `${pct(at / period)}{${css}${ease ? `;animation-timing-function:${ease}` : ''}}`).join('')}}`;

// ---------------------------------------------------------------- the sheet
const things = Object.entries(THINGS).map(([key, thing]) => ({ key, ...thing }));
const pull = (w, x, y) => { const dx = w.x - x, dy = w.y - y, g = 0.5 * Math.exp(-(dx * dx + dy * dy) / (3.4 * w.r * w.r)); return [dx * g, dy * g]; };
const resting = (x, y) => { let sx = 0, sy = 0; for (const w of things) { const p = pull(w, x, y); sx += p[0]; sy += p[1]; } return [sx, sy]; };
// How much of an object's changing weight a point feels: all of it nearby, none at the edge of its reach.
const reach = t => t >= 1 ? 0 : t <= 0.4 ? 1 : (u => 1 - u * u * (3 - 2 * u))((t - 0.4) / 0.6);

const ZONES = STRIPS.map(([key, from, to], index) => {
  const thing = THINGS[key];
  // Its reach stops short of the cuts it shares with a neighbour. The outer edges of the sheet are faded out anyway.
  const room = Math.min(index === 0 ? Infinity : thing.x - from, index === STRIPS.length - 1 ? Infinity : to - thing.x, 124);
  return { key, from, to, index, thing, reach: room - 9 };
});

/** Where a point of the sheet sits when this zone's object weighs `a` more and has moved by (sx, sy). */
function place(zone, x, y, { a = 0, sx = 0, sy = 0 } = {}) {
  const [rx, ry] = resting(x, y), w = zone.thing;
  const felt = reach(Math.hypot(w.x - x, w.y - y) / zone.reach);
  let ex = 0, ey = 0;
  if (felt > 0) {
    const own = pull(w, x, y);
    ex += a * own[0] * felt; ey += a * own[1] * felt;
    if (sx || sy) { const moved = pull({ ...w, x: w.x + sx, y: w.y + sy }, x, y); ex += (moved[0] - own[0]) * felt; ey += (moved[1] - own[1]) * felt; }
  }
  return [x + rx + ex, y + ry + ey, felt];
}

const STEP = 8, MARGIN = 26;
/** The ruled lines of one zone as lists of points, each marked with whether this zone's object can move it. */
function lines(zone) {
  const all = [];
  const x0 = zone.from - MARGIN - (zone.index === 0 ? 14 : 0), x1 = zone.to + MARGIN + (zone.index === STRIPS.length - 1 ? 14 : 0);
  const mark = (x, y) => [x, y, place(zone, x, y)[2] > 0];
  for (let y = -55; y <= H + 60; y += 22) { if (y < -34 || y > 190) continue; const line = []; for (let x = x0; x <= x1 + 0.01; x += STEP) line.push(mark(x, y)); all.push(line); }
  for (let x = -55; x <= 906; x += 22) { if (x < x0 || x > x1) continue; const line = []; for (let y = -42; y <= 200; y += STEP) line.push(mark(x, y)); all.push(line); }
  return all;
}
/**
 * One zone's lines as a path: either the stretch of each line its object can move, or the rest of it.
 * Every state has the same points, so one can be animated into another. The two halves share their end points, so they join.
 */
function rules(zone, state, moving) {
  let d = '';
  const run = points => {
    if (points.length < 2) return;
    d += 'M';
    for (const [x, y, felt] of points) {
      const [px, py] = place(zone, x, y, state);
      if (felt && ((zone.index > 0 && px < zone.from + 1) || (zone.index < STRIPS.length - 1 && px > zone.to - 1))) throw new Error(`${zone.key}: a moving point reaches the cut at x=${px.toFixed(1)}`);
      d += `${+px.toFixed(1)} ${+py.toFixed(1)} `;
    }
  };
  for (const line of lines(zone)) {
    const first = line.findIndex(point => point[2]), last = line.findLastIndex(point => point[2]);
    if (first < 0) { if (!moving) run(line); continue; }
    const a = Math.max(0, first - 1), b = Math.min(line.length - 1, last + 1);
    if (moving) run(line.slice(a, b + 1)); else { run(line.slice(0, a + 1)); run(line.slice(b)); }
  }
  return d.trim();
}
const smil = (attribute, { values, times, eases, dur, begin = 0, loop = false, freeze = false }) => `<animate attributeName="${attribute}" begin="${begin}s" dur="${n(dur)}s" values="${values.join(';')}"${times ? ` keyTimes="${times.map(t => +(t / dur).toFixed(4)).join(';')}"` : ''} calcMode="spline" keySplines="${eases.map(spline).join(';')}"${loop ? ' repeatCount="indefinite"' : ''}${freeze ? ' fill="freeze"' : ''}/>`;

// ---------------------------------------------------------------- nonogram
const HEART = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000', '0000000'];
/** Solves the picture from its row and column clues, one line at a time, and returns the order it found the cells in. */
function solve(picture) {
  const size = picture.length, grid = picture.map(line => [...line].map(Number));
  const clue = line => line.join('').split('0').filter(Boolean).map(run => run.length);
  const rows = grid.map(clue), cols = grid[0].map((_, i) => clue(grid.map(line => line[i])));
  const known = grid.map(line => line.map(() => -1));
  // Every way to lay the clue's runs along the line that agrees with what is known; a cell that is the same in all of them is settled.
  const settle = (runs, line) => {
    const agreed = Array(size).fill(null);
    const lay = (run, from, cells) => {
      if (run === runs.length) {
        const whole = cells.concat(Array(size - cells.length).fill(0));
        if (whole.every((v, k) => line[k] === -1 || line[k] === v)) whole.forEach((v, k) => { agreed[k] = agreed[k] === null || agreed[k] === v ? v : -1; });
        return;
      }
      const after = runs.slice(run + 1).reduce((sum, r) => sum + r + 1, 0);
      for (let start = from; start + runs[run] + after <= size; start++) lay(run + 1, start + runs[run] + 1, cells.concat(Array(start - cells.length).fill(0), Array(runs[run]).fill(1), run < runs.length - 1 ? [0] : []));
    };
    lay(0, 0, []);
    return agreed;
  };
  const steps = [];
  for (let changed = true; changed;) {
    changed = false;
    for (const [kind, clues] of [['row', rows], ['col', cols]]) clues.forEach((runs, index) => {
      const line = kind === 'row' ? known[index] : known.map(l => l[index]);
      const filled = []; let learned = false;
      settle(runs, line).forEach((v, k) => {
        if (v === null || v === -1 || line[k] !== -1) return;
        const [r, c] = kind === 'row' ? [index, k] : [k, index];
        known[r][c] = v; learned = true; if (v === 1) filled.push([r, c]);
      });
      if (learned) { steps.push({ kind, index, filled }); changed = true; }
    });
  }
  if (known.some((line, r) => line.some((v, c) => v !== grid[r][c]))) throw new Error('The nonogram cannot be solved line by line');
  return steps;
}

/** The NACA 2412 section as a closed outline, nose at (x, y), `chord` long. */
function naca(x0, y0, chord) {
  const m = 0.02, p = 0.4, thick = 0.12, upper = [], lower = [];
  for (let k = 0; k <= 40; k++) {
    const x = (1 - Math.cos(Math.PI * k / 40)) / 2;
    const half = 5 * thick * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const camber = x < p ? m / p ** 2 * (2 * p * x - x * x) : m / (1 - p) ** 2 * (1 - 2 * p + 2 * p * x - x * x);
    upper.push([x0 + x * chord, y0 - (camber + half) * chord]); lower.push([x0 + x * chord, y0 - (camber - half) * chord]);
  }
  return { upper, lower };
}

// ---------------------------------------------------------------- the objects
// Each returns its drawing, its styles, and how its weight on the sheet changes over one loop.
const OBJECTS = {
  // A magnifying glass over a day of trophies. A new result arrives every few seconds and the glass drifts along the sheet.
  clash({ fg: ink, canvas: fill, purple: accent, border: shine }, zone) {
    const R = 46, beat = 2.4, count = 12, loop = beat * count;
    const heights = [16, -2, 8, -18, -6, -24, -10, 6, -8, 10, -4, 22];
    const trace = Array.from({ length: count + 8 }, (_, j) => [-40 + 14 * j, heights[j % count]]);
    let tick = '@keyframes tick{';
    for (let k = 0; k < count; k++) tick += `${pct(k / count)}{transform:translateX(${-14 * k}px)}${pct((k + 0.7) / count)}{transform:translateX(${-14 * k}px);animation-timing-function:cubic-bezier(.5,0,.2,1)}`;
    tick += `100%{transform:translateX(${-14 * count}px)}}`;
    const pings = trace.slice(5, 5 + count).map(([x, y], k) => `<g transform="translate(${x} ${y})"><circle r="4.4" class="ping" style="animation-delay:${n(START + k * beat)}s" fill="none" stroke="${accent}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></g>`).join('');
    return {
      svg: `<g class="drift"><line x1="${n(R * 0.72)}" y1="${n(R * 0.72)}" x2="${n(R * 1.42)}" y2="${n(R * 1.42)}" stroke="${ink}" stroke-width="11" stroke-linecap="round"/><line x1="${n(R * 0.9)}" y1="${n(R * 0.9)}" x2="${n(R * 1.38)}" y2="${n(R * 1.38)}" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>
<circle r="${R}" fill="${fill}" stroke="${ink}" stroke-width="5"/><clipPath id="glass"><circle r="${R - 2.5}"/></clipPath>
<g clip-path="url(#glass)"><g class="tick"><polyline points="${trace.map(point => point.join(',')).join(' ')}" fill="none" stroke="${ink}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${trace.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4.4" fill="${i % 3 === 2 ? accent : fill}" stroke="${ink}" stroke-width="2"/>`).join('')}${pings}</g></g>
<path d="M${n(-R * 0.62)} ${n(-R * 0.3)}A${n(R * 0.7)} ${n(R * 0.7)} 0 0 1 ${n(-R * 0.1)} ${n(-R * 0.68)}" fill="none" stroke="${shine}" stroke-width="4" stroke-linecap="round"/></g>`,
      css: `${tick}.tick{animation:tick ${n(loop)}s ${START}s infinite}
.ping{opacity:0;animation:ping ${n(loop)}s infinite}@keyframes ping{0%{opacity:.9;transform:scale(1);animation-timing-function:cubic-bezier(.2,.6,.4,1)}3.4%{opacity:0;transform:scale(3.2)}100%{opacity:0;transform:scale(3.2)}}
${swing('drift', v => `translateX(${8 * v}px)`)}.drift{animation:drift 9.6s ${START}s infinite}`,
      sheet: { dur: 9.6, states: [{}, { sx: 8 }, {}, { sx: -8 }, {}], eases: SWING_EASES },
      land: 0.34,
    };
  },
  // A kite on the wind: it floats, leans, and its tail flutters.
  kite({ fg: ink, canvas: fill, purple: accent }) {
    const u = 30, kt = [0, -u * 1.1], kr = [u * 0.78, -u * 0.18], kb = [0, u * 1.05], kl = [-u * 0.78, -u * 0.18], km = [0, -u * 0.18];
    const panel = (a, b, colour) => `<path d="M${km} L${a.map(n)} L${b.map(n)}Z" fill="${colour}"/>`;
    const tails = [`M0 ${n(kb[1])}c8 8 -8 15 -1 23s9 13 2 21`, `M0 ${n(kb[1])}c-7 8 8 15 1 23s-8 13 -2 21`];
    const tail = extra => `fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"${extra}`;
    return {
      svg: `<g class="kfloat"><g class="ksway"><g transform="rotate(14)"><path class="still" d="${tails[0]}" ${tail('/>')}<path class="motion" d="${tails[0]}" ${tail('>')}${smil('d', { values: [tails[0], tails[1], tails[0]], eases: [SWING, SWING], dur: 1.5, begin: START, loop: true })}</path>
${panel(kt, kr, fill)}${panel(kr, kb, accent)}${panel(kb, kl, fill)}${panel(kl, kt, accent)}
<path d="M${kt.map(n)} L${kr.map(n)} L${kb.map(n)} L${kl.map(n)}ZM${kt.map(n)} L${kb.map(n)}M${kl.map(n)} L${kr.map(n)}" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></g></g></g>`,
      css: `${swing('kfloat', v => `translate(${6 * v}px,${-4 * v}px)`)}.kfloat{animation:kfloat 7.2s ${START}s infinite}
${swing('ksway', v => `rotate(${4 * v}deg)`)}.ksway{animation:ksway 3.6s ${START}s infinite}`,
      sheet: { dur: 7.2, states: [{}, { sx: 6, sy: -4 }, {}, { sx: -6, sy: 4 }, {}], eases: SWING_EASES },
      land: 0.4,
    };
  },
  // A speech bubble. The agent types, then the message lands with a thump.
  wake({ fg: ink, canvas: fill, purple: accent }) {
    const loop = 7.2, sent = 3.6, bubble = 'M-22 -20h44a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8h-26l-10 9v-9h-8a8 8 0 0 1-8-8v-20a8 8 0 0 1 8-8z';
    const dot = i => { const list = [[0, 'transform:translateY(0)']]; for (let m = 0; m < 3; m++) { const t = 0.15 + 0.16 * i + 1.2 * m; list.push([t, 'transform:translateY(0)', SINE_OUT], [t + 0.18, 'transform:translateY(-5px)', SINE_IN], [t + 0.36, 'transform:translateY(0)']); } list.push([loop, 'transform:translateY(0)']); return frames(`wd${i}`, loop, list) + `.wd${i}{animation:wd${i} ${loop}s ${START}s infinite}`; };
    return {
      svg: `<path class="wring" d="${bubble}" fill="none" stroke="${accent}" stroke-width="1.6" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><g class="wpop"><path d="${bubble}" fill="${fill}" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
<g class="wdots">${[-12, 0, 12].map((x, i) => `<circle class="wd${i}" cx="${x}" cy="-2" r="3" fill="${accent}"/>`).join('')}</g>
<g class="wbars" fill="${ink}"><rect x="-18" y="-10" width="36" height="5" rx="2.5" fill-opacity=".55"/><rect x="-18" y="0" width="22" height="5" rx="2.5" fill-opacity=".55"/></g></g>`,
      css: `${[0, 1, 2].map(dot).join('')}
${frames('wpop', loop, [[0, 'transform:scale(1)'], [sent, 'transform:scale(1)', SNAP], [sent + 0.16, 'transform:scale(1.15)', SWING], [sent + 0.42, 'transform:scale(.97)', SWING], [sent + 0.7, 'transform:scale(1)'], [loop, 'transform:scale(1)']])}.wpop{animation:wpop ${loop}s ${START}s infinite}
${frames('wdots', loop, [[0, 'opacity:1'], [sent - 0.02, 'opacity:1'], [sent + 0.1, 'opacity:0'], [6.6, 'opacity:0'], [6.9, 'opacity:1'], [loop, 'opacity:1']])}.wdots{animation:wdots ${loop}s ${START}s infinite}
${frames('wbars', loop, [[0, 'opacity:0'], [sent + 0.05, 'opacity:0'], [sent + 0.25, 'opacity:1'], [6.5, 'opacity:1'], [6.75, 'opacity:0'], [loop, 'opacity:0']])}.wbars{opacity:0;animation:wbars ${loop}s ${START}s infinite}
${frames('wring', loop, [[0, 'opacity:0;transform:scale(1)'], [sent, 'opacity:0;transform:scale(1)'], [sent + 0.02, 'opacity:.9;transform:scale(1)', 'cubic-bezier(.2,.6,.4,1)'], [sent + 0.9, 'opacity:0;transform:scale(1.5)'], [loop, 'opacity:0;transform:scale(1.5)']])}.wring{opacity:0;animation:wring ${loop}s ${START}s infinite}`,
      sheet: { dur: loop, states: [{}, {}, { a: 0.8 }, { a: -0.28 }, {}, {}], times: [0, sent, sent + 0.16, sent + 0.5, sent + 1, loop], eases: ['linear', SNAP, SWING, SWING, 'linear'] },
      land: 0.5,
    };
  },
  // A list the agent works through: the next item gets ticked, the list moves up, a new one arrives.
  agenda({ fg: ink, canvas: fill, purple: accent }) {
    const round = 6, loop = round * 3, bars = [14, 16, 11, 14, 16, 11];
    let css = frames('ascroll', loop, [0, 1, 2].flatMap(k => [[k * round, `transform:translateY(${-14 * k}px)`], [k * round + 3.8, `transform:translateY(${-14 * k}px)`, 'cubic-bezier(.5,0,.2,1)'], [k * round + 4.5, `transform:translateY(${-14 * (k + 1)}px)`]]).concat([[loop, 'transform:translateY(-42px)']])) + `.ascroll{animation:ascroll ${loop}s ${START}s infinite}`;
    const item = (k) => {
      const y = 8 + 14 * k, done = k < 2, live = k >= 2 && k <= 4, at = (k - 2) * round + 1.5;
      if (live) css += `\n${frames(`abox${k}`, loop, [[0, 'opacity:0;transform:scale(.5)'], [at, 'opacity:0;transform:scale(.5)', SNAP], [at + 0.2, 'opacity:1;transform:scale(1.18)', SWING], [at + 0.36, 'opacity:1;transform:scale(1)'], [loop, 'opacity:1;transform:scale(1)']])}.abox${k}{opacity:0;animation:abox${k} ${loop}s ${START}s infinite}
${frames(`achk${k}`, loop, [[0, 'stroke-dashoffset:9'], [at + 0.14, 'stroke-dashoffset:9', SWING], [at + 0.42, 'stroke-dashoffset:0'], [loop, 'stroke-dashoffset:0']])}.achk${k}{stroke-dasharray:9;stroke-dashoffset:9;animation:achk${k} ${loop}s ${START}s infinite}
${frames(`abar${k}`, loop, [[0, 'fill-opacity:.55'], [at + 0.1, 'fill-opacity:.55'], [at + 0.5, 'fill-opacity:.25'], [loop, 'fill-opacity:.25']])}.abar${k}{animation:abar${k} ${loop}s ${START}s infinite}`;
      const check = extra => `<path${extra} d="M-12.2 ${n(y - 21.4)}l2.2 2.2 3.6-4.2" fill="none" stroke="${fill}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
      return `<rect x="-15" y="${y - 27}" width="11" height="11" rx="3" fill="${done ? accent : fill}" stroke="${done ? accent : ink}" stroke-width="1.5"/>${done ? check('') : ''}${live ? `<g transform="translate(-9.5 ${y - 21.5})"><rect class="abox${k}" x="-5.5" y="-5.5" width="11" height="11" rx="3" fill="${accent}" stroke="${accent}" stroke-width="1.5"/></g>${check(` class="achk${k}"`)}` : ''}<rect${live ? ` class="abar${k}"` : ''} x="1" y="${y - 24}" width="${bars[k]}" height="5" rx="2.5" fill="${ink}" fill-opacity="${done ? 0.25 : 0.55}"/>`;
    };
    return {
      svg: `<rect x="-23" y="-27" width="46" height="54" rx="8" fill="${fill}" stroke="${ink}" stroke-width="2.2"/><clipPath id="list"><rect x="-20" y="-21" width="40" height="42.6"/></clipPath><g clip-path="url(#list)"><g class="ascroll">${bars.map((_, k) => item(k)).join('')}</g></g>`,
      css,
      sheet: { dur: round, states: [{}, {}, { a: 0.55 }, { a: -0.2 }, {}, {}], times: [0, 1.6, 1.74, 2.05, 2.5, round], eases: ['linear', SNAP, SWING, SWING, 'linear'] },
      land: 0.5,
    };
  },
  // The puzzle empties and is solved again, line by line, in the order a real line solver finds the cells. Then the heart beats.
  nonogram({ fg: ink, canvas: fill, purple: accent }) {
    const cell = 7, g0 = -24.5, loop = 12, clear = 1.8, first = 2.8, pace = 0.44;
    const steps = solve(HEART), solved = first + steps.length * pace, beat = solved + 0.3;
    if (beat + 1.2 > loop) throw new Error('The nonogram takes too long to solve for its loop');
    let lines = '', cells = '', css = '';
    for (let k = 0; k <= 7; k++) lines += `M${g0 + k * cell} ${g0}v49M${g0} ${g0 + k * cell}h49`;
    const scans = steps.map(({ kind, index, filled }, s) => {
      const at = first + s * pace;
      css += `${frames(`cell${s}`, loop, [[0, 'opacity:1;transform:scale(1)'], [clear, 'opacity:1;transform:scale(1)'], [clear + 0.5, 'opacity:0;transform:scale(.6)'], [at + 0.08, 'opacity:0;transform:scale(.3)', SNAP], [at + 0.26, 'opacity:1;transform:scale(1.2)', SWING], [at + 0.4, 'opacity:1;transform:scale(1)'], [loop, 'opacity:1;transform:scale(1)']])}.cell${s}{animation:cell${s} ${loop}s ${START}s infinite}\n`;
      for (const [r, c] of filled) cells += `<g transform="translate(${n(g0 + c * cell + cell / 2)} ${n(g0 + r * cell + cell / 2 + 3.5)})"><rect class="cell${s}" x="${-(cell - 1.8) / 2}" y="${-(cell - 1.8) / 2}" width="${cell - 1.8}" height="${cell - 1.8}" rx="1.2" fill="${accent}"/></g>`;
      const [x, y, w, h] = kind === 'row' ? [g0, g0 + index * cell, 49, cell] : [g0 + index * cell, g0, cell, 49];
      return `<rect class="scan" style="animation-delay:${n(START + at - 0.04)}s" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${accent}"/>`;
    }).join('');
    css += `.scan{opacity:0;animation:scan ${loop}s infinite}@keyframes scan{0%{opacity:.32}${pct(0.3 / loop)}{opacity:.32}${pct(0.42 / loop)}{opacity:0}100%{opacity:0}}
${frames('beat', loop, [[0, 'transform:scale(1)'], [beat, 'transform:scale(1)', SNAP], [beat + 0.13, 'transform:scale(1.16)', SWING], [beat + 0.3, 'transform:scale(1)', SNAP], [beat + 0.45, 'transform:scale(1.1)', SWING], [beat + 0.7, 'transform:scale(1)'], [loop, 'transform:scale(1)']])}.beat{animation:beat ${loop}s ${START}s infinite}`;
    return {
      svg: `<rect x="${g0 - 4}" y="${g0 - 4}" width="57" height="57" rx="8" fill="${fill}" stroke="${ink}" stroke-width="2.2"/><path d="${lines}" stroke="${ink}" stroke-opacity=".22" stroke-width=".9" fill="none"/>${scans}<g transform="translate(0 -3.5)"><g class="beat">${cells}</g></g>`,
      css,
      sheet: { dur: loop, states: [{}, {}, { a: 0.8 }, { a: -0.12 }, { a: 0.55 }, { a: -0.15 }, {}, {}], times: [0, beat, beat + 0.13, beat + 0.3, beat + 0.45, beat + 0.72, beat + 1.1, loop], eases: ['linear', SNAP, SWING, SNAP, SWING, SWING, 'linear'] },
      land: 0.5,
    };
  },
  // A wing section in moving air. The air above it runs faster than the air below, which is what lifts a wing.
  airfoil({ fg: ink, canvas: fill, purple: accent }) {
    const wing = naca(-31, 2, 62);
    const flow = (y, lift, seconds) => `<path style="animation-duration:${seconds}s" class="flow" d="M-42 ${y}c18 0 22 ${lift} 42 ${lift}s24 ${-lift * 0.7} 40 ${-lift * 0.7}" fill="none" stroke="${accent}" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="7 6"/>`;
    return {
      svg: `<g class="pitch"><g transform="rotate(-7)">${flow(-22, -6, 0.62)}${flow(-12, -6, 0.5)}${flow(14, 6, 0.95)}${flow(24, 6, 0.82)}<path d="M${[...wing.upper, ...[...wing.lower].reverse()].map(point => point.map(n).join(' ')).join('L')}Z" fill="${fill}" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/></g></g>`,
      css: `.flow{animation:flow linear infinite}@keyframes flow{to{stroke-dashoffset:-13}}
${swing('pitch', v => `rotate(${-3 * v}deg)`)}.pitch{animation:pitch 6s ${START}s infinite}`,
      sheet: { dur: 6, states: [{}, { a: 0.3 }, {}, { a: -0.3 }, {}], eases: SWING_EASES },
      land: 0.5,
    };
  },
};

export { SANS, THEMES, PROJECTS, STRIPS, THINGS, OBJECTS, resting, n, ZONES };
