// Zo surovych dat (OSM + vyskove dlazdice) vyrobi subory sveta v public/world.
import fs from "node:fs";
const RE = 6378137,
  RAD = Math.PI / 180,
  C = 2 * Math.PI * RE,
  T = 14,
  NT = 2 ** T;
const LON0 = 18.6235,
  LAT0 = 48.7718,
  K = Math.cos(LAT0 * RAD);
const MX = (lon) => lon * RAD * RE,
  MY = (lat) => RE * Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));
const MX0 = MX(LON0),
  MY0 = MY(LAT0);
const X = (lon) => (MX(lon) - MX0) * K,
  Z = (lat) => -(MY(lat) - MY0) * K;
const tx = (lon) => Math.floor(((lon + 180) / 360) * NT),
  ty = (lat) => Math.floor(((C / 2 - MY(lat)) / C) * NT);
const TX0 = tx(18.52),
  TX1 = tx(18.73),
  TY0 = ty(48.82),
  TY1 = ty(48.675);
const S = (C / NT) * K,
  NX = TX1 - TX0 + 1,
  NY = TY1 - TY0 + 1,
  N = 512,
  CELL = S / N;
const W = NX * N + 1,
  H = NY * N + 1;
const OX = ((TX0 * C) / NT - C / 2 - MX0) * K,
  OZ = -(C / 2 - (TY0 * C) / NT - MY0) * K;
const t0 = Date.now(),
  log = (...a) =>
    console.log(((Date.now() - t0) / 1000).toFixed(1) + "s", ...a);
log(
  `mriezka ${W}x${H}, bunka ${CELL.toFixed(3)} m, svet ${((NX * S) / 1000).toFixed(1)} x ${((NY * S) / 1000).toFixed(1)} km`,
);
const load = (n) =>
  JSON.parse(fs.readFileSync(`data/raw/osm-${n}.json`)).elements;
const hash = (n) => {
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
};

// ---------- teren: DMR 5.0 (laserove meranie), 512 px na dlazdicu
const mb = fs.readFileSync("data/raw/dmr5.bin"),
  mos = new Uint16Array(
    mb.buffer.slice(mb.byteOffset, mb.byteOffset + mb.length),
  ),
  mw = (NX + 2) * 512;
let G = new Float32Array(W * H);
for (let j = 0; j < H; j++) {
  const v = j - 0.5 + 512,
    y = Math.floor(v),
    fy = v - y;
  for (let i = 0; i < W; i++) {
    const u = i - 0.5 + 512,
      x = Math.floor(u),
      fx = u - x,
      k = y * mw + x;
    G[j * W + i] =
      ((mos[k] * (1 - fx) + mos[k + 1] * fx) * (1 - fy) +
        (mos[k + mw] * (1 - fx) + mos[k + mw + 1] * fx) * fy) /
      20;
  }
}
log("teren");
const gi = (x) => (x - OX) / CELL,
  gj = (z) => (z - OZ) / CELL;
const hAt = (x, z) => {
  const u = Math.min(W - 1.001, Math.max(0, gi(x))),
    v = Math.min(H - 1.001, Math.max(0, gj(z))),
    i = u | 0,
    j = v | 0,
    a = u - i,
    b = v - j,
    k = j * W + i;
  return (
    (G[k] * (1 - a) + G[k + 1] * a) * (1 - b) +
    (G[k + W] * (1 - a) + G[k + W + 1] * a) * b
  );
};

// ---------- geometria
const pt = (g) => [X(g.lon), Z(g.lat)];
function rings(e) {
  if (e.type === "way")
    return e.geometry?.length > 3
      ? { outer: [e.geometry.map(pt)], inner: [] }
      : null;
  const join = (role) => {
    const segs = (e.members || [])
        .filter(
          (m) =>
            m.type === "way" &&
            m.geometry?.length > 1 &&
            (role === "inner" ? m.role === "inner" : m.role !== "inner"),
        )
        .map((m) => m.geometry.map(pt)),
      out = [];
    const eq = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05;
    while (segs.length) {
      let r = segs.pop(),
        grow = true;
      while (grow && !eq(r[0], r.at(-1))) {
        grow = false;
        for (let i = 0; i < segs.length; i++) {
          const s = segs[i];
          if (eq(r.at(-1), s[0])) r = r.concat(s.slice(1));
          else if (eq(r.at(-1), s.at(-1)))
            r = r.concat(s.slice().reverse().slice(1));
          else continue;
          segs.splice(i, 1);
          grow = true;
          break;
        }
      }
      if (r.length > 3) out.push(r);
    }
    return out;
  };
  const outer = join("outer");
  return outer.length ? { outer, inner: join("inner") } : null;
}
const area = (r) => {
  let s = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    s += r[j][0] * r[i][1] - r[i][0] * r[j][1];
  return s / 2;
};
const inside = (r, x, z) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if (
      r[i][1] > z !== r[j][1] > z &&
      x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]
    )
      c = !c;
  return c;
};
function fill(rs, cb) {
  let lo = 1e9,
    hi = -1e9;
  for (const r of rs)
    for (const p of r) {
      const v = gj(p[1]);
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  for (
    let j = Math.max(0, Math.ceil(lo));
    j <= Math.min(H - 1, Math.floor(hi));
    j++
  ) {
    const xs = [];
    for (const r of rs)
      for (let a = 0, b = r.length - 1; a < r.length; b = a++) {
        const v1 = gj(r[a][1]),
          v2 = gj(r[b][1]);
        if (v1 > j !== v2 > j)
          xs.push(
            gi(r[a][0]) + ((j - v1) / (v2 - v1)) * (gi(r[b][0]) - gi(r[a][0])),
          );
      }
    xs.sort((a, b) => a - b);
    for (let q = 0; q + 1 < xs.length; q += 2)
      for (
        let i = Math.max(0, Math.ceil(xs[q]));
        i <= Math.min(W - 1, Math.floor(xs[q + 1]));
        i++
      )
        cb(j * W + i, i, j);
  }
}
function along(p, rad, cb) {
  // bunky do vzdialenosti rad od lomenej ciary
  for (let s = 0; s + 1 < p.length; s++) {
    const [ax, az] = p[s],
      [bx, bz] = p[s + 1],
      dx = bx - ax,
      dz = bz - az,
      L2 = dx * dx + dz * dz || 1e-9;
    const i0 = Math.max(0, Math.floor(gi(Math.min(ax, bx) - rad))),
      i1 = Math.min(W - 1, Math.ceil(gi(Math.max(ax, bx) + rad))),
      j0 = Math.max(0, Math.floor(gj(Math.min(az, bz) - rad))),
      j1 = Math.min(H - 1, Math.ceil(gj(Math.max(az, bz) + rad)));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = OX + i * CELL,
          z = OZ + j * CELL,
          q = ((x - ax) * dx + (z - az) * dz) / L2,
          t = Math.min(1, Math.max(0, q)),
          d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d <= rad) cb(j * W + i, d, s, t, (q - t) * Math.sqrt(L2));
      }
  }
}
function resample(p, step) {
  const o = [p[0]];
  for (let s = 0; s + 1 < p.length; s++) {
    const [ax, az] = p[s],
      [bx, bz] = p[s + 1],
      n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 1; k <= n; k++)
      o.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  return o;
}
function smooth(h, r) {
  const o = new Array(h.length);
  for (let i = 0; i < h.length; i++) {
    const q = Math.min(r, i, h.length - 1 - i);
    let s = 0,
      w = 0;
    for (let k = -q; k <= q; k++) {
      const g = Math.exp(-2 * (k / (r || 1)) ** 2);
      s += h[i + k] * g;
      w += g;
    }
    o[i] = s / w;
  }
  return o;
}

// ---------- povrchy
const M = new Uint8Array(W * H),
  CL = {
    meadow: 1,
    grass: 1,
    village_green: 1,
    recreation_ground: 1,
    cemetery: 1,
    farmland: 2,
    farmyard: 6,
    forest: 3,
    wood: 3,
    residential: 5,
    industrial: 6,
    retail: 6,
    commercial: 6,
    railway: 6,
    orchard: 10,
    allotments: 10,
    garden: 1,
    park: 1,
    plant_nursery: 10,
    scrub: 11,
    heath: 11,
    pitch: 12,
    golf_course: 1,
    quarry: 13,
    landfill: 13,
    construction: 13,
    grassland: 1,
    scree: 13,
    sand: 13,
  };
const land = load("land"),
  polys = [],
  ponds = [],
  rivers = [],
  treeRows = [],
  streams = [];
for (const e of land) {
  const t = e.tags || {};
  if (e.type === "way" && t.waterway === "river") {
    rivers.push({ p: e.geometry.map(pt), w: parseFloat(t.width) || 11 });
    continue;
  }
  if (
    e.type === "way" &&
    /^(stream|canal|ditch|drain)$/.test(t.waterway || "") &&
    e.geometry?.length > 1 &&
    !(t.tunnel && t.tunnel !== "no") &&
    t.intermittent !== "yes"
  ) {
    streams.push({
      p: e.geometry.map(pt),
      w: Math.min(
        6,
        parseFloat(t.width) || (t.waterway === "stream" ? 1.5 : 1.1),
      ),
    });
    continue;
  }
  if (e.type === "way" && t.natural === "tree_row") {
    treeRows.push(e.geometry.map(pt));
    continue;
  }
  const r = rings(e);
  if (!r) continue;
  const A = r.outer.reduce((s, o) => s + Math.abs(area(o)), 0);
  if (t.natural === "water") {
    if (!/river|stream|canal/.test(t.water || "") && A > 60)
      ponds.push({ r, A, n: t.name });
    else polys.push({ c: 4, r, A });
    continue;
  }
  const c =
    t.amenity === "parking"
      ? 9
      : CL[t.landuse] || CL[t.natural] || CL[t.leisure];
  if (c) polys.push({ c, r, A });
}
polys.sort(
  (a, b) => (a.c === 5 ? 1e12 : 0) + b.A - a.A - (b.c === 5 ? 1e12 : 0),
);
polys.sort((a, b) => b.A - a.A);
for (const p of polys)
  fill([...p.r.outer, ...p.r.inner], (k) => {
    M[k] = p.c;
  });
// ---------- lyziarske svahy a vleky
const ski = JSON.parse(fs.readFileSync("data/raw/osm-ski.json")).elements,
  lifts = [],
  NOTREE = (k) => {
    if (M[k] === 3 || M[k] === 11 || M[k] === 0 || M[k] === 1 || M[k] === 10)
      M[k] = 14;
  };
