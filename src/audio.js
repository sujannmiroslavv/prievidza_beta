// Vsetok zvuk vznika v kode (WebAudio). Motory pocita engine.js.
import { ENG } from "./engine.js";
export class Sound {
  constructor() {
    this.vol = 0.7;
    this.on = false;
  }
  start() {
    if (this.on) return this.c.resume();
    this.on = true;
    const c = (this.c = new AudioContext()),
      m = (this.m = c.createGain());
    m.gain.value = this.vol;
    const cp = c.createDynamicsCompressor();
    m.connect(cp).connect(c.destination);
    const nb = (this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)),
      d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = (type, f, q) => {
      const s = c.createBufferSource();
      s.buffer = nb;
      s.loop = true;
      const b = c.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      const g = c.createGain();
      g.gain.value = 0;
      s.connect(b).connect(g).connect(m);
      s.start();
      return { b, g };
    };
    this.skid = noise("bandpass", 1150, 2.2);
    this.wind = noise("lowpass", 420, 0.4);
    this.road = noise("lowpass", 190, 0.6);
    this.rain = noise("highpass", 2600, 0.2);
    // motor: slucky pre rozne otacky, medzi susednymi sa prelina podla otacok a plynu
    const e = (this.eng = { g: c.createGain(), f: c.createBiquadFilter(), k: "", b: {}, l: [], thr: 0, was: 0 });
    e.g.gain.value = 0;
    e.f.type = "highshelf";
    e.f.frequency.value = 1400;
    e.f.connect(e.g).connect(m);
    // pneumatiky: dva uzke rezonancne tony v sume zneju ako piskanie gumy, nie ako sum
    this.skid2 = noise("bandpass", 1480, 14);
    this.skid3 = noise("bandpass", 905, 16);
    this.mus = c.createGain();
    this.mus.gain.value = 0;
    this.mus.connect(m);
    this.next = 0;
    this.bar = 0;
  }
  set(p, v, t = 0.06) {
    p.setTargetAtTime(v, this.c.currentTime, t);
  }
  // slucky pocita sworker.js, kazdy motor raz
  bank(kind) {
    const e = this.eng,
      c = this.c;
    if (e.b[kind]) return;
    e.b[kind] = [];
    this.wk ||= new Worker(new URL("./sworker.js", import.meta.url), { type: "module" });
    this.wk.onmessage = ({ data }) => {
      const L = data.L.map((p) =>
        p.map((x) => {
          const b = c.createBuffer(1, x.length, 32000);
          b.copyToChannel(x, 0);
          return b;
        }),
      );
      L.ready = 1;
      e.b[data.kind] = L;
    };
    this.wk.postMessage({ kind, sr: 32000, sec: 0.9 });
  }
  engine(rpm, thr, on, kind = "handlovka") {
    if (!this.on) return;
    const e = this.eng,
      c = this.c,
      t = c.currentTime;
    if (!ENG[kind]) kind = "handlovka";
    if (on) this.bank(kind);
    const L = e.b[kind];
    if (on && L?.ready && e.k !== kind) {
      for (const [s] of e.l) s.stop(t + 0.05);
      e.l = [];
      e.k = kind;
      ENG[kind].rpm.forEach((r, i) => {
        for (const q of [0, 1]) {
          const s = c.createBufferSource(),
            g = c.createGain();
          s.buffer = L[i][q];
          s.loop = true;
          g.gain.value = 0;
          s.connect(g).connect(e.f);
          s.start(t, (i * 0.37 + q * 0.21) % s.buffer.duration);
          e.l.push([s, g, r, q, i]);
        }
      });
    }
    if (!e.l.length) return;
    const S = ENG[e.k],
      R = S.rpm;
    e.thr += (Math.min(1, Math.max(0, thr)) - e.thr) * 0.25;
    // motor na mieste jemne kolise
    const w = 1 + 0.012 * Math.sin(t * 7.3) + 0.008 * Math.sin(t * 17.1),
      n = Math.max(R[0] * 0.75, rpm * (rpm < R[0] * 1.3 ? w : 1)),
      a = Math.max(0, R.findLastIndex((r) => r <= n)),
      b = Math.min(R.length - 1, a + 1),
      k = a === b ? 0 : Math.min(1, Math.max(0, Math.log(n / R[a]) / Math.log(R[b] / R[a])));
    for (const [s, g, r, q, i] of e.l) {
      const m = i === a ? Math.cos((k * Math.PI) / 2) : i === b ? Math.sin((k * Math.PI) / 2) : 0;
      this.set(g.gain, m * Math.sqrt(q ? e.thr : 1 - e.thr), 0.035);
      if (m) this.set(s.playbackRate, n / r, 0.025);
    }
    const x = Math.min(1, n / R[R.length - 1]);
    this.set(e.f.gain, -7 + 7 * e.thr + 4 * x, 0.05);
    this.set(e.g.gain, on ? S.vol * (0.34 + 0.34 * x + (0.3 + 0.14 * x) * e.thr) : 0, on ? 0.05 : 0.12);
    // po pusteni plynu vo vysokych otackach vyfuk praska
    if (on && S.crackle && e.was > 0.6 && thr < 0.2 && x > 0.45)
      for (let i = 0; i < 5; i++) if (Math.random() < 0.75) this.pop(t + 0.06 + i * 0.07 + Math.random() * 0.05);
    e.was = thr;
  }
  pop(t) {
    const c = this.c,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.nb;
    f.type = "bandpass";
    f.frequency.value = 260 + Math.random() * 420;
    f.Q.value = 1.1;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.35 + Math.random() * 0.3, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05 + Math.random() * 0.04);
    s.connect(f).connect(g).connect(this.m);
    s.start(t, Math.random());
    s.stop(t + 0.12);
  }
  amb(speed, slip, rain, car) {
    if (!this.on) return;
    this.set(
      this.skid.g.gain,
      car ? Math.min(0.12, Math.max(0, slip - 0.12) * 0.18) : 0,
    );
    const sq = car ? Math.min(0.85, Math.max(0, slip - 0.18) * 1.5) : 0,
      wb = 1 + 0.03 * Math.sin(this.c.currentTime * 23);
    this.set(this.skid2.g.gain, sq);
    this.set(this.skid3.g.gain, sq * 0.8);
    this.set(this.skid2.b.frequency, (1390 + speed * 4) * wb);
    this.set(this.skid3.b.frequency, (860 + speed * 3) * wb);
    this.set(this.skid.b.frequency, 950 + slip * 500);
    this.set(this.wind.g.gain, 0.012 + Math.min(0.2, (speed * speed) / 9000));
    this.set(this.road.g.gain, car ? Math.min(0.28, speed / 110) : 0);
    this.set(this.rain.g.gain, rain * 0.055);
  }
  hit(v) {
    if (!this.on || v < 0.6) return;
    const c = this.c,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      t = c.currentTime;
    s.buffer = this.nb;
    f.type = "lowpass";
    f.frequency.value = 500 + v * 90;
    g.gain.setValueAtTime(Math.min(0.8, v * 0.07), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    s.connect(f).connect(g).connect(this.m);
    s.start(t, Math.random());
    s.stop(t + 0.4);
  }
  step(sf) {
    if (!this.on) return;
    const c = this.c,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      t = c.currentTime;
    s.buffer = this.nb;
    f.type = "bandpass";
    f.frequency.value = sf > 1 ? 700 : 1700;
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    s.connect(f).connect(g).connect(this.m);
    s.start(t, Math.random());
    s.stop(t + 0.1);
  }
  beep(f, d = 0.15, v = 0.16, type = "triangle") {
    if (!this.on) return;
    const c = this.c,
      o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime;
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(this.m);
    o.start();
    o.stop(t + d);
  }
  horn() {
    this.beep(415, 0.5, 0.14, "sawtooth");
    this.beep(523, 0.5, 0.12, "sawtooth");
  }
  music(on) {
    if (!this.on) return;
    this.set(this.mus.gain, on ? 0.5 : 0, 1.2);
    if (!on) return;
    const c = this.c;
    if (c.currentTime < this.next) return;
    const t = c.currentTime + 0.05,
      ch = [
        [146.8, 220, 277.2, 329.6],
        [123.5, 185, 246.9, 293.7],
        [98, 196, 246.9, 370],
        [110, 220, 246.9, 329.6],
      ][this.bar++ % 4];
    for (const f of ch) {
      const o = c.createOscillator(),
        g = c.createGain(),
        l = c.createBiquadFilter();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = Math.random() * 12 - 6;
      l.type = "lowpass";
      l.frequency.value = 520;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.035, t + 2.2);
      g.gain.linearRampToValueAtTime(0, t + 6.6);
      o.connect(l).connect(g).connect(this.mus);
      o.start(t);
      o.stop(t + 6.8);
    }
    for (let i = 0; i < 6; i++)
      if (Math.random() < 0.6) {
        const o = c.createOscillator(),
          g = c.createGain(),
          q = t + i * 0.8 + 0.4;
        o.type = "sine";
        o.frequency.value = ch[1 + Math.floor(Math.random() * 3)] * 2;
        g.gain.setValueAtTime(0, q);
        g.gain.linearRampToValueAtTime(0.05, q + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, q + 1.7);
        o.connect(g).connect(this.mus);
        o.start(q);
        o.stop(q + 1.8);
      }
    this.next = t + 5;
  }
}
