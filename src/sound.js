// Songs live inside the doll: a closed stitch lets only the low end through, a cut one lets everything out.
const L = 22; /* BEATS comes from beats.js */
export const Sig = { lo: 0, mi: 0, hi: 0, kick: 0, t: 0, b: -1, f: -1, hit: [],
  read(b, t, dt) { const B = BEATS[b], f = Math.max(0, Math.min(1099, t * 50 | 0)), v = s => parseInt(s[f], 36) / 35, e = 1 - Math.exp(-dt * 24); B.set ||= new Set(B.hits); if (b !== this.b || f < this.f) { this.b = b; this.f = f - 1; } let h = false; for (let k = Math.max(this.f + 1, f - 8); k <= f; k++) h ||= B.set.has(k); this.f = f; this.t = t; this.lo += (v(B.lo) - this.lo) * e; this.mi += (v(B.mi) - this.mi) * e; this.hi += (v(B.hi) - this.hi) * e; this.kick *= Math.exp(-dt * 8); if (h) { this.kick = 1; this.hit.forEach(q => q()); } },
  rest(dt) { const e = Math.exp(-dt * 5); this.lo *= e; this.mi *= e; this.hi *= e; this.kick *= e; } };
export const Snd = {
  ctx: null, bufs: new Map(), v: null, muted: false, want: null,
  boot(m) { if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C(); this.out = this.ctx.createGain(); this.out.connect(this.ctx.destination); } if (navigator.audioSession) navigator.audioSession.type = 'playback'; this.ctx.resume(); this.mute(m); },
  mute(m) { this.muted = m; if (this.out) this.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, .02); },
  src: i => i === 23 ? 'audio/encore.mp3' : `audio/${String(i + 1).padStart(2, '0')}.mp3`,
  load(i) { if (!this.bufs.has(i)) { const p = fetch(this.src(i)).then(r => r.arrayBuffer()).then(b => new Promise((y, n) => this.ctx.decodeAudioData(b, y, n))); p.catch(() => this.bufs.delete(i)); this.bufs.set(i, p); if (this.bufs.size > 8) this.bufs.delete(this.bufs.keys().next().value); } return this.bufs.get(i); },
  async go(i, open) { // open: out in the air, once. closed: heard through the skin, looping
    const key = i + (open ? 'o' : 'c'); if (this.want === key) return; this.want = key; let b; try { b = await this.load(i); } catch (e) { return; } if (this.want !== key) return; const c = this.ctx, t = c.currentTime + .01; this.drop(open ? .02 : .25);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'lowpass'; f.Q.value = open ? .3 : 1.1; f.frequency.value = open ? 20000 : 230; g.gain.setValueAtTime(open ? 1 : .0001, t); if (!open) g.gain.linearRampToValueAtTime(1.15, t + .3); else { g.gain.setValueAtTime(1, t + L - .5); g.gain.linearRampToValueAtTime(0, t + L); } s.connect(f).connect(g).connect(this.out); s.loop = !open; s.loopEnd = L; s.start(t); this.v = { s, f, g, i, open, t };
  },
  drop(fade = .15) { const v = this.v; this.v = null; if (v) { const t = this.ctx.currentTime; v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, fade / 3); try { v.s.stop(t + fade + .1); } catch (e) { } } },
  stop(f) { this.want = null; if (this.ctx) this.drop(f); },
  muffle(sec) { const v = this.v; if (v) v.f.frequency.exponentialRampToValueAtTime(190, this.ctx.currentTime + sec); },
  tick(dt) { const v = this.v; if (!v) { Sig.rest(dt); return false; } const t = this.ctx.currentTime - v.t; if (v.open && t >= L) { this.v = null; this.want = null; Sig.rest(dt); return false; } Sig.read(v.i, Math.max(0, t % L), dt); return true; },
  noise(sec, fn) { const c = this.ctx, b = c.createBuffer(1, sec * c.sampleRate | 0, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * fn(i / c.sampleRate); return b; },
  hit(buf, type, hz, vol, q = .8) { const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = vol; s.connect(f).connect(g).connect(this.out); s.start(); },
  snip() { if (!this.ctx) return; this.hit(this.noise(.16, t => Math.exp(-t * 190) + .8 * (t > .055) * Math.exp(-(t - .055) * 120)), 'bandpass', 5200, .75, 1.4); this.hit(this.noise(.22, t => Math.exp(-t * 22) * .5), 'lowpass', 900, .5); },
  tone(type, f0, f1, sec, vol) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + sec); g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, t + sec * .8, sec * .08); o.connect(g).connect(this.out); o.start(); o.stop(t + sec * 1.4); return { stop: () => { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, .03); } }; },
  flat() { this.ctx && this.tone('sine', 660, 659, 3.2, .09); },
  zap() { if (!this.ctx) return; this.tone('sine', 150, 28, .7, 1); this.hit(this.noise(.5, t => Math.exp(-t * 9) * (Math.random() < .35 ? 1 : .15)), 'highpass', 1800, .8); },
};