for (const e of ski) {
  const t = e.tags || {};
  if (
    t.landuse === "winter_sports" ||
    (t["piste:type"] &&
      e.type === "way" &&
      e.geometry?.length > 3 &&
      Math.hypot(
        e.geometry[0].lat - e.geometry.at(-1).lat,
        e.geometry[0].lon - e.geometry.at(-1).lon,
      ) < 1e-6)
  ) {
    const r = rings(e);
    if (r) fill([...r.outer, ...r.inner], NOTREE);
  } else if (t["piste:type"] && e.geometry) {
    const g = e.geometry.map(pt);
    along(g, 16, NOTREE);
    for (const q of [g[0], g.at(-1)]) along([q, [q[0] + 1, q[1]]], 26, NOTREE);
  }
  if (
    e.type === "way" &&
    /lift|platter|t-bar|j-bar|chair/.test(t.aerialway || "") &&
    e.geometry
  )
    lifts.push({ e, t, p: e.geometry.map(pt) });
}
for (const l of lifts) along(l.p, 9, NOTREE);
log(
  "povrchy",
  polys.length,
  "potoky",
  streams.length,
  "vleky",
  lifts.length,
  "rybniky",
  ponds.length,
  "rieky",
  rivers.length,
);

// ---------- cesty
const RT = [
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
const RW = {
  primary: 8,
  trunk: 9,
  secondary: 7.5,
  tertiary: 6.6,
  unclassified: 5,
  residential: 5.6,
  living_street: 5,
  service: 3.8,
  track: 2.8,
  pedestrian: 4.5,
  cycleway: 2.6,
  footway: 1.9,
  path: 1.1,
  steps: 2,
};
const rawRoads = load("roads"),
  useCount = new Map(),
  ways = [],
  strs = [""],
  sidx = new Map([["", 0]]);
const str = (s) => {
  s = s || "";
  if (!sidx.has(s)) {
    sidx.set(s, strs.length);
    strs.push(s);
  }
  return sidx.get(s);
};
for (const e of rawRoads) {
  if (e.type !== "way" || !e.geometry) continue;
  const t = e.tags,
    cls = t.highway.replace("_link", ""),
    c = RT.indexOf(cls);
  if (c < 0 || t.area === "yes") continue;
  let w = parseFloat(t.width) || RW[cls];
  const ln = parseInt(t.lanes) || 0;
  if (ln && c <= 6) w = Math.max(ln * 3.3 + 0.6, 3.6);
  else if (t.highway.endsWith("_link")) w = 5;
  if (t.service === "driveway") w = 3;
  if (t.service === "parking_aisle") w = 5.2;
  const un =
      /unpaved|ground|dirt|grass|earth|gravel|compacted|sand/.test(
        t.surface || "",
      ) ||
      (c === 9 && !t.surface),
    pav = /paving|sett|cobble/.test(t.surface || "");
  const way = {
    c,
    w: Math.min(16, w),
    p: e.geometry.map(pt),
    nd: e.nodes,
    n: str(t.name),
    r: str(t.ref),
    ow: t.oneway === "yes" || t.junction === "roundabout" ? 1 : 0,
    br: t.bridge && t.bridge !== "no" ? 1 : 0,
    id: e.id,
    tu:
      t.tunnel && t.tunnel !== "no" && t.tunnel !== "building_passage" ? 1 : 0,
    bp: t.tunnel === "building_passage" ? 1 : 0,
    tn: t.tunnel === "yes" && c <= 7 ? 1 : 0,
    sf: un ? 2 : pav || c === 12 || c === 10 || c === 14 ? 1 : 0,
    ln,
    ms: parseInt(t.maxspeed) || 0,
  };
  ways.push(way);
  if (c <= 9)
    way.nd.forEach((n, i) =>
      useCount.set(
        n,
        (useCount.get(n) || 0) + (i === 0 || i === way.nd.length - 1 ? 1 : 2),
      ),
    );
}
const sumW = new Float32Array(W * H),
  sumH = new Float32Array(W * H),
  maxW = new Float32Array(W * H);
const misc = load("misc"),
  D1 = (v) => +v.toFixed(1),
  rails = misc
    .filter((e) => e.type === "way" && e.tags?.railway === "rail" && e.geometry)
    .map((e) => ({
      rail: 1,
      br: e.tags.bridge && e.tags.bridge !== "no" ? 1 : 0,
      tu: e.tags.tunnel && e.tags.tunnel !== "no" ? 1 : 0,
      c: 3,
      w: 3.4,
      pp: e.geometry.map(pt),
      nd: e.nodes || [],
      p: e.geometry.flatMap((g) => [D1(X(g.lon)), D1(Z(g.lat))]),
    }));
const cumul = (p) => {
  const L = [0];
  for (let i = 1; i < p.length; i++)
    L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return L;
};
const atS = (p, L, s) => {
  if (s <= 0) return p[0];
  let i = 1;
  while (i < L.length - 1 && L[i] < s) i++;
  const t = Math.min(1, (s - L[i - 1]) / (L[i] - L[i - 1] || 1));
  return [
    p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t,
    p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t,
  ];
};
// ---- mosty: vyska mostovky ide od opory k opore, nie po terene pod mostom
let syn = -1;
for (const w of ways) {
  if (!w.br || w.tu) continue;
  const p = [w.p[0]],
    nd = [w.nd[0]];
  for (let i = 1; i < w.p.length; i++) {
    const [a, b] = [w.p[i - 1], w.p[i]],
      n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10));
    for (let k = 1; k < n; k++) {
      p.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
      nd.push(syn--);
    }
    p.push(b);
    nd.push(w.nd[i]);
  }
  w.p = p;
  w.nd = nd;
}
const net = ways.filter((w) => !w.tu),
  byNode = new Map();
for (const w of net) {
  w.L = cumul(w.p);
  w.nd.forEach((n, i) => {
    const l = byNode.get(n);
    l ? l.push([w, i]) : byNode.set(n, [[w, i]]);
  });
}
const br = ways.filter((w) => w.br && !w.tu),
  fix = new Map(),
  brN = new Map();
for (const w of br)
  w.nd.forEach((n, i) => {
    if (fix.has(n)) return;
    const near = byNode
        .get(n)
        .filter(([q]) => !q.br)
        .sort((a, b) => a[0].c - b[0].c),
      h0 = hAt(...w.p[i]),
      sole =
        byNode.get(n).filter(([q]) => q.br).length === 1 &&
        (i === 0 || i === w.nd.length - 1);
    if (near.length) {
      let e = h0;
      const [q, k] = near[0],
        s = q.L[k],
        dir = k === 0 ? 1 : k === q.nd.length - 1 ? -1 : 0;
      if (dir && q.L.at(-1) > 14) {
        const a = hAt(...atS(q.p, q.L, s + dir * 5)),
          b = hAt(...atS(q.p, q.L, s + dir * Math.min(20, q.L.at(-1))));
        e = a + Math.max(-0.6, Math.min(0.6, (a - b) * 0.33));
      }
      fix.set(n, Math.max(h0, Math.min(h0 + 9, e)));
    } else if (sole) fix.set(n, h0);
  });
for (const w of br)
  w.nd.forEach((n, i) => {
    const g = hAt(...w.p[i]);
    if (!brN.has(n))
      brN.set(n, {
        h: fix.get(n) ?? g,
        lb: fix.get(n) ?? g,
        e: [],
        f: fix.has(n),
        id: n,
        foot: w.c >= 10,
      });
  });
for (const w of br)
  for (let i = 1; i < w.nd.length; i++) {
    const a = brN.get(w.nd[i - 1]),
      b = brN.get(w.nd[i]),
      l = Math.max(0.5, w.L[i] - w.L[i - 1]),
      m = w.c >= 10 ? 0.3 : 0.065;
    a.e.push([b, 1 / l, l, m]);
    b.e.push([a, 1 / l, l, m]);
  }
