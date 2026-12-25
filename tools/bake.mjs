// Zo surovych dat (OSM + vyskove dlazdice) vyrobi subory sveta v public/world.
import fs from "node:fs";
import { lidar, owner } from "./lidar.mjs";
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
// dlazdene plochy (autobusova stanica, namestie pred skolou): nerastie na nich trava ani stromy
const PLAZA = [
  [[-484, -324], [-384, -324], [-384, -277], [-484, -277]],
  [[-234, -114.5], [-178, -103.5], [-151.5, -98.5], [-151.5, -127], [-176, -131], [-181, -114.5], [-234, -120]],
  // namestie pred predajnou na Zapotockach
  [[-384.5, -1203.5], [-340, -1176.5], [-345.1, -1167.9], [-389.6, -1194.9]],
];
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
// koniec Cigla nad vlekom podla snimky a Street View: dlazdena ulica, od veznice domov strkova, polna cesta obchadza mur
const G_ = (x, z) => ({
  lon: (x / K + MX0) / RE / RAD,
  lat: (2 * Math.atan(Math.exp((-z / K + MY0) / RE)) - Math.PI / 2) / RAD,
});
{
  const G = G_,
    by = (id) => rawRoads.find((e) => e.id === id),
    a = by(174718895),
    t = by(1388008124);
  if (a && t && a.geometry.length === 13) {
    const E = G(2161.5, 7097);
    a.geometry.splice(11, 2, G(2152.5, 7082.7), E);
    rawRoads.push({
      ...a,
      id: 1174718895,
      nodes: a.nodes.slice(9),
      geometry: a.geometry.slice(9),
      tags: { ...a.tags, surface: "gravel", width: "3.8" },
    });
    a.nodes = a.nodes.slice(0, 10);
    a.geometry = a.geometry.slice(0, 10);
    a.tags = { ...a.tags, surface: "paving_stones" };
    const n = t.geometry.length;
    t.geometry.splice(n - 4, 4, G(2189, 7143), G(2164.5, 7122.5), G(2159, 7110), E);
    rawRoads.splice(rawRoads.indexOf(by(1489794116)), 1);
  } else log("POZOR: ulica v Cigli sa v mape zmenila");
}
{
  // asfaltove parkovisko pred obchodom v Cigli: v mape chyba, na snimke je hned pri hlavnej ceste
  const uz = (x, z) => {
    let B = null;
    for (const e of rawRoads)
      if (e.type === "way" && e.geometry && e.tags.highway !== "footway")
        e.geometry.forEach((g, i) => {
          const d = Math.hypot(X(g.lon) - x, Z(g.lat) - z);
          if (d < 1.5 && (!B || d < B.d)) B = { d, g, n: e.nodes[i] };
        });
    return B;
  },
    a = uz(1291.9, 6470.1),
    b = uz(1260.8, 6439.6);
  if (a && b)
    rawRoads.push({
      type: "way",
      id: -200,
      nodes: [a.n, -1001, -1002, b.n],
      geometry: [a.g, G_(1285.4, 6473.4), G_(1260.9, 6449.6), b.g],
      tags: { highway: "service", surface: "asphalt", width: "6.4" },
    });
  else log("POZOR: hlavna cesta pri obchode v Cigli sa v mape zmenila");
}
// cesta z Cigla k vleku: na zelanie dvojnasobne siroka (mapa sirku neuvadza, obycajna ucelova cesta ma 3,8 m)
for (const id of [1303124181, 219694822, 764186974]) {
  const e = rawRoads.find((r) => r.id === id);
  if (e) e.tags = { ...e.tags, width: String(RW.service * 2) };
  else log("POZOR: cesta k vleku sa v mape zmenila", id);
}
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
// kus cesty, ktorou sa z krizovatky najpriamejsie pokracuje: vyhladzuje sa cez napojenie, inak by na kazdom spoji ostal hrbol
const EXT = 9,
  tunN = new Set(ways.filter((w) => w.tn).flatMap((w) => [w.nd[0], w.nd.at(-1)])),
  follow = (w, end) => {
    const n = w.nd.length,
      i = end ? n - 1 : 0,
      a = w.p[i],
      b = w.p[end ? n - 2 : 1],
      l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    let B = null;
    for (const [q, k] of byNode.get(w.nd[i]) || []) {
      if (q.br || q.tu || q.c > 11 || q.L.at(-1) < 6) continue;
      for (const d of [1, -1]) {
        if ((d > 0 && k === q.nd.length - 1) || (d < 0 && k === 0) || (q === w && d === (end ? -1 : 1))) continue;
        const e = atS(q.p, q.L, q.L[k] + d * 6),
          m = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1,
          c = ((e[0] - a[0]) * (a[0] - b[0]) + (e[1] - a[1]) * (a[1] - b[1])) / m / l;
        if (c > 0.35 && (!B || c > B.c)) B = { c, q, k, d };
      }
    }
    if (!B) return [];
    const o = [],
      T = B.q.L.at(-1);
    for (let k = 1; k <= EXT; k++) {
      const s = B.q.L[B.k] + B.d * k * 3;
      if (s < 0 || s > T) break;
      o.push(hAt(...atS(B.q.p, B.q.L, s)));
    }
    return o;
  };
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
  if (w.rail) h = smooth(h, 12);
  else {
    const a = follow(w, 0).reverse(),
      b = follow(w, 1);
    h = smooth(smooth([...a, ...h, ...b], EXT), 3).slice(a.length, a.length + h.length);
    // pred tunelom cesta nestupa na povrch nad nim, ale rovno do neho vchadza
    for (const [n, e] of [[w.nd[0], 0], [w.nd.at(-1), 1]])
      if (tunN.has(n) && L.at(-1) > 40) {
        const T = L.at(-1),
          at = (s) => h[Math.max(0, Math.min(h.length - 1, Math.round(((e ? T - s : s) / T) * (h.length - 1))))],
          y = at(27),
          g = Math.max(-0.02, Math.min(0.02, (y - at(39)) / 12));
        for (let i = 0; i < h.length; i++) {
          const s = e ? T - L[i] : L[i];
          if (s < 27) h[i] = Math.min(h[i], y + g * (27 - s));
        }
      }
  }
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
for (const o of PLAZA)
  fill([[...o, o[0]]], (k) => {
    M[k] = 7;
  });
log("cesty", ways.length);

