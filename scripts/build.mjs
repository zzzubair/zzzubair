// Draws the profile README and every picture in it.
//
// The README is one big moving picture and a row of five captions under it. The picture
// first poses as a plain list, tips over into a ruled sheet with the five projects on it,
// the camera visits each one, and then it settles on the whole row and stays there.
//
// The picture is cut into five upright slices, one per project, so each project's slice
// and its caption link to that project. All five slices show the same file, each through
// its own window (#svgView), so the browser plays one copy and the slices never drift apart.
//
// GitHub shows README images with no scripts, so every picture is drawn here ahead of time,
// in a dark and a light version, and GitHub shows the one that matches the reader's theme.
//
// Run:  node scripts/build.mjs
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scene, button, KEYS, PROJECTS, STRIPS, THEMES, W, H } from './scene.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
rmSync(join(root, 'assets'), { recursive: true, force: true });
rmSync(join(root, 'projects'), { recursive: true, force: true });
mkdirSync(join(root, 'assets'), { recursive: true });
const write = (name, svg) => writeFileSync(join(root, 'assets', name), svg);

for (const theme of Object.keys(THEMES)) {
  write(`tour-${theme}.svg`, scene({ theme, intro: true, sliced: true, tour: false, bg: 'stream' }));
  for (const key of KEYS) write(`caption-${key}-${theme}.svg`, button({ theme, key, intro: true, tour: false }));
}

/** A picture in both themes. */
const picture = (file, width, alt) => `<picture>${Object.keys(THEMES).map(theme => `<source media="(prefers-color-scheme: ${theme})" srcset="assets/${file(theme)}">`).join('')}<img src="assets/${file('light')}" width="${width}" align="top" alt="${alt.replace(/"/g, '&quot;')}"></picture>`;
const share = (from, to) => Math.floor((to - from) / W * 10000) / 100 + '%';   // rounded down, so the five always fit on one line
const slice = (from, to) => `#svgView(viewBox(${from}%200%20${to - from}%20${H}))`;
const link = (key, inside) => `<a href="${PROJECTS[key].href}">${inside}</a>`;

writeFileSync(join(root, 'README.md'),
  STRIPS.map(([key, from, to]) => link(key, picture(theme => `tour-${theme}.svg${slice(from, to)}`, share(from, to), PROJECTS[key].alt))).join('') + '\n'
  + STRIPS.map(([key, from, to]) => link(key, picture(theme => `caption-${key}-${theme}.svg`, share(from, to), PROJECTS[key].name))).join('') + '\n');
console.log('Wrote README.md and assets/');