// mostovka = napnuta struna medzi oporami, nikdy pod terenom
const relax = () => {
  for (let k = 0; k < 5000; k++) {
    let mx = 0;
    for (const n of brN.values())
      if (!n.f) {
        let s = 0,
          g = 0;
        for (const [q, v] of n.e) {
          s += q.h * v;
          g += v;
        }
        s = Math.max(n.lb, s / g);
        mx = Math.max(mx, Math.abs(s - n.h));
        n.h = s;
      }
    if (mx < 1e-4) break;
  }
};
relax();
// ---- co vedie popod most
const under = [
  ...ways
    .filter((w) => !w.br && !w.tu)
    .map((w) => ({
      w,
      p: w.p,
      L: w.L,
      hw: w.w / 2,
      need: w.c <= 8 ? 4.7 : w.c === 9 ? 4 : 2.7,
      k: "cesta",
    })),
  ...rails
    .filter((r) => !r.br && !r.tu)
    .map((w) => ({
      w,
      p: w.pp,
      L: (w.L = cumul(w.pp)),
      hw: 2.2,
      need: 5.8,
      k: "kolaj",
    })),
  ...rivers.map((r) => ({
    w: r,
    p: r.p,
    L: cumul(r.p),
    hw: r.w / 2,
    need: 2.6,
    k: "rieka",
  })),
  ...streams.map((r) => ({
    w: r,
    p: r.p,
    L: cumul(r.p),
    hw: r.w / 2,
    need: 1.6,
    k: "potok",
  })),
];
for (const u of under) {
  u.x0 = Math.min(...u.p.map((q) => q[0]));
  u.x1 = Math.max(...u.p.map((q) => q[0]));
  u.z0 = Math.min(...u.p.map((q) => q[1]));
  u.z1 = Math.max(...u.p.map((q) => q[1]));
}
const crossSeg = (a, b, c, d) => {
  const rx = b[0] - a[0],
    rz = b[1] - a[1],
    sx = d[0] - c[0],
    sz = d[1] - c[1],
    D = rx * sz - rz * sx;
  if (Math.abs(D) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / D,
    u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / D;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1
    ? [t, u, Math.abs(D) / Math.hypot(rx, rz) / Math.hypot(sx, sz)]
    : null;
};
const stat = { spolu: br.length, prazdne: 0, zdvihnute: 0, zarezy: 0 },
  brLog = [];
for (const w of br) {
  w.cr = [];
  const X0 = Math.min(...w.p.map((q) => q[0])),
    X1 = Math.max(...w.p.map((q) => q[0])),
    Z0 = Math.min(...w.p.map((q) => q[1])),
    Z1 = Math.max(...w.p.map((q) => q[1]));
  for (const u of under) {
    if (u.x0 > X1 || u.x1 < X0 || u.z0 > Z1 || u.z1 < Z0) continue;
    if (u.w.nd && u.w.nd.some((n) => w.nd.includes(n))) continue;
    for (let i = 1; i < w.p.length; i++)
      for (let j = 1; j < u.p.length; j++) {
        const c = crossSeg(w.p[i - 1], w.p[i], u.p[j - 1], u.p[j]);
        if (!c) continue;
        const s = w.L[i - 1] + c[0] * (w.L[i] - w.L[i - 1]),
          us = u.L[j - 1] + c[1] * (u.L[j] - u.L[j - 1]),
          end = u.L.at(-1),
          h = hAt(...atS(u.p, u.L, us)),
          D0 = w.w / 2 / Math.max(0.35, c[2]) + 7;
        let best = null;
        for (let D = D0; D < D0 + 50; D += 5) {
          const a = hAt(...atS(u.p, u.L, us - D)),
            b = hAt(...atS(u.p, u.L, us + D)),
            lin = us - D < 0 ? b : us + D > end ? a : (a + b) / 2;
          if (!best || lin < best.lin - 0.45)
            best = { D, a: us - D < 0 ? b : a, b: us + D > end ? a : b, lin };
        }
        w.cr.push({
          u,
          s,
          i,
          t: c[0],
          us,
          ...best,
          low: Math.min(h, best.lin),
          h,
        });
      }
  }
}
// najprv sa zahlbi to, co vedie popod; co chyba, dorovna zdvihnuta mostovka s najazdmi
const lb0 = new Map(),
  deckAt = (w, c) => {
    const A = brN.get(w.nd[c.i - 1]),
      B = brN.get(w.nd[c.i]);
    return A.h + (B.h - A.h) * c.t;
  };
for (const w of br)
  for (const c of w.cr) {
    if (
      c.u.k === "potok" ||
      (w.c >= 10 && w.L.at(-1) < 10 && c.u.k === "cesta")
    )
      continue;
    let miss = c.low + c.u.need + 0.75 - deckAt(w, c);
    if (miss < 0.1) continue;
    c.dig = Math.min(
      miss,
      c.u.k === "kolaj" ? 0 : c.u.k === "rieka" ? 1 : c.u.w.c >= 9 ? 1.6 : 1,
    );
    miss -= c.dig;
    if (miss < 0.1) continue;
    for (const n of [w.nd[c.i - 1], w.nd[c.i]]) {
      const q = brN.get(n),
        v = c.low - c.dig + c.u.need + 0.75;
      if (v > q.lb) {
        q.lb = v;
        lb0.set(n, v);
      }
    }
    stat.zdvihnute++;
    brLog.push(
      `${strs[w.n] || strs[w.r] || RT[w.c]} ${w.L.at(-1).toFixed(0)}m chyba ${miss.toFixed(1)} (${c.u.k})`,
    );
  }
{
  const q = [...lb0].map(([n, h]) => [h, brN.get(n)]),
    best = new Map();
  while (q.length) {
    const [h, n] = q.pop();
    if ((best.get(n) ?? -1e9) >= h) continue;
    best.set(n, h);
    if (n.f && h > n.h) {
      n.h = n.lb = h;
      fix.set(n.id, h);
    }
    for (const [o, , l, m] of n.e)
      if ((best.get(o) ?? -1e9) < h - l * m) q.push([h - l * m, o]);
  }
}
relax();
for (const w of br) w.dy = w.nd.map((n) => brN.get(n).h + 0.06);
for (const w of br)
  for (const c of w.cr) {
    const y = deckAt(w, c);
    if (c.u.k === "potok" || c.u.k === "rieka")
      (c.u.w.lim ||= []).push([c.us, y - (c.u.k === "potok" ? 1.45 : 1.9)]);
  }
// ---- najazdy: od opory klesaju najviac 7 % az na teren
const lift = new Map(),
  heap = [...fix].map(([n, h]) => [h, n]);
heap.sort((a, b) => b[0] - a[0]);
while (heap.length) {
  let m = 0;
  for (let i = 1; i < heap.length; i++) if (heap[i][0] > heap[m][0]) m = i;
  const [h, n] = heap.splice(m, 1)[0];
  if ((lift.get(n) ?? -1e9) >= h) continue;
  lift.set(n, h);
  for (const [w, i] of byNode.get(n) || []) {
    if (w.br) continue;
    for (const j of [i - 1, i + 1]) {
      if (j < 0 || j >= w.nd.length) continue;
      const v = h - Math.abs(w.L[j] - w.L[i]) * (w.c >= 10 ? 0.3 : 0.065),
        g = hAt(...w.p[j]);
      if (v > g + 0.05) heap.push([v, w.nd[j]]);
    }
  }
}
// ---- kolajove mosty
const rbN = new Set();
for (const r of rails)
  if (r.br && !r.tu) {
    r.nd.forEach((n, i) => {
      if (i === 0 || i === r.nd.length - 1) rbN.add(n);
    });
  }
for (const r of rails)
  if (r.br && !r.tu) {
    const p = r.pp,
      n = p.length,
      L = cumul(p),
      out = (a, b, d) => {
        const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
        return hAt(
          a[0] + ((a[0] - b[0]) / l) * d,
          a[1] + ((a[1] - b[1]) / l) * d,
        );
      },
      y0 = Math.max(hAt(...p[0]), out(p[0], p[1], 5)),
      y1 = Math.max(hAt(...p[n - 1]), out(p[n - 1], p[n - 2], 5));
    r.dy = L.map((v) => D1(y0 + ((y1 - y0) * v) / (L[n - 1] || 1) + 0.05));
  }
// ---- profily ciest a kolaji
for (const w of [...ways, ...rails]) {
  if (w.br || w.tu || w.c > 11) continue;
  const src = w.rail ? w.pp : w.p,
    p = resample(src, 3),
    L = cumul(p);
  let h = p.map((q) => hAt(q[0], q[1]));
  for (const b of br)
    for (const c of b.cr)
      if (c.u.w === w) {
        if (c.h > c.lin + 0.35) {
          stat.zarezy++;
          const s0 = c.us - c.D,
            s1 = c.us + c.D;
          for (let i = 0; i < h.length; i++)
            if (L[i] > s0 && L[i] < s1)
              h[i] = Math.min(
                h[i],
                c.a + ((c.b - c.a) * (L[i] - s0)) / (s1 - s0),
              );
        }
        if (c.dig)
          for (let i = 0; i < h.length; i++)
            h[i] = Math.min(
              h[i],
              c.low -
                c.dig +
                Math.max(0, Math.abs(L[i] - c.us) - 6) *
                  (w.c >= 10 ? 0.16 : 0.08),
            );
      }
  h = smooth(h, w.rail ? 12 : w.c <= 6 ? 6 : 4);
  if (!w.rail)
    w.nd.forEach((n, i) => {
      const v = lift.get(n);
      if (v == null) return;
      for (let k = 0; k < h.length; k++) {
        const q = v - Math.abs(L[k] - w.L[i]) * (w.c >= 10 ? 0.3 : 0.065);
        if (q > h[k]) h[k] = q;
      }
    });
  const brAt = (n) =>
      w.rail
        ? rbN.has(n)
        : byNode
            .get(n)
            ?.filter(([q]) => q.br)
            .reduce((m, [q]) => Math.max(m, q.L.at(-1)), 0),
    ln0 = brAt(w.nd[0]),
    ln1 = brAt(w.nd.at(-1)),
    cut0 = (w.c0 = ln0 ? 1 : 0),
    cut1 = (w.c1 = ln1 ? 1 : 0),
    o0 = Math.min(2.2, (w.rail ? 20 : ln0) * 0.2),
    o1 = Math.min(2.2, (w.rail ? 20 : ln1) * 0.2),
    last = p.length - 2,
    half = w.w / 2,
    R = half + (w.c <= 4 ? 8 : w.c >= 10 ? 3.5 : 5),
    pr = 1 / (1 + w.c * 0.5);
  along(p, R, (k, d, s, t, ov) => {
    if ((cut0 && s === 0 && ov < -o0) || (cut1 && s === last && ov > o1))
      return;
    const f =
      d <= half + 1.6
        ? 1
        : (1 - (d - half - 1.6) / (R - half - 1.6)) ** 2 * 0.999;
    if (f <= 0) return;
    const g = f ** 3 * pr;
    sumW[k] += g;
    sumH[k] += (h[s] + (h[s + 1] - h[s]) * t) * g;
    if (f > maxW[k]) maxW[k] = f;
  });
  w.prof = { L, h, p };
}
for (let k = 0; k < G.length; k++)
  if (maxW[k] > 0 && sumW[k] > 0) G[k] += (sumH[k] / sumW[k] - G[k]) * maxW[k];
{
  const src = G.slice(),
    nb = new Uint8Array(W * H);
  for (const w of br)
    along(w.p, w.w / 2 + 3.5, (k) => {
      nb[k] = 1;
    });
  for (let j = 1; j < H - 1; j++)
    for (let i = 1; i < W - 1; i++) {
      const k = j * W + i;
      if (maxW[k] > 0.15 && !nb[k])
        G[k] =
          (src[k] * 4 +
            (src[k - 1] + src[k + 1] + src[k - W] + src[k + W]) * 2 +
            src[k - W - 1] +
            src[k - W + 1] +
            src[k + W - 1] +
            src[k + W + 1]) /
          16;
    }
}
for (const w of ways)
  if (!w.br && !w.tu && w.c <= 11)
    along(w.p, w.w / 2 + 0.8, (k) => {
      M[k] = 7;
    });
log("cesty", ways.length);

// ---------- voda: laserove meranie ma hladinu ako dno, preto sa koryto prehlbi pod nu
const Gw = G.slice(); // teren pred hlbenim: voda ho smie prehlbit len o par decimetrov
const flow = (r, small) => {
  const p = resample(r.p, small ? 5 : 6),
    n = p.length,
    nr = p.map((q, i) => {
      const a = p[Math.max(0, i - 1)],
        b = p[Math.min(n - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    });
  // ciara potoka v mape byva o par metrov vedla: posunie sa do skutocneho dna udolia
  if (small) {
    const of = smooth(
      p.map((q, i) => {
        let b = 0,
          bh = hAt(...q) - 0.1;
        for (let s = -7.5; s <= 7.5; s += 1.5) {
          const h = hAt(q[0] + nr[i][0] * s, q[1] + nr[i][1] * s);
          if (h < bh) {
            bh = h;
            b = s;
          }
        }
        return Math.abs(b) > 7 ? 0 : b;
      }),
      3,
    );
    p.forEach((q, i) => {
      q = p[i] = [q[0] + nr[i][0] * of[i], q[1] + nr[i][1] * of[i]];
    });
  }
  const h0 = p.map((q, i) => {
    let m = 1e9;
    for (const s of small ? [-1.6, 0, 1.6] : [-5, -2.5, 0, 2.5, 5])
      m = Math.min(m, hAt(q[0] + nr[i][0] * s, q[1] + nr[i][1] * s));
    return m;
  });
  const m5 = (a, b) => {
      let s = 0;
      for (let i = a; i < b; i++) s += h0[i];
      return s / Math.max(1, b - a);
    },
    rev = m5(0, Math.min(5, n)) < m5(Math.max(0, n - 5), n),
    L = cumul(p);
  let h = smooth(h0, small ? 2 : 4);
  for (let q = 1; q < n; q++) {
    const i = rev ? n - 1 - q : q,
      a = rev ? i + 1 : i - 1;
    h[i] = Math.min(h[i], Math.max(h[a], h[i] - 0.3));
  }
  const hs = h.slice();
  for (const [us, y] of r.lim || [])
    for (let i = 0; i < n; i++)
      h[i] = Math.min(
        h[i],
        Math.max(hs[i] - 0.8, y + Math.max(0, Math.abs(us - L[i]) - 6) * 0.1),
      );
  const half = small ? 1.7 : r.w / 2,
    dp = small ? 0.4 : 1.1,
    sh = small ? 2.8 : 6,
    lv = h.map((v) => v + (small ? -0.12 : 0.05)),
    cap = h.map((v, i) => (small ? 0.65 : 1.5) + hs[i] - v);
  along(p, half + sh, (k, d, s, t) => {
    if (maxW[k] > (small ? 0.5 : 0.75)) return;
    const l = lv[s] + (lv[s + 1] - lv[s]) * t,
      bed = l - dp,
      f = d < half ? 0 : (d - half) / sh,
      top = Math.max(
        Gw[k] - (cap[s] + (cap[s + 1] - cap[s]) * t) * (1 - f),
        bed + (G[k] - bed) * Math.min(1, f + (d < half ? 0 : 0.12)),
      );
    if (top < G[k]) G[k] = top;
    if (d < half * (small ? 0.8 : 1) + (small ? 0 : 2) && M[k] !== 7) M[k] = 4;
  });
  return p.flatMap((q, i) => [
    +q[0].toFixed(1),
    +lv[i].toFixed(2),
    +q[1].toFixed(1),
  ]);
};
const outStreams = streams.map((r) => ({
    w: Math.max(1.6, r.w + 0.5),
    p: flow(r, true),
  })),
  outRivers = rivers.map((r) => ({ w: r.w + 1.5, p: flow(r, false) }));
// pod kazdym mostom musi byt naozaj priestor
for (const w of br) {
  const p = resample(w.p, 2),
    L = cumul(p),
    len = L.at(-1);
  if (len < 3) continue;
  const dk = (s) => {
    let i = 1;
    while (i < w.L.length - 1 && w.L[i] < s) i++;
    const t = Math.min(1, (s - w.L[i - 1]) / (w.L[i] - w.L[i - 1] || 1));
    return w.dy[i - 1] + (w.dy[i] - w.dy[i - 1]) * t;
  };
  let deep = 0;
  p.forEach((q, i) => {
    deep = Math.max(deep, dk(L[i]) - hAt(...q));
  });
  w.dp0 = deep;
  const want = Math.min(len < 8 ? 1.5 : 2.3, 0.5 + len * 0.22);
  if (deep < want) {
    stat.prazdne++;
    const edge = Math.min(2.4, len * 0.2);
    along(p, w.w / 2 + 7, (k, d, s, t, ov) => {
      if (Math.abs(ov) > 0.01 || maxW[k] > 0.75) return;
      const S_ = L[s] + (L[s + 1] - L[s]) * t,
        e = Math.min(1, Math.max(0, (Math.min(S_, len - S_) - edge) / 2.5)),
        side = d < w.w / 2 + 2 ? 1 : 1 - (d - w.w / 2 - 2) / 5,
        tgt = dk(S_) - want * e;
      if (tgt < G[k]) G[k] += (tgt - G[k]) * side * e;
    });
  }
}
for (const w of br) {
  const len = w.L.at(-1),
    ext = (i) => {
      const n = w.nd[i],
        o = byNode.get(n),
        q = o
          .filter(([v]) => !v.br && v.prof)
          .sort((a, b) => a[0].c - b[0].c)[0];
      if (q) {
        const [v, k] = q,
          S_ = v.L.at(-1),
          d = Math.min(7, S_ * 0.8),
          back =
            k === v.nd.length - 1 ||
            (v.L[k] > d &&
              (() => {
                const a = atS(v.p, v.L, v.L[k] - d),
                  b = atS(v.p, v.L, v.L[k] + d),
                  m = w.p[i ? w.p.length - 2 : 1];
                return (
                  Math.hypot(a[0] - m[0], a[1] - m[1]) >
                  Math.hypot(b[0] - m[0], b[1] - m[1])
                );
              })()),
          e = atS(v.p, v.L, v.L[k] + (back ? -d : d));
        let y = 0,
          bd = 1e9;
        v.prof.p.forEach((u, j) => {
          const dd = Math.hypot(u[0] - e[0], u[1] - e[1]);
          if (dd < bd) {
            bd = dd;
            y = v.prof.h[j];
          }
        });
        y = w.dy[i] - 0.06 + Math.max(-0.1, Math.min(0.1, y - w.dy[i] + 0.06));
        return [D1(e[0]), D1(e[1]), +(y + 0.03).toFixed(2)];
      }
      if (o.some(([v]) => v !== w && v.br)) return 0;
      const a = w.p[i],
        b = w.p[i ? i - 1 : 1],
        l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      return [
        D1(a[0] + ((a[0] - b[0]) / l) * 1.5),
        D1(a[1] + ((a[1] - b[1]) / l) * 1.5),
        +w.dy[i].toFixed(2),
      ];
    };
  w.ext = [ext(0), ext(w.nd.length - 1)];
  w.pi = [];
  if (len < 24) continue;
  const n = Math.round(len / 21),
    sp = [];
  for (let k = w.ext[0] ? 1 : 0; k < n + (w.ext[1] ? 0 : 0); k++)
    sp.push((len * k) / n);
  const clash = (v) =>
    w.cr.find(
      (c) =>
        c.u.k !== "potok" &&
        Math.abs(v - c.s) <
          Math.max(c.u.hw, c.u.k === "rieka" ? c.u.hw : 0) * 1.25 + 1.5,
    );
  for (const v0 of sp) {
    let v = v0;
    for (let d = 0; d < 9; d += 0.75) {
      if (!clash(v0 + d) && v0 + d < len - 3) {
        v = v0 + d;
        break;
      }
      if (!clash(v0 - d) && v0 - d > 3) {
        v = v0 - d;
        break;
      }
      v = -1;
    }
    if (v < 0) continue;
    const a = atS(w.p, w.L, v),
      b = atS(w.p, w.L, Math.min(len, v + 1)),
      c = atS(w.p, w.L, Math.max(0, v - 1));
    w.pi.push(
      D1(a[0]),
      D1(a[1]),
      +Math.atan2(b[0] - c[0], b[1] - c[1]).toFixed(3),
      D1(v),
    );
  }
}
log(
  "mosty",
  JSON.stringify(stat),
  "piliere",
  br.reduce((s, w) => s + w.pi.length / 4, 0),
  "kolajove mosty",
  rails.filter((r) => r.dy).length,
);
if (process.argv.includes("-v")) {
  for (const l of brLog) console.log("  zdvih", l);
  for (const w of br.filter((w) => w.L.at(-1) > 14 && w.c < 9)) {
    const p = resample(w.p, 2),
      L = cumul(p);
    let deep = 0;
    p.forEach((q, i) => {
      let k = 1;
      while (k < w.L.length - 1 && w.L[k] < L[i]) k++;
      const t = (L[i] - w.L[k - 1]) / (w.L[k] - w.L[k - 1] || 1);
      deep = Math.max(
        deep,
        w.dy[k - 1] + (w.dy[k] - w.dy[k - 1]) * t - hAt(...q),
      );
    });
    console.log(
      `  ${(strs[w.n] || strs[w.r] || RT[w.c]).padEnd(26)} ${w.L.at(-1).toFixed(0).padStart(4)} m  pod mostom ${w.dp0.toFixed(1)} -> ${deep.toFixed(1)} m  ${w.cr.map((c) => c.u.k).join(", ")}`,
    );
  }
}
const outPonds = [];
for (const p of ponds)
  for (const o of p.r.outer) {
    const hs = o.map((q) => hAt(q[0], q[1])).sort((a, b) => a - b),
      lv = hs[Math.floor(hs.length * 0.15)] - 0.15,
      inn = p.r.inner.filter((i) => inside(o, i[0][0], i[0][1]));
    fill([o, ...inn], (k) => {
      if (maxW[k] > 0.8) return;
      G[k] = Math.min(G[k], Math.max(Gw[k] - 1.7, lv - 1.4));
      M[k] = 4;
    });
    outPonds.push({
      y: +lv.toFixed(2),
      n: p.n || "",
      r: [o, ...inn].map((q) =>
        q.flatMap((v) => [+v[0].toFixed(1), +v[1].toFixed(1)]),
      ),
    });
  }

// ---------- volne cesty: na vozovke nesmie stat plot, mur, dom, lampa ani strom (v OSM idu ploty cez branu bez prerusenia)
const RG = new Map(),
  RC = 32,
  rk = (a, b) => (a + 4096) * 8192 + b + 4096;
for (const w of ways)
  if (!w.tu && !w.br)
    for (let s = 0; s + 1 < w.p.length; s++) {
      const [ax, az] = w.p[s],
        [bx, bz] = w.p[s + 1],
        e = w.w / 2 + 2,
        q = { w, ax, az, bx, bz },
        l = Math.hypot(bx - ax, bz - az);
      if (l < 0.01) continue;
      q.l = l;
      q.ux = (bx - ax) / l;
      q.uz = (bz - az) / l;
      for (
        let a = Math.floor((Math.min(ax, bx) - e) / RC);
        a <= Math.floor((Math.max(ax, bx) + e) / RC);
        a++
      )
        for (
          let b = Math.floor((Math.min(az, bz) - e) / RC);
          b <= Math.floor((Math.max(az, bz) + e) / RC);
          b++
        ) {
          const k = rk(a, b);
          RG.has(k) ? RG.get(k).push(q) : RG.set(k, [q]);
        }
    }
const roadsAt = (x, z) =>
    RG.get(rk(Math.floor(x / RC), Math.floor(z / RC))) || [],
  onSeg = (q, x, z) => {
    const t = Math.min(q.l, Math.max(0, (x - q.ax) * q.ux + (z - q.az) * q.uz)),
      px = q.ax + q.ux * t,
      pz = q.az + q.uz * t;
    return { d: Math.hypot(x - px, z - pz), px, pz };
  };
const thin = (p, eps) => {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p.at(-1)],
    dx = b[0] - a[0],
    dz = b[1] - a[1],
    L2 = dx * dx + dz * dz || 1e-9;
  let m = 0,
    mi = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const t = Math.min(
        1,
        Math.max(0, ((p[i][0] - a[0]) * dx + (p[i][1] - a[1]) * dz) / L2),
      ),
      d = Math.hypot(p[i][0] - a[0] - dx * t, p[i][1] - a[1] - dz * t);
    if (d > m) {
      m = d;
      mi = i;
    }
  }
  return m <= eps
    ? [a, b]
    : [
        ...thin(p.slice(0, mi + 1), eps).slice(0, -1),
        ...thin(p.slice(mi), eps),
      ];
};
const fst = { brany: 0, odsunute: 0, m: 0 };
// posledna kontrola: po odsunuti od jedneho pruhu nesmie plot skoncit v susednom; co je na vozovke, sa vyreze
function lastCut(f) {
  const out = [];
  let cur = null;
  const bad = (x, z) => {
    for (const q of roadsAt(x, z))
      if (
        q.w.c <= 8 &&
        !q.w.br &&
        !q.w.tu &&
        onSeg(q, x, z).d < q.w.w / 2 + 0.3
      )
        return 1;
    const nr = [];
    for (const q of roadsAt(x, z))
      if (q.w.c <= 7 && q.w.w < 8 && !q.w.br && !q.w.tu) {
        const o = onSeg(q, x, z);
        if (o.d < q.w.w / 2 + 3.2)
          nr.push([(o.px - x) / o.d, (o.pz - z) / o.d]);
      }
    for (let a = 0; a < nr.length; a++)
      for (let b = 0; b < a; b++)
        if (nr[a][0] * nr[b][0] + nr[a][1] * nr[b][1] < -0.3) return 1;
    return 0;
  };
  /* ostrovcek medzi dvoma pruhmi */ for (let i = 1; i < f.p.length; i++) {
    const [ax, az] = f.p[i - 1],
      [bx, bz] = f.p[i],
      l = Math.hypot(bx - ax, bz - az),
      n = Math.max(1, Math.ceil(l / 0.4));
    for (let q = 0; q < n; q++) {
      const at = (t) => [ax + (bx - ax) * t, az + (bz - az) * t],
        m = at((q + 0.5) / n);
      if (bad(...m)) {
        fst.dorez = (fst.dorez || 0) + l / n;
        if (cur) {
          cur.push(at(q / n));
          out.push(cur);
          cur = null;
        }
      } else {
        if (!cur) cur = [at(q / n)];
      }
    }
    if (cur) cur.push(f.p[i]);
  }
  if (cur) out.push(cur);
  return out
    .map((p) =>
      p.filter(
        (q, i) =>
          !i || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > 0.01,
      ),
    )
    .filter(
      (p) =>
        p.length > 1 &&
        ((f.p.length < 3 &&
          Math.hypot(f.p[0][0] - f.p.at(-1)[0], f.p[0][1] - f.p.at(-1)[1]) <
            0.6) ||
          p.reduce(
            (s, q, i) =>
              i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0,
            0,
          ) > 0.6),
    )
    .map((p) => ({ ...f, p }));
}
function freeFence(f) {
  const P = resample(f.p, 0.5),
    runs = [[]],
    gate = [];
  const lim = (q) => q.w.w / 2 + (q.w.c <= 9 ? 0.45 : 0.2);
  for (let i = 0; i < P.length; i++) {
    const [x, z] = P[i],
      a = P[Math.max(0, i - 1)],
      b = P[Math.min(P.length - 1, i + 1)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      fx = (b[0] - a[0]) / l,
      fz = (b[1] - a[1]) / l;
    let cut = 0,
      mv = null;
    for (const q of roadsAt(x, z)) {
      const o = onSeg(q, x, z),
        m = lim(q);
      if (o.d >= m) continue;
      if (Math.abs(fx * q.ux + fz * q.uz) > 0.8 && o.d > 0.35) {
        if (!mv || m - o.d > mv.v)
          mv = {
            v: m - o.d,
            q,
            p: [
              o.px + ((x - o.px) / o.d) * (m + 0.05),
              o.pz + ((z - o.pz) / o.d) * (m + 0.05),
            ],
          };
      } else cut = Math.max(cut, q.w.c <= 9 ? 2 : 1);
    }
    if (mv && !cut)
      for (const q of roadsAt(...mv.p))
        if (q !== mv.q && onSeg(q, ...mv.p).d < lim(q) - 0.12) cut = 1;
    if (cut) {
      fst.m += 0.5;
      if (runs.at(-1).length) {
        gate.push(cut);
        runs.push([]);
      } else if (gate.length)
        gate[gate.length - 1] = Math.max(gate.at(-1), cut);
      else gate.pre = Math.max(gate.pre || 0, cut);
    } else {
      if (mv) fst.odsunute += 0.5;
      runs.at(-1).push(mv ? mv.p : P[i]);
    }
  }
  const out = [];
  let left = gate.pre || 0;
  runs.forEach((r, i) => {
    const right = gate[i] || 0;
    if (r.length > 2) {
      const p = thin(r, 0.06);
      out.push({ k: f.k, h: f.h, p });
      if (f.k < 2)
        for (const [on, e, n] of [
          [left, r[0], r[1]],
          [right, r.at(-1), r.at(-2)],
        ])
          if (on === 2) {
            const l = Math.hypot(n[0] - e[0], n[1] - e[1]) || 1;
            out.push({
              k: 1,
              h: Math.min(f.h, 3) + 0.25,
              p: [
                e,
                [
                  e[0] + ((n[0] - e[0]) / l) * 0.45,
                  e[1] + ((n[1] - e[1]) / l) * 0.45,
                ],
              ],
            });
            fst.brany += 0.5;
          }
    }
    left = right;
  });
  return out;
}
// posunie bod mimo vozovky; null = nie je kam
const offRoad = (x, z, m, mc = 9) => {
  for (let n = 0; n < 4; n++) {
    let h = null;
    for (const q of roadsAt(x, z)) {
      if (q.w.c > mc) continue;
      const o = onSeg(q, x, z),
        v = q.w.w / 2 + m - o.d;
      if (v > 0.02 && (!h || v > h.v)) h = { v, o, q };
    }
    if (!h) return [x, z];
    const { o, q } = h,
      k = q.w.w / 2 + m + 0.03;
    if (o.d < 0.05) {
      x = o.px - q.uz * k;
      z = o.pz + q.ux * k;
    } else {
      x = o.px + ((x - o.px) / o.d) * k;
      z = o.pz + ((z - o.pz) / o.d) * k;
    }
  }
  return null;
};
const half = (p, nx, nz, c) => {
    const o = [];
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const a = p[j],
        b = p[i],
        da = a[0] * nx + a[1] * nz - c,
        db = b[0] * nx + b[1] * nz - c;
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db);
        o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      if (db >= 0) o.push(b);
    }
    return o;
  },
  A_ = (p) => (p.length < 3 ? 0 : Math.abs(area(p)));
