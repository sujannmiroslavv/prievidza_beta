// Auta (vlastne modely + koncept), bicykel a jazdna fyzika.
import { slide } from "./moto.js";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  mergeGeometries,
  toCreasedNormals,
} from "three/examples/jsm/utils/BufferGeometryUtils.js";
const V3 = THREE.Vector3;
export const CARS = {
  handlovka: {
    n: "Handlovka 1.3",
    d: "Hranatý malý hatchback z 90. rokov s prerobeným motorom. Ľahký a poslušný.",
    L: 3.86,
    W: 1.62,
    H: 1.42,
    wb: 2.45,
    tr: 1.4,
    r: 0.285,
    m: 935,
    kw: 105,
    grip: 1.12,
    top: 205,
    drive: "F",
    cg: 0.5,
    st: 0.62,
    snd: 1,
  },
  vtacnik: {
    n: "Vtáčnik GT",
    d: "Športový hatchback s pohonom všetkých kolies. Istý v zákrutách, stavaný na preteky.",
    L: 4.27,
    W: 1.79,
    H: 1.45,
    wb: 2.63,
    tr: 1.54,
    r: 0.325,
    m: 1340,
    kw: 330,
    grip: 1.45,
    top: 295,
    drive: "A",
    cg: 0.48,
    st: 0.6,
    snd: 0.82,
  },
  koncept: {
    n: "Koncept",
    d: "Najrýchlejšie auto v hre. Na stovku za necelé tri sekundy, na rovinke tristopäťdesiat.",
    L: 4.45,
    W: 1.95,
    H: 1.2,
    wb: 2.68,
    tr: 1.66,
    r: 0.345,
    m: 1390,
    kw: 720,
    grip: 1.7,
    top: 390,
    drive: "A",
    cg: 0.4,
    st: 0.58,
    snd: 0.68,
  },
};
export const COLORS = [
  ["Višňová", 0x7a1420],
  ["Biela", 0xe9e9e4],
  ["Lesná zelená", 0x1f4a35],
  ["Banská modrá", 0x1d4f8f],
  ["Grafit", 0x2c3135],
  ["Slnečná", 0xd9a31e],
  ["Strieborná", 0xa9afb3],
  ["Oranžová", 0xd2541b],
];
const col = (g, c) => {
    const k = new THREE.Color(c),
      n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) k.toArray(a, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return g;
  },
  B = (w, h, d, x, y, z, c, o = {}) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (o.rx) g.rotateX(o.rx);
    if (o.ry) g.rotateY(o.ry);
    if (o.rz) g.rotateZ(o.rz);
    g.translate(x, y, z);
    return col(g.toNonIndexed(), c);
  };
