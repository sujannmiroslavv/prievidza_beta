// Data sveta: vysky, povrchy, cesty, navigacia, kolizie budov.
const RE = 6378137,
  RAD = Math.PI / 180;
export const CLS = [
  "motorway",
  "trunk",
  "primary",
  "secondary",
  "tertiary",
  "unclassified",
  "residential",
  "living_street",
  "service",
  "track",
  "pedestrian",
  "cycleway",
  "footway",
  "path",
  "steps",
];
export const Y0 = 270;
export const key = (a, b) => (a + 4096) * 8192 + (b + 4096);
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
    let t = s ^ (s >>> 14);
    t = Math.imul(t, 0x297a2d39);
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
}
export class World {
  async load(onp = () => {}) {
    const g = (u, t) =>
      fetch("/world/" + u).then((r) => {
        if (!r.ok) throw new Error("Chýba súbor sveta " + u);
        return r[t]();
      });
    let n = 0;
    const tick = (p) => p.then((v) => (onp(++n / 5), v));
    const [w, b, h, m, gr] = await Promise.all([
      tick(g("world.json", "json")),
      tick(g("buildings.json", "json")),
      tick(g("heights.bin", "arrayBuffer")),
      tick(g("mask.bin", "arrayBuffer")),
      tick(g("green.bin", "arrayBuffer")),
    ]);
    delete w.h;
    Object.assign(this, w);
    this.H = new Uint16Array(h);
    this.M = new Uint8Array(m);
    const gi = new Int32Array(gr, 0, 1)[0],
      gt = new Int32Array(gr, 4, gi * 2);
    this.GB = new Uint8Array(gr, 4 + gi * 8);
    this.GT = new Map();
    for (let i = 0; i < gi; i++)
      this.GT.set(gt[i * 2] * 262144 + gt[i * 2 + 1], i * 512);
    this.mw = (this.w - 1) / 2;
    this.base -= Y0;
    this.size = this.nx * this.s;
    this.mx0 = this.lon0 * RAD * RE;
    this.my0 = RE * Math.log(Math.tan(Math.PI / 4 + (this.lat0 * RAD) / 2));
    this.initCuts();
    this.initLids();
    this.initRoads();
    this.initBuildings(b);
    this.bridgeRails();
    this.initFences();
    this.initRamps();
    return this;
  }
  xz(lon, lat) {
    return [
      (lon * RAD * RE - this.mx0) * this.k,
      -(RE * Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) - this.my0) *
        this.k,
    ];
  }
  lonlat(x, z) {
    return [
      (x / this.k + this.mx0) / RE / RAD,
      (2 * Math.atan(Math.exp((-z / this.k + this.my0) / RE)) - Math.PI / 2) /
        RAD,
    ];
  }
  h(x, z) {
    const m = this.w - 1.001;
    let u = (x - this.ox) / this.cell,
      v = (z - this.oz) / this.cell;
    u = u < 0 ? 0 : u > m ? m : u;
    v = v < 0 ? 0 : v > m ? m : v;
    const i = u | 0,
      j = v | 0,
      a = u - i,
      b = v - j,
      k = j * this.w + i,
      H = this.H,
      hb = H[k + this.w],
      hd = H[k + 1],
      c = H[k + this.w + 1];
    return (
      this.base +
      this.step *
        (a + b <= 1
          ? H[k] + (hd - H[k]) * a + (hb - H[k]) * b
          : c + (hb - c) * (1 - a) + (hd - c) * (1 - b))
    );
  }
  // povrch nad tunelom (mimo tunela null)
  roof(x, z) {
    const c = this.cutTop(x, z);
    if (c != null) return c;
    if (this.before(x, z) > 0.1) return null;
    for (const t of this.tunnels) {
      const u = (x - this.ox) / this.cell - t.i,
        v = (z - this.oz) / this.cell - t.j,
        i = Math.floor(u),
        j = Math.floor(v);
      if (
        i < 0 ||
        j < 0 ||
        i >= t.nx - 1 ||
        j >= t.nz - 1 ||
        t.q[j * (t.nx - 1) + i] !== "1"
      )
        continue;
      const a = u - i,
        b = v - j,
        k = j * t.nx + i,
        Y = t.y,
        c = Y[k + t.nx + 1],
        hb = Y[k + t.nx],
        hd = Y[k + 1];
      return (
        (a + b <= 1
          ? Y[k] + (hd - Y[k]) * a + (hb - Y[k]) * b
          : c + (hb - c) * (1 - a) + (hd - c) * (1 - b)) - Y0
      );
    }
    // kusok medzi poslednou bunkou strechy a hranou portalu
    for (const e of this.lids || []) {
      const s = (x - e.x) * e.dx + (z - e.z) * e.dz,
        o = (z - e.z) * e.dx - (x - e.x) * e.dz;
      if (s < -3 || s > 0.1 || Math.abs(o) > e.w) continue;
      return e.a + ((e.b - e.a) * (o + e.w)) / (2 * e.w);
    }
    return null;
  }
  // vyska pre cesty, ktore lezia nad tunelom alebo na jeho kraji
  lay(x, z) {
    const e = this.cutTop(x, z);
    if (e != null) return e;
    for (const t of this.tunnels) {
      const u = (x - this.ox) / this.cell - t.i,
        v = (z - this.oz) / this.cell - t.j,
        i = Math.floor(u),
        j = Math.floor(v);
      if (i < 0 || j < 0 || i >= t.nx - 1 || j >= t.nz - 1) continue;
      const k = j * t.nx + i,
        Y = t.y,
        p = Y[k],
        c = Y[k + t.nx + 1],
        hb = Y[k + t.nx],
        hd = Y[k + 1],
        a = u - i,
        b = v - j;
      if (p && c && hb && hd)
        return (
          (a + b <= 1
            ? p + (hd - p) * a + (hb - p) * b
            : c + (hb - c) * (1 - a) + (hd - c) * (1 - b)) - Y0
        );
    }
    return this.h(x, z);
  }
  top(x, z) {
    const q = this.roof(x, z);
    return q == null ? this.h(x, z) : q;
  }
  normal(x, z, o, e = 1.2, y) {
    const q = y == null ? null : this.roof(x, z),
      f = q != null && y > q - 1.3 ? "top" : "hr",
      a = this[f](x - e, z) - this[f](x + e, z),
      b = this[f](x, z - e) - this[f](x, z + e),
      l = Math.hypot(a, 2 * e, b);
    o.x = a / l;
    o.y = (2 * e) / l;
    o.z = b / l;
    return o;
  }
  // okolie motokrosovej trate, kde nesmu rast stromy
  track(p) {
    this.trk ||= new Set();
    for (const q of p.p)
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++)
          if (i * i + j * j < 7)
            this.trk.add(this.tk(q[0] + i * 3, q[1] + j * 3));
  }
  tk(x, z) {
    return (Math.floor(x / 3) + 9000) * 20000 + Math.floor(z / 3) + 9000;
  }
  mask(x, z) {
    const i = ((x - this.ox) / this.cell / 2) | 0,
      j = ((z - this.oz) / this.cell / 2) | 0;
    return i < 0 || j < 0 || i >= this.mw || j >= this.mw
      ? 0
      : this.M[j * this.mw + i];
  }
  // zelen z leteckej snimky: 1 rastlina, 0 dlazba, asfalt alebo strecha, -1 bez snimky
  green(x, z) {
    const a = ((x / this.k + this.mx0) / (2 * Math.PI * RE) + 0.5) * 262144,
      b = (0.5 - (-z / this.k + this.my0) / (2 * Math.PI * RE)) * 262144,
      A = Math.floor(a),
      B = Math.floor(b),
      o = this.GT.get(A * 262144 + B);
    if (o == null) return -1;
    const i = ((a - A) * 64) | 0,
      j = ((b - B) * 64) | 0;
    return (this.GB[o + ((j * 64 + i) >> 3)] >> (i & 7)) & 1;
  }
  // da sa tu zasadit strom? kmen musi mat okolo seba zelen, nie chodnik
  soil(x, z) {
    let n = 0;
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        n += this.green(x + i * 1.6, z + j * 1.6) ? 1 : 0;
    return n > 6;
  }
  initRoads() {
    this.roads = this.roads.map((r, id) => {
      const q = r[7],
        n = q.length / 2,
        p = new Float32Array(n * 2),
        L = new Float32Array(n);
      for (let i = 0; i < n * 2; i++) p[i] = q[i] / 20;
      for (let i = 1; i < n; i++)
        L[i] =
          L[i - 1] +
          Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
      const N = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        let nx = 0,
          nz = 0;
        if (i) {
          const l = L[i] - L[i - 1] || 1;
          nx -= (p[i * 2 + 1] - p[i * 2 - 1]) / l;
          nz += (p[i * 2] - p[i * 2 - 2]) / l;
        }
        if (i < n - 1) {
          const l = L[i + 1] - L[i] || 1;
          nx -= (p[i * 2 + 3] - p[i * 2 + 1]) / l;
          nz += (p[i * 2 + 2] - p[i * 2]) / l;
        }
        const l = Math.hypot(nx, nz) || 1,
          both = i && i < n - 1,
          m = both ? Math.min(1.5, 2 / l) : 1;
        N[i * 2] = (nx / l) * m;
        N[i * 2 + 1] = (nz / l) * m;
      }
      return {
        id,
        c: r[0],
        w: r[1],
        name: this.strs[r[2]],
        ref: this.strs[r[3]],
        ow: r[4] & 1,
        br: (r[4] >> 1) & 1,
        tu: (r[4] >> 2) & 1,
        sf: (r[4] >> 3) & 3,
        c0: (r[4] >> 5) & 1,
        c1: (r[4] >> 6) & 1,
        tn: (r[4] >> 7) & 1,
        dy: r[9],
        ext: r[10],
        pi: r[11],
        ln: r[5],
        ms: r[6],
        p,
        L,
        N,
        n,
        len: L[n - 1],
        j: r[8],
        k: q,
      };
    });
    for (const t of this.roads)
      if (t.tn)
        for (const e of [0, t.n * 2 - 2])
          for (const r of this.roads)
            if (r !== t && r.c <= 7)
              for (const f of [0, r.n * 2 - 2])
                if (Math.hypot(r.p[f] - t.p[e], r.p[f + 1] - t.p[e + 1]) < 0.2)
                  r.lo = 1; // cesty, ktore vchadzaju do tunela
    this.segR = [];
    this.segI = [];
    this.rg = new Map();
    this.decks = new Map();
    this.dk = [];
    for (const r of this.roads) {
      if (r.br && r.dy) {
        // mostovka: vlastna vyska v kazdom bode, na koncoch presahuje na najazd
        const ey = (e) => {
            const t = this.h(e[0], e[1]) + 0.03,
              y = e[2] - Y0;
            return Math.abs(t - y) < 1 ? t : y;
          },
          P = [],
          e0 = r.ext[0],
          e1 = r.ext[1];
        if (e0) P.push([e0[0], e0[1], ey(e0)]);
        for (let i = 0; i < r.n; i++)
          P.push([r.p[i * 2], r.p[i * 2 + 1], r.dy[i] - Y0]);
        if (e1) P.push([e1[0], e1[1], ey(e1)]);
        r.dp = P;
        r.ds = [];
        for (let i = 0; i + 1 < P.length; i++) {
          const [ax, az, ay] = P[i],
            [bx, bz, by] = P[i + 1],
            dx = bx - ax,
            dz = bz - az,
            l = Math.hypot(dx, dz);
          if (l < 0.05) continue;
          const s = {
            r,
            ax,
            az,
            dx: dx / l,
            dz: dz / l,
            l,
            y0: ay,
            y1: by,
            hw: r.w / 2 + 0.3,
            a: i === 0,
            b: i === P.length - 2,
          };
          this.dk.push(s);
          r.ds.push(s);
          for (
            let a = Math.floor((Math.min(ax, bx) - s.hw) / 64);
            a <= Math.floor((Math.max(ax, bx) + s.hw) / 64);
            a++
          )
            for (
              let b = Math.floor((Math.min(az, bz) - s.hw) / 64);
              b <= Math.floor((Math.max(az, bz) + s.hw) / 64);
              b++
            ) {
              const k = key(a, b);
              let d = this.decks.get(k);
              if (!d) this.decks.set(k, (d = []));
              d.push(s);
            }
        }
      }
      for (let i = 0; i < r.n - 1; i++) {
        const id = this.segR.length;
        this.segR.push(r.id);
        this.segI.push(i);
        const x0 = Math.min(r.p[i * 2], r.p[i * 2 + 2]) - r.w / 2,
          x1 = Math.max(r.p[i * 2], r.p[i * 2 + 2]) + r.w / 2,
          z0 = Math.min(r.p[i * 2 + 1], r.p[i * 2 + 3]) - r.w / 2,
          z1 = Math.max(r.p[i * 2 + 1], r.p[i * 2 + 3]) + r.w / 2;
        for (let a = Math.floor(x0 / 64); a <= Math.floor(x1 / 64); a++)
          for (let b = Math.floor(z0 / 64); b <= Math.floor(z1 / 64); b++) {
            const k = key(a, b);
            let l = this.rg.get(k);
            if (!l) this.rg.set(k, (l = []));
            l.push(id);
          }
      }
    }
    // graf pre navigaciu
    const id = new Map(),
      nx = [],
      nz = [],
      adj = [];
    const node = (x, z) => {
      const k = x * 4194304 + z;
      let i = id.get(k);
      if (i == null) {
        id.set(k, (i = nx.length));
        nx.push(x / 20);
        nz.push(z / 20);
        adj.push([]);
      }
      return i;
    };
    const V = [0, 90, 80, 70, 60, 45, 38, 15, 14, 10];
    for (const r of this.roads) {
      if (r.c > 8 || (r.sf === 2 && r.c === 8)) continue;
      const c = [...new Set([0, ...r.j, r.n - 1])].sort((a, b) => a - b);
      for (let q = 0; q + 1 < c.length; q++) {
        const a = c[q],
          b = c[q + 1],
          A = node(r.k[a * 2], r.k[a * 2 + 1]),
          B = node(r.k[b * 2], r.k[b * 2 + 1]),
          len = r.L[b] - r.L[a],
          cost = len / V[r.c];
        adj[A].push({ to: B, r, a, b, len, cost });
        if (!r.ow) adj[B].push({ to: A, r, a: b, b: a, len, cost });
      }
    }
    for (const r of this.roads) r.k = null;
    this.g = { nx, nz, adj };
    // len najvacsia suvisla cast grafu
    const comp = new Int32Array(nx.length).fill(-1);
    let best = 0,
      bs = 0;
    const und = adj.map(() => []);
    adj.forEach((l, i) =>
      l.forEach((e) => {
        und[i].push(e.to);
        und[e.to].push(i);
      }),
    );
    for (let i = 0, c = 0; i < nx.length; i++)
      if (comp[i] < 0) {
        const st = [i];
        comp[i] = c;
        let n = 0;
        while (st.length) {
          const a = st.pop();
          n++;
          for (const b of und[a])
            if (comp[b] < 0) {
              comp[b] = c;
              st.push(b);
            }
        }
        if (n > bs) {
          bs = n;
          best = c;
        }
        c++;
      }
    this.g.ok = comp.map((c) => (c === best ? 1 : 0));
  }
  segAt(x, z, id, out) {
    const r = this.roads[this.segR[id]],
      i = this.segI[id],
      ax = r.p[i * 2],
      az = r.p[i * 2 + 1],
      dx = r.p[i * 2 + 2] - ax,
      dz = r.p[i * 2 + 3] - az,
      L = dx * dx + dz * dz || 1e-6;
    let t = ((x - ax) * dx + (z - az) * dz) / L;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    out.t = t;
    out.i = i;
    out.r = r;
    out.x = ax + dx * t;
    out.z = az + dz * t;
    const l = Math.sqrt(L);
    out.dx = dx / l;
    out.dz = dz / l;
    out.d = Math.hypot(x - out.x, z - out.z);
    return out;
  }
  nearest(x, z, maxd = 60, ok = (r) => r.c <= 8) {
    let best = null;
    const o = {},
      a0 = Math.floor((x - maxd) / 64),
      a1 = Math.floor((x + maxd) / 64),
      b0 = Math.floor((z - maxd) / 64),
      b1 = Math.floor((z + maxd) / 64);
    for (let a = a0; a <= a1; a++)
      for (let b = b0; b <= b1; b++)
        for (const id of this.rg.get(key(a, b)) || []) {
          if (!ok(this.roads[this.segR[id]])) continue;
          this.segAt(x, z, id, o);
          if (o.d < maxd && (!best || o.d < best.d)) best = { ...o };
        }
    return best;
  }
  // vyska mostovky v bode; y = odkial sa pozerame (pod mostom ostava teren)
  deck(x, z, y = 1e9) {
    const d = this.decks.get(key(Math.floor(x / 64), Math.floor(z / 64)));
    let g = -1e9,
      u = -1e9;
    if (d)
      for (const s of d) {
        const px = x - s.ax,
          pz = z - s.az,
          q = px * s.dx + pz * s.dz;
        if (q < (s.a ? -0.2 : -s.hw) || q > s.l + (s.b ? 0.2 : s.hw)) continue;
        const t = q < 0 ? 0 : q > s.l ? 1 : q / s.l,
          c = Math.abs(px * -s.dz + pz * s.dx);
        if (
          c > s.hw ||
          ((q < 0 || q > s.l) && Math.hypot(c, q < 0 ? q : q - s.l) > s.hw)
        )
          continue;
        const dy = s.y0 + (s.y1 - s.y0) * t;
        if (y > dy - 1.3) {
          if (q < 0 || q > s.l) {
            if (dy > u) u = dy;
          } else if (dy > g) g = dy;
        }
      }
    return u > g + 1.2 ? u : g;
  }
  ground(x, z, y = 1e9) {
    const q = this.roof(x, z),
      g = q != null && y > q - 1.3 ? q : this.hr(x, z),
      d = this.deck(x, z, y);
    return d > g ? d : g;
  }
  surface(x, z) {
    const rp = this.ramp(x, z);
    if (rp) return rp.t === 1 ? 1 : rp.t === 2 ? 3 : 2; // 0 asfalt, 1 dlazba, 2 nespevnene, 3 trava, 4 les, 5 voda, 6 pole
    let b = -1,
      bc = 99;
    const o = (this._s ||= {});
    for (const id of this.rg.get(key(Math.floor(x / 64), Math.floor(z / 64))) ||
      []) {
      this.segAt(x, z, id, o);
      if (o.d <= o.r.w / 2 + 0.3 && o.r.c < bc) {
        bc = o.r.c;
        b = o.r.sf;
      }
    }
    if (b >= 0) return b;
    const m = this.mask(x, z);
    return m === 9 || m === 6
      ? 0
      : m === 4
        ? 5
        : m === 3
          ? 4
          : m === 2
            ? 6
            : m === 13
              ? 2
              : 3;
  }
  // je bod mimo ciest aspon o m metrov?
  off(x, z, m) {
    const o = (this._of ||= {});
    for (const id of this.rg.get(key(Math.floor(x / 64), Math.floor(z / 64))) ||
      []) {
      const r = this.roads[this.segR[id]];
      if (r.tu) continue;
      this.segAt(x, z, id, o);
      if (o.d < r.w / 2 + m) return false;
    }
    return true;
  }
  // kde rastie trava: 0 nic, 1 luka, 2 travnik pri domoch, 3 pole, 4 podrast v lese, 5 zjazdovka
  grassAt(x, z, mg = 0) {
    if (this.inCut(x, z)) return 0;
    const rp = this.ramp(x, z);
    if (rp)
      return rp.t === 1 || mg
        ? 0
        : rp.t === 2
          ? 2
          : Math.abs((x - rp.x) * rp.c - (z - rp.z) * rp.s) > rp.W * 0.36
            ? 1
            : 0;
    const m = this.mask(x, z),
      k =
        m === 14
          ? 5
          : m === 1 || m === 10 || m === 11 || m === 0
            ? 1
            : m === 5 || m === 12
              ? 2
              : m === 2
                ? 3
                : m === 3
                  ? 4
                  : m === 7
                    ? 1
                    : 0;
    if (!k) return 0;
    // na dlazdenych dvoroch a parkoviskach trava nerastie
    if ((k === 2 || m === 7) && this.green(x, z) === 0) return 0;
    const o = (this._ga ||= {});
    for (const id of this.rg.get(key(Math.floor(x / 64), Math.floor(z / 64))) ||
      []) {
      const r = this.roads[this.segR[id]];
      this.segAt(x, z, id, o);
      if (o.d <= r.w / 2 + (r.sf === 2 ? 0.05 : 0.4) + mg && !r.br && !r.tu)
        return 0;
    }
    return k;
  }
  nodeNear(x, z, mc = 6) {
    let b = -1,
      bd = 1e18;
    const { nx, nz, adj, ok } = this.g;
    for (let i = 0; i < nx.length; i++) {
      if (!ok[i]) continue;
      const d = (nx[i] - x) ** 2 + (nz[i] - z) ** 2;
      if (d < bd && adj[i].some((e) => e.r.c <= mc)) {
        bd = d;
        b = i;
      }
    }
    return b;
  }
  route(ax, az, bx, bz, used) {
    // used: useky, ktorym sa ma trasa vyhnut (okruhy)
    const uk = (r, a, b) =>
      (r.no ??= this.roads.indexOf(r)) + ":" + Math.min(a, b);
    const { nx, nz, adj } = this.g,
      s = this.nodeNear(ax, az),
      t = this.nodeNear(bx, bz);
    if (s < 0 || t < 0) return null;
    const g = new Map([[s, 0]]),
      from = new Map(),
      heap = [[0, s]],
      done = new Set(),
      hh = (i) => Math.hypot(nx[i] - nx[t], nz[i] - nz[t]) / 90;
    const push = (v) => {
        let i = heap.push(v) - 1;
        while (i) {
          const p = (i - 1) >> 1;
          if (heap[p][0] <= heap[i][0]) break;
          [heap[p], heap[i]] = [heap[i], heap[p]];
          i = p;
        }
      },
      pop = () => {
        const r = heap[0],
          l = heap.pop();
        if (heap.length) {
          heap[0] = l;
          let i = 0;
          for (;;) {
            let c = 2 * i + 1;
            if (c >= heap.length) break;
            if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
            if (heap[i][0] <= heap[c][0]) break;
            [heap[c], heap[i]] = [heap[i], heap[c]];
            i = c;
          }
        }
        return r;
      };
    while (heap.length) {
      const [, u] = pop();
      if (u === t) break;
      if (done.has(u)) continue;
      done.add(u);
      const gu = g.get(u);
      for (const e of adj[u]) {
        const v = gu + (used?.has(uk(e.r, e.a, e.b)) ? e.cost * 6 : e.cost);
        if (v < (g.get(e.to) ?? 1e18)) {
          g.set(e.to, v);
          from.set(e.to, [u, e]);
          push([v + hh(e.to), e.to]);
        }
      }
    }
    if (s !== t && !from.has(t)) return null;
    const es = [];
    for (let c = t; c !== s; ) {
      const [u, e] = from.get(c);
      es.push(e);
      used?.add(uk(e.r, e.a, e.b));
      c = u;
    }
    es.reverse();
    const P = [[nx[s], nz[s], 6]];
    for (const e of es) {
      const st = e.b > e.a ? 1 : -1;
      for (let i = e.a + st; ; i += st) {
        P.push([e.r.p[i * 2], e.r.p[i * 2 + 1], e.r.w]);
        if (i === e.b) break;
      }
    }
    let len = 0;
    for (let i = 1; i < P.length; i++)
      len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    return { pts: P, len };
  }
  initBuildings(b) {
    this.bld = b.map((q, id) => {
      const p = q[9].map((r) => {
          const f = new Float32Array(r.length);
          for (let i = 0; i < r.length; i++) f[i] = r[i] / 20;
          return f;
        }),
        o = p[0];
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9,
        lo = 1e9,
        hi = -1e9;
      for (let i = 0; i < o.length; i += 2) {
        x0 = Math.min(x0, o[i]);
        x1 = Math.max(x1, o[i]);
        z0 = Math.min(z0, o[i + 1]);
        z1 = Math.max(z1, o[i + 1]);
        const h = this.h(o[i], o[i + 1]);
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
      }
      return {
        id,
        t: q[0],
        h: q[1],
        m: q[2],
        rs: q[3],
        rh: q[4],
        c: q[5],
        rc: q[6],
        n: this.strs[q[7]],
        s: q[8],
        p,
        x0,
        x1,
        z0,
        z1,
        lo,
        hi,
        y: q[10] ? q[10] - Y0 : lo * 0.4 + hi * 0.6,
        ro: q[11] || 0,
        sh: q[12] || 0,
        f: q[13] || 0,
        st: q[14] || 0,
        gx: q[15] || 0,
        gz: q[16] || 0,
        tw: q.length > 17 ? q.slice(17) : null,
      };
    });
    this.bg = new Map();
    for (const q of this.bld)
      for (let a = Math.floor(q.x0 / 48); a <= Math.floor(q.x1 / 48); a++)
        for (let c = Math.floor(q.z0 / 48); c <= Math.floor(q.z1 / 48); c++) {
          const k = key(a, c);
          let l = this.bg.get(k);
          if (!l) this.bg.set(k, (l = []));
          l.push(q);
        }
  }
  // je bod v pruhu inej cesty v rovnakej vyske? (cesta popod most sa nerata)
  inRoad(x, z, y, r, m) {
    const o = (this._ir ||= {});
    for (const a of [-2, 2])
      for (const b of [-2, 2])
        for (const id of this.rg.get(
          key(Math.floor((x + a) / 64), Math.floor((z + b) / 64)),
        ) || []) {
          const q = this.roads[this.segR[id]];
          if (q === r || q.tu) continue;
          this.segAt(x, z, id, o);
          if (o.d >= q.w / 2 + m) continue;
          if (!q.ds) {
            if (y - this.h(x, z) < 1.5) return true;
            continue;
          }
          for (const s of q.ds) {
            const t = (x - s.ax) * s.dx + (z - s.az) * s.dz;
            if (t < -1 || t > s.l + 1) continue;
            const k = Math.max(0, Math.min(1, t / s.l));
            if (Math.abs(s.y0 + (s.y1 - s.y0) * k - y) < 1.5) return true;
          }
        }
    return false;
  }
  // mosty: os dosky (r.ax) a zabradlia (brl) ako suvisle ciary. Zabradlie nikdy netrci do inej cesty a na najazde je len tam, kde je vedla neho zraz
  bridgeRails() {
    this.brl = [];
    for (const r of this.roads) {
      if (!r.ds?.length) continue;
      const P = r.dp.filter(
          (p, i) => !i || Math.hypot(p[0] - r.dp[i - 1][0], p[1] - r.dp[i - 1][1]) >= 0.05,
        ),
        n = P.length,
        D = [];
      for (let i = 0; i + 1 < n; i++) {
        const x = P[i + 1][0] - P[i][0],
          z = P[i + 1][1] - P[i][1],
          l = Math.hypot(x, z);
        D.push([x / l, z / l, l]);
      }
      const N = P.map((_, i) => {
          const a = D[Math.max(0, i - 1)],
            b = D[Math.min(n - 2, i)],
            x = -a[1] - b[1],
            z = a[0] + b[0],
            l = Math.hypot(x, z) || 1,
            m = Math.min(1.4, 2 / l);
          return [(x / l) * m, (z / l) * m];
        }),
        ext = (i) => (!i && r.ext[0]) || (i === n - 2 && r.ext[1]),
        go = (step, f) => {
          for (let i = 0; i + 1 < n; i++) {
            const m = Math.max(1, Math.ceil(D[i][2] / step));
            for (let k = i ? 1 : 0; k <= m; k++) {
              const t = k / m,
                L = (a, b) => a + (b - a) * t;
              f({
                x: L(P[i][0], P[i + 1][0]),
                z: L(P[i][1], P[i + 1][1]),
                y: L(P[i][2], P[i + 1][2]),
                nx: L(N[i][0], N[i + 1][0]),
                nz: L(N[i][1], N[i + 1][1]),
                e: !!ext(i),
                v: k === m && i + 2 < n,
              });
            }
          }
        };
      r.ax = [];
      go(1, (p) => {
        p.in = this.inRoad(p.x, p.z, p.y, r, 0.2);
        r.ax.push(p);
      });
      if (r.len <= 2.5) continue;
      for (const s of [-1, 1]) {
        const off = (r.w / 2 + 0.32) * s;
        let c = [],
          l = 0;
        const end = () => {
          if (l > 1.2) this.brl.push({ r, s, p: c.filter((q, i) => !i || i === c.length - 1 || q.v) });
          c = [];
          l = 0;
        };
        go(0.35, (p) => {
          const x = p.x + p.nx * off,
            z = p.z + p.nz * off,
            ok =
              (!p.e ||
                p.y - this.h(x + p.nx * s * 0.9, z + p.nz * s * 0.9) > 0.45) &&
              !this.inRoad(x, z, p.y, r, 0.25);
          let q = c.at(-1);
          // kratka medzera v zalomeni (nie krizovatka) sa preklenie
          if (!ok) {
            if (
              q &&
              (Math.hypot(x - q.x, z - q.z) > 1.4 || this.inRoad(x, z, p.y, r, 0.1))
            )
              end();
            return;
          }
          if (q && Math.hypot(x - q.x, z - q.z) > 1.4) {
            end();
            q = null;
          }
          if (q) l += Math.hypot(x - q.x, z - q.z);
          c.push({ x, z, y: p.y, nx: p.nx, nz: p.nz, v: p.v });
        });
        end();
      }
    }
  }
  // ploty a mury ako usecky v mriezke 16 m: [ax, az, bx, bz, vyska, pol hrubky, druh]; zabradlia mostov maju navyse vysku oboch koncov
  initFences() {
    this.fg = new Map();
    const E = this.brl.flatMap(({ p }) =>
        p.slice(1).map((b, i) => {
          const a = p[i];
          return [a.x, a.z, b.x, b.z, 1.05, 0.05, 17, a.y, b.y];
        }),
      );
    for (const f of [...this.fences, ...E.map((s) => ({ s, p: s.slice(0, 4) }))])
      for (let i = 0; i + 3 < f.p.length; i += 2) {
        const s = f.s || [
            f.p[i],
            f.p[i + 1],
            f.p[i + 2],
            f.p[i + 3],
            f.k === 2 ? 1.4 : f.k === 3 ? 0.8 : f.k === 4 ? 0.3 : f.h,
            f.k === 1 || f.k === 4 || (f.k > 7 && f.k !== 9 && f.k !== 12 && f.k !== 17)
              ? 0.17
              : f.k === 2
                ? 0.3
                : 0.05,
            f.k,
          ],
          l = Math.hypot(s[2] - s[0], s[3] - s[1]);
        if (l > 0.05) this.addSeg(s, l);
      }
  }
  addSeg(s, l) {
    const n = Math.max(1, Math.ceil(l / 4)),
      C = 16,
      seen = new Set();
    for (let q = 0; q <= n; q++) {
      const x = s[0] + ((s[2] - s[0]) * q) / n,
        z = s[1] + ((s[3] - s[1]) * q) / n;
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        const k = key(Math.floor((x + a) / C), Math.floor((z + b) / C));
        if (seen.has(k)) continue;
        seen.add(k);
        let g = this.fg.get(k);
        if (!g) this.fg.set(k, (g = []));
        g.push(s);
      }
    }
  }
  // pevna prekazka mimo plotov z mapy (muriky, stlpy, lavicky): spodok na oboch koncoch, vyska, pol hrubky
  seg(ax, az, bx, bz, ya, yb, h, t = 0.12) {
    const l = Math.hypot(bx - ax, bz - az);
    if (l > 0.05) this.addSeg([ax, az, bx, bz, h, t, 17, ya, yb], l);
  }
  // zarez pred tunelom: rovny chodnik nad opornym murom (teren pod nim je vyhlbeny), inde null
  initCuts() {
    for (const c of (this.cuts ||= [])) {
      const p = c.p;
      c.b = [1e9, 1e9, -1e9, -1e9];
      for (let i = 0; i < p.length; i += 6) {
        c.b[0] = Math.min(c.b[0], p[i] - 16);
        c.b[1] = Math.min(c.b[1], p[i + 1] - 16);
        c.b[2] = Math.max(c.b[2], p[i] + 16);
        c.b[3] = Math.max(c.b[3], p[i + 1] + 16);
      }
      // pri portali chodnik plynulo nadvazuje na strechu tunela, aby tam nebol schod
      const dx = p[6] - p[0],
        dz = p[7] - p[1],
        l = Math.hypot(dx, dz),
        at = (d) => {
          const x = p[0] - (dx / l) * 0.6 - (dz / l) * c.g * d,
            z = p[1] - (dz / l) * 0.6 + (dx / l) * c.g * d;
          return (this.roof(x, z) ?? this.h(x, z)) + Y0;
        },
        e = at(7) - p[4],
        f = at(13) - p[5];
      for (let i = 0; i < 9 && i * 6 < p.length; i++) {
        const k = 1 - i / 9,
          s = k * k * (3 - 2 * k);
        p[i * 6 + 4] += e * s;
        p[i * 6 + 5] += f * s;
      }
    }
  }
  // zakrytie medzery pri portaloch: a, b = vyska chodnika na lavom a pravom mure
  initLids() {
    const L = [];
    for (const r of this.cuts || []) {
      const l = (this.cuts || []).find((c) => c !== r && c.g < 0 && Math.hypot(c.p[0] - r.p[0], c.p[1] - r.p[1]) < 1);
      if (r.g < 0 || !l) continue;
      const p = r.p,
        n = Math.hypot(p[6] - p[0], p[7] - p[1]);
      L.push({
        x: p[0],
        z: p[1],
        dx: (p[6] - p[0]) / n,
        dz: (p[7] - p[1]) / n,
        w: Math.max(p[3], l.p[3]) + 0.3,
        a: l.p[4] - Y0,
        b: p[4] - Y0,
      });
    }
    this.lids = L;
  }
  // ako daleko pred portalom tunela bod lezi (0 = nie je pred ziadnym): strecha tam uz nesmie siahat
  before(x, z) {
    for (const c of this.cuts || []) {
      const b = c.b,
        p = c.p;
      if (!b || x < b[0] || z < b[1] || x > b[2] || z > b[3]) continue;
      const l = Math.hypot(p[6] - p[0], p[7] - p[1]),
        dx = (p[6] - p[0]) / l,
        dz = (p[7] - p[1]) / l,
        s = (x - p[0]) * dx + (z - p[1]) * dz;
      if (s > 0 && s < 14 && Math.abs((x - p[0]) * dz - (z - p[1]) * dx) < 15) return s;
    }
    return 0;
  }
  // je bod v zareze alebo na chodniku nad nim? (nerastie tam trava)
  inCut(x, z) {
    for (const c of this.cuts || []) {
      const b = c.b;
      if (!b || x < b[0] || z < b[1] || x > b[2] || z > b[3]) continue;
      for (let i = 0; i < c.p.length; i += 6) if (Math.hypot(c.p[i] - x, c.p[i + 1] - z) < 14) return true;
    }
    return false;
  }
  cutTop(x, z) {
    let Y = null,
      m = 1e9;
    for (const c of this.cuts || []) {
      const b = c.b,
        p = c.p;
      if (!b || x < b[0] || z < b[1] || x > b[2] || z > b[3]) continue;
      for (let i = 0; i + 11 < p.length; i += 6) {
        const dx = p[i + 6] - p[i],
          dz = p[i + 7] - p[i + 1],
          L = dx * dx + dz * dz,
          q = ((x - p[i]) * dx + (z - p[i + 1]) * dz) / L;
        if (q < -0.03 || q > 1.03) continue;
        const d = ((z - p[i + 1]) * dx - (x - p[i]) * dz) / Math.sqrt(L) * c.g,
          w = p[i + 3] + (p[i + 9] - p[i + 3]) * q;
        if (d < w - 0.05 || d > w + 9.25 || d > m) continue;
        m = d;
        const t = p[i + 4] + (p[i + 10] - p[i + 4]) * q,
          o = p[i + 5] + (p[i + 11] - p[i + 5]) * q,
          s = Math.max(8.5, w + 1);
        Y = (d < s ? t : t + ((o - t) * (d - s)) / (w + 9.3 - s)) - Y0;
      }
    }
    return Y;
  }
  // skoky: r = [x, z, smer, dlzka, sirka, vyska, druh]; 0 hlina, 1 drevo, 2 travnaty hrb
  initRamps() {
    this.rpg = new Map();
    this.trk ||= new Set();
    (this.ramps ||= []).forEach((r, id) => {
      const s = Math.sin(r[2]),
        c = Math.cos(r[2]),
        q = {
          id,
          x: r[0],
          z: r[1],
          a: r[2],
          s,
          c,
          L: r[3],
          W: r[4],
          H: r[5],
          t: r[6],
          y: this.h(r[0], r[1]),
        },
        seen = new Set();
      this.ramps[id] = q;
      for (let u = -2; u <= q.L + 4; u += 2)
        for (let v = -q.W / 2 - 2; v <= q.W / 2 + 2; v += 2) {
          const k = key(
            Math.floor((q.x + s * u + c * v) / 16),
            Math.floor((q.z + c * u - s * v) / 16),
          );
          if (seen.has(k)) continue;
          seen.add(k);
          this.rpg.has(k) ? this.rpg.get(k).push(q) : this.rpg.set(k, [q]);
        }
      for (let u = -20; u <= 52; u += 2.5)
        for (let v = -q.W / 2 - 2; v <= q.W / 2 + 2; v += 2)
          this.trk.add(this.tk(q.x + s * u + c * v, q.z + c * u - s * v));
    });
  }
  ramp(x, z) {
    const l = this.rpg.get(key(Math.floor(x / 16), Math.floor(z / 16)));
    if (l)
      for (const q of l) {
        const dx = x - q.x,
          dz = z - q.z,
          u = dx * q.s + dz * q.c,
          v = Math.abs(dx * q.c - dz * q.s),
          sd = q.t === 1 ? 0 : 1.4,
          bk = q.t ? 0 : 2;
        if (u > 0 && u < q.L + bk && v < q.W / 2 + sd) return q;
      }
    return null;
  }
  // o kolko skok zdviha povrch
  bump(x, z) {
    const q = this.ramp(x, z);
    if (!q) return 0;
    const dx = x - q.x,
      dz = z - q.z,
      u = dx * q.s + dz * q.c,
      v = Math.abs(dx * q.c - dz * q.s),
      e = q.t === 1 || v < q.W / 2 ? 0 : (v - q.W / 2) / 1.4,
      g = 1 - e * e * (3 - 2 * e);
    if (q.t === 1) return (q.H * u) / q.L;
    if (q.t === 2) return q.H * 0.5 * (1 - Math.cos((u / q.L) * 6.2832)) * g;
    const b = u < q.L ? Math.pow(u / q.L, 1.8) : 1 - (u - q.L) / 2;
    return q.H * (u < q.L ? b : b * b * (3 - 2 * b)) * g;
  }
  hr(x, z) {
    return this.h(x, z) + this.bump(x, z);
  }
  // horna hrana plota v bode; oporny mur siaha len po vyssi z oboch svahov
  fenceTop(s, x, z) {
    if (s[6] !== 4) return this.top(x, z) + s[4];
    const l = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1,
      nx = (-(s[3] - s[1]) / l) * 1.6,
      nz = ((s[2] - s[0]) / l) * 1.6;
    return (
      Math.max(
        this.top(x, z),
        this.top(x + nx, z + nz),
        this.top(x - nx, z - nz),
      ) + s[4]
    );
  }
  // o.px, o.pz = kde bol kruh naposledy: ani v rychlosti neprejde na druhu stranu
  hitFences(o, r, y) {
    let hit = false;
    const C = 16,
      pv = o.px != null && Math.abs(o.x - o.px) + Math.abs(o.z - o.pz) < 9,
      X = pv ? o.px : o.x,
      Z = pv ? o.pz : o.z,
      a0 = Math.floor((Math.min(o.x, X) - r) / C),
      a1 = Math.floor((Math.max(o.x, X) + r) / C),
      b0 = Math.floor((Math.min(o.z, Z) - r) / C),
      b1 = Math.floor((Math.max(o.z, Z) + r) / C);
    for (let q = 0; q < 2; q++) {
      let any = false;
      for (let a = a0; a <= a1; a++)
        for (let b = b0; b <= b1; b++)
          for (const s of this.fg.get(key(a, b)) || []) {
            const dx = s[2] - s[0],
              dz = s[3] - s[1],
              L2 = dx * dx + dz * dz,
              l = Math.sqrt(L2);
            let t = ((o.x - s[0]) * dx + (o.z - s[1]) * dz) / L2;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            let qx = s[0] + dx * t,
              qz = s[1] + dz * t,
              ex = o.x - qx,
              ez = o.z - qz,
              d = Math.hypot(ex, ez),
              R = r + s[5],
              cr = 0;
            if (pv) {
              const c0 = dx * (Z - s[1]) - dz * (X - s[0]),
                c1 = dx * (o.z - s[1]) - dz * (o.x - s[0]);
              if (c0 * c1 < 0) {
                const u = c0 / (c0 - c1),
                  v =
                    ((X + (o.x - X) * u - s[0]) * dx +
                      (Z + (o.z - Z) * u - s[1]) * dz) /
                    L2;
                if (v > -0.02 && v < 1.02) {
                  cr = c0 > 0 ? 1 : -1;
                  const w = v < 0 ? 0 : v > 1 ? 1 : v;
                  if (d >= R) {
                    qx = s[0] + dx * w;
                    qz = s[1] + dz * w;
                  }
                }
              }
            }
            if (!cr && d >= R) continue;
            const br = s[7] != null,
              tp = br ? s[7] + (s[8] - s[7]) * t + s[4] : this.fenceTop(s, qx, qz);
            if (y > tp - 0.12 || y < tp - s[4] - (br ? 1 : 3.2)) continue;
            let nx, nz;
            if (cr || d < 1e-4) {
              const k = cr || 1;
              nx = (-dz / l) * k;
              nz = (dx / l) * k;
            } else {
              nx = ex / d;
              nz = ez / d;
            }
            o.x = qx + nx * (R + 0.004);
            o.z = qz + nz * (R + 0.004);
            o.nx = nx;
            o.nz = nz;
            hit = any = true;
          }
      if (!any) break;
    }
    return hit;
  }
  // vytlaci kruh z budov a plotov; vrati true pri naraze, normala v o.nx,o.nz
  collide(o, r, y) {
    let hit = this.hitFences(o, r, y);
    const seen = new Set();
    for (
      let a = Math.floor((o.x - r) / 48);
      a <= Math.floor((o.x + r) / 48);
      a++
    )
      for (
        let c = Math.floor((o.z - r) / 48);
        c <= Math.floor((o.z + r) / 48);
        c++
      )
        for (const b of this.bg.get(key(a, c)) || []) {
          if (
            seen.has(b.id) ||
            b.t === 8 ||
            o.x < b.x0 - r ||
            o.x > b.x1 + r ||
            o.z < b.z0 - r ||
            o.z > b.z1 + r ||
            y + 1.7 < b.y + b.m ||
            y > b.y + b.h
          )
            continue;
          seen.add(b.id);
          let ins = false,
            bd = 1e9,
            bx = 0,
            bz = 0,
            nx = 0,
            nz = 0;
          for (const p of b.p)
            for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) {
              const ax = p[j],
                az = p[j + 1],
                dx = p[i] - ax,
                dz = p[i + 1] - az;
              if (
                p[i + 1] > o.z !== az > o.z &&
                o.x < ((ax - p[i]) * (o.z - p[i + 1])) / (az - p[i + 1]) + p[i]
              )
                ins = !ins;
              let t =
                ((o.x - ax) * dx + (o.z - az) * dz) / (dx * dx + dz * dz || 1);
              t = t < 0 ? 0 : t > 1 ? 1 : t;
              const qx = ax + dx * t,
                qz = az + dz * t,
                d = Math.hypot(o.x - qx, o.z - qz);
              if (d < bd) {
                bd = d;
                bx = qx;
                bz = qz;
                const l = Math.hypot(dx, dz) || 1;
                nx = dz / l;
                nz = -dx / l;
              }
            }
          if (ins || bd < r) {
            if (!ins && bd > 1e-4) {
              nx = (o.x - bx) / bd;
              nz = (o.z - bz) / bd;
            }
            o.x = bx + nx * (r + 0.005);
            o.z = bz + nz * (r + 0.005);
            o.nx = nx;
            o.nz = nz;
            hit = true;
          }
        }
    if (hit && o.px != null) this.hitFences(o, r, y);
    return hit;
  }
  place(x, z) {
    let b = null,
      bd = 1e9;
    for (const p of this.places) {
      if (p.k === "peak") continue;
      const d = Math.hypot(p.x - x, p.z - z) * (p.k === "town" ? 0.7 : 1);
      if (d < bd) {
        bd = d;
        b = p;
      }
    }
    return b;
  }
}
