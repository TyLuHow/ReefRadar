#!/usr/bin/env node
// .planning/phases/06-instrument-shell-atlas/mockups/build-gate-board.mjs
//
// The Phase 6 design-gate board generator (D-04). Throwaway static HTML mockups of the Atlas default
// and the four structural alternatives from INSPIRATION-TEARDOWN.md, generated from the committed
// contract so no site, count, label, recording, spectrogram or similarity is typed by hand.
//
//   node .planning/phases/06-instrument-shell-atlas/mockups/build-gate-board.mjs [--only <board>] [--no-capture]
//   node .planning/phases/06-instrument-shell-atlas/mockups/build-gate-board.mjs --check
//
// Every number on a page goes through D(key) / Ds(key), which looks the value up in a table computed
// from the contract (buildTable). An unknown key throws, so a number cannot be typed into a page.
// --check regenerates every page in memory, recomputes the table from freshly read files and fails on
// any byte difference, any value that disagrees, a banned phrase, a non-integer rank or a typed
// count outside a computed element. It never captures.
//
// Nothing under mockups/ is imported by the app. Needs dashboard-next dependencies installed
// (fft.js, d3-scale-chromatic, @playwright/test) and Node 22.18 or newer (the generator imports the
// app's own status-shapes.ts and spec.ts so the geometry and the spectrogram spec are the real ones).

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.removeAllListeners('warning'); // the typeless-package notice for the two .ts imports below

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const DASH = path.join(ROOT, 'dashboard-next');
const CAPTURES = path.join(HERE, 'captures');
const requireDash = createRequire(path.join(DASH, 'package.json'));

const FOCUS = 'ind_H1'; // the site the boards select; also the query site for similarity ranks
const DIRECTIONS = ['atlas', 'nocturne', 'poster'];

/* ============================================================================================
   Args
   ============================================================================================ */

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const opts = { only: null, capture: true, check: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--only') {
      opts.only = argv[i + 1];
      if (!opts.only) fail('--only needs a board name');
      i += 1;
    } else if (a === '--no-capture') opts.capture = false;
    else if (a === '--check') opts.check = true;
    else fail(`unknown argument ${a}`);
  }
  return opts;
}

/* ============================================================================================
   Data layer: everything is read from committed files
   ============================================================================================ */

const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/** Declarations (--name: value) of every rule block whose body defines --dir-ground, keyed by direction. */
export function parseTokens(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = {};
  for (const m of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const [, selector, body] = m;
    if (!body.includes('--dir-ground:')) continue;
    let direction = null;
    if (selector.includes("data-direction='nocturne'")) direction = 'nocturne';
    else if (selector.includes("data-direction='poster'")) direction = 'poster';
    else if (selector.includes("data-direction='atlas'") || selector.includes(':not([data-direction])')) direction = 'atlas';
    if (!direction) continue;
    const map = {};
    for (const d of body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) map[d[1]] = d[2].trim();
    out[direction] = map;
  }
  for (const dir of DIRECTIONS) if (!out[dir]) throw new Error(`tokens.css has no ${dir} block`);
  return out;
}

/** The recorded excerpts' WAV: 16-bit PCM mono, parsed from the RIFF chunks. */
function readWav(file) {
  const buf = fs.readFileSync(file);
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') throw new Error(`${file} is not a RIFF WAVE`);
  let pos = 12;
  let fmt = null;
  let dataStart = -1;
  let dataLen = 0;
  while (pos + 8 <= buf.length) {
    const id = buf.toString('ascii', pos, pos + 4);
    const len = buf.readUInt32LE(pos + 4);
    if (id === 'fmt ') fmt = { format: buf.readUInt16LE(pos + 8), channels: buf.readUInt16LE(pos + 10), rate: buf.readUInt32LE(pos + 12), bits: buf.readUInt16LE(pos + 22) };
    if (id === 'data') {
      dataStart = pos + 8;
      dataLen = Math.min(len, buf.length - dataStart);
      break;
    }
    pos += 8 + len + (len % 2);
  }
  if (!fmt || dataStart < 0) throw new Error(`${file} lacks fmt or data chunk`);
  if (fmt.format !== 1 || fmt.channels !== 1 || fmt.bits !== 16) throw new Error(`${file} is not 16-bit PCM mono`);
  const n = Math.floor(dataLen / 2);
  const samples = new Float64Array(n);
  for (let i = 0; i < n; i += 1) samples[i] = buf.readInt16LE(dataStart + i * 2) / 32768;
  return { rate: fmt.rate, samples };
}

export async function loadData() {
  process.chdir(ROOT);
  const v2 = readJson('contracts/bucket/contract/v2.json');
  const sitesBytes = fs.readFileSync(path.join(ROOT, 'contracts/bucket', v2.artifacts.sites.uri));
  if (sha256(sitesBytes) !== v2.artifacts.sites.sha256) throw new Error('sites.json does not match the sha256 in contract/v2.json');
  const sites = JSON.parse(sitesBytes.toString('utf8')).sites;

  // T-06-02-01: byte length and digest are checked before the little-endian decode.
  const art = v2.artifacts.embeddings;
  if (art.dtype !== 'float32-le') throw new Error(`unexpected embeddings dtype ${art.dtype}`);
  const embBytes = fs.readFileSync(path.join(ROOT, 'contracts/bucket', art.uri));
  if (embBytes.length !== art.count * art.dim * 4 || embBytes.length !== art.bytes) {
    throw new Error(`embeddings byte length ${embBytes.length} is not count x dim x 4`);
  }
  if (sha256(embBytes) !== art.sha256) throw new Error('embeddings.f32 does not match the sha256 in contract/v2.json');
  const view = new DataView(embBytes.buffer, embBytes.byteOffset, embBytes.byteLength);
  const emb = new Float64Array(art.count * art.dim);
  for (let i = 0; i < emb.length; i += 1) emb[i] = view.getFloat32(i * 4, true);

  const audio = readJson('dashboard-next/src/data/audio-manifest.json');
  const citations = readJson('dashboard-next/src/data/citations.json').citations;
  const tokens = parseTokens(fs.readFileSync(path.join(DASH, 'src/styles/tokens.css'), 'utf8'));
  const shapes = await import(pathToFileURL(path.join(DASH, 'src/features/ui/status-shapes.ts')).href);
  const specMod = await import(pathToFileURL(path.join(DASH, 'src/features/instrument/dsp/spec.ts')).href);
  const { interpolateMagma } = await import(pathToFileURL(requireDash.resolve('d3-scale-chromatic')).href);
  const { rgb } = await import(pathToFileURL(requireDash.resolve('d3-color')).href);
  const lut = [];
  for (let i = 0; i < 256; i += 1) {
    const c = rgb(interpolateMagma(i / 255));
    lut.push(Math.round(c.r), Math.round(c.g), Math.round(c.b));
  }
  return { v2, sites, emb, audio, citations, tokens, shapes, spec: specMod.SPECTROGRAM_SPEC, lut };
}

/* ============================================================================================
   Computations (pure)
   ============================================================================================ */

export const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const MINUS = String.fromCharCode(0x2212);
const fmt = (v) => String(v).replace(/^-(?=\d)/, MINUS);
export const regionsOf = (sites) => [...new Set(sites.map((s) => s.region))].sort();

export function centroids(sites) {
  const out = {};
  for (const region of regionsOf(sites)) {
    const own = sites.filter((s) => s.region === region);
    out[region] = {
      lat: own.reduce((a, s) => a + s.latitude, 0) / own.length,
      lon: own.reduce((a, s) => a + s.longitude, 0) / own.length,
    };
  }
  return out;
}

/** Site ids ordered by cosine similarity to `siteId` (doubles, site_id tie-break), self excluded. */
export function nearestOrder(data, siteId) {
  const { sites, emb, v2 } = data;
  const dim = v2.artifacts.embeddings.dim;
  const row = (s) => emb.subarray(s.embedding_row * dim, (s.embedding_row + 1) * dim);
  const norm = (a) => Math.sqrt(a.reduce((acc, x) => acc + x * x, 0));
  const q = sites.find((s) => s.site_id === siteId);
  if (!q || q.embedding_row == null) throw new Error(`${siteId} has no embedding`);
  const qv = row(q);
  const qn = norm(qv);
  const scored = [];
  for (const s of sites) {
    if (s.embedding_row == null || s.site_id === siteId) continue;
    const v = row(s);
    let dot = 0;
    for (let i = 0; i < dim; i += 1) dot += qv[i] * v[i];
    scored.push({ id: s.site_id, sim: dot / (qn * norm(v)) });
  }
  scored.sort((a, b) => b.sim - a.sim || (a.id < b.id ? -1 : 1));
  return scored.map((x) => x.id);
}

/** Projection extent of the embedded sites and the equal-units fit into a w x h box with 8% padding. */
export function plotFit(sites, w, h) {
  const pts = sites.filter((s) => s.projection);
  const xs = pts.map((s) => s.projection.x);
  const ys = pts.map((s) => s.projection.y);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const k = Math.min(w / ((x1 - x0) * 1.16), h / ((y1 - y0) * 1.16));
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return { x0, x1, y0, y1, k, px: (x) => w / 2 + (x - cx) * k, py: (y) => h / 2 - (y - cy) * k };
}

/** The brushed region of the Sound-space First board: a fixed fraction of the extent around the focus site. */
export function brushOf(sites) {
  const f = sites.find((s) => s.site_id === FOCUS).projection;
  const pts = sites.filter((s) => s.projection);
  const dx = Math.max(...pts.map((s) => s.projection.x)) - Math.min(...pts.map((s) => s.projection.x));
  const dy = Math.max(...pts.map((s) => s.projection.y)) - Math.min(...pts.map((s) => s.projection.y));
  return { x0: f.x - 0.1 * dx, x1: f.x + 0.1 * dx, y0: f.y - 0.1 * dy, y1: f.y + 0.1 * dy };
}