const bst = { domy: 0, podjazdy: 0, zrusene: 0 },
  bLog = [];
// z podorysu vyreze pruh cesty; vrati zvysne kusy a casti nad cestou
function freeHouse(ring, id, castle, tall, name) {
  let P = [ring.slice(0, -1)];
  const over = [],
    A0 = A_(P[0]),
    seen = new Set(),
    by = new Map();
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  for (const q of ring) {
    x0 = Math.min(x0, q[0]);
    x1 = Math.max(x1, q[0]);
    z0 = Math.min(z0, q[1]);
    z1 = Math.max(z1, q[1]);
  }
  for (let a = Math.floor((x0 - 1) / RC); a <= Math.floor((x1 + 1) / RC); a++)
    for (let b = Math.floor((z0 - 1) / RC); b <= Math.floor((z1 + 1) / RC); b++)
      for (const q of RG.get(rk(a, b)) || [])
        if (!seen.has(q)) {
          seen.add(q);
          by.has(q.w) ? by.get(q.w).push(q) : by.set(q.w, [q]);
        }
  let hit = 0;
  for (const [w, S_] of by) {
    if (w.c > 8 && !w.bp && !(castle && w.c >= 10 && w.c <= 13)) continue;
    if (
      w.c >= 8 &&
      !w.bp &&
      !castle &&
      (inside(ring, ...w.p[0]) || inside(ring, ...w.p.at(-1)))
    )
      continue;
    if (
      w.c === 8 &&
      !w.bp &&
      !S_.some((q) => {
        for (let s = 0; s <= q.l; s += 0.7)
          if (inside(ring, q.ax + q.ux * s, q.az + q.uz * s)) return 1;
      })
    )
      continue;
    const hw = w.w / 2 + (w.c <= 7 ? 0.9 : w.c >= 10 ? 0.5 : 0.35);
    for (const q of S_) {
      const nx = -q.uz,
        nz = q.ux,
        c = q.ax * nx + q.az * nz,
        u0 = q.ax * q.ux + q.az * q.uz,
        N = [];
      for (const p of P) {
        const rect = half(
            half(
              half(half(p, nx, nz, c - hw), -nx, -nz, -c - hw),
              q.ux,
              q.uz,
              u0,
            ),
            -q.ux,
            -q.uz,
            -u0 - q.l,
          ),
          ov = A_(rect);
        if (ov < 0.5) {
          N.push(p);
          continue;
        }
        hit += ov;
        const thru =
          tall &&
          Array.from({ length: Math.ceil(q.l / 0.7) + 1 }, (_, i) =>
            Math.min(q.l, i * 0.7),
          ).some((s) => inside(p, q.ax + q.ux * s, q.az + q.uz * s));
        const L = half(p, nx, nz, c + hw),
          R = half(p, -nx, -nz, -c + hw),
          band = A_(p) - A_(L) - A_(R);
        if (band > ov * 1.7 + 4) {
          const mid = half(half(p, nx, nz, c - hw), -nx, -nz, -c - hw);
          N.push(
            L,
            R,
            half(mid, -q.ux, -q.uz, -u0),
            half(mid, q.ux, q.uz, u0 + q.l),
          );
          if (thru) over.push({ p: rect, w });
        } else {
          N.push(L, R);
          if (thru)
            over.push({
              p: half(half(p, nx, nz, c - hw), -nx, -nz, -c - hw),
              w,
            });
        }
      }
      P = N.filter((p) => A_(p) > 5);
    }
  }
  if (!hit) return null;
  const left = P.reduce((s, p) => s + A_(p), 0);
  if (!tall) P = P.filter((p) => A_(p) > Math.max(7, A0 * 0.14));
  if (!tall && left < A0 * 0.5) P = [];
  bst.domy++;
  if (!P.length && !over.length) bst.zrusene++;
  if (over.length) bst.podjazdy++;
  if (process.argv.includes("-v"))
    bLog.push(
      [
        id,
        name,
        A0.toFixed(0) + " m2 -> " + P.map((p) => A_(p).toFixed(0)).join("+"),
        "nad cestou " + over.length,
        ring[0].map((v) => v | 0),
      ].join(" | "),
    );
  return { P, over };
}