// ---------- voda: laserove meranie ma hladinu ako dno, preto sa koryto prehlbi pod nu
const Gw = G.slice(); // teren pred hlbenim: voda ho smie prehlbit len o par decimetrov
const pst = { stred: 0 };
// bunky v otvore kratkeho mosta, ktore nelezia pod vozovkou inej cesty: smu sa hlbit aj vtedy, ked ich nasyp susednej cesty zdvihol
const BR = new Uint8Array(W * H);
for (const b of br) {
  const len = b.L.at(-1);
  if (len < 4 || len > 30) continue;
  const [cx, cz] = b.p[0],
    // konce mosta a smer, ktorym cesta z mosta pokracuje; bocna cesta pripojena pri opore sa nehlbi
    E = [[b.p[0], b.p[1]], [b.p.at(-1), b.p.at(-2)]].map(([a, q]) => {
      const l = Math.hypot(a[0] - q[0], a[1] - q[1]) || 1;
      return [a[0], a[1], (a[0] - q[0]) / l, (a[1] - q[1]) / l];
    }),
    S_ = [];
  for (const w of ways) {
    if (w.br || w.tu || w.c > 12) continue;
    for (let i = 0; i + 1 < w.p.length; i++) {
      const [ax, az] = w.p[i],
        [ex, ez] = w.p[i + 1],
        R = len + 25;
      if (Math.min(ax, ex) > cx + R || Math.max(ax, ex) < cx - R || Math.min(az, ez) > cz + R || Math.max(az, ez) < cz - R) continue;
      const l = Math.hypot(ex - ax, ez - az) || 1e-6,
        end = (x, z, vx, vz) => E.some((e) => Math.hypot(e[0] - x, e[1] - z) < 0.05 && (vx * e[2] + vz * e[3]) / (Math.hypot(vx, vz) || 1) > 0.7),
        e0 = end(ax, az, ex - ax, ez - az),
        e1 = end(ex, ez, ax - ex, az - ez);
      S_.push([ax, az, (ex - ax) / l, (ez - az) / l, l, w.w / 2, e0, e1, e0 || e1]);
    }
  }
  along(b.p, b.w / 2 + 9, (k, d, s, t, ov) => {
    const q = b.L[s] + (b.L[s + 1] - b.L[s]) * t;
    if (Math.abs(ov) > 0.01 || q < 0.7 || q > len - 0.7) return;
    const x = OX + (k % W) * CELL,
      z = OZ + Math.floor(k / W) * CELL;
    // teren medzi bunkami sa prelina, preto okraj vozovky potrebuje celu bunku rezervy; len nadjazd k mostu prekryva jeho doska
    for (const [ax, az, ux, uz, l, hw, e0, e1, own] of S_) {
      const r = hw + (own && d < b.w / 2 + 1.5 ? 0.7 : CELL * 1.01);
      const u = (x - ax) * ux + (z - az) * uz,
        v = Math.max(0, Math.min(l, u));
      // za koncom cesty, kde zacina most, uz vozovka nie je
      if ((u < 0 && e0) || (u > l && e1)) continue;
      if (Math.hypot(x - ax - ux * v, z - az - uz * v) < r) return;
    }
    BR[k] = 1;
    if (d < b.w / 2 + 1) {
      b.oq = (b.oq || 0) + q;
      b.on = (b.on || 0) + 1;
    }
  });
}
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
    // pod mostom tecie potok stredom otvoru, nie cez nasyp pri jeho okraji
    for (const b of br) {
      const len = b.L.at(-1);
      if (len < 4 || len > 30) continue;
      const [bx, bz] = b.p[0];
      for (let i = 0; i + 1 < n; i++) {
        const [ax, az] = p[i];
        if (Math.abs(ax - bx) > 45 || Math.abs(az - bz) > 45) continue;
        const ux = p[i + 1][0] - ax,
          uz = p[i + 1][1] - az;
        let X_ = null;
        for (let j = 0; j + 1 < b.p.length && !X_; j++) {
          const [cx, cz] = b.p[j],
            vx = b.p[j + 1][0] - cx,
            vz = b.p[j + 1][1] - cz,
            D = ux * vz - uz * vx;
          if (Math.abs(D) < 1e-6) continue;
          const t = ((cx - ax) * vz - (cz - az) * vx) / D,
            v = ((cx - ax) * uz - (cz - az) * ux) / D;
          if (t < 0 || t > 1 || v < 0 || v > 1) continue;
          const l = Math.hypot(vx, vz);
          X_ = [ax + ux * t, az + uz * t, b.L[j] + l * v, vx / l, vz / l];
        }
        if (!X_) continue;
        // stred volneho otvoru; pri kratkych mostoch ho casto zuzuje nasyp hlavnej cesty
        const m = b.on ? Math.max(1.6, Math.min(len - 1.6, b.oq / b.on)) : X_[2],
          d = Math.max(-4, Math.min(4, m - X_[2]));
        if (Math.abs(d) < len * 0.08) break;
        pst.stred++;
        p.forEach((q, k) => {
          const e = Math.hypot(q[0] - X_[0], q[1] - X_[1]);
          if (e > 9 || Math.abs(k - i) > 4) return;
          const f = e < 3 ? 1 : 0.5 + 0.5 * Math.cos(((e - 3) / 6) * Math.PI);
          p[k] = [q[0] + X_[3] * d * f, q[1] + X_[4] * d * f];
        });
        break;
      }
    }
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
    if (maxW[k] > (small ? 0.5 : 0.75) && !(small && BR[k])) return;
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
log("potoky presunute do stredu mosta", pst.stred);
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
      if (Math.abs(ov) > 0.01 || (maxW[k] > 0.75 && !BR[k])) return;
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
// domy, ktore v skutocnosti nestoja (luka na konci Cigla) a zive ploty, ktore su v skutocnosti pletivo
const GONE = new Set([191714552]),
  // vzhlad jednotlivych domov: c stena, rc strecha, rs tvar, h stena, rh strecha, st okna (+32 garaz, +64 kamenny obklad vedlajsich casti)
  LOOK = {
    191709046: { c: "#f3f0e8", rc: 0xa8714c, st: 29 + 32 + 64, g: [2086.6, 7071.4] },
    1302561073: { c: "#f6f5f2", rc: 0x33363a, rs: 3, h: 3, rh: 2.5, st: 16 },
    1087398454: { c: "#f8f8f6", rc: 0x4b5052, rs: 1, h: 4.2, rh: 0, st: 16 },
    1087398455: { c: "#f8f8f6", rc: 0x4b5052, rs: 1, h: 4.2, rh: 0, st: 16 },
    826469297: { c: "#f4efe4", rc: 0xc8643a, rs: 3, st: 16 },
    1489794114: { c: "#e9dfcc", rc: 0xc2603a, rs: 3, h: 2.7, rh: 1.6 },
    191708927: { c: "#ead6ae", rc: 0xd0713c },
    191709077: { c: "#f2dc9c", rc: 0x8f7458, rs: 3 },
    597198598: { c: "#f0e8d6", rc: 0x5d4a3e, rs: 3 },
    // obchod: jedna dlha prizemna budova, vyklady a vchod kresli props.js
    191714787: { o: [[1281.1, 6477.75], [1273.25, 6487.65], [1244.55, 6461.3], [1253.65, 6451]], c: "#a2abb4", rc: 0x737b80, ty: 7, rs: 1, h: 4.3, rh: 0, y: 442.1, sh: 0x3fffffff },
    [-101]: { c: "#a2abb4", rc: 0x9a9c9a, ty: 7, rs: 1, h: 2.6, rh: 0, y: 439.5, sh: 0x3fffffff },
    [-103]: { c: "#a39f97", rc: 0xa39f97, ty: 7, rs: 1, h: 0.9, rh: 0, y: 441.2, sh: 0x3fffffff },
    [-102]: { c: "#5a3d2c", rc: 0x7d6a56, rs: 1, h: 2.6, rh: 0, st: 3 },
    // pizzeria: prizemie okrove, poschodie ruzove, vedla kryta terasa na stlpoch
    191714693: { c: "#e0a468", rc: 0x5c5149, h: 5.4, rh: 3.5, f1: 1, st: 385 },
    2016993: { rs: 2, ty: 8, h: 3, rh: 1.7, st: 1 },
  },
  MESH = new Set([1489794117, 1489794118]);
// miesta postavene rucne (src/places.js a tabulka nizsie): utrzky striech z lasera by sa s nimi prekryvali
const VOID = [
    [[-482, -323], [-386, -323], [-386, -273], [-482, -273]], // striesky autobusovej stanice
    [[-248, -113], [-177, -99], [-182, -58], [-250, -68]], // skola piaristov
  ],
  // skola a klastor piaristov: styri kridla okolo dvoch dvorov, obrys zo satelitnej snimky (u pozdlz priecelia, v do hlbky)
  SK = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [-235.3 + u * 0.9816 - v * 0.1907, -106.3 + u * 0.1907 + v * 0.9816]);
Object.assign(LOOK, Object.fromEntries([-110, -111, -112, -113, -114].map((k) => [k, { c: "#efe3bd", rc: 0x5f8272, ty: 9, rs: 3, h: 11.6, rh: 4.7, y: 272.1 }])));
Object.assign(LOOK, {
  // Socialna poistovna: okna a zelene pasy kresli places.js
  55584194: { o: [[178, 136.5], [190.6, 136.2], [192.1, 188.5], [179.6, 188.9]], c: "#e4efd8", rc: 0x7d8a78, ty: 7, rs: 1, h: 26.4, rh: 0, st: 512 },
  55584195: { c: "#cfe2bd", ty: 7 },
  55584196: { c: "#dcead0", ty: 7 },
  // vezovy dom s kaviarnou na najvyssom podlazi
  372324409: { c: "#b3c79a" },
  372324406: { c: "#93ad78" },
  112667323: { c: "#93ad78" },
  372324411: { c: "#b3c79a" },
  372324407: { c: "#93ad78" },
  243432365: { c: "#3d4247", rc: 0x3a3e42 },
  372324412: { c: "#4b5056" },
  // nakupne centrum, dva supermarkety a rychle obcerstvenie: priecelia kresli places.js
  120671007: { c: "#a9adb1", rc: 0xb9bcbe, ty: 3, rs: 1, h: 10, st: 512 },
  137637469: { c: "#8d9297", rc: 0xaaaeb1, ty: 3, rs: 1, h: 14, st: 512 },
  33679489: { solo: 1, c: "#b9bcbf", rc: 0xc4c6c8, ty: 3, rs: 1, h: 7, st: 512 },
  47889216: { solo: 1, c: "#b9bcbf", rc: 0xc4c6c8, ty: 3, rs: 1, h: 8, st: 512 },
  101238424: { solo: 1, c: "#4a4f47", rc: 0x6b6f70, ty: 3, rs: 1, h: 5.2, st: 512 },
  292292744: { c: "#e9e4d8", rc: 0x8b8a86, ty: 9, rs: 3 },
});
// Bojnicky zamok podla fotografii a laseru. top/min: nadmorska vyska rimsy a spodku, rh strecha,
// st: 1 cimburie, 2 ochodza na krakorcoch, 4 kaplnka, 8 mozaikova strecha, 16 kamen, 32 bez okien
const MED = 0x64857a,
  SKR = 0xa9563c;