/** Every number a page may show, keyed. A page can only print values found here. */
export function buildTable(data) {
  const { v2, sites, audio, spec, shapes } = data;
  const t = new Map();
  const set = (k, v) => {
    if (t.has(k)) throw new Error(`duplicate table key ${k}`);
    t.set(k, fmt(v));
  };
  const emb = v2.artifacts.embeddings;

  // Cross-checks: a disagreement between the files is a failure, not a display choice.
  if (sites.length !== v2.artifacts.sites.count || sites.length !== v2.coverage.total_sites) throw new Error('site count disagrees with the manifest');
  const embedded = sites.filter((s) => s.embedding_row != null);
  if (embedded.length !== emb.count || embedded.length !== v2.coverage.sites_with_embeddings) throw new Error('embedded count disagrees with the manifest');
  for (const s of embedded) if (emb.row_site_ids[s.embedding_row] !== s.site_id) throw new Error(`embedding row of ${s.site_id} disagrees with row_site_ids`);
  for (const s of sites) if ((s.projection == null) !== (s.reference_role === 'location_only')) throw new Error(`${s.site_id}: projection and reference_role disagree`);
  const countries = new Set(sites.map((s) => s.country)).size;
  if (countries !== v2.coverage.countries) throw new Error('country count disagrees with the manifest');

  set('contract_version', v2.contract_version);
  set('sites_total', sites.length);
  set('sites_embedded', embedded.length);
  set('sites_location_only', sites.length - embedded.length);
  set('others_n', embedded.length - 1);
  set('embed_dim', emb.dim);
  set('datasets_n', new Set(sites.map((s) => s.dataset_name)).size);
  set('places_n', regionsOf(sites).length);
  set('countries_n', countries);

  const recorded = audio.excerpts.map((e) => e.site_id);
  set('sites_recorded', new Set(recorded).size);
  set('sites_no_recording', sites.length - new Set(recorded).size);

  for (const st of shapes.HABITAT_STATUSES) set(`status_count:${st}`, sites.filter((s) => s.status === st).length);
  for (const region of regionsOf(sites)) {
    set(`region_count:${region}`, sites.filter((s) => s.region === region).length);
    for (const st of shapes.HABITAT_STATUSES) set(`region_status:${region}:${st}`, sites.filter((s) => s.region === region && s.status === st).length);
  }
  for (const name of [...new Set(sites.map((s) => s.dataset_name))].sort()) set(`dataset_count:${name}`, sites.filter((s) => s.dataset_name === name).length);

  const ev = v2.artifacts.projection.explained_variance_ratio;
  set('variance_pc1', Math.round(ev[0] * 100));
  set('variance_pc2', Math.round(ev[1] * 100));
  set('variance_total', Math.round((ev[0] + ev[1]) * 100));

  set('spec_fft', spec.fftSize);
  set('spec_hop', spec.hop);
  set('spec_db_min', spec.dbMin);
  set('spec_db_max', spec.dbMax);

  for (const s of sites) {
    set(`lat:${s.site_id}`, s.latitude.toFixed(3));
    set(`lon:${s.site_id}`, s.longitude.toFixed(3));
  }

  for (const e of audio.excerpts) {
    const [date] = e.recorded_at_recorder_clock.split('T');
    set(`rec_date:${e.site_id}`, date);
    set(`rec_time:${e.site_id}`, e.time_of_day_recorder_clock);
    set(`rec_duration:${e.site_id}`, e.duration_s);
    set(`rec_nyquist_khz:${e.site_id}`, e.sample_rate_hz / 2000);
    for (let i = 0; i < 4; i += 1) set(`tick_s:${e.site_id}:${i}`, Math.round((e.duration_s * i) / 3));
    for (let i = 0; i < 3; i += 1) set(`tick_khz:${e.site_id}:${i}`, (e.sample_rate_hz / 2000) * (i / 2));
  }

  const order = nearestOrder(data, FOCUS);
  order.forEach((id, i) => set(`sim_rank:${id}`, i + 1));
  set('nearest_n', 5);

  const brush = brushOf(sites);
  const inBrush = embedded.filter((s) => s.projection.x >= brush.x0 && s.projection.x <= brush.x1 && s.projection.y >= brush.y0 && s.projection.y <= brush.y1);
  set('brush_n', inBrush.length);
  set('queue_n', inBrush.filter((s) => recorded.includes(s.site_id)).length);

  const pair = audio.gallery.stories.healthy_vs_degraded.sample_ids;
  const dur = audio.excerpts.find((e) => e.site_id === FOCUS).duration_s;
  set('playhead_s', Math.round(dur * 0.4));
  set('pair_n', pair.length);
  return t;
}

/* ============================================================================================
   Spectrograms: the Phase 4 spec (1024 Hann, hop 256, dB re full scale, fixed range) at 192 x 64
   ============================================================================================ */

const SG_W = 192;
const SG_H = 64;

export function spectrogramLevels(data, excerpt) {
  const FFT = requireDash('fft.js');
  const { spec } = data;
  const { rate, samples } = readWav(path.join(ROOT, excerpt.path));
  if (rate !== excerpt.sample_rate_hz) throw new Error(`${excerpt.excerpt_id}: sample rate disagrees with the manifest`);
  const n = spec.fftSize;
  const hop = spec.hop;
  const bins = n / 2 + 1;
  const frames = samples.length < n ? 0 : Math.floor((samples.length - n) / hop) + 1;
  const win = new Float64Array(n);
  let wsum = 0;
  for (let i = 0; i < n; i += 1) {
    win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n); // periodic Hann
    wsum += win[i];
  }
  const scale = 2 / wsum;
  const fft = new FFT(n);
  const out = fft.createComplexArray();
  const input = new Array(n).fill(0);
  const sum = new Float64Array(SG_W * SG_H);
  const cnt = new Float64Array(SG_W * SG_H);
  for (let f = 0; f < frames; f += 1) {
    for (let i = 0; i < n; i += 1) input[i] = samples[f * hop + i] * win[i];
    fft.realTransform(out, input);
    const col = Math.min(SG_W - 1, Math.floor((f * SG_W) / frames));
    for (let k = 0; k < bins; k += 1) {
      const mag = Math.sqrt(out[2 * k] ** 2 + out[2 * k + 1] ** 2) * scale;
      const db = 20 * Math.log10(Math.max(mag, 1e-12));
      const clamped = Math.min(spec.dbMax, Math.max(spec.dbMin, db));
      const level = Math.round((255 * (clamped - spec.dbMin)) / (spec.dbMax - spec.dbMin));
      const row = SG_H - 1 - Math.min(SG_H - 1, Math.floor((k * SG_H) / bins)); // high frequency at the top
      sum[row * SG_W + col] += level;
      cnt[row * SG_W + col] += 1;
    }
  }
  const bytes = Buffer.alloc(SG_W * SG_H);
  for (let i = 0; i < bytes.length; i += 1) bytes[i] = cnt[i] ? Math.round(sum[i] / cnt[i]) : 0;
  return bytes.toString('base64');
}

/* ============================================================================================
   Markup helpers
   ============================================================================================ */

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const idHtml = (id) => esc(id).replace(/_/g, '_<wbr>'); // ids wrap at underscores

function makeCtx(data, table) {
  const get = (key) => {
    if (!table.has(key)) throw new Error(`no computed value for "${key}": a number cannot be typed into a page`);
    return table.get(key);
  };
  const ctx = {
    data,
    table,
    siteById: Object.fromEntries(data.sites.map((s) => [s.site_id, s])),
    excerptBySite: Object.fromEntries(data.audio.excerpts.map((e) => [e.site_id, e])),
    levels: new Map(),
    /** <data> element for HTML contexts */
    D: (key) => `<data value="${esc(get(key))}" data-computed="${esc(key)}">${esc(get(key))}</data>`,
    /** <tspan> twin for SVG text */
    Ds: (key) => `<tspan value="${esc(get(key))}" data-computed="${esc(key)}">${esc(get(key))}</tspan>`,
    v: get,
    levelsOf(siteId) {
      if (!ctx.levels.has(siteId)) ctx.levels.set(siteId, spectrogramLevels(data, ctx.excerptBySite[siteId]));
      return ctx.levels.get(siteId);
    },
  };
  return ctx;
}

const STATUS_ORDER = ['degraded', 'restored_early', 'restored_mid', 'healthy', 'unknown'];

/** Inline status mark in a 16-unit box, drawn from status-shapes.ts geometry. */
function markSvg(ctx, status, size = 20, { locationOnly = false } = {}) {
  const d = ctx.data.shapes.STATUS_PATH[status];
  const col = `var(--dir-hab-${status.replace(/_/g, '-')})`;
  let attrs;
  if (locationOnly) attrs = `fill="var(--dir-ground)" stroke="${col}" stroke-width="2" stroke-dasharray="3 2"`;
  else if (status === 'unknown') attrs = `fill="var(--dir-mark-fill-unknown)" stroke="${col}" stroke-width="2.5"`;
  else attrs = `fill="${col}" stroke="var(--dir-mark-outline)" stroke-width="var(--mark-outline-w)"`;
  return `<svg class="mk" width="${size}" height="${size}" viewBox="0 0 16 16" aria-hidden="true"><path d="${d}" ${attrs} vector-effect="non-scaling-stroke"/></svg>`;
}

/** The same mark positioned inside a larger SVG. */
function markAt(ctx, status, cx, cy, size = 20, { locationOnly = false, casing = false } = {}) {
  const d = ctx.data.shapes.STATUS_PATH[status];
  const col = `var(--dir-hab-${status.replace(/_/g, '-')})`;
  const k = size / 16;
  let attrs;
  if (locationOnly) attrs = `fill="var(--dir-ground)" stroke="${col}" stroke-width="2" stroke-dasharray="3 2"`;
  else if (status === 'unknown') attrs = `fill="var(--dir-mark-fill-unknown)" stroke="${col}" stroke-width="2.5"`;
  else attrs = `fill="${col}" stroke="var(--dir-mark-outline)" stroke-width="var(--mark-outline-w)"`;
  const casingPath = casing ? `<path d="${d}" fill="none" stroke="var(--dir-ground)" stroke-width="3.5" vector-effect="non-scaling-stroke"/>` : '';
  return `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(${k}) translate(-8 -8)">${casingPath}<path d="${d}" ${attrs} vector-effect="non-scaling-stroke"/></g>`;
}

const ring = (cx, cy, r = 22) => `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="none" stroke="var(--dir-accent)" stroke-width="3"/>`;

