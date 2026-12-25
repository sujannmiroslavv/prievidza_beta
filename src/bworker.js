// Worker: z podorysov vyrobi 3D geometriu budov.
import { ShapeUtils, Vector2 } from "three";
const NAMED = {
  white: "#f2f2ee",
  grey: "#9a9a9a",
  gray: "#9a9a9a",
  red: "#a8442f",
  brown: "#7a5138",
  yellow: "#e6cf85",
  beige: "#dccfae",
  green: "#8fae86",
  blue: "#7f9dbb",
  orange: "#d8925a",
  black: "#333333",
  maroon: "#7c2f25",
  silver: "#b9bdc0",
  pink: "#dcaaa4",
  tan: "#cdb48b",
};
// farba strechy zo snimky -> odtien pre texturu so svetlostou 0.5
const tint = (c, k) =>
  c.map((q) =>
    Math.round(255 * Math.min(1, k * (q / 255) ** 2.2) ** (1 / 2.2)),
  );
const hex = (c) => {
  if (!c) return null;
  if (typeof c === "number") return [c >> 16, (c >> 8) & 255, c & 255];
  c = NAMED[String(c).toLowerCase()] || c;
  let m = /^#?([0-9a-f]{6})$/i.exec(c);
  if (!m) {
    const s = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(c);
    if (!s) return null;
    m = [0, s[1] + s[1] + s[2] + s[2] + s[3] + s[3]];
  }
  const n = parseInt(m[1], 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const PAL = {
  // omietky, ake su v hornonitrianskych obciach: vela bielej, kremovej a bezovej, menej farebnych
  house: [
    "#f1efe8", "#eeebe2", "#f4f2ec", "#e9e4d6", "#efe7d3", "#ece0c4",
    "#e6d8b8", "#ead9b0", "#e8d29c", "#e2cfa6", "#dccdb2", "#d6c8ae",
    "#d2c4a8", "#cfc6b6", "#c9c2b4", "#dcd9d2", "#cfcfcb", "#b9b9b6",
    "#e3c3a0", "#dfb592", "#d9a883", "#cdd3bb", "#bfcbb0", "#c4cfd4",
    "#e9e6dc", "#f0ede4",
  ],
  sokel: ["#8d8982", "#7b766e", "#a39c90", "#6b5a4e", "#75655a", "#9a948a"],
  lem: ["#6b4a35", "#5a4032", "#d8d6d0", "#4c4d50", "#7a5a42", "#eceae4"],
  dvere: ["#6b4630", "#7d5538", "#4b4e52", "#8a8f94", "#5b3d2b", "#e6e3dc"],
  block: [
    "#e9dcc0",
    "#dfe3dd",
    "#e7c994",
    "#c6d5c2",
    "#e2b48f",
    "#c7d3dd",
    "#dccfbc",
    "#d8d8d2",
  ],
  roof: [
    "#a5563d",
    "#9a4a34",
    "#7d4233",
    "#b0664a",
    "#6a4a40",
    "#575555",
    "#8a4a38",
    "#4c4a4b",
  ],
  ind: ["#c9ced1", "#aebcc6", "#d8d3c4", "#9fb0a6"],
  shed: ["#cfc8b8", "#b9b2a4", "#a99f8e", "#d6d2c6"],
  acc: ["#c2793f", "#7f9f6e", "#6f93b3", "#b5573f", "#cfa64a", "#8a8f94"],
};
for (const k in PAL) PAL[k] = PAL[k].map(hex);
const WHITE = [255, 255, 255];
// moderne kostoly bez veze
const NOTW = new Set(["Kostol sv. Jozefa Robotníka", "Kostol Krista Kráľa", "Kostol sv. Cyrila a Metoda", "svätého Michala, archanjela"]);
onmessage = ({ data: { id, list, lod, ox, oz } }) => {
  let cap = 40000,
    n = 0,
    P = new Float32Array(cap * 3),
    N = new Int8Array(cap * 4),
    U = new Float32Array(cap * 2),
    C = new Uint8Array(cap * 4),
    L = new Uint8Array(cap * 4),
    I = [],
    seed = 0;
  const grow = () => {
    cap *= 2;
    const g = (A, k) => {
      const b = new A.constructor(cap * k);
      b.set(A);
      return b;
    };
    P = g(P, 3);
    N = g(N, 4);
    U = g(U, 2);
    C = g(C, 4);
    L = g(L, 4);
  };
  const v = (x, y, z, nx, ny, nz, u, w, c, l) => {
    if (n + 1 >= cap) grow();
    P[n * 3] = x - ox;
    P[n * 3 + 1] = y;
    P[n * 3 + 2] = z - oz;
    N[n * 4] = nx * 127;
    N[n * 4 + 1] = ny * 127;
    N[n * 4 + 2] = nz * 127;
    U[n * 2] = u;
    U[n * 2 + 1] = w;
    C[n * 4] = c[0];
    C[n * 4 + 1] = c[1];
    C[n * 4 + 2] = c[2];
    C[n * 4 + 3] = 255;
    L[n * 4] = l;
    L[n * 4 + 1] = seed;
    return n++;
  };
  // konvexna plocha; normala sa dopocita a otoci podla smeru d
  const face = (q, uv, c, l, d) => {
    const [a, b, e] = q,
      ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      wx = e[0] - a[0],
      wy = e[1] - a[1],
      wz = e[2] - a[2];
    let nx = uy * wz - uz * wy,
      ny = uz * wx - ux * wz,
      nz = ux * wy - uy * wx;
    const k = Math.hypot(nx, ny, nz);
    if (k < 1e-7) return;
    nx /= k;
    ny /= k;
    nz /= k;
    const f = nx * d[0] + ny * d[1] + nz * d[2] < 0;
    if (f) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const s = n;
    for (let i = 0; i < q.length; i++)
      v(q[i][0], q[i][1], q[i][2], nx, ny, nz, uv[i][0], uv[i][1], c, l);
    for (let i = 2; i < q.length; i++)
      f ? I.push(s, s + i, s + i - 1) : I.push(s, s + i - 1, s + i);
  };
  const wall = (ax, az, bx, bz, y0, y1, u1, v1, c, l, u0 = 0, v0 = 0) => {
    const dx = bx - ax,
      dz = bz - az;
    face(
      [
        [bx, y0, bz],
        [ax, y0, az],
        [ax, y1, az],
        [bx, y1, bz],
      ],
      [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ],
      c,
      l,
      [dz, 0, -dx],
    );
  };
  const box = (cx, cz, ux, uz, hl, hw, y0, y1, c, l, sc = 0.33, top = l) => {
    const p = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => [
      cx + ux * a * hl - uz * b * hw,
      cz + uz * a * hl + ux * b * hw,
    ]);
    for (let i = 0; i < 4; i++) {
      const a = p[i],
        b = p[(i + 1) % 4];
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        w = Math.hypot(dx, dz);
      face(
        [
          [a[0], y0, a[1]],
          [b[0], y0, b[1]],
          [b[0], y1, b[1]],
          [a[0], y1, a[1]],
        ],
        [
          [0, 0],
          [w * sc, 0],
          [w * sc, (y1 - y0) * sc],
          [0, (y1 - y0) * sc],
        ],
        c,
        l,
        [(a[0] + b[0]) / 2 - cx, 0, (a[1] + b[1]) / 2 - cz],
      );
    }
    face(
      p.map((q) => [q[0], y1, q[1]]),
      [
        [0, 0],
        [hl * 2 * sc, 0],
        [hl * 2 * sc, hw * 2 * sc],
        [0, hw * 2 * sc],
      ],
      c,
      top,
      [0, 1, 0],
    );
  };
  const areaOf = (p) => {
    let s = 0;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
      s += p[j] * p[i + 1] - p[i] * p[j + 1];
    return Math.abs(s / 2);
  };
  const inP = (p, x, z) => {
    let c = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
      if (
        p[i + 1] > z !== p[j + 1] > z &&
        x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]
      )
        c = !c;
    return c;
  };
  function rects(p, A) {
    let bl = 0,
      ux = 1,
      uz = 0;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const dx = p[i] - p[j],
        dz = p[i + 1] - p[j + 1],
        l = Math.hypot(dx, dz);
      if (l > bl) {
        bl = l;
        ux = dx / l;
        uz = dz / l;
      }
    }
    const a = [],
      b = [];
    for (let i = 0; i < p.length; i += 2) {
      a.push(p[i] * ux + p[i + 1] * uz);
      b.push(-p[i] * uz + p[i + 1] * ux);
    }
    const cl = (q) => {
      q = q.slice().sort((x, y) => x - y);
      const o = [];
      let g = [q[0]];
      for (let i = 1; i < q.length; i++)
        if (q[i] - g[0] < 0.9) g.push(q[i]);
        else {
          o.push(g.reduce((s, x) => s + x) / g.length);
          g = [q[i]];
        }
      o.push(g.reduce((s, x) => s + x) / g.length);
      return o;
    };
    const X = cl(a),
      Z = cl(b),
      nx = X.length - 1,
      nz = Z.length - 1;
    if (nx < 1 || nz < 1 || nx > 9 || nz > 9) return null;
    const cell = [];
    let S = 0;
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const cx = (X[i] + X[i + 1]) / 2,
          cz = (Z[j] + Z[j + 1]) / 2,
          k = inP(p, cx * ux - cz * uz, cx * uz + cz * ux);
        cell.push(k ? 1 : 0);
        if (k) S += (X[i + 1] - X[i]) * (Z[j + 1] - Z[j]);
      }
    if (Math.abs(S - A) / A > 0.13) return null;
    const out = [],
      ar = (i0, i1, j0, j1) => (X[i1 + 1] - X[i0]) * (Z[j1 + 1] - Z[j0]);
    let left = S;
    while (left > S * 0.05 && out.length < 4) {
      let B = null,
        bs = 0;
      for (let i0 = 0; i0 < nx; i0++)
        for (let j0 = 0; j0 < nz; j0++)
          for (let i1 = i0; i1 < nx; i1++)
            for (let j1 = j0; j1 < nz; j1++) {
              let ok = 1,
                nw = 0;
              for (let j = j0; j <= j1 && ok; j++)
                for (let i = i0; i <= i1; i++) {
                  const c = cell[j * nx + i];
                  if (!c) {
                    ok = 0;
                    break;
                  }
                  if (c === 1) nw += (X[i + 1] - X[i]) * (Z[j + 1] - Z[j]);
                }
              if (ok && nw > 0) {
                const s = nw + ar(i0, i1, j0, j1) * 0.02;
                if (s > bs) {
                  bs = s;
                  B = [i0, i1, j0, j1, nw];
                }
              }
            }
      if (!B) break;
      for (let j = B[2]; j <= B[3]; j++)
        for (let i = B[0]; i <= B[1]; i++) cell[j * nx + i] = 2;
      left -= B[4];
      const x0 = X[B[0]],
        x1 = X[B[1] + 1],
        z0 = Z[B[2]],
        z1 = Z[B[3] + 1],
        cx = (x0 + x1) / 2,
        cz = (z0 + z1) / 2;
      let l = x1 - x0,
        w = z1 - z0,
        dx = ux,
        dz = uz;
      if (w > l) {
        [l, w] = [w, l];
        dx = -uz;
        dz = ux;
      }
      if (w > 1.4)
        out.push({
          x: cx * ux - cz * uz,
          z: cx * uz + cz * ux,
          ux: dx,
          uz: dz,
          l,
          w,
        });
    }
    return out.length ? out : null;
  }
  let lem = [225, 220, 210],
    gl = 0;
  const PINK = [222, 176, 160]; // poschodie penzionu v Cigli
  const roofRect = (r, y, rise, hip, rc, wc, rl, oh) => {
    const pt = (a, b, yy) => [
        r.x + r.ux * a - r.uz * b,
        yy,
        r.z + r.uz * a + r.ux * b,
      ],
      hl = r.l / 2,
      hw = r.w / 2,
      sl = rise / hw,
      S = Math.hypot(1, sl),
      T = rl === 9 ? 2 : 3,
      ye = y - oh * sl,
      top = y + rise,
      rx = hip ? Math.max(0, hl - hw * 0.95) : hl + oh,
      e = hl + oh,
      w = hw + oh,
      len = (w * S) / T;
    for (const s of [1, -1]) {
      const d = [-r.uz * s * sl, 1, r.ux * s * sl];
      face(
        [pt(-e, w * s, ye), pt(e, w * s, ye), pt(rx, 0, top), pt(-rx, 0, top)],
        [
          [-e / T, 0],
          [e / T, 0],
          [rx / T, len],
          [-rx / T, len],
        ],
        rc,
        rl,
        d,
      );
      if (!lod && oh) {
        const k = 0.14;
        face(
          [
            pt(-e, w * s, ye),
            pt(e, w * s, ye),
            pt(e, w * s, ye - k),
            pt(-e, w * s, ye - k),
          ],
          [
            [0, 0],
            [1, 0],
            [1, 0.05],
            [0, 0.05],
          ],
          lem,
          0,
          [-r.uz * s, 0, r.ux * s],
        );
        face(
          [
            pt(-e, w * s, ye - k),
            pt(e, w * s, ye - k),
            pt(hip ? rx : e, 0, top - k),
            pt(hip ? -rx : -e, 0, top - k),
          ],
          [
            [0, 0],
            [e, 0],
            [e, 1],
            [0, 1],
          ],
          [205, 196, 180],
          0,
          [-d[0], -1, -d[2]],
        );
      }
    }
    for (const s of [1, -1]) {
      if (hip)
        face(
          [pt(e * s, -w, ye), pt(e * s, w, ye), pt(rx * s, 0, top)],
          [
            [-w / T, 0],
            [w / T, 0],
            [0, len],
          ],
          rc,
          rl,
          [r.ux * s, 0.8, r.uz * s],
        );
      else {
        face(
          [pt(hl * s, -hw, y), pt(hl * s, hw, y), pt(hl * s, 0, top)],
          [
            [0, 0],
            [r.w / 3, 0],
            [r.w / 6, rise / 3],
          ],
          wc,
          gl,
          [r.ux * s, 0, r.uz * s],
        );
        if (!lod && oh)
          for (const q of [1, -1])
            face(
              [
                pt(e * s, w * q, ye),
                pt(e * s, 0, top),
                pt(e * s, 0, top - 0.16),
                pt(e * s, w * q, ye - 0.16),
              ],
              [
                [0, 0],
                [1, 0],
                [1, 0.05],
                [0, 0.05],
              ],
              lem,
              0,
              [r.ux * s, 0, r.uz * s],
            );
      }
    }
  };
  // stitok, okno alebo dvere na stene: mala plocha tesne pred nou
  const decal = (x, z, dx, dz, w, y0, y1, c, l, o = 0.03) => {
    // z gotickeho okna sa pouzije len samotne okno, nie omietka okolo
    const g = l === 7 ? 0.33 : 0,
      h = y1 - y0;
    if (g) {
      w *= 1 - 2 * g;
      y1 -= h * 0.14;
      y0 += h * 0.17;
    }
    wall(
      x - (dx * w) / 2 + dz * o,
      z - (dz * w) / 2 - dx * o,
      x + (dx * w) / 2 + dz * o,
      z + (dz * w) / 2 - dx * o,
      y0,
      y1,
      1 - g,
      g ? 0.86 : 1,
      c,
      l,
      g,
      g ? 0.17 : 0,
    );
  };
  const obvod = (p) => {
    let s = 0;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]);
    return s;
  };
  // obrys posunuty o d(hrana) von (+) alebo dnu (-)
  const posun = (p, dist) => {
    const m = p.length / 2,
      e = [];
    for (let i = 0; i < m; i++) {
      const a = i * 2,
        b = ((i + 1) % m) * 2,
        l = Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1]) || 1;
      e.push([(p[b + 1] - p[a + 1]) / l, -(p[b] - p[a]) / l, dist(i)]);
    }
    return e.map((q, i) => {
      const o = e[(i + m - 1) % m],
        x = p[i * 2],
        z = p[i * 2 + 1],
        D = o[0] * q[1] - o[1] * q[0];
      if (Math.abs(D) < 0.12) {
        const d = (o[2] + q[2]) / 2;
        return [x + ((o[0] + q[0]) / 2) * d, z + ((o[1] + q[1]) / 2) * d];
      }
      let dx = (o[2] * q[1] - q[2] * o[1]) / D,
        dz = (o[0] * q[2] - q[0] * o[2]) / D;
      const k = Math.hypot(dx, dz),
        M = Math.max(Math.abs(o[2]), Math.abs(q[2])) * 1.6;
      if (k > M && k > 0) {
        dx *= M / k;
        dz *= M / k;
      }
      return [x + dx, z + dz];
    });
  };
  // valbova strecha nad lubovolnym obrysom: sikme plochy po obvode a ploche temeno
  const stan = (p, y, d, rise, c, l, sh) => {
    const m = p.length / 2,
      o = posun(p, (i) => ((sh >> i) & 1 ? 0 : 0.35)),
      t = posun(p, (i) => ((sh >> i) & 1 ? 0 : -d));
    for (let i = 0; i < m; i++) {
      const k = (i + 1) % m,
        L_ = Math.hypot(o[k][0] - o[i][0], o[k][1] - o[i][1]) / 3,
        dx = o[k][0] - o[i][0],
        dz = o[k][1] - o[i][1];
      if (L_ < 0.02) continue;
      if ((sh >> i) & 1)
        // k susednej casti: zvisly stit
        face([[o[i][0], y, o[i][1]], [o[k][0], y, o[k][1]], [t[k][0], y + rise, t[k][1]], [t[i][0], y + rise, t[i][1]]], [[0, 0], [L_, 0], [L_, 1], [0, 1]], c, l, [dz, 0.1, -dx]);
      else
        face([[o[i][0], y - 0.1, o[i][1]], [o[k][0], y - 0.1, o[k][1]], [t[k][0], y + rise, t[k][1]], [t[i][0], y + rise, t[i][1]]], [[0, 0], [L_, 0], [L_ * 0.8, Math.hypot(d, rise) / 3], [L_ * 0.2, Math.hypot(d, rise) / 3]], c, l, [dz, 0.8, -dx]);
    }
    let tr = [];
    try {
      tr = ShapeUtils.triangulateShape(t.map((q) => new Vector2(q[0], q[1])), []);
    } catch {}
    for (const q of tr) face(q.map((k) => [t[k][0], y + rise, t[k][1]]), q.map((k) => [t[k][0] / 3, t[k][1] / 3]), c, l, [0, 1, 0]);
  };
  // helma veze zo segmentov: 1 ihlan, 2 cibula, 3 nizky ihlan, 4 ihlan a stihla vezicka, 5 doska
  const HELM = [
    null,
    [[1.12, -0.02], [0.72, 0.16], [0.42, 0.42], [0.02, 1]],
    [[1.1, -0.02], [0.98, 0.07], [0.7, 0.13], [0.62, 0.17], [0.8, 0.25], [0.84, 0.33], [0.7, 0.43], [0.4, 0.51], [0.25, 0.56], [0.25, 0.69], [0.34, 0.71], [0.36, 0.77], [0.2, 0.84], [0.05, 0.9], [0.02, 1]],
    [[1.14, -0.03], [0.02, 1]],
    [[1.2, -0.02], [0.4, 0.26], [0.36, 0.29], [0.26, 0.3], [0.05, 1]],
    [[1.25, 0], [1.25, 0.35], [0.02, 1]],
  ];
  const kupola = (x, z, ux, uz, s, y, h, typ, c, l) => {
    const m = typ === 1 || typ === 2 ? 8 : 4,
      P_ = HELM[typ],
      K = s / Math.cos(Math.PI / m),
      pt = (q, i) => {
        const a = ((i + 0.5) * Math.PI * 2) / m,
          X = Math.cos(a) * K * q[0],
          Z = Math.sin(a) * K * q[0];
        return [x + ux * X - uz * Z, y + h * q[1], z + uz * X + ux * Z];
      };
    for (let i = 0; i < m; i++)
      for (let j = 0; j + 1 < P_.length; j++) {
        const a = pt(P_[j], i),
          b = pt(P_[j], i + 1),
          d = pt(P_[j + 1], i + 1),
          e = pt(P_[j + 1], i),
          dy = P_[j + 1][0] - P_[j][0];
        face([a, b, d, e], [[0, P_[j][1] * h * 0.3], [0.6, P_[j][1] * h * 0.3], [0.45, P_[j + 1][1] * h * 0.3], [0.15, P_[j + 1][1] * h * 0.3]], c, l, [(a[0] + b[0]) / 2 - x, dy > 0 ? -0.3 : 0.4, (a[2] + b[2]) / 2 - z]);
      }
  };
  const kriz = (x, z, ux, uz, y, k = 1) => {
    box(x, z, ux, uz, 0.05 * k, 0.05 * k, y - 0.4, y + 1.9 * k, [225, 190, 90], 11);
    box(x, z, ux, uz, 0.48 * k, 0.05 * k, y + 1.1 * k, y + 1.24 * k, [225, 190, 90], 11);
    box(x, z, ux, uz, 0.2 * k, 0.2 * k, y - 0.25, y + 0.15, [225, 190, 90], 11);
  };
  // kostolna veza na skutocnom mieste
  const veza = (b, wc) => {
    const [x, z, s, h, typ, ch, col, stone, a] = b.tw,
      ux = Math.cos(a),
      uz = Math.sin(a),
      yt = b.y + h,
      c = tint(hex(col), 1.7),
      wl = stone === 1 ? [150, 134, 112] : wc,
      wy = stone === 1 ? 12 : 0;
    box(x, z, ux, uz, s, s, b.lo - 1, yt, wl, wy, 0.33);
    if (stone === 2)
      // barokove kridla po stranach veze
      for (const e of [1, -1]) {
        const P2 = [[0, 27.5], [0.12, 24.6], [0.3, 22.4], [0.55, 21], [0.8, 20.3], [1, 19.4]],
          vx = -uz,
          vz = ux,
          at = (t, y, k) => [x + vx * e * (s + 6.6 * t) - vz * k, b.y + y + 1.9, z + vz * e * (s + 6.6 * t) + vx * k];
        for (let i = 0; i + 1 < P2.length; i++) {
          const [t0, h0] = P2[i],
            [t1, h1] = P2[i + 1];
          for (const k of [2.6, -2.6]) face([at(t0, 19, k), at(t1, 19, k), at(t1, h1, k), at(t0, h0, k)], [[t0 * 2, 0], [t1 * 2, 0], [t1 * 2, (h1 - 19) / 3], [t0 * 2, (h0 - 19) / 3]], wc, 0, [-vz * k, 0, vx * k]);
          face([at(t0, h0, 2.7), at(t1, h1, 2.7), at(t1, h1, -2.7), at(t0, h0, -2.7)], [[0, 0], [0.5, 0], [0.5, 1.6], [0, 1.6]], [244, 243, 238], 0, [vx * e * 0.3, 1, vz * e * 0.3]);
        }
      }
    if (stone !== 1) {
      // biele narozia a rimsy
      const w = [244, 243, 238];
      if (!lod)
        for (const p of [1, -1])
          for (const q of [1, -1])
            box(x + ux * p * (s - 0.32) - uz * q * (s - 0.32), z + uz * p * (s - 0.32) + ux * q * (s - 0.32), ux, uz, 0.38, 0.38, b.lo - 1, yt, w, 0);
      box(x, z, ux, uz, s + 0.16, s + 0.16, b.y + h * 0.56, b.y + h * 0.56 + 0.35, w, 0);
      box(x, z, ux, uz, s + 0.36, s + 0.36, yt - 0.55, yt + 0.05, w, 0);
    }
    for (let i = 0; i < 4; i++) {
      const [nx, nz] = [[ux, uz], [-uz, ux], [-ux, -uz], [uz, -ux]][i],
        fx = x + nx * s,
        fz = z + nz * s,
        W = Math.min(3, s * 1.1);
      decal(fx, fz, -nz, nx, W, yt - 5.2, yt - 1.3, wl, 7, 0.05);
      if (!lod && h > 14) {
        decal(fx, fz, -nz, nx, W * 0.8, b.y + h * 0.3, b.y + h * 0.3 + 3, wl, 7, 0.05);
        // hodiny
        const o = 0.12,
          R = Math.min(0.95, s * 0.3),
          cy = yt - 6.6,
          g = [];
        for (let k = 0; k < 12; k++) g.push([fx + nx * o - nz * Math.cos((k * Math.PI) / 6) * R, cy + Math.sin((k * Math.PI) / 6) * R, fz + nz * o + nx * Math.cos((k * Math.PI) / 6) * R]);
        const fx2 = fx + nx * 0.07,
          fz2 = fz + nz * 0.07;
        face(g.map((q) => [fx2 + (q[0] - fx - nx * o) * 1.16, cy + (q[1] - cy) * 1.16, fz2 + (q[2] - fz - nz * o) * 1.16]), g.map(() => [0.5, 0.5]), [52, 50, 48], 0, [nx, 0, nz]);
        face(g, g.map(() => [0.5, 0.5]), [246, 244, 236], 0, [nx, 0, nz]);
        for (const [dx, dy, l_] of [[0, 1, 0.75], [0.8, 0.45, 0.5]]) {
          const e = [fx + nx * (o + 0.02), cy, fz + nz * (o + 0.02)],
            t = 0.05,
            q = [e[0] - nz * dx * R * l_, cy + dy * R * l_, e[2] + nx * dx * R * l_];
          face([[e[0] - nz * dy * t, cy - dx * t, e[2] + nx * dy * t], [e[0] + nz * dy * t, cy + dx * t, e[2] - nx * dy * t], [q[0] + nz * dy * t, q[1] + dx * t, q[2] - nx * dy * t], [q[0] - nz * dy * t, q[1] - dx * t, q[2] + nx * dy * t]], [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], [30, 30, 32], 0, [nx, 0, nz]);
        }
      }
    }
    kupola(x, z, ux, uz, s, yt, ch, typ, c, 11);
    kriz(x, z, ux, uz, yt + ch);
  };
  // kostolna lod: hlavna strecha nad najsirsou castou, nizke striesky nad pristavbami a svatynou
  const lod_ = (p, A, y, rise, c, l, wc) => {
    let bl = 0,
      ux = 1,
      uz = 0;
    const H = new Map();
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const dx = p[i] - p[j],
        dz = p[i + 1] - p[j + 1],
        L_ = Math.hypot(dx, dz),
        k = Math.round((((Math.atan2(dz, dx) * 180) / Math.PI + 360) % 90) / 4) % 23;
      H.set(k, (H.get(k) || 0) + L_);
      if (H.get(k) > bl) {
        bl = H.get(k);
        ux = dx / (L_ || 1);
        uz = dz / (L_ || 1);
      }
    }
    let a0 = 1e9,
      a1 = -1e9,
      b0 = 1e9,
      b1 = -1e9;
    const box_ = () => {
      a0 = b0 = 1e9;
      a1 = b1 = -1e9;
      for (let i = 0; i < p.length; i += 2) {
        const a = p[i] * ux + p[i + 1] * uz,
          b = -p[i] * uz + p[i + 1] * ux;
        a0 = Math.min(a0, a);
        a1 = Math.max(a1, a);
        b0 = Math.min(b0, b);
        b1 = Math.max(b1, b);
      }
    };
    box_();
    if (a1 - a0 < b1 - b0) {
      [ux, uz] = [-uz, ux];
      box_();
    }
    const N_ = 36,
      sa = new Array(N_).fill(0),
      sb = new Array(N_).fill(0);
    for (let i = 0; i < N_; i++)
      for (let j = 0; j < N_; j++) {
        const a = a0 + ((a1 - a0) * (i + 0.5)) / N_,
          b = b0 + ((b1 - b0) * (j + 0.5)) / N_;
        if (inP(p, a * ux - b * uz, a * uz + b * ux)) {
          sa[i]++;
          sb[j]++;
        }
      }
    const span = (s, lo, hi, f) => {
      const M = Math.max(...s) * f;
      let i = 0,
        j = N_ - 1;
      while (s[i] < M) i++;
      while (s[j] < M) j--;
      return [lo + ((hi - lo) * i) / N_, lo + ((hi - lo) * (j + 1)) / N_];
    };
    const [u0, u1] = span(sa, a0, a1, 0.45),
      [v0, v1] = span(sb, b0, b1, 0.62),
      ca = (u0 + u1) / 2,
      cb = (v0 + v1) / 2,
      r = { x: ca * ux - cb * uz, z: ca * uz + cb * ux, ux, uz, l: u1 - u0, w: v1 - v0 };
    stan(p, y, Math.min(1.6, (0.5 * A) / obvod(p)), 1.1, c, l, 0);
    roofRect(r, y + 0.25, rise, false, c, wc, l, 0.3);
  };
  // zamocke mury: kamenny spodok, hladka pieskovcova omietka, okna len v hornych podlaziach, ochodza a cimburie
  const zamok = (b, p, y0, y1, gb, sh, wc) => {
    const st = b.st,
      m = p.length / 2,
      stone = [178, 163, 138],
      yb = gb ? y0 : b.lo - 1.4,
      ys = gb ? y0 : Math.min(y1, Math.max(y0 - 1, b.lo + 1.5)),
      out = posun(p, (i) => ((sh >> i) & 1 ? 0 : 0.5)),
      off = st & 2 ? 0.5 : 0;
    for (let i = 0; i < m; i++) {
      const k = (i + 1) % m,
        ax = p[i * 2],
        az = p[i * 2 + 1],
        bx = p[k * 2],
        bz = p[k * 2 + 1],
        l = Math.hypot(bx - ax, bz - az);
      if (l < 0.05) continue;
      const dx = (bx - ax) / l,
        dz = (bz - az) / l,
        shr = (sh >> i) & 1;
      if (ys > yb) wall(ax, az, bx, bz, yb, ys, l / 3, (ys - yb) / 3, stone, 12);
      if (y1 > ys) wall(ax, az, bx, bz, ys, y1, l / 3, (y1 - ys) / 3, st & 16 ? stone : wc, st & 16 ? 12 : 0);
      if (shr || st & 16) continue;
      const H = y1 - ys;
      if (!(st & 32) && l > 2) {
        if (st & 4) {
          // kaplnka: vysoke goticke okna
          const c = l < 12.6 ? 1 : Math.round(l / 5);
          for (let q = 0; q < c; q++) {
            const t = ((q + 0.5) / c) * l;
            decal(ax + dx * t, az + dz * t, dx, dz, c === 1 ? 6.4 : 3.6, y1 - 12, y1 - 2.2, wc, 7);
          }
        } else {
          const c = Math.max(1, Math.round(l / 4.6)),
            f = Math.min(3, Math.floor((H - 2) / 4.4) + (gb ? 1 : 0));
          for (let r = 0; r < f; r++)
            for (let q = 0; q < c; q++) {
              if (r && (Math.imul(b.s + i * 31 + r * 7 + q * 13, 2654435761) >>> 8) % 100 < 30) continue;
              const t = ((q + 0.5) / c) * l,
                yy = y1 - (st & 2 ? 2.4 : 0.8) - r * 4.4;
              decal(ax + dx * t, az + dz * t, dx, dz, r ? 2.1 : 2.6, yy - (r ? 2.5 : 3.1), yy, wc, 7);
            }
        }
      }
      if (st & 2) {
        // ochodza vysunuta na krakorcoch
        const a = out[i],
          d = out[k],
          yo = y1 - 1.5,
          L_ = Math.hypot(d[0] - a[0], d[1] - a[1]);
        wall(a[0], a[1], d[0], d[1], yo, y1, L_ / 3, 0.5, wc, 0);
        face([[ax, yo, az], [bx, yo, bz], [d[0], yo, d[1]], [a[0], yo, a[1]]], [[0, 0], [1, 0], [1, 0.2], [0, 0.2]], [120, 106, 84], 0, [0, -1, 0]);
        face([[ax, y1, az], [bx, y1, bz], [d[0], y1, d[1]], [a[0], y1, a[1]]], [[0, 0], [1, 0], [1, 0.2], [0, 0.2]], lem, 0, [0, 1, 0]);
        if (!lod) {
          const c = Math.max(1, Math.round(l / 1.15));
          for (let q = 0; q < c; q++) {
            const t = ((q + 0.5) / c) * l;
            box(ax + dx * t + dz * 0.24, az + dz * t - dx * 0.24, dx, dz, 0.17, 0.25, yo - 0.75, yo, [198, 178, 142], 0);
          }
          // tmavy tien pod ochodzou
          decal(ax + (dx * l) / 2, az + (dz * l) / 2, dx, dz, l, yo - 0.8, yo, [168, 148, 114], 0, 0.02);
        }
      }
      if (st & 1) {
        const a = off ? out[i] : [ax, az],
          d = off ? out[k] : [bx, bz],
          L_ = Math.hypot(d[0] - a[0], d[1] - a[1]),
          ex = (d[0] - a[0]) / L_,
          ez = (d[1] - a[1]) / L_,
          t = 0.2,
          mx = (a[0] + d[0]) / 2 - ez * t,
          mz = (a[1] + d[1]) / 2 + ex * t;
        box(mx, mz, ex, ez, L_ / 2, t, y1 - 0.05, y1 + 0.75, wc, 0);
        const c = Math.max(1, Math.round(L_ / (st & 4 ? 1 : 1.9)));
        if (!lod || !(st & 4))
          for (let q = 0; q < c; q++) {
            const e = ((q + 0.5) / c) * L_;
            box(a[0] + ex * e - ez * t, a[1] + ez * e + ex * t, ex, ez, st & 4 ? 0.2 : L_ / c / 3.4, t, y1 + 0.7, y1 + (st & 4 ? 1.25 : 1.65), wc, 0);
          }
      }
    }
  };
  // rimsa plochej strechy: presah a celo dookola
  const rim = (p, y, oh, h, c, sh) => {
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      if ((sh >> (j / 2)) & 1) continue;
      const l = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]);
      if (l < 0.3) continue;
      const dx = (p[i] - p[j]) / l,
        dz = (p[i + 1] - p[j + 1]) / l,
        nx = dz,
        nz = -dx,
        a = [p[j] - dx * oh, p[j + 1] - dz * oh],
        b = [p[i] + dx * oh, p[i + 1] + dz * oh],
        A = [a[0] + nx * oh, a[1] + nz * oh],
        B = [b[0] + nx * oh, b[1] + nz * oh];
      wall(A[0], A[1], B[0], B[1], y - h, y, l / 3, h / 3, c, 0);
      face(
        [
          [a[0], y, a[1]],
          [b[0], y, b[1]],
          [B[0], y, B[1]],
          [A[0], y, A[1]],
        ],
        [
          [0, 0],
          [l / 4, 0],
          [l / 4, 0.1],
          [0, 0.1],
        ],
        c,
        0,
        [0, 1, 0],
      );
      if (oh > 0.15)
        face(
          [
            [p[j], y - h, p[j + 1]],
            [p[i], y - h, p[i + 1]],
            [B[0], y - h, B[1]],
            [A[0], y - h, A[1]],
          ],
          [
            [0, 0],
            [l / 3, 0],
            [l / 3, 0.1],
            [0, 0.1],
          ],
          c,
          0,
          [0, -1, 0],
        );
    }
  };
  for (const b of list) {
    const p = b.p[0],
      sh = b.sh || 0,
      main = b.ro & 2 || !b.y,
      A = areaOf(p),
      rnd = b.s / 65535,
      r2 = ((b.s * 7919) % 1000) / 1000,
      r3 = ((b.s * 104729) % 1000) / 1000;
    seed = b.s & 255;
    const pick = (l, r) => l[Math.floor(r * l.length) % l.length];
    const T = b.t,
      castle = T === 6,
      gb = b.m > 0 ? b.m : 0,
      y0 = b.y + gb,
      y1 = b.y + Math.max(b.h, gb + 0.5);
    const wc =
        hex(b.c) ||
        (T === 2
          ? pick(PAL.block, rnd)
          : T === 4
            ? pick(PAL.ind, rnd)
            : T === 0
              ? pick(PAL.shed, rnd)
              : castle
                ? [226, 207, 170]
                : T === 5
                  ? [242, 232, 205]
                  : pick(PAL.house, rnd)),
      // dom s farbou z mapy ma pasy v tmavsom odtieni tej istej farby, nie nahodne
      acc = T === 2 && b.c ? wc.map((v) => Math.round(v * 0.78)) : pick(PAL.acc, r2);
    const meas = typeof b.rc === "number" && b.rc ? hex(b.rc) : null,
      rm = meas ? (meas[0] + meas[1] + meas[2]) / 3 : 0,
      red = meas ? (meas[0] - meas[2]) / (rm || 1) : 1;
    let rc = meas
      ? tint(meas, 1.7)
      : tint(
          hex(b.rc) || (castle ? [140, 158, 168] : pick(PAL.roof, r2)),
          castle ? 1 : 1.9,
        );
    lem = castle ? [225, 220, 210] : pick(PAL.lem, r3);
    if (castle) lem = [214, 196, 160];
    // ktora stena je k ulici
    let fe = -1;
    if (b.f && T !== 8) {
      const a = ((b.f - 1) / 254) * Math.PI * 2,
        dx = Math.sin(a),
        dz = Math.cos(a);
      let m = 0.35;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const l = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]);
        if (l < 2.3 || (sh >> (j / 2)) & 1) continue;
        const k =
          (((p[i + 1] - p[j + 1]) * dx - (p[i] - p[j]) * dz) / l) *
          (0.6 + Math.min(l, 9) / 20);
        if (k > m) {
          m = k;
          fe = j;
        }
      }
    }
    const stone = b.st & 64 && !main,
      style = b.st & 31 || [1, 16, 17, 18][(b.s >> 3) & 3],
      raws = style === 17,
      sok = ((gl = T === 1 && raws ? 23 : 0), pick(PAL.sokel, r2)),
      dv = pick(PAL.dvere, r2);
    const lay = [0, style, 27, 4, 5, 7, 13, 2, 0, 8][T],
      bay = [3, 3.3, 3.1, 4, 6, 4.4, 4.2, 3.2, 4, 3.3][T],
      fh = [2.6, 3.05, 2.85, 3.9, 6, 9, 4.6, T === 7 && b.st & 2 ? 4.1 : 3.2, 3, 3.5][T];
    if (T === 8) {
      if (!b.st) box(
        (b.x0 + b.x1) / 2,
        (b.z0 + b.z1) / 2,
        1,
        0,
        0.12,
        0.12,
        b.lo,
        y1,
        [150, 150, 150],
        11,
      );
    } else if (castle) zamok(b, p, y0, y1, gb, sh, wc);
    else
      for (const q of b.p)
        for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) {
          const ax = q[j],
            az = q[j + 1],
            bx = q[i],
            bz = q[i + 1],
            l = Math.hypot(bx - ax, bz - az);
          if (l < 0.05) continue;
          if (!gb)
            wall(
              ax,
              az,
              bx,
              bz,
              b.lo - 1.2,
              y0 + (T === 0 || T === 4 ? 0.15 : 0.45),
              l / 3,
              0.5,
              T === 1 ? sok : [160, 156, 148],
              castle ? 12 : 14,
            );
          const yb = gb ? y0 : y0 + (T === 0 || T === 4 ? 0.15 : 0.45),
            H = y1 - yb;
          if (H < 0.1) continue;
          const nb = Math.max(1, Math.round(l / bay)),
            nf = Math.max(1, Math.round(H / fh));
          let la = lay;
          const own = q === p,
            shr = b.st & 512 || (own && (sh >> (j / 2)) & 1);
          if (l < bay * 0.55 || H < fh * 0.6 || shr) la = castle ? 12 : 0;
          if (T === 0) {
            if (!b.st && (fe >= 0 ? j === fe : j === q.length - 2) && l > 2.3 && l < 8)
              wall(
                ax,
                az,
                bx,
                bz,
                yb,
                y1,
                Math.max(1, Math.round(l / 3)),
                1,
                wc,
                6,
              );
            else
              wall(
                ax,
                az,
                bx,
                bz,
                yb,
                y1,
                l / 3,
                H / 3,
                wc,
                b.st === 3 ? 15 : b.st ? 0 : b.s % 7 === 0 ? 15 : b.s % 7 < 3 ? 23 : b.s % 7 === 3 ? 24 : 0,
              );
          } else if (T === 1 && !lod && !shr && la) {
            // rodinny dom: kazde okno, dvere a brana zvlast
            const dx = (bx - ax) / l,
              dz = (bz - az) / l,
              fr = own && j === fe,
              door = fr && main ? Math.min(nb - 1, (b.s >> 6) % nb) : -1,
              garage = b.gx
                ? own &&
                  Math.hypot((ax + bx) / 2 - b.gx, (az + bz) / 2 - b.gz) < 1.6
                  ? nb >> 1
                  : -1
                : fr &&
                l > 2.7 &&
                (b.st && !(b.st & 32 && !main)
                  ? 0
                  : !main
                    ? H < 4.2 && (r2 < 0.8 || b.st & 32)
                    : nb > 2 && r2 > 0.7)
                  ? door === 0
                    ? nb - 1
                    : 0
                  : -1,
              balk =
                nf > 1 && nb > 1 && own && (fr ? r3 < 0.34 : r3 > 0.86)
                  ? (b.s >> 9) % nb
                  : -1,
              cw = l / nb,
              ch = H / nf;
            for (let f = 0; f < nf; f++) {
              let k = 0;
              while (k < nb) {
                const hs =
                    ((Math.imul(b.s + j * 131 + f * 37 + k * 17, 2654435761) >>>
                      8) %
                      1000) /
                    1000,
                  c =
                    b.st & 256 && fr
                      ? 0
                      : !f && k === garage
                      ? 20
                      : !f && k === door
                        ? 19
                        : f && k === balk
                          ? 21
                          : stone
                            ? 12
                            : hs < (fr ? 0.06 : 0.3)
                              ? raws
                                ? 23
                                : 0
                            : hs < (fr ? 0.13 : 0.42)
                              ? 22
                              : la;
                wall(
                  ax + dx * cw * k,
                  az + dz * cw * k,
                  ax + dx * cw * (k + 1),
                  az + dz * cw * (k + 1),
                  yb + ch * f,
                  yb + ch * (f + 1),
                  k + 1,
                  f + 1,
                  b.st & 128 && f ? PINK : wc,
                  c,
                  k,
                  f,
                );
                const mx = ax + dx * cw * (k + 0.5),
                  mz = az + dz * cw * (k + 0.5);
                if (c === 19) {
                  box(mx + dz * 0.6, mz - dx * 0.6, dx, dz, 0.95, 0.6, b.lo - 0.8, yb + 0.02, [170, 166, 158], 14);
                  if (r3 < 0.7)
                    box(mx + dz * 0.6, mz - dx * 0.6, dx, dz, 1.05, 0.62, yb + ch * 0.86, yb + ch * 0.86 + 0.12, r3 < 0.35 ? rc : lem, r3 < 0.35 ? 9 : 0);
                } else if (c === 21) {
                  const y = yb + ch * f,
                    w = Math.min(cw * 0.62, 1.9);
                  box(mx + dz * 0.55, mz - dx * 0.55, dx, dz, w, 0.56, y - 0.14, y + 0.02, [190, 186, 178], 0);
                  const rl_ = r2 < 0.5 ? lem : [200, 200, 198];
                  box(mx + dz * 1.08, mz - dx * 1.08, dx, dz, w, 0.03, y + 0.14, y + 0.98, rl_, r2 < 0.5 ? 15 : 0);
                  for (const s of [1, -1])
                    box(mx + dz * 0.55 + dx * w * s, mz - dx * 0.55 + dz * w * s, dx, dz, 0.03, 0.55, y + 0.14, y + 0.98, rl_, r2 < 0.5 ? 15 : 0);
                }
                k++;
              }
            }
            // odkvapove zvody na rohoch
            if (own && l > 5 && b.rs !== 1)
              box(ax + dx * 0.12 + dz * 0.07, az + dz * 0.12 - dx * 0.07, dx, dz, 0.05, 0.05, b.lo, y1, lem, 11);
          } else if (T === 2 && nf > 2) {
            const g = yb + H / nf;
            wall(ax, az, bx, bz, yb, g, nb, 1, acc, l > 6 ? 3 : 14);
            const stripe = l < 15 && nf > 5;
            wall(
              ax,
              az,
              bx,
              bz,
              g,
              y1,
              stripe && r3 < 0.5 ? l / 3 : nb,
              nf - 1,
              stripe ? acc : wc,
              stripe && r3 < 0.5 ? 0 : la,
              0,
              0,
            );
            if (!lod && own && j === fe && l > 9)
              for (let m = Math.min(9, l / 2); m < l - 2; m += 18) {
                const dx = (bx - ax) / l,
                  dz = (bz - az) / l,
                  x = ax + dx * m,
                  z = az + dz * m;
                decal(x, z, dx, dz, 3, yb - 0.3, yb + 2.7, wc, 25, 0.05);
                box(x + dz * 0.8, z - dx * 0.8, dx, dz, 1.7, 0.8, yb + 2.7, yb + 2.88, acc, 0);
              }
            if (!lod && l > 16) {
              const dx = (bx - ax) / l,
                dz = (bz - az) / l,
                st = 3 + (b.s & 1);
              for (let k = 1; k < nb - 1; k += st)
                for (let f = 1; f < nf; f++) {
                  const m = ((k + 0.5) / nb) * l,
                    x = ax + dx * m + dz * 0.55,
                    z = az + dz * m - dx * 0.55,
                    y = yb + (H / nf) * f;
                  box(
                    x,
                    z,
                    dx,
                    dz,
                    (l / nb) * 0.47,
                    0.55,
                    y - 0.12,
                    y + 0.95,
                    f & 1 || r3 < 0.6 ? acc : wc,
                    0,
                    0.33,
                  );
                }
            }
          } else if ((T === 3 || T === 9) && nf > 1) {
            const g = yb + H / nf;
            wall(
              ax,
              az,
              bx,
              bz,
              yb,
              g,
              Math.max(1, Math.round(l / 4)),
              1,
              wc,
              l > 3 ? 4 : 0,
            );
            wall(
              ax,
              az,
              bx,
              bz,
              g,
              y1,
              nb,
              nf - 1,
              wc,
              l < bay * 0.55 ? 0 : T === 9 ? 8 : 2,
            );
          } else if (castle) {
            const s = yb + Math.min(H * 0.3, 5);
            wall(ax, az, bx, bz, yb, s, l / 3, (s - yb) / 3, wc, 12);
            if (y1 - s > 0.2)
              wall(
                ax,
                az,
                bx,
                bz,
                s,
                y1,
                la === 12 ? l / 3 : nb,
                la === 12
                  ? (y1 - s) / 3
                  : Math.max(1, Math.round((y1 - s) / fh)),
                wc,
                la,
              );
          } else if (T === 1 && b.st & 128 && nf > 1) {
            const m = yb + H / nf;
            wall(ax, az, bx, bz, yb, m, l / 3, (m - yb) / 3, wc, 0);
            wall(ax, az, bx, bz, m, y1, l / 3, (y1 - m) / 3, PINK, 0);
          } else
            wall(
              ax,
              az,
              bx,
              bz,
              yb,
              y1,
              la === 0 ? l / 3 : nb,
              la === 0 ? H / 3 : nf,
              wc,
              la,
            );
        }
    if (gb) {
      const c = [];
      for (let i = 0; i < p.length; i += 2) c.push(new Vector2(p[i], p[i + 1]));
      let tr = [];
      try {
        tr = ShapeUtils.triangulateShape(c, []);
      } catch {}
      for (const t of tr)
        face(
          t.map((k) => [c[k].x, y0, c[k].y]),
          t.map((k) => [c[k].x / 3, c[k].y / 3]),
          [176, 170, 158],
          14,
          [0, -1, 0],
        );
    }
    let rs = b.rs,
      done = false;
    // skridla, plech alebo lepenka: podla farby na snimke
    const rl = castle
      ? red > 0.16 || b.st & 12
        ? 9
        : 11
      : T === 4 || T === 3
        ? 11
        : meas
          ? red > 0.16 || (rm < 92 && T === 1 && rnd < 0.7)
            ? 9
            : 11
          : rnd < 0.82
            ? 9
            : 11;
    if (rs === 5) {
      // pultova strecha: jedna sikma rovina, vyssia strana pri susednej casti domu
      let bl = 0,
        ux = 1,
        uz = 0,
        sx = 0,
        sz = 0,
        cx = 0,
        cz = 0;
      const n2 = p.length / 2;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const dx = p[i] - p[j],
          dz = p[i + 1] - p[j + 1],
          l = Math.hypot(dx, dz);
        cx += p[i] / n2;
        cz += p[i + 1] / n2;
        if ((sh >> (j / 2)) & 1) {
          sx += dz;
          sz -= dx;
        }
        if (l > bl) {
          bl = l;
          ux = dz / l;
          uz = -dx / l;
        }
      }
      if (b.ro & 1) [ux, uz] = [-uz, ux];
      const q = sx * ux + sz * uz || (b.s & 1 ? 1 : -1);
      if (q < 0) {
        ux = -ux;
        uz = -uz;
      }
      let t0 = 1e9,
        t1 = -1e9;
      for (let i = 0; i < p.length; i += 2) {
        const t = p[i] * ux + p[i + 1] * uz;
        t0 = Math.min(t0, t);
        t1 = Math.max(t1, t);
      }
      const rise = Math.min(b.rh || (t1 - t0) * 0.16, (t1 - t0) * 0.9),
        yt = (x, z) => y1 + ((x * ux + z * uz - t0) / (t1 - t0 || 1)) * rise,
        E = [],
        c = [];
      for (let i = 0; i < p.length; i += 2) {
        const dx = p[i] - cx,
          dz = p[i + 1] - cz,
          l = Math.hypot(dx, dz) || 1,
          x = p[i] + (dx / l) * 0.28,
          z = p[i + 1] + (dz / l) * 0.28;
        E.push([x, yt(x, z) + 0.12, z]);
        c.push(new Vector2(x, z));
      }
      let tr = [];
      try {
        tr = ShapeUtils.triangulateShape(c, []);
      } catch {}
      for (const t of tr)
        face(
          t.map((k) => E[k]),
          t.map((k) => [
            (E[k][0] * uz - E[k][2] * ux) / 3,
            (E[k][0] * ux + E[k][2] * uz) / 3,
          ]),
          rc,
          rl,
          [0, 1, 0],
        );
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const a = E[j / 2],
          d = E[i / 2],
          o = [p[i + 1] - p[j + 1], 0, p[j] - p[i]],
          ya = yt(p[j], p[j + 1]),
          yb = yt(p[i], p[i + 1]),
          l = Math.hypot(o[0], o[2]) / 3,
          Q = [];
        if (yb - y1 > 0.02) Q.push([p[i], yb + 0.05, p[i + 1]]);
        if (ya - y1 > 0.02) Q.push([p[j], ya + 0.05, p[j + 1]]);
        if (Q.length)
          face(
            [[p[j], y1, p[j + 1]], [p[i], y1, p[i + 1]], ...Q],
            [[0, 0], [l, 0], ...Q.map((q) => [q[0] === p[i] ? l : 0, (q[1] - y1) / 3])],
            wc,
            0,
            o,
          );
        if (!lod)
          face(
            [a, d, [d[0], d[1] - 0.16, d[2]], [a[0], a[1] - 0.16, a[2]]],
            [
              [0, 0],
              [l, 0],
              [l, 0.05],
              [0, 0.05],
            ],
            lem,
            0,
            o,
          );
      }
      done = true;
    }
    if ((castle || (T === 7 && b.st & 4)) && (rs === 2 || rs === 3) && p.length > 8) {
      stan(p, y1, Math.min(4.2, (0.86 * A) / obvod(p)), b.rh || 4, rc, rl, sh);
      done = true;
    }
    if (T === 5 && rs !== 1 && !gb && b.tw && !done) {
      lod_(p, A, y1, b.rh || 6, rc, rl, wc);
      done = true;
    }
    if (!done && (rs === 2 || rs === 3)) {
      let R = rects(p, A);
      if (!R && A < 900) {
        // nepravidelny podorys: jedna strecha nad najmensim obdlznikom
        let bl = 0,
          ux = 1,
          uz = 0;
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
          const l = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]);
          if (l > bl) {
            bl = l;
            ux = (p[i] - p[j]) / l;
            uz = (p[i + 1] - p[j + 1]) / l;
          }
        }
        let a0 = 1e9,
          a1 = -1e9,
          b0 = 1e9,
          b1 = -1e9;
        for (let i = 0; i < p.length; i += 2) {
          const a = p[i] * ux + p[i + 1] * uz,
            d = p[i + 1] * ux - p[i] * uz;
          a0 = Math.min(a0, a);
          a1 = Math.max(a1, a);
          b0 = Math.min(b0, d);
          b1 = Math.max(b1, d);
        }
        if (A / ((a1 - a0) * (b1 - b0)) > 0.64) {
          const a = (a0 + a1) / 2,
            d = (b0 + b1) / 2,
            r = {
              x: a * ux - d * uz,
              z: a * uz + d * ux,
              ux,
              uz,
              l: a1 - a0,
              w: b1 - b0,
            };
          if (r.w > r.l) {
            [r.l, r.w] = [r.w, r.l];
            [r.ux, r.uz] = [-uz, ux];
          }
          R = [r];
        }
      }
      if (R && b.ro & 1 && rs === 2) {
        const r = R[0];
        [r.l, r.w] = [r.w, r.l];
        [r.ux, r.uz] = [-r.uz, r.ux];
      }
      if (R) {
        done = true;
        let k = 0;
        for (const r of R) {
          const rise =
            b.rh && !k
              ? b.rh
              : b.rh && k
                ? Math.min(b.rh * 0.92, (b.rh * r.w) / R[0].w)
                : Math.min(
                    r.w * (castle ? 0.9 : T === 1 ? 0.36 + r3 * 0.12 : 0.3),
                    castle ? 14 : 7,
                  );
          roofRect(
            r,
            y1 - k * 0.02,
            rise,
            rs === 3,
            rc,
            b.st & 128 ? PINK : wc,
            rl,
            T === 0 ? 0.2 : castle ? 0.15 : 0.45,
          );
          k++;
        }
        if (!lod && T === 1) {
          const r = R[0],
            rise = b.rh || r.w * (0.36 + r3 * 0.12),
            hw = r.w / 2,
            sl = rise / hw,
            on = (a, s, t) => [
              r.x + r.ux * a - r.uz * s * t * hw,
              y1 + rise * (1 - t),
              r.z + r.uz * a + r.ux * s * t * hw,
            ],
            K = Math.hypot(1, sl);
          // kominy
          for (let c = 0; c < (main ? (r2 < 0.22 && r.l > 11 ? 2 : r2 < 0.93 ? 1 : 0) : 0); c++) {
            const a = r.l * (c ? -0.26 : 0.06 + r2 * 0.2) * (b.s & 2 ? 1 : -1),
              q = on(a, b.s & 4 ? 1 : -1, 0.2),
              t = b.s % 5;
            box(q[0], q[2], r.ux, r.uz, 0.3 + (t & 1) * 0.12, 0.24, q[1] - 0.5, y1 + rise + 0.7, t < 2 ? [214, 208, 196] : t < 4 ? [168, 98, 76] : [190, 194, 198], t < 2 ? 0 : t < 4 ? 12 : 11, 0.9, 14);
            box(q[0], q[2], r.ux, r.uz, 0.36 + (t & 1) * 0.12, 0.3, y1 + rise + 0.7, y1 + rise + 0.78, [150, 148, 144], 14);
          }
          const south = r.ux < 0 ? 1 : -1; // strana strechy otocena viac na juh
          const patch = (a, s, t0, t1, w, c, l) => {
            const A0 = on(a - w / 2, s, t1),
              B0 = on(a + w / 2, s, t1),
              C0 = on(a + w / 2, s, t0),
              D0 = on(a - w / 2, s, t0),
              nx = (-r.uz * s * sl) / K,
              ny = 1 / K,
              nz = (r.ux * s * sl) / K,
              o = 0.06;
            face(
              [A0, B0, C0, D0].map((q) => [
                q[0] + nx * o,
                q[1] + ny * o,
                q[2] + nz * o,
              ]),
              [
                [0, 0],
                [w / 1.1, 0],
                [w / 1.1, ((t1 - t0) * hw * K) / 1.7],
                [0, ((t1 - t0) * hw * K) / 1.7],
              ],
              c,
              l,
              [nx, ny, nz],
            );
          };
          if (rise > 2.4 && hw > 3 && rs === 2 && r.l > 7) {
            const h2 = (b.s >> 5) % 100;
            if (h2 < 9) {
              // solarne panely na juznej strane
              patch(0, south, 0.25, 0.72, Math.min(r.l * 0.6, 7), [38, 46, 70], 26);
            } else if (h2 < 42) {
              // stresne okna
              const m = 1 + (b.s % 3);
              for (let q = 0; q < m; q++)
                patch(((q + 0.5) / m - 0.5) * r.l * 0.7, h2 & 1 ? 1 : -1, 0.42, 0.42 + 1.15 / (hw * K), 0.85, [255, 255, 255], 28);
            } else if (h2 < 58 && rise > 2.9) {
              // vikier
              const s = h2 & 1 ? 1 : -1,
                m = r.l > 11 ? 2 : 1;
              for (let q = 0; q < m; q++) {
                const a = m > 1 ? (q ? 1 : -1) * r.l * 0.22 : 0,
                  o = on(a, s, 0.72),
                  i = on(a, s, 0.3),
                  h = o[1] + Math.min(1.5, (i[1] - o[1]) * 0.95),
                  n = [-r.uz * s, r.ux * s],
                  w = 0.85,
                  L_ = [o[0] - r.ux * w, o[2] - r.uz * w],
                  R_ = [o[0] + r.ux * w, o[2] + r.uz * w];
                face([[L_[0], o[1] - 0.1, L_[1]], [R_[0], o[1] - 0.1, R_[1]], [R_[0], h, R_[1]], [L_[0], h, L_[1]]], [[0.14, 0.12], [0.86, 0.12], [0.86, 0.86], [0.14, 0.86]], wc, style, [n[0], 0, n[1]]);
                for (const e of [L_, R_]) {
                  const bk = [e[0] - n[0] * hw * 0.42, e[1] - n[1] * hw * 0.42];
                  face([[e[0], o[1] - 0.1, e[1]], [e[0], h, e[1]], [bk[0], h, bk[1]]], [[0, 0], [0, 0.5], [0.8, 0.5]], wc, 0, [e === L_ ? -r.ux : r.ux, 0, e === L_ ? -r.uz : r.uz]);
                }
                const f0 = [o[0] + n[0] * 0.25, o[2] + n[1] * 0.25],
                  bk = [o[0] - n[0] * hw * 0.62, o[2] - n[1] * hw * 0.62];
                for (const e of [1, -1])
                  face([[f0[0], h + 0.62, f0[1]], [f0[0] + r.ux * e * 1.05, h - 0.08, f0[1] + r.uz * e * 1.05], [bk[0] + r.ux * e * 1.05, h - 0.08, bk[1] + r.uz * e * 1.05], [bk[0], h + 0.62, bk[1]]], [[0, 0.4], [0, 0], [1.2, 0], [1.2, 0.4]], rc, rl, [r.ux * e * 0.6, 1, r.uz * e * 0.6]);
                face([[L_[0], h, L_[1]], [R_[0], h, R_[1]], [o[0], h + 0.58, o[2]]], [[0, 0], [0.6, 0], [0.3, 0.2]], wc, 0, [n[0], 0, n[1]]);
              }
            }
          }
          // okno v stite
          if (rs === 2 && rise > 2.3 && hw > 2.6)
            for (const s of [1, -1])
              decal(
                r.x + (r.ux * s * r.l) / 2,
                r.z + (r.uz * s * r.l) / 2,
                -r.uz * s,
                r.ux * s,
                rise > 3.4 ? 2.5 : 1.7,
                y1 + 0.05,
                y1 + Math.min(rise * 0.62, rise > 3.4 ? 2.4 : 1.6),
                b.st & 128 ? PINK : wc,
                raws ? 17 : rise > 3.4 ? style : 22,
              );
        }
      } else rs = A < 500 ? 4 : 1;
    }
    if (!done && (rs === 4 || rs === 6 || rs === 7 || rs === 8)) {
      let cx = 0,
        cz = 0,
        k = p.length / 2;
      for (let i = 0; i < p.length; i += 2) {
        cx += p[i] / k;
        cz += p[i + 1] / k;
      }
      const rise = b.rh || Math.min(Math.sqrt(A) * (rs === 6 ? 1 : 0.45), 9),
        prof =
          rs === 7
            ? [
                [1.02, 0],
                [1.2, 0.16],
                [1.12, 0.34],
                [0.72, 0.56],
                [0.3, 0.74],
                [0.1, 0.88],
                [0.02, 1],
              ]
            : rs === 8
              ? [
                  [1, 0],
                  [0.92, 0.38],
                  [0.7, 0.7],
                  [0.38, 0.92],
                  [0.02, 1],
                ]
              : castle
                ? [
                    [1.05, -0.01],
                    [0.62, 0.34],
                    [0.02, 1],
                  ]
                : [
                    [1.05, -0.02],
                    [0.01, 1],
                  ];
      done = true;
      for (let q = 0; q + 1 < prof.length; q++) {
        const [s0, t0] = prof[q],
          [s1, t1] = prof[q + 1];
        let u = 0;
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
          const l = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]) / 3,
            f = (a, s) => [cx + (p[a] - cx) * s, cz + (p[a + 1] - cz) * s],
            a0 = f(j, s0),
            b0 = f(i, s0),
            a1 = f(j, s1),
            b1 = f(i, s1),
            Y0 = y1 + t0 * rise,
            Y1 = y1 + t1 * rise;
          face(
            [
              [a0[0], Y0, a0[1]],
              [b0[0], Y0, b0[1]],
              [b1[0], Y1, b1[1]],
              [a1[0], Y1, a1[1]],
            ],
            [
              [u, t0 * 2],
              [u + l, t0 * 2],
              [u + l * 0.6, t1 * 2],
              [u + l * 0.4, t1 * 2],
            ],
            rc,
            rl,
            [(p[i] + p[j]) / 2 - cx, 0.6, (p[i + 1] + p[j + 1]) / 2 - cz],
          );
          u += l;
        }
      }
      if (castle && rise > 5)
        box(
          cx,
          cz,
          1,
          0,
          0.06,
          0.06,
          y1 + rise - 0.3,
          y1 + rise + 2,
          [210, 180, 90],
          11,
        );
    }
    if (!done) {
      const c = [],
        hs = [];
      for (let i = 0; i < p.length; i += 2) c.push(new Vector2(p[i], p[i + 1]));
      for (let h = 1; h < b.p.length; h++) {
        const q = [];
        for (let i = 0; i < b.p[h].length; i += 2)
          q.push(new Vector2(b.p[h][i], b.p[h][i + 1]));
        hs.push(q);
      }
      let tr = [];
      try {
        tr = ShapeUtils.triangulateShape(c, hs);
      } catch {}
      const all = c.concat(...hs),
        s = n,
        f = T === 8 || T === 4 || (meas && rm > 150 && T !== 2) ? 11 : 10,
        col = b.rc ? rc : [150, 150, 148];
      for (const q of all) v(q.x, y1, q.y, 0, 1, 0, q.x / 4, q.y / 4, col, f);
      if (T !== 8 && T !== 4)
        rim(
          p,
          y1 + (T === 1 ? 0.04 : 0.1),
          T === 1 ? 0.34 : T === 0 ? 0.12 : 0.06,
          T === 1 ? 0.26 : T === 0 ? 0.14 : 0.35,
          T === 1 ? (r2 < 0.6 ? [206, 203, 196] : lem) : [168, 170, 170],
          sh,
        );
      if (!lod && T === 1 && main && r2 < 0.8) {
        const cx = (b.x0 + b.x1) / 2,
          cz = (b.z0 + b.z1) / 2;
        if (inP(p, cx, cz)) box(cx, cz, 1, 0, 0.36, 0.3, y1, y1 + 1.1, r3 < 0.5 ? [168, 98, 76] : [205, 200, 190], r3 < 0.5 ? 12 : 0, 0.9, 14);
      }
      for (const t of tr) {
        const [a, d, e] = t,
          A_ = all[a],
          B = all[d],
          E = all[e];
        (B.x - A_.x) * (E.y - A_.y) - (B.y - A_.y) * (E.x - A_.x) < 0
          ? I.push(s + a, s + d, s + e)
          : I.push(s + a, s + e, s + d);
      }
      if (!lod && T === 2 && A > 120) {
        const R = rects(p, A);
        if (R) {
          const r = R[0],
            m = Math.max(1, Math.round(r.l / 22));
          for (let i = 0; i < m; i++) {
            const a = ((i + 0.5) / m - 0.5) * r.l;
            box(
              r.x + r.ux * a,
              r.z + r.uz * a,
              r.ux,
              r.uz,
              2.2,
              Math.min(2.4, r.w * 0.3),
              y1,
              y1 + 2.5,
              wc,
              0,
              0.33,
              10,
            );
          }
        }
      }
      if (T === 8)
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
          wall(
            p[j],
            p[j + 1],
            p[i],
            p[i + 1],
            y1 - 0.35,
            y1 + 0.05,
            1,
            0.1,
            [205, 205, 205],
            11,
          );
    }
    if (b.tw) veza(b, wc);
    if (castle && b.st & 4) {
      // vezicka na hrebeni kaplnky
      const R = rects(p, A);
      if (R) {
        const r = R[0],
          a = r.l * 0.2,
          x = r.x + r.ux * a,
          z = r.z + r.uz * a,
          y = y1 + b.rh;
        box(x, z, r.ux, r.uz, 0.7, 0.7, y - 2, y + 2.2, [58, 62, 66], 11);
        kupola(x, z, r.ux, r.uz, 0.95, y + 2.2, 8.5, 1, [58, 62, 66], 11);
      }
    }
    if (castle && b.st & 8) {
      // oranzovy pas v mozaike pri hrebeni
      const R = rects(p, A);
      if (R) {
        const r = R[0],
          hw = r.w / 2,
          hl = r.l / 2 - hw * 0.95;
        for (const s of [1, -1])
          for (const [t0, t1, c] of [
            [0.03, 0.2, [214, 132, 70]],
            [0.28, 0.36, [200, 150, 80]],
          ]) {
            const q = (e, t, k) => [
              r.x + r.ux * e * (hl + hw * 0.95 * t) - r.uz * s * hw * t,
              y1 + b.rh * (1 - t) + 0.12,
              r.z + r.uz * e * (hl + hw * 0.95 * t) + r.ux * s * hw * t,
            ];
            face([q(-1, t1), q(1, t1), q(1, t0), q(-1, t0)], [[0, 0], [r.l / 2, 0], [r.l / 2, 1], [0, 1]], c, 9, [-r.uz * s, 1, r.ux * s]);
          }
      }
    }
    if (T === 5 && A > 110 && b.h < 20 && !gb && !b.tw && !b.st && !NOTW.has(b.n)) {
      const R = rects(p, A),
        r = R ? R[0] : null;
      if (r) {
        const s = Math.min(3, r.w * 0.28),
          a = -r.l / 2 + s,
          x = r.x + r.ux * a,
          z = r.z + r.uz * a,
          yt = y1 + b.h * 0.95 + 2;
        box(x, z, r.ux, r.uz, s, s, b.lo - 1, yt, wc, 0, 0.33);
        for (const q of [1, -1])
          face(
            [
              [
                x + r.ux * q * (s + 0.03) - r.uz * -1,
                yt - 3.4,
                z + r.uz * q * (s + 0.03) + r.ux * -1,
              ],
              [
                x + r.ux * q * (s + 0.03) - r.uz,
                yt - 3.4,
                z + r.uz * q * (s + 0.03) + r.ux,
              ],
              [
                x + r.ux * q * (s + 0.03) - r.uz,
                yt - 0.6,
                z + r.uz * q * (s + 0.03) + r.ux,
              ],
              [
                x + r.ux * q * (s + 0.03) - r.uz * -1,
                yt - 0.6,
                z + r.uz * q * (s + 0.03) + r.ux * -1,
              ],
            ],
            [
              [0.3, 0.15],
              [0.7, 0.15],
              [0.7, 0.85],
              [0.3, 0.85],
            ],
            wc,
            7,
            [r.ux * q, 0, r.uz * q],
          );
        const rf = { x, z, ux: r.ux, uz: r.uz, l: s * 2, w: s * 2 };
        roofRect(rf, yt, s * 3.2, true, [120, 74, 60], wc, 11, 0.3);
        box(
          x,
          z,
          1,
          0,
          0.05,
          0.05,
          yt + s * 3,
          yt + s * 3.2 + 1.7,
          [225, 190, 90],
          11,
        );
        box(
          x,
          z + 0,
          r.ux,
          r.uz,
          0.45,
          0.05,
          yt + s * 3.2 + 0.9,
          yt + s * 3.2 + 1.02,
          [225, 190, 90],
          11,
        );
      }
    }
  }
  const o = {
    id,
    lod,
    n,
    P: P.slice(0, n * 3),
    N: N.slice(0, n * 4),
    U: U.slice(0, n * 2),
    C: C.slice(0, n * 4),
    L: L.slice(0, n * 4),
    I: n > 65535 ? new Uint32Array(I) : new Uint16Array(I),
  };
  postMessage(o, [
    o.P.buffer,
    o.N.buffer,
    o.U.buffer,
    o.C.buffer,
    o.L.buffer,
    o.I.buffer,
  ]);
};
