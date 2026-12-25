import * as THREE from "three";
import { PRESETS, guess } from "./quality.js";
import { World } from "./world.js";
import { Terrain, PROVIDERS } from "./terrain.js";
import { City } from "./city.js";
import { Roads } from "./roads.js";
import { Sky, WEATHER } from "./sky.js";
import { makePost } from "./post.js";
import { Nature } from "./nature.js";
import { Props } from "./props.js";
import { MIESTA } from "./places.js";
import { Person } from "./person.js";
import { carModel, Car, Bike, bikeModel, CARS } from "./vehicles.js";
import { G, facades } from "./materials.js";
import { Sound } from "./audio.js";
import { Path, drivable, AICar, AIMoto, Traffic, Peds } from "./path.js";
import { Moto, motoModel } from "./moto.js";
import { Dust } from "./fx.js";
import { GMap } from "./map.js";
import { Net } from "./net.js";
import { GoogleWorld } from "./google.js";
import { UI, fmt } from "./ui.js";
const V3 = THREE.Vector3,
  g = (window.game = {
    THREE,
    err: [],
    fps: 0,
    state: "load",
    view: "tour",
    Person,
    carModel,
    Car,
    Bike,
    bikeModel,
    Moto,
    motoModel,
    Path,
  });
addEventListener("error", (e) => g.err.push(e.message));
addEventListener("unhandledrejection", (e) =>
  g.err.push(String(e.reason?.message || e.reason)),
);
g.save = {
  name: "Hráč",
  sex: "m",
  car: "handlovka",
  color: 0x7a1420,
  spz: "PD 001PD",
  q: "auto",
  prov: "esri",
  gkey: "",
  vol: 0.7,
  best: {},
  found: [],
};
try {
  Object.assign(g.save, JSON.parse(localStorage.getItem("prievidza") || "{}"));
} catch {}
g.store = () => {
  try {
    localStorage.setItem("prievidza", JSON.stringify(g.save));
  } catch {}
};
const canvas = document.getElementById("c"),
  r = (g.r = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
    stencil: false,
  }));
r.shadowMap.enabled = true;
r.shadowMap.type = THREE.PCFShadowMap;
r.info.autoReset = false;
const [auto, gpu] = guess(r.getContext());
g.auto = auto;
g.gpu = gpu;
g.lvl = PRESETS[g.save.q] ? g.save.q : auto;
const q = (g.q = { ...PRESETS[g.lvl] }),
  scene = (g.scene = new THREE.Scene()),
  cam = (g.cam = new THREE.PerspectiveCamera(62, 1, 0.25, 24000));
scene.add(cam);
g.snd = new Sound();
g.snd.vol = g.save.vol;
const ui = (g.ui = new UI(g));
g.toast = (...a) => ui.toast(...a);
g.chat = (n, x) => ui.chat(n, x);
ui.load(0.05, "Načítavam kopce, cesty a domy");
const w = (g.w = await new World().load((p) =>
  ui.load(0.05 + p * 0.5, "Načítavam kopce, cesty a domy"),
));
// skokov na mape uz je menej ako v starsej verzii
if (g.save.jumps) g.save.jumps = g.save.jumps.filter((i) => i < w.ramps.length);
ui.load(0.6, "Maľujem fasády");
const fm = await facades();
ui.load(0.75, "Sadím stromy");
g.terrain = new Terrain(scene, w, q);
g.terrain.provider = PROVIDERS[g.save.prov] ? g.save.prov : "esri";
g.city = new City(scene, w, q, fm);
g.roads = new Roads(scene, w, q);
g.sky = new Sky(scene, r, q);
await new Promise((f) => setTimeout(f, 20));
g.nature = new Nature(scene, r, w, q);
g.props = new Props(scene, w, q);
g.dust = new Dust(scene);
g.nature.ground = (x, z, o) => g.terrain.color(x, z, o);
g.props.ground = g.nature.ground;
g.nature.crown = (x, z) => g.terrain.crown(x, z);
g.post = makePost(r, scene, cam, q);
ui.load(0.9, "Štartujem auto");
g.map = new GMap(g);
g.net = new Net(g);
g.google = new GoogleWorld(g);
g.traffic = new Traffic(g);
g.peds = new Peds(g);
fetch("/ip")
  .then((x) =>
    x.ok && /json/.test(x.headers.get("content-type")) ? x.json() : null,
  )
  .then((x) => {
    g.ips = x?.map((i) => i + ":" + (location.port || 80));
  })
  .catch(() => {});
