// The doll: a distance field sculpted from the band's artwork, meshed, stitched, and tied to a soft lattice.
const { hypot, max, min, abs, sin, cos, PI, sign, floor, sqrt } = Math;
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const clamp = (v, a, b) => max(a, min(b, v));

// tapered rod, flattened in z
function rod(x, y, z, a, b, ra, rb, f = 1) { z /= f; const az = a[2] || 0, bz = b[2] || 0, dx = b[0] - a[0], dy = b[1] - a[1], dz = bz - az, px = x - a[0], py = y - a[1], pz = z - az; const t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return (hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t)) * min(1, f * 1.15); }
function egg(x, y, z, rx, ry, rz) { const a = hypot(x / rx, y / ry, z / rz), b = hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return b < 1e-6 ? -min(rx, ry, rz) : a * (a - 1) / b; }
const chain = (x, y, z, P, f) => { let d = 9; for (let i = 0; i < P.length - 1; i++) d = min(d, rod(x, y, z, P[i], P[i + 1], P[i][3], P[i + 1][3], f)); return d; };

const HORN = [[.56, 1.7, 0, .27], [.72, 1.98, 0, .235], [.79, 2.22, 0, .18], [.77, 2.43, .02, .11], [.70, 2.6, .03, .035]];
const EAR = [[.86, 1.08, 0, .24], [1.12, 1.2, 0, .2], [1.34, 1.38, 0, .11], [1.47, 1.58, 0, .02]];
const TAIL = [[.4, -.95, -.1, .09], [.8, -1.32, -.16, .075], [1.25, -1.36, -.18, .065], [1.65, -1.12, -.18, .06], [1.98, -1.2, -.18, .055], [2.14, -1.5, -.18, .05]];
const TIP = [[2.14, -1.44, -.18, .19], [2.2, -1.84, -.18, .015]];

export function sdf(x, y, z) {
  const ax = abs(x), lump = sin(x * 5.1 + y * 2.3) * sin(y * 4.7 - z * 3) * .012 + sin(x * 11 + 2) * sin(y * 9.3 + x * 3) * .004;
  let d = egg(x, y - 1.15, z, 1.0, .79, .62);
  d = smin(d, chain(ax, y, z, HORN, .8), .05); d = smin(d, chain(ax, y, z, EAR, .5), .045);
  let b = rod(x, y, z, [0, .22], [0, -.72], .36, .64, .82); b = smin(b, egg(x, y + .78, z, .7, .56, .56), .12);
  b = smin(b, rod(ax, y, z, [.4, .1], [1.72, -.36], .2, .33, .86), .06);
  b = smin(b, rod(ax, y, z, [.34, -1.12], [.84, -2.66], .27, .42, .86), .07);
  b = smin(b, chain(x, y, z, TAIL, 1), .05); b = smin(b, chain(x, y, z, TIP, .42), .02);
  return smin(d, b, .05) + lump;
}
const E = .004;
export function grad(x, y, z) { const a = sdf(x + E, y, z) - sdf(x - E, y, z), b = sdf(x, y + E, z) - sdf(x, y - E, z), c = sdf(x, y, z + E) - sdf(x, y, z - E), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l]; }
export function front(x, y) { let z = 1; for (let i = 0; i < 60; i++) { const d = sdf(x, y, z); if (d < .001) return z; z -= max(d * .8, .002); if (z < -.6) break; } return null; }

