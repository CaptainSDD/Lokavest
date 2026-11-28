#!/usr/bin/env node
/**
 * Builds the landing hero's map of Simpang Lima from the committed OSM snapshot.
 *
 *   node apps/web/scripts/build-hero-map.mjs
 *
 * Output: apps/web/src/features/site/hero-map.json
 *   seg   flat ints, 7 per road segment: x0, y0, x1, y1, d0, d1, cls
 *         x/y in metres from Simpang Lima (x east, y south), d = road distance in metres
 *         from the Simpang Lima ring (-1 = not reachable), cls 0 major, 1 medium, 2 minor.
 *         Sorted by the nearer end's distance, so the search can be drawn as a prefix.
 *   pins  one place per business category, reached by the search.
 *
 * Data © OpenStreetMap contributors, ODbL 1.0.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const SNAPSHOT = resolve(root, 'apps/api/data/osm-snapshots/semarang-central.json.gz');
const OUT = resolve(root, 'apps/web/src/features/site/hero-map.json');

const CENTER = { lat: -6.99045, lon: 110.42295 };
const RADIUS = 3400; // drawn area: wide enough that no screen shows an empty edge
const GRAPH_RADIUS = 3700; // routes may leave the drawn area and come back
const PIN_RING = [350, 1150]; // metres from the centre
const PIN_IDEAL = 750;
// A label is about 240 × 90 px; at the hero's final zoom (~0.3 px/m) that is this many metres.
const LABEL_W = 820, LABEL_H = 300;
const RING = 160; // nodes this close to the centre start the search
const TOLERANCE = 2.5; // metres, line simplification
const FAR_TOLERANCE = 6; // metres, roads the search never reaches

const CLASS = {
  trunk: 0, primary: 0, secondary: 0, trunk_link: 0, primary_link: 0, secondary_link: 0,
  tertiary: 1, tertiary_link: 1, unclassified: 1,
  residential: 2, living_street: 2, pedestrian: 2,
};

const CATEGORIES = [
  // OSM maps only two pharmacies near Simpang Lima, both ~1.4 km out.
  { id: 'pharmacy', label: 'APOTEK', maxR: 1450, tags: [['amenity', 'pharmacy'], ['shop', 'chemist']] },
  { id: 'stationery', label: 'FOTOKOPI', tags: [['shop', 'copyshop'], ['shop', 'stationery']] },
  { id: 'laundry', label: 'LAUNDRY', maxR: 1400, tags: [['shop', 'laundry'], ['shop', 'dry_cleaning']] },
  { id: 'beverages', label: 'KEDAI KOPI', tags: [['amenity', 'cafe'], ['shop', 'coffee'], ['shop', 'beverages']] },
  { id: 'salon', label: 'SALON', tags: [['shop', 'hairdresser'], ['shop', 'beauty']] },
  { id: 'minimarket', label: 'MINIMARKET', tags: [['shop', 'convenience'], ['shop', 'supermarket']] },
  { id: 'food', label: 'WARUNG MAKAN', tags: [['amenity', 'restaurant'], ['amenity', 'fast_food']] },
];

const KX = Math.cos((CENTER.lat * Math.PI) / 180) * 111320;
const KY = 110574;
const project = (lat, lon) => [Math.round((lon - CENTER.lon) * KX), Math.round(-(lat - CENTER.lat) * KY)];
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const key = (p) => `${p[0]},${p[1]}`;

const snapshot = JSON.parse(gunzipSync(readFileSync(SNAPSHOT)).toString('utf8'));

// 1. Roads near the centre, projected.
const ways = [];
for (const el of snapshot.site) {
  const cls = CLASS[el.tags?.highway];
  if (el.type !== 'way' || cls === undefined || !Array.isArray(el.geometry)) continue;
  const pts = el.geometry.map((g) => project(g.lat, g.lon));
  if (!pts.some((p) => Math.hypot(p[0], p[1]) < GRAPH_RADIUS)) continue;
  ways.push({ cls, pts });
}

// 2. Simplify each way but keep every point shared with another way, so junctions survive.
const uses = new Map();
for (const w of ways) for (const p of new Set(w.pts.map(key))) uses.set(p, (uses.get(p) ?? 0) + 1);

function simplify(pts) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const fixed = pts.map((p, i) => i === 0 || i === pts.length - 1 || (uses.get(key(p)) ?? 0) > 1);
  const stack = [];
  let start = 0;
  for (let i = 1; i < pts.length; i++) if (fixed[i]) { keep[i] = 1; stack.push([start, i]); start = i; }
  while (stack.length) {
    const [a, b] = stack.pop();
    let worst = -1, at = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const L = Math.hypot(bx - ax, by - ay) || 1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L;
      if (d > worst) { worst = d; at = i; }
    }
    if (worst > TOLERANCE) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Plain Douglas–Peucker, for roads that only need to look right. */