// ---- zoznamy
{
  const T = {};
  for (const rd of w.roads) {
    if (!rd.name || rd.c > 10 || rd.c < 2) continue;
    const i = rd.n >> 1,
      x = rd.p[i * 2],
      z = rd.p[i * 2 + 1],
      p = w.places
        .filter((p) => /town|village/.test(p.k) || /Lehôtka|Hradec/.test(p.n))
        .reduce(
          (a, b) =>
            Math.hypot(b.x - x, b.z - z) * (b.n === "Prievidza" ? 0.62 : 1) <
            a[1]
              ? [
                  b,
                  Math.hypot(b.x - x, b.z - z) *
                    (b.n === "Prievidza" ? 0.62 : 1),
                ]
              : a,
          [null, 1e9],
        )[0].n,
      M = (T[p] ||= new Map()),
      e = M.get(rd.name);
    if (e) {
      e.len += rd.len;
      e.rs.push(rd);
      if (rd.len > e.ml) Object.assign(e, { ml: rd.len, r: rd });
    } else
      M.set(rd.name, { n: rd.name, len: rd.len, ml: rd.len, r: rd, rs: [rd] });
  }
  for (const p of w.places)
    if (p.k === "village" && !T[p.n]) {
      const e = w.nearest(p.x, p.z, 400, (r) => r.c <= 7);
      if (e)
        T[p.n] = new Map([
          ["Stred obce", { n: "Stred obce", len: e.r.len, r: e.r }],
        ]);
    }
  const order = ["Prievidza", "Bojnice", "Sebedražie", "Koš", "Cigeľ"];
  g.streets = { "Známe miesta": MIESTA.map(([n, x, z, a]) => ({ n, len: 0, at: [x, z, a / 57.2958] })) };
  for (const k of [
    ...order,
    ...Object.keys(T)
      .filter((k) => !order.includes(k))
      .sort((a, b) => a.localeCompare(b, "sk")),
  ])
    if (T[k])
      g.streets[k] = [...T[k].values()].sort((a, b) =>
        a.n.localeCompare(b.n, "sk"),
      );
}
g.sights = [
  ...new Map(
    w.pois
      .filter((p) =>
        /castle|attraction|museum|viewpoint|zoo|memorial|manor|ruins|theme_park|gallery/.test(
          p.k,
        ),
      )
      .map((p) => [p.n, p]),
  ).values(),
];
const RD = [
  [
    "zamok",
    "Námestie – Bojnický zámok",
    "Krátky šprint z centra Prievidze pod zámok",
    [
      [18.6235, 48.7718],
      [18.5822, 48.78],
    ],
  ],
  [
    "cigel",
    "Banícka cesta na Cigeľ",
    "Z mesta cez Sebedražie do kopcov",
    [
      [18.6235, 48.7705],
      [18.6241, 48.7297],
      [18.6409, 48.7144],
    ],
  ],
  [
    "kos",
    "Cez Koš do Novák",
    "Rýchle rovinky a ostré odbočky",
    [
      [18.6235, 48.7705],
      [18.5998, 48.73834],
      [18.5408, 48.7164],
    ],
  ],
  [
    "mesto",
    "Mestský okruh",
    "Košovská, Bojnická, Necpaly a späť Mariánskou",
    [
      [18.6235, 48.7718],
      [18.60612, 48.77588],
      [18.63612, 48.781],
      [18.64083, 48.77562],
      [18.6239, 48.7704],
    ],
  ],
  [
    "velka",
    "Veľká hornonitrianska",
    "Bojnice, Opatovce, Koš, Sebedražie a cieľ na Cigli",
    [
      [18.6235, 48.7718],
      [18.5822, 48.78],
      [18.5705, 48.7654],
      [18.601, 48.7376],
      [18.6241, 48.7297],
      [18.6409, 48.7144],
    ],
  ],
  [
    "kanianka",
    "Bojnice – Kanianka",
    "Zvlnená cesta na sever kraja",
    [
      [18.5822, 48.78],
      [18.5833, 48.8167],
    ],
  ],
];
const spurs = (o) => {
  const t = [],
    eq = (a, b) => a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.3;
  for (const p of o) {
    if (eq(t.at(-1), p)) continue;
    if (eq(t.at(-2), p)) {
      t.pop();
      continue;
    }
    t.push(p);
  }
  return t;
}; // odbocky tam a spat po tej istej ceste nepatria do trate
g.races = RD.map(([id, n, d, P]) => ({
  id,
  n,
  d,
  P,
  path() {
    if (this.p) return this.p;
    const P = this.P;
    let o = [];
    const used = new Set();
    for (let i = 0; i + 1 < P.length; i++) {
      const [a, b] = [w.xz(...P[i]), w.xz(...P[i + 1])],
        t = w.route(...a, ...b, used);
      if (t) o = o.concat(t.pts);
    }
    return (this.p = new Path(spurs(o), 8.5));
  },
}));
// motokros na zjazdovke: hore popri vleku, dolu po hlavnej zjazdovke, dve kola
{
  const Q = w.pistes || [],
    L = w.lifts?.[0],
    pts = (p) => {
      const o = [];
      for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]);
      return o;
    },
    hi = (p) => w.h(p[0], p[1]);
  if (Q.length >= 4 && L) {
    const S_ = Q.map(pts).map((p) =>
        hi(p[0]) > hi(p.at(-1)) ? p : p.reverse(),
      ),
      top = S_.reduce((a, b) => (hi(b[0]) > hi(a[0]) ? b : a)),
      end = (p) => p.at(-1),
      nx = (p) =>
        S_.filter(
          (q) =>
            q !== p &&
            Math.hypot(q[0][0] - end(p)[0], q[0][1] - end(p)[1]) < 30,
        )[0],
      a1 = top,
      a2 = nx(a1),
      rest = S_.filter((q) => q !== a1 && q !== a2),
      b1 =
        rest.find((q) =>
          rest.some(
            (r) =>
              r !== q &&
              Math.hypot(r[0][0] - end(q)[0], r[0][1] - end(q)[1]) < 30,
          ),
        ) || rest[0],
      b2 = rest.find((q) => q !== b1);
    const sh = (p, d) =>
      p.map((q, i) => {
        const a = p[Math.max(0, i - 1)],
          b = p[Math.min(p.length - 1, i + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [
          q[0] - ((b[1] - a[1]) / l) * d,
          q[1] + ((b[0] - a[0]) / l) * d,
          9,
        ];
      });
    if (a2 && b2) {
      const up = sh([...a1, ...a2].reverse(), 5),
        dn = sh([...b1, ...b2], 5),
        lap = [...up, ...dn];
      g.races.push({
        id: "moto",
        moto: 1,
        n: "Motokros Ski Cigeľ",
        d: "Na motorke hore zjazdovkou popri vleku a dolu lúkou. Dve kolá.",
        path() {
          return (this.p ||= new Path(
            drivable([...lap, ...lap]).map(([x, z, b]) => {
              for (const l of w.lifts)
                for (let i = 0; i < l.p.length; i += 2) {
                  const dx = x - l.p[i],
                    dz = z - l.p[i + 1],
                    d = Math.hypot(dx, dz) || 1;
                  if (d < 5.5) {
                    x += (dx / d) * (5.5 - d);
                    z += (dz / d) * (5.5 - d);
                  }
                }
              return [x, z, b];
            }),
            6.5,
            3.6,
          ));
        },
      });
      w.track(g.races.at(-1).path());
      const e = a2.at(-1),
        t = a1[0];
      g.streets["Cigeľ"]?.unshift({
        n: "Zjazdovka Ski Cigeľ",
        len: 0,
        at: (() => {
          const a = Math.atan2(t[0] - e[0], t[1] - e[1]),
            q = [14, -14]
              .map((d) => [
                e[0] + Math.sin(a) * 12 + Math.cos(a) * d,
                e[1] + Math.cos(a) * 12 - Math.sin(a) * d,
              ])
              .sort(
                (u, v) =>
                  Math.hypot(v[0] - L.p[0], v[1] - L.p[1]) -
                  Math.hypot(u[0] - L.p[0], u[1] - L.p[1]),
              )[0];
          return [...q, a];
        })(),
      });
    }
  }
}
// ---- hrac
const P = (g.P = { mode: 0, p: new V3(), yaw: 0, vy: 0, sp: 0, air: false }),
  K = {},
  C = (g.C = { a: 0, p: 0.22, t: 9, m: 0, pos: new V3(), fov: 62 });
const veh = () => [null, P.bike, P.car, P.moto][P.mode];
g.pos = () => (P.fall ? P.fall.p : P.mode ? veh().p : P.p);
g.head = () => {
  if (P.mode === 2) {
    const f = P.car.fwd || new V3(0, 0, 1).applyQuaternion(P.car.q);
    return Math.atan2(f.x, f.z);
  }
  return P.mode ? veh().a : P.yaw;
};
g.me = () => ({
  name: g.save.name,
  sex: g.save.sex,
  car: g.save.car,
  color: g.save.color,
  spz: g.save.spz,
});
g.others = () =>
  [...g.net.o.values()]
    .filter((o) => o.pos)
    .map((o) => ({ x: o.pos[0], z: o.pos[2] }))
    .concat(
      (g.race?.opp || []).map((a) => ({ x: a.p.x, z: a.p.z, c: "#ff6a4d" })),
    );
const inScene = (o, v) => {
  if (o)
    v
      ? o.parent !== scene && scene.add(o)
      : o.parent === scene && scene.remove(o);
};
async function gear() {
  const s = g.save,
    k = [s.car, s.color, s.spz].join();
  if (P.ck !== k) {
    P.ck = k;
    const m = await carModel(s.car, s.color, s.spz),
      old = P.car;
    P.car = new Car(w, s.car, m);
    if (old) {
      inScene(old.o, false);
      P.car.p.copy(old.p);
      P.car.q.copy(old.q);
    }
    const L = (P.lights = new THREE.SpotLight(0xfff0d0, 0, 70, 0.55, 0.6, 1.3));
    P.ly = [m.userData.ly, CARS[s.car].L / 2];
  }
  if (P.sx !== s.sex) {
    P.sx = s.sex;
    if (P.person) P.person.root.removeFromParent();
    P.person = await Person.load(s.sex);
  }
  P.bike ||= new Bike(w, bikeModel(0x1d4f8f));
  P.moto ||= new Moto(w, motoModel(s.color));
  P.moto.o.userData.pm.color.set(s.color);
  g.dress = P.sx;
}
function setMode(m) {
  P.mode = m;
  const pr = P.person.root;
  pr.removeFromParent();
  pr.position.set(0, 0, 0);
  pr.quaternion.identity();
  if (m === 0) scene.add(pr);
  else if (m !== 2) {
    veh().o.add(pr);
    inScene(veh().o, true);
  } else inScene(P.car.o, true);
  const L = P.lights,
    h = m === 3 ? P.moto.o : P.car.o;
  if (L.parent !== h) h.add(L, L.target);
  L.position.set(0, m === 3 ? 1.05 : P.ly[0], m === 3 ? 0.7 : P.ly[1]);
  L.target.position.set(0, -0.6, 16);
  C.t = 0;
  C.snap = true;
}
const spot = (x, z, md = 400, f = (r) => r.c <= 7 && r.sf === 0 && !r.br) =>
  w.nearest(x, z, md, f) || w.nearest(x, z, 3000, (r) => r.c <= 8);
g.warp = (x, z, a, m) => {
  if (m === 2) P.car.place(x, z, a);
  else if (m) [0, P.bike, 0, P.moto][m].place(x, z, a);
  else {
    P.p.set(x, w.ground(x, z), z);
    P.yaw = a;
    P.vy = 0;
  }
  C.a = a;
};
const fade = async (f, quick) => {
  ui.fadeE.classList.add("on");
  await new Promise((s) => setTimeout(s, 480));
  await f();
  g.wait = true;
  const t0 = performance.now(),
    T = () => performance.now() - t0,
    pts = [];
  for (const [d, n] of [
    [0, 1],
    [40, 4],
    [110, 6],
    [230, 6],
  ])
    for (let i = 0; i < n; i++) pts.push([d, (i / n) * 6.283]);
  // prednacitanie: teren, cesty, domy, stromy, ploty aj trava su hotove skor, nez sa obraz ukaze
  let mx = 1,
    bar = 0;
  const left = () => {
    if (g.google?.t) return 0;
    const p = g.pos(),
      h = g.head();
    let t = 0;
    for (const [d, a] of pts)
      if (
        !g.terrain.near(
          p.x + Math.sin(h + a) * d,
          p.z + Math.cos(h + a) * d,
          d < 60 ? 18 : 17,
        )
      )
        t++;
    return (
      t * 3 +
      g.roads.pending +
      g.city.pending * 2 +
      (g.nature.pending || 0) +
      (g.props.pending || 0)
    );
  };
  await new Promise((s) => setTimeout(s, 250));
  for (;;) {
    const l = left();
    mx = Math.max(mx, l);
    bar = Math.max(bar, 1 - l / mx);
    if (T() > 600) ui.ld(bar);
    if (T() > (quick ? 2500 : 16000) || (T() > 700 && !l)) break;
    await new Promise((s) => setTimeout(s, 60));
  }
  ui.ld(null);
  g.wait = false;
  ui.fadeE.classList.remove("on");
};
g.play = async (mode, st) => {
  g.snd.start();
  await fade(async () => {
    P.fall = null;
    g.endRace();
    await gear();
    let r = st?.r,
      x,
      z,
      a;
    if (st?.at) [x, z, a] = st.at;
    else if (r) {
      const i = Math.max(0, (r.n >> 1) - 1);
      x = (r.p[i * 2] + r.p[i * 2 + 2]) / 2;
      z = (r.p[i * 2 + 1] + r.p[i * 2 + 3]) / 2;
      a = Math.atan2(
        r.p[i * 2 + 2] - r.p[i * 2],
        r.p[i * 2 + 3] - r.p[i * 2 + 1],
      );
    } else {
      const e = spot(-40 + Math.random() * 60, 120);
      x = e.x;
      z = e.z;
      a = Math.atan2(e.dx, e.dz);
      r = e.r;
    }
    const off = st?.at ? 0 : mode === 0 ? r.w / 2 - 0.7 : 1.4;
    inScene(P.car.o, false);
    inScene(P.bike.o, false);
    inScene(P.moto.o, false);
    g.warp(x - Math.cos(a) * off, z + Math.sin(a) * off, a, mode);
    setMode(mode);
    ui.close();
    ui.hud(true);
    hints();
    g.state = "play";
    g.traffic.clear();
    g.peds.clear();
  });
  if (st)
    g.toast(
      st.n,
      [
        "V: auto, X: motorka, B: bicykel",
        "Shift: šprint",
        "Shift: turbo, M: mapa a rýchly presun",
        "Shift: turbo, medzerník: šmyk",
      ][mode],
    );
};
g.tp = (x, z) =>
  fade(async () => {
    if (P.fall) fallEnd();
    const m = P.mode;
    let a = g.head(),
      o = { x, z };
    if (m === 2 || w.mask(x, z) === 4) {
      const e = spot(x, z);
      a = Math.atan2(e.dx, e.dz);
      o = { x: e.x - e.dz * 1.4, z: e.z + e.dx * 1.4 };
    } else w.collide(o, 1, w.h(x, z));
    g.warp(o.x, o.z, a, m);
    C.snap = true;
    g.traffic.clear();
    g.peds.clear();
    g.map.route = g.map.wp = null;
    const pl = w.place(o.x, o.z);
    g.toast(pl.n, "Si na mieste");
  });
g.resume = () => {
  ui.close();
  g.state = "play";
};
g.toMenu = () => {
  g.endRace();
  g.net.close();
  g.state = "menu";
  ui.hud(false);
  inScene(P.car?.o, false);
  inScene(P.bike?.o, false);
  inScene(P.moto?.o, false);
  P.person?.root.removeFromParent();
  g.traffic.clear();
  g.peds.clear();
  g.map.route = g.map.wp = null;
  ui.main();
};
g.showroom = async () => {
  await gear();
  if (g.view !== "garage") return;
  const e = spot(20, 60);
  P.car.place(e.x, e.z, Math.atan2(e.dx, e.dz));
  inScene(P.car.o, true);
  setMode(0);
  g.warp(
    e.x + e.dx * 0.4 - e.dz * 1.75,
    e.z + e.dz * 0.4 + e.dx * 1.75,
    Math.atan2(e.dx, e.dz) + 0.5,
    0,
  );
};
function hints() {
  const h = {
    0: [
      ["Beh", "Shift"],
      ["Skok", "Medzerník"],
      ["Nastúpiť", "E"],
      ["Auto", "V"],
      ["Motorka", "X"],
      ["Bicykel", "B"],
    ],
    1: [
      ["Šprint", "Shift"],
      ["Brzda", "Medzerník"],
      ["Výskok", "F"],
      ["Zosadnúť", "E"],
    ],
    2: [
      ["Turbo", "Shift"],
      ["Ručná brzda", "Medzerník"],
      ["Vystúpiť", "E"],
      ["Na cestu", "R"],
    ],
    3: [
      ["Turbo", "Shift"],
      ["Šmyk", "Medzerník"],
      ["Výskok", "F"],
      ["Wheelie", "W + Q"],
      ["Náklon a salto", "W / S vo vzduchu"],
      ["Otáčanie", "A / D vo vzduchu"],
      ["Zosadnúť", "E"],
      ["Na cestu", "R"],
    ],
  }[P.mode].concat([
    ["Mapa", "M"],
    ["Kamera", "C"],
    ["Pauza", "Esc"],
  ]);
  if (ui.h)
    ui.e.keys.innerHTML = h
      .map(([a, b]) => `<div>${a}<kbd>${b}</kbd></div>`)
      .join("");
}
const side = (o, a, d) => {
  const c = { x: o.x + Math.cos(a) * d, z: o.z - Math.sin(a) * d };
  w.collide(c, 0.4, o.y);
  return c;
};
function act(c) {
  if (P.fall && /Key[EBVXR]/.test(c)) {
    if (P.fall.t > 0.7) fallEnd();
    return;
  }
  if (c === "KeyE") {
    if (g.race) return;
    if (P.mode === 0) {
      const [d, m] = [
        [P.bike, 1],
        [P.car, 2],
        [P.moto, 3],
      ]
        .map(([q, m]) => [q.o.parent === scene ? P.p.distanceTo(q.p) : 99, m])
        .sort((a, b) => a[0] - b[0])[0];
      if (d > 4)
        return g.toast(
          "Nablízku nič nestojí",
          "V privolá auto, X motorku, B bicykel",
        );
      setMode(m);
      C.a = g.head();
    } else {
      if (Math.abs(veh().speed) > 4) return g.toast("Najprv zastav");
      const a = g.head(),
        s = side(g.pos(), a, P.mode === 2 ? 1.7 : 0.8);
      P.p.set(s.x, w.ground(s.x, s.z), s.z);
      P.yaw = a;
      setMode(0);
    }
    hints();
  } else if (c === "KeyB" || c === "KeyV" || c === "KeyX") {
    if (g.race) return;
    const m = c === "KeyV" ? 2 : c === "KeyX" ? 3 : 1;
    if (m === P.mode) return;
    if (P.mode) {
      if (Math.abs(veh().speed) > 6) return g.toast("Najprv zastav");
      const q = g.pos(),
        h = g.head();
      inScene(veh().o, false);
      P.p.set(q.x, w.ground(q.x, q.z, q.y + 0.5), q.z);
      P.yaw = h;
    }
    if (m === 2) {
      const e = spot(P.p.x, P.p.z, 80);
      const a = Math.atan2(e.dx, e.dz);
      g.warp(e.x - e.dz * 1.4, e.z + e.dx * 1.4, a, 2);
    } else g.warp(P.p.x, P.p.z, P.yaw, m);
    setMode(m);
    hints();
  } else if (c === "KeyR" && P.mode) {
    if (g.race) {
      const a = g.race.path.at(g.race.s);
      g.warp(a.x, a.z, Math.atan2(a.dx, a.dz), P.mode);
    } else {
      const p = g.pos(),
        e = spot(p.x, p.z),
        h = g.head(),
        a = Math.atan2(e.dx, e.dz),
        f = Math.cos(a - h) < 0 ? Math.PI : 0;
      g.warp(e.x, e.z, a + f, P.mode);
    }
    C.snap = true;
  } else if (c === "KeyC") C.m = (C.m + 1) % 3;
  else if (c === "KeyM") ui.map();
  else if (c === "KeyH" && P.mode === 2) g.snd.horn();
  else if (c === "KeyN") {
    g.sky.time = (g.sky.time + 3) % 24;
    g.toast(
      `${Math.floor(g.sky.time)}:${String(Math.floor((g.sky.time % 1) * 60)).padStart(2, "0")}`,
    );
  } else if (c === "KeyT") {
    const k = Object.keys(WEATHER);
    g.sky.weather = k[(k.indexOf(g.sky.weather) + 1) % k.length];
    g.toast(WEATHER[g.sky.weather].n);
  } else if (c === "Enter" && g.net.ws) ui.say();
}
addEventListener("keydown", (e) => {
  if (
    e.code === "Escape" &&
    !ui.mp &&
    g.state !== "play" &&
    ui.page !== "pause" &&
    ui.esc()
  )
    return;
  if (/INPUT|SELECT/.test(e.target.tagName)) return;
  if (e.code === "Escape") {
    if (ui.mp) ui.map();
    else if (g.state === "play") ui.pause();
    else if (g.state === "pause" && ui.page === "pause") g.resume();
    return;
  }
  if (g.state !== "play") return;
  if (/Arrow|Space|Tab/.test(e.code)) e.preventDefault();
  if (!e.repeat && !(ui.mp && e.code !== "KeyM")) act(e.code);
  K[e.code] = 1;
});
addEventListener("keyup", (e) => {
  K[e.code] = 0;
});
addEventListener("blur", () => {
  for (const k in K) K[k] = 0;
});
canvas.addEventListener("click", () => {
  if (g.state === "play") canvas.requestPointerLock?.()?.catch?.(() => {});
});
document.addEventListener("pointerlockchange", () => {
  C.lk = performance.now();
  if (
    !document.pointerLockElement &&
    g.state === "play" &&
    !ui.mp &&
    !document.querySelector(".chat input")
  )
    ui.pause();
});
addEventListener("mousemove", (e) => {
  if (g.state !== "play" || !(document.pointerLockElement || e.buttons)) return;
  // Windows obcas posle jediny vymysleny velky pohyb mysi (aj hned po zachyteni kurzora) a pohlad by skocil inam. Skutocny rychly pohyb sa rozbieha postupne a pokracuje rovnakym smerom
  const X = e.movementX,
    Y = e.movementY,
    d = Math.hypot(X, Y),
    now = performance.now(),
    q = (C.mv = (C.mv || 0) * Math.exp((C.mt - now) / 120 || 0)),
    b = C.bad;
  C.mt = now;
  if (now - C.lk < 90 && d > 40) return;
  if (d > 160 && d > 5 * q + 60) {
    if (!(b && now - b[2] < 150 && b[0] * X + b[1] * Y > 0)) {
      C.bad = [X, Y, now];
      return;
    }
  }
  C.bad = null;
  C.mv = Math.max(q, d);
  C.a -= X * 0.0026;
  C.p = Math.max(-0.55, Math.min(1.25, C.p + Y * 0.0022));
  C.t = 2.2;
  C.f = 0;
});
g.input = () => {
  const o = {
      thr: K.KeyW || K.ArrowUp ? 1 : 0,
      brk: K.KeyS || K.ArrowDown ? 1 : 0,
      steer: (K.KeyA || K.ArrowLeft ? 1 : 0) - (K.KeyD || K.ArrowRight ? 1 : 0),
      hand: !!K.Space,
      jump: !!K.KeyF,
      wheel: !!K.KeyQ,
      run: !!(K.ShiftLeft || K.ShiftRight),
    },
    gp = navigator.getGamepads?.()[0];
  if (gp) {
    if (Math.abs(gp.axes[0]) > 0.12) o.steer = -gp.axes[0];
    if (Math.abs(gp.axes[1]) > 0.2) o.lean = gp.axes[1];
    if (gp.axes[1] > 0.6) o.wheel = true;
    o.thr = Math.max(o.thr, gp.buttons[7]?.value || 0);
    o.brk = Math.max(o.brk, gp.buttons[6]?.value || 0);
    o.hand ||= gp.buttons[0]?.pressed;
    o.jump ||= gp.buttons[2]?.pressed;
    o.run ||= gp.buttons[5]?.pressed;
  }
  return g.bot || o;
};
// ---- preteky
const gate = (c) => {
  const o = new THREE.Group(),
    m = new THREE.MeshBasicMaterial({ color: c }),
    pm = new THREE.MeshLambertMaterial({ color: 0xe9eef0 });
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 5.4, 8),
      pm,
    );
    p.position.set(s * 5.4, 2.7, 0);
    o.add(p);
  }
  const b = new THREE.Mesh(new THREE.BoxGeometry(10.9, 0.85, 0.16), m);
  b.position.y = 5.1;
  o.add(b);
  return o;
};
g.endRace = () => {
  const R = g.race;
  if (!R) return;
  for (const a of R.opp) scene.remove(a.o);
  for (const x of R.gates) scene.remove(x);
  g.race = null;
  if (ui.h) {
    ui.e.race.innerHTML = "";
    ui.e.big.textContent = "";
  }
  g.map.route = null;
};
g.startRace = async (i, net) => {
  g.snd.start();
  P.fall = null;
  const D = g.races[i];
  await fade(async () => {
    g.endRace();
    await gear();
    ui.close();
    g.traffic.clear();
    g.peds.clear();
    const path = D.path(),
      opp = [],
      mt = D.moto ? 3 : 2;
    if (!net && D.moto)
      for (let k = 0; k < 3; k++) {
        const a = new AIMoto(
          w,
          motoModel([0x1d4f8f, 0xd9a31e, 0x1f4a35][k]),
          await Person.load(k === 1 ? "f" : "m"),
          path,
          8 + k * 5,
          k & 1 ? 1.7 : -1.7,
        );
        a.n = ["Marek", "Zuzana", "Ondrej"][k];
        a.sk = 0.84 + k * 0.05;
        a.mx = 23 + k * 1.5;
        a.acc = 6;
        scene.add(a.o);
        opp.push(a);
      }
    else if (!net)
      for (let k = 0; k < 4; k++) {
        const kd = ["vtacnik", "handlovka", "vtacnik", "handlovka"][k],
          a = new AICar(
            w,
            await carModel(
              kd,
              [0x1d4f8f, 0xd9a31e, 0xe9e9e4, 0x1f4a35][k],
              "PD 0" + (k + 2) + "PD",
              true,
            ),
            kd,
            path,
            11 + k * 7,
            k & 1 ? 1.5 : -1.5,
          );
        a.n = ["Marek", "Zuzana", "Ondrej", "Lucia"][k];
        const pw = CARS[g.save.car].kw;
        a.sk = (pw < 200 ? 0.74 : pw < 500 ? 0.92 : 1.02) + k * 0.035;
        a.mx = pw < 200 ? 47 : pw < 500 ? 66 : 82;
        a.acc = pw < 200 ? 5 : pw < 500 ? 7.5 : 10;
        scene.add(a.o);
        opp.push(a);
      }
    const cps = [];
    for (let s = 220; s < path.len - 150; s += 260) cps.push(s);
    cps.push(path.len - 34);
    const gates = [gate(0xffb02e), gate(0xffffff)];
    scene.add(...gates);
    g.race = {
      i,
      D,
      path,
      opp,
      cps,
      gates,
      nx: 0,
      t: 0,
      cd: 4.2,
      s: 4,
      fin: [],
      net,
    };
    g.map.route = { pts: path.p, len: path.len };
    for (const o of [P.bike, P.car, P.moto]) inScene(o.o, false);
    const a = path.at(4),
      lt = net ? ((g.net.id % 3) - 1) * 2.2 : D.moto ? 0 : -1.5;
    g.warp(a.x - a.dz * lt, a.z + a.dx * lt, Math.atan2(a.dx, a.dz), mt);
    setMode(mt);
    veh().nit = 1;
    ui.hud(true);
    hints();
    gates_();
    g.state = "play";
  }, net);
};
g.netRace = (m) => {
  g.toast(m.n + " spúšťa preteky");
  g.startRace(m.i, true);
};
function gates_() {
  const R = g.race;
  R.gates.forEach((o, k) => {
    const s = R.cps[R.nx + k];
    o.visible = s != null;
    if (s == null) return;
    const a = R.path.at(s);
    o.position.set(a.x, w.ground(a.x, a.z), a.z);
    o.rotation.y = Math.atan2(a.dx, a.dz);
  });
}
function raceTick(dt) {
  const R = g.race,
    e = ui.e;
  if (R.done) {
    for (const a of R.opp)
      a.drive(dt, a.s > R.path.len - 12 ? 0 : a.path.at(a.s).v * a.sk);
    return;
  }
  if (g.wait && !R.net && R.cd > 0) return;
  if (R.cd > 0) {
    const b = Math.ceil(R.cd - 1);
    R.cd -= dt;
    const n = Math.ceil(R.cd - 1);
    if (n !== b) g.snd.beep(n > 0 ? 440 : 880, n > 0 ? 0.2 : 0.6, 0.2);
    e.big.textContent = R.cd > 1 ? (n > 3 ? "" : n) : "ŠTART";
  } else e.big.textContent = "";
  const go = R.cd <= 1;
  if (go) R.t += dt;
  const c = veh(),
    n = R.path.near(c.p.x, c.p.z, R.s);
  if (n.d < 45) R.s = n.s;
  const cs = R.cps[R.nx],
    cp = R.path.at(cs);
  if (Math.hypot(cp.x - c.p.x, cp.z - c.p.z) < 10 + Math.abs(c.speed) * 0.12) {
    R.nx++;
    g.snd.beep(740, 0.12, 0.12);
    gates_();
    if (R.nx >= R.cps.length) return finish();
  }
  for (const a of R.opp) {
    let tv = 0;
    if (go) {
      const pv = a.path.at(a.s + 4 + a.v * 0.3).v,
        gap = a.s - R.s;
      tv =
        Math.min(a.mx, pv * a.sk) * (gap > 90 ? 0.86 : gap < -140 ? 1.12 : 1);
      for (const b of R.opp)
        if (
          b !== a &&
          b.s > a.s &&
          b.s - a.s < 9 &&
          Math.abs(b.lat - a.lat) < 1.8
        ) {
          a.tl = b.lat > 0 ? -1.5 : 1.5;
          tv = Math.min(tv, b.v + 1);
        }
      if (a.s > R.path.len - 34) {
        if (!a.fin) {
          a.fin = R.t;
          R.fin.push({ n: a.n, t: R.t });
        }
        a.tl = a.lat > 0 ? 3.6 : -3.6;
        tv = a.s > R.path.len - 9 ? 0 : 7;
      }
    }
    a.drive(dt, tv, a.acc);
    const h = a.fin ? 0 : a.touch(c);
    if (h > 1) g.snd.hit(h);
  }
  const pos =
    1 +
    R.opp.filter((a) => a.fin || a.s > R.s).length +
    (R.net
      ? [...g.net.o.values()].filter(
          (o) =>
            o.pos && R.path.near(o.pos[0], o.pos[2], o.rs || 0, 300).s > R.s,
        ).length
      : 0);
  R.pos = pos;
  const tot = 1 + R.opp.length + (R.net ? g.net.o.size : 0);
  e.race.innerHTML = `<b>${pos}. z ${tot}</b><span>${fmt(R.t)}</span><span>${n.d > 45 ? "Mimo trate, stlač R" : `Brána ${R.nx + 1} z ${R.cps.length}`}</span><div class="bar"><i style="width:${((R.s / R.path.len) * 100).toFixed(1)}%"></i></div>`;
}
function finish() {
  const R = g.race,
    D = R.D,
    b = g.save.best[D.id],
    rec = b == null || R.t < b;
  if (rec) {
    g.save.best[D.id] = R.t;
    g.store();
  }
  R.done = true;
  const rows = [...R.fin, { n: g.save.name, t: R.t, me: 1 }];
  for (const a of R.opp.filter((a) => !a.fin).sort((x, y) => y.s - x.s))
    rows.push({ n: a.n, t: null });
  g.snd.beep(523, 0.5, 0.2);
  g.snd.beep(784, 0.8, 0.2);
  setTimeout(() => {
    if (g.race === R)
      ui.result({
        i: R.i,
        n: D.n,
        pos: rows.findIndex((x) => x.me) + 1,
        total: rows.length,
        rows,
        rec,
        best: g.save.best[D.id],
      });
  }, 1300);
}
// ---- pad: jazdec vyleti z motorky, prevali sa a po chvili nasadne; po dlhom pade sa takto prevali aj chodec
const FP = new V3();
function fallStart(p, a, v, up, w0, veh_) {
  const R = P.person.root;
  R.removeFromParent();
  scene.add(R);
  P.fall = {
    t: 0,
    p: new V3(p.x, p.y + 0.15, p.z),
    a,
    vx: Math.sin(a) * v,
    vz: Math.cos(a) * v,
    vy: up,
    r: 0,
    w: w0,
    veh: veh_,
    n: 0,
  };
  g.snd.hit(5);
  C.t = 0;
}
function fallStep(dt) {
  const f = P.fall,
    R = P.person.root;
  f.t += dt;
  f.vy -= 11.5 * dt;
  const o = (P.fo ||= {});
  o.px = f.p.x;
  o.pz = f.p.z;
  o.x = f.p.x + f.vx * dt;
  o.z = f.p.z + f.vz * dt;
  if (w.collide(o, 0.35, f.p.y)) {
    f.vx *= 0.3;
    f.vz *= 0.3;
  }
  f.p.x = o.x;
  f.p.z = o.z;
  f.p.y += f.vy * dt;
  const y = w.ground(f.p.x, f.p.z, f.p.y + 0.8),
    sp = Math.hypot(f.vx, f.vz);
  if (f.p.y <= y) {
    f.p.y = y;
    if (f.vy < -3) {
      g.snd.hit(Math.min(4, -f.vy * 0.4));
      f.n++;
    }
    f.vy = f.vy < -2.5 ? -f.vy * 0.28 : 0;
    const k = Math.max(0, 1 - (dt * 9) / Math.max(0.5, sp));
    f.vx *= k;
    f.vz *= k;
    f.gnd = 1;
  }
  if (!f.gnd || sp > 2.2) f.r += f.w * dt;
  else {
    const T = Math.round((f.r - 1.571) / 6.283) * 6.283 + 1.571;
    f.r += (T - f.r) * Math.min(1, dt * 7);
  }
  const s = Math.abs(Math.sin(f.r / 2)),
    c = Math.cos(f.r);
  R.rotation.set(f.r, f.a, 0, "YXZ");
  FP.set(0, 0.85, 0).applyQuaternion(R.quaternion);
  R.position.set(
    f.p.x - FP.x,
    f.p.y +
      0.22 +
      (0.85 - 0.22) * Math.max(0, c) * (f.gnd ? 0.5 : 1) +
      (f.gnd ? 0 : 0.2) -
      FP.y,
    f.p.z - FP.z,
  );
  const q = Math.sin(f.t * 11) * Math.min(1, sp * 0.12);
  P.person.sit(
    {
      hip: [0, 0.93, 0],
      lean: 0.25 + 0.2 * q,
      feet: [
        [0.17, 0.12, 0.24 * q + 0.05],
        [-0.17, 0.12, -0.24 * q],
      ],
      hands: [
        [0.55, 1.42 + 0.25 * q, 0.18],
        [-0.55, 1.42 - 0.25 * q, 0.12],
      ],
      elbow: 0.4,
    },
    dt,
  );
  if ((f.t > 1.9 && sp < 1.2) || f.t > 3.6) fallEnd();
}
function fallEnd() {
  const f = P.fall;
  P.fall = null;
  const y = w.ground(f.p.x, f.p.z, f.p.y + 0.8);
  if (f.veh) {
    P.moto.place(f.p.x, f.p.z, f.a);
    P.moto.p.y = y;
    const t = C.a,
      k = C.p;
    setMode(3);
    C.snap = false;
    C.a = t;
    C.p = k;
  } else {
    P.p.set(f.p.x, y, f.p.z);
    P.yaw = f.a;
    P.vy = 0;
    P.sp = 0;
    P.air = false;
    const t = C.a;
    setMode(0);
    C.snap = false;
    C.a = t;
  }
}
// triky a objavene skoky
const TN = (n) => ["", "", "Dvojité ", "Trojité "][Math.min(3, n)];
function tricks(dt) {
  const V = veh(),
    p = g.pos();
  if (P.mode > 1 && !P.fall) {
    const q = w.ramp(p.x, p.z),
      up = P.mode === 3 ? V.air > 0 : !V.gnd;
    if (q && !up) {
      P.rp = q.id;
      P.rt = 0;
    }
    P.rt = (P.rt || 0) + dt;
    if (up) {
      P.at = (P.at || 0) + dt;
      if (P.at > 0.5 && P.rp != null && P.rt < 1.4) {
        const J = (g.save.jumps ||= []);
        if (!J.includes(P.rp)) {
          J.push(P.rp);
          g.store();
          g.toast("Objavený skok", J.length + " z " + w.ramps.length);
          g.snd.beep(740, 0.3, 0.12);
        }
        P.rp = null;
      }
    } else P.at = 0;
  }
  const wl = P.mode === 3 && V.wheelie;
  if (wl) {
    V.wheelie = null;
    V.nit = Math.min(1, V.nit + Math.min(0.4, wl.t * 0.08));
    g.toast("Wheelie", wl.t.toFixed(1).replace(".", ",") + " s, " + Math.round(wl.d) + " m, turbo doplnené");
    g.snd.beep(620, 0.25, 0.1);
  }
  const t = P.mode === 3 && V.trick;
  if (!t) return;
  V.trick = null;
  const o = [],
    f = Math.abs(t.f),
    s = Math.abs(t.s);
  if (f) {
    const a = TN(f) + "salto " + (t.f > 0 ? "vzad" : "vpred");
    o.push(a[0].toUpperCase() + a.slice(1));
  }
  if (s) o.push("Otočka " + s * 360 + "°");
  if (o.length) {
    V.nit = Math.min(1, V.nit + 0.35 * (f + s));
    g.toast(
      o.join(" + "),
      t.air.toFixed(1).replace(".", ",") + " s vo vzduchu, turbo doplnené",
    );
    g.snd.beep(620, 0.25, 0.1);
    setTimeout(() => g.snd.beep(930, 0.35, 0.12), 90);
  }
}
// ---- krok hry
function foot(dt, I) {
  const f = I.thr - I.brk,
    s = I.steer,
    mv = f || s,
    tv = mv ? (I.run ? 8.2 : 3) : 0;
  P.sp += (tv - P.sp) * Math.min(1, dt * 9);
  if (mv) {
    const a = C.a + Math.atan2(s, f),
      d = a - P.yaw;
    P.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 11);
  }
  const o = (P.o ||= {});
  o.px = P.p.x;
  o.pz = P.p.z;
  o.x = P.p.x + Math.sin(P.yaw) * P.sp * dt;
  o.z = P.p.z + Math.cos(P.yaw) * P.sp * dt;
  w.collide(o, 0.34, P.p.y);
  const cs = [...solids()];
  if (P.car.o.parent === scene) {
    const F = P.car.fwd || new V3(0, 0, 1),
      L = P.car.S.L;
    for (const k of [-0.3, 0, 0.3])
      cs.push([P.car.p.x + F.x * L * k, P.car.p.z + F.z * L * k, 0.82]);
  }
  for (const c of cs) {
    const x = o.x - c[0],
      z = o.z - c[1],
      d = Math.hypot(x, z),
      R = 0.3 + c[2];
    if (d < R && d > 1e-3) {
      o.x = c[0] + (x / d) * R;
      o.z = c[1] + (z / d) * R;
    }
  }
  P.p.x = o.x;
  P.p.z = o.z;
  const y = w.ground(o.x, o.z, P.p.y + 0.5);
  if (P.stun > 0) {
    P.stun -= dt;
    P.sp *= Math.exp(-dt * 9);
  } else if (!P.air && (I.hand || I.jump)) {
    P.vy = 4.9;
    P.air = true;
  }
  if (P.air || P.p.y > y + 0.35) {
    P.air = true;
    P.vy -= (P.vy > 0 ? 11.5 : 14.5) * dt;
    P.p.y += P.vy * dt;
    if (P.p.y <= y) {
      const vi = P.vy;
      P.p.y = y;
      P.air = false;
      P.vy = 0;
      if (vi < -13)
        return fallStart(P.p, P.yaw, Math.max(2.5, P.sp), 1.2, 6, 0);
      if (vi < -7.5) {
        P.stun = 0.35;
        g.snd.hit(1.5);
      }
    }
  } else P.p.y = y;
  const sf = w.surface(P.p.x, P.p.z),
    R = P.person.root;
  R.position.copy(P.p);
  if (sf < 3) R.position.y += 0.045;
  R.rotation.y = P.yaw;
  P.person.move(P.sp, dt, P.air);
  const h = (P.person.ph * 2) | 0;
  if (h !== P.fs && P.sp > 0.5 && !P.air) g.snd.step(sf);
  P.fs = h;
}
let SO = [];
// zaparkovane auta na skutocnych miestach
const parked = () => {
  const p = g.pos();
  for (const c of w.cars || []) {
    const near = Math.hypot(c[0] - p.x, c[1] - p.z) < 260;
    if (c.o) c.o.visible = near;
    else if (near && !c.b) {
      c.b = 1;
      carModel(["handlovka", "vtacnik"][c[3]], c[4], "", true).then((o) => {
        const s = Math.sin(c[2]),
          k = Math.cos(c[2]),
          f = w.top(c[0] + s * 1.3, c[1] + k * 1.3),
          b = w.top(c[0] - s * 1.3, c[1] - k * 1.3);
        c.y = (f + b) / 2;
        o.position.set(c[0], c.y, c[1]);
        o.rotation.set(Math.atan2(b - f, 2.6), c[2], 0, "YXZ");
        scene.add(o);
        c.o = o;
      });
    }
  }
};
setInterval(() => g.mode !== 0 && g.pos && parked(), 700);
const solids = () => {
  SO.length = 0;
  const y = (P.mode ? [0, P.bike, P.car, P.moto][P.mode] : P).p.y;
  if (P.mode !== 2)
    for (const a of g.traffic.l)
      if (Math.abs(a.p.y - y) < 3)
        for (const k of [-1.3, 0, 1.3])
          SO.push([
            a.p.x + Math.sin(a.yaw) * k,
            a.p.z + Math.cos(a.yaw) * k,
            0.85,
          ]);
  for (const c of w.cars || [])
    if (c.o?.visible && Math.abs(c.y - y) < 3)
      for (const k of [-1.3, 0, 1.3])
        SO.push([c[0] + Math.sin(c[2]) * k, c[1] + Math.cos(c[2]) * k, 0.85]);
  for (const L of [g.nature.solid, g.props.solid])
    for (const s of L) if (!(Math.abs(s[3] - y) > (s[4] || 3))) SO.push(s);
  return SO;
};
function camera(dt) {
  const p = g.pos(),
    m = P.mode,
    h = g.head(),
    sp = m ? Math.abs(veh().speed) : 0;
  C.t -= dt;
  if (C.snap) C.f = 1;
  C.f ??= 1;
  // po rozhliadani sa kamera vracia za vozidlo az za jazdy a pozvolna, nie trhnutim
  if (m && C.t < 0 && (sp > 2 || C.f === 1)) {
    C.f = Math.min(1, C.f + dt / 1.8);
    let ta = h;
    if (m === 2 && sp > 5) {
      const v = P.car.v;
      if (P.car.speed > 0) ta = Math.atan2(v.x, v.z);
    }
    let d = ta - C.a;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    C.a += d * (C.snap ? 1 : Math.min(1, dt * (m === 3 ? 5.6 : 4.2) * C.f * C.f));
    C.p += ((m === 2 ? 0.17 : 0.2) - C.p) * Math.min(1, dt * 2 * C.f);
  }
  if (C.m === 2 && m && !P.fall) {
    const o = veh().o,
      q = new V3(
        0,
        m === 2 ? 1.12 : m === 3 ? 1.78 : 1.72,
        m === 2 ? 0.55 : 0.1,
      );
    o.localToWorld(q);
    cam.position.copy(q);
    cam.quaternion
      .setFromEuler(
        m === 2
          ? o.rotation
          : new THREE.Euler(
              o.rotation.x + (veh().wh || 0) * 0.7,
              o.rotation.y,
              o.rotation.z * 0.2,
              "YXZ",
            ),
      )
      .multiply(
        new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), Math.PI),
      );
    if (m === 2) cam.rotateX(-0.05);
  } else {
    const far = C.m === 1,
      D =
        m === 2
          ? (far ? 9 : 6) + Math.min(2.4, sp * 0.03)
          : m === 3
            ? (far ? 7 : 4.6) + Math.min(1.4, sp * 0.03)
            : m === 1
              ? far
                ? 6
                : 4
              : far
                ? 6
                : 3.3,
      t = (C.tg ||= new V3()),
      ty = p.y + (m === 2 ? 0.62 : 1.5);
    C.snap
      ? t.set(p.x, ty, p.z)
      : ((t.x = p.x), (t.z = p.z), (t.y += (ty - t.y) * Math.min(1, dt * 14)));
    const cp = Math.cos(C.p),
      dx = -Math.sin(C.a) * cp,
      dy = Math.sin(C.p),
      dz = -Math.cos(C.a) * cp;
    // stena, plot alebo kmen za hracom: smer pohladu ostava, kamera sa len plynulo priblizi. Blizsie nez na minimum nejde, radsej prejde cez stenu
    let k = 1;
    const o = (C.o ||= {}),
      hit = (s) => {
        o.x = t.x + dx * s;
        o.z = t.z + dz * s;
        return w.collide(o, 0.25, t.y + dy * s - 0.9);
      },
      N = Math.ceil(D / 0.5);
    for (let i = 1; i <= N; i++) {
      if (!hit((i / N) * D)) continue;
      let a = ((i - 1) / N) * D,
        b = (i / N) * D;
      for (let j = 0; j < 4; j++) {
        const c = (a + b) / 2;
        hit(c) ? (b = c) : (a = c);
      }
      k = a / D;
      break;
    }
    for (const s of g.nature.solid) {
      const X = s[0] - t.x,
        Z = s[1] - t.z,
        u = (X * dx + Z * dz) / (cp * cp || 1);
      if (u < 0.5 || u > k * D + 0.6) continue;
      const e = Math.hypot(X - dx * u, Z - dz * u),
        r = s[2] + 0.2;
      if (e < r) k = Math.min(k, (u - Math.sqrt(r * r - e * e) / (cp || 1)) / D);
    }
    k = Math.max(Math.min(1, (m ? 1.9 : 1.15) / D), k);
    if (k < 0.99 && k <= C.k + 0.02) C.kh = 0.3;
    else C.kh = (C.kh || 0) - dt;
    if (C.k == null || C.snap) C.k = k;
    else if (k < C.k) C.k += (k - C.k) * Math.min(1, dt * 9);
    else if (C.kh <= 0) C.k += (k - C.k) * Math.min(1, dt * 2.6);
    const s = D * C.k;
    cam.position.set(t.x + dx * s, t.y + dy * s, t.z + dz * s);
    const up = Math.max(
      0,
      w.ground(cam.position.x, cam.position.z, p.y + 1.6) + 0.38 - cam.position.y,
    );
    C.up =
      C.up == null || C.snap
        ? up
        : Math.max(up - 0.12, C.up + (up - C.up) * Math.min(1, dt * (up > C.up ? 16 : 7)));
    cam.position.y += C.up;
    cam.lookAt(t.x, t.y + (m ? 0.35 : 0.1) * C.k, t.z);
  }
  C.snap = false;
  const fv = 62 + Math.min(20, sp * 0.3) + (m > 1 && veh().turbo ? 9 : 0);
  C.fov += (fv - C.fov) * Math.min(1, dt * 3);
  if (Math.abs(cam.fov - C.fov) > 0.05) {
    cam.fov = C.fov;
    cam.updateProjectionMatrix();
  }
}
const TOUR = [
  [18.624, 48.7716, 46, 125],
  [18.5779, 48.7799, 48, 135],
  [18.6409, 48.7144, 62, 190],
  [18.6241, 48.7297, 55, 170],
];
let tt = 0,
  ti = (Math.random() * TOUR.length) | 0,
  tr = 0;