// ---- the seams. n = how many songs are sewn into each
const line = (a, b, bow = 0) => t => { const dx = b[0] - a[0], dy = b[1] - a[1], k = bow * 4 * t * (1 - t); return [a[0] + dx * t - dy * k, a[1] + dy * t + dx * k]; };
export const SEAMS = [
  { k: 'busy', n: 3, f: line([-.47, -1.42], [-.85, -2.72], .02), limb: 1 },
  { k: 'dudes', n: 5, f: line([.45, -1.33], [.86, -2.86], -.02), limb: 1 },
  { k: 'unstable', n: 3, f: line([.02, 1.2], [.05, 1.79], .05) },
  { k: 'defective', n: 4, f: line([-1.86, -.4], [-.62, .03], .02), limb: 1 },
  { k: 'nice', n: 3, f: line([.62, .03], [1.86, -.4], .02), limb: 1 },
  { k: 'dismissed', n: 4, f: line([0, .16], [0, -1.08], .015) },
  { k: 'mouth', n: 11, f: t => [(t - .5) * 1.3, .585 + (t - .5) * (t - .5) * 1.25] },
];
let id = 0; for (const s of SEAMS) { s.first = id; id += s.n; s.pts = Array.from({ length: 33 }, (_, i) => s.f(i / 32)); s.len = 0; for (let i = 1; i < 33; i++) s.len += hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]); }
export const STITCHES = SEAMS.flatMap((s, si) => Array.from({ length: s.n }, (_, i) => { const t = (i + .5) / s.n, p = s.f(t), a = s.f(t - .01), b = s.f(t + .01), l = hypot(b[0] - a[0], b[1] - a[1]); return { id: s.first + i, seam: si, t, p, dir: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; }));

function nearSeam(x, y) { let best = [0, 9, 0]; for (let s = 0; s < SEAMS.length; s++) { const P = SEAMS[s].pts; for (let i = 0; i < 32; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1), ex = x - a[0] - dx * t, ey = y - a[1] - dy * t, d = hypot(ex, ey); if (d < abs(best[1])) best = [(i + t) / 32, d * (dx * ey - dy * ex < 0 ? -1 : 1), s]; } } return best; }

// ---- everything decorative that is sewn on with black thread
const DECO = []; for (const m of [-1, 1]) {
  DECO.push({ f: line([m * .27, 1.86], [m * .9, 1.55], m * -.12), n: 7 }, { f: line([m * .84, 1.36], [m * .93, .9], m * .1), n: 4 }, { f: line([m * .5, .32], [m * .47, -.12], 0), n: 4 }, { f: line([m * .13, -1.32], [m * .74, -1.02], m * .06), n: 5 });
  for (const q of [-1, 1]) DECO.push({ f: line([m * .46 - .155, 1.07 - q * .155], [m * .46 + .155, 1.07 + q * .155], 0), n: 4, eye: 1 });
}