// ---------- budovy
const RS = [
    "auto",
    "flat",
    "gabled",
    "hipped",
    "pyramidal",
    "skillion",
    "cone",
    "onion",
    "round",
  ],
  rsOf = (s) =>
    !s
      ? 0
      : /gabled|gambrel|saltbox|mansard/.test(s)
        ? 2
        : /half-hipped|hipped/.test(s)
          ? 3
          : Math.max(0, RS.indexOf(s));
const BT = {
  shed: 0,
  house: 1,
  block: 2,
  shop: 3,
  industry: 4,
  church: 5,
  castle: 6,
  public: 7,
  canopy: 8,
  old: 9,
};
const raw = [],
  parts = [];
for (const e of load("buildings")) {
  const r = rings(e);
  if (!r) continue;
  const t = e.tags || {};
  for (const o of r.outer) {
    const A = Math.abs(area(o));
    if (A < 4) continue;
    let cx = 0,
      cz = 0;
    for (const q of o) {
      cx += q[0];
      cz += q[1];
    }
    cx /= o.length;
    cz /= o.length;
    const b = {
      id: e.id,
      t,
      o,
      inn: r.inner.filter((i) => inside(o, i[0][0], i[0][1])),
      A,
      cx,
      cz,
    };
    (t["building:part"] && !t.building ? parts : raw).push(b);
  }
}
const bg = new Map(),
  gk = (x, z) => Math.floor(x / 100) + "," + Math.floor(z / 100);