Object.assign(LOOK, {
  58378610: { top: 341, rh: 4, rs: 3, rc: 0x4d626b },
  243261707: { top: 336, rh: 1.6, rs: 4, rc: MED, st: 3 },
  243261708: { top: 326.5, rh: 6, rs: 2, rc: SKR, st: 0 },
  243261709: { top: 326, rh: 2.2, rs: 3, rc: 0x7d5347, st: 1 },
  243261710: { top: 334, rh: 7, rs: 4, rc: SKR, st: 1, c: "#e2c7a6" },
  243261711: { top: 329.5, rh: 6.5, rs: 4, rc: SKR },
  243261712: { top: 329, rh: 5.5, rs: 2, rc: SKR },
  243398819: { top: 321.5, rh: 0, rs: 1, st: 1 + 32 },
  243398820: { top: 332, rh: 0, rs: 1, rc: MED, st: 3 },
  292702102: { top: 357, rh: 5, rs: 4, rc: MED, st: 2 },
  345009508: { min: 356, top: 363, rh: 14, rs: 4, rc: MED },
  292702105: { top: 350, rh: 3.5, rs: 4, rc: MED, st: 2 },
  345009507: { top: 357.5, rh: 10, rs: 4, rc: MED },
  345009509: { top: 351.5, rh: 6, rs: 3, rc: MED },
  345009510: { top: 351.5, rh: 6, rs: 3, rc: MED },
  292702106: { top: 334, rh: 8.5, rs: 3, rc: 0x5b666d, st: 1 + 4 },
  292702107: { top: 330, rh: 3.6, rs: 3, rc: MED },
  292702109: { top: 331, rh: 0, rs: 1, st: 3 },
  345009511: { min: 330.4, top: 331.4, rh: 10.5, rs: 3, rc: 0x3d5a49, st: 8 + 32 },
  345009512: { top: 331.5, rh: 0, rs: 1, st: 1 },
  292702110: { top: 328, rh: 5, rs: 3, rc: MED, st: 2 },
  292702111: { top: 326, rh: 0, rs: 1, st: 1 },
});
// mestske a obecne urady: farby podla fotografii, nad vchodom strieska s napisom a vlajky
const URAD = {
  50341683: ["MESTSKÝ ÚRAD", 180],
  587531660: ["MESTSKÝ ÚRAD"],
  170301899: ["MESTSKÝ ÚRAD"],
  331999716: ["OBECNÝ ÚRAD", 139],
  51696971: ["OBECNÝ ÚRAD", 65],
  191709063: ["OBECNÝ ÚRAD", -90],
  51067422: ["OBECNÝ ÚRAD"],
  172610992: ["OBECNÝ ÚRAD"],
  54602638: ["OBECNÝ ÚRAD"],
  183960140: ["OBECNÝ ÚRAD"],
  98293657: ["OBECNÝ ÚRAD"],
  57890655: ["OBECNÝ ÚRAD"],
  176757139: ["OBECNÝ ÚRAD"],
  59165179: ["OBECNÝ ÚRAD"],
};
Object.assign(LOOK, {
  50341683: { c: "#e6e3da", st: 2 },
  50341682: { c: "#a2484a", st: 2 },
  331999716: { c: "#d9bc9e", rc: 0x6e4543, st: 1 },
  51696971: { c: "#f1e6a4", rc: 0x83423a, h: 7, rh: 4.6, rs: 3 },
  191709063: { c: "#efdfb2" },
  51067422: { c: "#f3f3ef", rc: 0x66736c, ty: 7, h: 6.8, rh: 3.2, rs: 3, st: 4 },
});
// Kostoly: h rimsa lode, rh strecha, tw veza [dx, dz od taziska, pol sirky, rimsa, tvar helmy, vyska helmy, farba helmy, kamenna]
// helma: 1 ihlan, 2 cibula, 3 nizky ihlan, 4 ihlan so stihlou vezickou, 5 plocha stresna doska
const ZEL = 0x7b9d8d;
Object.assign(LOOK, {
  47889173: { c: "#f0e3b2", rc: 0x5f8272, h: 14, rh: 6.6, keep: [243398821], tw: [-2.4, -11.9, 3.3, 31, 2, 11, 0x4f6f62, 2] },
  243398821: { c: "#f0e3b2", h: 21.4, rs: 1, rh: 0, st: 1 },
  255441045: { c: "#cdb98c", rc: 0x5a4a3c, rs: 4, h: 4.4, rh: 3.2, st: 1 },
  255441046: { c: "#cdb98c", rc: 0x5a4a3c, rs: 4, h: 5, rh: 4, st: 1 },
  255441047: { c: "#cdb98c", rc: 0x5a4a3c, rs: 4, h: 5, rh: 4, st: 1 },
  255441048: { c: "#cdb98c", rc: 0x5a4a3c, rs: 4, h: 5, rh: 4, st: 1 },
  255441049: { c: "#cdb98c", rc: 0x5a4a3c, rs: 4, h: 5, rh: 4, st: 1 },
  48957386: { c: "#f1f0ea", rc: ZEL, h: 10.5, rh: 9, tw: [-21.6, 0.9, 4, 28, 2, 13, 0x4f6f62] },
  47889267: { c: "#efeee8", rc: 0x55706b, h: 7, rh: 8, tw: [-15.1, 6.4, 3.2, 18.3, 2, 10, 0x33383a] },
  49065375: { c: "#efe2bd", rc: 0x5c7878, h: 9, rh: 8.3, tw: [-20.8, -5.6, 3.9, 21.5, 2, 10, 0x46585a] },
  52046128: { c: "#efe6d2", h: 4.6, rh: 7.4, rs: 4 },
  54602802: { c: "#f3efe6", rc: 0xc4643c, h: 8, rh: 7, tw: [14.3, 0.4, 2.7, 21, 1, 14, 0x4b5658] },
  58209177: { c: "#efe9dc", h: 6.5, rh: 4.2, tw: [1.2, -10.4, 2.3, 14.5, 3, 2.6, 0x6b4a3c] },
  60253790: { c: "#f2ead8", h: 8, rh: 6.5, tw: [11.4, 12.7, 2.5, 20, 3, 3.4, 0x7a4a3a] },
  98293780: { c: "#efece4", rc: 0xb6c0c2, h: 9.5, rh: 8.2, tw: [-11.1, -3.2, 3.3, 24, 2, 8.7, 0x6a9c8c] },
  183960154: { c: "#efe8d8", rc: 0x56706f, h: 9, rh: 9, tw: [-16.2, -9.8, 3.1, 19, 2, 7, 0x56706f] },
  191708922: { c: "#f2efe6", rc: 0x4a4240, h: 5.6, rh: 5, tw: [-9.6, 3, 2.9, 11.8, 1, 5.2, 0x4a4240, 1] },
  240828561: { c: "#efd9a4", rc: 0xa9503a, h: 10, rh: 8, tw: [-24.8, 3, 2.9, 20.5, 2, 10, 0x4c5a58] },
  243919034: { c: "#efece4", rc: 0x7f93a3, h: 12, rh: 0, rs: 1 },
  306687888: { c: "#eeeae0", h: 6.2, rh: 0, rs: 1, tw: [-7.1, 6.6, 2.1, 23, 5, 1.4, 0x5b4034] },
  331999665: { c: "#efe5b4", rc: 0xa8584a, h: 7, rh: 5, tw: [-10.4, -4.7, 2.9, 14.6, 4, 7.6, 0x8a4038] },
});
const raw = [],
  parts = [];