/** Flat-top hexagon cluster mark with a proportion strip under it. */
function hexagon(ctx, region, cx, cy, { selected = false } = {}) {
  const R = 22;
  const h = (R * Math.sqrt(3)) / 2;
  const pts = [[R, 0], [R / 2, h], [-R / 2, h], [-R, 0], [-R / 2, -h], [R / 2, -h]].map(([x, y]) => `${(cx + x).toFixed(1)},${(cy + y).toFixed(1)}`).join(' ');
  let x = cx - R;
  const strip = [];
  const total = Number(ctx.v(`region_count:${region}`));
  for (const st of STATUS_ORDER) {
    const n = Number(ctx.v(`region_status:${region}:${st}`));
    if (!n) continue;
    const w = (n / total) * 2 * R;
    strip.push(`<rect x="${x.toFixed(1)}" y="${(cy + h + 4).toFixed(1)}" width="${w.toFixed(1)}" height="6" fill="var(--dir-hab-${st.replace(/_/g, '-')})"/>`);
    x += w;
  }
  return `<g class="hex" data-cluster="${esc(slug(region))}">
    <polygon points="${pts}" fill="var(--dir-ground)" stroke="var(--dir-ground)" stroke-width="5" stroke-linejoin="round"/>
    <polygon points="${pts}" fill="var(--dir-ground)" stroke="var(--dir-ink)" stroke-width="2" stroke-linejoin="round"/>
    ${strip.join('')}
    <text x="${cx.toFixed(1)}" y="${(cy + 5.5).toFixed(1)}" text-anchor="middle" class="hexn">${ctx.Ds(`region_count:${region}`)}</text>
    ${selected ? ring(cx, cy, 30) : ''}
  </g>`;
}

/** Equirectangular camera fitted to every site with padding. */
function worldCamera(sites, w, h, pad = 64) {
  const lons = sites.map((s) => s.longitude);
  const lats = sites.map((s) => s.latitude);
  const lon0 = Math.min(...lons);
  const lon1 = Math.max(...lons);
  const lat0 = Math.min(...lats);
  const lat1 = Math.max(...lats);
  const k = Math.min((w - 2 * pad) / (lon1 - lon0), (h - 2 * pad) / (lat1 - lat0));
  const cl = (lon0 + lon1) / 2;
  const ca = (lat0 + lat1) / 2;
  return { k, x: (lon) => w / 2 + (lon - cl) * k, y: (lat) => h / 2 - (lat - ca) * k };
}

/** Deterministic spread of cluster marks closer than `min` px; returns positions and whether any moved. */
function spread(points, min = 50) {
  const p = points.map((q) => ({ ...q, ox: q.x, oy: q.y }));
  for (let it = 0; it < 40; it += 1) {
    for (let i = 0; i < p.length; i += 1) {
      for (let j = i + 1; j < p.length; j += 1) {
        let dx = p[j].x - p[i].x;
        let dy = p[j].y - p[i].y;
        let d = Math.hypot(dx, dy);
        if (d >= min) continue;
        if (d < 0.01) {
          dx = 1;
          dy = 0;
          d = 1;
        }
        const m = (min - d) / 2;
        p[i].x -= (dx / d) * m;
        p[i].y -= (dy / d) * m;
        p[j].x += (dx / d) * m;
        p[j].y += (dy / d) * m;
      }
    }
  }
  return { points: p, moved: p.some((q) => Math.hypot(q.x - q.ox, q.y - q.oy) > 0.5) };
}

/** The Atlas, place lens, world zoom: hexagons per region on a plain graticule (no tiles in a mockup). */
function atlasSvg(ctx, w, h, { selectedRegion = null } = {}) {
  const { sites } = ctx.data;
  const cam = worldCamera(sites, w, h);
  const cen = centroids(sites);
  const raw = regionsOf(sites).map((region) => ({ region, x: cam.x(cen[region].lon), y: cam.y(cen[region].lat) }));
  const { points, moved } = spread(raw);
  const grat = [];
  for (let lon = -180; lon <= 180; lon += 30) grat.push(`<line x1="${cam.x(lon).toFixed(1)}" y1="0" x2="${cam.x(lon).toFixed(1)}" y2="${h}" />`);
  for (let lat = -90; lat <= 90; lat += 30) grat.push(`<line x1="0" y1="${cam.y(lat).toFixed(1)}" x2="${w}" y2="${cam.y(lat).toFixed(1)}" class="${lat === 0 ? 'eq' : ''}"/>`);
  const leaders = points.filter((q) => Math.hypot(q.x - q.ox, q.y - q.oy) > 0.5).map((q) => `<line x1="${q.x.toFixed(1)}" y1="${q.y.toFixed(1)}" x2="${q.ox.toFixed(1)}" y2="${q.oy.toFixed(1)}" stroke="var(--dir-ink)" stroke-width="1"/><path d="M${(q.ox - 3).toFixed(1)} ${q.oy.toFixed(1)}h6M${q.ox.toFixed(1)} ${(q.oy - 3).toFixed(1)}v6" stroke="var(--dir-ink)" stroke-width="1"/>`).join('');
  const hexes = points.map((q) => hexagon(ctx, q.region, q.x, q.y, { selected: q.region === selectedRegion })).join('');
  return {
    moved,
    svg: `<svg class="atlas-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Clusters on the map">
      <rect width="${w}" height="${h}" fill="var(--dir-ground)"/>
      <g class="grat">${grat.join('')}</g>
      ${leaders}${hexes}
    </svg>`,
  };
}

/* ============================================================================================
   Page shell and shared CSS
   ============================================================================================ */

const fontHref = (direction) =>
  `https://fonts.googleapis.com/css2?${direction === 'poster' ? 'family=Archivo+Black&' : ''}family=Hanken+Grotesk:wght@400;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&family=Spline+Sans+Mono:wght@400;600&display=swap`;

const BASE_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html{background:var(--dir-ground)}
body{--font-newsreader-italic:'Newsreader';--font-newsreader-roman:'Newsreader';--font-hanken:'Hanken Grotesk';--font-spline-mono:'Spline Sans Mono';--font-archivo-black:'Archivo Black';
  background:var(--dir-ground);color:var(--dir-ink);font:400 16px/1.4 var(--dir-font-body);-webkit-font-smoothing:antialiased}
a{color:var(--dir-accent);text-decoration:underline;text-underline-offset:3px}
.data{font-family:var(--dir-font-data);font-variant-numeric:tabular-nums}
data,tspan[data-computed]{font-variant-numeric:tabular-nums}
.eyebrow{font:400 12px/1.3 var(--dir-font-data);text-transform:uppercase;letter-spacing:.1em}
.small{font-size:14px}.muted{color:var(--dir-muted)}.b{font-weight:600}
.lead{font:400 24px/1.2 var(--dir-font-display);font-style:var(--display-style)}
.id28{font:400 28px/1.15 var(--dir-font-data);overflow-wrap:anywhere}
.id24{font:400 24px/1.1 var(--dir-font-data)}
.row{display:flex;align-items:center;gap:8px}
.mk{flex:none;display:block}
.chip{display:inline-flex;align-items:center;gap:6px;border:var(--rule-w) solid var(--dir-rule-strong);padding:2px 8px;font:400 12px/1.4 var(--dir-font-data);background:var(--dir-ground);border-radius:var(--dir-radius-control)}
.btn{min-height:44px;padding:0 16px;border:var(--rule-w) solid var(--dir-control);background:var(--dir-ground);color:var(--dir-ink);font:600 16px var(--dir-font-body);display:inline-flex;align-items:center;gap:8px;border-radius:var(--dir-radius-control);white-space:nowrap}
.btn.primary{background:var(--dir-control);color:var(--dir-on-control)}
.btn.quiet{border-color:transparent;text-decoration:underline;text-underline-offset:3px}
.btn.icon{width:44px;padding:0;justify-content:center}
.btn[disabled]{opacity:1;color:var(--dir-muted);border-color:var(--dir-rule-strong)}
.tg{display:inline-flex;border:var(--rule-w) solid var(--dir-control);border-radius:var(--dir-radius-control);overflow:hidden}
.tg span{min-height:38px;padding:0 14px;display:inline-flex;align-items:center;font:400 14px var(--dir-font-body)}
.tg span[aria-pressed=true]{background:var(--dir-control);color:var(--dir-on-control);font-weight:600}
.hdr{height:63px;display:flex;align-items:center;gap:32px;padding:0 var(--gutter,24px);border-bottom:3px solid var(--dir-rule-heavy);background:var(--dir-ground)}
.wordmark{font:400 26px/1 var(--dir-font-display);font-style:var(--display-style);text-transform:var(--display-case);letter-spacing:var(--display-tracking)}
.nav{display:flex;gap:24px;flex:1}
.nav a{color:var(--dir-ink);text-decoration:none;min-height:44px;display:inline-flex;align-items:center;border-bottom:2px solid transparent}
.nav a[aria-current=page]{color:var(--dir-accent);font-weight:600;border-bottom-color:var(--dir-accent)}
.contract-chip{font:400 12px var(--dir-font-data)}
.ws{display:grid;grid-template-columns:288px minmax(0,1fr) 400px;grid-template-rows:60px minmax(0,1fr) 320px;grid-template-areas:"rail ahead insp" "rail atlas insp" "rail bench insp";height:calc(100vh - 63px);min-height:0}
.rail{grid-area:rail;background:var(--dir-panel);padding:20px;overflow:hidden;display:flex;flex-direction:column;gap:16px;border-right:1px solid var(--dir-rule)}
.ahead{grid-area:ahead;display:flex;align-items:center;gap:16px;padding:0 16px;border-bottom:1px solid var(--dir-rule);flex-wrap:wrap}
.ahead .sp{flex:1}
.atlas{grid-area:atlas;position:relative;overflow:hidden;min-height:0}
.atlas-svg{width:100%;height:100%;display:block}
.grat line{stroke:var(--dir-rule);stroke-width:1}.grat line.eq{stroke:var(--dir-rule-strong)}
.hexn{font:600 16px var(--dir-font-data);fill:var(--dir-ink)}
.atlas .note{position:absolute;left:12px;bottom:10px;font-size:14px;color:var(--dir-muted);background:var(--dir-ground);padding:2px 6px}
.atlas .zoom{position:absolute;right:12px;top:12px;display:flex;flex-direction:column;gap:8px}
.bench{grid-area:bench;border-top:1px solid var(--dir-rule);display:flex;flex-direction:column;min-height:0;overflow:hidden}
.bench-h{min-height:48px;display:flex;align-items:center;gap:16px;padding:0 16px;border-bottom:1px solid var(--dir-rule)}
.bench-b{flex:1;display:flex;gap:16px;padding:12px 16px;min-height:0}
.well{background:var(--dir-well);color:var(--dir-well-ink);position:relative;display:flex;flex:1;min-width:0;min-height:0}
.well canvas{width:100%;height:100%;display:block;image-rendering:auto}
.well-wrap{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;gap:4px}
.well-row{display:flex;gap:8px;flex:1;min-height:0}
.yax{display:flex;flex-direction:column;justify-content:space-between;font:400 12px var(--dir-font-data);color:var(--dir-muted);text-align:right;min-width:44px}
.xax{display:flex;justify-content:space-between;font:400 12px var(--dir-font-data);color:var(--dir-muted);margin-left:52px}
.cbar{display:flex;align-items:center;gap:8px;font:400 12px var(--dir-font-data);color:var(--dir-muted)}
.cbar i{display:block;width:160px;height:10px}
.insp{grid-area:insp;background:var(--dir-panel);padding:16px 20px;overflow:hidden;display:flex;flex-direction:column;gap:11px;border-left:1px solid var(--dir-rule)}
.block{display:flex;flex-direction:column;gap:6px}
.block.labelrule{border-top:var(--rule-w-heavy) solid var(--dir-rule-heavy);padding-top:10px}
.frow{min-height:44px;display:flex;align-items:center;gap:10px;padding:0 8px;border:0;background:transparent;font:400 16px var(--dir-font-body);color:var(--dir-ink)}
.frow .grow{flex:1}.frow.sel{background:var(--dir-selected)}
.card{display:flex;flex-direction:column;gap:0}
.card>.hd{display:flex;align-items:center;gap:8px;min-height:44px;justify-content:space-between}
.nrow{display:flex;flex-wrap:wrap;align-items:center;gap:0 8px;min-height:40px;padding:2px 0;border-top:1px solid var(--dir-rule)}
.nrow [data-rank]{font:600 16px var(--dir-font-data);width:24px}
.nrow .sub{flex:1 1 auto;font-size:14px;color:var(--dir-muted)}
dl.src{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px}
dl.src .wide{grid-column:1/-1}
dl.src dt{font:400 12px var(--dir-font-data);text-transform:uppercase;letter-spacing:.1em;color:var(--dir-muted)}
dl.src dd{font-size:16px;overflow-wrap:anywhere}
.integrity{display:grid;grid-template-columns:1fr 1fr;gap:24px;padding:20px var(--gutter,24px);border-top:3px solid var(--dir-rule-heavy);background:var(--dir-panel)}
.integrity h2{font:400 12px var(--dir-font-data);text-transform:uppercase;letter-spacing:.1em;margin-bottom:6px}
.integrity ul{list-style:none;display:flex;flex-direction:column;gap:4px;font-size:14px}
.integrity li::before{content:"\\2013  ";color:var(--dir-muted)}
.filters-btn{display:none}
@media (max-width:1279px){
  .ws{grid-template-columns:minmax(0,1fr) 360px;grid-template-areas:"ahead insp" "atlas insp" "bench insp"}
  .rail{display:none}.filters-btn{display:inline-flex}
}
@media (max-width:1023px){
  .contract-chip{display:none}
  .ws{height:auto;grid-template-columns:minmax(0,1fr);grid-template-rows:auto 440px auto auto;grid-template-areas:"ahead" "atlas" "insp" "bench"}
  .ahead{padding:8px 16px;min-height:60px}
  .insp{border-left:0;border-top:1px solid var(--dir-rule);overflow:visible}
  .bench{height:auto}.bench-b{flex-direction:column}.well{height:160px}
  .integrity{grid-template-columns:1fr}
}
`;

function pageHtml(ctx, { title, direction = 'atlas', body, css = '' }) {
  const vars = Object.entries(ctx.data.tokens[direction]).map(([k, v]) => `${k}:${v}`).join(';');
  const lut = JSON.stringify(ctx.data.lut);
  const script = `<script>
