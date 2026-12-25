// Zname miesta postavene rucne podla skutocnosti: zarez pred tunelom, autobusova stanica, namestie so skolou piaristov,
// Socialna poistovna, nakupne centra, obcerstvenie, posilnovne, ihriska, napisy obchodov a drobny mobiliar po celej mape.
// Nazvy skutocnych firiem su zamerne pozmenene a loga su vlastne.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { key } from "./world.js";

// obraz hry farby zosilnuje, preto ich tu mierne tlmime
const HS = {},
  farba = (c) => {
    const k = new THREE.Color(c);
    k.getHSL(HS);
    return k.setHSL(HS.h, HS.s * 0.68, HS.l);
  },
  col = (g, c) => {
    const k = farba(c),
      n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) k.toArray(a, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return g;
  },
  UP = new THREE.Vector3(0, 1, 0),
  EU = new THREE.Euler(),
  idx = (g) => (g.index || g.setIndex([...Array(g.attributes.position.count).keys()]), g),
  rnd = (n) => {
    const v = Math.sin(n * 127.1 + 31.7) * 43758.5453;
    return v - Math.floor(v);
  };

// jedna textura pre vsetky napisy: menej vykreslovacich volani
class Atlas {
  constructor(w, h) {
    this.c = document.createElement("canvas");
    this.c.width = w;
    this.c.height = h;
    this.g = this.c.getContext("2d");
    this.x = this.y = 2;
    this.r = 0;
    this.m = new Map();
  }
  add(t, a, b, o = {}) {
    const k = t + "|" + (a / b).toFixed(2) + JSON.stringify(o, (q, v) => (typeof v === "function" ? v.name : v));
    if (this.m.has(k)) return this.m.get(k);
    const H = o.px || 52,
      W = Math.max(24, Math.min(900, Math.round((H * a) / b))),
      g = this.g;
    if (this.x + W + 2 > this.c.width) {
      this.x = 2;
      this.y += this.r + 3;
      this.r = 0;
    }
    if (this.y + H + 2 > this.c.height) {
      this.full = (this.full || 0) + 1;
      return [0, 0, 0.001, 0.001];
    }
    const { x, y } = this;
    g.save();
    g.beginPath();
    g.rect(x, y, W, H);
    g.clip();
    g.translate(x, y);
    if (o.bg) {
      g.fillStyle = "#" + farba(o.bg).getHexString();
      g.fillRect(0, 0, W, H);
    }
    if (o.rim) {
      g.strokeStyle = o.rim;
      g.lineWidth = H * 0.09;
      g.strokeRect(0, 0, W, H);
    }
    if (o.draw) o.draw(g, W, H);
    if (t) {
      const L = t.split("\n"),
        n = L.length,
        lh = H / n;
      g.fillStyle = o.fg || "#fff";
      g.textAlign = "center";
      g.textBaseline = "middle";
      let s = lh * (n > 1 ? 0.8 : 0.74);
      const F = () => (g.font = `${o.w || 700} ${s}px Bahnschrift,'Arial Narrow',sans-serif`),
        l = o.l || 0; // miesto vlavo na znacku
      F();
      while (s > 6 && Math.max(...L.map((q) => g.measureText(q).width)) > (W - l * H) * 0.92) {
        s *= 0.95;
        F();
      }
      L.forEach((q, i) => g.fillText(q, (W + l * H) / 2, lh * (i + 0.54)));
    }
    g.restore();
    const { width: cw, height: ch } = this.c,
      e = [(x + 0.5) / cw, 1 - (y + H - 0.5) / ch, (x + W - 0.5) / cw, 1 - (y + 0.5) / ch];
    this.x += W + 3;
    this.r = Math.max(this.r, H);
    this.m.set(k, e);
    return e;
  }
}
// vlastne znacky kreslene do textury
const cinka = (g, W, H) => {
    g.fillStyle = "#fff";
    const q = H * 0.5;
    for (const [x, h] of [[0.2, 0.34], [0.3, 0.56], [0.72, 0.56], [0.82, 0.34]]) g.fillRect(H * x, q - (H * h) / 2, H * 0.09, H * h);
    g.fillRect(H * 0.3, q - H * 0.04, H * 0.5, H * 0.08);
  },
  burger = (g, W, H) => {
    const x = H * 0.52,
      r = H * 0.32;
    g.fillStyle = "#f2b01e";
    g.beginPath();
    g.arc(x, H * 0.47, r, Math.PI, 0);
    g.fill();
    g.fillRect(x - r, H * 0.68, r * 2, H * 0.12);
    g.fillStyle = "#5fae3a";
    g.fillRect(x - r * 1.1, H * 0.49, r * 2.2, H * 0.06);
    g.fillStyle = "#7a3b1d";
    g.fillRect(x - r, H * 0.56, r * 2, H * 0.1);
  },
  kosik = (g, W, H) => {
    g.strokeStyle = "#fff";
    g.lineWidth = H * 0.075;
    g.beginPath();
    g.moveTo(H * 0.16, H * 0.26);
    g.lineTo(H * 0.3, H * 0.26);
    g.lineTo(H * 0.42, H * 0.64);
    g.lineTo(H * 0.76, H * 0.64);
    g.lineTo(H * 0.84, H * 0.36);
    g.lineTo(H * 0.34, H * 0.36);
    g.stroke();
    g.fillStyle = "#fff";
    for (const x of [0.48, 0.72]) {
      g.beginPath();
      g.arc(H * x, H * 0.78, H * 0.06, 0, 7);
      g.fill();
    }
  },
  kosikS = (g, W, H) => {
    g.translate((W - H) / 2, 0);
    kosik(g, W, H);
  },
  kruhy = (g, W, H) => {
    g.lineWidth = H * 0.1;
    for (const [x, c] of [[0.34, "#e2452b"], [0.62, "#f2b01e"], [0.9, "#2f8fd0"]]) {
      g.strokeStyle = c;
      g.beginPath();
      g.arc(H * x, H * 0.5, H * 0.24, 0, 7);
      g.stroke();
    }
  },
  sipka = (g, W, H) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, W, H);
    g.fillStyle = "#cf1f26";
    g.beginPath();
    for (const [x, y] of [[0.12, 0.1], [0.5, 0.1], [0.9, 0.5], [0.5, 0.9], [0.12, 0.9], [0.52, 0.5]]) g.lineTo(W * x, H * y);
    g.fill();
  },
  odchody = (g, W, H) => {
    g.fillStyle = "#15171a";
    g.fillRect(0, 0, W, H);
    g.font = `600 ${H * 0.085}px Consolas,monospace`;
    g.fillStyle = "#ff9a26";
    g.textBaseline = "top";
    ["6:45 BOJNICE", "7:05 CIGEĽ", "7:10 HANDLOVÁ", "7:20 NITRA", "7:25 KOŠ", "7:40 SEBEDRAŽIE", "7:55 PARTIZÁNSKE", "8:10 BRATISLAVA"].forEach((t, i) => g.fillText(t, W * 0.06, H * (0.06 + i * 0.113)));
  },
  ovocie = (g, W, H) => {
    g.fillStyle = "#f3efe2";
    g.fillRect(0, 0, W, H);
    [["#c8261c", 0.25, 0.6, 0.2], ["#e08a1a", 0.52, 0.66, 0.19], ["#5c9a2c", 0.42, 0.36, 0.18], ["#d8b91e", 0.72, 0.42, 0.17], ["#7a2a5e", 0.8, 0.74, 0.13]].forEach(([c, x, y, r]) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(W * x, H * y, H * r, 0, 7);
      g.fill();
    });
  };

const canvas = (w, h, f) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    f(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  },
  // dlazba 2 x 2 m, farbu dava vrchol
  dlazba = () =>
    canvas(256, 256, (g) => {
      g.fillStyle = "#9d9a95";
      g.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 8; r++)
        for (let k = -1; k < 5; k++) {
          const v = 214 + rnd(r * 13 + (k + 5) * 7) * 41;
          g.fillStyle = `rgb(${v},${v},${v})`;
          g.fillRect(k * 64 + (r & 1) * 32 + 1.5, r * 32 + 1.5, 61, 29);
        }
      // rovna plocha bez skar pre asfalt a nátery
      g.fillStyle = "#f2f2f2";
      g.fillRect(0, 0, 14, 14);
    }),
  siet = () =>
    canvas(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      g.strokeStyle = "#f4f4f4";
      g.lineWidth = 3;
      for (let i = 0; i <= 64; i += 16) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i, 64);
        g.moveTo(0, i);
        g.lineTo(64, i);
        g.stroke();
      }
    });

// druh obchodu alebo sluzby -> napis nad vchod (vseobecny, bez nazvov firiem)
const DRUH = {
  restaurant: ["REŠTAURÁCIA", "#6b2a1d"], pub: ["HOSTINEC", "#4d3418"], bar: ["BAR", "#2b2a3d"], cafe: ["KAVIAREŇ", "#5a3a22"], fast_food: ["BISTRO", "#c4551a"], ice_cream: ["ZMRZLINA", "#d0588a"],
  pastry: ["CUKRÁREŇ", "#b1476f"], confectionery: ["CUKRÁREŇ", "#b1476f"], bakery: ["PEKÁREŇ", "#a86a1f"], butcher: ["MÄSO ÚDENINY", "#a3201a"], greengrocer: ["OVOCIE ZELENINA", "#3f8a2c"],
  supermarket: ["POTRAVINY", "#1d6b3a"], convenience: ["POTRAVINY", "#1d6b3a"], alcohol: ["VÍNOTÉKA", "#5c1530"], pharmacy: ["LEKÁREŇ", "#17803d"], doctors: ["AMBULANCIA", "#1c6fa3"], clinic: ["AMBULANCIA", "#1c6fa3"],
  dentist: ["ZUBNÁ AMBULANCIA", "#1c6fa3"], veterinary: ["VETERINÁR", "#1c7f6e"], bank: ["BANKA", "#1b3f7d"], post_office: ["POŠTA", "#d5a100"], police: ["POLÍCIA", "#1b4f2f"], fire_station: ["HASIČI", "#b01c1c"],
  library: ["KNIŽNICA", "#3f4f78"], school: ["ŠKOLA", "#355d8c"], kindergarten: ["MATERSKÁ ŠKOLA", "#cf7a1c"], community_centre: ["KULTÚRNY DOM", "#6b3558"], theatre: ["DIVADLO", "#7a1f2c"], cinema: ["KINO", "#2b2b52"],
  hairdresser: ["KADERNÍCTVO", "#7b3f73"], beauty: ["KOZMETIKA", "#a34f7f"], cosmetics: ["KOZMETIKA", "#a34f7f"], massage: ["MASÁŽE", "#4f7f76"], chemist: ["DROGÉRIA", "#2f6fae"], clothes: ["MÓDA", "#33363c"],
  shoes: ["OBUV", "#5a3f2a"], florist: ["KVETY", "#3d8040"], jewelry: ["KLENOTY", "#7a6220"], optician: ["OPTIKA", "#245f7a"], furniture: ["NÁBYTOK", "#6d4a2c"], kitchen: ["KUCHYNE", "#6d4a2c"], toys: ["HRAČKY", "#d2482a"],
  books: ["KNIHY", "#3f4f78"], stationery: ["PAPIERNICTVO", "#3560a0"], gift: ["DARČEKY", "#a8383f"], pet: ["CHOVATEĽ", "#5a7d2a"], computer: ["POČÍTAČE", "#24507d"], mobile_phone: ["MOBILY", "#24507d"],
  electronics: ["ELEKTRO", "#24507d"], electrical: ["ELEKTRO", "#24507d"], doityourself: ["ŽELEZIARSTVO", "#a8541a"], hardware: ["ŽELEZIARSTVO", "#a8541a"], paint: ["FARBY LAKY", "#a8541a"], car_repair: ["AUTOSERVIS", "#2f3b45"],
  car_parts: ["AUTODIELY", "#2f3b45"], car: ["AUTOBAZÁR", "#2f3b45"], car_wash: ["AUTOUMYVÁREŇ", "#1f6fa5"], tyres: ["PNEUSERVIS", "#2f3b45"], bicycle: ["BICYKLE", "#2a7a5a"], sports: ["ŠPORT", "#1f5fa0"],
  travel_agency: ["CESTOVKA", "#1f7fa5"], kiosk: ["TLAČ", "#8c2f2f"], newsagent: ["TLAČ", "#8c2f2f"], tobacco: ["TRAFIKA", "#8c2f2f"], second_hand: ["SECOND HAND", "#6a5a3a"], tailor: ["KRAJČÍRSTVO", "#5f4a6a"],
  copyshop: ["KOPÍROVANIE", "#3f5f6f"], driving_school: ["AUTOŠKOLA", "#1f5fa0"], hotel: ["HOTEL", "#4a2f5a"], guest_house: ["PENZIÓN", "#5a4326"], garden_centre: ["ZÁHRADA", "#3d8040"], variety_store: ["ZMIEŠANÝ TOVAR", "#7a5a1f"],
  houseware: ["DOMÁCE POTREBY", "#7a5a1f"], bookmaker: ["TIPOVAŇA", "#1f6a3a"], nightclub: ["DISKOTÉKA", "#3a1f5a"], museum: ["MÚZEUM", "#5a4a3a"], baby_goods: ["DETSKÝ SVET", "#cf7a1c"], tattoo: ["TETOVANIE", "#26262a"], yes: ["OBCHOD", "#4a545c"],
};

// zoznam do menu "Známe miesta": [nazov, x, z, smer pohladu v stupnoch (0 juh, 90 vychod, 180 sever)]
export const MIESTA = [
  ["Autobusová stanica", -469, -273, 130],
  ["Námestie a škola piaristov", -155.5, -111, 248],
  ["Tunel v centre", 119.6, -6, 180],
  ["Sociálna poisťovňa", 150, 160, 90],
  ["Nákupné centrum Korzo", -1130, -862, 170],
  ["Kupland pri Nábrežnej", -1238, -512, 85],
  ["Kupland na Nedožerskej", 170, -1250, 160],
  ["Mekáč", -1531, -535, 185],
  ["RM rezort", -1784, -263, 270],
  ["Fitko Terasy", 3, -153, 180],
  ["Top Kafé (vežiak)", -1023, -306, 246],
  ["Futbalový štadión", 45, -700, 185],
  ["Sídlisko Zapotôčky", -381, -1188, 128],
  ["Vlek v Cigli", 2096, 7670, 19],
];