// stanice: z, spodok, pas, vrch, sirka dole, sirka v pase, sirka strechy, 1 = kabina
const SHAPES = {
  handlovka: {
    cr: 0.5,
    st: [
      [-1.93, 0.36, 0.8, 0.84, 0.7, 0.72, 0.66, 0],
      [-1.86, 0.25, 0.86, 0.9, 0.77, 0.78, 0.72, 0],
      [-1.72, 0.22, 0.9, 1.02, 0.79, 0.8, 0.66, 1],
      [-1.4, 0.22, 0.91, 1.38, 0.8, 0.81, 0.6, 1],
      [-0.5, 0.22, 0.9, 1.42, 0.8, 0.81, 0.61, 1],
      [0.22, 0.22, 0.89, 1.4, 0.8, 0.81, 0.6, 1],
      [0.86, 0.22, 0.88, 0.95, 0.8, 0.8, 0.69, 1],
      [0.95, 0.22, 0.87, 0.92, 0.8, 0.8, 0.7, 0],
      [1.72, 0.23, 0.76, 0.79, 0.78, 0.78, 0.7, 0],
      [1.88, 0.28, 0.68, 0.71, 0.75, 0.75, 0.68, 0],
      [1.93, 0.36, 0.6, 0.62, 0.7, 0.7, 0.64, 0],
    ],
  },
  vtacnik: {
    cr: 0.95,
    st: [
      [-2.13, 0.42, 0.78, 0.84, 0.7, 0.76, 0.66, 0],
      [-2.05, 0.26, 0.92, 0.99, 0.83, 0.86, 0.74, 0],
      [-1.9, 0.19, 0.97, 1.13, 0.87, 0.88, 0.68, 1],
      [-1.5, 0.18, 0.97, 1.38, 0.885, 0.89, 0.6, 1],
      [-0.65, 0.18, 0.94, 1.455, 0.885, 0.89, 0.61, 1],
      [0.05, 0.18, 0.92, 1.42, 0.885, 0.89, 0.6, 1],
      [0.98, 0.18, 0.9, 0.98, 0.885, 0.885, 0.7, 1],
      [1.08, 0.18, 0.89, 0.95, 0.88, 0.88, 0.72, 0],
      [1.7, 0.18, 0.81, 0.86, 0.87, 0.865, 0.72, 0],
      [2.02, 0.22, 0.7, 0.74, 0.8, 0.8, 0.66, 0],
      [2.13, 0.32, 0.58, 0.6, 0.66, 0.68, 0.56, 0],
    ],
  },
};
function hatch(kind) {
  const S = CARS[kind],
    { st, cr } = SHAPES[kind],
    old = kind === "handlovka",
    paint = [],
    glass = [],
    tri = (l, a, b, c) => l.push(...a, ...b, ...c),
    quad = (l, a, b, c, d) => {
      tri(l, a, b, c);
      tri(l, a, c, d);
    };
  const sec = (s) => {
    const [z, y0, yb, yt, w0, wb, wr] = s,
      ym = y0 + (yb - y0) * 0.52,
      crown = (yt - yb) * 0.0;
    return [
      [w0 * 0.9, y0, z],
      [w0 + 0.015, y0 + 0.09, z],
      [wb + 0.012, ym, z],
      [wb, yb - 0.02, z],
      [wb - 0.03, yb, z],
      [wr + 0.02, yt - 0.05 - crown, z],
      [wr - 0.07, yt - 0.005, z],
      [0, yt + 0.018, z],
    ];
  };
  for (let i = 0; i + 1 < st.length; i++) {
    const a = sec(st[i]),
      b = sec(st[i + 1]),
      cab = st[i][7] && st[i + 1][7];
    for (let j = 0; j + 1 < a.length; j++) {
      const steep =
          Math.abs(st[i + 1][3] - st[i][3]) / (st[i + 1][0] - st[i][0]) > 0.32,
        gl = cab && (j === 4 || (j >= 5 && steep));
      for (const s of [1, -1]) {
        const f = (p) => [p[0] * s, p[1], p[2]],
          q = [f(a[j]), f(b[j]), f(b[j + 1]), f(a[j + 1])];
        s > 0
          ? quad(gl ? glass : paint, q[0], q[3], q[2], q[1])
          : quad(gl ? glass : paint, ...q);
      }
    }
  }
  for (const [s, d] of [
    [st[0], -1],
    [st.at(-1), 1],
  ]) {
    const p = sec(s);
    for (let j = 0; j + 1 < p.length; j++) {
      const a = p[j],
        b = p[j + 1],
        A = [-a[0], a[1], a[2]],
        C = [-b[0], b[1], b[2]];
      d > 0 ? quad(paint, A, a, b, C) : quad(paint, a, A, C, b);
    }
  }
  const mk = (l) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(l, 3));
      return toCreasedNormals(g, cr);
    },
    z0 = st[0][0],
    z1 = st.at(-1)[0],
    hx = S.wb / 2,
    blk = 0x14161a,
    chr = 0xaab0b4,
    D = [];
  // stlpiky, listy, svetla, narazniky
  const lamp = (s) => {
    const a = sec(st.at(-2)),
      b = sec(st.at(-1)),
      L = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t),
      o = (p) => [p[0] * s + s * 0.007, p[1], p[2] + 0.007],
      P = L(L(a[2], a[3], 0.4), L(b[2], b[3], 0.4), 0.12),
      Q = L(a[3], b[3], 0.12),
      P1 = L(b[2], b[3], 0.3),
      Q1 = b[3],
      l = [],
      q = (...v) => {
        if (s < 0) v = [v[0], v[3], v[2], v[1]];
        quad(l, ...v.map(o));
      };
    q(P, Q, Q1, P1);
    q(P1, Q1, [0.36, Q1[1], z1], [0.4, P1[1] + 0.02, z1]);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(l, 3));
    g.computeVertexNormals();
    return col(g, 0xeaf3f7);
  };
  const roofY = (z) => {
      for (let i = 0; i + 1 < st.length; i++)
        if (z >= st[i][0] && z <= st[i + 1][0]) {
          const t = (z - st[i][0]) / (st[i + 1][0] - st[i][0]);
          return [0, 1, 2, 3, 4, 5, 6].map(
            (k) => st[i][k] + (st[i + 1][k] - st[i][k]) * t,
          );
        }
      return st[0];
    },
    pil = [];
  for (const z of old ? [-1.3, -0.42] : [-1.42, -0.5])
    for (const s of [1, -1]) {
      const r = roofY(z),
        h = r[3] - r[2] - 0.05,
        g = new THREE.BoxGeometry(0.075, h, z < -1 ? 0.2 : 0.08);
      g.rotateZ(s * Math.atan2(r[5] - r[6] - 0.05, h));
      g.translate(
        s * ((r[5] + r[6]) / 2 + 0.012),
        (r[2] + r[3]) / 2 - 0.025,
        z,
      );
      pil.push(g.toNonIndexed());
    }
  if (old) {
    D.push(
      B(1.6, 0.2, 0.16, 0, 0.4, z1 - 0.02, blk),
      B(1.6, 0.22, 0.16, 0, 0.42, z0 + 0.03, blk),
      B(0.98, 0.11, 0.04, 0, 0.635, z1 - 0.015, 0x1a1c1f),
    );
    for (let i = 0; i < 4; i++)
      D.push(B(0.96, 0.012, 0.02, 0, 0.6 + i * 0.024, z1 + 0.012, 0x55595c));
    for (const s of [1, -1])
      D.push(
        B(0.27, 0.15, 0.06, s * 0.56, 0.635, z1 - 0.04, 0xdfe7ea),
        B(0.05, 0.15, 0.07, s * 0.72, 0.635, z1 - 0.07, 0xd97a1a),
        B(0.2, 0.24, 0.05, s * 0.62, 0.74, z0 + 0.035, 0x8f1218),
        B(0.2, 0.07, 0.055, s * 0.62, 0.8, z0 + 0.034, 0xd97a1a),
        col(
          new THREE.PlaneGeometry(3.2, 0.07)
            .rotateY((s * Math.PI) / 2)
            .translate(s * 0.829, 0.5, 0)
            .toNonIndexed(),
          0x1d1f22,
        ),
        B(0.13, 0.1, 0.09, s * 0.86, 0.97, 0.74, blk),
      );
  } else {
    D.push(
      B(1.15, 0.2, 0.1, 0, 0.36, z1 - 0.1, blk),
      B(1.1, 0.2, 0.1, 0, 0.34, z0 + 0.03, blk),
      B(0.86, 0.06, 0.05, 0, 0.55, z1 - 0.025, blk),
      B(1.18, 0.035, 0.28, 0, 1.4, -1.6, blk, { rx: -0.12 }),
    );
    for (const s of [1, -1])
      D.push(
        lamp(s),
        B(0.34, 0.1, 0.1, s * 0.58, 0.86, z0 + 0.03, 0x9c0f18, {
          ry: s * -0.12,
        }),
        B(0.14, 0.05, 0.1, s * 0.42, 0.28, z0 + 0.02, chr),
        col(
          new THREE.PlaneGeometry(2.3, 0.1)
            .rotateY((s * Math.PI) / 2)
            .translate(s * 0.907, 0.3, -0.02)
            .toNonIndexed(),
          blk,
        ),
        B(0.17, 0.11, 0.1, s * 0.95, 1, 0.72, blk),
      );
  }
  for (const s of [1, -1])
    for (const z of old ? [-0.42, 0.62] : [-0.5, 0.66])
      D.push(
        B(0.012, 0.5, 0.008, s * (roofY(z)[5] + 0.012), 0.64, z, 0x0c0d0f),
      );
  for (const s of [1, -1])
    D.push(
      B(
        0.02,
        0.025,
        0.16,
        s * (roofY(0.05)[5] + 0.012),
        0.78,
        0.02,
        old ? blk : chr,
      ),
    );
  D.push(
    B(S.W - 0.2, 0.02, S.L * 0.9, 0, 0.24, 0, 0x101113),
    B(1.15, 0.5, 1.5, 0, 0.72, -0.35, 0x17191c),
  );
  for (const s of [1, -1])
    for (const z of [hx, -hx]) {
      const R = S.r + 0.073,
        g = new THREE.CylinderGeometry(
          R,
          R,
          0.3,
          28,
          1,
          true,
          -0.35,
          Math.PI + 0.7,
        )
          .rotateZ(Math.PI / 2)
          .scale(-1, 1, 1),
        k = new THREE.CircleGeometry(R, 28, -0.35, Math.PI + 0.7).rotateY(
          (s * Math.PI) / 2,
        );
      g.translate(s * (S.W / 2 - 0.16), S.r + 0.03, z);
      k.translate(s * (S.W / 2 - 0.31), S.r + 0.03, z);
      D.push(col(g.toNonIndexed(), 0x0b0c0d), col(k.toNonIndexed(), 0x0b0c0d));
    }
  for (const g of D)
    for (const k of Object.keys(g.attributes))
      if (!/position|normal|color/.test(k)) g.deleteAttribute(k);
  const pg = mk(paint);
  for (const g of pil) g.deleteAttribute("uv");
  for (const k of Object.keys(pg.attributes))
    if (!/position|normal/.test(k)) pg.deleteAttribute(k);
  return {
    paint: mergeGeometries([pg, ...pil]),
    glass: mk(glass),
    rest: mergeGeometries(D),
  };
}
function wheel(r, w, old) {
  const g = [
      col(
        new THREE.CylinderGeometry(r, r, w, 28)
          .rotateZ(Math.PI / 2)
          .toNonIndexed(),
        0x131415,
      ),
      col(
        new THREE.CylinderGeometry(r * 0.68, r * 0.68, w + 0.012, 24)
          .rotateZ(Math.PI / 2)
          .toNonIndexed(),
        old ? 0x8d9396 : 0x1c1e21,
      ),
    ],
    n = old ? 8 : 5;
  for (let i = 0; i < n; i++) {
    const b = new THREE.BoxGeometry(w + 0.03, r * 0.62, old ? 0.035 : 0.06);
    b.translate(0, r * 0.34, 0);
    b.rotateX((i / n) * Math.PI * 2);
    g.push(col(b.toNonIndexed(), old ? 0xb4babd : 0xc3c8cc));
  }
  g.push(
    col(
      new THREE.CylinderGeometry(r * 0.17, r * 0.17, w + 0.04, 12)
        .rotateZ(Math.PI / 2)
        .toNonIndexed(),
      0x777c80,
    ),
  );
  for (const k of g) k.deleteAttribute("uv");
  return mergeGeometries(g);
}
const arch = (m, S) => {
  const u = {
    value: new THREE.Vector4(S.wb / 2, S.r + 0.03, S.r + 0.06, S.W / 2 - 0.3),
  };
  m.onBeforeCompile = (s) => {
    s.uniforms.uArch = u;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLp;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvLp=position;",
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vLp;uniform vec4 uArch;",
      )
      .replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\nif(abs(vLp.x)>uArch.w&&length(vec2(vLp.y-uArch.y,abs(vLp.z)-uArch.x))<uArch.z)discard;",
      );
  };
  m.customProgramCacheKey = () => "arch";
  return m;
};
const GM = {},
  MAT = {
    glass: new THREE.MeshStandardMaterial({
      color: 0x0b1115,
      roughness: 0.17,
      metalness: 0.55,
    }),
    rest: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.5,
      metalness: 0.15,
    }),
    wheel: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.3,
    }),
  };
