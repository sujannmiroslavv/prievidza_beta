// Terenna motorka: vlastny model a jazdna fyzika (skoky, naklon, smyk zadneho kolesa).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
const V3 = THREE.Vector3;
export const MOTO = {
  n: "Haviar 450",
  d: "Terénna motorka na lúky, zjazdovky a lesné cesty.",
  kw: 48,
  m: 185,
  top: 168,
  wb: 1.48,
  snd: 1.35,
};
const col = (g, c) => {
  const k = new THREE.Color(c);
  if (g.index) g = g.toNonIndexed();
  const n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  g.deleteAttribute("uv");
  return g;
};
const tube = (a, b, r, c, r2 = r, s = 10) => {
  const A = new V3(...a),
    d = new V3(...b).sub(A),
    g = new THREE.CylinderGeometry(r2, r, d.length(), s);
  g.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(
      THREE.Object3D.DEFAULT_UP,
      d.clone().normalize(),
    ),
  );
  g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
  return col(g, c);
};
const box = (w, h, d, x, y, z, c, rx = 0, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return col(g, c);
};
// doska z bocneho obrysu [z, y]
const slab = (pts, x, th, c, bev = 0.012, yaw = 0) => {
  const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))),
    g = new THREE.ExtrudeGeometry(s, {
      depth: th,
      bevelEnabled: bev > 0,
      bevelSize: bev,
      bevelThickness: bev,
      bevelSegments: 2,
      curveSegments: 4,
    });
  g.translate(0, 0, -th / 2);
  g.rotateY(-Math.PI / 2);
  if (yaw) g.rotateY(yaw);
  g.translate(x, 0, 0);
  return col(g, c);
};
const HEAD = [0, 0.96, 0.47],
  R1 = 0.35,
  R2 = 0.335,
  FZ = 0.79,
  RZ = -0.69;
