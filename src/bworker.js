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
const hex = (c) => {
  if (!c) return null;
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
  house: [
    "#efe6cf",
    "#f3f0e8",
    "#ead9a8",
    "#e8c7a0",
    "#cfd8bd",
    "#c9ccca",
    "#e2b79c",
    "#d9d2c2",
    "#f0e2b8",
    "#bfcad2",
    "#d7c3a1",
  ],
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
          [225, 220, 210],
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
          0,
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
              [225, 220, 210],
              0,
              [r.ux * s, 0, r.uz * s],
            );
      }
    }
  };
  for (const b of list) {
    const p = b.p[0],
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
                ? [236, 226, 202]
                : T === 5
                  ? [242, 232, 205]
                  : pick(PAL.house, rnd)),
      acc = pick(PAL.acc, r2);
    let rc = hex(b.rc) || (castle ? [186, 222, 236] : pick(PAL.roof, r2));
    const lay = [0, 1, 2, 4, 5, 7, 13, 2, 0, 8][T],
      bay = [3, 3.3, 3.1, 4, 6, 4.4, 4.2, 3.2, 4, 3.3][T],
      fh = [2.6, 3.05, 2.85, 3.9, 6, 9, 4.6, 3.2, 3, 3.5][T];
    if (T === 8) {
      box(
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
    } else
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
              [160, 156, 148],
              castle ? 12 : 14,
            );
          const yb = gb ? y0 : y0 + (T === 0 || T === 4 ? 0.15 : 0.45),
            H = y1 - yb;
          if (H < 0.1) continue;
          const nb = Math.max(1, Math.round(l / bay)),
            nf = Math.max(1, Math.round(H / fh));
          let la = lay;
          if (l < bay * 0.55 || H < fh * 0.6) la = castle ? 12 : 0;
          if (T === 0) {
            if (j === q.length - 2 && l > 2.3 && l < 8)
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
                b.s % 7 === 0 ? 15 : 0,
              );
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
    const rl = castle ? 11 : T === 4 || T === 3 ? 11 : rnd < 0.82 ? 9 : 11;
    if (b.rc && T !== 1 && !castle) rc = hex(b.rc) || rc;
    if (rs === 2 || rs === 3) {
      const R = rects(p, A);
      if (R) {
        done = true;
        let k = 0;
        for (const r of R) {
          const rise =
            b.rh && !k
              ? b.rh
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
            wc,
            rl,
            T === 0 ? 0.2 : castle ? 0.15 : 0.45,
          );
          k++;
        }
        if (!lod && T === 1 && r3 < 0.85) {
          const r = R[0],
            a = r.l * (0.12 + r2 * 0.2),
            rise = r.w * 0.4;
          box(
            r.x + r.ux * a - r.uz * r.w * 0.1,
            r.z + r.uz * a + r.ux * r.w * 0.1,
            r.ux,
            r.uz,
            0.32,
            0.24,
            y1 + rise * 0.3,
            y1 + rise + 0.75,
            [168, 98, 76],
            12,
            0.9,
            14,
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
        f = T === 8 || T === 4 ? 11 : 10,
        col = b.rc ? rc : [200, 200, 198];
      for (const q of all) v(q.x, y1, q.y, 0, 1, 0, q.x / 4, q.y / 4, col, f);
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
    if (T === 5 && A > 110 && b.h < 20 && !gb) {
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