function plate(t) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 56;
  const g = c.getContext("2d");
  g.fillStyle = "#f4f4f0";
  g.fillRect(0, 0, 256, 56);
  g.fillStyle = "#123f8c";
  g.fillRect(0, 0, 26, 56);
  g.strokeStyle = "#111";
  g.lineWidth = 3;
  g.strokeRect(1, 1, 254, 54);
  g.fillStyle = "#111";
  g.font = "600 42px Bahnschrift,Arial Narrow,sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(t, 140, 31);
  const x = new THREE.CanvasTexture(c);
  x.colorSpace = THREE.SRGBColorSpace;
  x.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: x, roughness: 0.5 });
}
let concept = null;
export async function carModel(
  kind,
  color = 0x7a1420,
  spz = "PD 001PD",
  lite = false,
) {
  const S = CARS[kind],
    o = new THREE.Group(),
    wheels = [],
    hx = S.wb / 2,
    tx = S.tr / 2;
  o.userData.paint = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.34,
    metalness: 0.35,
    clearcoat: lite ? 0 : 1,
    clearcoatRoughness: 0.22,
  });
  if (kind === "koncept") {
    concept ||= new GLTFLoader()
      .loadAsync("/models/CarConcept.glb")
      .then((g) => {
        const s = g.scene;
        s.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(s),
          grp = {},
          wh = {};
        s.traverse((m) => {
          if (!m.isMesh) return;
          let p = m,
            wn = null;
          while (p) {
            if (/^Wheel(Front|Rear)(L|R)$/.test(p.name)) wn = p;
            p = p.parent;
          }
          const mt = m.material,
            key = wn ? wn.name : "body",
            T = (wh[key] ||= { node: wn, by: {} }),
            ge = m.geometry.clone();
          ge.applyMatrix4(
            wn
              ? new THREE.Matrix4()
                  .copy(wn.matrixWorld)
                  .invert()
                  .multiply(m.matrixWorld)
              : m.matrixWorld,
          );
          for (const a of Object.keys(ge.attributes))
            if (!/^(position|normal|uv)$/.test(a)) ge.deleteAttribute(a);
          if (!ge.attributes.uv)
            ge.setAttribute(
              "uv",
              new THREE.BufferAttribute(
                new Float32Array(ge.attributes.position.count * 2),
                2,
              ),
            );
          for (const a of ["position", "normal", "uv"]) {
            const t = ge.attributes[a];
            if (
              !(t.array instanceof Float32Array) ||
              t.isInterleavedBufferAttribute
            ) {
              const f = new Float32Array(t.count * t.itemSize);
              for (let i = 0; i < t.count; i++)
                for (let c = 0; c < t.itemSize; c++)
                  f[i * t.itemSize + c] = t.getComponent(i, c);
              ge.setAttribute(a, new THREE.BufferAttribute(f, t.itemSize));
            }
          }
          (T.by[mt.name] ||= { mt, l: [] }).l.push(
            ge.index ? ge.toNonIndexed() : ge,
          );
        });
        const out = {};
        for (const k in wh) {
          out[k] = {
            pos: wh[k].node ? wh[k].node.getWorldPosition(new V3()) : new V3(),
            meshes: Object.values(wh[k].by).map((e) => {
              let m = e.mt;
              if (m.transmission > 0 || /glass/i.test(m.name))
                m = new THREE.MeshStandardMaterial({
                  name: "Glass",
                  color: 0x0c1216,
                  roughness: 0.05,
                  metalness: 0.4,
                  transparent: true,
                  opacity: 0.62,
                });
              else {
                m = m.clone();
                m.transmission = 0;
                if (m.iridescence) m.iridescence = 0;
              }
              return [mergeGeometries(e.l), m];
            }),
          };
        }
        out.box = box;
        return out;
      });
    const c = await concept,
      sz = c.box.getSize(new V3()),
      cen = c.box.getCenter(new V3()),
      WN = ["WheelFrontL", "WheelFrontR", "WheelRearL", "WheelRearR"],
      wr = (c.wr ||= WN.map((n) => {
        let r = 0;
        for (const [g] of c[n].meshes) {
          const p = g.attributes.position;
          for (let i = 0; i < p.count; i++)
            r = Math.max(r, Math.hypot(p.getY(i), p.getZ(i)));
        }
        return r;
      })),
      y0 = Math.min(...WN.map((n, i) => c[n].pos.y - wr[i]));
    S.r = Math.max(...wr);
    for (const [g, m] of c.body.meshes) {
      const pm = /^Paint 1/.test(m.name) ? o.userData.paint : m,
        q = new THREE.Mesh(g, pm);
      q.position.set(-cen.x, -y0, -cen.z);
      q.castShadow = !/Glass|Interior|Dash/.test(m.name);
      o.add(q);
    }
    for (const n of [
      "WheelFrontL",
      "WheelFrontR",
      "WheelRearL",
      "WheelRearR",
    ]) {
      const W = c[n],
        pv = new THREE.Group(),
        sp = new THREE.Group();
      for (const [g, m] of W.meshes) {
        const q = new THREE.Mesh(g, m);
        q.castShadow = true;
        sp.add(q);
      }
      pv.add(sp);
      pv.position.set(W.pos.x - cen.x, W.pos.y - y0, W.pos.z - cen.z);
      pv.userData.b = pv.position.clone();
      o.add(pv);
      wheels.push({ pv, sp, y: pv.position.y });
    }
    wheels.sort(
      (a, b) =>
        b.pv.position.z - a.pv.position.z || b.pv.position.x - a.pv.position.x,
    );
    S.wb = wheels[0].pv.position.z - wheels[2].pv.position.z;
    o.userData.size = sz.toArray();
  } else {
    const g = (GM[kind] ||= hatch(kind)),
      ww = kind === "handlovka" ? 0.165 : 0.215,
      wx = S.W / 2 - ww / 2 - 0.015,
      wg = (GM[kind + "w"] ||= wheel(S.r, ww, kind === "handlovka"));
    for (const [k, m] of [
      ["paint", o.userData.paint],
      ["glass", MAT.glass],
      ["rest", (GM[kind + "m"] ||= arch(MAT.rest.clone(), S))],
    ]) {
      if (k === "paint") arch(m, S);
      const q = new THREE.Mesh(g[k], m);
      q.castShadow = true;
      q.receiveShadow = true;
      o.add(q);
    }
    for (const [z, x] of [
      [hx, wx],
      [hx, -wx],
      [-hx, wx],
      [-hx, -wx],
    ]) {
      const pv = new THREE.Group(),
        sp = new THREE.Mesh(wg, MAT.wheel);
      sp.castShadow = true;
      pv.add(sp);
      pv.position.set(x, S.r, z);
      o.add(pv);
      wheels.push({ pv, sp, y: S.r });
    }
  }
  if (!lite) {
    const pm = plate(spz),
      pg = new THREE.PlaneGeometry(0.52, 0.114);
    for (const s of [1, -1]) {
      const p = new THREE.Mesh(pg, pm);
      p.position.set(
        0,
        kind === "koncept" ? 0.42 : 0.42,
        s * (S.L / 2 + (kind === "handlovka" ? 0.062 : 0.03)),
      );
      if (s < 0) p.rotation.y = Math.PI;
      o.add(p);
    }
  }
  const ly = kind === "koncept" ? 0.62 : 0.66;
  o.userData.tail = new THREE.MeshBasicMaterial({ color: 0x300204 });
  for (const s of [1, -1]) {
    const t = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.05, 0.02),
      o.userData.tail,
    );
    t.position.set(
      s * 0.6,
      kind === "handlovka" ? 0.69 : kind === "vtacnik" ? 0.85 : 0.74,
      -S.L / 2 -
        (kind === "koncept" ? -0.04 : kind === "vtacnik" ? 0.025 : 0.005),
    );
    o.add(t);
  }
  o.userData.ly = ly;
  o.userData.wheels = wheels;
  return o;
}
export class Car {
  constructor(w, kind, model) {
    this.w = w;
    this.S = CARS[kind];
    this.kind = kind;
    this.o = model;
    this.p = new V3();
    this.q = new THREE.Quaternion();
    this.v = new V3();
    this.av = new V3();
    this.st = 0;
    this.rpm = 900;
    this.gear = 1;
    this.slip = 0;
    this.wc = [0, 0, 0, 0];
    this.spin = [0, 0, 0, 0];
    this.dmg = 0;
    this.hit = 0;
    this.nit = 1;
    this.surf = [0, 0, 0, 0];
    this.wet = 0;
    this.snow = 0;
    const S = this.S,
      h = S.H * 0.8;
    this.I = new V3(
      (S.m / 12) * (h * h + S.L * S.L) * 1.05,
      (S.m / 12) * (S.W * S.W + S.L * S.L) * 1.1,
      (S.m / 12) * (S.W * S.W + h * h) * 1.5,
    );
    this.hp = [
      [S.wb / 2, S.tr / 2],
      [S.wb / 2, -S.tr / 2],
      [-S.wb / 2, S.tr / 2],
      [-S.wb / 2, -S.tr / 2],
    ].map(([z, x]) => new V3(x, 0.12, z));
    this.rest = 0.3;
    this.k = (S.m * 9.81) / 4 / 0.1;
    this.c = 2 * Math.sqrt((this.k * S.m) / 4) * 0.42;
  }
  place(x, z, a) {
    this._bp = null;
    this.p.set(x, this.w.ground(x, z) + this.S.cg + 0.12, z);
    this.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, a);
    const n = this.w.normal(x, z, new V3());
    this.q.premultiply(
      new THREE.Quaternion().setFromUnitVectors(
        THREE.Object3D.DEFAULT_UP,
        new V3(n.x, n.y, n.z),
      ),
    );
    this.v.set(0, 0, 0);
    this.av.set(0, 0, 0);
    this.sync(0);
  }
  get speed() {
    return this.v.dot(
      this.fwd || (this.fwd = new V3(0, 0, 1).applyQuaternion(this.q)),
    );
  }
  force(F, at) {
    this.F.add(F);
    this.T.add(this._r.copy(at).sub(this.p).cross(F));
  }
  step(dt, inp, solids = []) {
    const n = Math.max(1, Math.min(32, Math.ceil(dt * 120)));
    for (let i = 0; i < n; i++) this.sub(dt / n, inp);
    this.bump(solids);
    this.sync(dt);
  }
  sub(dt, inp) {
    const S = this.S,
      w = this.w,
      t = (this._t ||= Array.from({ length: 10 }, () => new V3()));
    this._r ||= new V3();
    this.F ||= new V3();
    this.T ||= new V3();
    const [up, f, side, P, vel, n, wf, ws, F, qv] = t;
    up.set(0, 1, 0).applyQuaternion(this.q);
    f.set(0, 0, 1).applyQuaternion(this.q);
    side.set(1, 0, 0).applyQuaternion(this.q);
    this.fwd ||= new V3();
    this.fwd.copy(f);
    const sp = this.v.dot(f),
      as = Math.abs(sp);
    this.F.set(0, -9.81 * S.m, 0);
    this.T.set(0, 0, 0);
    const max = S.st / (1 + (as * as) / 210),
      lat = this.v.dot(side),
      target =
        inp.steer * max +
        Math.max(
          -0.22,
          Math.min(0.22, as > 6 ? Math.atan2(lat, as) * 0.55 : 0),
        );
    this.st += Math.max(-dt * 3.4, Math.min(dt * 3.4, target - this.st));
    let thr = inp.thr,
      brk = inp.brk;
    if (sp < 1 && brk > 0.1 && thr < 0.1) {
      thr = -brk * 0.55;
      brk = 0;
    } else if (sp < -0.5 && thr > 0.1) {
      brk = thr;
      thr = 0;
    }
    const tb = inp.run && this.nit > 0 && thr > 0.1 ? 1 : 0;
    this.turbo = tb;
    this.nit = Math.max(0, Math.min(1, this.nit + dt * (tb ? -0.28 : 0.09)));
    const lim =
        1 - Math.max(0, Math.min(1, (as * 3.6 - S.top - tb * 45 + 12) / 12)),
      P_ = S.kw * 1000 * 0.86 * (1 + tb * (S.kw > 500 ? 0.6 : 1)),
      Fd =
        thr *
        Math.min(
          S.m *
            9.81 *
            (S.drive === "F" ? 0.66 : S.drive === "A" ? 1 : 0.8) *
            S.grip,
          P_ / Math.max(as, 4),
        ) *
        (thr < 0 && as > 9 ? 0 : lim);
    let slip = 0,
      gnd = 0;
    for (let i = 0; i < 4; i++) {
      P.copy(this.hp[i]).applyQuaternion(this.q).add(this.p);
      const gy = w.ground(P.x, P.z, P.y + 0.4),
        d = (P.y - gy) / Math.max(0.35, up.y),
        full =
          this.rest +
          S.r +
          0.12 -
          (S.r + 0.12 + this.rest - (S.cg + 0.12) + -0.1),
        c = full - d;
      this.wc[i] = c;
      if (c <= 0) {
        this.surf[i] = -1;
        continue;
      }
      gnd++;
      vel.copy(this.av).cross(qv.copy(P).sub(this.p)).add(this.v);
      w.normal(P.x, P.z, n, 1.6, P.y);
      if (gy > w.h(P.x, P.z) + 0.3) n.set(0, 1, 0);
      const N = Math.max(
        0,
        Math.min(
          this.k * 5,
          this.k * c * (c > 0.2 ? 1 + (c - 0.2) * 9 : 1) - this.c * vel.dot(up),
        ),
      );
      F.copy(n).multiplyScalar(N);
      this.force(F, P);
      const sf = w.surface(P.x, P.z);
      this.surf[i] = sf;
      let mu = [1, 0.93, 0.68, 0.6, 0.58, 0.35, 0.55][sf] * S.grip;
      if (sf < 2) mu *= 1 - 0.24 * this.wet;
      mu *= 1 - 0.52 * this.snow;
      const a = i < 2 ? this.st : 0;
      wf.copy(f).multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
      wf.addScaledVector(n, -wf.dot(n)).normalize();
      ws.copy(n).cross(wf);
      const vl = vel.dot(wf),
        vs = vel.dot(ws),
        awd = S.drive === "A",
        drv = awd || (S.drive === "F") === i < 2,
        hb = inp.hand && i > 1;
      let fx = drv ? Fd / (awd ? 4 : 2) : 0;
      const bf =
        brk * S.m * 9.81 * (i < 2 ? 0.34 : 0.19) + (hb ? S.m * 4.2 : 0);
      fx -= Math.sign(vl) * Math.min(bf, ((Math.abs(vl) * S.m) / 4 / dt) * 0.5);
      fx -=
        vl * (6 + [0, 0, 14, 30, 34, 140, 60][sf]) +
        Math.sign(vl) *
          Math.min(Math.abs(vl) * 200, S.m * 0.03 * (thr ? 0 : 1));
      let fs = ((-vs * S.m) / 4 / dt) * 0.3;
      const sa = Math.abs(Math.atan2(vs, Math.abs(vl) + 1.5)),
        mx =
          mu *
          N *
          (hb ? 0.5 : 1) *
          (sa > 0.16 ? Math.max(0.74, 1 - (sa - 0.16) * 0.8) : 1),
        tot = Math.hypot(fx, fs);
      if (tot > mx) {
        slip = Math.max(
          slip,
          Math.min(1, (tot / mx - 1) * 0.4) *
            Math.min(
              1,
              (Math.abs(vs) +
                (drv && Math.abs(Fd / (awd ? 4 : 2)) > mx ? 4 : 0) +
                (hb ? as * 0.3 : 0)) /
                3.5,
            ),
        );
        const k = mx / tot;
        fx *= k;
        fs *= k;
      }
      F.copy(wf).multiplyScalar(fx).addScaledVector(ws, fs);
      P.addScaledVector(up, -0.02 - S.cg * 0.32);
      this.force(F, P);
    }
    this.slip += (slip - this.slip) * Math.min(1, dt * 14);
    this.gnd = gnd;
    const sl = this.v.length();
    this.F.addScaledVector(this.v, -0.42 * sl);
    if (gnd)
      this.F.addScaledVector(
        up,
        -0.9 * sl * sl * (S.kw > 500 ? 1.9 : S.kw > 200 ? 1.4 : 0.7),
      );
    this.v.addScaledVector(this.F, dt / S.m);
    const qi = (this._q ||= new THREE.Quaternion());
    qi.copy(this.q).invert();
    qv.copy(this.T).applyQuaternion(qi);
    qv.x /= this.I.x;
    qv.y /= this.I.y;
    qv.z /= this.I.z;
    qv.applyQuaternion(this.q);
    this.av.addScaledVector(qv, dt).multiplyScalar(1 - dt * (gnd ? 0.9 : 0.25));
    if (!gnd) {
      this.av.addScaledVector(side, -0.0 * dt);
    }
    this.p.addScaledVector(this.v, dt);
    const a = this.av,
      dq = (this._d ||= new THREE.Quaternion());
    dq.set((a.x * dt) / 2, (a.y * dt) / 2, (a.z * dt) / 2, 1).normalize();
    this.q.premultiply(dq).normalize();
    const g = w.ground(this.p.x, this.p.z, this.p.y) + 0.22;
    if (this.p.y < g) {
      this.p.y = g;
      if (this.v.y < 0) this.v.y *= -0.1;
    }
    const G_ =
        S.kw > 500
          ? [0, 20, 33, 47, 62, 80, 122]
          : S.kw > 200
            ? [0, 15, 26, 38, 51, 66, 96]
            : [0, 12, 21, 32, 44, 64],
      k = Math.abs(sp),
      top = G_.length - 1;
    if (this.gear < top && k > G_[this.gear] * 0.93) {
      this.gear++;
      this.shift = 0.22;
    } else if (this.gear > 1 && k < G_[this.gear - 1] * 0.62) this.gear--;
    this.shift = Math.max(0, (this.shift || 0) - dt);
    const want =
      900 +
      Math.min(1.08, k / G_[this.gear]) * 5700 +
      (gnd ? 0 : thr * 1500) +
      (k < 3 ? Math.abs(thr) * 1700 : 0);
    this.rpm +=
      (want * (this.shift ? 0.82 : 1) - this.rpm) * Math.min(1, dt * 12);
    this.thr = Math.abs(thr);
  }
  impulse(px, pz, nx, nz, e = 0) {
    const rx = px - this.p.x,
      rz = pz - this.p.z,
      vx = this.v.x + this.av.y * rz,
      vz = this.v.z - this.av.y * rx,
      vn = vx * nx + vz * nz;
    if (vn >= 0) return 0;
    const c = rz * nx - rx * nz,
      j = (-(1 + e) * vn) / (1 / this.S.m + (c * c) / this.I.y);
    this.v.x += (j * nx) / this.S.m;
    this.v.z += (j * nz) / this.S.m;
    this.av.y += (c * j) / this.I.y;
    const tx = -nz,
      tz = nx,
      vt = vx * tx + vz * tz,
      jt = -Math.sign(vt) * Math.min(Math.abs(vt) * this.S.m * 0.14, j * 0.14);
    this.v.x += (jt * tx) / this.S.m;
    this.v.z += (jt * tz) / this.S.m;
    return -vn;
  }
  bump(solids) {
    const S = this.S,
      r = S.W / 2 + 0.03,
      o = (this._o ||= {});
    let hit = 0;
    for (const s of [1, -1]) {
      if (this.v.dot(this.fwd) * s < 1) continue;
      const e = (this._e ||= new V3());
      e.set(0, -S.cg + 0.1, s * (S.L / 2 + 0.15))
        .applyQuaternion(this.q)
        .add(this.p);
      const g = this.w.ground(e.x, e.z, e.y + 0.8);
      if (g - e.y > 0.75) {
        const n = this.w.normal(e.x, e.z, {}, 1.2, e.y),
          l = Math.hypot(n.x, n.z);
        if (l > 0.45) {
          const nx = n.x / l,
            nz = n.z / l;
          this.p.x += nx * 0.12;
          this.p.z += nz * 0.12;
          hit = Math.max(hit, this.impulse(e.x, e.z, nx, nz));
        }
      }
    }
    const bp = (this._bp ||= [[], [], []]),
      zs = [S.L / 2 - r, 0, r - S.L / 2];
    for (let bi = 0; bi < 3; bi++) {
      const c = new V3(0, 0, zs[bi]).applyQuaternion(this.q).add(this.p);
      o.x = c.x;
      o.z = c.z;
      o.px = bp[bi][0];
      o.pz = bp[bi][1];
      if (this.w.collide(o, r, this.p.y - S.cg + 0.3)) {
        this.p.x += o.x - c.x;
        this.p.z += o.z - c.z;
        hit = Math.max(
          hit,
          this.impulse(o.x - o.nx * r, o.z - o.nz * r, o.nx, o.nz),
        );
      }
      for (const s of solids) {
        const dx = c.x - s[0],
          dz = c.z - s[1],
          R = r + s[2],
          d2 = dx * dx + dz * dz;
        if (d2 < R * R && d2 > 1e-6) {
          const d = Math.sqrt(d2),
            nx = dx / d,
            nz = dz / d;
          this.p.x += nx * (R - d);
          this.p.z += nz * (R - d);
          hit = Math.max(
            hit,
            this.impulse(s[0] + nx * s[2], s[1] + nz * s[2], nx, nz),
          );
        }
      }
    }
    for (let bi = 0; bi < 3; bi++) {
      const c = new V3(0, 0, zs[bi]).applyQuaternion(this.q).add(this.p);
      bp[bi][0] = c.x;
      bp[bi][1] = c.z;
    }
    // po naraze sa auto neroztoci ani neodskoci, len sa sunie popri prekazke
    if (hit > 0.5) {
      this.av.y *= 0.72;
      this.av.x *= 0.6;
      this.av.z *= 0.6;
      if (this.v.y > 0.6) this.v.y = 0.6;
    }
    this.hit = hit;
  }
  sync(dt) {
    const o = this.o;
    if (!o) return;
    o.position.copy(this.p);
    o.quaternion.copy(this.q);
    o.translateY(-this.S.cg);
    const sp = this.speed;
    o.userData.wheels.forEach((w, i) => {
      w.pv.position.y =
        w.y +
        Math.max(
          -0.09,
          Math.min(0.13, (this.wc[i] > 0 ? this.wc[i] : 0) - 0.1),
        );
      if (i < 2) w.pv.rotation.y = this.st;
      this.spin[i] = (this.spin[i] + (sp / this.S.r) * dt) % 6.2832;
      w.sp.rotation.x = this.spin[i];
    });
  }
}
// ---------- bicykel
export function bikeModel(color = 0x1d4f8f) {
  const o = new THREE.Group(),
    pm = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.35,
      metalness: 0.4,
    }),
    bm = new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.7 }),
    sm = new THREE.MeshStandardMaterial({
      color: 0xb8bec2,
      roughness: 0.3,
      metalness: 0.8,
    }),
    tube = (a, b, r, m, p = o) => {
      const A = new V3(...a),
        C = new V3(...b),
        d = C.clone().sub(A),
        q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), m);
      q.position.copy(A).addScaledVector(d, 0.5);
      q.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, d.normalize());
      q.castShadow = true;
      p.add(q);
      return q;
    },
    R = 0.345,
    rear = [0, R, -0.52],
    bb = [0, 0.29, -0.07],
    seat = [0, 0.8, -0.24],
    hd = [0, 0.84, 0.36],
    ft = [0, R, 0.56];
  tube(bb, seat, 0.019, pm);
  tube(seat, hd, 0.019, pm);
  tube(bb, [0, 0.7, 0.39], 0.023, pm);
  tube(hd, [0, 0.68, 0.4], 0.023, pm);
  for (const s of [0.05, -0.05]) {
    tube([s, ...rear.slice(1)], [s * 0.4, 0.29, -0.07], 0.011, pm);
    tube([s, ...rear.slice(1)], [s * 0.4, 0.78, -0.24], 0.009, pm);
  }
  tube(seat, [0, 0.93, -0.29], 0.014, sm);
  const sd = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.27), bm);
  sd.position.set(0, 0.95, -0.28);
  o.add(sd);
  const fork = new THREE.Group();
  o.add(fork);
  for (const s of [0.05, -0.05])
    tube([s, 0.68, 0.4], [s, ...ft.slice(1)], 0.012, sm, fork);
  tube([0, 0.84, 0.36], [0, 0.99, 0.32], 0.015, sm, fork);
  tube([-0.31, 1.02, 0.3], [0.31, 1.02, 0.3], 0.013, bm, fork);
  for (const s of [1, -1])
    tube([s * 0.2, 1.02, 0.3], [s * 0.32, 1.02, 0.28], 0.019, bm, fork);
  const wh = (p, par) => {
      const g = new THREE.Group();
      g.position.set(...p);
      const t = new THREE.Mesh(
          new THREE.TorusGeometry(R - 0.025, 0.025, 8, 36).rotateY(Math.PI / 2),
          bm,
        ),
        rm = new THREE.Mesh(
          new THREE.TorusGeometry(R - 0.055, 0.011, 6, 36).rotateY(Math.PI / 2),
          sm,
        );
      t.castShadow = true;
      g.add(t, rm);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2,
          s = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0016, 0.0016, R - 0.06, 3),
            sm,
          );
        s.position.set(
          0,
          (Math.cos(a) * (R - 0.06)) / 2,
          (Math.sin(a) * (R - 0.06)) / 2,
        );
        s.rotation.x = a;
        g.add(s);
      }
      par.add(g);
      return g;
    },
    w1 = wh(ft, fork),
    w2 = wh(rear, o),
    cr = new THREE.Group();
  cr.position.set(...bb);
  o.add(cr);
  tube([0.06, 0, 0], [0.07, -0.17, 0], 0.011, sm, cr);
  tube([-0.06, 0, 0], [-0.07, 0.17, 0], 0.011, sm, cr);
  for (const [x, y] of [
    [0.12, -0.17],
    [-0.12, 0.17],
  ]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.08), bm);
    p.position.set(x, y, 0);
    cr.add(p);
  }
  const rg = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.007, 6, 24).rotateY(Math.PI / 2),
    sm,
  );
  rg.position.x = 0.05;
  cr.add(rg);
  o.userData = { fork, w1, w2, cr, R, bb };
  return o;
}
export class Bike {
  constructor(w, model) {
    this.w = w;
    this.o = model;
    this.p = new V3();
    this.a = 0;
    this.v = 0;
    this.st = 0;
    this.ln = 0;
    this.cr = 0;
    this.pit = 0;
    this.vy = 0;
    this.sta = 1;
    this.hit = 0;
  }
  place(x, z, a) {
    this.p.set(x, this.w.ground(x, z), z);
    this.a = a;
    this.v = 0;
    this._bx = undefined;
    this.sync(0);
  }
  get speed() {
    return this.v;
  }
  step(dt, inp, solids = []) {
    let h = 0;
    for (let r = dt; r > 1e-5; r -= 0.035) {
      this.tick(Math.min(0.035, r), inp, solids);
      h = Math.max(h, this.hit);
    }
    this.hit = h;
  }
  tick(dt, inp, solids) {
    const w = this.w,
      sx = Math.sin(this.a),
      cz = Math.cos(this.a),
      sf = w.surface(this.p.x, this.p.z),
      g0 = w.ground(this.p.x - sx * 0.5, this.p.z - cz * 0.5, this.p.y + 0.5),
      g1 = w.ground(this.p.x + sx * 0.5, this.p.z + cz * 0.5, this.p.y + 0.5),
      sl = g1 - g0,
      sprint = inp.run && this.sta > 0.03 && inp.thr > 0.1;
    this.sta = Math.max(0, Math.min(1, this.sta + dt * (sprint ? -0.1 : 0.06)));
    const m = 86,
      P = inp.thr * (sprint ? 1250 : 520);
    let F =
      Math.min(330, P / Math.max(1.2, this.v)) -
      (m * 9.81 * sl) / Math.hypot(1, sl) -
      0.2 * this.v * Math.abs(this.v) -
      Math.sign(this.v) * [4, 5, 11, 20, 22, 90, 34][sf];
    if (inp.brk || inp.hand)
      F -= Math.sign(this.v) * 430 * Math.max(inp.brk, inp.hand ? 1 : 0);
    const nv = this.v + (F / m) * dt;
    this.v =
      (!inp.thr &&
        Math.sign(nv) !== Math.sign(this.v) &&
        Math.abs(sl) < 0.06) ||
      (inp.brk && nv < 0 && this.v >= 0)
        ? Math.max(0, inp.brk ? -0 : 0)
        : nv;
    if (inp.brk && Math.abs(this.v) < 0.3 && !inp.thr) this.v = -0.9 * inp.brk;
    const ms = 0.62 / (1 + this.v * this.v * 0.035);
    this.st += (inp.steer * ms - this.st) * Math.min(1, dt * 6);
    const tr = (this.v * Math.tan(this.st)) / 1.08,
      gmx = (0.72 * 9.81) / Math.max(1, Math.abs(this.v)),
      yr = Math.max(-gmx, Math.min(gmx, tr));
    this.a += yr * dt;
    this.ln +=
      (Math.atan((-this.v * yr) / 9.81) * 0.65 - this.ln) * Math.min(1, dt * 7);
    this.p.x += Math.sin(this.a) * this.v * dt;
    this.p.z += Math.cos(this.a) * this.v * dt;
    const o = (this._o ||= {});
    o.x = this.p.x;
    o.z = this.p.z;
    o.px = this._bx;
    o.pz = this._bz;
    o.nx = null;
    let hit = w.collide(o, 0.42, this.p.y);
    for (const s of solids) {
      const dx = o.x - s[0],
        dz = o.z - s[1],
        d = Math.hypot(dx, dz),
        R = 0.32 + s[2];
      if (d < R && d > 1e-4) {
        o.nx = dx / d;
        o.nz = dz / d;
        o.x = s[0] + o.nx * R;
        o.z = s[1] + o.nz * R;
        hit = true;
      }
    }
    this.hit = 0;
    if (hit && o.nx != null) {
      const q = slide(o.nx, o.nz, this.a, this.v);
      this.hit = q.V;
      this.a = q.a;
      this.v = q.v;
      this.p.x = o.x;
      this.p.z = o.z;
    }
    this._bx = this.p.x;
    this._bz = this.p.z;
    const gy = w.ground(this.p.x, this.p.z, this.p.y + 0.5);
    if (inp.jump && !this.jp && this.p.y < gy + 0.12) {
      this.vy = Math.max(0, this.vy) + 3.7;
      this.p.y = Math.max(this.p.y, gy + 0.04);
    }
    this.jp = !!inp.jump;
    this.vy -= 9.81 * dt;
    this.p.y += this.vy * dt;
    if (this.p.y <= gy + 0.02) {
      this.vy = Math.max(
        -1,
        Math.min(4, ((gy - this.p.y) / Math.max(dt, 0.008)) * 0.5),
      );
      if (this.p.y < gy) this.p.y = gy;
      if (this.vy < 0) this.vy = 0;
    }
    this.pit += (Math.atan(sl) - this.pit) * Math.min(1, dt * 9);
    if (inp.thr)
      this.cr += dt * Math.min(11, 1.5 + this.v * (sprint ? 0.95 : 0.85));
    this.sync(dt);
  }
  sync(dt) {
    const o = this.o,
      u = o.userData;
    o.position.copy(this.p);
    if (dt) this.yo = this.w.surface(this.p.x, this.p.z) < 3 ? 0.045 : 0;
    o.position.y += this.yo || 0;
    o.rotation.set(-this.pit, this.a, this.ln, "YXZ");
    u.fork.rotation.y = this.st;
    u.w1.rotation.x += (this.v / u.R) * dt;
    u.w2.rotation.x += (this.v / u.R) * dt;
    u.cr.rotation.x = this.cr;
  }
  pose() {
    const u = this.o.userData,
      c = Math.cos(this.cr),
      s = Math.sin(this.cr),
      k = 0.17;
    return {
      hip: [0, 1.03, -0.27],
      lean: 0.6,
      feet: [
        [0.12, u.bb[1] - c * k + 0.1, u.bb[2] - s * k - 0.06],
        [-0.12, u.bb[1] + c * k + 0.1, u.bb[2] + s * k - 0.06],
      ],
      hands: [
        [0.265, 1.075, 0.2],
        [-0.265, 1.075, 0.2],
      ],
      grip: [
        [0.265, 1.035, 0.29],
        [-0.265, 1.035, 0.29],
      ],
      elbow: 0.35,
    };
  }
}