function tour(dt) {
  tt += dt;
  if (tt > 44) {
    tt = 0;
    tr = 0;
    ti = (ti + 1) % TOUR.length;
  }
  const T = TOUR[ti],
    [x, z] = w.xz(T[0], T[1]),
    a = tt * 0.022 + ti * 1.7 + 0.4;
  cam.position.set(
    x + Math.sin(a) * T[3],
    w.h(x, z) + T[2],
    z + Math.cos(a) * T[3],
  );
  const y = w.h(cam.position.x, cam.position.z) + 22;
  if (cam.position.y < y) cam.position.y = y;
  cam.lookAt(
    x - Math.cos(a) * T[3] * 0.28,
    w.h(x, z) + 14,
    z + Math.sin(a) * T[3] * 0.28,
  );
  // kym sa krajina nenacita, je za menu hlinena stena
  if (ui.page === "main") {
    if (!tr) {
      let ok =
        g.google.t ||
        (!g.city.pending && !g.roads.pending && !g.nature.pending);
      for (let i = 0; ok && !g.google.t && i < 6; i++)
        ok = g.terrain.near(x + Math.sin(i) * 60, z + Math.cos(i) * 60, 17);
      if (ok || tt > 12) tr = 1;
    }
    ui.m.classList.toggle("wait", !tr);
    if (!tr) tt = Math.min(tt, 12.1);
  }
}
function hud(dt) {
  hud.t = (hud.t || 0) - dt;
  const e = ui.e,
    V = veh(),
    sp = V ? Math.abs(V.speed) : P.sp;
  if (hud.t > 0) return;
  hud.t = 0.11;
  const p = g.pos(),
    n = w.nearest(p.x, p.z, 25, (r) => r.c <= 13),
    nm = n?.r.name || (n?.r.ref ? "Cesta " + n.r.ref : ""),
    pl = w.place(p.x, p.z);
  g.map.mini(e.mini, p.x, p.z, C.a, sp);
  e.where.firstChild.textContent = nm || pl.n;
  e.where.lastChild.textContent = nm ? pl.n : n ? "miestna cesta" : "v prírode";
  if (pl.n !== hud.pl && Math.hypot(pl.x - p.x, pl.z - p.z) < 900) {
    if (hud.pl && !g.race) g.toast(pl.n);
    hud.pl = pl.n;
  }
  e.spd.style.display = P.mode ? "" : "none";
  e.spd.children[0].textContent = Math.round(sp * 3.6);
  if (V) {
    const mo = P.mode > 1,
      I_ = e.spd.querySelectorAll("i");
    e.spd.children[2].textContent = mo
      ? V.speed < -0.5
        ? "Spiatočka"
        : V.air > 0.25
          ? "Skok"
          : V.gear + ". stupeň"
      : "Sila " + Math.round(V.sta * 100) + " %";
    I_[0].style.width =
      (mo ? Math.min(100, V.rpm / (P.mode === 3 ? 84 : 68)) : V.sta * 100) +
      "%";
    I_[1].parentNode.style.display = mo ? "" : "none";
    I_[1].style.width = (V.nit || 0) * 100 + "%";
  }
  if (!g.race) {
    for (const s of g.sights)
      if (
        Math.abs(s.x - p.x) < 40 &&
        Math.abs(s.z - p.z) < 40 &&
        !g.save.found.includes(s.n)
      ) {
        g.save.found.push(s.n);
        g.store();
        g.toast(
          s.n,
          `Objavené miesto ${g.save.found.length} z ${g.sights.length}`,
          4500,
        );
        g.snd.beep(880, 0.4, 0.12);
        break;
      }
    const W = g.map.wp;
    if (W && Math.hypot(W[0] - p.x, W[1] - p.z) < 18) {
      g.map.wp = g.map.route = null;
      g.toast("Si v cieli");
    }
  }
}
let D = 1,
  ft = 0,
  fn = 0;
