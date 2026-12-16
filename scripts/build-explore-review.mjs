#!/usr/bin/env node
// scripts/build-explore-review.mjs
//
// Owner-facing review page for the /explore workspace screenshot baselines (06-18, ATLAS-01 and ATLAS-08).
//
// It reads the committed explore baselines (the CI update_snapshots dispatch produces them, see plan 06-18),
// the regenerated composition-* fixtures baselines and the D-04 gate board captures, and writes one static page,
// docs/deploy/phase-6-explore-review/index.html: inline CSS, no script. Images are NOT copied; the page points at the
// committed files with paths relative to the HTML file, so the page and the regression suite always show the same
// pixels.
//
// File names follow dashboard-next/tests/e2e/support/explore-shots.ts and fixture-shots.ts:
//   explore-{state}-atlas-{width}-explore-shots-{platform}.png               /explore, Atlas, one state at one width
//   explore-workspace-{cell}-{direction}-{width}-explore-shots-{platform}.png  one workspace cell, Nocturne or Poster
//   composition-{name}-{direction}-{width}-fixtures-shots-{platform}.png      a composition section of /dev/fixtures
//
// Usage:
//   node scripts/build-explore-review.mjs [--snapshots DIR] [--fixtures DIR] [--out DIR]
//   node scripts/build-explore-review.mjs --check [--snapshots DIR] [--fixtures DIR] [--out DIR]
//
// Without explore PNGs it prints "no explore baselines yet" and exits 0 (nothing is written).
// --check writes nothing and exits 1 when an explore baseline, a composition baseline or a gate board capture is not
// referenced by the committed page, or a reference on the page (an image, or a link to the gate board) has no file.
// It exits 0 otherwise.
//
// Node built-ins only.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const EXPLORE_REL = 'dashboard-next/tests/e2e/explore-shots.spec.ts-snapshots';
const FIXTURES_REL = 'dashboard-next/tests/e2e/fixtures.spec.ts-snapshots';
const BOARD_REL = '.planning/phases/06-instrument-shell-atlas/mockups';
const PAGE_DIR_NAME = 'phase-6-explore-review';
const ALTERNATES = ['nocturne', 'poster'];
const COMPOSITION_DIRECTIONS = ['atlas', 'nocturne', 'poster'];

const ATLAS_RE = /^explore-(.+)-atlas-(\d+)-explore-shots-(?:linux|win32|darwin)\.png$/;
const ALTERNATE_RE = /^explore-workspace-(.+)-(nocturne|poster)-(\d+)-explore-shots-(?:linux|win32|darwin)\.png$/;
const COMPOSITION_RE = /^composition-(.+)-(atlas|nocturne|poster)-(\d+)-fixtures-shots-(?:linux|win32|darwin)\.png$/;

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const opts = {
    snapshots: path.join(REPO_ROOT, EXPLORE_REL),
    fixtures: path.join(REPO_ROOT, FIXTURES_REL),
    out: path.join(REPO_ROOT, 'docs', 'deploy'),
    check: false,
  };
  const valued = { '--snapshots': 'snapshots', '--fixtures': 'fixtures', '--out': 'out' };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--check') opts.check = true;
    else if (Object.hasOwn(valued, arg)) {
      const value = argv[i + 1];
      if (value === undefined) fail(`${arg} needs a value`);
      opts[valued[arg]] = path.resolve(value);
      i += 1;
    } else fail(`unknown argument ${arg}`);
  }
  return opts;
}

/** Split one explore baseline file name into its parts, or null when it is not an explore baseline. */
export function parseExploreName(file) {
  const alternate = ALTERNATE_RE.exec(file);
  if (alternate !== null) return { file, kind: 'alternate', id: alternate[1], direction: alternate[2], width: Number(alternate[3]) };
  const atlas = ATLAS_RE.exec(file);
  if (atlas !== null) return { file, kind: 'atlas', id: atlas[1], direction: 'atlas', width: Number(atlas[2]) };
  return null;
}