(function(){var L=${lut};
document.querySelectorAll('canvas[data-levels]').forEach(function(c){var b=atob(c.getAttribute('data-levels')),x=c.getContext('2d'),im=x.createImageData(c.width,c.height);
for(var i=0;i<b.length;i++){var k=b.charCodeAt(i)*3,o=i*4;im.data[o]=L[k];im.data[o+1]=L[k+1];im.data[o+2]=L[k+2];im.data[o+3]=255}
x.putImageData(im,0,0)})})();
</script>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${fontHref(direction)}">
<style>${BASE_CSS}${css}</style></head>
<body data-direction="${direction}" style="${esc(vars)}">
${body}
${script}
</body></html>
`;
}

/* ============================================================================================
   Shared fragments
   ============================================================================================ */

function header(ctx, current = 'Explore') {
  const nav = ['Listen', 'Explore', 'Analyze', 'Methods'].map((n) => `<a href="#"${n === current ? ' aria-current="page"' : ''}>${n}</a>`).join('');
  return `<header class="hdr"><span class="wordmark">ReefRadar</span><nav class="nav" aria-label="Primary">${nav}</nav>
  <span class="contract-chip chip">Contract v${ctx.D('contract_version')} &middot; ${ctx.D('sites_total')} sites</span></header>`;
}

const locateIcon = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10" cy="10" r="5"/><path d="M10 1v4M10 15v4M1 10h4M15 10h4"/></svg>';
const playIcon = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3l12 7-12 7z" fill="currentColor"/></svg>';
const chevron = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 6l5 5 5-5"/></svg>';

function filterRail(ctx) {
  const { sites, shapes } = ctx.data;
  const statusRows = STATUS_ORDER.map((st) => `<div class="frow">${markSvg(ctx, st)}<span class="grow">${esc(shapes.STATUS_LABELS[st])}</span><span class="data">${ctx.D(`status_count:${st}`)}</span></div>`).join('');
  const placeRows = regionsOf(sites).map((region) => {
    const label = sites.find((s) => s.region === region).location_label;
    return `<div class="frow"><span class="grow">${esc(label)}</span><span class="data">${ctx.D(`region_count:${region}`)}</span><button class="btn icon quiet" aria-label="Fly to ${esc(region)}">${locateIcon}</button></div>`;
  }).join('');
  return `<aside class="rail" aria-label="Filters">
    <div class="b">Showing ${ctx.D('sites_total')} of ${ctx.D('sites_total')} sites</div>
    <section class="card"><div class="hd"><span class="eyebrow">Status and restoration stage</span></div>
      <span class="chip">Labels assigned by dataset authors</span>
      <div class="row" style="margin:6px 0"><div class="tg" role="group" aria-label="Status and restoration stage filter mode"><span aria-pressed="true">Include</span><span aria-pressed="false">Exclude</span></div></div>
      ${statusRows}</section>
    <section class="card"><div class="hd"><span class="eyebrow">Place</span></div>
      <span class="chip">Sites grouped by recording location</span>${placeRows}</section>
    <section class="card"><div class="hd"><span class="eyebrow">Dataset</span>${chevron}</div></section>
    <section class="card"><div class="hd"><span class="eyebrow">Evidence</span>${chevron}</div></section>
  </aside>`;
}

function atlasHeader(ctx, { lens = 'place' } = {}) {
  return `<div class="ahead">
    <span class="b">${ctx.D('sites_total')} sites</span>
    <div class="tg" role="group" aria-label="View"><span aria-pressed="true">Map</span><span aria-pressed="false">Table</span></div>
    <div class="tg" role="group" aria-label="Layout"><span aria-pressed="${lens === 'place'}">By place</span><span aria-pressed="${lens === 'sound'}">By sound</span></div>
    <span class="sp"></span>
    <button class="btn filters-btn">Filters</button>
    <button class="btn quiet">Copy link</button></div>`;
}

/** The Inspector's nearest-sites block: rank only, with dataset and place so confounds are visible. */
function nearestBlock(ctx, count = 5) {
  const ranked = ctx.data.sites.filter((s) => s.site_id !== FOCUS && ctx.table.has(`sim_rank:${s.site_id}`)).sort((a, b) => Number(ctx.v(`sim_rank:${a.site_id}`)) - Number(ctx.v(`sim_rank:${b.site_id}`)));
  const rows = ranked.slice(0, count).map((s) => `<div class="nrow"><data value="${esc(ctx.v(`sim_rank:${s.site_id}`))}" data-computed="sim_rank:${esc(s.site_id)}" data-rank>${esc(ctx.v(`sim_rank:${s.site_id}`))}</data>${markSvg(ctx, s.status)}<span class="data">${idHtml(s.site_id)}</span><span class="sub">${esc(s.dataset_name)} &middot; ${esc(s.location_label)}</span></div>`).join('');
  return `<section class="block"><span class="eyebrow">Nearest sites</span>
    <p class="small muted">By SurfPerch embedding, all ${ctx.D('embed_dim')} dimensions, cosine similarity. Rank among ${ctx.D('others_n')} other reference sites.</p>
    ${rows}
    <p class="small">Close in the embedding does not mean the reefs are in similar condition; datasets, places and recording dates differ.</p></section>`;
}

function sourceBlock(ctx, s) {
  return `<section class="block"><div class="row" style="justify-content:space-between"><span class="eyebrow">Source</span><span class="chip">Source</span></div>
    <dl class="src">
      <div><dt>Dataset</dt><dd><a href="${esc(s.dataset_url)}">${esc(s.dataset_name)}</a></dd></div>
      <div><dt>Licence</dt><dd><a href="${esc(s.licence_url)}">${esc(s.licence)}</a></dd></div>
      <div class="wide"><dt>DOI</dt><dd class="data"><a href="https://doi.org/${esc(s.doi)}">${esc(s.doi)}</a></dd></div>
      <div><dt>Place</dt><dd>${esc(s.location_label)}</dd></div>
      <div><dt>Coordinates</dt><dd class="data">${ctx.D(`lat:${s.site_id}`)}, ${ctx.D(`lon:${s.site_id}`)}<br><span class="small muted" style="font-family:var(--dir-font-body)">Location precision: site</span></dd></div>
    </dl></section>`;
}

function labelBlock(s) {
  return `<section class="block labelrule"><span class="eyebrow">Reference label</span>
    <div class="b">${esc(s.label_original)}</div>
    <p class="small muted">&ldquo;${esc(s.label_definition)}&rdquo;</p>
    <p class="small">Assigned by ${esc(s.label_assigned_by)}</p>
    <span class="chip" style="align-self:flex-start">Label assigned by dataset authors</span></section>`;
}

function inspectorSite(ctx, siteId) {
  const s = ctx.siteById[siteId];
  return `<aside class="insp" aria-label="Inspector">
    <a href="#" class="small" style="min-height:24px">&larr; Back to ${esc(s.region)}</a>
    <div class="block"><span class="eyebrow">Site</span><div class="id28">${idHtml(s.site_id)}</div>
      <div class="row">${markSvg(ctx, s.status)}<span class="b">${esc(ctx.data.shapes.STATUS_LABELS[s.status])}</span></div></div>
    ${labelBlock(s)}
    <div class="row small">${markSvg(ctx, s.status, 16)}<span>Acoustic reference</span></div>
    ${nearestBlock(ctx)}
    ${sourceBlock(ctx, s)}
  </aside>`;
}

/** Spectrogram well with axes, caption and attribution for a recorded site. */
function wellBlock(ctx, siteId, { height = 220 } = {}) {
  const e = ctx.excerptBySite[siteId];
  const s = ctx.siteById[siteId];
  const c = ctx.data.citations[ctx.data.audio.dataset.citation_id];
  const yt = [2, 1, 0].map((i) => `<span>${ctx.D(`tick_khz:${siteId}:${i}`)}</span>`).join('');
  const xt = [0, 1, 2, 3].map((i) => `<span>${ctx.D(`tick_s:${siteId}:${i}`)}${i === 3 ? ' s' : ''}</span>`).join('');
  const stops = [0, 64, 128, 192, 255].map((i) => `rgb(${ctx.data.lut[i * 3]},${ctx.data.lut[i * 3 + 1]},${ctx.data.lut[i * 3 + 2]}) ${(i / 255 * 100).toFixed(0)}%`).join(',');
  const wellStyle = height ? ` style="height:${height}px"` : '';
  return `<div class="well-wrap">
    <div class="well-row"><div class="yax"><span class="small">kHz</span>${yt}</div>
      <div class="well"${wellStyle}><canvas width="${SG_W}" height="${SG_H}" data-levels="${ctx.levelsOf(siteId)}" aria-label="Spectrogram of ${esc(siteId)}"></canvas></div></div>
    <div class="xax">${xt}</div>
    <div class="cbar"><i style="background:linear-gradient(90deg,${stops})"></i><span>${ctx.D('spec_db_min')} to ${ctx.D('spec_db_max')} dB re full scale, fixed for every clip, uncalibrated. FFT ${ctx.D('spec_fft')}, hop ${ctx.D('spec_hop')}, Hann.</span></div>
    <p class="small">${esc(siteId)}, ${esc(s.dataset_name)}, recorded ${ctx.D(`rec_date:${siteId}`)} ${ctx.D(`rec_time:${siteId}`)} (recorder clock, timezone unverified)</p>
    <p class="small muted">Audio: ${esc(c.authors.join(', '))} (${esc(c.year)}). ${esc(c.title)}. ${esc(c.publisher)}. ${esc(c.licence)}.</p>
  </div>`;
}

function benchStrip(ctx, siteId) {
  const s = ctx.siteById[siteId];
  return `<section class="bench" aria-label="Listening bench">
    <div class="bench-h"><span class="eyebrow">Listening bench</span>
      <span class="row"><span class="id24">${idHtml(siteId)}</span>${markSvg(ctx, s.status)}<span class="b">${esc(ctx.data.shapes.STATUS_LABELS[s.status])}</span></span>
      <span class="chip">Source</span><span class="small muted">Compare: none</span><span style="flex:1"></span>
      <button class="btn icon quiet" aria-label="Collapse bench">${chevron}</button></div>
    <div class="bench-b">
      <div style="display:flex;flex-direction:column;gap:8px;width:120px;flex:none"><button class="btn primary" aria-label="Play">${playIcon} Play</button>
        <span class="data small">0:00 / 0:${ctx.D(`rec_duration:${siteId}`)}</span></div>
      ${wellBlock(ctx, siteId, { height: 0 })}
    </div></section>`;
}

/* ============================================================================================
   Boards
   ============================================================================================ */

function renderAtlasDefault(ctx, direction = 'atlas') {
  const focus = ctx.siteById[FOCUS];
  const { svg, moved } = atlasSvg(ctx, 752, 457, { selectedRegion: focus.region });
  const body = `${header(ctx)}
