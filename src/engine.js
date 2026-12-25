// Zvuk motora z fyziky: vyfukove pulzy valcov, potrubie s odrazom, tlmic, nasavanie, ventily. Predpocita slucky pre viac otacok.
export const ENG = {
  // jednovalec 450: kratky vyfuk, tvrde pulzy, vela vyssich tonov
  moto: {
    fire: [0], len: 1.15, refl: 0.62, cut: 2600, open: 3400, hp: 95, body: [[190, 2.2, 1.1], [430, 1.6, 1.2], [980, 1.3, 1.6], [2100, 1.1, 1.3]],
    noise: 0.5, intake: [260, 0.55], tick: 0.16, width: 9, drive: 2.1, jit: 0.07, crackle: 1, vol: 1,
    rpm: [1500, 2100, 3000, 4200, 5700, 7400, 9200],
  },
  // maly styrvalec
  handlovka: {
    fire: [0, 180, 360, 540], run: [0.9, 1.25, 1.1, 1.45], bal: [1, 0.9, 1.07, 0.94], len: 3.1, refl: 0.5, cut: 1500, open: 2600, hp: 62,
    body: [[118, 2, 1], [240, 2.2, 1], [560, 1.4, 1.5], [1250, 1.2, 1.5]],
    noise: 0.3, intake: [205, 0.75], tick: 0.2, width: 13, drive: 1.5, jit: 0.05, crackle: 0, vol: 0.92,
    rpm: [850, 1250, 1850, 2700, 3800, 5000, 6400],
  },
  // vacsi styrvalec s hlbsim vyfukom a tichym turbom
  vtacnik: {
    fire: [0, 180, 360, 540], run: [1.1, 1.6, 1.3, 1.9], bal: [1, 0.93, 1.05, 0.9], len: 3.7, refl: 0.56, cut: 1250, open: 2300, hp: 52,
    body: [[92, 2, 1.1], [175, 2.4, 1.1], [430, 1.4, 1.5], [980, 1.2, 1.6]],
    noise: 0.28, intake: [150, 0.6], tick: 0.13, width: 14, drive: 1.6, jit: 0.045, crackle: 0, vol: 0.95, turbo: 0.035,
    rpm: [820, 1200, 1800, 2600, 3600, 4800, 6200],
  },
  // sportovy osemvalec s nerovnomernym zazihom do dvoch vyfukov
  koncept: {
    fire: [0, 90, 180, 270, 360, 450, 540, 630], run: [0.8, 1.5, 1.0, 1.9, 1.2, 0.9, 1.7, 1.1], bal: [1, 0.72, 0.95, 1.1, 0.78, 1.05, 0.9, 0.7], len: 2.5, refl: 0.6, cut: 2000, open: 3400, hp: 58,
    body: [[105, 2, 1.1], [215, 2, 1], [640, 1.4, 1.3], [1500, 1.2, 1.3]],
    noise: 0.32, intake: [230, 0.6], tick: 0.1, width: 11, drive: 2, jit: 0.05, crackle: 1, vol: 1.05,
    rpm: [900, 1350, 2000, 2900, 4100, 5500, 7200],
  },
};
const peak = (f, q, g, sr) => {
  // rezonancia (pasmova priepust) pripocitana k signalu
  const w = (2 * Math.PI * f) / sr, a = Math.sin(w) / 2 / q, b = 1 / (1 + a), c = 2 * Math.cos(w) * b, d = (1 - a) * b;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => {
    const y = a * b * (x - x2) + c * y1 - d * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y * g;
  };
};
const low = (f, sr) => {
  const k = 1 - Math.exp((-2 * Math.PI * f) / sr);
  let a = 0, b = 0;
  return (x) => ((a += (x - a) * k), (b += (a - b) * k));
};
// jedna bezsvova slucka pri stalych otackach; load 0 (plyn pusteny) az 1 (plny plyn)
export function render(S, rpm, load, sr, sec = 1.1) {
  const dA = (rpm * 6) / sr, // stupne klukoveho hriadela na vzorku
    per = 720 / dA,
    cyc = Math.max(4, Math.round((sec * sr) / per)),
    N = Math.round(cyc * per),
    fade = Math.round(sr * 0.06),
    warm = Math.round(sr * 0.25),
    T = warm + fade + N,
    out = new Float32Array(N),
    pre = new Float32Array(fade);
  let sd = 1234567 + Math.round(rpm) * 31 + Math.round(load * 9);
  const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647) * 2 - 1,
    n = S.fire.length,
    run = S.fire.map((_, i) => Math.round((((S.run || [0.9])[i % (S.run || [1]).length] * 0.45) / 520) * sr) + 1),
    amp = S.fire.map((_, i) => (S.bal ? S.bal[i] : 1)),
    cur = amp.slice(),
    last = S.fire.map(() => 1e9),
    HB = 512,
    hb = new Float32Array(HB),
    D = Math.max(8, Math.round(((2 * S.len) / 500) * sr)),
    pb = new Float32Array(D + 1),
    damp = low(1500 + load * 1200, sr),
    muf = low(S.cut + load * S.open + rpm * 0.09, sr),
    B = S.body.map(([f, q, g]) => peak(f, q, g, sr)),
    nb = peak(1150 + rpm * 0.09, 0.7, 1, sr),
    nh = peak(2400, 0.8, 0.35, sr),
    ib = peak(S.intake[0], 4, 1, sr),
    tb = peak(3300, 1.4, 1, sr),
    w = (S.width * 0.62 + rpm * 0.0014) * (1.12 - 0.3 * load);
  let ang = 0, pi = 0, h1 = 0, h0 = 0, te = 0, tp = 0, env = 0, ph = 0;
  const kh = Math.exp((-2 * Math.PI * S.hp) / sr),
    kt = Math.exp(-1 / (0.0016 * sr)),
    P = 0.2 + 0.8 * load;
  for (let i = 0; i < T; i++) {
    ang += dA;
    if (ang >= 720) ang -= 720;
    let src = 0, inn = 0;
    for (let c = 0; c < n; c++) {
      let x = ang - S.fire[c];
      if (x < 0) x += 720;
      if (x < last[c]) cur[c] = amp[c] * (1 + S.jit * rnd() * (1.6 - load)); // kazdy zazih je trochu iny
      last[c] = x;
      if (x < 230) {
        const q = x / w,
          s = cur[c] * (P * q * Math.exp(1 - q) + (0.12 - 0.04 * load) * Math.sin((Math.PI * x) / 230));
        src += s;
        hb[(i + run[c]) % HB] += s;
      }
      const y = x > 360 ? x - 360 : x + 360;
      if (y < 190) inn += Math.sin((Math.PI * y) / 190);
    }
    const c0 = hb[i % HB];
    hb[i % HB] = 0;
    env += (src - env) * 0.12;
    // potrubie: vlna sa na otvorenom konci odrazi s opacnym znamienkom
    const back = pb[pi],
      p = c0 - S.refl * damp(back);
    pb[pi] = p;
    pi = (pi + 1) % D;
    const nz = rnd(),
      hiss = (nb(nz) + nh(nz)) * S.noise * (0.12 + env * (0.4 + load * 1.3));
    let v = p * 0.8 - back * 0.35;
    let m = muf(v);
    let y = m * 0.55;
    for (const f of B) y += f(m + hiss * 0.25);
    y += hiss * (0.25 + 0.5 * load);
    // vyfukove pulzy pocut aj priamo, to dava motoru ostrost
    y += (v - m) * (0.5 + 0.7 * load);
    const a2 = Math.floor((ang * n * 2) / 720);
    if (a2 !== tp) { te = 0.6 + 0.4 * Math.abs(rnd()); tp = a2; }
    te *= kt;
    y += ib(inn * (0.5 + 0.5 * nz * 0.3)) * S.intake[1] * (0.15 + 1.1 * load);
    y += tb(nz * te) * S.tick;
    if (S.turbo) { ph += (2 * Math.PI * (2400 + rpm * 1.1)) / sr; y += Math.sin(ph) * S.turbo * load * (0.7 + 0.3 * nz); }
    // jednosmerna zlozka a hlboke dunenie prec
    h1 = kh * (h1 + y - h0);
    h0 = y;
    const o = Math.tanh(h1 * S.drive * (1 + 0.9 * load));
    if (i >= warm && i < warm + fade) pre[i - warm] = o;
    if (i >= warm + fade) out[i - warm - fade] = o;
  }
  // koniec slucky plynulo prejde do useku, ktory predchadzal jej zaciatku
  for (let i = 0; i < fade; i++) {
    const k = i / fade, a = N - fade + i;
    out[a] = out[a] * Math.cos((k * Math.PI) / 2) + pre[i] * Math.sin((k * Math.PI) / 2);
  }
  let e = 0;
  for (const v of out) e += v * v;
  const g = 0.2 / Math.sqrt(e / N || 1);
  for (let i = 0; i < N; i++) out[i] = Math.max(-1, Math.min(1, out[i] * g));
  return out;
}