/** Split one composition fixtures baseline name into its parts, or null when it is not one. */
export function parseCompositionName(file) {
  const match = COMPOSITION_RE.exec(file);
  if (match === null) return null;
  return { file, id: match[1], direction: match[2], width: Number(match[3]) };
}

const escapeHtml = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function listPngs(dir) {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.toLowerCase().endsWith('.png'))
    .sort();
}

/** Posix-style path from the page directory to a file. */
function href(pageDir, absolute) {
  return path.relative(pageDir, absolute).split(path.sep).map(encodeURIComponent).join('/');
}

const STYLE = `
body{margin:0;font:16px/1.5 system-ui,sans-serif;color:#1a1a1a;background:#fff}
header,main{max-width:1500px;margin:0 auto;padding:1.5rem}
nav a{display:inline-block;margin-right:1rem;padding:.5rem 0;color:#0b5394}
h1{margin:0 0 .25rem}
h2{margin:2.5rem 0 .25rem;padding-top:1rem;border-top:3px solid #1a1a1a}
h3{margin:2rem 0 .5rem;font-size:1.05rem}
p.note{margin:.25rem 0 1rem;color:#444}
.row{display:flex;gap:1.5rem;align-items:flex-start;overflow-x:auto;padding-bottom:.75rem}
figure{margin:0;flex:0 0 auto}
figcaption{font:13px/1.4 ui-monospace,monospace;color:#444;margin-bottom:.25rem}
img{display:block;max-width:100%;height:auto;border:1px solid #bbb}
`;

/** The gate board: the page, the four structural alternatives and the Atlas default, and its committed captures. */
function boardInfo() {
  const dir = path.join(REPO_ROOT, BOARD_REL);
  return {
    dir,
    index: path.join(dir, 'index.html'),
    readme: path.join(dir, 'README.md'),
    captures: listPngs(path.join(dir, 'captures')),
  };
}

/** A caption for a gate board capture, from its file name: "specimen-drawer-768.png" -> "specimen-drawer, 768 px". */
function captureCaption(name) {
  const match = /^(.+)-(\d+)\.png$/.exec(name);
  return match === null ? name : `${match[1]}, ${match[2]} px`;
}

function figure(pageDir, absolute, caption, alt) {
  return [
    '<figure>',
    `<figcaption>${escapeHtml(caption)}</figcaption>`,
    `<img src="${href(pageDir, absolute)}" alt="${escapeHtml(alt)}" loading="lazy">`,
    '</figure>',
  ];
}