const size = () => {
  const W = innerWidth,
    H = innerHeight;
  const dp = Math.min(devicePixelRatio, 1.5, 1920 / W),
    ln = q.post < 2;
  if (ln) {
    if (r.getPixelRatio() !== dp || size.w !== W || size.h !== H) {
      r.setPixelRatio(dp);
      r.setSize(W, H, false);
    }
  } else {
    r.setPixelRatio(q.res * D * Math.min(devicePixelRatio, 1.5));
    r.setSize(W, H, false);
  }
  size.w = W;
  size.h = H;
  g.post.size(W, H, q.res * D);
  cam.aspect = W / H;
  cam.updateProjectionMatrix();
};
addEventListener("resize", size);
size();
const F = new V3(),
  AH = new V3();
g.step = (dt) => {
  G.uTime.value += dt;
  if (g.state === "play") {
    const I = g.input();
    if (ui.mp) I.thr = I.steer = 0;
    const lock = g.wait || (g.race && g.race.cd > 1) || g.race?.done;
    if (lock) {
      I.thr = 0;
      I.brk = g.race?.done ? 1 : 0;
      I.hand = true;
      if (g.race?.done && veh().speed < 1) I.brk = 0;
    }
    const sl = solids();
    if (P.fall) {
      if (P.mode === 3) P.moto.step(dt, { thr: 0, brk: 0, steer: 0 }, sl);
      fallStep(dt);
    } else if (P.mode === 0)
      for (let q = dt; q > 1e-5 && !P.fall; q -= 0.05)
        foot(Math.min(0.05, q), I);
    else if (P.mode !== 2) {
      const m = veh();
      m.wet = g.sky.cur.wet;
      m.snow = g.sky.cur.snow;
      m.step(dt, I, sl);
      if (m.down) {
        const d = m.down;
        if (P.mode === 3 && !lock)
          fallStart(
            new V3(m.p.x, m.p.y + 0.5, m.p.z),
            m.a,
            d.wall ? d.v : d.v * (d.back ? 0.6 : 0.8),
            d.up,
            d.wall ? -4 : d.back ? -5 : 7.5,
            1,
          );
        else m.down = null;
      }
      if (!P.fall) P.person.sit(m.pose(), dt);
      g.snd.hit(m.hit);
      if (m.land > 3) g.snd.hit(Math.min(4, m.land * 0.35));
      m.land = 0;
    } else {
      P.car.wet = g.sky.cur.wet;
      P.car.snow = g.sky.cur.snow;
      P.car.step(dt, I, sl);
      g.snd.hit(P.car.hit);
    }
    const c = P.car;
    if (P.mode !== 2 && c.o.parent === scene)
      c.step(dt, { thr: 0, brk: 0, steer: 0, hand: true }, []);
    c.o.userData.tail.color.set(
      P.mode === 2 && (I.brk || I.hand)
        ? 0xff1a12
        : g.sky.night > 0.3
          ? 0x8a0a08
          : 0x300204,
    );
    wheels(dt);
    P.lights.intensity = P.mode > 1 ? g.sky.night * 260 : 0;
    P.lights.visible = P.lights.intensity > 1;
    if (g.race) raceTick(dt);
    else {
      const h = g.traffic.update(
        dt,
        g.pos(),
        P.mode === 2
          ? P.car
          : P.mode
            ? {
                p: g.pos(),
                v: {
                  x: Math.sin(veh().a) * veh().speed,
                  z: Math.cos(veh().a) * veh().speed,
                },
              }
            : { p: g.pos() },
      );
      if (h > 1) g.snd.hit(h);
      g.peds.update(dt, g.pos());
    }
    tricks(dt);
    if (g.state === "play") camera(dt);
    hud(dt);
    const V = veh(),
      mo = P.mode > 1;
    g.snd.engine(
      mo ? V.rpm : 900,
      mo ? V.thr || 0 : 0,
      mo,
      P.mode === 3 ? "moto" : Object.keys(CARS).find((k) => CARS[k] === c.S),
    );
    g.snd.amb(
      V ? Math.abs(V.speed) : P.sp,
      mo ? V.slip * (P.mode === 3 && V.sf > 1 ? 0.4 : 1) : 0,
      g.sky.cur.wet,
      mo,
    );
    g.snd.music(false);
  } else {
    g.snd.engine(900, 0, false);
    g.snd.amb(0, 0, g.sky.cur.wet, false);
    if (g.state === "menu") {
      g.snd.music(true);
      if (g.view === "garage" && P.person) {
        P.car.step(dt, { thr: 0, brk: 0, steer: 0, hand: true });
        P.person.move(0, dt);
        const a = g.head() + 0.62 + Math.sin(G.uTime.value * 0.12) * 0.35,
          p = P.car.p;
        cam.position.set(
          p.x + Math.sin(a) * 6.4,
          p.y + 1.25,
          p.z + Math.cos(a) * 6.4,
        );
        cam.lookAt(
          p.x + Math.cos(a) * -1.5,
          p.y + 0.25,
          p.z - Math.sin(a) * -1.5,
        );
        if (cam.fov !== 50) {
          cam.fov = 50;
          cam.updateProjectionMatrix();
        }
      } else tour(dt);
    }
  }
  if (g.net.ws && g.state !== "menu") {
    const o = P.mode ? veh().o : P.person.root,
      v = P.mode ? veh().speed : P.sp,
      n = (x) => +x.toFixed(3);
    g.net.update(
      dt,
      [
        ...o.position.toArray().map(n),
        ...o.quaternion.toArray().map(n),
        n(v),
        P.mode,
      ],
      cam,
    );
  }
  cam.updateMatrixWorld();
  cam.getWorldDirection(F);
  F.multiplyScalar((q.shadowR || 60) * 0.7).add(cam.position);
  F.y = w.h(F.x, F.z);
  if (g.google.t)
    g.google.update(dt, g.state === "play" ? g.pos() : cam.position);
  {
    const V = veh(),
      sp = V && g.state === "play" ? Math.abs(V.speed) : 0;
    let ah = null;
    if (sp > 7) {
      const h = g.head(),
        k = Math.min(420, sp * 6) * Math.sign(V.speed);
      ah = AH.set(
        cam.position.x + Math.sin(h) * k,
        cam.position.y,
        cam.position.z + Math.cos(h) * k,
      );
    }
    g.nature.wait = g.props.wait = g.wait;
    g.terrain.update(cam.position, g.wait ? 6 : 2, ah);
    g.city.update(cam.position);
    g.roads.update(cam.position, g.wait ? 4 : 1);
  }
  g.sky.update(dt, cam, F);
  g.nature.update(cam.position, dt);
  g.nature.grassCull(cam);
  g.props.night = g.sky.night;
  g.props.update(cam.position, dt);
  if (g.props.tr.length) g.props.roofUp(g.terrain);
  g.dust.update(dt, g.sky.night, innerHeight * r.getPixelRatio());
};
// prach od zadnych kolies a trava, ktora uhne pred vozidlom
const blob = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -20,
    uniforms: { k: { value: 0.5 } },
    vertexShader:
      "varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 u;uniform float k;void main(){vec2 q=u*u;float d=pow(q.x*q.x+q.y*q.y,.5);gl_FragColor=vec4(0.,0.,0.,k*(1.-smoothstep(.12,1.,d)));}",
  }),
);
blob.renderOrder = 3;
scene.add(blob);
// mekky tien priamo pod postavou alebo vozidlom
function contact(p, h) {
  const m = P.mode,
    y = w.ground(p.x, p.z, p.y + 0.5),
    n = w.normal(p.x, p.z, (contact.n ||= {}), 1, p.y),
    dk = w.deck(p.x, p.z, p.y + 0.5) > w.h(p.x, p.z),
    S = P.car.S,
    hh = Math.max(0, p.y - y - (m === 2 ? S.cg : 0));
  blob.position.set(p.x, y + 0.06, p.z);
  blob.quaternion
    .setFromUnitVectors(
      THREE.Object3D.DEFAULT_UP,
      dk
        ? THREE.Object3D.DEFAULT_UP
        : (contact.v ||= new V3()).set(n.x, n.y, n.z),
    )
    .multiply(
      (contact.q ||= new THREE.Quaternion()).setFromAxisAngle(
        THREE.Object3D.DEFAULT_UP,
        h,
      ),
    );
  m === 2
    ? blob.scale.set(S.W * 1.35, 1, S.L * 1.22)
    : m
      ? blob.scale.set(0.75, 1, 2.3)
      : blob.scale.set(0.85, 1, 0.85);
  blob.material.uniforms.k.value =
    (m === 2 ? 0.72 : 0.5) * Math.max(0, 1 - hh * 0.8);
}
function wheels(dt) {
  const m = P.mode,
    V = veh(),
    p = g.pos(),
    h = m === 3 ? V.a + V.sd : g.head(),
    sx = Math.sin(h),
    cz = Math.cos(h),
    n = g.nature;
  contact(p, h);
  if (n.push) {
    n.push.value.set(p.x, p.z, sx, cz);
    n.pushS.value.set(
      m === 2 ? P.car.S.W / 2 : m ? 0.16 : 0.2,
      m === 2 ? P.car.S.L / 2 : m ? 0.95 : 0.2,
    );
  }
  if (m < 2 || Math.abs(V.speed) < 2.5) return;
  if (m === 3) {
    if (V.air < 0.1)
      g.dust.wheel(
        dt,
        p.x - sx * 0.75,
        p.y,
        p.z - cz * 0.75,
        sx,
        cz,
        V.speed,
        V.sf,
        V.slip,
      );
    return;
  }
  if (!V.gnd) return;
  const S = V.S,
    k = (P.side = !P.side) ? 1 : -1;
  g.dust.wheel(
    dt,
    p.x - (sx * S.wb) / 2 + ((cz * S.tr) / 2) * k,
    p.y - S.cg,
    p.z - (cz * S.wb) / 2 - ((sx * S.tr) / 2) * k,
    sx,
    cz,
    V.speed,
    V.surf[k > 0 ? 2 : 3],
    V.slip,
  );
}
// zoznamy v menu: krajina sa nekresli, len sa vopred chysta miesto, ktore si hrac vybral
const PV = new V3();
let sk = 0;
function still(dt) {
  tr = 0;
  try {
    g.snd.music(true);
    g.snd.engine(900, 0, false);
    if (!g.prep || ++sk % 2) return;
    const { x, z } = g.prep;
    PV.set(x, w.h(x, z) + 2.5, z);
    g.terrain.update(PV, 2);
    g.city.update(PV);
    g.roads.update(PV, 1);
    g.nature.update(PV, dt * 2);
  } catch (e) {
    if (g.err.length < 20) {
      g.err.push(e.stack?.slice(0, 400));
      console.error(e);
    }
  }
}
let last = performance.now();
r.setAnimationLoop(() => {
  const t = performance.now(),
    raw = (t - last) / 1000,
    dt = Math.min(0.25, raw);
  last = t;
  if (g.still && g.state === "menu") {
    still(dt);
    return;
  }
  if (g.wait) ((ft = -2), (fn = 0));
  ft += raw;
  if (ft > 0) fn++;
  if (ft > 1.5) {
    g.fps = fn / ft;
    ft = fn = 0;
    const o = D;
    if (!document.hidden && g.state === "play") {
      const lo = q.lo || 0.62;
      if (g.fixD) D = g.fixD;
      else if (g.fps < 30 && D > lo) D = Math.max(lo, D * 0.92);
      else if (g.fps > 50 && D < 1) D = Math.min(1, D * 1.06);
      if (Math.abs(o - D) > 0.01) size();
    }
  }
  g.stat = { tris: r.info.render.triangles, calls: r.info.render.calls };
  r.info.reset();
  try {
    g.step(dt);
  } catch (e) {
    if (g.err.length < 20) {
      g.err.push(e.stack?.slice(0, 400));
      console.error(e);
    }
  }
  g.post.render(dt);
});
g.info = () =>
  JSON.stringify({
    fps: +g.fps.toFixed(1),
    D: +D.toFixed(2),
    lvl: g.lvl,
    ...g.stat,
    state: g.state,
    mode: P.mode,
    terr: [g.terrain.count, g.terrain.pending, g.terrain.failed],
    city: g.city.pending,
    traffic: g.traffic.l.length,
    peds: g.peds.l.length,
    err: g.err.slice(0, 4),
  });
addEventListener("pointerdown", () => g.snd.start(), { once: true });
ui.load(1);
g.state = "menu";
ui.main();
g.ready = true;
