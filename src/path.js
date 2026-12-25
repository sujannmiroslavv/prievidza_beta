// Trasa po cestach: vyhladenie, rychlostny profil, AI vozidla.
import * as THREE from "three";
import { carModel, CARS, COLORS } from "./vehicles.js";
import { Moto, LEAN } from "./moto.js";
export class Path {
  constructor(pts, grip = 9, brake = 6) {
    let P = pts
      .map((p) => [p[0], p[1], p[2] || 6])
      .filter(
        (p, i, a) =>
          !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.4,
      );
    const o = [P[0]];
    let c = 0;
    for (let i = 1; i < P.length; i++) {
      const [a, b] = [P[i - 1], P[i]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let d = 4 - c;
      while (d <= l) {
        const t = d / l;
        o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, b[2]]);
        d += 4;
      }
      c = l - (d - 4);
    }
    o.push(P.at(-1));
    for (let k = 0; k < 3; k++)
      for (let i = 1; i < o.length - 1; i++) {
        o[i] = [
          (o[i - 1][0] + o[i][0] * 2 + o[i + 1][0]) / 4,
          (o[i - 1][1] + o[i][1] * 2 + o[i + 1][1]) / 4,
          o[i][2],
        ];
      }
    this.p = o;
    const n = o.length,
      S = (this.s = new Float32Array(n)),
      v = (this.v = new Float32Array(n).fill(80));
    for (let i = 1; i < n; i++)
      S[i] =
        S[i - 1] + Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1]);
    this.len = S[n - 1];
    for (let i = 2; i < n - 2; i++) {
      const a = Math.atan2(o[i][0] - o[i - 2][0], o[i][1] - o[i - 2][1]),
        b = Math.atan2(o[i + 2][0] - o[i][0], o[i + 2][1] - o[i][1]);
      let d = Math.abs(b - a);
      if (d > Math.PI) d = 2 * Math.PI - d;
      v[i] = Math.min(
        80,
        Math.sqrt(grip / Math.max(1e-4, d / Math.max(1, S[i + 1] - S[i - 1]))),
      );
    }
    for (let i = n - 2; i >= 0; i--)
      v[i] = Math.min(
        v[i],
        Math.sqrt(v[i + 1] ** 2 + 2 * brake * (S[i + 1] - S[i])),
      );
  }
  i(s) {
    let a = 0,
      b = this.s.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      this.s[m] <= s ? (a = m) : (b = m);
    }
    return a;
  }
  at(s, o = {}) {
    s = Math.max(0, Math.min(this.len - 0.01, s));
    const i = this.i(s),
      a = this.p[i],
      b = this.p[i + 1],
      l = this.s[i + 1] - this.s[i] || 1,
      t = (s - this.s[i]) / l;
    o.x = a[0] + (b[0] - a[0]) * t;
    o.z = a[1] + (b[1] - a[1]) * t;
    o.dx = (b[0] - a[0]) / l;
    o.dz = (b[1] - a[1]) / l;
    o.w = a[2];
    o.v = this.v[i] + (this.v[i + 1] - this.v[i]) * t;
    return o;
  }
  near(x, z, s0, w = 90) {
    let b = s0,
      bd = 1e9;
    for (
      let i = this.i(Math.max(0, s0 - w));
      i < this.p.length && this.s[i] < s0 + w;
      i++
    ) {
      const d = (this.p[i][0] - x) ** 2 + (this.p[i][1] - z) ** 2;
      if (d < bd) {
        bd = d;
        b = this.s[i];
      }
    }
    return { s: b, d: Math.sqrt(bd) };
  }
}
const V = THREE.Vector3;
// prelozi lomenu ciaru drahou, ktora sa da prejst: nikdy nezataca ostrejsie nez polomer R
export function drivable(pts, R = 9, look = 13) {
  const T = new Path(pts, 10),
    o = [],
    st = 1.5,
    a0 = T.at(0);
  let x = a0.x,
    z = a0.z,
    h = Math.atan2(a0.dx, a0.dz),
    s = 0;
  for (let i = 0; i < 9000 && s < T.len - 3; i++) {
    o.push([x, z, a0.w]);
    const n = T.near(x, z, s + 9, 9.5).s;
    s = Math.max(s + 0.35, Math.min(n, s + 4));
    const q = T.at(s + look),
      e = Math.atan2(q.x - x, q.z - z) - h,
      d = Math.atan2(Math.sin(e), Math.cos(e));
    h += Math.max(-st / R, Math.min(st / R, d * 0.5));
    x += Math.sin(h) * st;
    z += Math.cos(h) * st;
  }
  return o;
}
export class AICar {
  constructor(w, o, kind, path, s, lat) {
    Object.assign(this, {
      w,
      o,
      kind,
      S: typeof kind === "string" ? CARS[kind] : kind,
      path,
      s,
      lat,
      tl: lat,
      v: 0,
      p: new V(),
      spin: 0,
      kick: 0,
      yaw: 0,
    });
    this.y = null;
    this.put(0);
  }
  put(dt) {
    const a = this.path.at(this.s, (this.A ||= {})),
      b = this.path.at(this.s + 5, (this.B ||= {})),
      w = this.w,
      x = a.x - a.dz * this.lat,
      z = a.z + a.dx * this.lat,
      x2 = b.x - b.dz * this.lat,
      z2 = b.z + b.dx * this.lat;
    let dx = x2 - x,
      dz = z2 - z;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const h = this.S.wb / 2,
      y0 = this.y ?? 1e9,
      yf = w.ground(x + dx * h, z + dz * h, y0 + 1),
      yb = w.ground(x - dx * h, z - dz * h, y0 + 1),
      yl = w.ground(x + dz * 0.7, z - dx * 0.7, y0 + 1),
      yr = w.ground(x - dz * 0.7, z + dx * 0.7, y0 + 1),
      y = (yf + yb) / 2 + 0.04;
    this.y =
      this.y == null ? y : this.y + (y - this.y) * Math.min(1, dt * 14 || 1);
    const ya = Math.atan2(dx, dz);
    let d = ya - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw = dt ? this.yaw + d * Math.min(1, dt * 9) : ya;
    this.p.set(x, this.y, z);
    this.o.position.copy(this.p);
    this.o.rotation.set(
      -Math.atan2(yf - yb, h * 2),
      this.yaw + this.kick,
      Math.atan2(yl - yr, 1.4),
      "YXZ",
    );
    this.spin = (this.spin + (this.v / this.S.r) * dt) % 6.283;
    const st = Math.max(-0.5, Math.min(0.5, d * 3));
    this.o.userData.wheels.forEach((q, i) => {
      q.sp.rotation.x = this.spin;
      if (i < 2) q.pv.rotation.y = st;
    });
  }
  drive(dt, tv, acc = 5) {
    this.v += Math.max(-9 * dt, Math.min(acc * dt, tv - this.v));
    this.v = Math.max(0, this.v);
    this.s += this.v * dt;
    this.lat += (this.tl - this.lat) * Math.min(1, dt * 0.9);
    this.kick *= Math.exp(-dt * 2.5);
    this.put(dt);
  }
  touch(c) {
    const dx = c.p.x - this.p.x,
      dz = c.p.z - this.p.z;
    if (dx * dx + dz * dz > 36 || Math.abs(c.p.y - this.p.y) > 2.5) return 0;
    const fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw),
      f = c.fwd || new V(0, 0, 1);
    let hit = 0;
    for (const a of [-1.25, 0, 1.25])
      for (const b of [-1.25, 0, 1.25]) {
        const ax = this.p.x + fx * a,
          az = this.p.z + fz * a,
          bx = c.p.x + f.x * b,
          bz = c.p.z + f.z * b,
          ex = bx - ax,
          ez = bz - az,
          d = Math.hypot(ex, ez),
          R = 1.78;
        if (d < R && d > 0.01) {
          const nx = ex / d,
            nz = ez / d,
            rv = (c.v.x - fx * this.v) * nx + (c.v.z - fz * this.v) * nz;
          c.p.x += nx * (R - d) * 0.7;
          c.p.z += nz * (R - d) * 0.7;
          if (rv < 0) {
            const j = -rv * 0.62;
            c.v.x += nx * j;
            c.v.z += nz * j;
            c.av.y += b * (f.z * nx - f.x * nz) * j * 0.09;
            this.v = Math.max(0, this.v - (fx * nx + fz * nz) * j * 0.8);
            const sd = -fz * -nx + fx * -nz;
            this.tl = this.lat + sd * Math.min(1.4, j * 0.22);
            this.kick += sd * a * -0.03 * j;
            hit = Math.max(hit, -rv);
          }
        }
      }
    return hit;
  }
}
// superi na motorkach: idu po trati, naklanaju sa a jazdec sedi v sedle
export class AIMoto extends AICar {
  constructor(w, o, rider, path, s, lat) {
    const u = o.userData,
      d = new THREE.Group();
    u.wheels = [
      { pv: u.s1, sp: u.w1 },
      { pv: d, sp: d },
      { pv: u.w2, sp: u.w2 },
    ];
    super(w, o, { wb: 1.44, r: 0.34 }, path, s, lat);
    this.r = rider;
    this.ln = 0;
    this.up = 0.7;
    o.add(rider.root);
  }
  put(dt) {
    const y0 = this.yaw;
    super.put(dt);
    if (!dt) return;
    let d = this.yaw - y0;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const t = Math.atan((-this.v * d) / dt / 9.81);
    this.ln =
      (this.ln || 0) +
      (Math.max(-0.8, Math.min(0.8, t)) * LEAN - (this.ln || 0)) *
        Math.min(1, dt * 5);
    this.o.rotation.z = this.ln;
    this.o.userData.w2.rotation.y = 0;
    if (this.r) this.r.sit(this.pose.call(this), dt);
  }
  touch(c) {
    const dx = c.p.x - this.p.x,
      dz = c.p.z - this.p.z,
      d = Math.hypot(dx, dz);
    if (d > 1.05 || d < 0.01 || Math.abs(c.p.y - this.p.y) > 1.6) return 0;
    const k = (1.05 - d) / d;
    c.p.x += dx * k;
    c.p.z += dz * k;
    const rv = Math.abs(c.v - this.v);
    if (c.v > this.v) c.v += (this.v - c.v) * 0.35;
    else this.v += (c.v - this.v) * 0.35;
    this.tl = this.lat + (Math.random() < 0.5 ? 0.6 : -0.6);
    return rv * 0.5;
  }
}
AIMoto.prototype.pose = Moto.prototype.pose;
const KINDS = ["handlovka", "vtacnik"];
export class Traffic {
  constructor(g) {
    this.g = g;
    this.l = [];
    this.t = 0;
    this.busy = false;
  }
  clear() {
    for (const c of this.l) this.g.scene.remove(c.o);
    this.l = [];
  }
  walk(from, e) {
    const { adj } = this.g.w.g,
      pts = [];
    let len = 0,
      u = from,
      E = e;
    while (E && len < 1400) {
      const s = E.b > E.a ? 1 : -1;
      for (let i = E.a; ; i += s) {
        pts.push([E.r.p[i * 2], E.r.p[i * 2 + 1], E.r.w]);
        if (i === E.b) break;
      }
      len += E.len;
      const v = E.to,
        o = adj[v].filter((q) => q.to !== u && q.r.c <= 6);
      u = v;
      if (!o.length) break;
      const same = o.filter((q) => q.r.c <= E.r.c);
      const L = same.length && Math.random() < 0.8 ? same : o;
      E = L[Math.floor(Math.random() * L.length)];
    }
    return len > 120 ? pts : null;
  }
  async spawn(c) {
    const { nx, nz, adj, ok } = this.g.w.g;
    for (let k = 0; k < 400; k++) {
      const i = Math.floor(Math.random() * nx.length),
        d = Math.hypot(nx[i] - c.x, nz[i] - c.z);
      if (!ok[i] || d < 110 || d > 420) continue;
      const es = adj[i].filter((e) => e.r.c <= 6 && e.len > 12);
      if (!es.length) continue;
      const pts = this.walk(i, es[Math.floor(Math.random() * es.length)]);
      if (!pts) continue;
      this.busy = true;
      const kind = KINDS[Math.random() < 0.55 ? 0 : 1],
        o = await carModel(
          kind,
          COLORS[Math.floor(Math.random() * COLORS.length)][1],
          "",
          true,
        );
      this.busy = false;
      if (!this.on) return;
      const P = new Path(pts, 3.2),
        a = new AICar(
          this.g.w,
          o,
          kind,
          P,
          2,
          Math.min(2, Math.max(1.1, P.at(0).w / 4)),
        );
      a.v = 7;
      a.cr = 0.85 + Math.random() * 0.25;
      this.l.push(a);
      this.g.scene.add(o);
      return;
    }
  }
  update(dt, c, pl) {
    this.on = true;
    this.t -= dt;
    if (this.t < 0 && !this.busy && this.l.length < this.g.q.traffic) {
      this.t = 0.5;
      this.spawn(c);
    }
    let hit = 0;
    for (const a of this.l) {
      const p = a.path.at(a.s),
        lim =
          (this.g.w.mask(a.p.x, a.p.z) === 2 || p.w > 7.4 ? 19 : 11.5) * a.cr;
      let tv = Math.min(lim, p.v),
        fx = Math.sin(a.yaw),
        fz = Math.cos(a.yaw);
      const see = (x, z, v) => {
        const dx = x - a.p.x,
          dz = z - a.p.z,
          f = dx * fx + dz * fz,
          s = Math.abs(dx * -fz + dz * fx);
        if (f > 0 && f < 9 + a.v * 1.5 && s < 1.9)
          tv = Math.min(tv, Math.max(0, (f - 6.5) * 0.8 + Math.max(0, v)));
      };
      for (const b of this.l)
        if (b !== a)
          see(
            b.p.x,
            b.p.z,
            b.v * (Math.sin(b.yaw) * fx + Math.cos(b.yaw) * fz),
          );
      if (pl)
        see(pl.p.x, pl.p.z, pl.v?.x != null ? pl.v.x * fx + pl.v.z * fz : 0);
      a.drive(dt, tv, 2.6);
      if (pl?.av) hit = Math.max(hit, a.touch(pl));
      a.dead =
        a.s > a.path.len - 8 || Math.hypot(a.p.x - c.x, a.p.z - c.z) > 480;
      if (a.dead) this.g.scene.remove(a.o);
    }
    this.l = this.l.filter((a) => !a.dead);
    return hit;
  }
}
export class Peds {
  constructor(g) {
    this.g = g;
    this.l = [];
    this.t = 0;
  }
  clear() {
    for (const p of this.l) this.g.scene.remove(p.b.root);
    this.l = [];
  }
  update(dt, c) {
    const w = this.g.w;
    this.on = true;
    this.t -= dt;
    if (this.t < 0 && this.l.length < this.g.q.peds && !this.busy) {
      this.t = 1;
      const a = Math.random() * 6.28,
        d = 25 + Math.random() * 90,
        r = w.nearest(
          c.x + Math.sin(a) * d,
          c.z + Math.cos(a) * d,
          30,
          (r) => (r.c === 12 || r.c === 10) && r.len > 25 && !r.br,
        );
      if (r) {
        this.busy = true;
        this.g.Person.load(Math.random() < 0.5 ? "m" : "f").then((b) => {
          this.busy = false;
          if (!this.on) return;
          b.tint(
            [0xffffff, 0xb9c7d8, 0xd9c0a5, 0xa9bfa4, 0xd3a9a4][
              Math.floor(Math.random() * 5)
            ],
          );
          this.l.push({
            b,
            r: r.r,
            s: r.r.L[r.i],
            d: Math.random() < 0.5 ? 1 : -1,
            v: 1.1 + Math.random() * 0.5,
            lat: (Math.random() - 0.5) * 1.1,
          });
          this.g.scene.add(b.root);
        });
      }
    }
    for (const p of this.l) {
      p.s += p.d * p.v * dt;
      if (p.s < 0 || p.s > p.r.len) {
        p.d *= -1;
        p.s = Math.max(0, Math.min(p.r.len, p.s));
      }
      let i = 0;
      while (i < p.r.n - 2 && p.r.L[i + 1] < p.s) i++;
      const l = p.r.L[i + 1] - p.r.L[i] || 1,
        t = (p.s - p.r.L[i]) / l,
        dx = (p.r.p[i * 2 + 2] - p.r.p[i * 2]) / l,
        dz = (p.r.p[i * 2 + 3] - p.r.p[i * 2 + 1]) / l,
        x = p.r.p[i * 2] + dx * l * t - dz * p.lat,
        z = p.r.p[i * 2 + 1] + dz * l * t + dx * p.lat,
        R = p.b.root;
      R.position.set(x, w.ground(x, z) + 0.04, z);
      const ya = Math.atan2(dx * p.d, dz * p.d),
        e = ya - R.rotation.y;
      R.rotation.y +=
        Math.atan2(Math.sin(e), Math.cos(e)) * Math.min(1, dt * 6);
      const D = Math.hypot(x - c.x, z - c.z);
      R.visible = D < 130;
      if (D < 70) p.b.move(p.v, dt);
      p.dead = D > 170;
      if (p.dead) this.g.scene.remove(R);
    }
    this.l = this.l.filter((p) => !p.dead);
  }
}
