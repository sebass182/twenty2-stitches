// Soft body: every lattice point is pulled by its springs, by gravity, by the hand that grabs it and, when he is alive, by his skeleton.
import { Matrix4, Vector3, Quaternion, Euler } from 'three';
const sst = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const PARTS = ['root', 'head', 'armL', 'armR', 'legL', 'legR', 'tail'];
const PIVOT = { root: [0, -.3, 0], head: [0, .42, -.05], armL: [-.46, .08, 0], armR: [.46, .08, 0], legL: [-.36, -1.12, 0], legR: [.36, -1.12, 0], tail: [.42, -.98, -.1] };

export class Sim {
  constructor(d) {
    const n = this.n = d.nodes; this.d = d; this.rest = d.rest; this.lift = -d.minZ; // lying on the table at z = 0
    this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.g = new Float32Array(n * 3); this.w = new Float32Array(n * 7);
    for (let i = 0; i < n; i++) {
      const x = d.rest[i * 3], y = d.rest[i * 3 + 1], ax = Math.abs(x); this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = d.rest[i * 3 + 2] + this.lift;
      const head = sst(.22, .62, y - .1 * ax), arm = sst(.42, .78, ax) * (1 - head) * sst(-1.05, -.75, y), t = sst(.6, .95, x) * sst(-.8, -1.0, y) * sst(-2.1, -1.75, y) * (x > 1.0 + (-1.12 - y) * .32 ? 1 : 0), leg = sst(-1.0, -1.42, y) * (1 - t), w = this.w, o = i * 7;
      w[o + 1] = head; w[o + (x < 0 ? 2 : 3)] = arm * (1 - t); w[o + (x < 0 ? 4 : 5)] = leg * (1 - arm); w[o + 6] = t; let s = 0; for (let k = 1; k < 7; k++) s += w[o + k]; if (s > 1) for (let k = 1; k < 7; k++) w[o + k] /= s; w[o] = Math.max(0, 1 - s);
    }
    this.q.set(this.p); const S = d.springs, m = S.length / 2; this.len = new Float32Array(m); for (let i = 0; i < m; i++) { const a = S[i * 2] * 3, b = S[i * 2 + 1] * 3; this.len[i] = Math.hypot(d.rest[a] - d.rest[b], d.rest[a + 1] - d.rest[b + 1], d.rest[a + 2] - d.rest[b + 2]); }
    this.grab = null; this.hold = .012; this.grav = 14; this.stiff = .5; this.floor = 0; this.damp = 1.6; this.follow = false;
    this.pose = {}; for (const k of PARTS) this.pose[k] = new Euler(); this.at = new Vector3(0, 0, this.lift); this.turn = new Quaternion(); this.M = PARTS.map(() => new Matrix4()); this.goals();
  }
  goals() {
    const a = new Matrix4(), b = new Matrix4(), root = new Matrix4().compose(this.at, this.turn, new Vector3(1, 1, 1));
    PARTS.forEach((k, i) => { const v = PIVOT[k]; a.makeTranslation(...v).multiply(b.makeRotationFromEuler(this.pose[k])).multiply(b.clone().makeTranslation(-v[0], -v[1], -v[2])); this.M[i].copy(i ? this.M[0] : root).multiply(a); });
    const { rest, w, g, n } = this, E = this.M.map(m => m.elements);
    for (let i = 0; i < n; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2]; let X = 0, Y = 0, Z = 0; for (let k = 0; k < 7; k++) { const c = w[i * 7 + k]; if (c < .001) continue; const e = E[k]; X += c * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += c * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += c * (e[2] * x + e[6] * y + e[10] * z + e[14]); } g[i * 3] = X; g[i * 3 + 1] = Y; g[i * 3 + 2] = Z; }
  }
  step(dt) {
    const { p, q, g, n, len } = this, S = this.d.springs, low = this.d.low, sub = 6, h = Math.max(.007, Math.min(dt, .034)) / sub; if (!this._pd) this._pd = h; const dv = Math.exp(-this.damp * h), hold = 1 - Math.pow(1 - this.hold, h * 360), kk = this.stiff, m = len.length;
    for (let s = 0; s < sub; s++) {
      const r = Math.min(1.6, h / this._pd) * dv; this._pd = h; const gz = -this.grav * h * h;
      for (let i = 0; i < n * 3; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; p[i] += (x - q[i]) * r; p[i + 1] += (y - q[i + 1]) * r; p[i + 2] += (z - q[i + 2]) * r + gz; q[i] = x; q[i + 1] = y; q[i + 2] = z; }
      if (hold > 0) for (let i = 0; i < n * 3; i++) p[i] += (g[i] - p[i]) * hold;
      if (this.grab) { const G = this.grab; for (let j = 0; j < G.ids.length; j++) { const i = G.ids[j] * 3, f = .22 * G.f[j]; p[i] += (G.x + G.o[j * 3] - p[i]) * f; p[i + 1] += (G.y + G.o[j * 3 + 1] - p[i + 1]) * f; p[i + 2] += (G.z + G.o[j * 3 + 2] - p[i + 2]) * f; } }
      for (let i = 0; i < m; i++) { const a = S[i * 2] * 3, b = S[i * 2 + 1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (l - len[i]) / l * .5 * kk; p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f; }
      if (this.floor != null) for (let i = 0; i < n; i++) { const o = i * 3, z = this.floor - low[i]; if (p[o + 2] < z) { p[o + 2] = z; q[o] += (p[o] - q[o]) * .35; q[o + 1] += (p[o + 1] - q[o + 1]) * .35; q[o + 2] = z + (q[o + 2] - z) * .2; } }
    }
  }
  safe() { const { p, g, n } = this; let bad = 0; for (let i = 0; i < n * 3; i += 24) if (!(Math.abs(p[i] - g[i]) < 14)) bad++; if (bad) { p.set(g); this.q.set(g); this.bad = (this.bad || 0) + 1; } }
  // velocity kick around a point
  kick(x, y, z, r, vx, vy, vz) { const { p, q, n } = this, h = this._pd || .002; for (let i = 0; i < n; i++) { const o = i * 3, d = ((p[o] - x) ** 2 + (p[o + 1] - y) ** 2 + (p[o + 2] - z) ** 2) / (r * r); if (d < 6) { const f = Math.exp(-d) * h; q[o] -= vx * f; q[o + 1] -= vy * f; q[o + 2] -= vz * f; } } }
  kickPart(k, vx, vy, vz) { const { q, n, w } = this, h = this._pd || .002; for (let i = 0; i < n; i++) { const f = (k < 0 ? 1 : w[i * 7 + k]) * h; if (f) { q[i * 3] -= vx * f; q[i * 3 + 1] -= vy * f; q[i * 3 + 2] -= vz * f; } } }
  // where a bound point is right now
  where(B, i, out) { const { n0, n1, uvw } = B, p = this.p, u = uvw[i * 3], v = uvw[i * 3 + 1], w = uvw[i * 3 + 2]; let x = 0, y = 0, z = 0; for (let c = 0; c < 8; c++) { const o = (c < 4 ? n0[i * 4 + c] : n1[i * 4 + c - 4]) * 3, f = (c & 1 ? u : 1 - u) * (c & 2 ? v : 1 - v) * (c & 4 ? w : 1 - w); x += p[o] * f; y += p[o + 1] * f; z += p[o + 2] * f; } return out.set(x, y, z); }
  pick(ray, R = .3) { // closest surface point to a ray, front-most wins
    const { p, n } = this, low = this.d.low, o = ray.origin, d = ray.direction; let best = -1, bs = 1e9; for (let i = 0; i < n; i++) { if (low[i] > .1) continue; const x = p[i * 3] - o.x, y = p[i * 3 + 1] - o.y, z = p[i * 3 + 2] - o.z, t = x * d.x + y * d.y + z * d.z, e = Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t); if (e < .24 && t + e * 2 < bs) { bs = t + e * 2; best = i; } }
    if (best < 0) return null; const X = p[best * 3], Y = p[best * 3 + 1], Z = p[best * 3 + 2], ids = [], f = [], off = []; for (let i = 0; i < n; i++) { const x = p[i * 3] - X, y = p[i * 3 + 1] - Y, z = p[i * 3 + 2] - Z, e = Math.hypot(x, y, z); if (e < R) { ids.push(i); f.push(1 - e / R * .7); off.push(x, y, z); } } return { x: X, y: Y, z: Z, ids, f, o: off, dist: (X - o.x) * d.x + (Y - o.y) * d.y + (Z - o.z) * d.z };
  }
}