export function places(P) {
  const w = P.w,
    scene = P.scene,
    A = new Atlas(2048, 2048),
    vm = new THREE.MeshLambertMaterial({ vertexColors: true }),
    dm = new THREE.MeshLambertMaterial({ vertexColors: true, map: dlazba(), side: THREE.DoubleSide }),
    lm = new THREE.MeshLambertMaterial({ vertexColors: true, map: dm.map, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -14 }),
    nm = new THREE.MeshLambertMaterial({ map: siet(), alphaTest: 0.35, side: THREE.DoubleSide }),
    gl = new THREE.MeshLambertMaterial({ color: 0xcfe0e6, transparent: true, opacity: 0.33, side: THREE.DoubleSide, depthWrite: false }),
    sm = new THREE.MeshLambertMaterial({ alphaTest: 0.45, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.16 }),
    err = [];
  P.fur = [];

  // zberac trojuholnikov s texturou
  const bag = () => ({ p: [], u: [], c: [], i: [] }),
    put = (b, q, uv, c) => {
      const n = b.p.length / 3,
        k = farba(c ?? 0xffffff);
      for (let j = 0; j < 4; j++) {
        b.p.push(...q[j]);
        b.u.push(...uv[j]);
        b.c.push(k.r, k.g, k.b);
      }
      b.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
    },
    mesh = (b, m, cs = true) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(b.p, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(b.u, 2));
      if (m.vertexColors) g.setAttribute("color", new THREE.Float32BufferAttribute(b.c, 3));
      g.setIndex(b.i);
      g.computeVertexNormals();
      const o = new THREE.Mesh(g, m);
      o.castShadow = cs;
      o.receiveShadow = true;
      return o;
    };

  // miestna sustava: s pozdlz (ux,uz), d kolmo (-uz,ux) = pred stenu, vyska nad y
  const mk = (x, z, ux = 1, uz = 0, y = w.top(x, z)) => {
    const o = new THREE.Group(),
      G = [],
      F = bag(),
      N = bag(),
      Z = bag(),
      X = bag(),
      ln = bag();
    const l_ = Math.hypot(ux, uz);
    ux /= l_;
    uz /= l_;
    const W = (s, d) => [x + ux * s - uz * d, z + uz * s + ux * d],
      g = (s, d) => w.top(...W(s, d)) - y,
      T = {
        o, G, W, g, y,
        // kvader; ry otocenie okolo zvislej osi, rx sklon
        B(s, yy, d, a, b, c, k, ry = 0, rx = 0) {
          const q = new THREE.BoxGeometry(a, b, c);
          if (rx) q.rotateX(rx);
          if (ry) q.rotateY(ry);
          q.translate(s, yy, d);
          G.push(col(q, k));
        },
        C(s, yy, d, r0, r1, h, k, n = 10) {
          G.push(col(new THREE.CylinderGeometry(r1, r0, h, n).translate(s, yy + h / 2, d), k));
        },
        R(a, b, r, k, n = 5) {
          const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
            l = v.length();
          if (l < 0.01) return;
          const q = new THREE.CylinderGeometry(r, r, l, n);
          q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, v.divideScalar(l)));
          q.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
          G.push(col(q, k));
        },
        // napis: stred, sirka a, vyska b, otocenie ry (0 = von zo steny)
        S(t, op, s, yy, d, a, b, ry = 0) {
          const e = A.add(t, a, b, op),
            c = (Math.cos(ry) * a) / 2,
            n = (Math.sin(ry) * a) / 2;
          put(Z, [[s - c, yy - b / 2, d + n], [s + c, yy - b / 2, d - n], [s + c, yy + b / 2, d - n], [s - c, yy + b / 2, d + n]], [[e[0], e[1]], [e[2], e[1]], [e[2], e[3]], [e[0], e[3]]]);
        },
        // zvisla alebo sikma plocha s dlazbou
        Q(q, c, plain) {
          const a = q[0],
            b = q[1],
            e = q[3],
            l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2,
            h = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]) / 2;
          put(F, q, plain ? [[0.02, 0.98], [0.02, 0.98], [0.02, 0.98], [0.02, 0.98]] : [[0, 0], [l, 0], [l, h], [0, h]], c);
        },
        // plocha polozena na teren: styri rohy [s,d], jemnost m
        D(q, c, of = 0.06, m = 2.5, plain = 0, bg = F) {
          const n = Math.max(1, Math.round(Math.max(Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), Math.hypot(q[2][0] - q[3][0], q[2][1] - q[3][1])) / m)),
            v = Math.max(1, Math.round(Math.max(Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]), Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1])) / m)),
            at = (i, j) => {
              const a = i / n,
                b = j / v,
                s = (q[0][0] * (1 - a) + q[1][0] * a) * (1 - b) + (q[3][0] * (1 - a) + q[2][0] * a) * b,
                d = (q[0][1] * (1 - a) + q[1][1] * a) * (1 - b) + (q[3][1] * (1 - a) + q[2][1] * a) * b;
              return [s, g(s, d) + of, d];
            },
            uv = (p) => (plain ? [0.02, 0.98] : [p[0] / 2, p[2] / 2]);
          for (let i = 0; i < n; i++)
            for (let j = 0; j < v; j++) {
              const a = at(i, j),
                b = at(i, j + 1),
                e = at(i + 1, j + 1),
                f = at(i + 1, j),
                up = (b[0] - a[0]) * (f[2] - a[2]) - (b[2] - a[2]) * (f[0] - a[0]) < 0,
                r = up ? [a, b, e, f] : [a, f, e, b];
              put(bg, r, r.map(uv), c);
            }
        },
        // ciara na ihrisku
        L(a, b, wd = 0.1, c = 0xf4f4f4, of = 0.045) {
          const dx = b[0] - a[0],
            dz = b[1] - a[1],
            l = Math.hypot(dx, dz);
          if (l < 0.05) return;
          const ex = ((-dz / l) * wd) / 2,
            ez = ((dx / l) * wd) / 2;
          T.D([[a[0] - ex, a[1] - ez], [b[0] - ex, b[1] - ez], [b[0] + ex, b[1] + ez], [a[0] + ex, a[1] + ez]], c, of, 3, 1, ln);
        },
        // vyvyseny ostrovcek alebo nastupiste, ktore kopiruje teren: vrch a boky
        plat(q, h, c) {
          T.D(q, c, h, 2);
          for (let e = 0; e < 4; e++) {
            const a = q[e],
              b = q[(e + 1) % 4],
              n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
            for (let i = 0; i < n; i++) {
              const [s0, d0, s1, d1] = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, a[0] + ((b[0] - a[0]) * (i + 1)) / n, a[1] + ((b[1] - a[1]) * (i + 1)) / n],
                y0 = g(s0, d0),
                y1 = g(s1, d1);
              T.Q([[s0, y0 - 0.3, d0], [s1, y1 - 0.3, d1], [s1, y1 + h, d1], [s0, y0 + h, d0]], 0xd8d4ca, 1);
            }
          }
        },
        arc(cx, cz, r, a0, a1, wd, c) {
          const n = Math.max(4, Math.ceil((Math.abs(a1 - a0) * r) / 1.6));
          for (let i = 0; i < n; i++) {
            const p = a0 + ((a1 - a0) * i) / n,
              q = a0 + ((a1 - a0) * (i + 1)) / n;
            T.L([cx + Math.cos(p) * r, cz + Math.sin(p) * r], [cx + Math.cos(q) * r, cz + Math.sin(q) * r], wd, c);
          }
        },
        net(q, m = 0.5) {
          const l = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]) / m,
            h = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]) / m;
          put(N, q, [[0, 0], [l, 0], [l, h], [0, h]]);
        },
        glass(q) {
          put(X, q, [[0, 0], [1, 0], [1, 1], [0, 1]]);
        },
        // pevna prekazka
        K(s0, d0, s1, d1, h, t = 0.12, y0 = null) {
          const a = W(s0, d0),
            b = W(s1, d1);
          if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.1) b[0] += 0.12;
          w.seg(a[0], a[1], b[0], b[1], y0 == null ? w.top(...a) : y + y0, y0 == null ? w.top(...b) : y + y0, h, t);
        },
        end(r = 420) {
          if (G.length) {
            const m = new THREE.Mesh(mergeGeometries(G.map(idx)), vm);
            m.castShadow = m.receiveShadow = true;
            o.add(m);
          }
          for (const [b, m, cs] of [[F, dm, true], [N, nm, false], [Z, sm, false], [X, gl, false], [ln, lm, false]]) if (b.i.length) o.add(mesh(b, m, cs));
          o.position.set(x, y, z);
          o.rotation.y = Math.atan2(-uz, ux);
          o.visible = false;
          o.traverse((q) => {
            q.matrixAutoUpdate = false;
            q.updateMatrix();
          });
          o.updateMatrixWorld(true);
          o.userData.r = r;
          scene.add(o);
          P.sg.push(o);
        },
      };
    return T;
  };
  // priecelie z A do B tak, ze d smeruje von z domu (A a B treba dat v spravnom poradi)
  const stena = (a, b, y) => {
    const T = mk(a[0], a[1], b[0] - a[0], b[1] - a[1], y);
    T.l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return T;
  };
  const inside = (p, x, z) => {
      let c = false;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
      return c;
    },
    dom = (x, z, r = 9) => {
      let B = null,
        m = r;
      for (let a = Math.floor((x - r) / 48); a <= Math.floor((x + r) / 48); a++)
        for (let c = Math.floor((z - r) / 48); c <= Math.floor((z + r) / 48); c++)
          for (const b of w.bg.get(key(a, c)) || []) {
            if (b.t === 8 || b.m > 1 || b.t === 0) continue;
            const p = b.p[0];
            let d = 1e9;
            if (inside(p, x, z)) d = -1 - b.h / 100;
            else
              for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
                const ex = p[i] - p[j],
                  ez = p[i + 1] - p[j + 1],
                  t = Math.max(0, Math.min(1, ((x - p[j]) * ex + (z - p[j + 1]) * ez) / (ex * ex + ez * ez || 1)));
                d = Math.min(d, Math.hypot(x - p[j] - ex * t, z - p[j + 1] - ez * t));
              }
            if (d < m) {
              m = d;
              B = b;
            }
          }
      return B;
    },
    // stena domu obratena smerom (nx,nz): najdlhsia a najblizsia k bodu
    hrana = (b, nx, nz, x, z) => {
      const p = b.p[0];
      let B = null,
        m = 0.3;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const ex = p[i] - p[j],
          ez = p[i + 1] - p[j + 1],
          l = Math.hypot(ex, ez);
        if (l < 2) continue;
        const f = (ez * nx - ex * nz) / l,
          k = f * (0.5 + Math.min(l, 14) / 14) - Math.min(0.6, Math.hypot((p[i] + p[j]) / 2 - x, (p[i + 1] + p[j + 1]) / 2 - z) / 90);
        if (f > 0.55 && k > m) {
          m = k;
          B = { a: [p[i], p[i + 1]], b: [p[j], p[j + 1]], l };
        }
      }
      return B;
    },
    stenaDomu = (x, z, nx, nz, r = 9) => {
      const b = dom(x, z, r),
        e = b && hrana(b, nx, nz, x, z);
      if (!e) {
        err.push(`stena ${x},${z}`);
        return null;
      }
      const T = stena(e.a, e.b, b.y);
      T.h = b.h;
      return T;
    },
    miesto = (n, f) => {
      try {
        f();
      } catch (e) {
        err.push(n + ": " + e.message);
      }
    };

  // ---- drobnosti pouzite na viacerych miestach
  const GLASS = 0x26343c,
    FR = 0xdfe3e6,
    lavicka = (T, s, d, ry = 0, y = T.g(s, d), k = 0x7a5230) => {
      const c = Math.cos(ry),
        n = Math.sin(ry);
      T.B(s, y + 0.44, d, 1.7, 0.07, 0.42, k, ry);
      T.B(s - n * 0.24, y + 0.75, d - c * 0.24, 1.7, 0.34, 0.05, k, ry);
      for (const e of [-0.65, 0.65]) T.B(s + c * e, y + 0.21, d - n * e, 0.08, 0.42, 0.42, 0x3a3d40, ry);
    },
    slnecnik = (T, s, d, y, k) => {
      T.R([s, y, d], [s, y + 2.5, d], 0.03, 0xb0b0ac);
      T.G.push(col(new THREE.ConeGeometry(1.45, 0.55, 8).translate(s, y + 2.45, d), k));
      T.C(s, y, d, 0.05, 0.05, 0.72, 0x6a6a68);
      T.C(s, y + 0.72, d, 0.5, 0.5, 0.05, 0x8a5c34, 12);
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + s;
        T.B(s + Math.cos(a) * 0.95, y + 0.24, d + Math.sin(a) * 0.95, 0.42, 0.48, 0.42, 0x50545a, a);
        T.B(s + Math.cos(a) * 1.16, y + 0.66, d + Math.sin(a) * 1.16, 0.06, 0.45, 0.42, 0x50545a, -a);
      }
    },
    vlajka = (T, s, d, h, k, t) => {
      const y = T.g(s, d);
      T.R([s, y, d], [s, y + h, d], 0.05, 0xc4c8cb, 6);
      T.B(s + 0.52, y + h - 1.8, d, 0.95, 3.2, 0.03, k);
      if (t) for (const e of [-1, 1]) T.S("", { draw: t, px: 48 }, s + 0.52, y + h - 1.2, d + e * 0.03, 0.8, 0.8, e < 0 ? Math.PI : 0);
      T.K(s, d, s, d, h, 0.08);
    },
    kvetinac = (T, s, d, y = T.g(s, d)) => {
      const f = w.nearest(...T.W(s, d), 8, (e) => e.c <= 9 && !e.tu && e.w >= 3);
      if (f && f.d < f.r.w / 2 + 0.4) return;
      T.C(s, y, d, 0.42, 0.55, 0.6, 0x8a8378, 8);
      T.G.push(col(new THREE.IcosahedronGeometry(0.52, 1).translate(s, y + 0.85, d), 0x3f6f2c));
      for (let i = 0; i < 6; i++) T.B(s + Math.cos(i) * 0.42, y + 1 + 0.12 * Math.sin(i * 3), d + Math.sin(i) * 0.42, 0.14, 0.14, 0.14, i & 1 ? 0xd2432f : 0xe8b52a);
      T.K(s, d, s, d, 1.1, 0.5);
    },
    kos = (T, s, d, y = T.g(s, d)) => {
      T.C(s, y + 0.15, d, 0.2, 0.24, 0.75, 0x3d4448, 8);
    },
    // sklenene vchodove dvere s ramom
    dvere = (T, s, y, d, a, b) => {
      T.B(s, y + b / 2, d, a + 0.3, b + 0.2, 0.12, FR);
      T.B(s, y + b / 2, d + 0.05, a, b, 0.06, GLASS);
      const n = Math.max(2, Math.round(a / 1.1));
      for (let i = 1; i < n; i++) T.B(s - a / 2 + (a * i) / n, y + b / 2, d + 0.09, 0.06, b, 0.05, FR);
      T.B(s, y + 2.2, d + 0.09, a, 0.06, 0.05, FR);
    },
    autobus = (T, s, d, ry, k, k2) => {
      const y = T.g(s, d) + 0.1,
        c = Math.cos(ry),
        n = Math.sin(ry),
        b = (a, yy, e, l, h, wd, q) => T.B(s + c * a + n * e, y + yy, d - n * a + c * e, l, h, wd, q, ry);
      b(0, 1.05, 0, 11.8, 1.3, 2.5, k);
      b(0, 0.62, 0, 11.84, 0.3, 2.53, k2);
      b(0, 2.2, 0, 11.7, 1, 2.44, 0x1d272d);
      b(0, 2.85, 0, 11.8, 0.32, 2.5, k);
      b(-1.5, 3.12, 0, 3, 0.26, 1.7, 0xd9dcde);
      for (let i = -4; i < 5; i++) b(i * 1.25 + 0.6, 2.2, 0, 0.09, 1, 2.48, k);
      b(5.88, 1.85, 0, 0.1, 1.7, 2.2, 0x1d272d);
      for (const e of [-0.95, 0.95]) {
        b(5.94, 0.85, e, 0.06, 0.22, 0.36, 0xf3f0dc);
        b(-5.94, 1, e, 0.06, 0.3, 0.22, 0xb21f1f);
      }
      for (const a of [-3.7, 3.7])
        for (const e of [-1.12, 1.12]) {
          const q = new THREE.CylinderGeometry(0.48, 0.48, 0.3, 14);
          q.rotateX(Math.PI / 2);
          q.rotateY(ry);
          q.translate(s + c * a + n * e, y + 0.42, d - n * a + c * e);
          T.G.push(col(q, 0x17191b));
        }
      for (const e of [-1.1, 1.1]) T.K(s - c * 5.8 + n * e, d + n * 5.8 + c * e, s + c * 5.8 + n * e, d - n * 5.8 + c * e, 3.2, 0.18);
      for (const a of [-5.8, 5.8]) T.K(s + c * a - n * 1.1, d - n * a - c * 1.1, s + c * a + n * 1.1, d - n * a + c * 1.1, 3.2, 0.15);
    },
    naCeste = (x, z, m) => {
      const r = w.nearest(x, z, 14, (e) => e.c <= 9 && !e.tu && !e.br && e.w >= 3);
      return r && r.d < r.r.w / 2 + m ? r : null;
    },
    volne = (T, s, d, a, m) => {
      for (let i = 0; i < 40; i++) {
        const e = s + (i & 1 ? 1 : -1) * Math.ceil((i % 14) / 2) * 1.5,
          f = d + Math.floor(i / 14) * 2.2;
        if (![-a, 0, a].some((q) => naCeste(...T.W(e + q, f), m))) return [e, f];
      }
      return null;
    },
    voziky = (T, s, d, ry = 0) => {
      const v = volne(T, s, d, 2.3, 1.3);
      if (!v) return;
      [s, d] = v;
      const y = T.g(s, d);
      T.B(s, y + 2.3, d, 4.6, 0.1, 2.4, 0x6a7278, ry);
      const c = Math.cos(ry),
        n = Math.sin(ry);
      for (const [a, e] of [[-2.2, -1.1], [2.2, -1.1], [-2.2, 1.1], [2.2, 1.1]]) T.B(s + c * a + n * e, y + 1.15, d - n * a + c * e, 0.09, 2.3, 0.09, 0x6a7278, ry);
      for (let i = 0; i < 9; i++) T.B(s + c * (i * 0.42 - 1.7), y + 0.7, d - n * (i * 0.42 - 1.7), 0.06, 0.55, 1.6, 0xb9bec2, ry);
      T.K(s - c * 2.2, d + n * 2.2, s + c * 2.2, d - n * 2.2, 2, 0.8);
    },
    // vysoka reklamna veza
    pylon = (T, s, d, h, L, ry = 0) => {
      const v = volne(T, s, d, 1.4, 0.4);
      if (!v) return;
      [s, d] = v;
      const y = T.g(s, d),
        c = Math.cos(ry),
        n = Math.sin(ry);
      for (const e of [-1.2, 1.2]) T.B(s + c * e, y + h / 2, d - n * e, 0.3, h, 0.3, 0x6c7479, ry);
      let t = y + h;
      for (const [q, op, b] of L) {
        T.B(s, t - b / 2, d, 4.2, b - 0.12, 0.42, 0xf4f4f2, ry);
        for (const e of [0, Math.PI]) T.S(q, op, s + Math.sin(ry + e) * 0.23, t - b / 2, d + Math.cos(ry + e) * 0.23, 4, b - 0.3, ry + e);
        t -= b;
      }
      T.K(s - c * 1.3, d + n * 1.3, s + c * 1.3, d - n * 1.3, h, 0.25);
    };

  // ================= zarez pred tunelom: oporne mury, kameny obklad, brectan, chodniky
  miesto("zarez", () => {
    for (const c of w.cuts || []) {
      const n = c.p.length / 6,
        q = (i) => c.p.slice(i * 6, i * 6 + 6),
        [x0, z0, y0] = q(0),
        T = mk(x0, z0, 1, 0, y0 - 270),
        E = [];
      for (let i = 0; i < n; i++) {
        const a = q(Math.max(0, i - 2)),
          b = q(Math.min(n - 1, i + 2)),
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          p = q(i);
        E.push({ x: p[0] - x0, z: p[1] - z0, nx: (-(b[1] - a[1]) / l) * c.g, nz: ((b[0] - a[0]) / l) * c.g, y: p[2] - y0, dw: p[3], t: p[4] - y0, b: p[5] - y0 });
      }
      const v = (e, d, y) => [e.x + e.nx * d, y, e.z + e.nz * d],
        Q = (a, b, da, ya0, ya1, yb0, yb1, k, pl) => T.Q([v(a, a.dw + da, ya0), v(b, b.dw + da, yb0), v(b, b.dw + da, yb1), v(a, a.dw + da, ya1)], k, pl);
      for (let i = 0; i < n - 1; i++) {
        const a = E[i],
          b = E[i + 1],
          pa = a.t + 0.95,
          pb = b.t + 0.95,
          la = Math.min(a.y + 1.9, a.t),
          lb = Math.min(b.y + 1.9, b.t);
        Q(a, b, 0, a.y - 0.5, la, b.y - 0.5, lb, i % 2 ? 0x8b6a5b : 0x7f6153);
        Q(a, b, 0, la, pa, lb, pb, 0xccb7a8);
        // rimsa a zadna strana
        Q(a, b, -0.09, pa - 0.05, pa + 0.17, pb - 0.05, pb + 0.17, 0xe2ded4, 1);
        T.Q([v(a, a.dw - 0.09, pa + 0.17), v(b, b.dw - 0.09, pb + 0.17), v(b, b.dw + 0.4, pb + 0.17), v(a, a.dw + 0.4, pa + 0.17)], 0xdad6cb, 1);
        Q(a, b, 0.36, a.t - 0.4, pa + 0.17, b.t - 0.4, pb + 0.17, 0xc6c0b4);
        // chodnik nad murom
        const sa = Math.max(8.5, a.dw + 1),
          sb = Math.max(8.5, b.dw + 1);
        T.Q([v(a, a.dw + 0.3, a.t + 0.03), v(b, b.dw + 0.3, b.t + 0.03), v(b, sb, b.t + 0.03), v(a, sa, a.t + 0.03)], 0xb8b2a6);
        T.Q([v(a, sa, a.t + 0.03), v(b, sb, b.t + 0.03), v(b, b.dw + 9.3, b.b + 0.03), v(a, a.dw + 9.3, a.b + 0.03)], 0xa8a498);
        // chodnik dole s obrubnikom
        T.Q([v(a, 4, a.y + 0.13), v(b, 4, b.y + 0.13), v(b, b.dw, b.y + 0.13), v(a, a.dw, a.y + 0.13)], 0xaaa69c);
        T.Q([v(a, 4, a.y - 0.2), v(b, 4, b.y - 0.2), v(b, 4, b.y + 0.13), v(a, 4, a.y + 0.13)], 0xc9c6bd, 1);
        // brectan previsnuty cez mur: suvisle useky s nepravidelnym spodkom
        const br = Math.sin(i * 0.41 + c.g * 2) + 0.6 * Math.sin(i * 0.17 + 1);
        if (br > 0.25 && a.t - a.y > 1.6)
          for (let k = 0; k < 6; k++) {
            const f = k / 6,
              m = (q) => ({ x: a.x + (b.x - a.x) * q, z: a.z + (b.z - a.z) * q, nx: a.nx, nz: a.nz, dw: a.dw }),
              t = pa + (pb - pa) * f + 0.21,
              hh = Math.min(a.t - a.y + 0.3, 0.35 + br * 0.75 * (0.55 + 0.9 * rnd(i * 6 + k + c.g)));
            Q(m(f), m(f + 0.19), -0.12 - 0.05 * rnd(i * 3 + k), t - hh, t, t - hh * (0.8 + 0.4 * rnd(i + k * 9)), t, [0x33502b, 0x3c5a31, 0x2c4526][(i + k) % 3], 1);
          }
        w.seg(x0 + a.x + a.nx * a.dw, z0 + a.z + a.nz * a.dw, x0 + b.x + b.nx * b.dw, z0 + b.z + b.nz * b.dw, a.y + T.y, b.y + T.y, (a.t - a.y + b.t - b.y) / 2 + 1.05, 0.2);
      }
      for (const e of [E[0], E[n - 1]]) T.Q([v(e, e.dw, e.y - 1), v(e, e.dw + 9.3, e.y - 1), v(e, e.dw + 9.3, e.b + 0.03), v(e, e.dw, e.t + 0.95)], 0xbdb3a6);
      T.end(520);
    }
  });

  // ================= autobusova stanica
  miesto("stanica", () => {
    const X0 = -432,
      Z0 = -298,
      T = mk(X0, Z0),
      { B, R, S, C, D, L, K, g } = T,
      P6 = [[-471.9, -290.3, -448, -316.8], [-467.1, -281.3, -432.7, -316.5], [-452.7, -280.2, -417.6, -316.2], [-437.6, -280.2, -402.3, -315.6], [-422.4, -280.2, -394.7, -307.8], [-407, -280, -391.9, -294.5]];
    P6.forEach(([ax, az, bx, bz], q) => {
      ax -= X0;
      bx -= X0;
      az -= Z0;
      bz -= Z0;
      const l = Math.hypot(bx - ax, bz - az),
        ex = (bx - ax) / l,
        ez = (bz - az) / l,
        ry = Math.atan2(-ez, ex),
        at = (s, d) => [ax + ex * s - ez * d, az + ez * s + ex * d],
        b = (s, y, d, a, h, c, k) => {
          const [u, v] = at(s, d);
          B(u, y + g(u, v), v, a, h, c, k, ry);
        },
        H = 3.55;
      // ostrovcek s dlazbou a zltymi pasmi
      T.plat([at(-0.7, -2.3), at(l + 0.7, -2.3), at(l + 0.7, 2.3), at(-0.7, 2.3)], 0.17, 0xc9c4b8);
      for (const e of [-1.95, 1.95]) L(at(-0.6, e), at(l + 0.6, e), 0.3, 0xe2b93a, 0.185);
      // strecha: biely podhlad, tmavy lem
      b(l / 2, H + 0.05, 0, l + 1.6, 0.06, 6.3, 0xe9e6dc);
      b(l / 2, H + 0.33, 0, l + 1.7, 0.5, 6.5, 0x596066);
      b(l / 2, H + 0.6, 0, l + 1.2, 0.06, 6, 0xe4e6e7);
      const n = Math.max(2, Math.round(l / 4.8));
      for (let i = 0; i <= n; i++)
        for (const e of [-1.45, 1.45]) {
          const s = 0.8 + ((l - 1.6) * i) / n;
          b(s, H / 2, e, 0.17, H, 0.17, 0xf1f1ed);
          const [u, v] = at(s, e);
          K(u, v, u, v, 3.4, 0.1);
        }
      for (let i = 0; i < n; i++) {
        const s = 0.8 + ((l - 1.6) * (i + 0.5)) / n,
          [u, v] = at(s, 0);
        if (i % 2 === 0) {
          for (const e of [0, Math.PI]) {
            const [u2, v2] = at(s, e ? -0.3 : 0.3);
            lavicka(T, u2, v2, ry + e, g(u, v) + 0.16);
          }
          K(...at(s - 0.8, 0), ...at(s + 0.8, 0), 0.8, 0.35);
        } else {
          b(s, 1.5, 0, 0.09, 2.7, 0.09, 0x4c5358);
          for (const e of [0, Math.PI]) S(`${q * 2 + 1 + (e ? 1 : 0)}`, { bg: "#0c4a94", px: 40 }, u + Math.sin(ry + e) * 0.07, g(u, v) + 2.5, v + Math.cos(ry + e) * 0.07, 0.62, 0.62, ry + e);
          for (const e of [0, Math.PI]) S("ODCHODY\nPRÍCHODY", { bg: "#f1efe6", fg: "#23303a", px: 40 }, u + Math.sin(ry + e) * 0.07, g(u, v) + 1.5, v + Math.cos(ry + e) * 0.07, 0.7, 0.9, ry + e);
          kos(T, ...at(s + 0.9, 0), g(u, v) + 0.16);
        }
      }
      // tabula odchodov na celnej strane, kvetinace na koncoch
      const [u, v] = at(-0.2, 0);
      B(u, g(u, v) + 2.75, v, 1.5, 1.15, 0.2, 0x23272a, ry - Math.PI / 2);
      for (const e of [0, Math.PI]) S("", { draw: odchody, px: 120 }, u + Math.sin(ry - Math.PI / 2 + e) * 0.12, g(u, v) + 2.75, v + Math.cos(ry - Math.PI / 2 + e) * 0.12, 1.4, 1.05, ry - Math.PI / 2 + e);
      for (const s of [0.4, l - 0.4]) kvetinac(T, ...at(s, 0), g(...at(s, 0)) + 0.1);
      // biele ciary odstavnych miest
      for (const e of [-3.4, 3.4]) L(at(1, e), at(l - 1, e), 0.12);
    });
    // priechod pred stanicou
    for (let i = 0; i < 9; i++) for (const s of [-36.5, 31]) L([s + i * 1.1, 21.5], [s + i * 1.1, 24.6], 0.55, 0xededea);
    autobus(T, -23.5, -2.5, Math.atan2(26.5, 24), 0xf2f2ee, 0x1f5fa8);
    autobus(T, 8.6, -4.6, Math.atan2(36, 35), 0xe9b52c, 0x2b2f33);
    autobus(T, 23.6, -5.4, Math.atan2(36, 35), 0xf2f2ee, 0xb5262b);
    autobus(T, 40.2, -8, Math.atan2(28, 28) + Math.PI, 0xf2f2ee, 0x2d8a4a);
    // velky napis na dvoch stlpoch
    for (const s of [-43, -33.5]) {
      B(s, g(s, 19) + 2.4, 19, 0.18, 4.8, 0.18, 0x596066);
      K(s, 19, s, 19, 4.8, 0.12);
    }
    B(-38.2, g(-38, 19) + 4.5, 19, 10.6, 1.25, 0.2, 0x0c4a94);
    for (const e of [0, Math.PI]) S("AUTOBUSOVÁ STANICA PRIEVIDZA", { bg: "#0c4a94", px: 60 }, -38.2, g(-38, 19) + 4.5, 19 + (e ? -0.12 : 0.12), 10.3, 1.1, e);
    // kruhovy objazd: dlazdena kupola, obrubnik, cervenobiele sipky
    const rx = -46,
      rz = 31.2,
      ry = g(rx, rz);
    C(rx, ry - 0.3, rz, 6.7, 6.6, 0.44, 0xe0ddd4, 32);
    C(rx, ry, rz, 6.2, 4.2, 0.36, 0x9b948a, 32);
    C(rx, ry + 0.36, rz, 4.2, 0.4, 0.14, 0x8f887e, 32);
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.5,
        u = rx + Math.sin(a) * 5.1,
        v = rz + Math.cos(a) * 5.1;
      R([u, ry, v], [u, ry + 1.7, v], 0.035, 0x8b9094);
      S("", { draw: sipka, px: 48 }, u + Math.sin(a) * 0.04, ry + 1.45, v + Math.cos(a) * 0.04, 0.8, 0.8, a);
      K(u, v, u, v, 1.7, 0.08);
    }
    // osvetlovaci stoziar
    R([-22, g(-22, -27), -27], [-22, g(-22, -27) + 21, -27], 0.16, 0x7d858a, 7);
    B(-22, g(-22, -27) + 21, -27, 3, 0.5, 0.6, 0x5a6166);
    K(-22, -27, -22, -27, 20, 0.2);
    // stanok s obcerstvenim
    const y = g(44, 12);
    B(44, y + 1.35, 11, 4.4, 2.7, 3, 0xe9e2d0);
    B(44, y + 2.85, 11, 5, 0.3, 3.8, 0xa8332b);
    B(44, y + 1.6, 12.55, 3.2, 1.1, 0.08, GLASS);
    S("BUFET", { bg: "#a8332b" }, 44, y + 2.45, 12.62, 2.6, 0.5);
    for (const [a, b, c, d] of [[41.8, 9.5, 46.2, 9.5], [41.8, 12.5, 46.2, 12.5], [41.8, 9.5, 41.8, 12.5], [46.2, 9.5, 46.2, 12.5]]) K(a, b, c, d, 2.8, 0.1);
    T.end(560);
    // zeleznicna stanica
    const Zs = stenaDomu(-484, -300, 0.85, 0.5, 14);
    if (Zs) {
      Zs.S("PRIEVIDZA", { bg: "#0c4a94" }, Zs.l / 2, Math.min(5.2, Zs.h - 0.8), 0.12, 5.4, 0.9);
      dvere(Zs, Zs.l / 2, 0.3, 0.05, 2.6, 2.6);
      Zs.end();
    }
  });

  // ================= skola piaristov a namestie
  miesto("piaristi", () => {
    const at = (u, v) => [-235.3 + u * 0.9816 - v * 0.1907, -106.3 + u * 0.1907 + v * 0.9816],
      a = at(60.9, 0),
      T = stena(a, at(-1.8, 0), 2.1),
      { B, R, S, C, D, L, K, g } = T,
      ST = 0xb9b0a0;
    // chodnik popri priecelí a namestie s ruzovymi pasmi
    D([[2, 0.15], [58, 0.15], [58, 7.6], [2, 7.6]], 0xcdc3b2, 0.09);
    for (let s = 6; s < 58; s += 5) D([[s, 0.2], [s + 0.55, 0.2], [s + 0.55, 7.5], [s, 7.5]], 0xb98f7f, 0.105);
    // hlavny vchod: kamenny portal s oblukom, dvojkridlove dvere, schodiky
    const v = 30.5,
      y = g(v, 1.4);
    for (let i = 0; i < 3; i++) B(v, y + 0.09 + i * 0.17, 1.5 - i * 0.36, 5 - i * 0.7, 0.18, 1.6, ST);
    B(v, y + 2.2, 0.08, 3.5, 3.5, 0.3, 0xc9bfae);
    T.G.push(col(new THREE.CylinderGeometry(1.75, 1.75, 0.3, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(v, y + 3.9, 0.08), 0xc9bfae));
    B(v, y + 1.95, 0.2, 2.3, 2.9, 0.16, 0x4e2f1c);
    T.G.push(col(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 18, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(v, y + 3.4, 0.22), 0x3a2416));
    B(v, y + 1.95, 0.3, 0.07, 2.9, 0.06, 0x2c1a10);
    for (const e of [-0.6, 0.6]) for (const h of [1.2, 2.6]) B(v + e, y + h, 0.3, 0.75, 1, 0.04, 0x5f3b24);
    for (const e of [-0.18, 0.18]) B(v + e, y + 1.8, 0.35, 0.05, 0.3, 0.06, 0xc9a94a);
    S("PIARISTICKÁ ŠKOLA", { bg: "#e9ddb8", fg: "#4a2f18", w: 600, px: 70 }, v, y + 6.5, 0.12, 9.5, 0.95);
    S("GYMNÁZIUM · ZÁKLADNÁ ŠKOLA", { bg: "#e9ddb8", fg: "#4a2f18", w: 500, px: 40 }, v, y + 5.8, 0.12, 7, 0.42);
    // rimsy, soklové pasy a naroznice
    B(31.3, 5.2 - 0.2, 0.05, 62.2, 0.16, 0.14, 0xf6efdb);
    B(31.3, 11.2, 0.1, 62.6, 0.34, 0.26, 0xf6efdb);
    for (const s of [0.6, 20.4, 40.6, 62]) B(s, 5.6, 0.06, 0.7, 11.2, 0.12, 0xf6efdb);
    // pametna tabula, lampy na stene
    B(v + 3, y + 2.2, 0.1, 0.8, 1.1, 0.06, 0x3c3a38);
    S("1666", { fg: "#e3d6a8", px: 34 }, v + 3, y + 2.3, 0.14, 0.6, 0.3);
    // stromy a kvety pozdlz: kvetinace, lavicky, lampy s tanierom
    const lampa = (s, d) => {
      const h = g(s, d);
      C(s, h, d, 0.12, 0.09, 0.3, 0x6b4f3e, 8);
      R([s, h, d], [s, h + 3.6, d], 0.055, 0x6b4f3e, 6);
      C(s, h + 3.55, d, 0.13, 0.16, 0.42, 0xf3e6c4, 8);
      C(s, h + 3.97, d, 0.62, 0.12, 0.13, 0x5d4436, 16);
      K(s, d, s, d, 3.6, 0.09);
    };
    for (const s of [12, 24, 37, 49]) lampa(s, 7.9);
    for (const s of [17, 43]) {
      lavicka(T, s, 6.6, Math.PI, undefined, 0x5b5f62);
      kvetinac(T, s + 1.9, 6.6);
      kos(T, s - 1.5, 6.6);
    }
    for (const s of [v - 3.4, v + 4.6]) kvetinac(T, s, 1.2);
    T.end(480);

    // ---- namestie severovychodne od kostola
    const M = mk(-164, -116);
    {
      const { B, R, S, C, D, L, K, g } = M,
        lampa = (s, d) => {
          const h = g(s, d);
          C(s, h, d, 0.12, 0.09, 0.3, 0x6b4f3e, 8);
          R([s, h, d], [s, h + 3.6, d], 0.055, 0x6b4f3e, 6);
          C(s, h + 3.55, d, 0.13, 0.16, 0.42, 0xf3e6c4, 8);
          C(s, h + 3.97, d, 0.62, 0.12, 0.13, 0x5d4436, 16);
          K(s, d, s, d, 3.6, 0.09);
        },
        q = [[-14.6, 9.3], [12.4, 14.4], [12.4, -11], [-11.6, -15.2]],
        mix = (a, b) => [0, 1].map((k) => (q[0][k] * (1 - a) + q[1][k] * a) * (1 - b) + (q[3][k] * (1 - a) + q[2][k] * a) * b);
      D(q, 0xd3cabb, 0.09);
      for (let i = 0; i <= 6; i++) {
        const a = Math.min(0.978, i / 6);
        D([mix(a, 0), mix(a + 0.022, 0), mix(a + 0.022, 1), mix(a, 1)], 0xbf9484, 0.105);
      }
      for (let i = 0; i <= 9; i++) {
        const b = Math.min(0.988, i / 9);
        D([mix(0, b), mix(1, b), mix(1, b + 0.012), mix(0, b + 0.012)], 0xc6a294, 0.106);
      }
      // stlp so sochou na stupnoch
      const y = g(0, 0);
      [[2.5, 0.2], [2, 0.2], [1.5, 0.24]].reduce((h, [r, e]) => (C(0, h, 0, r, r, e, 0xb3aa9a, 8), h + e), y);
      B(0, y + 1.35, 0, 1.25, 1.45, 1.25, 0xc6bdac);
      B(0, y + 2.14, 0, 1.5, 0.14, 1.5, 0xb3aa9a);
      C(0, y + 2.2, 0, 0.36, 0.29, 4, 0xcdc4b3, 14);
      B(0, y + 6.3, 0, 0.9, 0.22, 0.9, 0xb3aa9a);
      C(0, y + 6.4, 0, 0.36, 0.17, 1.15, 0xc9a84c, 9);
      M.G.push(col(new THREE.IcosahedronGeometry(0.17, 1).translate(0, y + 7.72, 0), 0xc9a84c));
      for (const e of [-1, 1]) R([0.12 * e, y + 7.35, 0], [0.42 * e, y + 7.05, 0.18], 0.05, 0xc9a84c);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        K(Math.cos(a) * 1.9, Math.sin(a) * 1.9, Math.cos(a + 0.785) * 1.9, Math.sin(a + 0.785) * 1.9, 1.4, 0.1);
      }
      // kamenne lavicky, lampy, kvetinace
      for (const [s, d, r] of [[-6, 0.5, 1.57], [6, 0, 1.57], [0.5, -6, 0], [-0.5, 6, 0], [-8.5, -9.5, 0.2], [8, 8, 0.2]]) {
        const h = g(s, d);
        B(s, h + 0.46, d, 2.3, 0.14, 0.6, 0x4b4e50, r);
        B(s, h + 0.22, d, 1.9, 0.4, 0.36, 0x5c5f61, r);
        K(s - Math.cos(r), d + Math.sin(r), s + Math.cos(r), d - Math.sin(r), 0.55, 0.3);
      }
      for (const [s, d] of [[-10, 5], [-9.5, -5], [3.5, 10.5], [10.6, 3], [10.6, -8], [-2, -11.5]]) lampa(s, d);
      for (const [s, d] of [[-4.5, 7.5], [4.4, 8.6], [-5.5, -8.5], [5, -9]]) kvetinac(M, s, d);
      for (const [s, d] of [[-7.4, 1.6], [7.4, 1.2]]) kos(M, s, d);
      // schodiky k chodniku na vychodnej strane
      for (let i = 0; i < 2; i++) B(12.9 + i * 0.35, g(12.8, 2) + 0.03 - i * 0.1, 2, 0.36, 0.2, 20, 0x6b6e70);
      // dva dreveny stanky a stoliky pred cukrarnou
      for (const [s, d, t, k] of [[8.6, -4.2, "KVETY", "#2f7a3a"], [-9.8, 0.6, "ZMRZLINA", "#c9487d"]]) {
        const h = g(s, d),
          e = s < 0 ? 1 : -1;
        B(s, h + 1.2, d, 2.2, 2.4, 2.8, 0x8a5f3a);
        B(s + e * 0.35, h + 2.55, d, 3.4, 0.16, 3.4, k);
        B(s + e * 1.12, h + 1.45, d, 0.06, 1, 2, 0x2a2420);
        B(s + e * 1.25, h + 0.95, d, 0.36, 0.06, 2.2, 0xc79a62);
        S(t, { bg: k }, s + e * 1.16, h + 2.18, d, 2.3, 0.4, (e * Math.PI) / 2);
        for (const [a, b, c, f] of [[-1.1, -1.4, 1.1, -1.4], [-1.1, 1.4, 1.1, 1.4], [-1.1, -1.4, -1.1, 1.4], [1.1, -1.4, 1.1, 1.4]]) K(s + a, d + b, s + c, d + f, 2.5, 0.08);
      }
      for (let i = 0; i < 5; i++) B(7.2, g(7.2, -3 - i * 0.5) + 0.3, -3 - i * 0.55, 0.45, 0.55, 0.4, [0xd2432f, 0xe8b52a, 0xd46a9f, 0xf0f0ea, 0x8a4fb0][i]);
      slnecnik(M, -6.8, 3.4, g(-6.8, 3.4), 0xb3372c);
      slnecnik(M, -6.4, -2.6, g(-6.4, -2.6), 0xe8dcc0);
    }
    M.end(480);

    // ---- schody z ulice A. Hlinku ku skole, vedla nich obchod
    const H = mk(-206.6, -128.2, 1, 0);
    {
      const { B, R, S, K, g } = H,
        y0 = 0,
        y1 = g(0, 6.6),
        n = Math.max(6, Math.round((y1 - y0) / 0.165)),
        run = 5.6 / n,
        W2 = 1.9;
      for (let i = 0; i < n; i++) B(0, y0 + ((y1 - y0) * (i + 1)) / n - 0.5 + 0.03, 0.6 + run * (i + 0.5), W2 * 2, 1, run + 0.02, i & 1 ? 0xb4aea2 : 0xa9a397);
      B(0, y1 - 0.42, 6.9, W2 * 2, 0.96, 1.5, 0xb4aea2);
      for (const e of [-W2 - 0.16, W2 + 0.16]) {
        for (let i = 0; i < 6; i++) B(e, y0 + (y1 - y0) * ((i + 0.5) / 6) - 0.2, 0.5 + 5.8 * ((i + 0.5) / 6), 0.3, 1.6, 1, 0x8d8b86);
        R([e, y0 + 1.3, 0.4], [e, y1 + 1.2, 6.4], 0.028, 0x5d6266);
        for (let i = 0; i < 5; i++) R([e, y0 + (y1 - y0) * (i / 4) + 0.3, 0.4 + 1.5 * i], [e, y0 + (y1 - y0) * (i / 4) + 1.27, 0.4 + 1.5 * i], 0.022, 0x5d6266);
        K(e, 0.4, e, 6.4, 1.5, 0.15);
      }
      // zahony s kvetmi vlavo
      for (let i = 0; i < 26; i++) {
        const s = 2.9 + rnd(i) * 5,
          d = 0.6 + rnd(i + 40) * 5.4,
          h = g(s, d);
        H.G.push(col(new THREE.IcosahedronGeometry(0.2 + 0.2 * rnd(i + 9), 1).translate(s, h + 0.15, d), i % 3 === 0 ? 0xe88a1f : i % 3 === 1 ? 0x4c7f35 : 0xc9d8a0));
      }
    }
    H.end();
    const O = stenaDomu(-214, -122, -0.17, -0.98, 8);
    if (O) {
      O.B(O.l / 2, 0.7, 0.05, O.l, 1.5, 0.1, 0xa8362c);
      O.S("DETSKÁ MÓDA", { bg: "#d9dde0", fg: "#26282a" }, O.l / 2, 3.3, 0.1, Math.min(6, O.l - 0.4), 0.7);
      O.B(O.l / 2, 2.1, 0.07, O.l - 1.6, 1.5, 0.08, GLASS);
      O.end();
    }
    const O2 = stenaDomu(-226, -122, -0.17, -0.98, 8);
    if (O2) {
      O2.S("KNIHY · PAPIER", { bg: "#3560a0" }, O2.l * 0.28, 3.2, 0.12, Math.min(4.4, O2.l * 0.44), 0.6);
      O2.S("CUKRÁREŇ", { bg: "#b1476f" }, O2.l * 0.75, 3.2, 0.12, Math.min(4, O2.l * 0.4), 0.6);
      for (const s of [0.28, 0.75]) O2.B(O2.l * s, 2.75, 0.6, O2.l * 0.4, 0.07, 1.2, s < 0.5 ? 0x3560a0 : 0xb1476f, 0, 0.25);
      O2.end();
    }
  });

  // ================= Socialna poistovna: zelene pasy medzi oknami
  miesto("poistovna", () => {
    const b = dom(185, 163, 3),
      y = b?.y ?? 0.8,
      H = 26.4,
      GR = 0x4f9c4a,
      G2 = 0x7dbb68,
      fas = (a, c, vchod) => {
        const T = stena(a, c, y),
          { B, S, K, g } = T,
          l = T.l,
          n = Math.round((l - 2) / 3.1),
          m = (l - 2) / n;
        for (let f = 0; f < 8; f++) {
          const yb = 0.5 + f * 3.2;
          if (f) B(l / 2, yb + 0.42, 0.07, l - 1.6, 1.15, 0.14, f % 2 ? GR : G2);
          B(l / 2, yb + 1.85, 0.03, l - 1.8, 1.65, 0.1, GLASS);
          for (let i = 0; i <= n * 2; i++) B(1 + (m * i) / 2, yb + 1.85, 0.08, i & 1 ? 0.08 : 0.34, 1.7, 0.1, 0xf3f5ee);
        }
        B(l / 2, H - 0.35, 0.12, l + 0.3, 1, 0.3, GR);
        if (vchod) {
          const s = l * 0.5,
            y0 = g(s, 2.6);
          S("SOCIÁLNA POISŤOVŇA", { bg: "#2f7f36", px: 64 }, s, H - 1.95, 0.3, 20, 1.9);
          B(s, 3.65, 2, 11, 0.36, 4, GR);
          B(s, 3.44, 2, 10.6, 0.08, 3.7, 0xeef0ea);
          S("SOCIÁLNA POISŤOVŇA · POBOČKA PRIEVIDZA", { bg: "#2f7f36", px: 40 }, s, 3.66, 4.03, 10.4, 0.34);
          for (const e of [-4.8, 4.8]) {
            B(s + e, (3.5 + y0) / 2, 3.6, 0.34, 3.5 - y0, 0.34, 0xe9ece4);
            K(s + e, 3.6, s + e, 3.6, 3.4, 0.2);
          }
          dvere(T, s, 0.35, 0.1, 5, 2.8);
          const k = Math.max(1, Math.round((0.35 - y0) / 0.16));
          for (let i = 0; i < k; i++) B(s, y0 + ((0.35 - y0) * (i + 1)) / k - 0.4, 3.9 - i * 0.34 - 1.2, 9.4, 0.8, 2.6, 0xb8b4a9);
          vlajka(T, s - 8, 5, 7, 0xffffff);
          vlajka(T, s - 9.6, 5, 7, 0x1f4fa0);
          vlajka(T, s - 11.2, 5, 7, 0x2f7f36);
          for (const e of [-7, 7]) lavicka(T, s + e, 3, 0);
        }
        T.end(700);
      };
    fas([178, 136.5], [179.6, 188.9], 1);
    fas([192.1, 188.5], [190.6, 136.2], 0);
    // stity: zvisle zelene panely
    for (const [a, c] of [[[190.6, 136.2], [178, 136.5]], [[179.6, 188.9], [192.1, 188.5]]]) {
      const T = stena(a, c, y);
      T.B(T.l / 2, H / 2, 0.06, T.l * 0.5, H - 1, 0.12, GR);
      T.B(T.l / 2, H / 2, 0.1, T.l * 0.16, H - 1, 0.12, G2);
      T.S("SP", { bg: "#2f7f36", px: 60 }, T.l / 2, H - 3.4, 0.2, 3, 2);
      T.end(700);
    }
  });

  // ================= vezovy dom s kaviarnou na najvyssom podlazi
  miesto("topkafe", () => {
    const y = -5.4,
      LG = { fg: "#ffd21f", px: 60 };
    const V9 = w.bld.find((b) => b.m > 20 && Math.hypot((b.x0 + b.x1) / 2 + 1041, (b.z0 + b.z1) / 2 + 308) < 8),
      p9 = V9?.p[0] || [];
    for (let i = 0, j = p9.length - 2; i < p9.length; j = i, i += 2) {
      const l = Math.hypot(p9[i] - p9[j], p9[i + 1] - p9[j + 1]);
      if (l < 0.6) continue;
      const T = stena([p9[i], p9[i + 1]], [p9[j], p9[j + 1]], V9.y);
      // presklena terasova stena s tmavym lemom, na dlhsich stranach napis
      T.B(l / 2, V9.m + 1.05, 0.06, l + 0.1, 2.2, 0.14, 0x24272a);
      T.B(l / 2, V9.m + 2.35, 0.2, l + 0.7, 0.24, 0.9, 0x35393d);
      if (l > 4) T.S("TOP KAFÉ", LG, l / 2, V9.m + 1.15, 0.2, Math.min(8.4, l - 0.5), 1.35);
      T.end(900);
    }
    const T = mk(-1041, -308, 0.31, -0.95, y),
      { B, R, S, K } = T;
    // zabradlie terasy, slnecniky, svetielka
    for (const [s, d, a] of [[0, -6.4, 0], [0, 6.4, 0]]) {
      T.glass([[s - 6, 26.4, d], [s + 6, 26.4, d], [s + 6, 27.4, d], [s - 6, 27.4, d]]);
      R([s - 6, 27.42, d], [s + 6, 27.42, d], 0.03, 0xc4c8cb);
    }
    B(0, 30.1, 0, 0.5, 1.9, 7, 0x24272a);
    for (const e of [0, Math.PI]) S("TOP KAFÉ", LG, e ? -0.28 : 0.28, 30.1, 0, 6.8, 1.6, Math.PI / 2 + e);
    T.end(900);
    const V = stenaDomu(-1034.5, -311, 0.95, 0.31, 6);
    if (V) {
      V.B(V.l / 2, 3.1, 0.9, 4.4, 0.14, 1.8, 0x24272a);
      V.S("TOP KAFÉ · 9. poschodie", { bg: "#24272a", fg: "#ffd21f" }, V.l / 2, 3.55, 0.14, Math.min(5.4, V.l), 0.6);
      dvere(V, V.l / 2, 0.3, 0.06, 2.2, 2.5);
      V.end();
    }
  });

  // ================= nakupne centrum: zvisle sive pruhy, farebne napisy, vchody, reklamna veza
  miesto("korzo", () => {
    const y = -4.4,
      SED = [0x8e9398, 0xb7bbbe, 0x6c7277, 0xd2d5d7, 0xa1a6aa, 0x585e63],
      pruhy = (T, h, d = 0.06) => {
        for (let s = 0, i = 0; s < T.l - 0.05; i++) {
          const a = Math.min(T.l - s, 1.1 + 2.6 * rnd(i * 1.9 + T.l));
          T.B(s + a / 2, h / 2 - 0.1, d, a - 0.03, h - 0.1, 0.12, SED[Math.floor(rnd(i * 7.3 + T.l) * 6)]);
          s += a;
        }
      },
      T = stena([-1209.4, -884.8], [-996.9, -926.4], y),
      { B, S, K, g } = T;
    pruhy(T, 10);
    const OB = [["MÓDA", "#1d2b6b"], ["OBUV", "#a3201a"], ["DROGÉRIA", "#0f7a6a"], ["ŠPORT", "#1f5fa0"], ["HRAČKY", "#e0761a"], ["ELEKTRO", "#24507d"], ["KNIHY", "#5a2f6a"], ["NÁBYTOK", "#6d4a2c"], ["KLENOTY", "#7a6220"], ["POTRAVINY", "#1d6b3a"]];
    OB.forEach(([t, c], i) => {
      const s = 12 + i * 20.6;
      B(s, 7.1, 0.2, 8.4, 2.1, 0.2, c);
      S(t, { bg: c }, s, 7.1, 0.32, 8, 1.8);
      if (i % 3 === 1) {
        // presklený vchod so strieskou
        B(s, 2.4, 0.5, 10, 4.9, 1, 0x5a6066);
        dvere(T, s, 0.1, 1.02, 8.6, 4);
        B(s, 4.75, 1.8, 12, 0.3, 3.6, 0xe2452b);
        for (const e of [-5.6, 5.6]) {
          B(s + e, 2.3, 3.3, 0.22, 4.8, 0.22, 0xdfe3e6);
          K(s + e, 3.3, s + e, 3.3, 4, 0.13);
        }
        S("VSTUP", { bg: "#e2452b", px: 40 }, s, 4.75, 3.62, 2.4, 0.28);
        for (const e of [-8, 8]) kvetinac(T, s + e, 2.6);
      } else {
        for (const e of [-2.6, 2.6]) {
          B(s + e, 1.9, 0.12, 4.6, 3, 0.1, FR);
          B(s + e, 1.9, 0.16, 4.3, 2.7, 0.08, GLASS);
        }
      }
    });
    for (const s of [54, 118, 176]) voziky(T, s, 12, 0);
    T.end(700);
    // vyssia cast s velkym nazvom
    const V = stena([-1235.7, -879.6], [-1209.4, -884.8], y);
    pruhy(V, 14, 0.07);
    V.B(V.l / 2, 10.6, 0.22, 20, 3.6, 0.24, 0x2c3034);
    V.S("KORZO", { bg: "#2c3034", draw: kruhy, l: 1.3, px: 96 }, V.l / 2, 10.6, 0.36, 19, 3.2);
    V.end(900);
    for (const [a, c, h] of [[[-1005.6, -970.9], [-1218.1, -929.3], 10], [[-996.9, -926.4], [-1005.6, -970.9], 10], [[-1218.1, -929.3], [-1244.4, -924.2], 14], [[-1244.4, -924.2], [-1235.7, -879.6], 14]]) {
      const Q = stena(a, c, y);
      pruhy(Q, h, 0.07);
      if (h === 14 && Q.l > 40) Q.S("KORZO", { bg: "#2c3034", draw: kruhy, l: 1.3, px: 96 }, Q.l / 2, 10.6, 0.2, 19, 3.2);
      Q.end(700);
    }
    const N = mk(-1148, -846, 0.98, -0.19);
    pylon(N, 0, 0, 13, [["KORZO", { bg: "#2c3034", draw: kruhy, l: 1.3, px: 60 }, 2.2], ["MÓDA", { bg: "#1d2b6b" }, 1.3], ["ŠPORT", { bg: "#1f5fa0" }, 1.3], ["POTRAVINY", { bg: "#1d6b3a" }, 1.3]]);
    N.end(800);
    const O = stenaDomu(-1111, -898, 0.19, 0.98, 10);
    if (O) {
      O.B(O.l / 2, 3.2, 0.1, O.l, 0.8, 0.14, 0xe0761a);
      O.S("BISTRO", { bg: "#e0761a" }, O.l / 2, 3.2, 0.2, Math.min(4, O.l - 0.4), 0.7);
      for (let i = 0; i < 3; i++) slnecnik(O, 2 + i * 4, 4, O.g(2 + i * 4, 4), i & 1 ? 0xf0ead8 : 0xe0761a);
      O.end();
    }
  });

  // ================= dva velke supermarkety
  miesto("kupland", () => {
    const RED = "#d3151c";
    for (const [a, c, y0, h, vs] of [[[-1190.1, -535.8], [-1211.5, -474.9], -1174, 7, 0.62], [[151.2, -1299.9], [206.9, -1268.4], 196, 8, 0.82]]) {
      const b = dom((a[0] + c[0]) / 2 + (y0 < 0 ? 12 : 0), (a[1] + c[1]) / 2 - (y0 < 0 ? 0 : 12), 6),
        T = stena(a, c, b?.y ?? w.h(...a)),
        { B, S, K, g } = T,
        l = T.l;
      for (let s = 0, i = 0; s < l - 0.05; i++) {
        const q = Math.min(l - s, 6 + 5 * rnd(i * 3.1 + l));
        B(s + q / 2, h / 2, 0.05, q - 0.06, h - 0.1, 0.1, [0xc3c7ca, 0x8d9499, 0x61686e, 0xaab0b4][i % 4]);
        s += q;
      }
      B(l / 2, h - 0.25, 0.14, l, 0.5, 0.2, 0x4d5459);
      const s = l * vs;
      B(s, 2.1, 2.2, 15, 0.1, 4.4, 0xe9e9e6);
      B(s, 3.4, 2.3, 15.4, 0.7, 4.8, 0x565d62);
      B(s, 1.6, 0.9, 13.6, 3.2, 1.6, 0x6d757a);
      dvere(T, s, 0.05, 1.74, 6, 2.8);
      for (const e of [-7.3, -2.5, 2.5, 7.3]) {
        B(s + e, 1.6, 4.4, 0.2, 3.4, 0.2, 0xdfe3e6);
        K(s + e, 4.4, s + e, 4.4, 3.3, 0.12);
      }
      S("KUPLAND", { bg: "#ffffff", fg: RED, px: 56 }, s, 3.4, 4.73, 7.6, 0.6);
      B(s, h + 0.6, 0.5, 12.4, 3, 0.4, 0xffffff);
      S("KUPLAND", { bg: RED, draw: kosik, l: 1, px: 90 }, s, h + 0.6, 0.72, 12, 2.6);
      for (const e of [0.14, 0.3, 0.44]) {
        B(l * e, 3.3, 0.14, 4.4, 2.9, 0.1, 0x3a4046);
        S("", { draw: ovocie, px: 90 }, l * e, 3.6, 0.22, 4.1, 2);
        S("ČERSTVÉ KAŽDÝ DEŇ", { bg: RED, px: 30 }, l * e, 2.25, 0.22, 4.1, 0.55);
      }
      voziky(T, l * 0.34, 14, 0);
      voziky(T, l * 0.6, 18, 0);
      for (const e of [-10, 10]) kvetinac(T, s + e, 2.2);
      pylon(T, l * 0.96, 11, 12, [["", { bg: RED, draw: kosikS, px: 70 }, 2.6], ["KUPLAND", { bg: RED }, 1.2], ["7:00 – 21:00", { bg: "#ffffff", fg: RED }, 1.2]]);
      T.end(800);
    }
  });

  // ================= rychle obcerstvenie
  miesto("mekac", () => {
    const y = dom(-1534, -568, 6)?.y ?? -4.9,
      WO = [0x7a3f28, 0x8a4a30, 0x6c3622],
      H = 5.2,
      okolo = (a, c, f) => {
        const T = stena(a, c, y),
          { B } = T;
        B(T.l / 2, H - 0.45, 0.2, T.l + 0.4, 1.5, 0.5, 0x3d4740);
        B(T.l / 2, H + 0.32, 0.2, T.l + 0.5, 0.08, 0.6, 0xf2b01e);
        for (let s = 0.2, i = 0; s < T.l; s += 0.42, i++) if (!f?.(s)) B(s, 1.95, 0.07, 0.36, 3.9, 0.12, WO[i % 3]);
        return T;
      };
    {
      const T = okolo([-1554.9, -568.5], [-1519.2, -555.8], (s) => s > 13 && s < 35),
        { B, S, K, g } = T;
      for (let s = 14.5; s < 34; s += 3.25) {
        B(s, 1.95, 0.05, 3.1, 3.5, 0.1, FR);
        B(s, 1.95, 0.1, 2.9, 3.3, 0.06, GLASS);
      }
      dvere(T, 25.6, 0.05, 0.14, 2.6, 2.7);
      S("MEKÁČ", { bg: "#3d4740", draw: burger, l: 1, px: 80 }, 28.6, H - 0.42, 0.47, 7.4, 1.3);
      S("KÁVIČKA", { bg: "#8c1f1f", px: 40 }, 15.2, 2.9, 0.16, 2.6, 0.55);
      vlajka(T, 18, 8, 8, 0x2f4a3a, burger);
      vlajka(T, 20.6, 8, 8, 0xa3201a, burger);
      vlajka(T, 23.2, 8, 8, 0x2f4a3a, burger);
      for (let i = 0; i < 4; i++) slnecnik(T, 28 + (i % 2) * 3.8, 3.2 + (i >> 1) * 3.4, g(28 + (i % 2) * 3.8, 3.2 + (i >> 1) * 3.4), i & 1 ? 0xf2b01e : 0xa3201a);
      for (const s of [26, 34.5]) kvetinac(T, s, 2);
      T.end(520);
    }
    {
      const T = okolo([-1519.2, -555.8], [-1514.7, -568.8]);
      T.S("MEKÁČ", { bg: "#3d4740", draw: burger, l: 1, px: 80 }, T.l / 2, H - 0.42, 0.47, 7.4, 1.3);
      T.end(520);
    }
    {
      // vydajne okienko pre auta na severnej strane
      const T = okolo([-1514.7, -568.8], [-1550.4, -581.3]),
        { B, S, K, g } = T;
      for (const s of [9, 17]) {
        B(s, 1.9, 0.3, 2.2, 1.7, 0.5, 0x3d4740);
        B(s, 2, 0.56, 1.7, 1.1, 0.05, GLASS);
        B(s, 3, 0.7, 3, 0.12, 1.4, 0xf2b01e);
      }
      S("VÝDAJ DO AUTA", { bg: "#f2b01e", fg: "#26282a" }, 13, 3.4, 0.2, 4.6, 0.55);
      for (const s of [26, 30]) {
        const h = g(s, 6);
        B(s, h + 1.5, 6, 2.2, 1.9, 0.2, 0x26282a);
        B(s, h + 0.3, 6, 0.2, 0.7, 0.2, 0x26282a);
        S("BURGER 4,90\nHRANOLKY 1,90\nKOLA 1,50\nKÁVA 1,70", { bg: "#26282a", fg: "#ffe9a8", px: 90 }, s, h + 1.55, 5.88, 2, 1.6, Math.PI);
        K(s - 1, 6, s + 1, 6, 2.4, 0.12);
      }
      T.end(520);
    }
    okolo([-1550.4, -581.3], [-1554.9, -568.5]).end(520);
  });

  // ================= sportovy rezort
  miesto("rezort", () => {
    const y = dom(-1812, -262, 6)?.y ?? -6.4,
      T = stena([-1813.1, -255.9], [-1804.2, -277.1], y),
      { B, S, K, g } = T,
      l = T.l;
    S("RM REZORT", { bg: "#f7f7f4", fg: "#5a3216", px: 70 }, l * 0.5, 6.25, 0.14, 9, 0.85);
    B(l * 0.5, 3.4, 1.8, 7.4, 0.28, 3.6, 0x6b3d1e);
    for (const e of [-3.4, 3.4]) {
      B(l * 0.5 + e, 1.65, 3.3, 0.24, 3.4, 0.24, 0x6b3d1e);
      K(l * 0.5 + e, 3.3, l * 0.5 + e, 3.3, 3.3, 0.14);
    }
    dvere(T, l * 0.5, 0.1, 0.1, 4, 2.7);
    S("FITNESS · SQUASH · WELLNESS", { bg: "#6b3d1e", px: 44 }, l * 0.5, 3.4, 3.62, 6.6, 0.26);
    for (const [s, k] of [[1, 0x6b3d1e], [2.6, 0xf4f4f0], [4.2, 0x6b3d1e]]) vlajka(T, s, 1.4, 7.5, k);
    for (const s of [l * 0.5 - 5, l * 0.5 + 5]) kvetinac(T, s, 1.4);
    T.end(600);
  });

  // ================= posilnovne: velky napis s cinkou, zelene stlpy, vonku cvicisko
  const fitko = (x, z, nx, nz, t, k, r = 12) => {
    const T = stenaDomu(x, z, nx, nz, r);
    if (!T) return;
    const { B, S, g } = T,
      l = T.l,
      a = Math.min(9, l - 0.6),
      s = l / 2,
      y = Math.min(3.35, T.h - 0.5);
    B(s, y, 0.12, a + 0.3, 1.05, 0.14, k);
    S(t, { bg: k, draw: cinka, l: 1, px: 64 }, s, y, 0.21, a, 0.9);
    for (let i = 0; i <= Math.floor(l / 4.2); i++) B(Math.min(l - 0.2, 0.2 + i * 4.2), 1.5, 0.08, 0.32, 3, 0.16, k);
    dvere(T, Math.min(l - 1.6, s + 2.1), 0.1, 0.1, 1.9, 2.4);
    S("OTVORENÉ\n6:00 – 22:00", { bg: "#f3f3ef", fg: "#26282a", px: 50 }, Math.max(1, s - 1.4), 1.6, 0.16, 1.6, 0.9);
    T.end(460);
  };
  miesto("fitka", () => {
    fitko(2, -168.5, 0, 1, "FITKO TERASY", "#3f9a2f");
    fitko(-1067, -460, 0.35, 0.93, "POSILKA GÚ", "#c4551a", 24);
    fitko(-341, -807, 0.6, 0.8, "3F FITKO", "#1f5fa0", 24);
  });

  // ================= Zapotocky: uvitacia tabula, male namestie pred obchodmi
  miesto("zapotocky", () => {
    const T = stena([-384.5, -1203.5], [-340, -1176.5], w.top(-366, -1187)),
      { B, S, K, g } = T,
      l = T.l;
    // biely pristresok pozdlz celeho priecelia
    B(l / 2, 3.35, 1.3, l - 2, 0.5, 3, 0xe6e6e1);
    for (let s = 2; s < l; s += 5.6) {
      B(s, 1.6, 2.6, 0.2, 3.3, 0.2, 0xd8d8d2);
      K(s, 2.6, s, 2.6, 3.2, 0.12);
    }
    S("JEDNOTKA · POTRAVINY", { bg: "#1d6b3a", px: 60 }, l * 0.42, 3.36, 2.83, 9, 0.46);
    S("ZÁSIELKY", { bg: "#8c2f2f" }, l * 0.12, 3.36, 2.83, 2.6, 0.42);
    S("TRAFIKA", { bg: "#24507d" }, l * 0.86, 3.36, 2.83, 2.6, 0.42);
    // uvitacia tabula sidliska
    const y = g(13, 7.6);
    for (const s of [11, 15]) {
      B(s, y + 0.75, 7.6, 0.16, 1.5, 0.12, 0x5d6468);
      K(s, 7.6, s, 7.6, 2.6, 0.12);
    }
    B(13, y + 2, 7.6, 5, 1.1, 0.16, 0x1d6b3a);
    for (const e of [0, Math.PI]) S("ZAPOTÔČKY", { bg: "#1d6b3a", px: 64 }, 13, y + 2, 7.6 + (e ? -0.1 : 0.1), 4.8, 1, e);
    for (const s of [7, 20, 30]) {
      lavicka(T, s, 5.4, 0);
      kos(T, s + 1.4, 5.4);
    }
    for (const s of [4.4, 17.6, 33]) kvetinac(T, s, 6.8);
    voziky(T, l * 0.62, 5.6, 0);
    // stanok s tabakom na konci namestia
    if (!dom(-348, -1174, 2)) {
      const s = 43,
        d = 6.4,
        h = g(s, d);
      B(s, h + 1.35, d, 5, 2.7, 2.6, 0xb8bcbd);
      B(s, h + 2.85, d, 5.6, 0.32, 3.4, 0x23272a);
      B(s, h + 1.5, d + 1.34, 3.6, 1.2, 0.08, GLASS);
      B(s, h + 0.8, d + 1.5, 3.8, 0.08, 0.5, 0x8a5c34);
      S("TABAK · TLAČ", { bg: "#23272a" }, s, h + 2.4, d + 1.36, 3.6, 0.44);
      for (const [a, b, c, e] of [[-2.5, -1.3, 2.5, -1.3], [-2.5, 1.3, 2.5, 1.3], [-2.5, -1.3, -2.5, 1.3], [2.5, -1.3, 2.5, 1.3]]) K(s + a, d + b, s + c, d + e, 2.8, 0.1);
    }
    T.end(460);
  });

  // ================= ihriska: ciary, branky, kose, siete
  miesto("ihriska", () => {
    const branka = (T, d, e, a, h) => {
        // branka na konci d, e = +-1 smer von z ihriska
        const y = T.g(0, d),
          r = a > 5 ? 0.06 : 0.045,
          b = a > 5 ? 2 : 1;
        for (const s of [-a / 2, a / 2]) {
          T.R([s, y, d], [s, y + h, d], r, 0xf6f6f4, 6);
          T.R([s, y + h, d], [s, y, d + e * b], 0.025, 0xc9ccce, 4);
          T.K(s, d, s, d, h, 0.08);
          T.net([[s, y, d], [s, y, d + e * b], [s, y + h * 0.05, d + e * b], [s, y + h, d]], 0.6);
        }
        T.R([-a / 2, y + h, d], [a / 2, y + h, d], r, 0xf6f6f4, 6);
        T.R([-a / 2, y + 0.03, d + e * b], [a / 2, y + 0.03, d + e * b], 0.025, 0xc9ccce, 4);
        T.net([[-a / 2, y, d + e * b], [a / 2, y, d + e * b], [a / 2, y + h, d], [-a / 2, y + h, d]], 0.6);
        T.K(-a / 2, d + e * b, a / 2, d + e * b, 1.2, 0.05);
      },
      kosB = (T, d, e) => {
        const y = T.g(0, d);
        T.R([0, y, d + e * 0.9], [0, y + 3, d + e * 0.9], 0.075, 0x4c6a8a, 6);
        T.R([0, y + 3, d + e * 0.9], [0, y + 3.3, d], 0.05, 0x4c6a8a, 5);
        T.B(0, y + 3.45, d, 1.8, 1.05, 0.05, 0xf1f1ee);
        T.B(0, y + 3.3, d - e * 0.035, 0.62, 0.46, 0.02, 0xc9331f);
        T.G.push(col(new THREE.TorusGeometry(0.23, 0.02, 5, 12).rotateX(Math.PI / 2).translate(0, y + 3.05, d - e * 0.32), 0xd9591c));
        T.net([[-0.23, y + 2.65, d - e * 0.32], [0.23, y + 2.65, d - e * 0.32], [0.23, y + 3.05, d - e * 0.32], [-0.23, y + 3.05, d - e * 0.32]], 0.4);
        T.K(0, d + e * 0.9, 0, d + e * 0.9, 3, 0.12);
      },
      sietN = (T, a, h0, h1) => {
        const y = T.g(0, 0);
        for (const s of [-a / 2, a / 2]) {
          T.R([s, y, 0], [s, y + h1 + 0.05, 0], 0.045, 0x3f4a44, 6);
          T.K(s, 0, s, 0, h1, 0.08);
        }
        T.net([[-a / 2, y + h0, 0], [a / 2, y + h0, 0], [a / 2, y + h1, 0], [-a / 2, y + h1, 0]], 0.5);
        T.B(0, y + h1, 0, a, 0.07, 0.03, 0xf4f4f2);
        T.K(-a / 2, 0, a / 2, 0, h0 < 0.5 ? h1 : 0.01, 0.04);
      },
      ram = (T, a, b, wd, c) => {
        for (const e of [-1, 1]) {
          T.L([(-a / 2) * 1, (e * b) / 2], [a / 2, (e * b) / 2], wd, c);
          T.L([(e * a) / 2, -b / 2], [(e * a) / 2, b / 2], wd, c);
        }
      };
    for (const [k, x, z, a, L0, W0, tvrde] of w.pitches || []) {
      // s je sirka, d je dlzka ihriska
      const T = mk(x, z, Math.cos(a), -Math.sin(a)),
        big = L0 > 72,
        L = L0 - (big ? 4 : 1),
        W = W0 - (big ? 4 : 1);
      if (k === 1 || k === 5) {
        const f = Math.min(1, L / 105, W / 64),
          wd = big ? 0.2 : 0.12;
        ram(T, W, L, wd);
        T.L([-W / 2, 0], [W / 2, 0], wd);
        const r = big ? 9.15 * Math.max(0.8, f) : Math.min(3, W * 0.16);
        T.arc(0, 0, r, 0, Math.PI * 2, wd);
        for (const e of [-1, 1]) {
          const b = (e * L) / 2;
          if (big) {
            for (const [p, h] of [[40.32 * Math.max(0.8, f), 16.5 * Math.max(0.8, f)], [18.32 * Math.max(0.8, f), 5.5 * Math.max(0.8, f)]]) {
              if (p > W - 4) continue;
              for (const s of [-p / 2, p / 2]) T.L([s, b], [s, b - e * h], wd);
              T.L([-p / 2, b - e * h], [p / 2, b - e * h], wd);
            }
            T.arc(0, b - e * 11 * Math.max(0.8, f), 0.14, 0, 6.28, 0.16);
            for (const s of [-1, 1]) {
              const y = T.g((s * W) / 2, b);
              T.R([(s * W) / 2, y, b], [(s * W) / 2, y + 1.5, b], 0.02, 0xf2d21f, 4);
              T.B((s * W) / 2 + 0.17, y + 1.36, b, 0.34, 0.24, 0.02, 0xd2432f);
            }
          } else {
            const p = Math.min(W * 0.55, 9);
            T.arc(0, b, p / 2, e > 0 ? Math.PI : 0, e > 0 ? Math.PI * 2 : Math.PI, wd);
          }
          branka(T, b, e, big ? 7.32 : W > 14 ? 3 : 2.4, big ? 2.44 : 2);
          if (k === 5 && !big) kosB(T, b + e * 0.2, e);
        }
        if (big)
          // striedacky
          for (const e of [-1, 1]) {
            const s = W / 2 + 2.6,
              d = e * 11,
              y = T.g(s, d);
            T.B(s + 0.6, y + 1, d, 0.06, 2, 5, 0x9db4bd);
            T.B(s, y + 2, d, 1.3, 0.08, 5.2, 0x2f5f9a);
            for (const q of [-2.5, 2.5]) T.B(s + 0.1, y + 1, d + q, 1.1, 2, 0.06, 0x9db4bd);
            T.B(s + 0.25, y + 0.45, d, 0.42, 0.08, 4.7, 0x8a5c34);
            T.K(s + 0.6, d - 2.5, s + 0.6, d + 2.5, 2, 0.1);
          }
      } else if (k === 2) {
        ram(T, W, L, 0.07);
        const two = L > 19;
        if (two) {
          T.L([-W / 2, 0], [W / 2, 0], 0.07);
          T.arc(0, 0, 1.8, 0, 6.283, 0.07);
        }
        for (const e of two ? [-1, 1] : [1]) {
          const b = (e * L) / 2;
          for (const s of [-1.8, 1.8]) T.L([s, b], [s, b - e * 5.8], 0.07);
          T.L([-1.8, b - e * 5.8], [1.8, b - e * 5.8], 0.07);
          T.arc(0, b - e * 5.8, 1.8, e > 0 ? Math.PI : 0, e > 0 ? Math.PI * 2 : Math.PI, 0.07);
          const r = Math.min(6.25, W / 2 - 0.5);
          T.arc(0, b - e * 1.6, r, e > 0 ? Math.PI : 0, e > 0 ? Math.PI * 2 : Math.PI, 0.07);
          kosB(T, b - e * 0.7, e);
        }
      } else if (k === 3) {
        // plocha moze mat viac kurtov vedla seba
        const n = Math.max(1, Math.round(W0 / 17)),
          l = Math.min(23.77, L0 - 2),
          p = Math.min(10.97, W0 / n - 1.5);
        for (let i = 0; i < n; i++) {
          const [cx, cz] = T.W(((i + 0.5) / n - 0.5) * W0, 0),
            Q = mk(cx, cz, Math.cos(a), -Math.sin(a));
          ram(Q, p, l, 0.07);
          for (const s of [-p * 0.375, p * 0.375]) Q.L([s, -l / 2], [s, l / 2], 0.07);
          for (const e of [-1, 1]) Q.L([-p * 0.375, e * 6.4], [p * 0.375, e * 6.4], 0.07);
          Q.L([0, -6.4], [0, 6.4], 0.07);
          sietN(Q, p + 1.4, 0.02, 0.98);
          Q.end(260);
        }
        continue;
      } else if (k === 4) {
        const l = Math.min(18, L - 1),
          p = Math.min(9, W - 1);
        ram(T, p, l, 0.07, 0x2f5fb0);
        sietN(T, p + 1, 1.45, 2.4);
      }
      T.end(big ? 380 : 240);
    }
    // stadion v Prievidzi: osvetlenie a tabula s vysledkom
    const T = mk(21, -766);
    for (const [s, d] of [[-42, -58], [42, -58], [-42, 58], [42, 58]]) {
      const y = T.g(s, d);
      if (w.collide({ x: 21 + s, z: -766 + d }, 0.6, w.top(21 + s, -766 + d) + 0.4)) continue;
      T.R([s, y, d], [s, y + 22, d], 0.22, 0x8b9297, 8);
      T.B(s, y + 22.4, d, 3.6, 1.8, 0.4, 0xdfe3e6, Math.atan2(-s, -d));
      T.K(s, d, s, d, 20, 0.3);
    }
    T.end(700);
  });

  // ================= vonkajsie cviciska a detske ihriska podla mapy
  miesto("cviciska", () => {
    const O = w.objs || {},
      kov = 0x3f454a,
      zl = 0xe0b02a;
    for (let i = 0; i < (O.fitness || []).length; i += 3) {
      const [x, z, a] = O.fitness.slice(i, i + 3),
        T = mk(x, z, Math.cos(a), -Math.sin(a)),
        { B, R, S, K, g } = T,
        y = g(0, 0);
      // hrazdy v roznej vyske, bradla, rebriny, lavica s cinkou
      for (const s of [-3, -1.4, 0.2, 1.8]) {
        R([s, y, -1.5], [s, y + 2.7, -1.5], 0.05, kov, 6);
        K(s, -1.5, s, -1.5, 2.7, 0.08);
      }
      R([-3, y + 2.3, -1.5], [-1.4, y + 2.3, -1.5], 0.025, zl);
      R([-1.4, y + 2.6, -1.5], [0.2, y + 2.6, -1.5], 0.025, zl);
      R([0.2, y + 2.1, -1.5], [1.8, y + 2.1, -1.5], 0.025, zl);
      for (let k = 0; k < 6; k++) R([0.2, y + 0.35 + k * 0.32, -1.5], [1.8, y + 0.35 + k * 0.32, -1.5], 0.02, kov);
      for (const d of [0.4, 1]) {
        R([-2.8, y + 1.25, d], [-0.8, y + 1.25, d], 0.03, zl);
        for (const s of [-2.6, -1]) R([s, y, d], [s, y + 1.25, d], 0.04, kov);
      }
      B(1.4, y + 0.45, 1, 1.3, 0.1, 0.34, 0x26282a);
      for (const s of [0.95, 1.85]) B(s, y + 0.2, 1, 0.08, 0.42, 0.3, kov);
      R([2, y + 1, 0.2], [2, y + 1, 1.8], 0.02, 0xb9bec2);
      for (const d of [0.25, 1.75]) T.G.push(col(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 12).rotateX(Math.PI / 2).translate(2, y + 1, d), 0x1c1e20));
      R([3.4, y, -1.4], [3.4, y + 1.9, -1.4], 0.03, 0x8b9094);
      S("CVIČISKO", { bg: "#3f9a2f", draw: cinka, l: 1, px: 40 }, 3.4, y + 1.6, -1.36, 1.6, 0.45);
      T.end(260);
    }
    for (let i = 0; i < (O.playground || []).length; i += 3) {
      const [x, z, a] = O.playground.slice(i, i + 3),
        T = mk(x, z, Math.cos(a), -Math.sin(a)),
        { B, R, K, g } = T,
        y = g(0, 0),
        c = [0xd2432f, 0x2f7fc0, 0xe0b02a, 0x3f9a4a];
      // hojdacky
      for (const s of [-4.6, -1.6]) for (const d of [-0.9, 0.9]) R([s, y, d], [s, y + 2.3, 0], 0.05, c[(i / 3) % 4], 6);
      R([-4.6, y + 2.3, 0], [-1.6, y + 2.3, 0], 0.05, c[(i / 3) % 4], 6);
      for (const s of [-3.8, -2.4]) {
        for (const e of [-0.2, 0.2]) R([s + e, y + 0.5, 0], [s + e, y + 2.3, 0], 0.012, 0x55595c, 3);
        B(s, y + 0.48, 0, 0.5, 0.05, 0.22, 0x2c3034);
      }
      K(-4.6, 0, -1.6, 0, 1.2, 0.1);
      // veza so smyklavkou
      for (const s of [1, 2.4]) for (const d of [-0.7, 0.7]) B(s, y + 1.4, d, 0.12, 2.8, 0.12, 0x8a5c34);
      B(1.7, y + 1.3, 0, 1.6, 0.1, 1.6, 0x9a6a3e);
      T.G.push(col(new THREE.ConeGeometry(1.35, 0.9, 4).rotateY(Math.PI / 4).translate(1.7, y + 3.2, 0), c[(i / 3 + 1) % 4]));
      B(3.6, y + 0.72, 0, 2.7, 0.06, 0.7, c[(i / 3 + 2) % 4], 0);
      const q = T.G.pop();
      q.translate(-3.6, -y - 0.72, 0).rotateZ(-0.48).translate(3.6, y + 0.74, 0);
      T.G.push(q);
      for (let k = 0; k < 4; k++) R([0.85, y + 0.3 + k * 0.3, -0.4], [0.85, y + 0.3 + k * 0.3, 0.4], 0.025, 0x8a5c34);
      K(1, 0, 2.4, 0, 2.6, 0.7);
      // pieskovisko
      for (const [s, d, l, m] of [[0, 3, 2.6, 0.2], [0, 5.4, 2.6, 0.2], [-1.2, 4.2, 0.2, 2.5], [1.2, 4.2, 0.2, 2.5]]) B(s, g(s, d) + 0.14, d, l, 0.28, m, 0x9a6a3e);
      B(0, g(0, 4.2) + 0.03, 4.2, 2.3, 0.12, 2.3, 0xd9c48f);
      lavicka(T, -3.4, 4, 0);
      T.end(260);
    }
  });

  // ================= napisy nad obchodmi a sluzbami po celej mape
  miesto("napisy", () => {
    const CH = new Map(),
      used = new Map(),
      rucne = [[-1120, -925, 130], [-1174, -508, 60], [196, -1318, 70], [-1535, -568, 40], [-214, -122, 18], [185, 162, 40], [1262, 6470, 40], [1284, 6602, 26]];
    let n = 0;
    for (const p of w.pois || []) {
      const D = DRUH[p.k];
      if (!D || rucne.some(([x, z, r]) => Math.hypot(p.x - x, p.z - z) < r)) continue;
      const b = dom(p.x, p.z, 11);
      if (!b || b.t === 5 || b.t === 6) continue;
      const a = b.f ? ((b.f - 1) / 254) * Math.PI * 2 : 0,
        r = w.nearest(p.x, p.z, 45, (q) => q.c <= 12),
        nx = r ? r.x - p.x : Math.sin(a),
        nz = r ? r.z - p.z : Math.cos(a),
        l = Math.hypot(nx, nz) || 1,
        e = hrana(b, nx / l, nz / l, p.x, p.z);
      if (!e) continue;
      const ux = (e.b[0] - e.a[0]) / e.l,
        uz = (e.b[1] - e.a[1]) / e.l,
        wd = Math.min(D[0].length * 0.36 + 0.8, e.l - 0.3, 5.2),
        k = Math.round(e.a[0] * 10) + "_" + Math.round(e.a[1] * 10),
        U = used.get(k) || [];
      if (wd < 1.2) continue;
      // miesto na stene co najblizsie k bodu v mape, bez prekrytia s inym napisom
      let s0 = Math.max(wd / 2 + 0.15, Math.min(e.l - wd / 2 - 0.15, (p.x - e.a[0]) * ux + (p.z - e.a[1]) * uz)),
        s = null;
      for (let q = 0; q < 14 && s == null; q++) {
        const c = s0 + (q & 1 ? 1 : -1) * Math.ceil(q / 2) * 1.3;
        if (c - wd / 2 < 0.1 || c + wd / 2 > e.l - 0.1) continue;
        if (U.every(([f, g]) => Math.abs(c - f) > (wd + g) / 2 + 0.25)) s = c;
      }
      if (s == null) continue;
      U.push([s, wd]);
      used.set(k, U);
      const nX = -uz,
        nZ = ux,
        x = e.a[0] + ux * s,
        z = e.a[1] + uz * s,
        g = w.top(x + nX * 1.2, z + nZ * 1.2),
        y = Math.min(b.y + b.h - 0.35, Math.max(b.y + 0.45, g) + 2.95);
      if (y - g < 2 || y - g > 6) continue;
      const c = Math.floor(x / 256) * 1024 + Math.floor(z / 256);
      let h = CH.get(c);
      if (!h) {
        const X = (Math.floor(x / 256) + 0.5) * 256,
          Z = (Math.floor(z / 256) + 0.5) * 256;
        CH.set(c, (h = { X, Z, b: bag(), G: [] }));
      }
      const uv = A.add(D[0], D[0].length * 0.36 + 0.8, 0.52, { bg: D[1], px: 40 }),
        q = (f, yy, o) => [x + ux * f + nX * o - h.X, yy, z + uz * f + nZ * o - h.Z];
      // napis cita clovek, ktory stoji pred stenou: zlava doprava ide pozdlz (ux,uz)
      put(h.b, [q(-wd / 2, y - 0.27, 0.13), q(wd / 2, y - 0.27, 0.13), q(wd / 2, y + 0.27, 0.13), q(-wd / 2, y + 0.27, 0.13)], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
      const bx = new THREE.BoxGeometry(wd + 0.1, 0.62, 0.1);
      bx.rotateY(Math.atan2(-uz, ux));
      bx.translate(x + nX * 0.07 - h.X, y, z + nZ * 0.07 - h.Z);
      h.G.push(col(bx, D[1]));
      // kazdy treti obchod ma latkovu markizu
      if (n % 3 === 0 && wd > 2 && /móda|kvety|cukr|kav|pek|ovoc|zmrz|hra/i.test(D[0])) {
        const m = new THREE.BoxGeometry(wd, 0.05, 1.1);
        m.rotateX(0.32);
        m.rotateY(Math.atan2(-uz, ux));
        m.translate(x + nX * 0.6 - h.X, y - 0.72, z + nZ * 0.6 - h.Z);
        h.G.push(col(m, D[1]));
      }
      n++;
    }
    for (const h of CH.values()) {
      const o = new THREE.Group();
      o.add(mesh(h.b, sm, false));
      const m = new THREE.Mesh(mergeGeometries(h.G), vm);
      m.receiveShadow = true;
      o.add(m);
      o.position.set(h.X, 0, h.Z);
      o.updateMatrixWorld(true);
      o.visible = false;
      o.userData.r = 400;
      scene.add(o);
      P.sg.push(o);
    }
    P.nsign = n;
  });

  // ================= lavicky, kose, kontajnery, stojany: kreslia sa len tie najblizsie
  miesto("mobiliar", () => {
    const bx = (a, b, c, x, y, z, k, rx = 0) => {
        const g = new THREE.BoxGeometry(a, b, c);
        if (rx) g.rotateX(rx);
        return col(g.translate(x, y, z), k);
      },
      cy = (r0, r1, h, x, y, z, k, n = 8) => col(new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z), k),
      kont = (x, k) => [bx(1.15, 1.15, 1, x, 0.68, 0, k), bx(1.2, 0.12, 1.06, x, 1.3, 0, 0x33383b), bx(0.5, 0.12, 0.03, x, 1.05, 0.51, 0x1c1f21)],
      E = {
        bench: [[bx(1.7, 0.05, 0.14, 0, 0.45, 0.16, 0x8a5c34), bx(1.7, 0.05, 0.14, 0, 0.45, -0.02, 0x8a5c34), bx(1.7, 0.12, 0.04, 0, 0.66, -0.16, 0x8a5c34), bx(1.7, 0.12, 0.04, 0, 0.84, -0.2, 0x8a5c34), bx(0.07, 0.9, 0.09, -0.68, 0.43, -0.16, 0x3a3f43), bx(0.07, 0.9, 0.09, 0.68, 0.43, -0.16, 0x3a3f43), bx(0.07, 0.44, 0.4, -0.68, 0.22, 0.03, 0x3a3f43), bx(0.07, 0.44, 0.4, 0.68, 0.22, 0.03, 0x3a3f43)], 120, 0.55, 0.9],
        waste_basket: [[cy(0.17, 0.21, 0.62, 0, 0.28, 0, 0x3f4a44), cy(0.03, 0.03, 0.4, 0, 0, 0, 0x6a7075, 5)], 80, 0.2, 0.9],
        recycling: [[...kont(-1.9, 0xd9b81f), ...kont(-0.63, 0x2b62a8), ...kont(0.63, 0x3c8a3c), ...kont(1.9, 0x3b4043)], 40, 0.9, 1.4],
        bicycle_parking: [[0, 1, 2, 3].flatMap((i) => [bx(0.05, 0.8, 0.05, i * 0.8 - 1.2, 0.4, -0.3, 0x9aa1a6), bx(0.05, 0.8, 0.05, i * 0.8 - 1.2, 0.4, 0.3, 0x9aa1a6), bx(0.05, 0.05, 0.65, i * 0.8 - 1.2, 0.8, 0, 0x9aa1a6)]), 30, 0, 0],
        parcel_locker: [[bx(2.4, 2.1, 0.6, 0, 1.05, 0, 0x4a5258), bx(2.5, 0.1, 0.9, 0, 2.2, 0.1, 0xe0a21f), ...[-0.8, 0, 0.8].flatMap((x) => [0.4, 0.95, 1.5].map((y) => bx(0.72, 0.48, 0.03, x, y, 0.31, 0xd8dcde)))], 24, 0.7, 2.1],
        fountain: [[cy(1.9, 1.9, 0.5, 0, 0, 0, 0xb3aa9a, 16), cy(1.65, 1.65, 0.04, 0, 0.5, 0, 0x5b8fa8, 16), cy(0.35, 0.25, 1.3, 0, 0.3, 0, 0xc6bdac, 10), cy(0.8, 0.9, 0.14, 0, 1.5, 0, 0xb3aa9a, 12), cy(0.12, 0.02, 0.7, 0, 1.6, 0, 0xcfe6ee, 6)], 6, 1.9, 0.8],
        fuel: [[...[-2.2, 2.2].flatMap((x) => [bx(0.9, 0.18, 4, x, 0.09, 0, 0xbdb8ad), bx(0.55, 1.7, 0.9, x, 1.03, 0.7, 0xe8e9e6), bx(0.57, 0.5, 0.6, x, 1.5, 0.7, 0x23282b), bx(0.57, 0.24, 0.92, x, 0.45, 0.7, 0xc22a22), bx(0.55, 1.7, 0.9, x, 1.03, -0.9, 0xe8e9e6), bx(0.57, 0.5, 0.6, x, 1.5, -0.9, 0x23282b), bx(0.57, 0.24, 0.92, x, 0.45, -0.9, 0xc22a22)])], 6, 0, 0],
      };
    for (const k in E) {
      const [G, N, r, h] = E[k],
        L = w.objs?.[k];
      if (!L?.length) continue;
      if (r && k !== "fountain")
        for (let i = L.length - 3; i >= 0; i -= 3) {
          // odsun od okraja cesty; dlhe veci nesmu do cesty zasahovat ani koncom, inak sa radsej nepostavia
          const o = k === "bench" ? 0.4 : k === "waste_basket" ? 0.25 : 0.75,
            h = { recycling: 2.3, parcel_locker: 1.1, bench: 0.75 }[k] || 0,
            f = naCeste(L[i], L[i + 1], o);
          let x = L[i],
            z = L[i + 1];
          if (f && f.d > 0.05) {
            const e = f.r.w / 2 + o + 0.1;
            x = f.x + ((x - f.x) / f.d) * e;
            z = f.z + ((z - f.z) / f.d) * e;
          }
          const c = Math.cos(L[i + 2]) * h,
            s = Math.sin(L[i + 2]) * h;
          if ([-1, -0.5, 0, 0.5, 1].some((u) => naCeste(x + c * u, z - s * u, o - 0.2))) {
            L.splice(i, 3);
            continue;
          }
          L[i] = x;
          L[i + 1] = z;
        }
      const m = new THREE.InstancedMesh(mergeGeometries(G.map(idx)), vm, Math.min(N, L.length / 3));
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
      P.fur.push({ m, L, r, h });
      if (r)
        for (let i = 0; i < L.length; i += 3) {
          const a = L[i + 2],
            q = Math.max(0, (k === "recycling" ? 2.3 : k === "bench" ? 0.7 : k === "parcel_locker" ? 1 : 0.06) - 0.02),
            y = w.top(L[i], L[i + 1]);
          w.seg(L[i] - Math.cos(a) * q, L[i + 1] + Math.sin(a) * q, L[i] + Math.cos(a) * q, L[i + 1] - Math.sin(a) * q, y, y, h, k === "bench" ? 0.25 : k === "recycling" ? 0.5 : Math.min(r, k === "parcel_locker" ? 0.35 : r));
        }
    }
  });

  // ================= zaparkovane auta na skutocnych parkoviskach
  miesto("auta", () => {
    const FA = [0xd4d7d8, 0xe6e6e2, 0xdedfdd, 0x202326, 0x2b2f33, 0x8a9096, 0xa4a9ad, 0x5b6167, 0x474d52, 0x6e3230, 0x36475e, 0x44574d, 0xaaa597, 0x8a3a33, 0x4a6b84, 0x5c5145],
      // bocny obrys (pozdlz, vyska), okno, predne a zadne sklo
      T3 = [
        { b: [[-1.98, 0.3], [-2.05, 0.62], [-1.98, 0.96], [-1.72, 1.02], [-1.3, 1.42], [0.3, 1.46], [1.05, 1], [1.92, 0.84], [2.06, 0.6], [2.02, 0.3]], w: [[-1.52, 1.04], [-1.16, 1.36], [0.24, 1.4], [0.86, 1.04]], f: [0.36, 1.44, 1.04, 1.02], r: [-1.36, 1.38, -1.7, 1.06] },
        { b: [[-2.2, 0.3], [-2.26, 0.65], [-2.2, 0.98], [-1.55, 1.04], [-0.85, 1.42], [0.3, 1.45], [1.05, 1], [2.05, 0.82], [2.2, 0.6], [2.16, 0.3]], w: [[-1.28, 1.04], [-0.76, 1.36], [0.24, 1.39], [0.86, 1.04]], f: [0.36, 1.43, 1.04, 1.02], r: [-0.9, 1.4, -1.5, 1.07] },
        { b: [[-2.1, 0.38], [-2.16, 0.8], [-2.1, 1.12], [-1.95, 1.18], [-1.75, 1.66], [0.45, 1.7], [1.15, 1.16], [1.98, 1.02], [2.12, 0.75], [2.08, 0.38]], w: [[-1.72, 1.2], [-1.56, 1.58], [0.4, 1.62], [0.94, 1.2]], f: [0.5, 1.67, 1.13, 1.18], r: [-1.79, 1.6, -1.96, 1.22] },
      ],
      GL = 0x11181d,
      zw = (y, y1) => 0.86 - Math.max(0, y - y1) * 0.24;
    const auto = ({ b, w: o, f, r }, vy) => {
      const y1 = b[2][1],
        G = [],
        sh = new THREE.Shape(b.map(([a, c]) => new THREE.Vector2(a, c))),
        e = new THREE.ExtrudeGeometry(sh, { depth: 1.62, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.03, bevelSegments: 1, steps: 1 }).translate(0, 0, -0.81),
        P0 = e.attributes.position;
      e.deleteAttribute("uv");
      for (let i = 0; i < P0.count; i++) {
        const x = Math.abs(P0.getX(i)) / b[8][0];
        P0.setZ(i, (P0.getZ(i) / 0.87) * zw(P0.getY(i), y1) * (1 - 0.13 * x ** 7) * (P0.getY(i) < 0.4 ? 0.95 : 1));
      }
      e.computeVertexNormals();
      const ct = (g, c) => {
          const k = new THREE.Color(c),
            a = new Float32Array(g.attributes.position.count * 3);
          for (let i = 0; i < a.length; i += 3) k.toArray(a, i);
          g.deleteAttribute("uv");
          g.setAttribute("color", new THREE.BufferAttribute(a, 3));
          idx(g);
          G.push(g);
        },
        poly = (v, c) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.Float32BufferAttribute(v.flat(), 3));
          g.setIndex(v.slice(2).flatMap((_, i) => [0, i + 1, i + 2]));
          g.computeVertexNormals();
          ct(g, c);
        },
        box = (a, c, d, x, y, z, k) => ct(new THREE.BoxGeometry(a, c, d).translate(x, y, z), k);
      ct(e, 0xffffff);
      for (const s of [-1, 1]) {
        const v = o.map(([a, c]) => [a, c, s * (zw(c, y1) + 0.012)]);
        poly(s > 0 ? v.reverse() : v, GL);
        box(0.05, o[1][1] - o[0][1], 0.02, -0.35, (o[1][1] + o[0][1]) / 2, s * (zw((o[1][1] + o[0][1]) / 2, y1) + 0.01), 0xffffff);
        box(0.1, 0.11, 0.15, o[3][0] - 0.02, o[3][1] + 0.04, s * 0.93, 0xffffff);
        box(0.05, 0.13, 0.32, b[8][0] - 0.03, b[7][1] - 0.13, s * 0.62, 0xfff6dc);
        box(0.05, 0.16, 0.26, b[1][0] + 0.02, b[2][1] - 0.12, s * 0.68, 0x9c1712);
        box(b[7][0] - b[2][0], 0.02, 0.012, 0, b[2][1] - 0.16, s * 0.868, 0x9a9a9a);
        for (const a of [b[2][0] + 0.72, b[7][0] - 0.62]) {
          ct(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12).rotateX(Math.PI / 2).translate(a, 0.32, s * 0.78), 0x0e0f10);
          ct(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 8).rotateX(Math.PI / 2).translate(a, 0.32, s * 0.885), 0x9ba0a4);
        }
      }
      const h = 0.66,
        q = (x0, y0, x1, yy, s) => {
          const v = [[x0 + s * 0.02, y0 - 0.02, -h], [x1 + s * 0.02, yy + 0.02, -h - 0.06], [x1 + s * 0.02, yy + 0.02, h + 0.06], [x0 + s * 0.02, y0 - 0.02, h]];
          poly(s > 0 ? v.reverse() : v, GL);
        };
      q(...f, 1);
      q(...r, -1);
      box(0.03, 0.11, 0.5, b[8][0] + 0.03, 0.48, 0, 0xf4f4f0);
      box(0.03, 0.11, 0.5, b[1][0] - 0.03, 0.62, 0, 0xf4f4f0);
      box(b[7][0] - b[1][0], 0.12, 1.5, 0, 0.26, 0, 0x141618);
      // predok auta smeruje do +z
      return mergeGeometries(G).rotateY(-Math.PI / 2);
    };
    const S3 = T3.map(() => ({ L: [], C: [] })),
      B = w.bays || [];
    for (let i = 0; i < B.length; i += 3) {
      const r = rnd(i * 0.77 + 5),
        x = B[i] / 10,
        z = B[i + 1] / 10,
        // pri stredoch miest plnsie, na okraji prazdnejsie
        full = 0.34 + 0.3 * rnd(Math.floor(x / 40) * 7 + Math.floor(z / 40) * 13);
      if (r > full) continue;
      const t = B[i + 2],
        a = (t >> 2) / 100 + (rnd(i + 2) < 0.25 ? Math.PI : 0) + (rnd(i + 3) - 0.5) * 0.05,
        k = [0, 0, 1, 2, 0][Math.floor(rnd(i * 1.3) * 5)],
        s = (rnd(i + 8) - 0.5) * 0.3,
        X = x + Math.sin(a) * s,
        Z = z + Math.cos(a) * s,
        y = w.top(X, Z);
      if (Math.abs(y - w.h(X, Z)) > 0.6) continue;
      // nic nesmie stat v aute: stlpy, pristresky, muriky ani steny
      if ([-1.5, 0, 1.5].some((e) => w.collide({ x: X + Math.sin(a) * e, z: Z + Math.cos(a) * e }, 0.8, y + 0.3))) continue;
      S3[k].L.push(X, Z, a);
      S3[k].C.push(FA[Math.floor(rnd(i * 2.9 + 1) * FA.length)]);
      w.seg(X - Math.sin(a) * 1.25, Z - Math.cos(a) * 1.25, X + Math.sin(a) * 1.25, Z + Math.cos(a) * 1.25, y, y, k === 2 ? 1.6 : 1.4, 0.8);
    }
    const nz = P.q?.shadow ? 70 : 42,
      am = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x5a6065, shininess: 70 });
    am.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <color_vertex>", "#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n if(color.g<.985)vColor.rgb=color.rgb;\n#endif");
    };
    am.customProgramCacheKey = () => "auta";
    S3.forEach(({ L, C }, k) => {
      if (!L.length) return;
      const m = new THREE.InstancedMesh(auto(T3[k]), am, Math.min(k ? nz * 0.6 : nz, C.length) | 0);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
      P.fur.push({ m, L, C: C.map((c) => new THREE.Color(c)), tilt: 1 });
    });
    P.ncar = S3.map((s) => s.C.length);
  });

  const tx = new THREE.CanvasTexture(A.c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 8;
  sm.map = sm.emissiveMap = tx;
  P.atlas = { y: A.y + A.r, full: A.full || 0 };
  P.perr = err;
  if (err.length) console.warn("miesta:", err.join(" | "));
}