for (const e of load("buildings")) {
  if (GONE.has(e.id)) continue;
  // clenovia vztahu "building" su v mape aj samostatne, druhy raz by sa prekryvali
  if (e.type === "relation" && e.tags?.type === "building") continue;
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
// ---------- skutocne strechy: laserove skenovanie (obrys, vyska, tvar) a letecka snimka (farba)
const ORT = fs.existsSync("data/cache/orto.bin")
    ? {
        d: fs.readFileSync("data/cache/orto.bin"),
        i: new Map(
          JSON.parse(fs.readFileSync("data/cache/orto.json", "utf8")).map(
            (k, i) => [k, i * 49152],
          ),
        ),
      }
    : null,
  ortPx = (x, z) => {
    const a = ((x / K + MX0) / (2 * Math.PI * 6378137) + 0.5) * 262144,
      b = (0.5 - (-z / K + MY0) / (2 * Math.PI * 6378137)) * 262144,
      o = ORT.i.get(Math.floor(a) + "_" + Math.floor(b));
    if (o == null) return null;
    const p =
      o + (Math.floor((b % 1) * 128) * 128 + Math.floor((a % 1) * 128)) * 3;
    return [ORT.d[p], ORT.d[p + 1], ORT.d[p + 2]];
  };
// farba strechy: priemer osvetlenej casti plochy, bez okrajov a bez oparu; [cislo farby, cervenost, podiel zelene]
const roofCol = (o) => {
  if (!ORT) return null;
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  for (const q of o) {
    x0 = Math.min(x0, q[0]);
    x1 = Math.max(x1, q[0]);
    z0 = Math.min(z0, q[1]);
    z1 = Math.max(z1, q[1]);
  }
  const cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2,
    st = Math.max(0.6, Math.sqrt(((x1 - x0) * (z1 - z0)) / 500)),
    L = [];
  let gr = 0,
    n = 0;
  for (const k of [0.8, 0.98]) {
    L.length = gr = n = 0;
    for (let x = x0; x <= x1; x += st)
      for (let z = z0; z <= z1; z += st) {
        if (!inside(o, cx + (x - cx) / k, cz + (z - cz) / k)) continue;
        const c = ortPx(x, z);
        if (!c) continue;
        n++;
        if (c[1] > c[0] * 1.08 && c[1] > c[2] * 1.04) gr++;
        L.push([c[0] + c[1] + c[2], ...c]);
      }
    if (L.length > 7) break;
  }
  if (!L.length) return null;
  L.sort((a, b) => a[0] - b[0]);
  const a = Math.floor(L.length * 0.42),
    b = Math.max(a + 1, Math.floor(L.length * 0.92)),
    s = [0, 0, 0];
  for (let i = a; i < b; i++)
    for (let c = 0; c < 3; c++) s[c] += L[i][c + 1] / (b - a);
  // vyvazenie bielej: asfalt ma na snimke (150,161,158), najtmavsie miesta su modre od oparu
  const v = s.map((q, c) =>
      Math.max(0, (q - [12, 24, 28][c]) * [0.906, 0.912, 0.96][c]),
    ),
    m = (v[0] + v[1] + v[2]) / 3,
    // palena krytina: slnko ju na snimke vybieli, vrati sa jej sytost
    R_ = (v[0] - v[2]) / (m || 1) > 0.16,
    w = v.map((q) =>
      Math.max(
        4,
        Math.min(255, Math.round((m + (q - m) * (R_ ? 1.32 : 1.05)) * (R_ ? 0.88 : 1))),
      ),
    );
  return [
    (w[0] << 16) | (w[1] << 8) | w[2],
    (v[0] - v[2]) / (m || 1),
    n ? gr / n : 0,
  ];
};
// posunie nezdielane hrany dovnutra o presah strechy
const inset = (o, sh, d) => {
  const p = o.slice(0, -1),
    n = p.length,
    s = area(o) > 0 ? 1 : -1,
    E = p.map((a, i) => {
      const b = p[(i + 1) % n],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        ux = (b[0] - a[0]) / l,
        uz = (b[1] - a[1]) / l,
        k = sh[i] ? 0 : d;
      return [a[0] - uz * s * k, a[1] + ux * s * k, ux, uz];
    }),
    r = p.map((a, i) => {
      const e = E[(i + n - 1) % n],
        f = E[i],
        c = e[2] * f[3] - e[3] * f[2];
      if (Math.abs(c) < 0.15) return [f[0], f[1]];
      const t = ((f[0] - e[0]) * f[3] - (f[1] - e[1]) * f[2]) / c,
        q = [e[0] + e[2] * t, e[1] + e[3] * t];
      return Math.hypot(q[0] - a[0], q[1] - a[1]) > d * 3.2 ? a.slice() : q;
    });
  r.push(r[0]);
  return Math.abs(area(r)) > Math.abs(area(o)) * 0.45 &&
    area(r) * area(o) > 0
    ? r
    : o;
};
const bbox = (o) => {
    let a = 1e9,
      b = -1e9,
      c = 1e9,
      d = -1e9;
    for (const q of o) {
      a = Math.min(a, q[0]);
      b = Math.max(b, q[0]);
      c = Math.min(c, q[1]);
      d = Math.max(d, q[1]);
    }
    return [a, b, c, d];
  },
  LS = fs.existsSync("data/raw/lidar")
    ? lidar(X, Z, [OX, OX + W * C * K, -9900, 9900])
    : [],
  LF = [],
  lst = { kusy: LS.length, domy: 0, vlastne: 0, len_vyska: 0, nove: 0 };
{
  const G_ = new Map(),
    ck = (x, z) => Math.floor(x / 40) * 4096 + Math.floor(z / 40);
  for (const b of [...raw, ...parts]) {
    const [x0, x1, z0, z1] = bbox(b.o);
    for (let i = Math.floor(x0 / 40); i <= Math.floor(x1 / 40); i++)
      for (let j = Math.floor(z0 / 40); j <= Math.floor(z1 / 40); j++) {
        const k = i * 4096 + j;
        G_.has(k) ? G_.get(k).push(b) : G_.set(k, [b]);
      }
  }
  const near = (x, z) => G_.get(ck(x, z)) || [];
  for (const l of LS) {
    const [b, f] = owner(l, near, inside);
    if (b && f > 0.3) (b.l ||= []).push(l);
    else if (!b || f < 0.06) LF.push(l);
  }
}
const outB = [];
let nParts = 0,
  skipped = 0;
function emit(b, parent, L) {
  const t = b.t,
    pt_ = parent?.t || {},
    kind =
      t.building && t.building !== "yes"
        ? t.building
        : pt_.building || t.building || "",
    rnd = hash(b.id | 0),
    A = parent ? parent.A : b.A;
  let lv = numv(t["building:levels"]),
    h = L ? 0 : numv(t.height);
  const hsL = L && L.o.map((q) => hAt(q[0], q[1])),
    loL = L && Math.min(...hsL),
    yL = L && loL * 0.4 + Math.max(...hsL) * 0.6,
    HL = L ? Math.max(2.1, L.h - (yL - loL)) : 0,
    rcM = L ? L.rc : roofCol(b.o);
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
            : /apartments|dormitory/.test(kind) ||
                (lv >= 4 && !pub) ||
                (L &&
                  L.top > 11 &&
                  L.flat > 0.6 &&
                  A > 150 &&
                  !pub &&
                  /^(yes|residential|house|)$/.test(kind) &&
                  m !== 6)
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
  if (LOOK[b.id]?.ty) ty = LOOK[b.id].ty;
  if (!lv && !h) lv = !parent ? 0 : numv(pt_["building:levels"]);
  if (!lv && !h && parent) h = numv(pt_.height);
  const flatType = [1, 0, 1, 1, 1, 0, 0, 0, 1, 0][ty];
  let rs = rsOf(t["roof:shape"]);
  if (L) {
    const nc = L.o.length - 1,
      red = rcM ? rcM[1] : 0;
    rs = L.rs
      ? L.rs === "pyramidal" && nc > 5
        ? 3
        : rsOf(L.rs)
      : rs === 1
        ? 1
        : L.A < 16 || HL < 3
          ? 1
          : ty === 4 || ty === 3 || (L.A > 420 && ty !== 5)
            ? 1
            : L.A < 45
              ? red > 0.22
                ? 2
                : 1
              : ty === 2 && red < 0.3
                ? 1
                : nc > 6 || ty === 9
                  ? 3
                  : 2;
  }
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
  let rhL = 0;
  if (L) {
    if (rs > 1) {
      const w = Math.min(L.bw, 14);
      // laser meria od kraja obrysu, kam presahuje aj stena: sklon sa vrati do rozsahu skutocnych krovov
      const hw = L.ro && L.o.length < 7 ? L.A / w / 2 : w / 2,
        S = L.rh / hw;
      rhL = Math.min(
        rs === 5
          ? L.rh
            ? Math.min(L.rh * 0.6, w * 0.3)
            : w * 0.14
          : hw *
              (L.rh
                ? Math.max(0.25, Math.min(0.95, 0.22 + 0.42 * S))
                : rs === 3
                  ? 0.6
                  : 0.72),
        Math.max(0.5, HL - (ty === 0 ? 1.9 : 2.6)),
      );
    }
    wall = HL - rhL;
  } else if (!lv && !h)
    wall = [2.5, rnd < 0.55 ? 3.4 : 5.9, 12, 4.6, 6.5, 8.5, 14, 7.2, 3, 6.4][
      ty
    ];
  else if (h)
    wall = Math.max(0.6, h - (rs > 1 ? rhTag || Math.min(h * 0.35, 4) : 0));
  else wall = lv * (ty === 2 ? 2.85 : 3.05) + (ty === 1 ? 0.5 : 0.6);
  let rh = L ? rhL : rs > 1 ? rhTag || 0 : 0;
  const lk = LOOK[b.id];
  if (lk) {
    if (lk.rs != null && (!L || L.first)) rs = lk.rs;
    if (lk.h && !(lk.f1 && L && !L.first)) wall = lk.h;
    if (lk.rh != null && !(lk.f1 && L && !L.first)) rh = lk.rh;
    if (lk.ty2 && L && !L.first) ty = lk.ty2;
  }
  let yF = null,
    mF = minh;
  if (lk?.top) {
    const hs = b.o.map((q) => hAt(q[0], q[1]));
    yF = +(Math.min(...hs) * 0.4 + Math.max(...hs) * 0.6).toFixed(2);
    wall = lk.top - yF;
    mF = lk.min ? lk.min - yF : 0;
  }
  const tw = lk?.tw && [0, 0, ...lk.tw];
  if (tw) {
    // os veze je rovnobezna s najblizsou dlhou stenou
    const o = b.o.slice(0, -1);
    tw[2] += o.reduce((s, q) => s + q[0], 0) / o.length;
    tw[3] += o.reduce((s, q) => s + q[1], 0) / o.length;
    let B = 0,
      a = 0;
    for (let i = 1; i < b.o.length; i++) {
      const dx = b.o[i][0] - b.o[i - 1][0],
        dz = b.o[i][1] - b.o[i - 1][1],
        l = Math.hypot(dx, dz),
        d = Math.hypot(b.o[i][0] - tw[2], b.o[i][1] - tw[3]);
      if (l / (4 + d) > B) {
        B = l / (4 + d);
        a = Math.atan2(dz, dx);
      }
    }
    while (tw.length < 10) tw.push(0);
    tw.push(a);
    for (const i of [2, 3, 10]) tw[i] = +tw[i].toFixed(3);
  }
  const rec = (o, inn, mn, y, r) => {
    const ur = URAD[b.id] || URAD[parent?.id];
    if (ur) (ur.o ||= []).push(o);
    outB.push({
      t: ty,
      h: +wall.toFixed(1),
      m: +mn.toFixed(1),
      rs: r ?? rs,
      rh: +rh.toFixed(1),
      c: lk?.c || t["building:colour"] || pt_["building:colour"] || 0,
      rc: lk?.rc
        ? lk.rc
        : L
        ? rcM?.[0] || 0
        : t["roof:colour"] || pt_["roof:colour"] || rcM?.[0] || 0,
      n: str(!L || L.first ? t.name || "" : ""),
      s: Math.floor(rnd * 65535),
      y: y ?? yF ?? lk?.y ?? (L ? +yL.toFixed(2) : y),
      x: [
        (L && r == null && o === b.o ? L.ro : 0) | (!L || L.first ? 2 : 0),
        lk?.sh ? lk.sh : L && r == null && o === b.o ? shMask(L, o) : lk?.top ? castleMask(o, lk.top) : 0,
        b.f ?? 0,
        lk?.st || (ty === 5 && parent ? 1 : 0),
        ...(lk?.g || tw || []),
      ],
      p: [o, ...inn].map((r) => {
        const q = r.slice(0, -1);
        if (area(r) < 0 !== (r !== o)) q.reverse();
        return q.flatMap((v) => [Math.round(v[0] * 20), Math.round(v[1] * 20)]);
      }),
    });
  };
  const cut =
    ty === 8 || minh >= 3
      ? null
      : freeHouse(b.o, b.id, ty === 6, wall >= 6.2, t.name || "");
  if (!cut) {
    rec(b.o, b.inn, mF);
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
    rec(o, [], 0, base, lk?.top ? 1 : undefined);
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
  if (lk?.top) {
    // zamocka brana: nad prejazdom jedna spolocna strecha
    const m = wall;
    wall += 0.3;
    rec(b.o, b.inn, m, base);
  }
}
// steny zamku, ku ktorym prilieha rovnako vysoka alebo vyssia cast: bez cimburia a okien
const castleMask = (o, top) => {
  const n = o.length - 1,
    f = area(o) < 0;
  let m = 0;
  for (let i = 0; i < n && i < 30; i++) {
    const a = o[i],
      b = o[i + 1],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      nx = (b[1] - a[1]) / l,
      nz = -(b[0] - a[0]) / l,
      x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2;
    const hit = [0.7, -0.7].map((k) =>
      parts.some(
        (p) => LOOK[p.id]?.top >= top - 0.6 && !LOOK[p.id].min && p.o !== o && inside(p.o, x + nx * k, z + nz * k),
      ),
    );
    if (hit[0] || hit[1]) m |= 1 << (f ? (2 * n - 2 - i) % n : i);
  }
  return m;
};
const shMask = (L, o) => {
  const n = o.length - 1;
  let m = 0;
  for (let i = 0; i < n && i < 30; i++)
    if (L.sh[i]) m |= 1 << (area(o) < 0 ? (2 * n - 2 - i) % n : i);
  return m;
};
// smer k najblizsej ulici (0-255): tam patria dvere a brana
const front = (x, z) => {
  let B = null;
  for (let i = -1; i < 2; i++)
    for (let j = -1; j < 2; j++)
      for (const q of roadsAt(x + i * RC, z + j * RC)) {
        if (q.w.c > 9 || q.w.tu) continue;
        const o = onSeg(q, x, z);
        if (!B || o.d < B.d) B = o;
      }
  return B
    ? 1 +
        (Math.round(
          ((Math.atan2(B.px - x, B.pz - z) + Math.PI * 2) / Math.PI / 2) * 254,
        ) %
          254)
    : 0;
};
const width = (o) => {
  let bl = 0,
    ux = 1,
    uz = 0;
  for (let i = 1; i < o.length; i++) {
    const dx = o[i][0] - o[i - 1][0],
      dz = o[i][1] - o[i - 1][1],
      l = Math.hypot(dx, dz);
    if (l > bl) {
      bl = l;
      ux = dx / l;
      uz = dz / l;
    }
  }
  const a = o.map((q) => q[0] * ux + q[1] * uz),
    b = o.map((q) => q[1] * ux - q[0] * uz);
  return Math.min(
    Math.max(...a) - Math.min(...a),
    Math.max(...b) - Math.min(...b),
  );
};
const piece = (b, l, o, sh, first, top, flat) => {
  const L = {
    ...l,
    o,
    sh,
    first,
    top,
    flat,
    bw: width(o),
    ro: l.ro === "across" ? 1 : 0,
    rc: roofCol(l.o),
  };
  emit({ ...b, o, inn: l.inn || [], cx: l.cx ?? b.cx, cz: l.cz ?? b.cz }, null, L);
};
function real(b) {
  const l = b.l;
  if (!l) return false;
  lst.domy++;
  l.sort((p, q) => q.A - p.A);
  const S = l.reduce((s, q) => s + q.A, 0),
    top = Math.max(...l.map((q) => q.h)),
    flat = l.reduce((s, q) => s + (q.rs === "flat" ? q.A : 0), 0) / S,
    small = l.length === 1 && b.A < 60;
  const ty5 = /church|chapel|cathedral/.test(b.t.building || "") || b.t.amenity === "place_of_worship";
  // obrysy z lasera sedia s podorysom: dom sa poskladá z jeho skutocnych striech
  if (S > b.A * 0.72 && S < b.A * (small ? 2.6 : 1.9) && !ty5) {
    lst.vlastne++;
    l.forEach((q, i) =>
      piece(b, q, inset(q.o, q.sh, q.A < 25 ? 0.22 : 0.45), q.sh, i === 0, top, flat),
    );
    return true;
  }
  if (ty5) return false;
  lst.len_vyska++;
  piece(b, { ...l[0], inn: b.inn, cx: b.cx, cz: b.cz, A: b.A }, b.o, [], true, top, flat);
  return true;
}
// domy s presnym obrysom podla snimky a stavby, ktore v mape vobec nie su
const put = (b, p) => {
  b.o = [...p, p[0]];
  b.inn = [];
  b.cx = p.reduce((s, q) => s + q[0], 0) / p.length;
  b.cz = p.reduce((s, q) => s + q[1], 0) / p.length;
  b.A = Math.abs(area(b.o));
  b.l = null;
  return b;
};
for (const b of raw)
  if (LOOK[b.id]?.o) put(b, LOOK[b.id].o);
  else if (LOOK[b.id]?.solo) b.l = null;
raw.push(
  ...[[-1.8, 61, 0, 10], [-3, 61.6, 22, 32], [-1.65, 8.8, 0.15, 31.85], [30.4, 41, 4, 28], [52.4, 60.8, 4, 28]].map((q, i) => put({ id: -110 - i, t: { building: "yes" } }, SK(...q))),
  put({ id: -101, t: { building: "yes" } }, [[1268.55, 6465.5], [1270.85, 6463.15], [1256.2, 6448.85], [1253.9, 6451.25]]),
  put({ id: -103, t: { building: "yes" } }, [[1280.4, 6477.05], [1277.1, 6473.85], [1278.43, 6472.49], [1281.72, 6475.69]]),
  put({ id: -102, t: { building: "shed" } }, [[2117, 7045.3], [2122.4, 7049.6], [2118.4, 7055], [2113.3, 7052]]),
);
for (const b of [...raw, ...parts]) b.f = front(b.cx, b.cz);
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
  const mine = [],
    own = LOOK[b.id]?.tw && LOOK[b.id];
  if (own)
    // kostol sa stavia vcelku podla tabulky, casti z mapy by sa s nim prekryvali
    for (const p of parts)
      if (p.cx > x0 - 2 && p.cx < x1 + 2 && p.cz > z0 - 2 && p.cz < z1 + 2) {
        p.used = 1;
        if (!own.keep?.includes(p.id)) continue;
        const o = p.o.map((q) => [p.cx + (q[0] - p.cx) * 1.016, p.cz + (q[1] - p.cz) * 1.03]);
        emit({ ...p, o }, b);
      }
  for (let i = Math.floor(x0 / 100); i <= Math.floor(x1 / 100); i++)
    for (let j = Math.floor(z0 / 100); j <= Math.floor(z1 / 100); j++)
      for (const p of bg.get(i + "," + j) || [])
        if (!p.used && inside(b.o, p.cx, p.cz)) LOOK[b.id]?.solo ? (p.used = 1) : mine.push(p);
  if (mine.length && mine.reduce((s, p) => s + p.A, 0) > b.A * 0.4) {
    skipped++;
    for (const p of mine) {
      p.used = 1;
      emit(p, b);
      nParts++;
    }
  } else if (!real(b)) emit(b, null);
}
// stavby, ktore v mape chybaju (garaze, kolne, novsie domy), ale laser aj snimka ich vidia
for (const l of LF) {
  if (l.A < 9 || l.h < 2 || l.h > 30) continue;
  if (l.cx > 1242 && l.cx < 1282 && l.cz > 6446 && l.cz < 6489) continue; // obchod v Cigli je uz postaveny vcelku
  if (VOID.some((o) => inside([...o, o[0]], l.cx, l.cz))) continue;
  if (l.cx > 2050 && l.cx < 2280 && l.cz > 7025 && l.cz < 7180) continue; // luka v Cigli: len skutocne dva domy
  const c = roofCol(l.o);
  if (!c || c[2] > 0.3) continue;
  const k = Math.round(gj(l.cz)) * W + Math.round(gi(l.cx));
  if (M[k] === 7 || M[k] === 4 || M[k] === 8) continue;
  if (M[k] === 3 && l.A < 40) continue;
  if (roadsAt(l.cx, l.cz).some((q) => q.w.c <= 9 && onSeg(q, l.cx, l.cz).d < q.w.w / 2 + 1.2)) continue;
  lst.nove++;
  const o = inset(l.o, l.sh, l.A < 25 ? 0.22 : 0.4);
  piece(
    {
      id: l.id,
      t: { building: l.A < 42 || l.h < 3.6 ? "shed" : "yes" },
      o,
      inn: [],
      A: l.A,
      cx: l.cx,
      cz: l.cz,
      f: front(l.cx, l.cz),
    },
    l,
    o,
    l.sh,
    true,
    l.h,
    l.rs === "flat" ? 1 : 0,
  );
}
log("strechy z lasera", JSON.stringify(lst));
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
// zelen z leteckej snimky: 1 rastlina, 0 dlazba/asfalt/strecha, -1 bez snimky
const GR = fs.readFileSync("public/world/green.bin"),
  GN = GR.readInt32LE(0),
  GT = new Map(
    Array.from({ length: GN }, (_, i) => [
      GR.readInt32LE(4 + i * 8) + "_" + GR.readInt32LE(8 + i * 8),
      4 + GN * 8 + i * 512,
    ]),
  ),
  px18 = (x, z) => [
    ((x / K + MX0) / (2 * Math.PI * 6378137) + 0.5) * 262144,
    (0.5 - (-z / K + MY0) / (2 * Math.PI * 6378137)) * 262144,
  ],
  green = (x, z) => {
    const [a, b] = px18(x, z),
      o = GT.get(Math.floor(a) + "_" + Math.floor(b));
    if (o == null) return -1;
    const i = Math.floor((a % 1) * 64),
      j = Math.floor((b % 1) * 64);
    return (GR[o + ((j * 64 + i) >> 3)] >> (i & 7)) & 1;
  },
  greens = (x, z) => {
    let n = 0;
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++) n += green(x + i * 1.6, z + j * 1.6) ? 1 : 0;
    return n;
  },
  tst = { ok: 0, posun: 0, dlazba: 0 };