<main class="ws">
  ${filterRail(ctx)}
  ${atlasHeader(ctx)}
  <section class="atlas" aria-label="Atlas">${svg}
    <div class="zoom"><button class="btn icon" aria-label="Zoom in">+</button><button class="btn icon" aria-label="Zoom out">&minus;</button></div>
    <p class="note">Basemap tiles are not drawn in this mockup.${moved ? ' Marks close together are spread apart; a line points to each true position.' : ''}</p></section>
  ${benchStrip(ctx, FOCUS)}
  ${inspectorSite(ctx, FOCUS)}
</main>`;
  return pageHtml(ctx, { title: `Atlas default (${direction})`, direction, body });
}

/* ---- shared pieces of the four alternatives ---- */

const ALT_CSS = `
.alt{display:grid;gap:0;min-height:calc(100vh - 63px)}
.bar{min-height:60px;display:flex;align-items:center;gap:16px;padding:8px var(--gutter,24px);border-bottom:1px solid var(--dir-rule);flex-wrap:wrap}
.bar .sp{flex:1}
.panel{background:var(--dir-panel);padding:20px}
.minimap{display:block;background:var(--dir-ground);border:1px solid var(--dir-rule)}
.plot{position:relative;flex:none}
.plot svg{display:block}
.axt{position:absolute;font:400 12px var(--dir-font-data);background:var(--dir-ground);padding:0 4px}
.tray{display:flex;flex-direction:column;gap:6px;border-left:1px solid var(--dir-rule);padding:16px}
.trow{min-height:44px;display:flex;align-items:center;gap:10px;border-top:1px solid var(--dir-rule)}
.trow .data{font-size:13px;overflow-wrap:anywhere}
.method{padding:12px var(--gutter,24px);font-size:14px;color:var(--dir-muted);border-top:1px solid var(--dir-rule);max-width:1040px}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:12px;padding:0 var(--gutter,24px) 24px}
.tile{border:1px solid var(--dir-rule-strong);background:var(--dir-ground);display:flex;flex-direction:column;gap:6px;padding:8px;min-height:132px}
.tile.chosen{outline:3px solid var(--dir-accent);outline-offset:0}
.tile .th{height:48px;background:var(--dir-well);display:flex}
.tile .th canvas{width:100%;height:100%;display:block}
.tile .noclip{height:48px;border:1px dashed var(--dir-rule-strong);display:flex;align-items:center;justify-content:center;text-align:center;font-size:12px;color:var(--dir-muted);padding:2px 6px;line-height:1.2}
.tile .top{display:flex;align-items:center;gap:6px}
.tile .rk{margin-left:auto;font:400 12px var(--dir-font-data);color:var(--dir-muted)}
.tile .rk [data-rank]{font-weight:600;color:var(--dir-ink)}
.tile .ds{font-size:12px;color:var(--dir-muted);line-height:1.25}
.sect{padding:16px var(--gutter,24px) 8px;display:flex;flex-direction:column;gap:4px}
.stave{display:grid;grid-template-columns:320px minmax(0,1fr);border-top:1px solid var(--dir-rule)}
.stave .margin{padding:16px 20px;display:flex;flex-direction:column;gap:8px;background:var(--dir-panel);border-right:1px solid var(--dir-rule)}
.stave .wellcol{padding:12px 16px;display:flex;flex-direction:column;justify-content:center}
.staves{position:relative}
.playhead{position:absolute;top:0;bottom:0;width:2px;background:var(--dir-playhead);box-shadow:0 0 0 1px var(--dir-ink);pointer-events:none}
.playhead span{position:absolute;top:-4px;left:6px;font:600 12px var(--dir-font-data);background:var(--dir-ground);color:var(--dir-ink);padding:0 4px;box-shadow:0 0 0 1px var(--dir-ink)}
.steps{list-style:none;counter-reset:step;display:flex;flex-direction:column;gap:12px}
.steps li{counter-increment:step;border:1px solid var(--dir-rule-strong);background:var(--dir-ground);padding:12px 12px 12px 52px;position:relative;display:flex;flex-direction:column;gap:6px}
.steps li::before{content:counter(step);position:absolute;left:12px;top:10px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;background:var(--dir-control);color:var(--dir-on-control);font:600 14px var(--dir-font-data);border-radius:var(--dir-radius-control)}
.steps .url{font:400 13px/1.35 var(--dir-font-data);overflow-wrap:anywhere}
.field{border:1px solid var(--dir-rule-strong);min-height:64px;padding:8px;color:var(--dir-muted);font-size:14px;background:var(--dir-ground)}
.alt.cols-insp{grid-template-columns:minmax(0,1fr) 400px}
.alt.cols-docket{grid-template-columns:420px minmax(0,1fr)}
.plotrow{display:flex;min-width:0}
.axisrow{display:grid;grid-template-columns:320px minmax(0,1fr);border-top:1px solid var(--dir-rule)}
@media (max-width:1023px){
  .stave{grid-template-columns:minmax(0,1fr)}.stave .margin{border-right:0}.playhead{display:none}
  .alt.cols-insp,.alt.cols-docket{grid-template-columns:minmax(0,1fr)}
  .axisrow{grid-template-columns:minmax(0,1fr)}.axisrow .panel{display:none}
  .plotrow{flex-wrap:wrap}.tray{border-left:0;border-top:1px solid var(--dir-rule);flex:1 1 100%!important}
  .alt aside.panel{border-right:0!important;border-left:0!important;border-top:1px solid var(--dir-rule)}
}
`;

/** What each board is, the Phase 6 requirements it must still satisfy and its integrity checks (UI-SPEC "Structural alternatives"). One source for the pages and the index. */
const ALT_INFO = {
  'atlas-default': {
    name: 'Atlas default',
    what: 'Filter rail, the Atlas as map or sound-space, a docked Inspector and a Bench strip for the selected site’s real clip. This layout is the build target.',
    satisfies: ['One selection drives the Atlas ring, the Inspector and the Bench', 'Filters, table view, URL state and the four-destination navigation', 'Inspector provenance: label, who assigned it, dataset, DOI, licence'],
    checks: ['Every count, variance figure and nearest rank is computed from the contract', 'Every label shows who assigned it', 'Location-only sites are drawn dashed and counted, never given an acoustic position'],
  },
  'sound-space-first': {
    name: 'Sound-space First',
    what: 'The By sound plot is the default canvas with its method line and the tray for sites that have no acoustic position. Geography is a minimap and a second layout; brushing a region builds a listening queue in the Inspector.',
    satisfies: ['Selection sync between the plot, the table and the Inspector', 'Filters and the URL state of the workspace', 'A tray for the sites that have no acoustic position'],
    checks: ['No contours, zones, density or grouping labels: the plot cannot read as a classifier', 'The full-dimension nearest list is the authority and shows rank only', 'The method line is always on screen; the front door does not land here'],
  },
  'specimen-drawer': {
    name: 'Specimen Drawer',
    what: 'A grid with one tile per site: status mark, id, dataset and a real spectrogram thumbnail where a clip exists. Sortable by place, status, dataset or similarity to a chosen tile, with a small locator map.',
    satisfies: ['The same filters and selection as the Atlas', 'Table-equivalent sort: place, status, dataset and similarity', 'Inspector provenance: label, who assigned it, dataset, DOI, licence'],
    checks: ['Similarity sort shows rank only, never a percentage', 'Status grouping says grouped by label, not ranked', 'The location-only row has no spectrograms and says why', 'Thumbnails are real spectrograms of the committed excerpts at the fixed dB range'],
  },
  'the-score': {
    name: 'The Score',
    what: 'Selected recordings as stacked staves that share one time axis, one dB scale and one playhead. The map is a locator thumbnail in the header and the Inspector is the stave margin.',
    satisfies: ['Selection and the compare set carried in the URL', 'Inspector provenance in the stave margin: label, who assigned it, dataset, DOI, licence', 'Real, attributed audio only'],
    checks: ['The margin prints each stave’s recording date and recorder-clock time so confounds are visible', 'No line connects rungs: nothing implies a trajectory', 'One fixed dB range for both staves'],
  },
  'investigation-docket': {
    name: 'Investigation Docket',
    what: 'A numbered list of steps on the left, each a sentence plus a frozen workspace URL; the Atlas on the right restores the chosen step. A step can be added from the current state.',
    satisfies: ['Every step is a Phase 6 workspace URL', 'The contract version is pinned per step with the cv key', 'The Atlas on the right is the same workspace as the default'],
    checks: ['Local-only storage is stated beside the docket', 'Each step shows the contract version it was made with', 'Step sentences say what is shown, with no claim about condition or change over time'],
  },
};

function integrityBand(info) {
  const li = (a) => a.map((t) => `<li>${esc(t)}</li>`).join('');
  return `<section class="integrity" aria-label="Integrity">
    <div><h2>Phase 6 requirements this layout still satisfies</h2><ul>${li(info.satisfies)}</ul></div>
    <div><h2>Integrity checks shown on this board</h2><ul>${li(info.checks)}</ul></div></section>`;
}

/** Locator: every site at its real coordinates on a plain equirectangular frame. */
function miniMap(ctx, w, h, highlight = []) {
  const { sites } = ctx.data;
  const cam = worldCamera(sites, w, h, 14);
  const marks = sites.map((s) => markAt(ctx, s.status, cam.x(s.longitude), cam.y(s.latitude), 9, { locationOnly: s.reference_role === 'location_only' })).join('');
  const rings = highlight.map((id) => ring(cam.x(ctx.siteById[id].longitude), cam.y(ctx.siteById[id].latitude), 9)).join('');
  return `<svg class="minimap" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Where the sites are">${marks}${rings}</svg>`;
}

