// Vsetok zvuk vznika v kode (WebAudio).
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
    const e = (this.eng = {
      g: c.createGain(),
      f: c.createBiquadFilter(),
      o: [],
    });
    e.g.gain.value = 0;
    e.f.type = "lowpass";
    e.f.frequency.value = 600;
    for (const [t, r, v] of [
      ["sawtooth", 1, 0.34],
      ["square", 0.5, 0.22],
      ["sawtooth", 2.01, 0.12],
      ["triangle", 0.25, 0.3],
    ]) {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = t;
      o.frequency.value = 40;
      g.gain.value = v;
      o.connect(g).connect(e.f);
      o.start();
      e.o.push([o, r]);
    }
    e.f.connect(e.g).connect(m);
    this.mus = c.createGain();
    this.mus.gain.value = 0;
    this.mus.connect(m);
    this.next = 0;
    this.bar = 0;
  }
  set(p, v, t = 0.06) {
    p.setTargetAtTime(v, this.c.currentTime, t);
  }
  engine(rpm, thr, on, k = 1) {
    if (!this.on) return;
    const e = this.eng,
      f = (rpm / 60) * 2 * k;
    for (const [o, r] of e.o) this.set(o.frequency, f * r, 0.03);
    this.set(e.f.frequency, 260 + rpm * 0.22 + thr * 1500);
    this.set(e.g.gain, on ? 0.09 + thr * 0.11 : 0, 0.08);
  }
  amb(speed, slip, rain, car) {
    if (!this.on) return;
    this.set(
      this.skid.g.gain,
      car ? Math.min(0.3, Math.max(0, slip - 0.12) * 0.42) : 0,
    );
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