function group(list, keyOf) {
  const groups = new Map();
  for (const item of list) {
    const key = keyOf(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

const byWidthDescending = (a, b) => b.width - a.width;

function buildPage(explore, composition, board, pageDir, opts) {
  const atlas = explore.filter((shot) => shot.kind === 'atlas');
  const alternate = explore.filter((shot) => shot.kind === 'alternate');
  const out = [];
  out.push('<!doctype html>', '<html lang="en">', '<head>', '<meta charset="utf-8">');
  out.push('<meta name="viewport" content="width=device-width, initial-scale=1">');
  out.push('<title>Phase 6 explore review</title>', `<style>${STYLE}</style>`, '</head>', '<body>', '<header>');
  out.push('<h1 id="top">Phase 6 explore review</h1>');
  out.push(
    '<p class="note">Screenshots of the <code>/explore</code> workspace, as committed from the CI snapshot dispatch. ' +
      'Each image is the committed regression baseline; this page only arranges them. ' +
      'The map canvas is hidden in the captures (its raster is not reproducible), so the marks, controls and panels are shown over the flat ground colour. ' +
      'Judge the map itself by eye in the live route.</p>',
  );
  out.push('<nav aria-label="Sections">');
  out.push(`<a href="#atlas">Atlas (${atlas.length})</a>`);
  out.push(`<a href="#alternates">Nocturne and Poster (${alternate.length})</a>`);
  out.push(`<a href="#composition">Composition fixtures (${composition.length})</a>`);
  out.push(`<a href="#board">Design gate board (${board.captures.length})</a>`);
  out.push('</nav>', '</header>', '<main>');

  // Atlas: by state, then width (widest first).
  out.push('<section id="atlas">', '<h2>Atlas</h2>');
  out.push('<p class="note">The default direction: five states at 1440, 1024, 768 and 390 px. <a href="#top">Back to the top</a></p>');
  if (atlas.length === 0) out.push('<p>No Atlas baselines.</p>');
  for (const [state, list] of group(atlas, (shot) => shot.id)) {
    out.push(`<h3 id="atlas-${escapeHtml(state)}">${escapeHtml(state)}</h3>`, '<div class="row">');
    for (const shot of [...list].sort(byWidthDescending)) {
      out.push(...figure(pageDir, path.join(opts.snapshots, shot.file), `${shot.width} px`, `${state}, atlas, ${shot.width} px`));
    }
    out.push('</div>');
  }
  out.push('</section>');

  // Alternates: by cell, then direction, then width.
  out.push('<section id="alternates">', '<h2>Nocturne and Poster</h2>');
  out.push(
    '<p class="note">The five workspace cells of the explore-workspace fixtures section in the two alternate directions, at 1440 and 390 px. ' +
      '<code>/explore</code> ships Atlas only, so this is where the other directions are reviewed. <a href="#top">Back to the top</a></p>',
  );
  if (alternate.length === 0) out.push('<p>No alternate-direction baselines.</p>');
  for (const [cell, cellList] of group(alternate, (shot) => shot.id)) {
    out.push(`<h3 id="alternates-${escapeHtml(cell)}">${escapeHtml(cell)}</h3>`);
    for (const direction of ALTERNATES) {
      const list = cellList.filter((shot) => shot.direction === direction);
      if (list.length === 0) continue;
      out.push(`<p class="note">${escapeHtml(direction)}</p>`, '<div class="row">');
      for (const shot of [...list].sort(byWidthDescending)) {
        out.push(...figure(pageDir, path.join(opts.snapshots, shot.file), `${shot.width} px`, `${cell}, ${direction}, ${shot.width} px`));
      }
      out.push('</div>');
    }
  }
  out.push('</section>');

  // Composition fixtures baselines regenerated by the same dispatch: by composition, then direction, then width.
  out.push('<section id="composition">', '<h2>Composition fixtures</h2>');
  out.push(
    '<p class="note">The composition-* sections of <code>/dev/fixtures</code> (the screens built from the Phase 4 primitives), ' +
      'regenerated by the same dispatch after the Phase 6 header change. <a href="#top">Back to the top</a></p>',
  );
  if (composition.length === 0) out.push('<p>No composition baselines.</p>');
  for (const [name, nameList] of group(composition, (shot) => shot.id)) {
    out.push(`<h3 id="composition-${escapeHtml(name)}">composition-${escapeHtml(name)}</h3>`);
    for (const direction of COMPOSITION_DIRECTIONS) {
      const list = nameList.filter((shot) => shot.direction === direction);
      if (list.length === 0) continue;
      out.push(`<p class="note">${escapeHtml(direction)}</p>`, '<div class="row">');
      for (const shot of [...list].sort(byWidthDescending)) {
        out.push(
          ...figure(pageDir, path.join(opts.fixtures, shot.file), `${shot.width} px`, `composition-${name}, ${direction}, ${shot.width} px`),
        );
      }
      out.push('</div>');
    }
  }
  out.push('</section>');

  // The D-04 gate board.
  out.push('<section id="board">', '<h2>Design gate board</h2>');
  out.push(
    '<p class="note">The four structural alternatives beside the Atlas default (decision D-04). Atlas is the build target unless you pick an alternative. ' +
      `Open the <a href="${href(pageDir, board.index)}">gate board</a> for the full pages (<a href="${href(pageDir, board.readme)}">README</a>). ` +
      'The captures below are the committed screenshots of those pages. <a href="#top">Back to the top</a></p>',
  );
  if (board.captures.length === 0) out.push('<p>No gate board captures.</p>');
  out.push('<div class="row">');
  for (const name of board.captures) {
    out.push(...figure(pageDir, path.join(board.dir, 'captures', name), captureCaption(name), `gate board, ${captureCaption(name)}`));
  }
  out.push('</div>', '</section>');

  out.push('</main>', '</body>', '</html>', '');
  return out.join('\n');
}

/** Every reference the committed page makes, as decoded targets: images by src, and relative links by href. */
function references(html) {
  const targets = [];
  for (const match of html.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)) targets.push(decodeURIComponent(match[1]));
  for (const match of html.matchAll(/<a[^>]*\shref="([^"#][^"]*)"/g)) targets.push(decodeURIComponent(match[1]));
  return targets;
}

function runCheck(opts, pagePath, explorePngs, compositionPngs, board) {
  if (!fs.existsSync(pagePath)) {
    fail(`${explorePngs.length} baseline(s) exist but ${path.relative(REPO_ROOT, pagePath)} does not; run without --check`);
  }
  const pageDir = path.dirname(pagePath);
  const targets = references(fs.readFileSync(pagePath, 'utf-8')).map((target) => path.resolve(pageDir, target));
  // The referenced file names, by the directory each reference points into.
  const referencedIn = (dir) => new Set(targets.filter((target) => path.dirname(target) === dir).map((target) => path.basename(target)));
  const problems = [];

  const sets = [
    ['explore baseline', explorePngs, referencedIn(opts.snapshots)],
    ['composition baseline', compositionPngs, referencedIn(opts.fixtures)],
    ['gate board capture', board.captures, referencedIn(path.join(board.dir, 'captures'))],
  ];
  for (const [label, present, referenced] of sets) {
    const presentSet = new Set(present);
    for (const name of present) if (!referenced.has(name)) problems.push(`${label} not referenced by the review page: ${name}`);
    for (const name of referenced) if (!presentSet.has(name)) problems.push(`${label} referenced but missing: ${name}`);
  }
  // Links to the gate board's own pages must resolve.
  for (const target of targets) {
    if (path.dirname(target) === board.dir && !fs.existsSync(target)) {
      problems.push(`gate board link has no file: ${path.relative(REPO_ROOT, target)}`);
    }
  }
  if (problems.length > 0) {
    for (const problem of problems) console.error(problem);
    fail('the review page and the committed baselines differ; re-run without --check');
  }
  console.log(
    `OK: the review page references all ${explorePngs.length} explore, ${compositionPngs.length} composition and ${board.captures.length} gate board image(s)`,
  );
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const pageDir = path.join(opts.out, PAGE_DIR_NAME);
  const pagePath = path.join(pageDir, 'index.html');
  const explorePngs = listPngs(opts.snapshots);
  const compositionPngs = listPngs(opts.fixtures).filter((name) => name.startsWith('composition-'));
  const board = boardInfo();

  if (opts.check) {
    if (explorePngs.length === 0 && !fs.existsSync(pagePath)) {
      console.log('no explore baselines yet; nothing to check');
      return;
    }
    runCheck(opts, pagePath, explorePngs, compositionPngs, board);
    return;
  }

  if (explorePngs.length === 0) {
    console.log('no explore baselines yet');
    return;
  }
  const explore = [];
  const unparsed = [];
  for (const name of explorePngs) {
    const shot = parseExploreName(name);
    if (shot === null) unparsed.push(name);
    else explore.push(shot);
  }
  const composition = [];
  for (const name of compositionPngs) {
    const shot = parseCompositionName(name);
    if (shot === null) unparsed.push(name);
    else composition.push(shot);
  }
  if (unparsed.length > 0) fail(`not an explore or composition baseline name: ${unparsed.join(', ')}`);
  fs.mkdirSync(pageDir, { recursive: true });
  fs.writeFileSync(pagePath, buildPage(explore, composition, board, pageDir, opts), 'utf-8');
  console.log(
    `wrote ${path.relative(REPO_ROOT, pagePath)} (${explore.length} explore, ${composition.length} composition, ${board.captures.length} gate board image(s))`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