for (const p of parts) {
  const k = gk(p.cx, p.cz);
  bg.has(k) ? bg.get(k).push(p) : bg.set(k, [p]);
}
const castleX = X(18.5779),
  castleZ = Z(48.7799),
  numv = (s) => {
    const v = parseFloat(String(s ?? "").replace(",", "."));
    return isFinite(v) ? v : 0;
  };
const outB = [];
let nParts = 0,
  skipped = 0;
function emit(b, parent) {
  const t = b.t,
    pt_ = parent?.t || {},
    kind =
      t.building && t.building !== "yes"
        ? t.building
        : pt_.building || t.building || "",
    rnd = hash(b.id | 0),
    A = parent ? parent.A : b.A;
  let lv = numv(t["building:levels"]),
    h = numv(t.height);
  const minh = numv(t.min_height) || numv(t["building:min_level"]) * 3,
    k = Math.round(gj(b.cz)) * W + Math.round(gi(b.cx)),
    m = M[k];
  const pub =
      /school|kindergarten|hospital|public|office|civic|hotel/.test(kind) ||
      /school|hospital|townhall|clinic|police|theatre/.test(
        (t.amenity || "") + (pt_.amenity || ""),
      ),
    nearCastle = Math.hypot(b.cx - castleX, b.cz - castleZ) < 75;
  let ty =
    nearCastle && (parent || t.historic === "castle")
      ? BT.castle
      : /church|chapel|cathedral/.test(kind) || t.amenity === "place_of_worship"
        ? BT.church
        : /roof|carport/.test(kind)
          ? BT.canopy
          : /garage|shed|hut|service|farm_aux/.test(kind)
            ? BT.shed
            : /apartments|dormitory/.test(kind) || (lv >= 4 && !pub)
              ? BT.block
              : /industrial|warehouse|greenhouse|hangar/.test(kind)
                ? BT.industry
                : /retail|commercial|supermarket/.test(kind) || t.shop
                  ? BT.shop
                  : pub
                    ? BT.public
                    : /house|detached|residential|terrace/.test(kind)
                      ? BT.house
                      : -1;
  if (ty < 0)
    ty =
      A < 42
        ? BT.shed
        : A < 330
          ? BT.house
          : m === 6
            ? BT.industry
            : A < 800
              ? BT.public
              : BT.shop;
  if (!lv && !h) lv = !parent ? 0 : numv(pt_["building:levels"]);
  if (!lv && !h && parent) h = numv(pt_.height);
  const flatType = [1, 0, 1, 1, 1, 0, 0, 0, 1, 0][ty];
  let rs = rsOf(t["roof:shape"]);
  if (!rs)
    rs = parent
      ? ty === 6
        ? 3
        : 1
      : flatType
        ? ty === 0 && A > 26 && rnd < 0.5
          ? 2
          : 1
        : ty === 1
          ? rnd < 0.8
            ? 2
            : 3
          : ty === 5
            ? 2
            : A > 700
              ? 1
              : 3;
  let wall;
  const rhTag = numv(t["roof:height"]) || numv(t["roof:levels"]) * 2.6;
  if (!lv && !h)
    wall = [2.5, rnd < 0.55 ? 3.4 : 5.9, 12, 4.6, 6.5, 8.5, 14, 7.2, 3, 6.4][
      ty
    ];
  else if (h)
    wall = Math.max(0.6, h - (rs > 1 ? rhTag || Math.min(h * 0.35, 4) : 0));
  else wall = lv * (ty === 2 ? 2.85 : 3.05) + (ty === 1 ? 0.5 : 0.6);
  const rh = rs > 1 ? rhTag || 0 : 0;
  const rec = (o, inn, mn, y, r) =>
    outB.push({
      t: ty,
      h: +wall.toFixed(1),
      m: +mn.toFixed(1),
      rs: r ?? rs,
      rh: +rh.toFixed(1),
      c: t["building:colour"] || pt_["building:colour"] || 0,
      rc: t["roof:colour"] || pt_["roof:colour"] || 0,
      n: str(t.name || ""),
      s: Math.floor(rnd * 65535),
      y,
      p: [o, ...inn].map((r) => {
        const q = r.slice(0, -1);
        if (area(r) < 0 !== (r !== o)) q.reverse();
        return q.flatMap((v) => [Math.round(v[0] * 20), Math.round(v[1] * 20)]);
      }),
    });
  const cut =
    ty === 8 || minh >= 3
      ? null
      : freeHouse(b.o, b.id, ty === 6, wall >= 6.2, t.name || "");
  if (!cut) {
    rec(b.o, b.inn, minh);
    if (minh < 2)
      fill([b.o], (kk) => {
        M[kk] = 8;
      });
    return;
  }
  const hs = b.o.map((q) => hAt(q[0], q[1])),
    base = +(Math.min(...hs) * 0.4 + Math.max(...hs) * 0.6).toFixed(2);
  for (const p of cut.P) {
    const o = [...p, p[0]];
    rec(o, [], 0, base);
    fill([o], (kk) => {
      M[kk] = 8;
    });
  }
  for (const { p, w } of cut.over) {
    if (A_(p) < 2) continue;
    const mn =
      Math.max(...p.map((q) => hAt(q[0], q[1]))) +
      (w.c <= 9 ? 4.4 : 3.1) -
      base;
    if (mn < wall - 0.9)
      rec([...p, p[0]], [], Math.max(0.5, mn), base, rs === 1 ? 1 : 1);
    fill([[...p, p[0]]], (kk) => {
      M[kk] = 7;
    });
  }
}
for (const b of raw) {
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  for (const q of b.o) {
    x0 = Math.min(x0, q[0]);
    x1 = Math.max(x1, q[0]);
    z0 = Math.min(z0, q[1]);
    z1 = Math.max(z1, q[1]);
  }
  const mine = [];
  for (let i = Math.floor(x0 / 100); i <= Math.floor(x1 / 100); i++)
    for (let j = Math.floor(z0 / 100); j <= Math.floor(z1 / 100); j++)
      for (const p of bg.get(i + "," + j) || [])
        if (!p.used && inside(b.o, p.cx, p.cz)) mine.push(p);
  if (mine.length && mine.reduce((s, p) => s + p.A, 0) > b.A * 0.4) {
    skipped++;
    for (const p of mine) {
      p.used = 1;
      emit(p, b);
      nParts++;
    }
  } else emit(b, null);
}
for (const p of parts)
  if (!p.used) {
    emit(p, null);
    nParts++;
  }
for (const l of bLog) console.log("  dom", l);
log("domy na ceste", JSON.stringify(bst));
log(
  "budovy",
  outB.length,
  "casti",
  nParts,
  "obrysy nahradene castami",
  skipped,
);

// ---------- body
const places = load("places")
  .filter(
    (e) =>
      e.tags.name &&
      (e.tags.natural === "peak" ||
        /town|village|suburb|hamlet/.test(e.tags.place)),
  )
  .map((e) => ({
    n: e.tags.name,
    k: e.tags.natural === "peak" ? "peak" : e.tags.place,
    x: D1(X(e.lon)),
    z: D1(Z(e.lat)),
  }));
const nodes = (k) =>
  rawRoads
    .filter((e) => e.type === "node" && e.tags.highway === k)
    .flatMap((e) => [D1(X(e.lon)), D1(Z(e.lat))]);