function simplifyFree(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let worst = -1, at = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const L = Math.hypot(bx - ax, by - ay) || 1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L;
      if (d > worst) { worst = d; at = i; }
    }
    if (worst > tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

// 3. Graph.
const ids = new Map();
const xy = [];
const adj = [];
const node = (p) => {
  const k = key(p);
  let id = ids.get(k);
  if (id === undefined) { id = xy.length; ids.set(k, id); xy.push(p); adj.push([]); }
  return id;
};
for (const w of ways) {
  w.ids = simplify(w.pts).map(node);
  for (let i = 1; i < w.ids.length; i++) {
    const a = w.ids[i - 1], b = w.ids[i];
    if (a === b) continue;
    const l = len(xy[a], xy[b]);
    adj[a].push([b, l]); adj[b].push([a, l]);
  }
}

// 4. Multi-source Dijkstra from the Simpang Lima ring.
const dist = new Float64Array(xy.length).fill(Infinity);
const heap = [];
const push = (d, n) => {
  heap.push([d, n]);
  let i = heap.length - 1;
  while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
};
const pop = () => {
  const top = heap[0], last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    let i = 0;
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      let m = i;
      if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
      if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
      if (m === i) break;
      [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
    }
  }
  return top;
};
xy.forEach((p, n) => { const d = Math.hypot(p[0], p[1]); if (d <= RING) { dist[n] = d; push(d, n); } });
while (heap.length) {
  const [d, n] = pop();
  if (d > dist[n]) continue;
  for (const [m, l] of adj[n]) if (d + l < dist[m]) { dist[m] = d + l; push(d + l, m); }
}

// 5. Pins: nearest named place per category, spread out, reachable by road.
const placed = [];
const nearestNode = (p) => {
  let best = -1, bd = Infinity;
  xy.forEach((q, n) => { if (Number.isFinite(dist[n])) { const d = len(p, q); if (d < bd) { bd = d; best = n; } } });
  return dist[best] + bd;
};
const lists = CATEGORIES.map((cat) => {
  const candidates = [];
  for (const poi of snapshot.pois) {
    const t = poi.tags ?? {};
    const lat = poi.lat ?? poi.center?.lat, lon = poi.lon ?? poi.center?.lon;
    if (lat === undefined || !t.name || !cat.tags.some(([k, v]) => t[k] === v)) continue;
    const p = project(lat, lon);
    const r = Math.hypot(p[0], p[1]);
    if (r < PIN_RING[0] || r > (cat.maxR ?? PIN_RING[1])) continue;
    // Local shops read better than chains (except minimarkets, which are chains by nature),
    // and a "warung makan" should serve local food. Otherwise prefer the middle of the ring.
    const chain = Boolean(t.brand) && cat.id !== 'minimarket';
    const foreignFood = cat.id === 'food' && !/indonesian|regional|local/.test(t.cuisine ?? '');
    const rank = Math.abs(r - PIN_IDEAL) + (chain || foreignFood ? 600 : 0);
    candidates.push({ cat, p, rank, name: t.name });
  }
  candidates.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
  if (!candidates.length) throw new Error(`No place found for ${cat.id}`);
  return candidates.slice(0, 60);
}).sort((a, b) => a.length - b.length);

// Labels sit above their pins; two pins clash when their label boxes would overlap on screen.
const clash = (a, b) => Math.abs(a.p[0] - b.p[0]) < LABEL_W && Math.abs(a.p[1] - b.p[1]) < LABEL_H;
const chosen = [];
const search = (k) => {
  if (k === lists.length) return true;
  for (const c of lists[k]) {
    if (chosen.some((o) => clash(o, c))) continue;
    chosen.push(c);
    if (search(k + 1)) return true;
    chosen.pop();
  }
  return false;
};
if (!search(0)) throw new Error('Could not place every pin without overlapping labels');
for (const c of chosen) placed.push({ id: c.cat.id, label: c.cat.label, name: c.name, x: c.p[0], y: c.p[1], d: Math.round(nearestNode(c.p)) });
placed.sort((a, b) => a.d - b.d);

// 6. Roads the search reaches become single segments with distances, nearest first; every
//    other road in the drawn area is a plain polyline, simplified harder (it never animates).
const reach = Math.max(...placed.map((p) => p.d)) + 120;
const searched = (a, b) => Number.isFinite(dist[a]) && Number.isFinite(dist[b]) && Math.min(dist[a], dist[b]) < reach;
const inside = (a, b) => Math.min(Math.hypot(...xy[a]), Math.hypot(...xy[b])) < RADIUS;
const out = [];
const far = [];
for (const w of ways) {
  let run = [];
  const flush = () => {
    if (run.length > 1) {
      const pts = simplifyFree(run.map((n) => xy[n]), FAR_TOLERANCE);
      far.push(w.cls, pts.length, ...pts.flat());
    }
    run = [];
  };
  for (let i = 1; i < w.ids.length; i++) {
    const a = w.ids[i - 1], b = w.ids[i];
    if (a === b || !inside(a, b)) { flush(); continue; }
    if (searched(a, b)) {
      flush();
      const [p, q, d0, d1] = dist[a] <= dist[b] ? [xy[a], xy[b], dist[a], dist[b]] : [xy[b], xy[a], dist[b], dist[a]];
      out.push({ p, q, d0: Math.round(d0), d1: Math.round(d1), cls: w.cls });
    } else {
      if (!run.length) run.push(a);
      run.push(b);
    }
  }
  flush();
}
out.sort((s, t) => s.d0 - t.d0);

const seg = out.flatMap((s) => [s.p[0], s.p[1], s.q[0], s.q[1], s.d0, s.d1, s.cls]);
const data = {
  attribution: '© OpenStreetMap contributors (ODbL)',
  snapshot: snapshot.dataTimestamp,
  center: [CENTER.lat, CENTER.lon],
  radius: RADIUS,
  seg,
  far,
  pins: placed,
};
const json = JSON.stringify(data);
writeFileSync(OUT, json + '\n');
console.log(`searched segments ${out.length} · far numbers ${far.length} · ${(json.length / 1024).toFixed(0)} KB`);
for (const p of placed) console.log(`  ${p.label.padEnd(13)} ${String(p.d).padStart(5)} m  ${p.name}`);