const bySiteId = (a, b) => (a.site_id < b.site_id ? -1 : 1);
const statusWord = (ctx, st) => ctx.data.shapes.STATUS_LABELS[st];

/* ---- D3: Sound-space First ---- */

function renderSoundFirst(ctx) {
  const { sites } = ctx.data;
  const W = 740;
  const H = 500;
  const fit = plotFit(sites, W, H);
  const embedded = sites.filter((s) => s.projection).sort(bySiteId);
  const focus = ctx.siteById[FOCUS];
  const brush = brushOf(sites);
  const bx0 = fit.px(brush.x0);
  const bx1 = fit.px(brush.x1);
  const by0 = fit.py(brush.y1);
  const by1 = fit.py(brush.y0);
  const marks = embedded.filter((s) => s.site_id !== FOCUS).map((s) => markAt(ctx, s.status, fit.px(s.projection.x), fit.py(s.projection.y), 20)).join('');
  const fx = fit.px(focus.projection.x);
  const fy = fit.py(focus.projection.y);
  const svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Sites placed by sound">
    <rect width="${W}" height="${H}" fill="var(--dir-ground)"/>
    <line x1="${fit.px(0).toFixed(1)}" y1="0" x2="${fit.px(0).toFixed(1)}" y2="${H}" stroke="var(--dir-rule)" stroke-width="1"/>
    <line x1="0" y1="${fit.py(0).toFixed(1)}" x2="${W}" y2="${fit.py(0).toFixed(1)}" stroke="var(--dir-rule)" stroke-width="1"/>
    <rect x="${bx0.toFixed(1)}" y="${by0.toFixed(1)}" width="${(bx1 - bx0).toFixed(1)}" height="${(by1 - by0).toFixed(1)}" fill="none" stroke="var(--dir-ink)" stroke-width="1" stroke-dasharray="4 3"/>
    ${marks}${markAt(ctx, focus.status, fx, fy, 24)}${ring(fx, fy)}
    <text x="${(fx + 30).toFixed(1)}" y="${(fy + 5).toFixed(1)}" style="font:400 14px var(--dir-font-data);fill:var(--dir-ink)">${esc(FOCUS)}</text></svg>`;

  const inBrush = embedded.filter((s) => s.projection.x >= brush.x0 && s.projection.x <= brush.x1 && s.projection.y >= brush.y0 && s.projection.y <= brush.y1);
  const queue = inBrush.filter((s) => ctx.excerptBySite[s.site_id]);
  if (String(inBrush.length) !== ctx.v('brush_n') || String(queue.length) !== ctx.v('queue_n')) throw new Error('brush counts disagree with the table');
  const queueRows = queue.map((s) => `<div class="nrow">${markSvg(ctx, s.status)}<span class="data">${idHtml(s.site_id)}</span><span class="sub">${esc(statusWord(ctx, s.status))} &middot; ${esc(s.dataset_name)}</span></div>`).join('');

  const tray = sites.filter((s) => !s.projection).sort(bySiteId).map((s) => `<div class="trow">${markSvg(ctx, s.status, 20, { locationOnly: true })}<span class="data">${idHtml(s.site_id)}</span><span class="small muted">${esc(s.dataset_name)}</span></div>`).join('');

  const body = `${header(ctx)}
<main class="alt cols-insp">
  <div style="display:flex;flex-direction:column;min-width:0">
    <div class="bar"><span class="b">${ctx.D('sites_total')} sites</span>
      <div class="tg" role="group" aria-label="Layout"><span aria-pressed="true">By sound</span><span aria-pressed="false">By place</span></div>
      <span class="sp"></span><span class="small muted">Sound-space is the default canvas in this alternative. The place layout is one toggle away.</span></div>
    <div class="plotrow">
      <div class="plot" style="width:${W}px">${svg}
        <span class="axt" style="right:8px;top:${(fit.py(0) - 22).toFixed(0)}px">Component 1 &middot; ${ctx.D('variance_pc1')}% of variance</span>
        <span class="axt" style="left:${(fit.px(0) + 8).toFixed(0)}px;top:8px">Component 2 &middot; ${ctx.D('variance_pc2')}%</span>
      </div>
      <aside class="tray" style="flex:1;min-width:240px" aria-label="Not positioned">
        <span class="eyebrow">Minimap of real coordinates</span>${miniMap(ctx, 232, 100, [FOCUS])}
        <div class="b" style="margin-top:10px">No acoustic position: ${ctx.D('sites_location_only')} sites</div>
        <p class="small muted">These sites have no embedding, so they cannot be placed by sound. Their locations are on the map.</p>${tray}</aside></div>
    <p class="method">Position = PCA of SurfPerch embeddings, ${ctx.D('variance_total')}% of variance, axes have no units, distance is approximate. Near here does not mean similar in sound; the Inspector&rsquo;s nearest-site list is computed from all ${ctx.D('embed_dim')} dimensions and is the authority. Marks may overlap: the table lists every site. <a href="#">Methods and limits</a></p>
  </div>
  <aside class="panel" aria-label="Inspector" style="display:flex;flex-direction:column;gap:14px;border-left:1px solid var(--dir-rule)">
    <div class="block"><span class="eyebrow">Site</span><div class="id28">${idHtml(FOCUS)}</div><div class="row">${markSvg(ctx, focus.status)}<span class="b">${esc(statusWord(ctx, focus.status))}</span></div>
      <p class="small">${esc(focus.label_original)}, assigned by ${esc(focus.label_assigned_by)}</p></div>
    ${nearestBlock(ctx)}
    <p class="small b">The nearest-site list above is computed from all ${ctx.D('embed_dim')} dimensions and is the authority. The plot is an illustration of ${ctx.D('variance_total')}% of the variance.</p>
    <section class="block labelrule"><span class="eyebrow">Listening queue from the brushed region</span>
      <p class="small muted">${ctx.D('brush_n')} sites fall inside the dashed brush; ${ctx.D('queue_n')} have a recording. Membership is position on the plot, not similarity.</p>${queueRows}</section>
  </aside>
</main>
${integrityBand(ALT_INFO['sound-space-first'])}`;
  return pageHtml(ctx, { title: 'Sound-space First', body, css: ALT_CSS });
}

/* ---- D2: Specimen Drawer ---- */

function renderDrawer(ctx) {
  const { sites } = ctx.data;
  const chosen = ctx.siteById[FOCUS];
  const rank = (s) => Number(ctx.v(`sim_rank:${s.site_id}`));
  const tile = (s, { rankIt = true, chosenTile = false } = {}) => {
    const clip = ctx.excerptBySite[s.site_id];
    const th = clip
      ? `<div class="th"><canvas width="${SG_W}" height="${SG_H}" data-levels="${ctx.levelsOf(s.site_id)}" aria-label="Spectrogram of ${esc(s.site_id)}"></canvas></div>`
      : `<div class="noclip">${s.reference_role === 'location_only' ? 'No spectrogram: no recording and no embedding' : 'No recording in this contract'}</div>`;
    const rk = chosenTile
      ? '<span class="rk">Chosen tile</span>'
      : rankIt
        ? `<span class="rk">Rank <data value="${esc(ctx.v(`sim_rank:${s.site_id}`))}" data-computed="sim_rank:${esc(s.site_id)}" data-rank>${esc(ctx.v(`sim_rank:${s.site_id}`))}</data></span>`
        : '<span class="rk">Not ranked</span>';
    return `<article class="tile${chosenTile ? ' chosen' : ''}"><div class="top">${markSvg(ctx, s.status, 18, { locationOnly: s.reference_role === 'location_only' })}<span class="data small">${idHtml(s.site_id)}</span>${rk}</div>${th}<div class="ds">${esc(s.dataset_name)}<br>${esc(s.location_label)}</div></article>`;
  };
  const ranked = sites.filter((s) => s.projection && s.site_id !== FOCUS).sort((a, b) => rank(a) - rank(b));
  const unranked = sites.filter((s) => !s.projection).sort(bySiteId);
  const groups = STATUS_ORDER.map((st) => `<span class="row small">${markSvg(ctx, st, 16)}${esc(statusWord(ctx, st))} <span class="data">${ctx.D(`status_count:${st}`)}</span></span>`).join('');

  const body = `${header(ctx)}
<main class="alt">
  <div class="bar"><span class="b">${ctx.D('sites_total')} sites</span>
    <span class="eyebrow">Sort</span>
    <div class="tg" role="group" aria-label="Sort"><span aria-pressed="false">Place</span><span aria-pressed="false">Status</span><span aria-pressed="false">Dataset</span><span aria-pressed="true">Similarity to ${esc(FOCUS)}</span></div>
    <span class="sp"></span><div style="display:flex;align-items:center;gap:8px"><span class="eyebrow">Locator</span>${miniMap(ctx, 160, 72, [FOCUS])}</div></div>
  <div class="sect"><p class="small">Sorted by similarity to ${esc(FOCUS)}. Rank among ${ctx.D('others_n')} other reference sites, by SurfPerch embedding, all ${ctx.D('embed_dim')} dimensions, cosine similarity. Rank only: there is no percentage and no score.</p>
    <p class="small muted">Tiles for neighbouring ranks can come from the same dataset or place; the dataset and place are printed on every tile so that is visible.</p></div>
  <div class="sect"><h2 class="b">Grouped by label</h2>
    <p class="small muted">Choosing Status groups the tiles under each dataset&rsquo;s own labels, in label order. It is a grouping, not a ranking.</p>
    <div class="row" style="gap:20px;flex-wrap:wrap">${groups}</div></div>
  <div class="tiles">${tile(chosen, { chosenTile: true })}${ranked.map((s) => tile(s)).join('')}</div>
  <div class="sect"><h2 class="b">No acoustic position: ${ctx.D('sites_location_only')} sites</h2>
    <p class="small muted">These sites have no embedding, so they cannot be ranked or shown as a spectrogram. Their locations are on the locator.</p></div>
  <div class="tiles">${unranked.map((s) => tile(s, { rankIt: false })).join('')}</div>
</main>
${integrityBand(ALT_INFO['specimen-drawer'])}`;
  return pageHtml(ctx, { title: 'Specimen Drawer', body, css: ALT_CSS });
}

/* ---- D1: The Score ---- */

function renderScore(ctx) {
  const story = ctx.data.audio.gallery.stories.healthy_vs_degraded;
  const ids = story.sample_ids.map((eid) => ctx.data.audio.excerpts.find((e) => e.excerpt_id === eid).site_id);
  const lead = ids[0];
  const c = ctx.data.citations[ctx.data.audio.dataset.citation_id];
  const staves = ids.map((id) => {
    const s = ctx.siteById[id];
    const yt = [2, 1, 0].map((i) => `<span>${ctx.D(`tick_khz:${id}:${i}`)}</span>`).join('');
    return `<section class="stave" aria-label="Stave ${esc(id)}">
      <div class="margin"><div class="id24">${idHtml(id)}</div>
        <div class="row">${markSvg(ctx, s.status)}<span class="b">${esc(statusWord(ctx, s.status))}</span></div>
        <div><span class="eyebrow">Reference label</span><div class="small b">${esc(s.label_original)}</div><div class="small muted">&ldquo;${esc(s.label_definition)}&rdquo;</div><div class="small">Assigned by ${esc(s.label_assigned_by)}</div></div>
        <div class="small"><span class="eyebrow" style="display:block">Recorded</span>${ctx.D(`rec_date:${id}`)} ${ctx.D(`rec_time:${id}`)} (recorder clock, timezone unverified)</div>
        <div class="small">${esc(s.dataset_name)} &middot; <a href="https://doi.org/${esc(s.doi)}" class="data">${esc(s.doi)}</a> &middot; ${esc(s.licence)}</div></div>
      <div class="wellcol"><div class="well-row" style="height:150px"><div class="yax"><span class="small">kHz</span>${yt}</div>
        <div class="well"><canvas width="${SG_W}" height="${SG_H}" data-levels="${ctx.levelsOf(id)}" aria-label="Spectrogram of ${esc(id)}"></canvas></div></div></div></section>`;
  }).join('');
  const xt = [0, 1, 2, 3].map((i) => `<span>${ctx.D(`tick_s:${lead}:${i}`)}${i === 3 ? ' s' : ''}</span>`).join('');
  const stops = [0, 64, 128, 192, 255].map((i) => `rgb(${ctx.data.lut[i * 3]},${ctx.data.lut[i * 3 + 1]},${ctx.data.lut[i * 3 + 2]}) ${(i / 255 * 100).toFixed(0)}%`).join(',');
  const body = `${header(ctx, 'Listen')}
<main class="alt" style="grid-template-rows:auto auto auto auto 1fr">
  <div class="bar" style="align-items:flex-start"><div style="flex:1;min-width:280px"><h1 class="lead">${esc(story.title)}</h1><p class="small muted">${esc(story.subtitle)}</p></div>
    <div style="display:flex;align-items:center;gap:8px"><span class="eyebrow">Locator</span>${miniMap(ctx, 200, 90, ids)}</div></div>
  <div class="bar"><button class="btn primary">${playIcon} Play</button><span class="data small">0:00 / 0:${ctx.D(`rec_duration:${lead}`)}</span>
    <span class="small muted">One playhead, one time axis and one dB scale run through every stave.</span></div>
  <div class="staves">${staves}<div class="playhead" style="left:calc(320px + (100% - 320px - 32px - 52px) * 0.4 + 16px + 52px)"><span>0:${ctx.D('playhead_s')}</span></div></div>
  <div class="axisrow"><div class="panel small muted">Shared time axis</div>
    <div style="padding:8px 16px"><div class="xax" style="margin-left:52px">${xt}</div>
      <div class="cbar" style="margin-top:6px"><i style="background:linear-gradient(90deg,${stops})"></i><span>${ctx.D('spec_db_min')} to ${ctx.D('spec_db_max')} dB re full scale, one scale for every stave, uncalibrated. FFT ${ctx.D('spec_fft')}, hop ${ctx.D('spec_hop')}, Hann.</span></div></div></div>
  <div class="sect"><p class="small">The staves are different sites at one location, not one reef changing over time. No line joins them.</p>
    <p class="small muted">Audio: ${esc(c.authors.join(', '))} (${esc(c.year)}). ${esc(c.title)}. ${esc(c.publisher)}. ${esc(c.licence)}.</p></div>
</main>
${integrityBand(ALT_INFO['the-score'])}`;
  return pageHtml(ctx, { title: 'The Score', body, css: ALT_CSS });
}

/* ---- D4: Investigation Docket ---- */

function renderDocket(ctx) {
  const focus = ctx.siteById[FOCUS];
  const region = focus.region;
  const cv = ctx.D('contract_version');
  const steps = [
    { text: `The ${esc(focus.location_label)} cluster: ${ctx.D(`region_count:${region}`)} sites shown as one hexagon on the map.`, url: `/explore/?cluster=${slug(region)}&amp;cv=` },
    { text: `One site, ${esc(FOCUS)}: reference label ${esc(focus.label_original)}, assigned by ${esc(focus.label_assigned_by)}.`, url: `/explore/?site=${esc(FOCUS)}&amp;cv=` },
    { text: `The same site in the By sound layout; the Inspector lists its ${ctx.D('nearest_n')} nearest sites by rank.`, url: `/explore/?lens=sound&amp;site=${esc(FOCUS)}&amp;cv=` },
  ];
  const items = steps.map((s) => `<li><span>${s.text}</span><a class="url" href="#">${s.url}${cv}</a><span class="row small muted"><span class="chip">Made with contract v${cv}</span></span></li>`).join('');
  const { svg } = atlasSvg(ctx, 1000, 520, { selectedRegion: region });
  const body = `${header(ctx)}
<main class="alt cols-docket">
  <aside class="panel" aria-label="Docket" style="display:flex;flex-direction:column;gap:14px;border-right:1px solid var(--dir-rule)">
    <div><span class="eyebrow">Investigation</span><h1 class="lead">South Sulawesi, one site and its neighbours</h1>
      <p class="small muted">Each step is a sentence and a frozen workspace link. Choosing a step restores that state on the right.</p></div>
    <ol class="steps">${items}</ol>
    <div class="block"><span class="eyebrow">Add a step from the current state</span><div class="field">Note for this step</div><button class="btn primary" style="align-self:flex-start">Add step</button></div>
    <p class="small b">Saved in this browser only; nothing is uploaded.</p>
  </aside>
  <div style="display:flex;flex-direction:column;min-width:0">
    <div class="bar"><span class="b">${ctx.D('sites_total')} sites</span>
      <div class="tg" role="group" aria-label="View"><span aria-pressed="true">Map</span><span aria-pressed="false">Table</span></div>
      <div class="tg" role="group" aria-label="Layout"><span aria-pressed="true">By place</span><span aria-pressed="false">By sound</span></div>
      <span class="sp"></span><span class="small muted">The first step is restored on the map</span></div>
    <div style="position:relative;flex:1;min-height:520px">${svg}<p class="small muted" style="position:absolute;left:12px;bottom:10px;background:var(--dir-ground);padding:2px 6px">Basemap tiles are not drawn in this mockup.</p></div>
  </div>
</main>
${integrityBand(ALT_INFO['investigation-docket'])}`;
  return pageHtml(ctx, { title: 'Investigation Docket', body, css: ALT_CSS });
}

/* ---- the gate board index ---- */

const INDEX_CSS = `
.gb{max-width:1360px;margin:0 auto;padding:24px var(--gutter,24px) 48px;display:flex;flex-direction:column;gap:20px}
.gb h1{font:400 40px/1.05 var(--dir-font-display);font-style:var(--display-style);text-transform:var(--display-case);letter-spacing:var(--display-tracking)}
.gb .top{border:var(--rule-w-heavy) solid var(--dir-rule-heavy);padding:14px 16px;font:600 18px/1.3 var(--dir-font-body);background:var(--dir-panel)}
.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}
.gcard{border:1px solid var(--dir-rule-strong);background:var(--dir-ground);display:flex;flex-direction:column;gap:10px;padding:14px}
.gcard.wide{grid-column:1/-1}
.gcard img{width:100%;height:auto;display:block;border:1px solid var(--dir-rule)}
.gcard h2{font:400 26px/1.1 var(--dir-font-display);font-style:var(--display-style)}
.gcard .links{display:flex;gap:16px;flex-wrap:wrap;font-size:14px}
.gcard h3{font:400 12px var(--dir-font-data);text-transform:uppercase;letter-spacing:.1em;margin-top:4px}
.gcard ul{list-style:none;display:flex;flex-direction:column;gap:3px;font-size:14px}
.gcard li::before{content:"\\2013  ";color:var(--dir-muted)}
.dirrow{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.dirrow figure{display:flex;flex-direction:column;gap:6px}
.dirrow img{width:100%;height:auto;border:1px solid var(--dir-rule)}
@media (max-width:1023px){.cards,.dirrow{grid-template-columns:minmax(0,1fr)}}
`;

export const BOARDS = {};

function renderIndex(ctx) {
  const li = (a) => a.map((t) => `<li>${esc(t)}</li>`).join('');
  const link = (name, w) => `<a href="captures/${name}-${w}.png">${w === 1440 ? 'Desktop' : 'Tablet'} capture</a>`;
  const card = (key, { wide = false } = {}) => {
    const i = ALT_INFO[key];
    return `<article class="gcard${wide ? ' wide' : ''}" id="${key}"><h2>${esc(i.name)}</h2>
      <a href="${BOARDS[key].file}"><img src="captures/${key}-1440.png" alt="${esc(i.name)} board at desktop width"></a>
      <p>${esc(i.what)}</p>
      <div class="links"><a href="${BOARDS[key].file}">Open the page</a>${link(key, 1440)}${link(key, 768)}</div>
      <h3>Phase 6 requirements it still satisfies</h3><ul>${li(i.satisfies)}</ul>
      <h3>Integrity checks on the board</h3><ul>${li(i.checks)}</ul></article>`;
  };
  const dir = (key, label) => `<figure><a href="${BOARDS[key].file}"><img src="captures/${key}-1440.png" alt="Atlas default in the ${esc(label)} direction"></a><figcaption class="small">${esc(label)}</figcaption></figure>`;
  const body = `${header(ctx)}
<main class="gb">
  <div><span class="eyebrow">Phase 6 design gate</span><h1>The Atlas default beside four structural alternatives</h1></div>
  <p class="top">Atlas is the build target unless the owner picks an alternative at the Phase 6 review.</p>
  <p class="small muted">Every site, count, label, variance figure, nearest-site rank and spectrogram on these boards is computed from the committed contract (version ${ctx.D('contract_version')}, ${ctx.D('sites_total')} sites, ${ctx.D('sites_embedded')} with an acoustic position, ${ctx.D('sites_location_only')} location only) and the committed excerpts. The boards are throwaway mockups: nothing here ships in the app, and the generator checks that nothing on them was typed by hand.</p>
  <section class="cards" aria-label="Boards">
    ${card('atlas-default', { wide: true })}
    ${['sound-space-first', 'specimen-drawer', 'the-score', 'investigation-docket'].map((k) => card(k)).join('')}
  </section>
  <section aria-label="Direction variants"><h2 class="lead" style="margin-bottom:8px">The Atlas default in the three token directions</h2>
    <p class="small muted" style="margin-bottom:10px">The same layout rendered with the Atlas, Nocturne and Poster token sets read from tokens.css.</p>
    <div class="dirrow">${dir('atlas-default', 'Atlas')}${dir('atlas-default-nocturne', 'Nocturne')}${dir('atlas-default-poster', 'Poster')}</div></section>
</main>`;
  return pageHtml(ctx, { title: 'Phase 6 design gate board', body, css: ALT_CSS + INDEX_CSS });
}

Object.assign(BOARDS, {
  'atlas-default': { file: 'atlas-default.html', render: (ctx) => renderAtlasDefault(ctx, 'atlas'), widths: [1440, 768] },
  'sound-space-first': { file: 'sound-space-first.html', render: renderSoundFirst, widths: [1440, 768] },
  'specimen-drawer': { file: 'specimen-drawer.html', render: renderDrawer, widths: [1440, 768] },
  'the-score': { file: 'the-score.html', render: renderScore, widths: [1440, 768] },
  'investigation-docket': { file: 'investigation-docket.html', render: renderDocket, widths: [1440, 768] },
  'atlas-default-nocturne': { file: 'atlas-default-nocturne.html', render: (ctx) => renderAtlasDefault(ctx, 'nocturne'), widths: [1440] },
  'atlas-default-poster': { file: 'atlas-default-poster.html', render: (ctx) => renderAtlasDefault(ctx, 'poster'), widths: [1440] },
  index: { file: 'index.html', render: renderIndex, widths: [] },
});

/* ============================================================================================
   Capture
   ============================================================================================ */

const VIEWPORT_H = { 1440: 900, 768: 1024 };

async function capture(jobs) {
  const { chromium } = requireDash('@playwright/test');
  fs.mkdirSync(CAPTURES, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const { name, file, width } of jobs) {
      const page = await browser.newPage({ viewport: { width, height: VIEWPORT_H[width] } });
      const url = pathToFileURL(path.join(HERE, file)).href;
      try {
        await page.goto(url, { waitUntil: 'load', timeout: 30000 });
      } catch {
        // Font host unreachable: block it and render with the documented fallbacks.
        await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
        await page.goto(url, { waitUntil: 'load', timeout: 30000 });
      }
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(CAPTURES, `${name}-${width}.png`), fullPage: true });
      await page.close();
      console.log(`captured ${name}-${width}.png`);
    }
  } finally {
    await browser.close();
  }
}

/* ============================================================================================
   Main
   ============================================================================================ */

/* ============================================================================================
   --check: the gate. Never writes, never captures.
   ============================================================================================ */

/** Phrases from dashboard-next/tests/unit/copy-claims.test.ts (BANNED list only) plus three of our own. */
export function bannedPhrases() {
  const text = fs.readFileSync(path.join(DASH, 'tests/unit/copy-claims.test.ts'), 'utf8');
  const start = text.indexOf('export const BANNED');
  const end = text.indexOf('interface AllowEntry');
  if (start < 0 || end < start) throw new Error('could not find the BANNED list in copy-claims.test.ts');
  const phrases = [...text.slice(start, end).matchAll(/phrase:\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].toLowerCase());
  if (phrases.length < 10) throw new Error('parsed too few banned phrases; the copy-claims file format changed');
  return [...phrases, 'diagnos', 'health score', 'match %'];
}

/** Computed elements in a page: <data> and the <tspan> twin. */
export function computedElements(html) {
  return [...html.matchAll(/<(data|tspan)\b([^>]*\bdata-computed="([^"]*)"[^>]*)>([^<]*)<\/\1>/g)].map((m) => {
    const value = /\bvalue="([^"]*)"/.exec(m[2]);
    return { key: m[3], value: value ? value[1] : null, text: m[4] };
  });
}

const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');

/** Page text with computed elements, style, script and all tag markup removed. */
export function strippedText(html) {
  return html
    .replace(/<(data|tspan)\b[^>]*\bdata-computed="[^"]*"[^>]*>[^<]*<\/\1>/g, '')
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<[^>]*>/g, '');
}

async function runCheck() {
  const problems = [];
  const bad = (m) => problems.push(m);
  const data = await loadData();
  const ctx = makeCtx(data, buildTable(data));
  const fresh = buildTable(await loadData()); // a second, independent read of every file
  const banned = bannedPhrases();
  let computedCount = 0;

  for (const [name, b] of Object.entries(BOARDS)) {
    const file = path.join(HERE, b.file);
    if (!fs.existsSync(file)) {
      bad(`${b.file}: missing`);
      continue;
    }
    const disk = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    const expected = b.render(ctx);
    if (disk !== expected) {
      let i = 0;
      while (i < disk.length && disk[i] === expected[i]) i += 1;
      bad(`${b.file}: differs from a fresh render (first difference at character ${i})`);
    }
    for (const w of b.widths) if (!fs.existsSync(path.join(CAPTURES, `${name}-${w}.png`))) bad(`captures/${name}-${w}.png: missing`);

    for (const el of computedElements(disk)) {
      computedCount += 1;
      if (!fresh.has(el.key)) bad(`${b.file}: data-computed="${el.key}" is not a computed key`);
      else if (el.value === null || unesc(el.value) !== fresh.get(el.key) || unesc(el.text) !== fresh.get(el.key)) {
        bad(`${b.file}: ${el.key} shows "${el.text}" (value "${el.value}"), recomputed "${fresh.get(el.key)}"`);
      }
    }

    const lower = disk.replace(/data-levels="[^"]*"/g, '').toLowerCase();
    for (const phrase of banned) if (lower.includes(phrase)) bad(`${b.file}: banned phrase "${phrase}"`);

    for (const m of disk.matchAll(/<[a-z]+[^>]*\bdata-rank\b[^>]*>([^<]*)</g)) {
      if (!/^[0-9]+$/.test(m[1])) bad(`${b.file}: data-rank text "${m[1]}" is not a bare integer`);
    }

    const left = strippedText(disk);
    if (/\d+ sites/.test(left)) bad(`${b.file}: a typed count "${/\d+ sites/.exec(left)[0]}" sits outside a computed element`);
    if (/Contract v\d/.test(left)) bad(`${b.file}: a typed contract version sits outside a computed element`);
  }
  for (const key of ['sound-space-first', 'specimen-drawer']) {
    const html = fs.existsSync(path.join(HERE, BOARDS[key].file)) ? fs.readFileSync(path.join(HERE, BOARDS[key].file), 'utf8') : '';
    if (!/\bdata-rank\b/.test(html)) bad(`${BOARDS[key].file}: no data-rank element`);
  }

  if (problems.length) {
    for (const p of problems) console.error(`FAIL: ${p}`);
    console.error(`${problems.length} problem(s)`);
    process.exit(1);
  }
  console.log(`check ok: ${Object.keys(BOARDS).length} pages byte-identical to a fresh render, ${computedCount} computed values recomputed, no banned phrase, no typed count`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.check) return runCheck();
  const data = await loadData();
  const table = buildTable(data);
  const ctx = makeCtx(data, table);
  const names = opts.only ? [opts.only] : Object.keys(BOARDS);
  for (const n of names) if (!BOARDS[n]) fail(`unknown board ${n}`);
  const jobs = [];
  for (const n of names) {
    const b = BOARDS[n];
    fs.writeFileSync(path.join(HERE, b.file), b.render(ctx));
    console.log(`wrote ${b.file}`);
    for (const width of b.widths) jobs.push({ name: n, file: b.file, width });
  }
  if (opts.capture) await capture(jobs);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