// strom nesmie stat na ceste, chodniku ani na dlazbe: posunie sa na najblizsiu zelen, inak sa vynecha
const treeAt = (x, z) => {
  for (let r = 0; r <= 5; r += 1)
    for (let a = 0; a < (r ? 12 : 1); a++) {
      const q = offRoad(
        x + Math.cos(a * 0.5236) * r,
        z + Math.sin(a * 0.5236) * r,
        0.8,
        14,
      );
      if (!q || greens(q[0], q[1]) < 7) continue;
      if (Math.hypot(q[0] - x, q[1] - z) > 6) continue;
      tst[r ? "posun" : "ok"]++;
      return q;
    }
  tst.dlazba++;
  return null;
};
const trees = misc
  .filter((e) => e.type === "node" && e.tags.natural === "tree")
  .flatMap((e) => {
    const q = treeAt(X(e.lon), Z(e.lat));
    return q ? q.map(D1) : [];
  });
for (const r of treeRows)
  for (const s of resample(r, 8)) {
    const q = treeAt(s[0], s[1]);
    if (q) trees.push(D1(q[0]), D1(q[1]));
  }
{
  // hradny kopec v Bojniciach je v skutocnosti cely zarasteny
  const C = parts.filter((p) => LOOK[p.id]?.top && !LOOK[p.id].min),
    got = [];
  let sd = 77;
  const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 4000 && got.length < 74; i++) {
    const x = castleX - 62 + rnd() * 124,
      z = castleZ - 62 + rnd() * 124;
    let d = 99;
    for (const p of C) {
      if (inside(p.o, x, z)) d = 0;
      for (let k = 1; k < p.o.length && d; k++) {
        const [a, b] = p.o[k - 1],
          [c, e] = p.o[k],
          l = (c - a) ** 2 + (e - b) ** 2 || 1,
          t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (e - b)) / l));
        d = Math.min(d, Math.hypot(x - a - (c - a) * t, z - b - (e - b) * t));
      }
    }
    if (d < 3.6 || d > 17 || hAt(x, z) < 300.6 || hAt(x, z) > 312) continue;
    const q = offRoad(x, z, 1.2, 14);
    if (!q || Math.hypot(q[0] - x, q[1] - z) > 0.1) continue;
    if (got.some((g) => Math.hypot(g[0] - x, g[1] - z) < 4.6)) continue;
    got.push([x, z]);
    trees.push(D1(x), D1(z));
  }
  log("hradny kopec", got.length, "stromov");
}
log("stromy", trees.length / 2, JSON.stringify(tst));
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
        n: /jednota/i.test(e.tags.name || "") ? "Jednotka" : e.tags.name === "Pizzeria Šenk" ? "Pizzeria Šenček" : e.tags.name,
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
      MESH.has(e.id)
        ? 5
        : e.tags.barrier === "hedge" || e.tags.fence_type === "hedge"
        ? 2
        : e.tags.barrier === "retaining_wall"
          ? 4
          : /wall/.test(e.tags.barrier)
            ? 1
            : e.tags.barrier === "guard_rail"
              ? 3
              : /railing|bars|pole|metal/.test(e.tags.fence_type || "")
                ? 6
                : /chain|wire|electric/.test(e.tags.fence_type || "") ||
                    (!e.tags.fence_type && hash(e.id | 0) < 0.6)
                  ? 5
                  : /concrete/.test(e.tags.fence_type || "")
                    ? 1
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
// ploty a brany podla skutocnosti na konci Cigla: 8 pieskovcove stlpy s kovanim, 9 kovana brana, 10 omietnuty mur, 11 tehlovy mur, 12 plna tmava brana, 13 tuje, 14 kamenne stlpiky s doskami, 15 doskova brana, 16 betonove panely, 17 rurkove zabradlie
const mine = [
  { k: 8, h: 1.5, p: [2053, 7037.6, 2071.3, 7048.1, 2088.4, 7055.9] },
  { k: 9, h: 1.6, p: [2089.6, 7056.6, 2095, 7059.2] },
  { k: 8, h: 1.5, p: [2095.4, 7059.3, 2103.4, 7063.2] },
  { k: 10, h: 1.65, p: [2078.4, 7042.6, 2091.5, 7048.9, 2104.8, 7055.4] },
  { k: 13, h: 1.2, p: [2080.5, 7041.6, 2091.8, 7047.1] },
  // betonovy plot v strede tocne pod zltym domom
  { k: 16, h: 1.8, p: [2055.5, 7030.3, 2062.8, 7034.2, 2071.6, 7039.1, 2080.3, 7022.3] },
  // dom 415: stlpiky z lomoveho kamena, tmave dosky, brana a branka
  { k: 14, h: 1.6, p: [2105.4, 7055.9, 2110.5, 7058.4] },
  { k: 15, h: 1.7, p: [2110.5, 7058.4, 2113.7, 7059.95] },
  { k: 15, h: 1.7, p: [2113.7, 7059.95, 2114.8, 7060.45] },
  { k: 14, h: 1.6, p: [2114.8, 7060.45, 2126.9, 7066.3, 2138, 7054.6, 2147, 7045.3] },
  // rurkove zabradlie nad potokom popri hlavnej ceste, po oboch stranach mosta pri obchode
  { k: 17, h: 1.05, p: [1341.5, 6483.6, 1322.6, 6479.1, 1311.8, 6474.9, 1302.9, 6471.4, 1293.9, 6466.5] },
  { k: 17, h: 1.05, p: [1348.1, 6485.3, 1362, 6489.2] },
  { k: 11, h: 1.75, p: [2189.2, 7067.6, 2170.4, 7097.2] },
  { k: 12, h: 1.8, p: [2170, 7097.9, 2165.8, 7103.1] },
  { k: 11, h: 1.75, p: [2165.4, 7103.7, 2162.9, 7108.7, 2180.7, 7122.7, 2226, 7120.5, 2240.2, 7103] },
];
{
  // povodne ploty z mapy, ktore by stali hned vedla tych skutocnych, sa vynechaju
  const S = mine.flatMap((f) =>
      Array.from({ length: f.p.length / 2 - 1 }, (_, i) => f.p.slice(i * 2, i * 2 + 4)),
    ),
    nearMine = (x, z) =>
      S.some(([a, b, c, d]) => {
        const l = (c - a) ** 2 + (d - b) ** 2,
          t = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / l));
        return Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t) < 2.6;
      });
  for (let i = fences.length - 1; i >= 0; i--) {
    const f = fences[i];
    if (f.p[0] < 2000 || f.p[0] > 2300 || f.p[1] < 6990 || f.p[1] > 7200) continue;
    const out = [];
    let cur = [];
    for (let q = 0; q + 3 < f.p.length; q += 2) {
      const [a, b, c, d] = f.p.slice(q, q + 4),
        n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 1.5));
      for (let k = 0; k <= n; k++) {
        const x = a + ((c - a) * k) / n,
          z = b + ((d - b) * k) / n;
        if (nearMine(x, z)) {
          if (cur.length > 2) out.push(cur);
          cur = [];
        } else cur.push(+x.toFixed(2), +z.toFixed(2));
      }
    }
    if (cur.length > 2) out.push(cur);
    fences.splice(i, 1, ...out.map((p) => ({ ...f, p })));
  }
}
fences.push(...mine);
// zaparkovane auta: x, z, smer, druh, farba
const cars = [
  [2087.6, 7066, 2.72, 1, 0x15171a],
  [2092.4, 7069.4, 2.72, 1, 0xb9bdc1],
  [2162.2, 7088.6, 0.35, 0, 0x27406e],
  [1275.6, 6464.7, -2.343, 0, 0xb9bdc1],
  [1279.4, 6467.2, -2.343, 1, 0x8d9296],
];
log("ploty", fences.length, JSON.stringify(fst));
// strieska uradu stoji pri najdlhsej stene obratenej k ulici
const offices = [];
for (const b of raw) {
  const u = URAD[b.id];
  if (!u) continue;
  const a = u[1] != null ? u[1] / 57.2958 : ((front(b.cx, b.cz) - 1) / 254) * Math.PI * 2,
    dx = Math.sin(a),
    dz = Math.cos(a),
    s = area(b.o) < 0 ? -1 : 1;
  let B = null,
    m = 0;
  for (let i = 1; i < b.o.length; i++) {
    const [x0, z0] = b.o[i - 1],
      [x1, z1] = b.o[i],
      l = Math.hypot(x1 - x0, z1 - z0),
      nx = (s * (z1 - z0)) / l,
      nz = (-s * (x1 - x0)) / l,
      k = (nx * dx + nz * dz) * Math.min(l, 14);
    if (l > 3 && k > m) {
      m = k;
      B = [(x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(nx, nz)];
    }
  }
  if (!B) continue;
  // stena, ktora sa naozaj kresli, moze byt inde ako obrys v mape: strieska ide pred najvysunutejsiu cast
  const nx = Math.sin(B[2]),
    nz = Math.cos(B[2]);
  let far = -1e9;
  for (const o of u.o || [b.o])
    for (let i = 1; i < o.length; i++) {
      const l = Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1]);
      for (let t = 0; t <= l; t += 0.2) {
        const x = o[i - 1][0] + ((o[i][0] - o[i - 1][0]) * t) / l - B[0],
          z = o[i - 1][1] + ((o[i][1] - o[i - 1][1]) * t) / l - B[1];
        if (Math.abs(x * nz - z * nx) < 2.6) far = Math.max(far, x * nx + z * nz);
      }
    }
  if (far < -20) far = 0;
  offices.push([D1(B[0] + nx * far), D1(B[1] + nz * far), +B[2].toFixed(3), u[0]]);
}
log("urady", offices.length);
// posledna kontrola: ziaden strom nesmie ostat na ceste ani chodniku zo susedneho policka mriezky a nesmie rast cez most
const brW = ways.filter((w) => w.br && !w.tu);
for (let i = trees.length - 2; i >= 0; i -= 2) {
  const x = trees[i],
    z = trees[i + 1];
  let bad = false;
  for (let a = -1; a < 2 && !bad; a++)
    for (let b = -1; b < 2 && !bad; b++)
      for (const q of roadsAt(x + a * 12, z + b * 12))
        if (onSeg(q, x, z).d < q.w.w / 2 + 0.6 && !q.w.tu) bad = true;
  for (const w of brW)
    for (let k = 1; k < w.p.length && !bad; k++) {
      const [ax, az] = w.p[k - 1],
        dx = w.p[k][0] - ax,
        dz = w.p[k][1] - az,
        t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < w.w / 2 + 1) bad = true;
    }
  if (bad) trees.splice(i, 2);
}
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
            rd: 1,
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
      y0 + (y1 - y0) * ea(s / len);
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
// ---------- zarez pred tunelom: zvisle oporne mury namiesto travnatych svahov (kresli src/places.js), nad nimi rovny chodnik
const cuts = [];
for (const w of ways) {
  if (!w.tn) continue;
  for (const [n0, q0] of [[w.nd[0], w.p[0]], [w.nd.at(-1), w.p.at(-1)]]) {
    let n = n0,
      pr = w,
      T = 0,
      stop = 0;
    const P = [q0.slice()];
    while (!stop) {
      const v = (byNode.get(n) || []).map((q) => q[0]).find((v) => v !== pr && !v.tn && !v.rail && v.c <= 5);
      if (!v || (v.nd[0] !== n && v.nd.at(-1) !== n)) break;
      const f = v.nd[0] === n,
        nd = f ? v.nd : [...v.nd].reverse(),
        p = f ? v.p : [...v.p].reverse();
      for (let i = 1; i < p.length && !stop; i++) {
        T += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
        P.push(p[i].slice());
        n = nd[i];
        const o = (byNode.get(n) || []).filter((q) => q[0] !== v);
        if (T > 115 || o.length > 1 || (o.length && (i < p.length - 1 || o[0][0].c > 5))) stop = 1;
      }
      pr = v;
    }
    const p = resample(P, 2),
      L = cumul(p),
      N = p.length,
      Y = p.map((q) => hAt(...q)),
      nr = p.map((_, i) => {
        const a = p[Math.max(0, i - 2)],
          b = p[Math.min(N - 1, i + 2)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      }),
      DW = (s) => w.w / 2 + 0.75 + 1.15 * Math.min(1, Math.max(0, s / 6)),
      S = [1, -1].map((g) => {
        const at = (d) => p.map((q, i) => hAt(q[0] + nr[i][0] * g * d, q[1] + nr[i][1] * g * d)),
          a = at(8.5),
          b = smooth(at(14.6), 4),
          t = smooth(a.map((v, i) => Math.max(v, b[i] - 1)), 4);
        let e = 0;
        while (e < N - 1 && L[e] < T - 8 && t[e] - Y[e] > 0.55) e++;
        return { g, t, b, e };
      });
    const B = new Map();
    along(p, 15.6, (k, d, s, t, ov) => {
      const q = B.get(k);
      if (q && q[0] <= d) return;
      const x = OX + (k % W) * CELL,
        z = OZ + ((k / W) | 0) * CELL;
      B.set(k, [d, s + t, s === 0 && ov < -0.01, (x - p[s][0]) * nr[s][0] + (z - p[s][1]) * nr[s][1] > 0 ? 0 : 1]);
    });
    for (const [k, [d, u, pre, sd]] of B) {
      const c = S[sd],
        i = Math.min(N - 2, Math.floor(u)),
        f = u - i,
        mix = (a) => a[i] + (a[i + 1] - a[i]) * f,
        dw = DW(mix(L));
      if (pre || u > c.e || d > dw + 9.7) continue;
      G[k] = d <= dw + 4.35 ? mix(Y) : d < 8.5 ? mix(c.t) : mix(c.t) + ((mix(c.b) - mix(c.t)) * (d - 8.5)) / (dw + 0.7);
      M[k] = 7;
    }
    for (const c of S)
      if (c.e > 3)
        cuts.push({
          g: c.g,
          p: p.slice(0, c.e + 1).flatMap((q, i) => [q[0], q[1], Y[i], DW(L[i]), c.t[i], c.b[i]].map((v) => +v.toFixed(2))),
        });
    log("zarez pred tunelom", S.map((c) => L[c.e].toFixed(0) + " m, mur do " + Math.max(...c.t.slice(0, c.e + 1).map((v, i) => v - Y[i])).toFixed(1)).join(" | "));
  }
}
const inCut = (x, z, r) =>
  cuts.some((c) => {
    for (let i = 0; i < c.p.length; i += 6) if (Math.hypot(c.p[i] - x, c.p[i + 1] - z) < r) return 1;
    return 0;
  });
for (let i = fences.length - 1; i >= 0; i--) {
  const f = fences[i],
    q = [];
  if (f.k !== 1 && f.k !== 4) continue;
  for (let j = 0; j + 1 < f.p.length; j += 2) if (!inCut(f.p[j], f.p[j + 1], 10.5)) q.push(f.p[j], f.p[j + 1]);
  if (q.length < f.p.length) q.length > 3 ? (f.p = q) : fences.splice(i, 1);
}
// ---------- ihriska (stred, smer, dlzka, sirka) a mobiliar: lavicky, kose, kontajnery, stojany, pumpy, detske ihriska
const SPORT = { soccer: 1, handball: 5, basketball: 2, tennis: 3, paddle_tennis: 3, volleyball: 4, beachvolleyball: 4, multi: 5 },
  pitches = [],
  objs = { bench: [], waste_basket: [], recycling: [], bicycle_parking: [], fuel: [], fountain: [], parcel_locker: [], playground: [], fitness: [] },
  face = (x, z) => {
    let B = null;
    for (const q of roadsAt(x, z)) {
      const o = onSeg(q, x, z);
      if (!B || o.d < B.d) B = { ...o, w: q.w };
    }
    return B;
  },
  sq = new Set();
for (const e of [...land, ...misc]) {
  const t = e.tags || {},
    lz = t.leisure;
  if (sq.has(e.type + e.id)) continue;
  if (lz === "pitch" || lz === "playground" || lz === "fitness_station") {
    sq.add(e.type + e.id);
    const g = e.geometry?.map(pt) || (e.type === "node" ? [pt(e)] : null);
    if (!g) continue;
    let R = null;
    for (let i = 1; i < g.length; i++) {
      const l = Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]);
      if (l < 1) continue;
      const ux = (g[i][0] - g[i - 1][0]) / l,
        uz = (g[i][1] - g[i - 1][1]) / l,
        a = g.map((q) => q[0] * ux + q[1] * uz),
        b = g.map((q) => q[1] * ux - q[0] * uz),
        [a0, a1, b0, b1] = [Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b)],
        A = (a1 - a0) * (b1 - b0);
      if (!R || A < R.A) {
        const ca = (a0 + a1) / 2,
          cb = (b0 + b1) / 2,
          lg = a1 - a0 >= b1 - b0;
        // smer dlhsej osi: (sin a, cos a)
        R = { A, x: ca * ux - cb * uz, z: ca * uz + cb * ux, a: lg ? Math.atan2(ux, uz) : Math.atan2(-uz, ux), L: Math.max(a1 - a0, b1 - b0), W: Math.min(a1 - a0, b1 - b0) };
      }
    }
    if (lz === "pitch") {
      const sp = (t.sport || "").split(";"),
        k = sp.length > 1 ? 5 : t.sport ? SPORT[sp[0]] : 5;
      // len obdlznikove plochy rozumnej velkosti; nepravidelny obrys sa nekresli
      if (k && R && R.W > 6 && R.L > 11 && R.A < 13000 && Math.abs(area(g)) > R.A * 0.78) pitches.push([k, D1(R.x), D1(R.z), +R.a.toFixed(3), D1(R.L), D1(R.W), /asphalt|concrete|tartan|acrylic/.test(t.surface || "") ? 1 : 0]);
    } else {
      const [x, z] = R ? [R.x, R.z] : g[0];
      objs[lz === "playground" ? "playground" : "fitness"].push(D1(x), D1(z), R ? +R.a.toFixed(2) : 0);
    }
  } else if (e.type === "node" && objs[t.amenity]) {
    sq.add(e.type + e.id);
    let [x, z] = pt(e);
    const f = face(x, z),
      k = t.amenity;
    if (PLAZA.some((o) => inside([...o, o[0]], x, z)) && k !== "fountain") continue;
    if (f && f.d < f.w.w / 2 + 0.5 && k !== "fountain" && k !== "fuel") {
      // stoji na chodniku: odsun k okraju
      const l = Math.hypot(x - f.px, z - f.pz) || 1,
        m = f.w.w / 2 + 0.55;
      if (f.d < 0.05) continue;
      x = f.px + ((x - f.px) / l) * m;
      z = f.pz + ((z - f.pz) / l) * m;
    }
    objs[k].push(D1(x), D1(z), f ? +Math.atan2(f.px - x, f.pz - z).toFixed(2) : 0);
  }
}
log("ihriska", pitches.length, "mobiliar", JSON.stringify(Object.fromEntries(Object.entries(objs).map(([k, v]) => [k, v.length / 3]))));
// ---------- parkoviska: obrys s povrchom a jednotlive miesta na statie (pozdlz uliciek medzi autami a pozdlz okrajov)
const parks = [[0, ...PLAZA[0].flat()], [1, ...PLAZA[2].flat()]],
  bays = [];
{
  const C = 16,
    kk = (a, c) => a * 100003 + c,
    OB = new Map(),
    BY = new Map(),
    put = (m, x0, z0, x1, z1, v) => {
      for (let a = Math.floor(x0 / C); a <= Math.floor(x1 / C); a++)
        for (let c = Math.floor(z0 / C); c <= Math.floor(z1 / C); c++) {
          const k = kk(a, c);
          m.has(k) ? m.get(k).push(v) : m.set(k, [v]);
        }
    },
    get = (m, x, z) => m.get(kk(Math.floor(x / C), Math.floor(z / C))) || [];
  for (const q of outB) {
    if (q.m > 2.2) continue;
    const r = [];
    for (let i = 0; i < q.p[0].length; i += 2) r.push([q.p[0][i] / 20, q.p[0][i + 1] / 20]);
    const xs = r.map((v) => v[0]),
      zs = r.map((v) => v[1]);
    put(OB, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), r);
  }
  const PT = [];
  for (let i = 0; i < trees.length; i += 2) PT.push([trees[i], trees[i + 1], 1.5]);
  for (const c of cars) PT.push([c[0], c[1], 2.6]);
  for (const k of ["recycling", "parcel_locker", "waste_basket", "bench", "bicycle_parking", "fuel"]) for (let i = 0; i < objs[k].length; i += 3) PT.push([objs[k][i], objs[k][i + 1], k === "recycling" ? 3 : k === "fuel" ? 6 : 1.4]);
  const TR = new Map();
  for (const p of PT) put(TR, p[0] - 6, p[1] - 6, p[0] + 6, p[1] + 6, p);
  const pts = (x, z, a, hl, hw) => {
      const s = Math.sin(a),
        c = Math.cos(a);
      return [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [x + s * hl * i + c * hw * j, z + c * hl * i - s * hw * j]));
    },
    isIn = (b, x, z, e) => {
      const dx = x - b[0],
        dz = z - b[1],
        s = Math.sin(b[2]),
        c = Math.cos(b[2]);
      return Math.abs(dx * s + dz * c) < (b[3] ? 2.8 : 2.45) - e && Math.abs(dx * c - dz * s) < (b[3] ? 1.05 : 1.25) - e;
    };
  let nl = 0;
  for (const e of land) {
    const t = e.tags || {};
    if (t.amenity !== "parking" || /underground|multi-storey|rooftop|sheds|carports|garage_boxes/.test(t.parking || "")) continue;
    const R = rings(e);
    if (!R) continue;
    for (const r of R.outer) {
      const A = Math.abs(area(r));
      if (A < 14 || PLAZA.some((o) => inside([...o, o[0]], r[0][0], r[0][1]))) continue;
      const s = t.surface || "",
        kd = /gravel|dirt|ground|compacted|unpaved|earth|pebble|grass$/.test(s) ? 2 : /paving|sett|cobble|paver/.test(s) ? 1 : 0,
        g = r.at(-1)[0] === r[0][0] && r.at(-1)[1] === r[0][1] ? r.slice(0, -1) : r,
        ed = g.map((p, i) => {
          const q = g[(i + 1) % g.length],
            l = Math.hypot(q[0] - p[0], q[1] - p[1]);
          return { p, q, l, ux: (q[0] - p[0]) / l, uz: (q[1] - p[1]) / l };
        }),
        lg = ed.reduce((a, c) => (c.l > a.l ? c : a)),
        ex = g.map((p) => p[0] * lg.ux + p[1] * lg.uz),
        par = A / (Math.max(...ex) - Math.min(...ex)) < 3.8 ? 1 : 0,
        off = par ? 1.05 : 2.55,
        st = par ? 5.9 : 2.55,
        cx = g.reduce((a, p) => a + p[0], 0) / g.length,
        cz = g.reduce((a, p) => a + p[1], 0) / g.length;
      parks.push([kd, ...g.flat().map(D1)]);
      nl++;
      const row = (x, z, ux, uz, l, nx, nz) => {
        const n = Math.floor((l + 0.25) / st),
          s0 = (l - n * st) / 2 + st / 2;
        for (let i = 0; i < n; i++) {
          const bx = x + ux * (s0 + i * st) + nx,
            bz = z + uz * (s0 + i * st) + nz,
            a = par ? Math.atan2(ux, uz) : Math.atan2(nx, nz),
            B = [bx, bz, a, par],
            foot = pts(bx, bz, a, 2.2, 0.82),
            full = pts(bx, bz, a, par ? 2.7 : 2.4, par ? 0.95 : 1.15);
          if (!foot.every(([u, v]) => inside(r, u, v))) continue;
          if (foot.some(([u, v]) => roadsAt(u, v).some((q) => !q.w.tu && !q.w.br && onSeg(q, u, v).d < q.w.w / 2 - 0.05))) continue;
          if (foot.some(([u, v]) => get(OB, u, v).some((o) => inside([...o, o[0]], u, v)))) continue;
          if (get(TR, bx, bz).some((q) => Math.abs((q[0] - bx) * Math.sin(a) + (q[1] - bz) * Math.cos(a)) < 2.2 + q[2] * 0.6 && Math.abs((q[0] - bx) * Math.cos(a) - (q[1] - bz) * Math.sin(a)) < 0.6 + q[2])) continue;
          if (get(BY, bx, bz).some((o) => full.some(([u, v]) => isIn(o, u, v, 0.08)) || pts(o[0], o[1], o[2], 2.4, 1.1).some(([u, v]) => isIn(B, u, v, 0.08)))) continue;
          put(BY, bx - 3, bz - 3, bx + 3, bz + 3, B);
          let q = a % (Math.PI * 2);
          if (q < 0) q += Math.PI * 2;
          bays.push(Math.round(bx * 10), Math.round(bz * 10), Math.round(q * 100) * 4 + (kd === 2 ? 2 : 0) + par);
        }
      };
      if (!par) {
        const seen = new Set(),
          rad = Math.max(...g.map((p) => Math.hypot(p[0] - cx, p[1] - cz)));
        for (let u = -rad; u <= rad; u += 6)
          for (let v = -rad; v <= rad; v += 6)
            for (const q of roadsAt(cx + u, cz + v)) {
              if (seen.has(q) || q.w.w < 3.4 || q.w.c < 5 || q.w.tu || q.w.br || q.l < 3) continue;
              seen.add(q);
              if (![0.2, 0.5, 0.8].some((f) => inside(r, q.ax + q.ux * q.l * f, q.az + q.uz * q.l * f))) continue;
              const o = q.w.w / 2 + 0.1 + off;
              for (const sd of [-1, 1]) row(q.ax, q.az, q.ux, q.uz, q.l, -q.uz * o * sd, q.ux * o * sd);
            }
      }
      for (const q of [...ed].sort((a, c) => c.l - a.l)) {
        if (q.l < (par ? 5.6 : 2.3)) break;
        const mx = (q.p[0] + q.q[0]) / 2 - q.uz * 0.4,
          mz = (q.p[1] + q.q[1]) / 2 + q.ux * 0.4,
          sd = inside(r, mx, mz) ? 1 : -1;
        row(q.p[0], q.p[1], q.ux, q.uz, q.l, -q.uz * off * sd, q.ux * off * sd);
      }
    }
  }
  log("parkoviska", nl, "miest", bays.length / 3);
}
// ---------- zapis
// subor moze na chvilu drzat antivirus alebo spustena hra
const save = (f, d) => {
  for (let i = 0; ; i++)
    try {
      return fs.writeFileSync(f, d);
    } catch (e) {
      if (i > 24) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
    }
};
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
save("public/world/heights.bin", U);
const mW = (W - 1) / 2,
  mH = (H - 1) / 2,
  m2 = new Uint8Array(mW * mH);
for (let j = 0; j < mH; j++)
  for (let i = 0; i < mW; i++) {
    const k = 2 * j * W + 2 * i,
      a = [M[k], M[k + 1], M[k + W], M[k + W + 1]];
    m2[j * mW + i] = a.includes(8) ? 8 : a.includes(7) ? 7 : a[0];
  }
save("public/world/mask.bin", m2);
const rnd20 = (v) => Math.round(v * 20);
save(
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
    cuts,
    pitches,
    objs,
    parks,
    bays,
    ponds: outPonds,
    fences,
    // skoky priamo na polnych cestach sa vyberaju dalej (ostatne tak ostanu na svojom mieste), ale do hry nejdu: na ceste len zbytocne odrazali
    ramps: ramps.filter((q) => !q.rd).map((q) => [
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
    cars,
    offices,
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
save(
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
      b.y ?? 0,
      ...(b.x.some(Boolean) ? b.x : []),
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
