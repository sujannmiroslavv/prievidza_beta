// Minimapa a velka mapa s navigaciou.
const COL = {
  0: "#2b3a30",
  1: "#35503a",
  2: "#4a5136",
  3: "#1f3a2a",
  4: "#2f6d8f",
  5: "#3a4540",
  6: "#474a4c",
  7: "#3a4540",
  8: "#3a4540",
  9: "#505355",
  10: "#3d5636",
  11: "#2f4a33",
  12: "#3f6b48",
  13: "#59513f",
  14: "#5b8a55",
};
export class GMap {
  constructor(g) {
    this.g = g;
    const w = g.w,
      n = w.mw >> 1,
      c = (this.base = document.createElement("canvas"));
    c.width = c.height = n;
    const x = c.getContext("2d"),
      im = x.createImageData(n, n),
      P = Object.fromEntries(
        Object.entries(COL).map(([k, v]) => [
          k,
          [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)),
        ]),
      );
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const m = P[w.M[j * 2 * w.mw + i * 2]] || P[0],
          X = w.ox + ((i + 0.5) * w.size) / n,
          Z = w.oz + ((j + 0.5) * w.size) / n,
          s =
            1 +
            Math.max(
              -0.4,
              Math.min(
                0.4,
                (w.h(X - 12, Z - 12) - w.h(X + 12, Z + 12)) * -0.03,
              ),
            ),
          k = (j * n + i) * 4;
        im.data[k] = m[0] * s;
        im.data[k + 1] = m[1] * s;
        im.data[k + 2] = m[2] * s;
        im.data[k + 3] = 255;
      }
    x.putImageData(im, 0, 0);
    this.route = null;
    this.wp = null;
    this.z = 0.09;
    this.cx = 0;
    this.cz = 0;
  }
  roads(c, x0, z0, x1, z1, S, all) {
    const w = this.g.w,
      B = [[], [], [], []],
      seen = new Set();
    for (let a = Math.floor(x0 / 64); a <= Math.floor(x1 / 64); a++)
      for (let b = Math.floor(z0 / 64); b <= Math.floor(z1 / 64); b++)
        for (const id of w.rg.get((a + 4096) * 8192 + b + 4096) || []) {
          const r = w.roads[w.segR[id]];
          if (seen.has(r.id)) continue;
          seen.add(r.id);
          if (r.c <= 3) B[3].push(r);
          else if (r.c <= 5) B[2].push(r);
          else if (r.c <= 7) B[1].push(r);
          else if (all) B[0].push(r);
        }
    this.line(c, B, S);
  }
  line(c, B, S) {
    c.lineCap = c.lineJoin = "round";
    B.forEach((l, k) => {
      if (!l.length) return;
      c.strokeStyle = ["#8d9a8f88", "#cdd5cf", "#f0efe6", "#f3c64b"][k];
      c.lineWidth = Math.max(
        [0.6, 1, 1.6, 2.4][k],
        [2.4, 5.5, 6.5, 8.5][k] * S,
      );
      c.beginPath();
      for (const r of l) {
        c.moveTo(r.p[0] * S, r.p[1] * S);
        for (let i = 1; i < r.n; i++)
          c.lineTo(r.p[i * 2] * S, r.p[i * 2 + 1] * S);
      }
      c.stroke();
    });
  }
  // kde na trase prave som: prejdena cast sa uz nekresli. Hlada sa len kusok dopredu, aby kruh alebo druhe kolo nepreskocili; pri navigacii sa po skratke najde aj vzdialenejsie miesto
  done(R, x, z) {
    const P = R.pts;
    R.i ??= 0;
    R.t ??= 0;
    const find = (far, lim) => {
      let s = 0,
        B = null;
      for (let i = R.i; i < P.length - 1 && s < far; i++) {
        const ax = P[i][0],
          az = P[i][1],
          dx = P[i + 1][0] - ax,
          dz = P[i + 1][1] - az,
          l = dx * dx + dz * dz;
        let t = l ? ((x - ax) * dx + (z - az) * dz) / l : 1;
        t = Math.max(i === R.i ? R.t : 0, Math.min(1, t));
        const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
        if (d < lim && (!B || d < B[0] - 0.01)) B = [d, i, t];
        s += Math.sqrt(l);
      }
      return B;
    };
    const b = find(90, 22) || (this.wp && find(1e9, 14));
    if (b) {
      R.i = b[1];
      R.t = b[2];
    }
    const a = P[R.i],
      n = P[R.i + 1] || a;
    return [a[0] + (n[0] - a[0]) * R.t, a[1] + (n[1] - a[1]) * R.t];
  }
  marks(c, S, big) {
    const g = this.g;
    if (this.route) {
      const me = g.pos(),
        q = this.done(this.route, me.x, me.z);
      c.strokeStyle = "#2fb4ff";
      c.lineWidth = big ? 5 : 6;
      c.beginPath();
      c.moveTo(q[0] * S, q[1] * S);
      for (let i = this.route.i + 1; i < this.route.pts.length; i++)
        c.lineTo(this.route.pts[i][0] * S, this.route.pts[i][1] * S);
      c.stroke();
    }
    if (this.wp) {
      c.fillStyle = "#e4482f";
      c.beginPath();
      c.arc(this.wp[0] * S, this.wp[1] * S, 7, 0, 7);
      c.fill();
      c.strokeStyle = "#fff";
      c.lineWidth = 2;
      c.stroke();
    }
    for (const o of g.others?.() || []) {
      c.fillStyle = o.c || "#ffb02e";
      c.beginPath();
      c.arc(o.x * S, o.z * S, big ? 5 : 4.5, 0, 7);
      c.fill();
    }
  }
  arrow(c, x, z, a) {
    c.save();
    c.translate(x, z);
    c.rotate(Math.PI - a);
    c.fillStyle = "#fff";
    c.strokeStyle = "#0c4a94";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, -11);
    c.lineTo(7.5, 8);
    c.lineTo(0, 4);
    c.lineTo(-7.5, 8);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
  mini(cv, x, z, a, speed) {
    const c = cv.getContext("2d"),
      n = cv.width,
      S = (Math.max(0.24, 0.62 - speed * 0.008) * n) / 220,
      R = (n / 2 / S) * 1.45,
      w = this.g.w;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, n, n);
    c.save();
    c.beginPath();
    c.arc(n / 2, n / 2, n / 2, 0, 7);
    c.clip();
    c.fillStyle = "#24312a";
    c.fillRect(0, 0, n, n);
    c.translate(n / 2, n * 0.62);
    c.rotate(a + Math.PI);
    c.translate(-x * S, -z * S);
    c.imageSmoothingEnabled = true;
    const k = this.base.width / w.size,
      sx = (x - R - w.ox) * k,
      sz = (z - R - w.oz) * k;
    c.drawImage(
      this.base,
      sx,
      sz,
      2 * R * k,
      2 * R * k,
      (x - R) * S,
      (z - R) * S,
      2 * R * S,
      2 * R * S,
    );
    this.roads(c, x - R, z - R, x + R, z + R, S, true);
    this.marks(c, S);
    c.restore();
    this.arrow(c, n / 2, n * 0.62, Math.PI);
    c.fillStyle = "#fff";
    c.font = "600 15px Bahnschrift";
    c.textAlign = "center";
    const an = -a - Math.PI;
    const nx = n / 2 + Math.sin(-an + Math.PI) * 0,
      r = n / 2 - 13;
    c.fillText(
      "S",
      n / 2 - Math.sin(a + Math.PI) * -r,
      n / 2 - Math.cos(a + Math.PI) * r + 5,
    );
  }
  big(cv, x, z, a) {
    const c = cv.getContext("2d"),
      W = (cv.width = cv.clientWidth),
      H = (cv.height = cv.clientHeight),
      S = this.z,
      w = this.g.w;
    c.fillStyle = "#16211c";
    c.fillRect(0, 0, W, H);
    c.save();
    c.translate(W / 2 - this.cx * S, H / 2 - this.cz * S);
    c.drawImage(this.base, w.ox * S, w.oz * S, w.size * S, w.size * S);
    const X0 = this.cx - W / 2 / S,
      Z0 = this.cz - H / 2 / S,
      X1 = this.cx + W / 2 / S,
      Z1 = this.cz + H / 2 / S;
    if (S < 0.13) {
      this.sm ||= (() => {
        const B = [[], [], [], []];
        for (const r of w.roads)
          r.c <= 3
            ? B[3].push(r)
            : r.c <= 5
              ? B[2].push(r)
              : r.c <= 7
                ? B[1].push(r)
                : 0;
        return B;
      })();
      this.line(c, S < 0.07 ? [[], [], this.sm[2], this.sm[3]] : this.sm, S);
    } else this.roads(c, X0, Z0, X1, Z1, S, S > 0.22);
    if (S > 0.3) {
      c.fillStyle = "#9aa59d";
      for (const b of w.bld) {
        if (b.x1 < X0 || b.x0 > X1 || b.z1 < Z0 || b.z0 > Z1) continue;
        const p = b.p[0];
        c.beginPath();
        for (let i = 0; i < p.length; i += 2)
          i
            ? c.lineTo(p[i] * S, p[i + 1] * S)
            : c.moveTo(p[i] * S, p[i + 1] * S);
        c.fill();
      }
    }
    this.marks(c, S, true);
    c.textAlign = "center";
    c.lineWidth = 4;
    c.strokeStyle = "#0f1814cc";
    const tx = (t, X, Z, f, col) => {
      c.font = f;
      c.fillStyle = col;
      c.strokeText(t, X * S, Z * S);
      c.fillText(t, X * S, Z * S);
    };
    if (S > 0.16)
      for (const p of w.pois)
        if (
          /castle|attraction|museum|viewpoint|zoo|memorial|manor|ruins/.test(
            p.k,
          ) &&
          p.x > X0 &&
          p.x < X1 &&
          p.z > Z0 &&
          p.z < Z1 &&
          (S > 0.5 || /castle|zoo|museum|attraction/.test(p.k))
        )
          tx(p.n, p.x, p.z, "13px Bahnschrift", "#ffd98a");
    for (const p of w.places) {
      if (
        p.k === "peak"
          ? S < 0.13
          : p.k === "suburb" || p.k === "hamlet"
            ? S < 0.1
            : 0
      )
        continue;
      tx(
        (p.k === "peak" ? "▲ " : "") + p.n,
        p.x,
        p.z,
        p.k === "town"
          ? "600 22px Bahnschrift"
          : p.k === "village"
            ? "600 17px Bahnschrift"
            : "14px Bahnschrift",
        p.k === "peak" ? "#c7bfa2" : "#fff",
      );
    }
    this.arrow(c, x * S, z * S, a);
    c.restore();
  }
  // maly nahlad do menu: ulica, trat alebo body obce; kreslim ho v malom, menu ho zvacsi na kocky
  view(cv, pts, kind, s) {
    const c = cv.getContext("2d"),
      W = cv.width,
      H = cv.height,
      w = this.g.w;
    let L = [];
    if (s?.r) {
      L = s.rs || [s.r];
      pts = L.flatMap((r) => {
        const o = [];
        for (let i = 0; i < r.p.length; i += 2) o.push([r.p[i], r.p[i + 1]]);
        return o;
      });
    }
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (const [x, z] of pts) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    const cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2,
      S = Math.min(
        0.24,
        (W * 0.78) / Math.max(1, x1 - x0),
        (H * 0.78) / Math.max(1, z1 - z0),
      ),
      hw = W / 2 / S,
      hh = H / 2 / S;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#24312a";
    c.fillRect(0, 0, W, H);
    c.save();
    c.translate(W / 2 - cx * S, H / 2 - cz * S);
    c.imageSmoothingEnabled = false;
    c.drawImage(this.base, w.ox * S, w.oz * S, w.size * S, w.size * S);
    if (S < 0.06) {
      this.sm ||= (() => {
        const B = [[], [], [], []];
        for (const r of w.roads)
          r.c <= 3
            ? B[3].push(r)
            : r.c <= 5
              ? B[2].push(r)
              : r.c <= 7
                ? B[1].push(r)
                : 0;
        return B;
      })();
      this.line(c, [[], [], S < 0.025 ? [] : this.sm[2], this.sm[3]], S);
    } else this.roads(c, cx - hw, cz - hh, cx + hw, cz + hh, S);
    c.lineCap = c.lineJoin = "round";
    for (const [col, wd] of [
      ["#000", 5],
      [kind === 2 ? "#ff5a36" : "#ffd23a", 3],
    ]) {
      c.strokeStyle = col;
      c.lineWidth = wd;
      c.beginPath();
      if (kind === 2)
        pts.forEach((p, i) =>
          i ? c.lineTo(p[0] * S, p[1] * S) : c.moveTo(p[0] * S, p[1] * S),
        );
      else
        for (const r of L) {
          c.moveTo(r.p[0] * S, r.p[1] * S);
          for (let i = 2; i < r.p.length; i += 2)
            c.lineTo(r.p[i] * S, r.p[i + 1] * S);
        }
      c.stroke();
    }
    if (kind === 2 || (!L.length && kind !== 1)) {
      const [x, z] = pts[0];
      c.fillStyle = "#000";
      c.fillRect(x * S - 4, z * S - 4, 8, 8);
      c.fillStyle = kind === 2 ? "#fff" : "#ff4a35";
      c.fillRect(x * S - 3, z * S - 3, 6, 6);
    }
    c.restore();
  }
  go(x, z, px, pz) {
    this.wp = [x, z];
    this.route = this.g.w.route(px, pz, x, z);
    if (this.route) this.route.pts.push([x, z, 5]);
    return this.route;
  }
}
