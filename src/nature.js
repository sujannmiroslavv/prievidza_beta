// Stromy (blizke 3D + vzdialene obrazkove) a trava.
import * as THREE from "three";
import { Tree, TreePreset } from "@dgreenheck/ez-tree";
import { key, rng } from "./world.js";
import { G, patch } from "./materials.js";
const KINDS = [
    ["Oak Medium", 13],
    ["Ash Medium", 14],
    ["Aspen Medium", 13],
    ["Pine Medium", 17],
    ["Bush 1", 2.4],
  ],
  S = 256,
  FS = 512,
  RS = 2048;
export class Nature {
  constructor(scene, r, w, q) {
    this.w = w;
    this.q = q;
    this.scene = scene;
    this.ch = new Map();
    this.fch = new Map();
    this.rch = new Map();
    this.solid = [];
    this.t = 0;
    this.tr = new Map();
    for (let i = 0; i < w.trees.length; i += 2) {
      const k = key(Math.floor(w.trees[i] / S), Math.floor(w.trees[i + 1] / S));
      let l = this.tr.get(k);
      if (!l) this.tr.set(k, (l = []));
      l.push(w.trees[i], w.trees[i + 1]);
    }
    this.make(r);
    this.grass();
  }
  make(r) {
    const n = KINDS.length,
      TS = this.q.post ? 512 : 256,
      a2c = this.q.post < 2 && this.q.msaa > 0,
      rt = (this.rt = new THREE.WebGLRenderTarget(TS * n, TS * 2, {
        type: THREE.HalfFloatType,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
        anisotropy: 4,
      })),
      sc = new THREE.Scene();
    this.kinds = [];
    const oc = r.getClearColor(new THREE.Color()).clone(),
      oa = r.getClearAlpha(),
      tm = r.toneMapping;
    r.toneMapping = THREE.NoToneMapping;
    r.setRenderTarget(rt);
    r.setClearColor(0x2c3a18, 0);
    r.clear();
    r.autoClear = false;
    this.pend = [];
    KINDS.forEach(([name, H], i) => {
      const t = new Tree();
      t.loadPreset ? t.loadPreset(name) : t.loadFromJson(TreePreset[name]);
      const o = t.options;
      o.seed = 1000 + i * 77;
      try {
        for (const l of [0, 1, 2, 3]) {
          o.branch.sections[l] =
            l > 1 ? 2 : Math.max(3, Math.round(o.branch.sections[l] * 0.4));
          o.branch.segments[l] = l ? 3 : 5;
        }
        for (const l of [0, 1, 2])
          if (o.branch.children?.[l])
            o.branch.children[l] = Math.max(
              2,
              Math.round(o.branch.children[l] * (i === 3 ? 0.7 : 0.72)),
            );
        o.leaves.count = Math.max(
          3,
          Math.round(o.leaves.count * (i === 4 ? 0.25 : 0.42)),
        );
        o.leaves.size *= i === 4 ? 1.7 : 1.75;
      } catch (e) {
        console.warn("strom", name, e.message);
      }
      t.generate();
      const b = t.branchesMesh,
        l = t.leavesMesh,
        box = new THREE.Box3().setFromObject(t),
        s = H / (box.max.y - Math.max(0, box.min.y)),
        wd = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * s;
      const geo = (m) => {
          const g = m.geometry.clone();
          g.scale(s, s, s);
          return g;
        },
        bm = new THREE.MeshLambertMaterial({
          map: b.material.map || null,
          color: b.material.map ? 0xffffff : 0x5d4a38,
        }),
        lm = new THREE.MeshLambertMaterial({
          map: l.material.map,
          color: l.material.color?.clone() || 0xffffff,
          alphaTest: 0.45,
          alphaToCoverage: a2c,
          side: THREE.DoubleSide,
        });
      if (bm.map) bm.map.colorSpace = THREE.SRGBColorSpace;
      patch(bm, "bark", {}, { map: "diffuseColor.rgb*=mix(1.,.7,uWet);" });
      patch(
        lm,
        "leaf",
        {},
        {
          pre: "#ifdef USE_INSTANCING\nvec3 ip=instanceMatrix[3].xyz;float wv=sin(uTime*1.7+ip.x*.3+transformed.y*.6)+.5*sin(uTime*3.9+transformed.x*1.3+ip.z);transformed.xz+=wv*.035*uWind*smoothstep(1.,9.,transformed.y);\n#endif",
          map: "diffuseColor.rgb*=1.15+.5*vn(vW.xz*.12);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.94),uSnow*.62*vn(vW.xz*3.+vW.y));",
          emis: "totalEmissiveRadiance+=diffuseColor.rgb*.05*(1.-uNight);",
        },
      );
      const N = Math.max(1, this.q.near || 1),
        mb = new THREE.InstancedMesh(geo(b), bm, N),
        ml = new THREE.InstancedMesh(geo(l), lm, N);
      for (const m of [mb, ml]) {
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        m.count = 0;
        this.scene.add(m);
      }
      const tris =
        ((mb.geometry.index?.count || 0) + (ml.geometry.index?.count || 0)) / 3;
      this.kinds.push({ name, H, wd, mb, ml, tris });
      const cb = new THREE.Mesh(
          mb.geometry,
          new THREE.MeshBasicMaterial({
            map: bm.map,
            color: bm.map ? 0xb0b0b0 : 0x4a3b2d,
          }),
        ),
        cl = new THREE.Mesh(
          ml.geometry,
          new THREE.MeshBasicMaterial({
            map: lm.map,
            color: lm.color,
            alphaTest: 0.4,
            side: THREE.DoubleSide,
          }),
        );
      const hw = (wd / 2) * 1.04,
        cam = new THREE.OrthographicCamera(-hw, hw, H * 1.02, 0, 0.1, 400);
      const shot = () => {
        sc.add(cb, cl);
        for (let y = 0; y < 2; y++) {
          const a = y * 1.9 + 0.4;
          cam.position.set(Math.sin(a) * 100, 0, Math.cos(a) * 100);
          cam.lookAt(0, 0, 0);
          cam.updateMatrixWorld();
          rt.viewport.set(
            (i + 2 / 256) * TS,
            (y + 2 / 256) * TS,
            (TS * 252) / 256,
            (TS * 252) / 256,
          );
          rt.scissor.copy(rt.viewport);
          rt.scissorTest = true;
          r.setRenderTarget(rt);
          r.clear(true, true);
          r.render(sc, cam);
        }
        sc.remove(cb, cl);
      };
      shot();
      this.pend.push([shot, [bm.map, lm.map], 0]);
    });
    this.restore = () => {
      r.setRenderTarget(null);
      r.autoClear = true;
      r.setClearColor(oc, oa);
      r.toneMapping = tm;
    };
    this.restore();
    this.reshoot = () => {
      const t = r.toneMapping;
      r.toneMapping = THREE.NoToneMapping;
      r.setClearColor(0x2c3a18, 0);
      r.autoClear = false;
      for (const p of this.pend) p[0]();
      r.setRenderTarget(null);
      r.autoClear = true;
      r.setClearColor(oc, oa);
      r.toneMapping = t;
    };
    this.shots = 0;
    const qd = new THREE.PlaneGeometry(1, 1);
    qd.translate(0, 0.5, 0);
    this.qd = qd;
    this.uNear = { value: 0 };
    const wds = KINDS.map((k, i) => this.kinds[i].wd.toFixed(2)),
      hs = KINDS.map((k) => k[1].toFixed(2));
    this.imp = patch(
      new THREE.MeshLambertMaterial({ alphaTest: 0.4, alphaToCoverage: a2c }),
      "imp",
      {
        tI: { value: rt.texture },
        uNear: this.uNear,
        uRid: {
          value: new THREE.Vector2(
            (this.q.far || this.q.forest) - 260,
            (this.q.far || this.q.forest) + 60,
          ),
        },
      },
      {
        vp: "attribute vec4 iP;attribute vec3 iT;varying vec2 vI;varying vec3 vR3,vF3;varying vec2 vQ;varying float vTn;varying vec3 vCl;uniform float uNear;uniform vec2 uRid;",
        pre: `float cl=step(9.5,iT.x);int kd=int(mod(iT.x,10.)+.5);float wd=(1.+2.3*cl)*float[5](${wds})[kd],ht=float[5](${hs})[kd];vec3 f3=normalize(vec3(cameraPosition.x-iP.x,0.,cameraPosition.z-iP.z)+vec3(1e-4,0.,0.));vec3 r3=vec3(f3.z,0.,-f3.x);float dn=distance(cameraPosition.xz,iP.xz);float sc=iP.w*step(uNear,dn);if(cl>.5)sc*=smoothstep(uRid.x,uRid.y,dn);transformed=iP.xyz+(r3*position.x*wd*1.04+vec3(0.,position.y*ht*1.02,0.))*sc;vI=vec2((iT.x+(uv.x*252.+2.)/256.)/5.,(floor(iT.y*1.99)+(uv.y*252.+2.)/256.)/2.);vCl=vec3(cl,uv.x,iT.x-10.*cl);vR3=r3;vF3=f3;vQ=uv*2.-1.;vTn=iT.z;`,
        fp: "uniform sampler2D tI;varying vec2 vI;varying vec3 vR3,vF3;varying vec2 vQ;varying float vTn;varying vec3 vCl;",
        map: "vec2 ui=vI;if(vCl.x>.5)ui.x=(floor(vCl.z+.5)+(fract(vCl.y*3.)*252.+2.)/256.)/5.;vec4 im=vCl.x>.5?textureLod(tI,ui,4.5):texture2D(tI,ui);if(vCl.x>.5)im.a*=1.6;diffuseColor=vec4(im.rgb/max(im.a,.3)*(.74+.42*vTn)*(.62+.42*smoothstep(-1.,.7,vQ.y)),im.a);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.89,.94),uSnow*(.35+.3*vTn));",
        normal:
          "normal=normalize((viewMatrix*vec4(vR3*vQ.x*.75+vec3(0.,.55+.3*vQ.y,0.)+vF3*.5,0.)).xyz);",
      },
    );
  }
  // far: 0 blizke, 1 vzdialene, 2 hrebene (skupiny stromov az po obzor)
  gen(a, b, far) {
    const w = this.w,
      sz = [S, FS, RS][+far],
      x0 = a * sz,
      z0 = b * sz,
      R = rng(key(a, b) + far * 7),
      P = [],
      T = [],
      st = [6.6, 17, 44][+far],
      n = Math.floor(sz / st),
      cr = this.crown,
      add = (x, z, k, s) => {
        P.push(x, w.top(x, z) - 0.1, z, s);
        T.push(k, R(), R());
      };
    let miss = 0;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = x0 + (i + R()) * st,
          z = z0 + (j + R()) * st,
          m = w.mask(x, z),
          u = R(),
          v = R();
        if (w.trk?.has(w.tk(x, z))) continue;
        if (far === 2) {
          if (m === 3)
            add(
              x,
              z,
              10 + (v < 0.3 + w.h(x, z) / 900 ? 3 : v < 0.7 ? 1 : 0),
              1.05 + u * 0.5,
            );
          continue;
        }
        const town =
            m === 5 ||
            m === 1 ||
            m === 0 ||
            m === 10 ||
            m === 11 ||
            m === 12 ||
            m === 6 ||
            m === 2,
          c = town && cr ? cr(x, z) : 0;
        if (c < 0) miss++;
        if (far) {
          if (m === 3)
            add(
              x,
              z,
              v < 0.3 + w.h(x, z) / 900 ? 3 : v < 0.7 ? 1 : 0,
              1.45 + u * 0.5,
            );
          else if (c === 1 && u < 0.8 && w.off(x, z, 2) && w.soil(x, z))
            add(x, z, v < 0.5 ? 1 : 0, 0.8 + u * 0.5);
          continue;
        }
        let k = -1,
          s = 0.75 + R() * 0.5;
        const y = m === 3 ? w.h(x, z) : 0;
        if (m === 3) {
          if (u < 0.86)
            k = v < 0.16 + y / 700 ? 3 : v < 0.5 ? 0 : v < 0.82 ? 1 : 2;
          else k = 4;
        } else if (c === 1) {
          if (u < 0.82) {
            k = v < 0.4 ? 0 : v < 0.78 ? 1 : v < 0.86 ? 2 : v < 0.95 ? 3 : 4;
            s *= m === 5 || m === 6 ? 0.62 : 0.82;
          }
        } else if (m === 11) {
          if (u < 0.4) ((k = v < 0.6 ? 4 : 2), (s *= v < 0.6 ? 1 : 0.5));
        } else if (m === 10) {
          if (u < 0.2) ((k = 0), (s *= 0.42));
        } else if (m === 5) {
          if (u < 0.04) ((k = v < 0.7 ? 4 : 0), (s *= v < 0.7 ? 1 : 0.42));
        } else if (m === 1 || m === 0) {
          if (u < 0.008) ((k = v < 0.7 ? 4 : 1), (s *= 0.7));
        }
        if (
          k >= 0 &&
          w.off(x, z, m === 3 ? 0.7 : k === 4 ? 1 : 1.3) &&
          (m === 3 || w.soil(x, z))
        )
          add(x, z, k, s);
      }
    if (!far) {
      const l = this.tr.get(key(a, b)) || [];
      for (let i = 0; i < l.length; i += 2)
        add(l[i], l[i + 1], R() < 0.5 ? 1 : 0, 0.5 + R() * 0.35);
    }
    const h = {
      P: new Float32Array(P),
      T: new Float32Array(T),
      n: P.length / 4,
      x: x0 + sz / 2,
      z: z0 + sz / 2,
      mesh: null,
      miss: miss > 12,
    };
    if (h.n) {
      const g = new THREE.InstancedBufferGeometry();
      g.index = this.qd.index;
      g.attributes.position = this.qd.attributes.position;
      g.attributes.uv = this.qd.attributes.uv;
      g.attributes.normal = this.qd.attributes.normal;
      g.setAttribute("iP", new THREE.InstancedBufferAttribute(h.P, 4));
      g.setAttribute("iT", new THREE.InstancedBufferAttribute(h.T, 3));
      g.instanceCount = h.n;
      g.boundingSphere = new THREE.Sphere(
        new THREE.Vector3(h.x, w.h(h.x, h.z), h.z),
        sz * 0.9,
      );
      h.mesh = new THREE.Mesh(g, this.imp);
      h.mesh.frustumCulled = true;
      h.mesh.matrixAutoUpdate = false;
      this.scene.add(h.mesh);
    }
    return h;
  }
  tier(map, sz, r0, r1, c, far, bud = 1) {
    const n = Math.ceil(r1 / sz),
      a0 = Math.floor(c.x / sz),
      b0 = Math.floor(c.z / sz),
      todo = [];
    for (let a = a0 - n; a <= a0 + n; a++)
      for (let b = b0 - n; b <= b0 + n; b++) {
        const x = (a + 0.5) * sz,
          z = (b + 0.5) * sz,
          d = Math.hypot(x - c.x, z - c.z),
          k = key(a, b),
          h = map.get(k);
        if (d < r1 && !h) todo.push([d, a, b, k]);
        else if (h?.miss && d < r1 && (h.wt = (h.wt || 0) - 1) < 0) {
          h.wt = 40;
          const m = Math.ceil(sz / 300);
          let ok = !!this.crown;
          for (let p = 0; p <= m && ok; p++)
            for (let q = 0; q <= m && ok; q++)
              ok =
                this.crown(
                  x + (p / m - 0.5) * sz * 0.99,
                  z + (q / m - 0.5) * sz * 0.99,
                ) >= 0;
          if (ok) todo.push([d, a, b, k]);
        }
        if (h?.mesh) h.mesh.visible = d < r1 && d >= r0;
      }
    for (const [k, h] of map)
      if (Math.hypot(h.x - c.x, h.z - c.z) > r1 + sz) this.free(map, k, h);
    todo.sort((a, b) => a[0] - b[0]);
    for (const [, a, b, k] of todo.slice(0, bud)) {
      const o = map.get(k);
      if (o) this.free(map, k, o);
      const h = this.gen(a, b, far);
      h.wt = 40;
      if (o) h.miss = false;
      map.set(k, h);
    }
    return Math.max(0, todo.length - bud);
  }
  free(map, k, h) {
    if (h.mesh) {
      this.scene.remove(h.mesh);
      h.mesh.geometry.dispose();
    }
    map.delete(k);
  }
  update(c, dt) {
    if (this.shots < 3 && (this.st = (this.st || 0) + dt) > 1.2) {
      this.st = 0;
      this.shots++;
      this.reshoot();
    }
    if (this.hidden) return;
    const B = this.wait ? 5 : 1;
    let pn = this.tier(this.ch, S, 0, this.q.forest, c, 0, B);
    if (this.q.far)
      pn += this.tier(this.fch, FS, this.q.forest - 60, this.q.far, c, 1, B);
    if (this.q.ridge) pn += this.tier(this.rch, RS, 0, this.q.ridge, c, 2, B);
    this.t -= dt;
    for (const T of this.gs) pn += this.grassUp(T, c, dt);
    this.pending = pn;
    if (this.t > 0) return;
    this.t = 0.3;
    const o = [],
      R = 62;
    for (const h of this.ch.values()) {
      if (Math.abs(h.x - c.x) > S / 2 + R || Math.abs(h.z - c.z) > S / 2 + R)
        continue;
      for (let i = 0; i < h.n; i++) {
        const d = (h.P[i * 4] - c.x) ** 2 + (h.P[i * 4 + 2] - c.z) ** 2;
        if (d < R * R) o.push([d, h, i]);
      }
    }
    o.sort((a, b) => a[0] - b[0]);
    const n = Math.min(this.q.near, o.length);
    this.uNear.value = this.q.near
      ? o.length > n
        ? Math.sqrt(o[n][0])
        : R
      : 0;
    for (const k of this.kinds) k.mb.count = k.ml.count = 0;
    const m = new THREE.Matrix4(),
      e = new THREE.Euler(),
      qt = new THREE.Quaternion(),
      p = new THREE.Vector3(),
      s = new THREE.Vector3();
    this.solid.length = 0;
    for (let i = 0; i < Math.min(o.length, 60); i++) {
      const [, h, j] = o[i],
        P = h.P;
      if (h.T[j * 3] !== 4)
        this.solid.push([
          P[j * 4],
          P[j * 4 + 2],
          0.28 * P[j * 4 + 3] + 0.08,
          P[j * 4 + 1],
        ]);
    }
    for (let i = 0; i < n; i++) {
      const [, h, j] = o[i],
        P = h.P,
        k = this.kinds[h.T[j * 3]];
      qt.setFromEuler(e.set(0, h.T[j * 3 + 1] * 6.28, 0));
      m.compose(
        p.set(P[j * 4], P[j * 4 + 1], P[j * 4 + 2]),
        qt,
        s.setScalar(P[j * 4 + 3]),
      );
      k.mb.setMatrixAt(k.mb.count++, m);
      k.ml.setMatrixAt(k.ml.count++, m);
    }
    for (const k of this.kinds) {
      k.mb.instanceMatrix.needsUpdate = k.ml.instanceMatrix.needsUpdate = true;
      k.mb.visible = k.ml.visible = k.mb.count > 0;
    }
  }
  // trava v troch pasmach okolo kamery: husta blizko, redsie trsy dalej, velke trsy az po stovky metrov; farba podla snimky pod nou
  grass() {
    this.gs = [];
    if (!this.q.grass) return;
    const q = this.q;
    this.push = { value: new THREE.Vector4(0, 0, 0, 1) };
    this.pushS = { value: new THREE.Vector2(0.3, 0.3) };
    const r1 = (q.grass * 0.44) / 2,
      r2 = (q.gmid[0] * q.gmid[1]) / 2,
      r3 = (q.gfar[0] * q.gfar[1]) / 2;
    this.gs.push(
      this.band(0, q.grass, 0.44, [0, 0], [r1 * 0.72, r1 * 0.98]),
      this.band(1, ...q.gmid, [r1 * 0.5, r1 * 0.85], [r2 * 0.74, r2 * 0.98]),
      this.band(2, ...q.gfar, [r2 * 0.6, r2 * 0.9], [r3 * 0.55, r3 * 0.98]),
    );
  }
  band(lv, n, D, fi, fo) {
    const P = [],
      N = [],
      I = [],
      F = [],
      R = rng(5 + lv);
    let v = 0;
    if (!lv) {
      for (let i = 0; i < 12; i++) {
        const a = R() * 6.28,
          x = (R() - 0.5) * 0.6,
          z = (R() - 0.5) * 0.6,
          h = 0.5 + R() * 0.5,
          w = 0.008 + R() * 0.008,
          dx = Math.cos(a) * w,
          dz = Math.sin(a) * w,
          b = 0.1 + R() * 0.28,
          lx = -Math.sin(a) * b,
          lz = Math.cos(a) * b;
        P.push(
          x - dx,
          0,
          z - dz,
          x + dx,
          0,
          z + dz,
          x - dx * 0.8 + lx * 0.3,
          h * 0.55,
          z - dz * 0.8 + lz * 0.3,
          x + dx * 0.8 + lx * 0.3,
          h * 0.55,
          z + dz * 0.8 + lz * 0.3,
          x + lx,
          h,
          z + lz,
        );
        for (let q = 0; q < 5; q++) {
          N.push(x, 0, z);
          F.push(0);
        }
        I.push(v, v + 1, v + 3, v, v + 3, v + 2, v + 2, v + 3, v + 4);
        v += 5;
      }
      const s = 0.02,
        y = 1.02;
      P.push(
        -0.004,
        0,
        0,
        0.004,
        0,
        0,
        0,
        y,
        0,
        -s,
        y,
        -s,
        s,
        y,
        -s,
        s,
        y,
        s,
        -s,
        y,
        s,
      );
      for (let q = 0; q < 7; q++) {
        N.push(0, 0, 0);
        F.push(q < 3 ? 1 : 2);
      }
      I.push(v, v + 1, v + 2, v + 3, v + 4, v + 5, v + 3, v + 5, v + 6);
    } else
      for (let i = 0; i < (lv === 1 ? 9 : 8); i++) {
        const a = R() * 6.28,
          sp = D * 1.3,
          x = (R() - 0.5) * sp,
          z = (R() - 0.5) * sp,
          h = 0.55 + R() * 0.5,
          w = lv === 1 ? 0.03 + R() * 0.025 : 0.13 + R() * 0.1,
          dx = Math.cos(a) * w,
          dz = Math.sin(a) * w,
          b = lv === 1 ? 0.1 + R() * 0.2 : R() * 0.2;
        P.push(
          x - dx,
          0,
          z - dz,
          x + dx,
          0,
          z + dz,
          x - Math.sin(a) * b,
          h,
          z + Math.cos(a) * b,
        );
        for (let q = 0; q < 3; q++) {
          N.push(x, 0, z);
          F.push(0);
        }
        I.push(v, v + 1, v + 2);
        v += 3;
      }
    const g = new THREE.InstancedBufferGeometry(),
      T = {
        lv,
        n,
        D,
        gp: new Float32Array(n * n * 4),
        gt: new Uint8Array(n * n * 4),
        gc: new Int32Array(n * n * 2).fill(-1e8),
        l: { x: 1e9, z: 0, a: 0, f: 0 },
        todo: 1,
      };
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute("aF", new THREE.Float32BufferAttribute(F, 1));
    g.setIndex(I);
    T.a = new THREE.InstancedBufferAttribute(
      new Float32Array(n * n * 4),
      4,
    ).setUsage(THREE.DynamicDrawUsage);
    T.b = new THREE.InstancedBufferAttribute(
      new Uint8Array(n * n * 4),
      4,
      true,
    ).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("iP", T.a);
    g.setAttribute("iC", T.b);
    g.instanceCount = 0;
    const f = (x) => x.toFixed(1);
    T.m = new THREE.Mesh(
      g,
      patch(
        new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
        "grass" + lv + "_" + n,
        { uPush: this.push, uPS: this.pushS },
        {
          vp: "attribute vec4 iP;attribute vec4 iC;attribute float aF;varying vec3 vG;varying float vH;uniform vec4 uPush;uniform vec2 uPS;",
          pre: `float gd=distance(cameraPosition.xz,iP.xz);vH=transformed.y;float fl=step(.98,iC.a);float gk=${lv ? `smoothstep(${f(fi[0])},${f(fi[1])},gd)*` : ""}(1.-smoothstep(${f(fo[0])},${f(fo[1])},gd));if(aF>.5)gk*=fl;
      transformed.xz=normal.xz+(transformed.xz-normal.xz)*(1.+gd*${lv === 0 ? ".13" : lv === 1 ? ".035" : ".006"});float pk=0.;${lv === 2 ? "" : "vec2 lp=iP.xz+normal.xz-uPush.xy;lp=vec2(lp.x*uPush.w-lp.y*uPush.z,lp.x*uPush.z+lp.y*uPush.w);float pd=max(abs(lp.x)-uPS.x,abs(lp.y)-uPS.y);pk=1.-smoothstep(0.,.3,pd);"}
      float hh=iP.w*gk*(1.-.86*pk);float ws=sin(uTime*1.3+iP.x*.16+iP.z*.11)*.5+.5;float wv=(sin(uTime*2.4+iP.x*.5+iP.z*.35)*.35+ws)*.2*uWind;transformed.xz+=vec2(wv,wv*.45)*vH*vH*iP.w*1.3;transformed.y*=hh;transformed*=step(.01,hh);transformed+=iP.xyz;
      vec3 gc=pow(iC.rgb,vec3(2.2))*vec3(.66,.645,.6);float gl=clamp(dot(gc,vec3(.35,.5,.15)),.052,.17);gc*=gl/max(.001,dot(gc,vec3(.35,.5,.15)));gc=mix(vec3(.62,1.,.26)*gl*1.12,gc,smoothstep(.0,.035,max(gc.r,gc.g)-gc.b*1.05));vec3 gr=vec3(.62,1.,.26)*gl*1.12;gc=mix(gc,gr,.34);float rn=fract(iP.x*7.31+iP.z*3.17);vec3 tip=mix(gc*vec3(1.42,1.5,1.05)+vec3(.012,.016,0.),vec3(.34,.29,.13)*(gl*4.+.3),rn*rn*.22);vG=mix(gc*.62,tip,vH);${lv ? `vG=mix(vG,gc*(.8+.5*vH),smoothstep(${lv === 1 ? "20.,70." : "50.,200."},gd)*.6);` : ""}if(aF>1.5)vG=rn<.55?vec3(.85,.62,.05):vec3(.8,.8,.76);`,
          fp: "varying vec3 vG;varying float vH;",
          map: "diffuseColor.rgb=mix(vG,vec3(.85,.89,.95),uSnow*.85*vH);diffuseColor.rgb*=mix(1.,.8,uWet);",
          normal: "normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);",
        },
      ),
    );
    T.m.frustumCulled = false;
    T.m.receiveShadow = lv < 2;
    this.scene.add(T.m);
    return T;
  }
  // doplni bunky, ktore pribudli na okraji; vrati, kolko ich este chyba
  grassUp(T, c, dt = 0) {
    const D = T.D,
      n = T.n,
      lv = T.lv,
      cx = Math.floor(c.x / D),
      cz = Math.floor(c.z / D);
    T.w = (T.w || 0) - dt;
    if (cx === T.x && cz === T.z && !T.todo && !(T.bad && T.w < 0)) return 0;
    if (T.w < 0) T.w = 0.6;
    T.x = cx;
    T.z = cz;
    const w = this.w,
      h = n >> 1,
      md = (a, b) => ((a % b) + b) % b,
      C = [0, 0, 0],
      max = this.wait ? 7000 : [1300, 800, 700][lv];
    let ch = 0;
    T.bad = 0;
    T.todo = 0;
    for (let b = 0; b < n; b++)
      for (let a = 0; a < n; a++) {
        const X = cx - h + md(a - (cx - h), n),
          Z = cz - h + md(b - (cz - h), n),
          i = b * n + a;
        if (T.gc[i * 2] === X && T.gc[i * 2 + 1] === Z) continue;
        if (++ch > max) {
          T.todo = 1;
          b = n;
          break;
        }
        const r = Math.sin(X * 12.9898 + Z * 78.233 + lv) * 43758.5453,
          f = r - Math.floor(r),
          f2 = (f * 91.7) % 1,
          x = (X + f) * D,
          z = (Z + ((f * 7.13) % 1)) * D,
          k = w.grassAt(x, z, lv * 0.55);
        let ht =
          k === 1
            ? 0.26 + f2 * 0.34
            : k === 5
              ? 0.2 + f2 * 0.3
              : k === 2
                ? 0.15 + f2 * 0.13
                : k === 3
                  ? f2 < 0.55 || lv
                    ? 0.12 + f2 * 0.3
                    : 0
                  : k === 4 && lv < 2
                    ? f2 < 0.3
                      ? 0.2 + f2 * 0.5
                      : 0
                    : 0;
        if (ht) {
          const q =
            Math.sin(x * 0.11) * Math.cos(z * 0.13) +
            Math.sin(x * 0.031 + z * 0.043);
          ht *= (0.85 + q * 0.22) * (1 + lv * 0.12);
        }
        if (
          ht &&
          k === 1 &&
          w.bg.has(key(Math.floor(x / 48), Math.floor(z / 48)))
        )
          ht *= 0.72;
        const ok = ht ? this.ground?.(x, z, C) : true;
        if (!ok) {
          T.bad++;
          C[0] = 88;
          C[1] = 98;
          C[2] = 60;
        } else {
          T.gc[i * 2] = X;
          T.gc[i * 2 + 1] = Z;
        }
        T.gp[i * 4] = x;
        T.gp[i * 4 + 1] = ht ? w.hr(x, z) - 0.03 : 0;
        T.gp[i * 4 + 2] = z;
        T.gp[i * 4 + 3] = ht;
        T.gt[i * 4] = C[0];
        T.gt[i * 4 + 1] = C[1];
        T.gt[i * 4 + 2] = C[2];
        T.gt[i * 4 + 3] = !lv && (k === 1 || k === 5) && f2 > 0.9 ? 255 : 0;
      }
    if (ch) T.l.x = 1e9;
    return T.todo || T.bad > n ? 1 : 0;
  }
  // do kreslenia idu len trsy, ktore su v zabere kamery a v pasme
  grassCull(cam) {
    if (!cam) return;
    const c = cam.position,
      d = (this._d ||= new THREE.Vector3());
    d.set(0, 0, -1).applyQuaternion(cam.quaternion);
    const a = Math.atan2(d.x, d.z);
    const hf =
        Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + 0.3,
      ch = Math.abs(d.y) > 0.55 ? -2 : Math.cos(Math.min(3.1, hf)),
      fx = Math.sin(a),
      fz = Math.cos(a);
    for (const T of this.gs) {
      const L = T.l,
        da = a - L.a,
        lv = T.lv,
        mv = [0.8, 1.6, 4][lv];
      if (
        Math.abs(c.x - L.x) + Math.abs(c.z - L.z) < mv &&
        Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) < 0.1 &&
        Math.abs(cam.fov - L.f) < 2.5 &&
        Math.abs(d.y - L.y) < 0.12
      )
        continue;
      L.x = c.x;
      L.z = c.z;
      L.a = a;
      L.f = cam.fov;
      L.y = d.y;
      const R = (T.n * T.D) / 2 + 1,
        R2 = R * R,
        q = this.q,
        r0 = Math.max(
          0,
          (lv === 1
            ? q.grass * 0.11
            : lv === 2
              ? q.gmid[0] * q.gmid[1] * 0.3
              : 0) -
            mv -
            1,
        ),
        r02 = r0 * r0,
        P = T.gp,
        S = new Uint32Array(T.gt.buffer),
        oP = T.a.array,
        oT = new Uint32Array(T.b.array.buffer),
        N = T.n * T.n;
      let k = 0;
      for (let i = 0; i < N; i++) {
        const h = P[i * 4 + 3];
        if (!h) continue;
        const x = P[i * 4],
          z = P[i * 4 + 2],
          dx = x - c.x,
          dz = z - c.z,
          e = dx * dx + dz * dz;
        if (
          e > R2 ||
          e < r02 ||
          (e > 64 && dx * fx + dz * fz < ch * Math.sqrt(e))
        )
          continue;
        oP[k * 4] = x;
        oP[k * 4 + 1] = P[i * 4 + 1];
        oP[k * 4 + 2] = z;
        oP[k * 4 + 3] = h;
        oT[k++] = S[i];
      }
      T.m.geometry.instanceCount = k;
      T.m.visible = k > 0;
      if (k)
        for (const b of [T.a, T.b]) {
          b.clearUpdateRanges();
          b.addUpdateRange(0, k * 4);
          b.needsUpdate = true;
        }
    }
  }
}