export function build(h, cell) {
  // --- mesh by surface nets, skipping empty space
  const X0 = -2.06, Y0 = -3.22, Z0 = -.72, nx = Math.ceil(4.5 / h), ny = Math.ceil(5.95 / h), nz = Math.ceil(1.5 / h), S = 5, G = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
    const c = sdf(X0 + (i + S / 2) * h, Y0 + (j + S / 2) * h, Z0 + (k + S / 2) * h), far = abs(c) > h * S * 1.9;
    for (let c2 = k; c2 < min(nz, k + S); c2++) for (let b = j; b < min(ny, j + S); b++) for (let a = i; a < min(nx, i + S); a++) G[I(a, b, c2)] = far ? c : sdf(X0 + a * h, Y0 + b * h, Z0 + c2 * h);
  }
  const map = new Int32Array(G.length).fill(-1), P = [], idx = [];
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], Ed = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = C.map(c => G[I(i + c[0], j + c[1], k + c[2])]); let m = 0; for (const q of v) if (q < 0) m++; if (!m || m === 8) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of Ed) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += C[a][0] + (C[b][0] - C[a][0]) * t; y += C[a][1] + (C[b][1] - C[a][1]) * t; z += C[a][2] + (C[b][2] - C[a][2]) * t; n++; }
    x = X0 + (i + x / n) * h; y = Y0 + (j + y / n) * h; z = Z0 + (k + z / n) * h; map[I(i, j, k)] = P.length / 3; P.push(x, y, z);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = G[I(i, j, k)] < 0;
    if (s !== G[I(i + 1, j, k)] < 0) quad(map[I(i, j - 1, k - 1)], map[I(i, j, k - 1)], map[I(i, j, k)], map[I(i, j - 1, k)], s);
    if (s !== G[I(i, j + 1, k)] < 0) quad(map[I(i - 1, j, k - 1)], map[I(i - 1, j, k)], map[I(i, j, k)], map[I(i, j, k - 1)], s);
    if (s !== G[I(i, j, k + 1)] < 0) quad(map[I(i - 1, j - 1, k)], map[I(i, j - 1, k)], map[I(i, j, k)], map[I(i - 1, j, k)], s); }
  const nv = P.length / 3, pos = new Float32Array(P), nor = new Float32Array(nv * 3), seam = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) { let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; let g = grad(x, y, z); const d = clamp(sdf(x, y, z), -h, h); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; g = grad(x, y, z); pos.set([x, y, z], v * 3); nor.set(g, v * 3); const q = g[2] > -.1 && z > 0 ? nearSeam(x, y) : [0, 9, 0]; seam.set(q, v * 3); }

  // --- lattice
  const lx = Math.ceil(4.6 / cell) + 1, ly = Math.ceil(6.1 / cell) + 1, lz = Math.ceil(1.6 / cell) + 1, LX = X0 - .04, LY = Y0 - .04, LZ = Z0 - .04, node = new Int32Array(lx * ly * lz).fill(-1), cells = new Map(), rest = [], N = (i, j, k) => i + lx * (j + ly * k);
  const nid = (i, j, k) => { const q = N(i, j, k); if (node[q] < 0) { node[q] = rest.length / 3; rest.push(LX + i * cell, LY + j * cell, LZ + k * cell); } return node[q]; };
  const addCell = (i, j, k) => { const q = N(i, j, k); if (!cells.has(q)) cells.set(q, C.map(c => nid(i + c[0], j + c[1], k + c[2]))); return cells.get(q); };
  const embed = (p, n0, n1, uvw) => { const n = p.length / 3; for (let v = 0; v < n; v++) { const a = (p[v * 3] - LX) / cell, b = (p[v * 3 + 1] - LY) / cell, c = (p[v * 3 + 2] - LZ) / cell; let i = floor(a), j = floor(b), k = floor(c), w = cells.get(N(i, j, k)); if (!w && !embed.free) w = addCell(i, j, k); if (!w) { let bd = 1e9, bq = 0; for (let e = -1; e < 2; e++) for (let f = -1; f < 2; f++) for (let g = -1; g < 2; g++) { const q = cells.get(N(i + e, j + f, k + g)); if (!q) continue; const d = (a - i - e - .5) ** 2 + (b - j - f - .5) ** 2 + (c - k - g - .5) ** 2; if (d < bd) { bd = d; bq = [i + e, j + f, k + g]; } } if (!bq) continue; [i, j, k] = bq; w = cells.get(N(i, j, k)); } n0.set(w.slice(0, 4), v * 4); n1.set(w.slice(4), v * 4); uvw.set([a - i, b - j, c - k], v * 3); } };
  const bind = p => { const n = p.length / 3, r = { n0: new Float32Array(n * 4), n1: new Float32Array(n * 4), uvw: new Float32Array(n * 3) }; embed(p, r.n0, r.n1, r.uvw); return r; };
  const skin = { pos, nor, seam, index: new Uint32Array(idx), ...bind(pos) };
  for (let k = 0; k < lz - 1; k++) for (let j = 0; j < ly - 1; j++) for (let i = 0; i < lx - 1; i++) if (sdf(LX + (i + .5) * cell, LY + (j + .5) * cell, LZ + (k + .5) * cell) < 0) addCell(i, j, k);
  embed.free = true;

  // --- thread, as little tubes lying on the skin
  const T = { pos: [], nor: [], st: [], dir: [], uv: [], idx: [] };
  function tube(pts, r, sid, dir) { // pts: [x,y,z,s]
    const m = pts.length, R = 7, base = T.pos.length / 3;
    for (let i = 0; i < m; i++) { const a = pts[max(0, i - 1)], b = pts[min(m - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; let ux = ty, uy = -tx, uz = 0; const ul = hypot(ux, uy) || 1; ux /= ul; uy /= ul; const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
      for (let q = 0; q < R; q++) { const c = cos(q / R * 2 * PI), s = sin(q / R * 2 * PI), nxx = ux * c + vx * s, nyy = uy * c + vy * s, nzz = uz * c + vz * s; T.pos.push(pts[i][0] + nxx * r, pts[i][1] + nyy * r, pts[i][2] + nzz * r); T.nor.push(nxx, nyy, nzz); T.st.push(sid, pts[i][3]); T.dir.push(dir[0], dir[1]); T.uv.push(i / (m - 1) * hypot(pts[m - 1][0] - pts[0][0], pts[m - 1][1] - pts[0][1]) / r, q / R); }
      if (i) for (let q = 0; q < R; q++) { const a0 = base + (i - 1) * R + q, a1 = base + (i - 1) * R + (q + 1) % R, b0 = a0 + R, b1 = a1 + R; T.idx.push(a0, a1, b0, a1, b1, b0); } }
  }
  const across = (p, d, half, slant, r, sid, lift, off = 0) => { const px = -d[1], py = d[0], K = 9; for (const h of sid < 0 ? [0] : [-1, 1]) { const o = []; for (let i = 0; i < K; i++) { const s = h ? h * (i / (K - 1) * .999 + .001) : i / (K - 1) * 2 - 1, x = p[0] + px * s * half + d[0] * (s * slant + off), y = p[1] + py * s * half + d[1] * (s * slant + off), z = front(x, y); if (z == null) return; o.push([x, y, z + lift * (1 - s ** 6) * 1.1 - .03 * s ** 8, s]); } tube(o, r, sid, [px, py]); } };
  for (const s of STITCHES) { if (s.seam === 6) { across(s.p, s.dir, .085, .014, .0145, s.id, .036); continue; } across(s.p, s.dir, .15, .022, .0235, s.id, .03, -.026); across(s.p, s.dir, .145, .03, .0235, s.id, .034, .03); }
  for (const s of DECO) { const run = []; for (let i = 0; i <= 20; i++) { const p = s.f(i / 20), z = front(p[0], p[1]); if (z != null) run.push([p[0], p[1], z + (s.eye ? .022 : .006), 0]); } if (run.length > 3) tube(run, s.eye ? .021 : .011, -1, [0, 0]); for (let i = 0; i < s.n; i++) { const t = (i + .5) / s.n, p = s.f(t), a = s.f(t - .02), b = s.f(t + .02), l = hypot(b[0] - a[0], b[1] - a[1]); across(p, [(b[0] - a[0]) / l, (b[1] - a[1]) / l], s.eye ? .058 : .07, .014, .0135, -1, .036); } }
  for (const s of SEAMS) for (const seg of [0]) { const run = []; for (let i = 0; i <= 32; i++) { const p = s.pts[i], z = front(...p); if (z != null) run.push([p[0], p[1], z + .012, 0]); } if (s.k === 'mouth') tube(run, .012, -2, [0, 0]); }
  const tp = new Float32Array(T.pos), thread = { pos: tp, nor: new Float32Array(T.nor), st: new Float32Array(T.st), dir: new Float32Array(T.dir), uv: new Float32Array(T.uv), index: new Uint32Array(T.idx), ...bind(tp) };

  // --- anchors the page needs to follow: a point on the skin per stitch, plus tufts of stuffing along every seam
  const spot = xy => [xy[0], xy[1], front(...xy) ?? 0], stitchP = new Float32Array(STITCHES.flatMap(s => spot(s.p))), tufts = [];
  SEAMS.forEach((s, si) => { if (si === 6) return; const n = Math.round(s.len / .075); for (let i = 0; i < n; i++) { const t = (i + .5) / n, p = s.f(t); tufts.push({ seam: si, t, p: spot([p[0] + (Math.random() - .5) * .05, p[1] + (Math.random() - .5) * .05]) }); } });
  const tp2 = new Float32Array(tufts.flatMap(t => t.p));
  const R = new Float32Array(rest), nn = R.length / 3, low = new Float32Array(nn); let minZ = 9; for (let v = 0; v < nv; v++) minZ = min(minZ, pos[v * 3 + 2]); for (let i = 0; i < nn; i++) low[i] = max(0, sdf(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]));

  // --- springs: edges and every diagonal of every cell
  const seen = new Set(), sp = []; for (const c of cells.values()) for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) { const p = min(c[a], c[b]), q = max(c[a], c[b]), key = p * 65536 + q; if (!seen.has(key)) { seen.add(key); sp.push(p, q); } }
  return { skin, thread, stitchP, stitchB: bind(stitchP), tufts, tuftP: tp2, tuftB: bind(tp2), rest: R, nodes: nn, low, minZ, springs: new Uint16Array(sp), cell };
}