let GEO = null;
function geos() {
  const BLK = 0x16181a,
    MET = 0x9da4a8,
    DK = 0x2b2f32,
    GOLD = 0xb98a2f,
    body = [],
    paint = [],
    fork = [],
    fpaint = [],
    W = 0xf0efe9;
  // ram, kyvna vidlica, motor
  for (const s of [-1, 1]) {
    body.push(
      tube([s * 0.02, 0.95, 0.46], [s * 0.11, 0.74, 0.06], 0.024, MET),
      tube([s * 0.11, 0.74, 0.06], [s * 0.1, 0.4, -0.12], 0.024, MET),
      tube([s * 0.1, 0.76, 0.0], [s * 0.08, 0.84, -0.62], 0.012, DK),
      tube([s * 0.1, 0.5, -0.12], [s * 0.08, 0.8, -0.5], 0.012, DK),
      box(0.035, 0.07, 0.6, s * 0.105, 0.345, -0.42, MET, 0.02),
      box(0.05, 0.1, 0.1, s * 0.105, 0.34, RZ, DK),
    );
    body.push(box(0.13, 0.018, 0.06, s * 0.19, 0.335, -0.08, MET));
  }
  body.push(
    tube([0, 0.92, 0.47], [0, 0.32, 0.27], 0.026, MET),
    box(0.24, 0.24, 0.36, 0, 0.4, 0.06, DK),
    box(0.3, 0.19, 0.2, 0, 0.4, -0.02, 0x43484c),
    box(0.17, 0.26, 0.19, 0, 0.62, 0.16, 0x5a6064, 0.22),
    tube([0.0, 0.46, -0.17], [0, 0.74, -0.2], 0.045, 0xd8a21c, 0.045, 12),
    box(0.22, 0.05, 0.3, 0, 0.28, 0.1, BLK),
  );
  for (let i = 0; i < 5; i++)
    body.push(
      box(0.2, 0.012, 0.22, 0, 0.54 + i * 0.036, 0.145 + i * 0.008, MET, 0.22),
    );
  for (const s of [-1, 1])
    body.push(box(0.045, 0.24, 0.13, s * 0.135, 0.72, 0.33, 0x3b4043, -0.12));
  body.push(
    tube([0.02, 0.66, 0.26], [0.09, 0.5, 0.36], 0.022, 0x7c6a58),
    tube([0.09, 0.5, 0.36], [0.15, 0.42, 0.12], 0.022, 0x7c6a58),
    tube([0.15, 0.42, 0.12], [0.16, 0.62, -0.26], 0.024, 0x7c6a58),
    tube([0.16, 0.62, -0.26], [0.17, 0.76, -0.72], 0.05, 0xb4babd, 0.044, 14),
    tube([0.17, 0.757, -0.71], [0.171, 0.772, -0.755], 0.03, BLK),
  );
  body.push(
    slab(
      [
        [0.2, 0.905],
        [0.16, 0.955],
        [-0.1, 0.925],
        [-0.42, 0.945],
        [-0.68, 0.965],
        [-0.66, 0.915],
        [-0.3, 0.87],
        [0.1, 0.86],
      ],
      0,
      0.15,
      BLK,
      0.03,
    ),
  );
  // plasty
  paint.push(
    slab(
      [
        [0.36, 0.93],
        [0.3, 0.99],
        [0.16, 0.985],
        [0.14, 0.88],
        [0.26, 0.82],
      ],
      0,
      0.16,
      0xffffff,
      0.03,
    ),
  );
  for (const s of [-1, 1]) {
    paint.push(
      slab(
        [
          [0.5, 0.86],
          [0.4, 0.95],
          [0.12, 0.93],
          [-0.02, 0.84],
          [0.14, 0.74],
          [0.3, 0.6],
          [0.36, 0.66],
        ],
        s * 0.165,
        0.02,
        0xffffff,
        0.008,
        s * -0.1,
      ),
      slab(
        [
          [-0.16, 0.86],
          [-0.62, 0.9],
          [-0.7, 0.84],
          [-0.42, 0.66],
          [-0.24, 0.68],
        ],
        s * 0.125,
        0.012,
        0xffffff,
        0.006,
        s * 0.05,
      ),
    );
    body.push(
      slab(
        [
          [-0.24, 0.82],
          [-0.54, 0.855],
          [-0.42, 0.7],
          [-0.28, 0.705],
        ],
        s * 0.139,
        0.004,
        W,
        0,
        s * 0.05,
      ),
    );
    body.push(
      slab(
        [
          [0.38, 0.9],
          [0.2, 0.885],
          [0.24, 0.82],
          [0.34, 0.76],
        ],
        s * 0.181,
        0.004,
        W,
        0,
        s * -0.1,
      ),
    );
  }
  paint.push(
    slab(
      [
        [-0.5, 0.885],
        [-0.74, 0.955],
        [-1.02, 1.0],
        [-1.03, 0.985],
        [-0.75, 0.925],
        [-0.52, 0.855],
      ],
      0,
      0.15,
      0xffffff,
      0.012,
    ),
  );
  body.push(box(0.1, 0.035, 0.02, 0, 0.965, -1.03, 0x9c0f18));
  // vidlica a riadidla
  const T = [0, 1.06, 0.435],
    A = [0, R1, FZ];
  for (const s of [-1, 1]) {
    const m = [s * 0.1, T[1] + (A[1] - T[1]) * 0.5, T[2] + (A[2] - T[2]) * 0.5];
    fork.push(
      tube([s * 0.1, T[1], T[2]], m, 0.03, GOLD),
      tube(m, [s * 0.1, A[1] - 0.02, A[2]], 0.022, MET),
      tube([s * 0.05, 1.075, 0.43], [s * 0.14, 1.13, 0.4], 0.014, BLK),
      tube([s * 0.14, 1.13, 0.4], [s * 0.39, 1.17, 0.35], 0.012, BLK),
      tube([s * 0.27, 1.152, 0.374], [s * 0.4, 1.172, 0.348], 0.02, DK),
      box(0.16, 0.012, 0.015, s * 0.31, 1.165, 0.43, MET, 0, s * 0.16),
    );
    fpaint.push(
      slab(
        [
          [A[2] - 0.1, 0.62],
          [A[2] - 0.02, 0.64],
          [A[2] + 0.06, 0.33],
          [A[2] - 0.01, 0.3],
        ],
        s * 0.13,
        0.01,
        0xffffff,
        0.005,
      ),
      box(
        0.13,
        0.065,
        0.014,
        s * 0.325,
        1.165,
        0.465,
        0xffffff,
        -0.25,
        s * 0.16,
      ),
    );
  }
  for (const y of [1.04, 0.9])
    fork.push(box(0.27, 0.035, 0.08, 0, y, 0.435 + (1.06 - y) * 0.5, DK));
  fork.push(
    tube([-0.17, 1.17, 0.4], [0.17, 1.17, 0.4], 0.022, 0xd8a21c),
    box(0.12, 0.09, 0.02, 0, 1.03, 0.565, 0xf3f1e2, -0.3),
  );
  fpaint.push(
    slab(
      [
        [0.52, 1.13],
        [0.58, 0.98],
        [0.62, 0.9],
        [0.6, 0.9],
        [0.55, 0.97],
        [0.49, 1.12],
      ],
      0,
      0.19,
      0xffffff,
      0.008,
    ),
    slab(
      [
        [0.42, 0.8],
        [0.62, 0.845],
        [0.86, 0.83],
        [1.1, 0.75],
        [1.1, 0.735],
        [0.86, 0.805],
        [0.62, 0.815],
        [0.44, 0.77],
      ],
      0,
      0.12,
      0xffffff,
      0.012,
    ),
  );
  const wheel = (R, w) => {
    const g = [
      col(
        new THREE.TorusGeometry(R - 0.052, 0.046, 10, 40).rotateY(Math.PI / 2),
        0x131415,
      ),
      col(
        new THREE.TorusGeometry(R - 0.1, 0.014, 6, 40).rotateY(Math.PI / 2),
        0x1f2224,
      ),
      tube([-0.07, 0, 0], [0.07, 0, 0], 0.035, 0xb98a2f),
      tube([-0.075, 0, 0], [-0.068, 0, 0], 0.12, 0x8b9094, 0.12, 20),
    ];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      for (const s of i & 1 ? [-0.034, 0.034] : [0]) {
        const k = new THREE.BoxGeometry(w * 0.42, 0.028, 0.036);
        k.translate(s, R - 0.012, 0);
        k.rotateX(a);
        g.push(col(k, 0x17191a));
      }
    }
    for (let i = 0; i < 18; i++) {
      const k = new THREE.CylinderGeometry(0.0024, 0.0024, R - 0.1, 3);
      k.translate(i & 1 ? 0.02 : -0.02, (R - 0.1) / 2, 0);
      k.rotateX((i / 18) * Math.PI * 2);
      g.push(col(k, 0xc3c8cc));
    }
    return mergeGeometries(g);
  };
  return {
    body: mergeGeometries(body),
    paint: mergeGeometries(paint),
    fork: mergeGeometries(fork).translate(-HEAD[0], -HEAD[1], -HEAD[2]),
    fpaint: mergeGeometries(fpaint).translate(-HEAD[0], -HEAD[1], -HEAD[2]),
    w1: wheel(R1, 0.09),
    w2: wheel(R2, 0.115),
  };
}
const MB = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.48,
    metalness: 0.35,
  }),
  MW = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.75,
    metalness: 0.15,
  });