// po kazdom vacsom posune: najblizsi mobiliar
export function furniture(P, c) {
  const M = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    p = new THREE.Vector3(),
    s = new THREE.Vector3(1, 1, 1);
  for (const f of P.fur || []) {
    const o = [];
    for (let i = 0; i < f.L.length; i += 3) {
      const d = Math.hypot(f.L[i] - c.x, f.L[i + 1] - c.z);
      if (d < 260) o.push([d, i]);
    }
    o.sort((a, b) => a[0] - b[0]);
    const n = Math.min(f.m.instanceMatrix.count, o.length);
    for (let k = 0; k < n; k++) {
      const i = o[k][1],
        x = f.L[i],
        z = f.L[i + 1];
      const a = f.L[i + 2];
      if (f.tilt) {
        // auto stoji na svahu tak ako zem pod nim
        const s = Math.sin(a) * 1.3,
          e = Math.cos(a) * 1.3,
          h = P.w;
        q.setFromEuler(EU.set(Math.atan2(h.top(x - s, z - e) - h.top(x + s, z + e), 2.6), a, Math.atan2(h.top(x + e * 0.6, z - s * 0.6) - h.top(x - e * 0.6, z + s * 0.6), 1.56), "YXZ"));
      } else q.setFromAxisAngle(UP, a);
      if (f.C) f.m.setColorAt(k, f.C[i / 3]);
      M.compose(p.set(x, P.w.top(x, z), z), q, s);
      f.m.setMatrixAt(k, M);
    }
    f.m.count = n;
    f.m.instanceMatrix.needsUpdate = true;
    if (f.m.instanceColor) f.m.instanceColor.needsUpdate = true;
  }
}