const trees = misc
  .filter((e) => e.type === "node" && e.tags.natural === "tree")
  .flatMap((e) => {
    const q = offRoad(X(e.lon), Z(e.lat), 0.9);
    return q ? q.map(D1) : [];
  });
for (const r of treeRows)
  for (const s of resample(r, 8)) {
    const q = offRoad(s[0], s[1], 0.9);
    if (q) trees.push(D1(q[0]), D1(q[1]));
  }
const pois = misc
  .filter(
    (e) =>
      e.tags?.name &&
      (e.tags.tourism || e.tags.historic || e.tags.amenity || e.tags.shop),
  )
  .map((e) => {
    const g =
      e.type === "node"
        ? e
        : e.geometry?.[0] || e.members?.find((m) => m.geometry)?.geometry?.[0];
    return (
      g && {
        n: e.tags.name,
        k: e.tags.tourism || e.tags.historic || e.tags.amenity || e.tags.shop,
        x: D1(X(g.lon)),
        z: D1(Z(g.lat)),
      }
    );
  })
  .filter(Boolean);
const fences = misc
  .filter(
    (e) =>
      e.type === "way" &&
      /fence|wall|hedge|guard_rail|city_wall/.test(e.tags?.barrier || "") &&
      e.geometry,
  )
  .map((e) => ({
    k:
      e.tags.barrier === "hedge"
        ? 2
        : e.tags.barrier === "retaining_wall"
          ? 4
          : /wall/.test(e.tags.barrier)
            ? 1
            : e.tags.barrier === "guard_rail"
              ? 3
              : 0,
    h: numv(e.tags.height) || (e.tags.barrier === "city_wall" ? 5 : 1.5),
    p: e.geometry.map(pt),
  }))
  .flatMap(freeFence)
  .flatMap(lastCut)
  .map((f) => ({
    ...f,
    p: f.p.flatMap((q) => [+q[0].toFixed(2), +q[1].toFixed(2)]),
  }));
log("ploty", fences.length, JSON.stringify(fst));
const lampP = nodes("street_lamp"),
  lampO = [];
for (let i = 0; i < lampP.length; i += 2) {
  const q = offRoad(lampP[i], lampP[i + 1], 0.5);
  if (q) lampO.push(D1(q[0]), D1(q[1]));
}
const res = polys.filter((p) => p.c === 5),
  isRes = (x, z) => res.some((p) => p.r.outer.some((o) => inside(o, x, z)));
const signs = [],
  towns = places.filter(
    (p) => /town|village/.test(p.k) || /Lehôtka|Hradec/.test(p.n),
  );
for (const w of ways) {
  if (w.c > 5) continue;
  const p = resample(w.p, 12),
    f = p.map((q) => isRes(q[0], q[1]));
  for (let i = 1; i < p.length; i++)
    if (f[i] !== f[i - 1]) {
      const [a, b] = f[i] ? [p[i - 1], p[i]] : [p[i], p[i - 1]],
        near = towns.reduce(
          (s, q) => {
            const d =
              Math.hypot(q.x - a[0], q.z - a[1]) *
              (q.n === "Prievidza" ? 0.6 : 1);
            return d < s.d ? { d, q } : s;
          },
          { d: 1e9 },
        ).q;
      if (
        signs.some(
          (s) => s.n === near.n && Math.hypot(s.x - a[0], s.z - a[1]) < 260,
        )
      )
        continue;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        ux = (b[0] - a[0]) / L,
        uz = (b[1] - a[1]) / L;
      signs.push({
        n: near.n,
        x: D1(a[0] - uz * (w.w / 2 + 1.4)),
        z: D1(a[1] + ux * (w.w / 2 + 1.4)),
        a: +Math.atan2(-ux, -uz).toFixed(3),
      });
    }
}
log(
  "miesta",
  places.length,
  "znacky",
  signs.length,
  "body",
  pois.length,
  "stromy",
  trees.length / 2,
);

// ---------- vleky
const liftNodes = (k) =>
    ski
      .filter((e) => e.type === "node" && e.tags?.aerialway === k)
      .map((e) => [X(e.lon), Z(e.lat)]),
  pyl = liftNodes("pylon");
const outLifts = lifts.map((l) => {
  if (hAt(...l.p[0]) > hAt(...l.p.at(-1))) l.p.reverse();
  const L = cumul(l.p),
    len = L.at(-1);
  let s = [];
  for (const q of pyl) {
    let b = 1e9,
      bs = 0;
    for (let i = 1; i < l.p.length; i++) {
      const [ax, az] = l.p[i - 1],
        dx = l.p[i][0] - ax,
        dz = l.p[i][1] - az,
        t = Math.min(
          1,
          Math.max(
            0,
            ((q[0] - ax) * dx + (q[1] - az) * dz) / (dx * dx + dz * dz || 1),
          ),
        ),
        d = Math.hypot(q[0] - ax - dx * t, q[1] - az - dz * t);
      if (d < b) {
        b = d;
        bs = L[i - 1] + t * (L[i] - L[i - 1]);
      }
    }
    if (b < 2 && bs > 8 && bs < len - 8) s.push(bs);
  }
  s.sort((a, b) => a - b);
  if (s.length < 3) {
    const n = Math.max(3, Math.round(len / 48));
    s = Array.from({ length: n - 1 }, (_, i) => ((i + 1) * len) / n);
  }
  return {
    n: l.t.name || "",
    off: l.t.disused === "yes" || l.t.abandoned === "yes" ? 1 : 0,
    len: D1(len),
    p: [0, ...s, len].flatMap((v) => atS(l.p, L, v).map(D1)),
  };
});
log(
  "vleky",
  JSON.stringify(
    outLifts.map((l) => [l.n, l.len, l.p.length / 2 - 2 + " stlpov", l.off]),
  ),
);

// ---------- skoky: hlinene a travnate hrby a par drevenych ramp tam, kde je volny rozbeh aj dopad
const ramps = [],
  FS_ = new Map();
for (const f of fences)
  for (let i = 0; i + 3 < f.p.length; i += 2) {
    const l = Math.hypot(f.p[i + 2] - f.p[i], f.p[i + 3] - f.p[i + 1]),
      n = Math.ceil(l / 2);
    for (let q = 0; q <= n; q++) {
      const x = f.p[i] + ((f.p[i + 2] - f.p[i]) * q) / n,
        z = f.p[i + 1] + ((f.p[i + 3] - f.p[i + 1]) * q) / n,
        k = rk(Math.floor(x / 4), Math.floor(z / 4));
      FS_.set(k, 1);
    }
  }