export function motoModel(color = 0xd2541b) {
  const G = (GEO ||= geos()),
    o = new THREE.Group(),
    bd = new THREE.Group(),
    pm = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      color,
      roughness: 0.32,
      clearcoat: 0.8,
      clearcoatRoughness: 0.25,
    }),
    M = (g, m, p) => {
      const q = new THREE.Mesh(g, m);
      q.castShadow = q.receiveShadow = true;
      p.add(q);
      return q;
    };
  M(G.body, MB, bd);
  M(G.paint, pm, bd);
  const fork = new THREE.Group();
  fork.position.set(...HEAD);
  M(G.fork, MB, fork);
  M(G.fpaint, pm, fork);
  bd.add(fork);
  o.add(bd);
  const s1 = new THREE.Group(),
    w1 = new THREE.Group(),
    w2 = new THREE.Group();
  s1.position.set(0, R1, FZ);
  M(G.w1, MW, w1);
  s1.add(w1);
  w2.position.set(0, R2, RZ);
  M(G.w2, MW, w2);
  o.add(s1, w2);
  o.userData = { bd, fork, s1, w1, w2, pm };
  return o;
}
export const LEAN = 0.5; // naklon v zakrute je miernejsi nez skutocny, aby sa obraz neprevracal
// naraz do steny, zabradlia, stromu alebo auta: rychlost proti prekazke sa pohlti (ziadne odrazenie), zvysok sa sune popri nej a stroj sa natoci rovnobezne.
// n = normala prekazky, a = smer, v = rychlost; vrati novy smer, rychlost, silu narazu a ci bol celny
export function slide(nx, nz, a, v) {
  const s = Math.sign(v) || 1,
    fx = Math.sin(a) * s,
    fz = Math.cos(a) * s,
    dn = Math.max(0, Math.min(1, -(nx * fx + nz * fz)));
  if (dn < 0.02) return { a, v, V: 0, dn };
  let tx = -nz,
    tz = nx;
  if (tx * fx + tz * fz < 0) {
    tx = -tx;
    tz = -tz;
  }
  const d = Math.atan2(tx * s, tz * s) - a,
    turn = Math.atan2(Math.sin(d), Math.cos(d));
  return {
    a: a + turn * (dn < 0.75 ? 0.45 : 0.12),
    v: v * Math.sqrt(1 - dn * dn) * (1 - 0.12 * dn),
    V: Math.abs(v) * dn,
    dn,
  };
}
const TAU = Math.PI * 2,
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export class Moto {
  constructor(w, model) {
    this.w = w;
    this.o = model;
    this.p = new V3();
    this.a = 0;
    this.v = 0;
    this.st = 0;
    this.ln = 0;
    this.pit = 0;
    this.vy = 0;
    this.sd = 0;
    this.wh = 0;
    this.cp = 0;
    this.cv = 0;
    this.nit = 1;
    this.rpm = 1500;
    this.gear = 1;
    this.hit = 0;
    this.slip = 0;
    this.thr = 0;
    this.wet = 0;
    this.snow = 0;
    this.up = 0;
    this.air = 0;
    this.sf = 0;
    this.fl = this.fv = this.tw = this.tv = 0;
    this.lt = null;
    this.down = null;
    this.trick = null;
    this.pv = this.tk = 0;
    this.ft = this.st_ = null;
    this.yr = 0;
    this.wv = this.wt = this.wd = 0; // wheelie: rychlost dvihania, trvanie, vzdialenost
    this.wm = false;
    this.wheelie = null;
  }
  get speed() {
    return this.v;
  }
  place(x, z, a) {
    this.p.set(x, this.w.ground(x, z), z);
    this.a = a;
    this.v =
      this.vy =
      this.st =
      this.ln =
      this.sd =
      this.wh =
      this.cp =
      this.cv =
      this.fl =
      this.fv =
      this.tw =
      this.tv =
      this.yr =
      this.wv =
      this.wt =
      this.wd =
      this.air =
        0;
    this.wm = false;
    this.wheelie = null;
    this.lt = this.down = this.trick = this.ft = this.st_ = null;
    this._bx = undefined;
    this.pit = this.slope(1e9);
    this.sync(0);
  }
  slope(y) {
    const w = this.w,
      s = Math.sin(this.a) * 0.72,
      c = Math.cos(this.a) * 0.72,
      p = this.p;
    return Math.atan(
      (w.ground(p.x + s, p.z + c, y) - w.ground(p.x - s, p.z - c, y)) / 1.44,
    );
  }
  step(dt, inp, solids = []) {
    this.hit = 0;
    let r = dt;
    while (r > 1e-5) {
      const h = Math.min(0.017, r);
      this.sub(h, inp);
      r -= h;
    }
    this.bump(solids);
    this.sync(dt);
  }
  sub(dt, inp) {
    const w = this.w,
      p = this.p,
      m = MOTO.m,
      sf = (this.sf = w.surface(p.x, p.z)),
      g0 = w.ground(p.x, p.z, p.y + 0.7),
      h = p.y - g0,
      hop = inp.jump && !this.jp && h < 0.3 && !this.down,
      on = h < 0.09 && !hop && !(this.air > 0.12 && this.vy < -1),
      as = Math.abs(this.v),
      mu =
        [1.05, 0.98, 0.88, 0.86, 0.8, 0.3, 0.74][sf] *
        (sf < 2 ? 1 - 0.22 * this.wet : 1 - 0.1 * this.wet) *
        (1 - 0.42 * this.snow),
      thr = inp.thr,
      brk = inp.brk;
    const turbo = inp.run && this.nit > 0 && thr > 0.1;
    this.nit = Math.max(0, Math.min(1, this.nit + dt * (turbo ? -0.3 : 0.1)));
    this.turbo = turbo ? 1 : 0;
    const an = this.slope(p.y + 0.7);
    let slip = 0;
    this.jp = !!inp.jump;
    if (hop) {
      this.vy = Math.min(14, Math.max(0, this.vy) + 4.4);
      p.y = Math.max(p.y, g0 + 0.12);
      this.cv = 1.2;
    }
    if (this.down) {
      // motorka lezi na boku a smyka sa
      this.v -=
        Math.sign(this.v) * Math.min(Math.abs(this.v), (on ? 7.5 : 0.5) * dt);
      this.ln +=
        ((this.down.s > 0 ? 1.32 : -1.32) - this.ln) * Math.min(1, dt * 7);
      this.pit += ((on ? an : 0) - this.pit) * Math.min(1, dt * 8);
      this.fl +=
        (Math.round(this.fl / TAU) * TAU - this.fl) *
        Math.min(1, dt * (this.down.back ? 3 : 6));
      this.tw += (on ? this.v * 0.25 : 1.5) * dt * this.down.s;
      this.wh = this.sd = this.yr = 0;
      if (on) this.air = 0;
      else this.air += dt;
    } else if (on) {
      const P = MOTO.kw * 1000 * 0.86 * (turbo ? 1.6 : 1),
        lim = Math.max(
          0,
          Math.min(1, (MOTO.top + (turbo ? 25 : 0) - as * 3.6) / 14),
        );
      let F = thr * Math.min(P / Math.max(3, as), mu * m * 9.81 * 0.98) * lim;
      F -=
        m * 9.81 * Math.sin(an) +
        0.3 * this.v * as +
        Math.sign(this.v) * Math.min(as * 60, [8, 10, 22, 30, 36, 520, 60][sf]);
      const b = Math.max(brk, inp.hand ? 0.5 : 0) * mu * m * 9.81 * 0.92;
      if (b && this.v > 0.25) F -= b;
      else if (b && this.v < -0.25 && !brk) F += b;
      const nv = this.v + (F / m) * dt;
      this.v = b && this.v > 0 && nv < 0 ? 0 : nv;
      if (brk && this.v < 0.3 && !thr)
        this.v = Math.max(-2.2, this.v - 3.5 * dt);
      if (!thr && !brk && as < 0.35 && Math.abs(an) < 0.25)
        this.v *= Math.exp(-dt * 8);
      const ms = 0.62 / (1 + as * as * 0.016),
        gm = (mu * 9.81 * 1.02) / Math.max(1, as);
      this.st += (inp.steer * ms - this.st) * Math.min(1, dt * 6.5);
      let yr = (this.v * Math.tan(this.st)) / MOTO.wb;
      const over = Math.abs(yr) > gm;
      yr = Math.max(-gm, Math.min(gm, yr));
      const sl =
        inp.hand && as > 5
          ? inp.steer * 0.42
          : over && thr
            ? inp.steer * 0.06
            : 0;
      this.sd += (sl - this.sd) * Math.min(1, dt * 4.5);
      if (inp.hand && as > 5) yr *= 1.45;
      // yr je skutocne mozne zatacanie a riadi uz len naklon. Smer jazdy zataca zhruba dvakrat ostrejsie (ako v GTA), nabehne hned a po pusteni klavesu hned prestane
      const tr =
        Math.min(as * 0.75, 2.3, ((20 + as * 0.3) * (0.35 + 0.65 * mu)) / Math.max(1, as)) *
        Math.sign(this.v) *
        inp.steer *
        (inp.hand && as > 5 ? 1.3 : 1) *
        (1 - 0.6 * Math.min(1, this.wh / 0.45) * (this.wm ? 1 : 0)); // s prednym kolesom vo vzduchu sa zataca horsie
      this.yr +=
        (tr - this.yr) *
        Math.min(1, dt * (Math.abs(tr) < Math.abs(this.yr) || tr * this.yr < 0 ? 15 : 10));
      this.a += this.yr * dt;
      this.ln +=
        (Math.atan((-this.v * yr) / 9.81) * LEAN - this.ln) *
        Math.min(1, dt * 5);
      slip = Math.abs(this.sd) * 1.5 + (inp.hand && as > 3 ? 0.4 : 0);
      const wt =
        turbo && as < 17 && Math.abs(inp.steer) < 0.3
          ? 0.42
          : thr && as < 5 && as > 0.5
            ? 0.1
            : 0;
      // wheelie: potiahnutie s plynom dviha predok, po pusteni klesa. Za bodom rovnovahy sa prevracia dalej sam a zachrani ho len ubratie plynu alebo brzda
      const pull = inp.wheel && thr > 0.1 && !brk;
      if (pull && !this.wm && this.v > 1.5) {
        this.wm = true;
        this.wv = this.wt = this.wd = 0;
      }
      if (this.wm) {
        const e = this.wh + this.pit * 0.5 - 1;
        let t = pull
          ? 0.84 - 0.16 * Math.min(1, as / 40) + (turbo ? 0.2 : 0)
          : e < 0
            ? -0.3 + 1.5 * e
            : 0.25 + 2 * e;
        if (brk) t = -3;
        else if (thr <= 0.1) t -= 1;
        this.wv += (t - this.wv) * Math.min(1, dt * 7);
        this.wh += this.wv * dt;
        if (this.wh > 0.25) {
          this.wt += dt;
          this.wd += as * dt;
        }
        if (this.wh <= 0) {
          this.cv -= Math.min(2.2, -this.wv);
          if (this.wt > 1.2) this.wheelie = { t: this.wt, d: this.wd };
          this.wm = false;
          this.wh = this.wv = 0;
        } else if (e > 0.3) {
          // pretiahnute: jazdec spadne dozadu a motorka ostane lezat
          this.down = { v: this.v, up: 2, s: 1, back: 1 };
          this.fl += this.wh;
          this.wm = false;
          this.wh = this.wv = 0;
        }
      } else
        this.wh += (wt - this.wh) * Math.min(1, dt * (wt > this.wh ? 3 : 5));
      this.pit += (an - this.pit) * Math.min(1, dt * 14);
      this.air = 0;
    } else {
      // vo vzduchu: S a W naklanaju dozadu a dopredu, A/D otacaju do stran. Drzany klaves postupne roztaca motorku; po pusteni sa otacanie samo dokonci
      // na najblizsiu celu otocku a motorka sa vyrovna podla letu a svahu pod nou. Klaves drzany uz pri odraze sa nerata, kym ho hrac nepusti
      if (!this.lt) this.ft = this.st_ = null; // novy skok nesmie dokoncovat otocku z predosleho
      const L = (this.lt ||= {
        t: thr > 0.1,
        b: brk > 0.1,
        s: Math.abs(inp.steer) > 0.3,
      });
      if (thr <= 0.1) L.t = false;
      if (brk <= 0.1) L.b = false;
      if (Math.abs(inp.steer) <= 0.3) L.s = false;
      this.air += dt;
      const ttg =
          (this.vy + Math.sqrt(Math.max(0, this.vy * this.vy + 22 * h))) / 11, // cas do dopadu
        au =
          clamp((this.air - 0.06) / 0.2, 0, 1) *
          (h > 0.12 ? 1 : 0) *
          clamp((ttg - 0.12) / 0.3, 0, 1),
        fi =
          clamp((L.b ? 0 : brk) - (L.t ? 0 : thr) + (inp.lean || 0), -1, 1) *
          au,
        sp = (L.s ? 0 : inp.steer) * au;
      const spin = (x, v, i, k, acc, max) => {
        if (Math.abs(i) > 0.05) {
          this[k] = null;
          const u = v * Math.sign(i);
          return u >= max * Math.abs(i)
            ? v
            : v + i * acc * (u < 0 ? 2 : 1) * dt;
        }
        if (this[k] == null) {
          const near = Math.round((x + v * 0.3) / TAU),
            alt = x > near * TAU ? near + 1 : near - 1,
            tn = Math.abs(near * TAU - x) / 5,
            ta = Math.abs(alt * TAU - x) / 5;
          this[k] = (tn > ttg && ta < tn ? alt : near) * TAU;
        }
        const e = this[k] - x,
          lim = clamp(Math.abs(e) / Math.max(0.15, ttg * 0.75), 3.6, 5.6),
          r = clamp(e * clamp(1.9 / Math.max(0.2, ttg), 2.8, 8), -lim, lim),
          am = (ttg < 0.6 ? 30 : 13) * dt;
        return v + clamp(r - v, -am, am);
      };
      this.fv = spin(this.fl, this.fv, fi, "ft", 9, 5.6);
      this.fl += this.fv * dt;
      this.tv = spin(this.tw, this.tv, sp, "st_", 7.5, 5.2);
      this.tw += this.tv * dt;
      if (L.s) this.a += inp.steer * 0.25 * dt;
      const low = ttg < 0.6,
        want = low ? an : Math.atan2(this.vy, Math.max(6, as)) * 0.75;
      this.pit += (want - this.pit) * Math.min(1, dt * (low ? 5 : 2));
      this.pit = clamp(this.pit, -1, 1.1);
      this.ln +=
        (clamp(-this.tv * 0.13, -0.6, 0.6) * (low ? 0.4 : 1) - this.ln) *
        Math.min(1, dt * 5);
      this.wh *= Math.exp(-dt * 2);
      this.sd *= Math.exp(-dt * 2);
      this.yr = this.wv = 0;
    }
    const ox = p.x,
      oz = p.z,
      cs = Math.cos(on ? an : 0);
    p.x += Math.sin(this.a) * this.v * cs * dt;
    p.z += Math.cos(this.a) * this.v * cs * dt;
    let g1 = w.ground(p.x, p.z, p.y + 0.7);
    if (g1 - p.y > 0.32 + as * dt * 1.5) {
      // vysoky okraj: skus sa sunut popri nom, inak zastav (bez odrazenia)
      const mx = p.x - ox,
        mz = p.z - oz;
      let ok = 0;
      for (const r of [0.5, -0.5, 1.1, -1.1]) {
        const c = Math.cos(r),
          s = Math.sin(r),
          X = ox + (mx * c + mz * s) * c,
          Z = oz + (mz * c - mx * s) * c,
          g = w.ground(X, Z, p.y + 0.7);
        if (g - p.y > 0.32 + as * dt * 1.5) continue;
        p.x = X;
        p.z = Z;
        g1 = g;
        this.a += Math.sign(r) * Math.min(Math.abs(r), dt * 4);
        this.v *= 1 - Math.min(0.5, dt * 5 * Math.abs(r));
        ok = 1;
        break;
      }
      if (!ok) {
        p.x = ox;
        p.z = oz;
        this.hit = Math.max(this.hit, as);
        this.v = 0;
        g1 = g0;
      }
    }
    const vg = Math.max(-26, Math.min(16, (g1 - g0) / dt)),
      gr = on ? 9.81 : this.vy > 0 ? 9.2 : 11.4,
      y = p.y + this.vy * dt - (gr / 2) * dt * dt;
    this.vy -= gr * dt;
    if (y <= g1 + 0.012) {
      const im = vg - this.vy;
      if (this.air > 0.12 && im > 1 && !this.down) {
        const ep = wrap(this.pit + this.fl - an),
          ey = wrap(this.tw);
        this.cv -= Math.min(5.5, im * 0.6);
        this.land = im;
        if (Math.abs(ep) > 1.4 || Math.abs(ey) > 1.6 || im > 25)
          this.down = { v: this.v, up: 3.4, s: ey || ep < 0 ? 1 : -1 };
        else {
          const f = Math.round((this.fl + this.pit - an - ep) / TAU),
            s = Math.round((this.tw - ey) / TAU);
          this.trick = { f, s, air: this.air };
          this.v *=
            (im > 11 ? 0.88 : 1) * (1 - 0.22 * ep * ep) * (1 - 0.25 * ey * ey);
          this.a += ey * 0.3;
          this.sd = ey * 0.7;
          this.pit = an + ep;
          this.fl = this.tw = 0;
        }
      }
      this.air = 0;
      if (!this.down) this.fl = this.fv = this.tw = this.tv = 0;
      this.lt = null;
      p.y = g1;
      this.vy = on ? this.vy + (vg - this.vy) * Math.min(1, dt * 26) : vg;
      if (this.vy < vg) this.vy = vg;
    } else if (
      on &&
      !this.down &&
      y - g1 < 0.04 + as * dt * 0.3 &&
      this.vy - vg < (sf < 3 ? 3.6 : 1.8) &&
      !w.ramp(ox, oz) &&
      !w.ramp(p.x, p.z)
    ) {
      // odpruzenie: drobny zlom cesty kolesa len dotlacia k zemi. Odskoci sa zo skokov, z naozajstnych hrbov a z hran
      this.cv += Math.min(0.5, (this.vy - vg) * 0.12);
      this.air = 0;
      p.y = g1;
      this.vy += (vg - this.vy) * Math.min(1, dt * 26);
    } else p.y = y;
    this.cv +=
      (-this.cp * 260 - this.cv * 15 - (on ? (inp.brk ? 1.4 : 0) : -3)) * dt;
    this.cp = Math.max(-0.16, Math.min(0.05, this.cp + this.cv * dt));
    this.slip += (slip - this.slip) * Math.min(1, dt * 12);
    this.up +=
      ((as > 5 && (sf > 1 || !on) ? 1 : 0) - this.up) * Math.min(1, dt * 4);
    const G = [0, 10, 16, 23, 31, 40, 54];
    if (this.gear < 6 && as > G[this.gear] * 0.94) {
      this.gear++;
      this.sh = 0.15;
    } else if (this.gear > 1 && as < G[this.gear - 1] * 0.66) this.gear--;
    this.sh = Math.max(0, (this.sh || 0) - dt);
    const want =
      1500 +
      Math.min(1.1, as / G[this.gear]) * 6600 +
      (on ? 0 : thr * 2200) +
      (as < 3 ? thr * 2600 : 0);
    this.rpm += (want * (this.sh ? 0.8 : 1) - this.rpm) * Math.min(1, dt * 13);
    this.thr = thr;
  }
  bump(solids) {
    const o = (this._o ||= {});
    o.x = this.p.x;
    o.z = this.p.z;
    o.px = this._bx;
    o.pz = this._bz;
    o.nx = null;
    let hit = this.w.collide(o, 0.42, this.p.y);
    for (const s of solids) {
      const dx = o.x - s[0],
        dz = o.z - s[1],
        d = Math.hypot(dx, dz),
        R = 0.34 + s[2];
      if (d < R && d > 1e-4) {
        o.nx = dx / d;
        o.nz = dz / d;
        o.x = s[0] + o.nx * R;
        o.z = s[1] + o.nz * R;
        hit = true;
      }
    }
    if (hit) {
      const q = slide(o.nx ?? -Math.sin(this.a), o.nz ?? -Math.cos(this.a), this.a, this.v);
      this.hit = Math.max(this.hit, q.V);
      // spadne len pri naozaj tvrdom celnom naraze (nad 72 km/h priamo do prekazky)
      if (q.V > 20 && q.dn > 0.6 && !this.down)
        this.down = { v: this.v * 0.2, up: 2.6 + q.V * 0.05, s: 1, wall: q.V };
      if (!this.air) this.a = q.a;
      this.v = q.v;
      this.p.x = o.x;
      this.p.z = o.z;
    }
    this._bx = this.p.x;
    this._bz = this.p.z;
  }
  sync(dt) {
    const o = this.o,
      u = o.userData;
    o.position.copy(this.p);
    const P_ = this.pit + this.fl;
    o.rotation.set(-P_ - this.wh, this.a + this.sd + this.tw, this.ln, "YXZ");
    // vo vzduchu sa toci okolo taziska, na zemi okolo kolies; prechod je plynuly
    this.pv +=
      ((this.air > 0.02 && !this.down ? 1 : 0) - this.pv) *
      Math.min(1, dt * (this.air ? 9 : 14));
    if (this.pv > 0.01) {
      const q = (this._q ||= new V3());
      q.set(0, 0.75, 0).applyQuaternion(o.quaternion);
      o.position.x -= q.x * this.pv;
      o.position.y += (0.75 - q.y) * this.pv;
      o.position.z -= q.z * this.pv;
    }
    this.tk +=
      (Math.min(1, (Math.abs(this.fv) + Math.abs(this.tv) * 0.6) / 4.5) -
        this.tk) *
      Math.min(1, dt * 6);
    if (this.down) o.position.y += 0.16 * Math.min(1, Math.abs(this.ln));
    this.yo =
      (this.yo || 0) +
      ((this.sf < 3 ? 0.045 : 0) - (this.yo || 0)) * Math.min(1, dt * 12);
    o.position.y += this.yo;
    // na zadnom kolese: otaca sa okolo miesta, kde sa zadne koleso dotyka zeme
    const th = this.wh + (this.down?.back ? this.fl : 0);
    if (th > 0.01) {
      const up = R2 * (1 - Math.cos(th)) - RZ * Math.sin(th),
        f = RZ * (1 - Math.cos(th)) + R2 * Math.sin(th),
        cp = Math.cos(this.pit),
        sp = Math.sin(this.pit),
        F = f * cp - up * sp;
      o.position.y += up * cp + f * sp;
      o.position.x += Math.sin(this.a + this.sd) * F;
      o.position.z += Math.cos(this.a + this.sd) * F;
    }
    u.bd.position.y = this.cp;
    u.fork.rotation.y = u.s1.rotation.y = this.st - this.sd * 0.8;
    u.w1.rotation.x = (u.w1.rotation.x + (this.v / R1) * dt) % 6.2832;
    u.w2.rotation.x =
      (u.w2.rotation.x + (this.v / R2 + (this.slip > 0.3 ? 14 : 0)) * dt) %
      6.2832;
  }
  pose() {
    const k = this.up || 0,
      tk = this.tk || 0, // pri salte sa jazdec skrci
      c = this.cp || 0,
      st = this.st || 0,
      at = (s, y, z) => [
        s * 0.34 * Math.cos(st) + z * Math.sin(st),
        y + c,
        0.47 + z * Math.cos(st) - s * 0.34 * Math.sin(st),
      ];
    return {
      hip: [0, 1.03 + k * 0.14 - tk * 0.1 + c, -0.2 - k * 0.12 + tk * 0.06],
      lean: 0.34 + k * 0.42 + tk * 0.3,
      feet: [
        [0.2, 0.43 + c, -0.14],
        [-0.2, 0.43 + c, -0.14],
      ],
      hands: [at(1, 1.225, -0.17), at(-1, 1.225, -0.17)],
      grip: [at(1, 1.19, -0.07), at(-1, 1.19, -0.07)],
      elbow: 0.9,
    };
  }
}