const fenced = (x, z) => {
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        if (FS_.has(rk(Math.floor(x / 4) + a, Math.floor(z / 4) + b))) return 1;
    return 0;
  },
  mAt = (x, z) => M[Math.round(gj(z)) * W + Math.round(gi(x))];
{
  const cand = [[], [], []],
    near = (x, z) => {
      let d = 1e9;
      for (const p of places)
        if (p.k !== "peak") d = Math.min(d, Math.hypot(p.x - x, p.z - z));
      return d;
    };
  const ok = (x, z, a, hw, from, to, own, wood) => {
    const s = Math.sin(a),
      c = Math.cos(a);
    if (
      Math.abs(x) > 7800 ||
      Math.abs(z) > 9500 ||
      gi(x) < 40 ||
      gj(z) < 40 ||
      gi(x) > W - 40 ||
      gj(z) > H - 40
    )
      return 0;
    for (let u = from; u <= to; u += 2.5)
      for (const v of [-hw, 0, hw]) {
        const X = x + s * u + c * v,
          Z = z + c * u - s * v,
          m = mAt(X, Z);
        if (
          own
            ? m === 8 || m === 4
            : !(
                m === 0 ||
                m === 1 ||
                m === 2 ||
                m === 12 ||
                m === 13 ||
                m === 7
              )
        )
          return 0;
        for (const q of roadsAt(X, Z))
          if (q.w !== own && onSeg(q, X, Z).d < q.w.w / 2 + 1) return 0;
        if (fenced(X, Z)) return 0;
      }
    const H_ = (u) => hAt(x + s * u, z + c * u),
      h0 = H_(0),
      dr = H_(36) - h0,
      up = (h0 - H_(-14)) / 14,
      lt = Math.abs(hAt(x + c * 3, z - s * 3) - hAt(x - c * 3, z + s * 3)) / 6;
    if (dr > 1.2 || dr < -8 || up > 0.12 || up < -0.16 || lt > 0.13) return 0;
    for (let u = 4; u < 40; u += 6)
      if (Math.abs(H_(u + 3) - H_(u - 3)) / 6 > 0.3) return 0;
    return 1;
  };
  for (const w of ways) {
    if (w.br || w.tu || w.c > 9 || w.c < 3 || w.c === 8 || w.p.length < 2)
      continue;
    const L = cumul(w.p),
      len = L.at(-1),
      r0 = hash(w.id | 0);
    if (len < 70) continue;
    for (let s = 24 + r0 * 20; s < len - 24; s += 34) {
      const r = hash((w.id | 0) * 31 + (s | 0)),
        A = atS(w.p, L, s),
        B = atS(w.p, L, s + 6),
        dir = r < 0.5 ? 0 : Math.PI,
        a = Math.atan2(B[0] - A[0], B[1] - A[1]) + dir;
      if (w.c === 9) {
        const C = atS(w.p, L, Math.max(0, s - 22)),
          D_ = atS(w.p, L, Math.min(len, s + 28)),
          a2 = Math.atan2(D_[0] - C[0], D_[1] - C[1]) + dir,
          e = Math.abs(Math.atan2(Math.sin(a - a2), Math.cos(a - a2)));
        if (e < 0.14 && ok(A[0], A[1], a, w.w / 2, -14, 32, w))
          cand[2].push({
            r,
            x: A[0],
            z: A[1],
            a,
            L: 11 + r * 2,
            W: w.w + 1.6,
            H: 0.85 + r * 0.35,
            t: 2,
          });
        continue;
      }
      const side = hash((s | 0) * 77 + (w.id | 0)) < 0.5 ? 1 : -1,
        of = w.w / 2 + 3.6,
        x = A[0] + Math.cos(a) * of * side,
        z = A[1] - Math.sin(a) * of * side;
      if (ok(x, z, a, 2.4, -16, 46))
        cand[0].push({
          r,
          x,
          z,
          a,
          L: r < 0.6 ? 7.4 + r * 2 : 12.5,
          W: 3.6 + r * 0.6,
          H: r < 0.6 ? 1.35 + r * 0.6 : 1.25,
          t: r < 0.6 ? 0 : 2,
        });
    }
  }
  for (let i = 0; i < 26000; i++) {
    const x = (hash(i * 3 + 1) - 0.5) * 15000,
      z = (hash(i * 3 + 2) - 0.5) * 18000,
      r = hash(i * 3 + 3);
    if (gi(x) < 40 || gj(z) < 40 || gi(x) > W - 40 || gj(z) > H - 40) continue;
    const m = mAt(x, z);
    if (m !== 1 && m !== 2 && m !== 0) continue;
    if (near(x, z) > 2600) continue;
    const a = r * 6.283;
    if (ok(x, z, a, 4, -26, 58))
      cand[1].push({
        r: hash(i),
        x,
        z,
        a,
        L: r < 0.35 ? 4.8 : 8.6,
        W: r < 0.35 ? 2.9 : 4.4,
        H: r < 0.35 ? 1.35 : 1.8,
        t: r < 0.35 ? 1 : 0,
      });
  }
  const cap = [26, 18, 24],
    got = [0, 0, 0];
  for (const c of cand) c.sort((p, q) => p.r - q.r);
  let more = 1;
  while (more) {
    more = 0;
    for (const k of [0, 2, 1]) {
      if (got[k] >= cap[k]) continue;
      const c = cand[k];
      while (c.length) {
        const q = c.pop();
        if (ramps.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 460)) continue;
        ramps.push(q);
        got[k]++;
        more = 1;
        break;
      }
    }
  }
  log(
    "skoky",
    ramps.length,
    "popri cestach",
    got[0],
    "na lukach",
    got[1],
    "na polnych cestach",
    got[2],
    "moznosti",
    cand.map((c) => c.length).join(),
  );
}
// ---------- cestny tunel: cesta ide pod zemou, povrch nad nou ostava v samostatnej vrstve
const outTun = [];
for (const w of ways) {
  if (!w.tn) continue;
  const p = resample(w.p, 3),
    L = cumul(p),
    len = L.at(-1),
    half = w.w / 2,
    n = p.length,
    out = (a, b) => {
      const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      return hAt(
        a[0] + ((a[0] - b[0]) / l) * 6,
        a[1] + ((a[1] - b[1]) / l) * 6,
      );
    },
    y0 = out(p[0], p[1]),
    y1 = out(p[n - 1], p[n - 2]),
    ea = (v) => {
      v = Math.max(0, Math.min(1, v));
      return v * v * (3 - 2 * v);
    },
    fl = (s) =>
      y0 + (y1 - y0) * ea(s / len) - 1.1 * ea(Math.min(s, len - s) / 16);
  const old = new Map(),
    S_ = new Map(),
    pre = new Set(),
    far = new Set(),
    core = new Set();
  along(p, half + 8.5, (k, d, s, t, ov) => {
    const o = (s === 0 && ov < -0.01) || (s === n - 2 && ov > 0.01),
      b = old.get(k);
    if ((o && Math.abs(ov) > 9) || (b && b[1] <= d)) return;
    if (o) pre.add(k);
    else pre.delete(k);
    if (o && Math.abs(ov) > 7) far.add(k);
    else far.delete(k);
    S_.set(k, L[s] + (L[s + 1] - L[s]) * t);
    old.set(k, [G[k], d]);
  });
  const force = new Map();
  for (const v of ways)
    if (
      v !== w &&
      v.c <= 8 &&
      !v.tu &&
      !v.br &&
      !v.nd.includes(w.nd[0]) &&
      !v.nd.includes(w.nd.at(-1))
    )
      along(v.p, v.w / 2 + (v.c <= 6 ? 9.5 : 5), (k, d, s, t) => {
        if (!old.has(k)) return;
        if (d < v.w / 2 + 1) core.add(k);
        const a = v.p[s],
          b = v.p[s + 1];
        force.set(
          k,
          Math.max(
            force.get(k) ?? -1e9,
            hAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) - 0.08,
          ),
        );
      });
  for (const v of ways)
    if (v.c >= 10 && !v.tu && !v.br)
      along(v.p, v.w / 2 + 1, (k) => {
        if (force.has(k)) core.add(k);
      });
  const ks = [...old.keys()],
    i0 = Math.min(...ks.map((k) => k % W)),
    i1 = Math.max(...ks.map((k) => k % W)),
    j0 = Math.min(...ks.map((k) => (k / W) | 0)),
    j1 = Math.max(...ks.map((k) => (k / W) | 0)),
    nx = i1 - i0 + 1,
    nz = j1 - j0 + 1,
    y = new Array(nx * nz).fill(0),
    dug = new Set();
  for (const [k, [g, d]] of old) {
    const f = fl(S_.get(k));
    if (!far.has(k)) {
      if (d <= half + (pre.has(k) ? 2.6 : 4) && g > f) {
        dug.add(k);
        G[k] = f;
      }
      if (!pre.has(k)) M[k] = 7;
    }
    y[(((k / W) | 0) - j0) * nx + (k % W) - i0] = +(
      force.has(k) && d <= half + 9
        ? Math.max(g, force.get(k), f + 4.4)
        : !pre.has(k) && d <= half + 4.5 && g > f + 2.6
          ? Math.max(g, f + 4.4)
          : g
    ).toFixed(2);
  }
  let q = "";
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const c = [0, 1, W, W + 1].map((o) => (j + j0) * W + i + i0 + o);
      q +=
        c.every((k) => old.has(k)) &&
        ((c.some((k) => dug.has(k)) &&
          c.every(
            (k) =>
              (force.has(k) && c.some((q) => core.has(q))) ||
              (!pre.has(k) && old.get(k)[0] > fl(S_.get(k)) + 2.6),
          )) ||
          (c.every((k) => force.has(k)) &&
            c.some((k) => core.has(k)) &&
            c.some((k) => force.get(k) > G[k] + 0.6)))
          ? 1
          : 0;
    }
  outTun.push({
    i: i0,
    j: j0,
    nx,
    nz,
    y,
    q,
    hw: half,
    p: p.flatMap((v, i) => [D1(v[0]), D1(v[1]), +fl(L[i]).toFixed(2)]),
  });
  log(
    "tunel",
    len.toFixed(0) + " m",
    "strop",
    [...q].filter((v) => v === "1").length,
    "buniek, hlbka",
    Math.max(...[...old].map(([k, [g]]) => g - G[k])).toFixed(1),
  );
}
// ---------- zapis
let lo = 1e9,
  hi = -1e9;
for (const v of G) {
  if (v < lo) lo = v;
  if (v > hi) hi = v;
}
const BASE = Math.floor(lo) - 1,
  STEP = (hi - BASE + 1) / 65535,
  U = new Uint16Array(W * H);
for (let k = 0; k < G.length; k++) U[k] = Math.round((G[k] - BASE) / STEP);
fs.writeFileSync("public/world/heights.bin", U);
const mW = (W - 1) / 2,
  mH = (H - 1) / 2,
  m2 = new Uint8Array(mW * mH);
for (let j = 0; j < mH; j++)
  for (let i = 0; i < mW; i++) {
    const k = 2 * j * W + 2 * i,
      a = [M[k], M[k + 1], M[k + W], M[k + W + 1]];
    m2[j * mW + i] = a.includes(8) ? 8 : a.includes(7) ? 7 : a[0];
  }
fs.writeFileSync("public/world/mask.bin", m2);
const rnd20 = (v) => Math.round(v * 20);
fs.writeFileSync(
  "public/world/world.json",
  JSON.stringify({
    lon0: LON0,
    lat0: LAT0,
    k: K,
    tz: T,
    tx0: TX0,
    ty0: TY0,
    nx: NX,
    ny: NY,
    s: S,
    n: N,
    cell: CELL,
    w: W,
    h: H,
    ox: OX,
    oz: OZ,
    base: BASE,
    step: STEP,
    strs,
    places,
    pois,
    signs,
    rivers: outRivers,
    streams: outStreams,
    lifts: outLifts,
    tunnels: outTun,
    ponds: outPonds,
    fences,
    ramps: ramps.map((q) => [
      +q.x.toFixed(2),
      +q.z.toFixed(2),
      +q.a.toFixed(3),
      +q.L.toFixed(1),
      +q.W.toFixed(1),
      +q.H.toFixed(2),
      q.t,
    ]),
    rails: rails.filter((r) => !r.tu).map((r) => r.p),
    railY: Object.fromEntries(
      rails.filter((r) => !r.tu).flatMap((r, i) => (r.dy ? [[i, r.dy]] : [])),
    ),
    pistes: ski
      .filter((e) => e.type === "way" && e.tags?.["piste:type"] && e.geometry)
      .map((e) => e.geometry.flatMap((g) => [D1(X(g.lon)), D1(Z(g.lat))])),
    trees,
    lamps: lampO,
    crossings: nodes("crossing"),
    stops: nodes("bus_stop"),
    roads: ways.map((w) => [
      w.c,
      +w.w.toFixed(1),
      w.n,
      w.r,
      w.ow |
        (w.br << 1) |
        (w.tu << 2) |
        (w.sf << 3) |
        ((w.c0 || 0) << 5) |
        ((w.c1 || 0) << 6) |
        (w.tn << 7),
      w.ln,
      w.ms,
      w.p.flatMap((q, i) => [rnd20(q[0]), rnd20(q[1])]),
      w.c <= 9
        ? w.nd
            .map((n, i) => ((useCount.get(n) || 0) > 2 ? i : -1))
            .filter((i) => i >= 0)
        : [],
      ...(w.dy ? [w.dy.map((v) => +v.toFixed(2)), w.ext, w.pi] : []),
    ]),
  }),
);
fs.writeFileSync(
  "public/world/buildings.json",
  JSON.stringify(
    outB.map((b) => [
      b.t,
      b.h,
      b.m,
      b.rs,
      b.rh,
      b.c,
      b.rc,
      b.n,
      b.s,
      b.p,
      ...(b.y == null ? [] : [b.y]),
    ]),
  ),
);
for (const f of fs.readdirSync("public/world"))
  console.log(
    f,
    (fs.statSync("public/world/" + f).size / 1e6).toFixed(1) + " MB",
  );
log(
  `vysky ${lo.toFixed(0)}-${hi.toFixed(0)} m n. m., Prievidza ${hAt(0, 0).toFixed(1)}, zamok ${hAt(castleX, castleZ).toFixed(1)}, znacky: ${signs.map((s) => s.n).join(", ")}`,
);
