// Lampy, tabule obci, voda, ploty, mosty, zastavky.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { key } from "./world.js";
import { patch, tex, TBN } from "./materials.js";
const S = 256,
  box = (w, h, d, x, y, z, c, rx = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    g.translate(x, y, z);
    return col(g, c);
  },
  col = (g, c) => {
    const k = new THREE.Color(c),
      n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) k.toArray(a, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return g;
  };
export class Props {
  constructor(scene, w, q) {
    this.scene = scene;
    this.w = w;
    this.q = q;
    this.solid = [];
    this.last = new THREE.Vector3(1e9, 0, 0);
    this.piers = [];
    this.lamps();
    this.signs();
    this.water();
    this.bridges();
    this.tunnels();
    this.stops();
    this.lifts();
    this.jumps();
    this.fch = new Map();
    for (const f of w.fences)
      for (let i = 0; i + 3 < f.p.length; i += 2) {
        const k = key(
          Math.floor((f.p[i] + f.p[i + 2]) / 2 / S),
          Math.floor((f.p[i + 1] + f.p[i + 3]) / 2 / S),
        );
        let h = this.fch.get(k);
        if (!h)
          this.fch.set(
            k,
            (h = {
              x: (Math.floor((f.p[i] + f.p[i + 2]) / 2 / S) + 0.5) * S,
              z: (Math.floor((f.p[i + 1] + f.p[i + 3]) / 2 / S) + 0.5) * S,
              l: [],
              mesh: null,
            }),
          );
        h.l.push([f, i]);
      }
    this.fmat = patch(
      new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.5 }),
      "fence",
      {},
      {
        vp: "attribute vec3 aF;varying vec3 vF;",
        vs: "vF=aF;",
        fp: "varying vec3 vF;",
        map: "float fa=1.;if(vF.z<.5){float fw=fwidth(vF.x*7.);float sl=step(.28,fract(vF.x*7.));fa=max(sl,step(abs(fract(vF.y*1.6)-.5),.07));fa=max(fa,step(fract(vF.x/2.4),.04));fa=mix(fa,.72,smoothstep(.45,.9,fw));diffuseColor.rgb=mix(vec3(.2,.13,.08),vec3(.3,.21,.13),h21(vec2(floor(vF.x*7.),1.)));}else if(vF.z<1.5){vec2 bq=vec2(vF.x*1.9,vF.y*3.4);float br=floor(bq.y);bq.x+=fract(sin(br*7.3)*43.)*.9;bq.x*=1.+.35*fract(br*.37);vec2 bi=floor(bq),bf=fract(bq),bw=max(fwidth(bq),vec2(.001));float mo=1.-(1.-smoothstep(.0,.05+bw.x,bf.x)*smoothstep(0.,.05+bw.x,1.-bf.x)*smoothstep(0.,.08+bw.y,bf.y)*smoothstep(0.,.08+bw.y,1.-bf.y))*(1.-smoothstep(.3,.9,max(bw.x,bw.y)));vec3 st=mix(vec3(.36,.33,.285),vec3(.52,.48,.41),h21(bi));diffuseColor.rgb=mix(vec3(.27,.255,.23),st,mo)*(.84+.26*vn(vF.xy*7.))*(.86+.14*smoothstep(0.,1.2,vF.y));}else if(vF.z<2.5){diffuseColor.rgb=mix(vec3(.03,.07,.015),vec3(.1,.17,.04),vn(vF.xy*9.));fa=step(vF.y,1.25+.2*vn(vF.xx*5.));}else{fa=step(abs(vF.y-.62),.17);diffuseColor.rgb=vec3(.5);}diffuseColor.a=fa;",
      },
    );
  }
  lamps() {
    const g = mergeGeometries([
        col(
          new THREE.CylinderGeometry(0.055, 0.09, 7, 6).translate(0, 3.5, 0),
          0x7d8488,
        ),
        box(0.06, 0.06, 1.5, 0, 6.95, 0.72, 0x7d8488),
        box(0.24, 0.09, 0.55, 0, 6.93, 1.5, 0x9aa0a3),
      ]),
      N = this.q.lamps;
    this.lm = new THREE.InstancedMesh(
      g,
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      N,
    );
    this.lm.castShadow = true;
    this.lm.frustumCulled = false;
    this.lh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.2, 0.03, 0.46).translate(0, 6.87, 1.5),
      patch(
        new THREE.MeshBasicMaterial({ color: 0xdddddd }),
        "lhead",
        {},
        { map: "diffuseColor.rgb=mix(vec3(.5),vec3(6.,4.4,2.6),uNight);" },
      ),
      N,
    );
    this.lh.frustumCulled = false;
    this.lg = new THREE.InstancedMesh(
      new THREE.CircleGeometry(9, 20)
        .rotateX(-Math.PI / 2)
        .translate(0, 0.12, 1.5),
      patch(
        new THREE.MeshBasicMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -12,
          fog: false,
        }),
        "lglow",
        {},
        {
          vp: "varying vec2 vG;",
          vs: "vG=position.xz-vec2(0.,1.5);",
          fp: "varying vec2 vG;",
          map: "float gd=1.-smoothstep(0.,8.8,length(vG));diffuseColor=vec4(vec3(1.,.7,.4)*gd*gd*.34*uNight,1.);",
        },
      ),
      N,
    );
    this.lg.frustumCulled = false;
    this.lg.renderOrder = 2;
    this.scene.add(this.lm, this.lh, this.lg);
    this.pl = [0, 1].map(() => {
      const l = new THREE.PointLight(0xffc288, 0, 26, 1.6);
      this.scene.add(l);
      return l;
    });
  }
  sign(t, o = {}) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 160;
    const g = c.getContext("2d");
    g.fillStyle = "#fff";
    g.beginPath();
    g.roundRect(0, 0, 512, 160, 22);
    g.fill();
    g.fillStyle = o.bg || "#0c4a94";
    g.beginPath();
    g.roundRect(8, 8, 496, 144, 16);
    g.fill();
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    let s = 84;
    do {
      g.font = `600 ${s}px Bahnschrift,'Arial Narrow',sans-serif`;
      s -= 3;
    } while (g.measureText(t).width > 450);
    g.fillText(t, 256, 84);
    const x = new THREE.CanvasTexture(c);
    x.colorSpace = THREE.SRGBColorSpace;
    x.anisotropy = 8;
    return x;
  }
  signs() {
    this.sg = [];
    const pole = new THREE.CylinderGeometry(0.035, 0.035, 2.5, 6),
      pm = new THREE.MeshLambertMaterial({ color: 0x9aa0a4 }),
      pg = new THREE.PlaneGeometry(1.9, 0.6),
      bk = new THREE.MeshLambertMaterial({
        color: 0x8b9094,
        side: THREE.BackSide,
      }),
      cache = {};
    for (const s of this.w.signs) {
      const m = (cache[s.n] ||= new THREE.MeshLambertMaterial({
        map: this.sign(s.n),
        transparent: true,
        emissive: 0xffffff,
        emissiveIntensity: 0.04,
      }));
      m.emissiveMap = m.map;
      const o = new THREE.Group();
      for (const x of [-0.7, 0.7]) {
        const p = new THREE.Mesh(pole, pm);
        p.position.set(x, 1.25, -0.05);
        o.add(p);
      }
      for (const mm of [m, bk]) {
        const f = new THREE.Mesh(pg, mm);
        f.position.set(0, 2.2, mm === bk ? -0.012 : 0);
        o.add(f);
      }
      o.position.set(s.x, this.w.h(s.x, s.z), s.z);
      o.rotation.y = s.a;
      o.visible = false;
      this.scene.add(o);
      this.sg.push(o);
    }
  }
  water() {
    const mat = patch(
      new THREE.MeshStandardMaterial({
        color: 0x24382f,
        roughness: 0.06,
        metalness: 0.1,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      }),
      "water",
      {},
      {
        fp: TBN,
        map: "diffuseColor.rgb*=.8+.4*vn(vW.xz*.05);",
        normal:
          "vec2 wp=vW.xz;float e=.12;float w0=vn(wp*1.1+uTime*.55)+.5*vn(wp*2.7-uTime*.8);float w1=vn((wp+vec2(e,0.))*1.1+uTime*.55)+.5*vn((wp+vec2(e,0.))*2.7-uTime*.8);float w2=vn((wp+vec2(0.,e))*1.1+uTime*.55)+.5*vn((wp+vec2(0.,e))*2.7-uTime*.8);vec3 wn=normalize(vec3((w0-w1)*.35,1.,(w0-w2)*.35));normal=normalize((viewMatrix*vec4(mix(wn,vec3(0.,1.,0.),smoothstep(30.,400.,length(vVP))),0.)).xyz);",
      },
    );
    // po kusoch 512 m: potoky vidno zblizka, rieky a rybniky zdaleka
    const C = new Map(),
      at = (x, z, k) => {
        const a = Math.floor(x / 512),
          b = Math.floor(z / 512),
          q = key(a, b) + (k ? "p" : "r");
        let c = C.get(q);
        if (!c)
          C.set(
            q,
            (c = {
              x: (a + 0.5) * 512,
              z: (b + 0.5) * 512,
              far: k ? 650 : 7000,
              P: [],
              I: [],
            }),
          );
        return c;
      };
    const line = (r, small) => {
      const n = r.p.length / 3,
        V = (i) => {
          const a = Math.max(0, i - 1),
            b = Math.min(n - 1, i + 1),
            dx = r.p[b * 3] - r.p[a * 3],
            dz = r.p[b * 3 + 2] - r.p[a * 3 + 2],
            l = Math.hypot(dx, dz) || 1,
            hw = r.w * (small ? 0.85 : 0.75);
          return [-1, 1].flatMap((s) => [
            r.p[i * 3] - (dz / l) * s * hw,
            r.p[i * 3 + 1] - 270,
            r.p[i * 3 + 2] + (dx / l) * s * hw,
          ]);
        };
      for (let i = 0; i + 1 < n; i++) {
        const c = at(r.p[i * 3], r.p[i * 3 + 2], small),
          k = c.P.length / 3;
        c.P.push(...V(i), ...V(i + 1));
        c.I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    };
    for (const r of this.w.rivers) line(r, false);
    for (const r of this.w.streams || []) line(r, true);
    for (const p of this.w.ponds) {
      const v = (a) => {
          const o = [];
          for (let i = 0; i < a.length; i += 2)
            o.push(new THREE.Vector2(a[i], a[i + 1]));
          return o;
        },
        c = v(p.r[0]),
        h = p.r.slice(1).map(v),
        all = c.concat(...h);
      let t = [];
      try {
        t = THREE.ShapeUtils.triangulateShape(c, h);
      } catch {}
      const q = at(c[0].x, c[0].y, false),
        n = q.P.length / 3;
      for (const u of all) q.P.push(u.x, p.y - 270, u.y);
      for (const [a, b, d] of t) q.I.push(n + a, n + b, n + d);
    }
    this.wch = [...C.values()].map((c) => {
      const g = new THREE.BufferGeometry(),
        N = new Float32Array(c.P.length);
      for (let i = 1; i < N.length; i += 3) N[i] = 1;
      g.setAttribute("position", new THREE.Float32BufferAttribute(c.P, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(N, 3));
      g.setIndex(c.I);
      const m = new THREE.Mesh(g, mat);
      m.matrixAutoUpdate = false;
      m.visible = false;
      this.scene.add(m);
      return { x: c.x, z: c.z, far: c.far, m };
    });
  }
  // mosty: doska, rimsy, zabradlie, opory na brehoch a piliere pod nou
  // cestny tunel: steny, strop, portaly, svetla a povrch nad nim
  tunnels() {
    this.tr = [];
    const w = this.w;
    for (const t of w.tunnels) {
      const P = [],
        I = [],
        C = [],
        quad = (a, b, c, d, col_) => {
          const k = P.length / 3;
          P.push(...a, ...b, ...c, ...d);
          const q = new THREE.Color(col_);
          for (let i = 0; i < 4; i++) C.push(q.r, q.g, q.b);
          I.push(k, k + 1, k + 2, k, k + 2, k + 3);
        },
        n = t.p.length / 3,
        hw = t.hw + 0.75,
        L = [],
        G_ = [],
        S = [];
      for (let i = 0; i < n; i++) {
        const x = t.p[i * 3],
          z = t.p[i * 3 + 1],
          a = Math.max(0, i - 1),
          b = Math.min(n - 1, i + 1),
          dx = t.p[b * 3] - t.p[a * 3],
          dz = t.p[b * 3 + 1] - t.p[a * 3 + 1],
          l = Math.hypot(dx, dz) || 1,
          y = t.p[i * 3 + 2] - 270;
        L.push({ x, z, y, dx: dx / l, dz: dz / l, r: w.roof(x, z) != null });
      }
      for (const e of [-1, 1])
        for (let k = 0; k < 3; k++) {
          const q = e < 0 ? L[0] : L.at(-1),
            x = q.x + q.dx * e * 2,
            z = q.z + q.dz * e * 2,
            v = { x, z, y: q.y, dx: q.dx, dz: q.dz, r: w.roof(x, z) != null };
          e < 0 ? L.unshift(v) : L.push(v);
        }
      const at = (q, s, y) => [q.x + q.dz * s, y, q.z - q.dx * s];
      for (let i = 0; i + 1 < L.length; i++) {
        const a = L[i],
          b = L[i + 1],
          cov = a.r && b.r;
        for (const s of [-1, 1]) {
          const T = (q) =>
              cov
                ? q.y + 4.05
                : Math.max(
                    q.y + 0.1,
                    Math.min(
                      q.y + 6,
                      Math.max(
                        w.top(
                          q.x + q.dz * s * (hw + 4.4),
                          q.z - q.dx * s * (hw + 4.4),
                        ),
                        w.top(
                          q.x + q.dz * s * (hw + 7),
                          q.z - q.dx * s * (hw + 7),
                        ),
                      ) + 0.2,
                    ),
                  ),
            ya = T(a),
            yb = T(b);
          quad(
            at(a, s * hw, a.y - 0.4),
            at(b, s * hw, b.y - 0.4),
            at(b, s * hw, yb),
            at(a, s * hw, ya),
            0x8f8a80,
          );
          quad(
            at(a, s * hw, ya),
            at(b, s * hw, yb),
            at(b, s * (hw + 0.5), yb),
            at(a, s * (hw + 0.5), ya),
            0xa39e94,
          );
          quad(
            at(a, s * (hw - 0.02), a.y + 0.5),
            at(b, s * (hw - 0.02), b.y + 0.5),
            at(b, s * (hw - 0.02), b.y + 1.1),
            at(a, s * (hw - 0.02), a.y + 1.1),
            0xd0cabb,
          );
        }
        if (cov) {
          quad(
            at(a, -hw - 0.3, a.y + 4),
            at(b, -hw - 0.3, b.y + 4),
            at(b, hw + 0.3, b.y + 4),
            at(a, hw + 0.3, a.y + 4),
            0x77736b,
          );
          if (i % 3 === 0)
            S.push(
              new THREE.BoxGeometry(0.28, 0.08, 1.5)
                .rotateY(Math.atan2(a.dx, a.dz))
                .translate(a.x, a.y + 3.92, a.z),
            );
        }
        if (a.r !== b.r) {
          const q = a.r ? a : b,
            m = w.top(q.x, q.z),
            hh = Math.max(0.9, m + 0.8 - q.y - 4),
            g = box(hw * 2 + 9, hh, 0.7, 0, q.y + 4 + hh / 2, 0, 0x9d988e);
          g.rotateY(Math.atan2(q.dx, q.dz));
          g.translate(q.x, 0, q.z);
          G_.push(g);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
      geo.setIndex(I);
      geo.computeVertexNormals();
      const mat = new THREE.MeshLambertMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
        }),
        add = (g, m) => {
          const o = new THREE.Mesh(g, m);
          o.castShadow = o.receiveShadow = true;
          this.scene.add(o);
          return o;
        };
      add(geo, mat);
      if (G_.length) add(mergeGeometries(G_), mat);
      if (S.length) {
        const o = add(
          mergeGeometries(S),
          new THREE.MeshBasicMaterial({ color: 0xfff0cf }),
        );
        o.castShadow = false;
      }
      const rp = [],
        ri = [],
        rc = [],
        id = new Map(),
        v = (i, j) => {
          const k = j * t.nx + i;
          if (!id.has(k)) {
            id.set(k, rp.length / 3);
            rp.push(
              w.ox + (t.i + i) * w.cell,
              t.y[k] - 270 + 0.02,
              w.oz + (t.j + j) * w.cell,
            );
            rc.push(0.13, 0.15, 0.06);
          }
          return id.get(k);
        };
      for (let j = 0; j < t.nz - 1; j++)
        for (let i = 0; i < t.nx - 1; i++)
          if (t.q[j * (t.nx - 1) + i] === "1")
            ri.push(
              v(i, j),
              v(i, j + 1),
              v(i + 1, j),
              v(i + 1, j),
              v(i, j + 1),
              v(i + 1, j + 1),
            );
      const rg = new THREE.BufferGeometry();
      rg.setAttribute("position", new THREE.Float32BufferAttribute(rp, 3));
      rg.setAttribute("color", new THREE.Float32BufferAttribute(rc, 3));
      rg.setIndex(ri);
      rg.computeVertexNormals();
      add(rg, new THREE.MeshLambertMaterial({ vertexColors: true }));
      this.tr.push(rg);
    }
  }
  // povrch nad tunelom preberie farbu z leteckej snimky, ked sa nacita
  roofUp(ground) {
    this.tr = this.tr.filter((g) => {
      const p = g.attributes.position,
        c = g.attributes.color,
        o = [0, 0, 0],
        q = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        if (!ground.color(p.getX(i), p.getZ(i), o)) return true;
        q.setRGB(o[0] / 255, o[1] / 255, o[2] / 255, THREE.SRGBColorSpace);
        c.setXYZ(i, q.r, q.g, q.b);
      }
      c.needsUpdate = true;
      return false;
    });
  }
  bridges() {
    const w = this.w,
      C = new Map(),
      D = Math.PI,
      at = (x, z) => {
        const k = key(Math.floor(x / 700), Math.floor(z / 700));
        let l = C.get(k);
        if (!l) C.set(k, (l = []));
        return l;
      },
      CON = 0x96938d,
      DRK = 0x7f7c76,
      ST = 0x4d6a78;
    const span = (G_, s, wd, th, rail) => {
      const an = Math.atan2(s.dx, s.dz),
        pt = Math.atan2(s.y1 - s.y0, s.l),
        l = Math.hypot(s.l, s.y1 - s.y0),
        put = (g) => {
          g.rotateX(-pt);
          g.rotateY(an);
          g.translate(
            s.ax + (s.dx * s.l) / 2,
            (s.y0 + s.y1) / 2,
            s.az + (s.dz * s.l) / 2,
          );
          G_.push(g);
        };
      put(box(wd + 0.9, th, l + 0.12, 0, -0.05 - th / 2, 0, DRK));
      for (const q of [-1, 1]) {
        put(
          box(
            0.32,
            0.3 + th * 0.6,
            l + 0.06,
            q * (wd / 2 + 0.34),
            0.1 - th * 0.3,
            0,
            CON,
          ),
        );
        if (rail) {
          put(box(0.05, 0.06, l, q * (wd / 2 + 0.3), 1.05, 0, ST));
          put(box(0.04, 0.04, l, q * (wd / 2 + 0.3), 0.65, 0, ST));
          const n = Math.max(1, Math.round(l / 2.4));
          for (let k = 0; k < n; k++)
            put(
              box(
                0.05,
                0.95,
                0.05,
                q * (wd / 2 + 0.3),
                0.6,
                -l / 2 + ((k + 0.5) * l) / n,
                ST,
              ),
            );
        }
      }
    };
    const wall = (G_, x, z, y, an, wd, th, dep) => {
      const lo =
          Math.min(
            w.h(x, z),
            w.h(x + Math.sin(an) * dep, z + Math.cos(an) * dep),
            w.h(x + (Math.cos(an) * wd) / 2, z - (Math.sin(an) * wd) / 2),
            w.h(x - (Math.cos(an) * wd) / 2, z + (Math.sin(an) * wd) / 2),
          ) - 1.2,
        hh = y - th - lo;
      if (hh < 0.3) return;
      const g = box(wd + 0.7, hh, dep, 0, lo + hh / 2, 0, 0x8b8780);
      g.rotateY(an);
      g.translate(x, 0, z);
      G_.push(g);
    };
    const pier = (G_, x, z, y, an, wd, th) => {
      const lo = w.h(x, z) - 1,
        hh = y - th - lo;
      if (hh < 2.2) return;
      const n = wd > 6 ? 2 : 1,
        dx = Math.cos(an),
        dz = -Math.sin(an);
      for (let i = 0; i < n; i++) {
        const o = n > 1 ? (i ? 1 : -1) * wd * 0.27 : 0,
          r = wd > 4 ? 0.46 : 0.28,
          X = x + dx * o,
          Z = z + dz * o;
        G_.push(
          col(
            new THREE.CylinderGeometry(r, r, hh, 10).translate(
              X,
              lo + hh / 2,
              Z,
            ),
            0x9a968f,
          ),
        );
        this.piers.push([X, Z, r, w.h(X, Z), 1.4]);
      }
      const c = box(
        wd + 0.3,
        0.6,
        wd > 4 ? 1.1 : 0.6,
        0,
        y - th - 0.28,
        0,
        CON,
      );
      c.rotateY(an);
      c.translate(x, 0, z);
      G_.push(c);
    };
    for (const r of w.roads) {
      if (!r.ds?.length) continue;
      const len = r.len,
        th = len < 9 ? 0.4 : len < 26 ? 0.65 : 0.95,
        G_ = at(r.p[0], r.p[1]);
      for (const s of r.ds) span(G_, s, r.w, th, len > 2.5);
      const A = r.ds[0],
        B = r.ds.at(-1);
      if (r.ext[0])
        wall(
          G_,
          r.p[0] + A.dx * 0.35,
          r.p[1] + A.dz * 0.35,
          r.dp[1][2],
          Math.atan2(A.dx, A.dz),
          r.w,
          th * 0.5,
          1,
        );
      if (r.ext[1])
        wall(
          G_,
          r.p[r.n * 2 - 2] - B.dx * 0.35,
          r.p[r.n * 2 - 1] - B.dz * 0.35,
          r.dp.at(-2)[2],
          Math.atan2(-B.dx, -B.dz),
          r.w,
          th * 0.5,
          1,
        );
      for (let i = 0; i < r.pi.length; i += 4) {
        const y = w.deck(r.pi[i], r.pi[i + 1]);
        if (y > -1e8) pier(G_, r.pi[i], r.pi[i + 1], y, r.pi[i + 2], r.w, th);
      }
    }
    for (const k in w.railY || {}) {
      const p = w.rails[k],
        y = w.railY[k];
      let L = 0;
      for (let i = 0; i + 1 < y.length; i++)
        L += Math.hypot(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]);
      const G_ = at(p[0], p[1]);
      let u = 0;
      for (let i = 0; i + 1 < y.length; i++) {
        const dx = p[i * 2 + 2] - p[i * 2],
          dz = p[i * 2 + 3] - p[i * 2 + 1],
          l = Math.hypot(dx, dz) || 1;
        span(
          G_,
          {
            ax: p[i * 2],
            az: p[i * 2 + 1],
            dx: dx / l,
            dz: dz / l,
            l,
            y0: y[i] - 270,
            y1: y[i + 1] - 270,
          },
          4,
          0.8,
          true,
        );
        if (i === 0)
          wall(G_, p[0], p[1], y[0] - 270, Math.atan2(dx, dz), 4, 0.4, 1);
        if (i === y.length - 2)
          wall(
            G_,
            p.at(-2),
            p.at(-1),
            y.at(-1) - 270,
            Math.atan2(-dx, -dz),
            4,
            0.4,
            1,
          );
        u += l;
      }
    }
    const mt = patch(
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      "bridge",
      {},
      {
        map: "diffuseColor.rgb*=.78+.3*vn(vW.xz*.9+vW.y*1.7)+.12*vn(vW.xz*5.+vW.yy*3.);diffuseColor.rgb*=mix(1.,.75,uWet);",
      },
    );
    for (const l of C.values()) {
      const m = new THREE.Mesh(mergeGeometries(l), mt);
      m.castShadow = m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      this.scene.add(m);
    }
  }
  // lyziarske vleky: stlpy s kladkami, laná, stanice a taniere, ktore po nich idu
  lifts() {
    const w = this.w,
      GR = 0x5d666b,
      YE = 0xd8a21c,
      H = 6.6,
      G_ = [],
      cab = [];
    this.lf = [];
    let N = 0;
    const rot = (g, a, x, y, z) => {
      g.rotateY(a);
      g.translate(x, y, z);
      return g;
    };
    for (const l of w.lifts || []) {
      const n = l.p.length / 2,
        P = [];
      let L = 0;
      for (let i = 0; i < n; i++) {
        const x = l.p[i * 2],
          z = l.p[i * 2 + 1];
        if (i) L += Math.hypot(x - P[i - 1].x, z - P[i - 1].z);
        P.push({
          x,
          z,
          s: L,
          y: w.h(x, z) + (i === 0 || i === n - 1 ? 3.6 : H),
        });
      }
      const a = Math.atan2(P[n - 1].x - P[0].x, P[n - 1].z - P[0].z),
        cx = Math.cos(a),
        cz = -Math.sin(a);
      P.forEach((p, i) => {
        const g0 = w.h(p.x, p.z);
        this.piers.push([p.x, p.z, 0.2, w.h(p.x, p.z), 1.4]);
        if (i && i < n - 1) {
          G_.push(
            col(
              new THREE.CylinderGeometry(0.13, 0.2, H + 0.5, 8).translate(
                p.x,
                g0 + H / 2,
                p.z,
              ),
              GR,
            ),
            rot(box(2.5, 0.16, 0.2, 0, 0, 0, YE), a, p.x, g0 + H + 0.12, p.z),
            rot(box(0.5, 0.5, 0.5, 0, 0, 0, 0x8b8780), a, p.x, g0 + 0.1, p.z),
          );
          for (const s of [-1, 1])
            for (const d of [-0.34, 0.34])
              G_.push(
                rot(
                  col(
                    new THREE.CylinderGeometry(0.17, 0.17, 0.09, 12)
                      .rotateZ(Math.PI / 2)
                      .translate(s * 1.05, -0.1, d),
                    0x24282b,
                  ),
                  a,
                  p.x,
                  g0 + H + 0.05,
                  p.z,
                ),
              );
        } else {
          G_.push(
            col(
              new THREE.CylinderGeometry(1.05, 1.05, 0.16, 24).translate(
                p.x,
                g0 + 3.6,
                p.z,
              ),
              YE,
            ),
            col(
              new THREE.CylinderGeometry(0.16, 0.22, 3.9, 8).translate(
                p.x,
                g0 + 1.75,
                p.z,
              ),
              GR,
            ),
            rot(box(1.5, 0.5, 1.7, 0, 0, 0, 0x3e6f8e), a, p.x, g0 + 4, p.z),
          );
          const o = i ? 1 : -1,
            hx = p.x + cx * 4.6 + Math.sin(a) * o * 2,
            hz = p.z + cz * 4.6 + Math.cos(a) * o * 2,
            hy = Math.min(
              w.h(hx, hz),
              w.h(hx + 1.5, hz + 1.5),
              w.h(hx - 1.5, hz - 1.5),
            );
          if (!l.off) {
            const k = i ? 2.3 : 3.4;
            G_.push(
              rot(box(k, 3, k * 0.8, 0, 1.2, 0, 0x7a4e2c), a, hx, hy, hz),
              rot(
                box(
                  k * 1.02,
                  0.75,
                  0.04,
                  0,
                  1.75,
                  k * 0.4 * -o + 0.03 * -o,
                  0x9fc0cc,
                ),
                a,
                hx,
                hy,
                hz,
              ),
              rot(
                box(k + 0.7, 0.14, k * 0.8 + 0.8, 0, 2.78, 0, 0x4a3a2e),
                a,
                hx,
                hy,
                hz,
              ),
            );
            this.piers.push([hx, hz, k * 0.62]);
          }
        }
      });
      for (const s of [-1, 1])
        for (let i = 0; i + 1 < n; i++) {
          const A = P[i],
            B = P[i + 1];
          for (let k = 0; k < 6; k++) {
            const f = (t) => [
              A.x + (B.x - A.x) * t + cx * s * 1.05,
              A.y + (B.y - A.y) * t - (B.s - A.s) * 0.055 * t * (1 - t),
              A.z + (B.z - A.z) * t + cz * s * 1.05,
            ];
            cab.push(...f(k / 6), ...f((k + 1) / 6));
          }
        }
      const m = Math.floor((L * 2) / 13);
      this.lf.push({
        P,
        L,
        a,
        cx,
        cz,
        n: m,
        off: l.off,
        i0: N,
        t: 0,
        x: (P[0].x + P[n - 1].x) / 2,
        z: (P[0].z + P[n - 1].z) / 2,
      });
      N += m;
    }
    if (!N) return;
    const m = new THREE.Mesh(
      mergeGeometries(G_),
      new THREE.MeshLambertMaterial({ vertexColors: true }),
    );
    m.castShadow = m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(cab, 3));
    const ln = new THREE.LineSegments(
      lg,
      new THREE.LineBasicMaterial({ color: 0x15181a }),
    );
    ln.matrixAutoUpdate = false;
    this.lft = [m, ln];
    this.scene.add(m, ln);
    // tanier (poma): uchyt, vysuvna tyc, tanier
    const hg = mergeGeometries([
      box(0.1, 0.22, 0.22, 0, -0.1, 0, 0x2a2e31),
      col(
        new THREE.CylinderGeometry(0.018, 0.018, 3.5, 5).translate(0, -1.9, 0),
        0xb9c0c4,
      ),
      col(
        new THREE.CylinderGeometry(0.05, 0.05, 1, 6).translate(0, -0.75, 0),
        YE,
      ),
      col(
        new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12).translate(
          0,
          -3.65,
          0.04,
        ),
        0xb3261e,
      ),
    ]);
    this.hang = new THREE.InstancedMesh(
      hg,
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      N,
    );
    this.hang.frustumCulled = false;
    this.hang.castShadow = true;
    this.scene.add(this.hang);
  }
  liftUp(c, dt) {
    if (!this.hang) return;
    let near = false;
    const M = (this._M ||= new THREE.Matrix4()),
      q = (this._q ||= new THREE.Quaternion()),
      p = (this._p ||= new THREE.Vector3()),
      one = (this._1 ||= new THREE.Vector3(1, 1, 1));
    for (const l of this.lf) {
      if (Math.hypot(l.x - c.x, l.z - c.z) > 900) {
        if (l.on !== false) {
          l.on = false;
          M.makeScale(0, 0, 0);
          for (let i = 0; i < l.n; i++) this.hang.setMatrixAt(l.i0 + i, M);
          this.hang.instanceMatrix.needsUpdate = true;
        }
        continue;
      }
      l.on = true;
      near = true;
      if (!l.off) l.t = (l.t + dt * 2.3) % 13;
      const T = l.L * 2;
      q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, l.a);
      for (let i = 0; i < l.n; i++) {
        let s = ((i * T) / l.n + l.t) % T;
        const up = s < l.L,
          v = up ? s : T - s;
        let k = 0;
        while (k < l.P.length - 2 && l.P[k + 1].s < v) k++;
        const A = l.P[k],
          B = l.P[k + 1],
          t = (v - A.s) / (B.s - A.s),
          o = up ? 1.05 : -1.05;
        p.set(
          A.x + (B.x - A.x) * t + l.cx * o,
          A.y + (B.y - A.y) * t - (B.s - A.s) * 0.055 * t * (1 - t),
          A.z + (B.z - A.z) * t + l.cz * o,
        );
        M.compose(p, q, one);
        this.hang.setMatrixAt(l.i0 + i, M);
      }
      this.hang.instanceMatrix.needsUpdate = true;
    }
    this.hang.visible = near;
  }
  stops() {
    const w = this.w,
      l = w.stops,
      g = mergeGeometries([
        box(3.4, 0.1, 1.5, 0, 2.45, 0, 0x34424a),
        box(3.2, 2, 0.05, 0, 1.25, -0.66, 0x9db4bd),
        box(0.05, 2, 1.1, -1.6, 1.25, -0.1, 0x9db4bd),
        box(0.08, 2.4, 0.08, -1.6, 1.2, 0.6, 0x34424a),
        box(0.08, 2.4, 0.08, 1.6, 1.2, 0.6, 0x34424a),
        box(0.08, 2.4, 0.08, -1.6, 1.2, -0.66, 0x34424a),
        box(0.08, 2.4, 0.08, 1.6, 1.2, -0.66, 0x34424a),
        box(2.2, 0.07, 0.4, 0, 0.48, -0.4, 0x8a6238),
        box(0.06, 2.7, 0.06, 2.4, 1.35, 0.6, 0x8b9094),
        box(0.5, 0.5, 0.04, 2.4, 2.6, 0.6, 0x0c4a94),
      ]),
      m = new THREE.InstancedMesh(
        g,
        new THREE.MeshLambertMaterial({ vertexColors: true }),
        l.length / 2,
      ),
      M = new THREE.Matrix4(),
      q = new THREE.Quaternion();
    let n = 0;
    for (let i = 0; i < l.length; i += 2) {
      const r = w.nearest(l[i], l[i + 1], 14, (r) => r.c <= 7);
      if (!r || r.r.br) continue;
      const s = (l[i] - r.x) * -r.dz + (l[i + 1] - r.z) * r.dx >= 0 ? 1 : -1,
        d = r.r.w / 2 + 2.3,
        x = r.x - r.dz * s * d,
        z = r.z + r.dx * s * d,
        o = { x, z };
      if (w.collide(o, 1.4, w.top(x, z))) continue;
      q.setFromAxisAngle(
        THREE.Object3D.DEFAULT_UP,
        Math.atan2(r.dz * s, -r.dx * s),
      );
      M.compose(
        new THREE.Vector3(x, w.top(x, z), z),
        q,
        new THREE.Vector3(1, 1, 1),
      );
      m.setMatrixAt(n++, M);
    }
    m.count = n;
    m.castShadow = true;
    m.computeBoundingSphere();
    this.scene.add(m);
  }
  fence(h) {
    const P = [],
      N = [],
      F = [],
      I = [];
    let n = 0;
    const w = this.w,
      V = (x, y, z, a, b, c, u, v, k) => {
        P.push(x, y, z);
        N.push(a, b, c);
        F.push(u, v, k);
        return n++;
      };
    for (const [f, i] of h.l) {
      const ax = f.p[i],
        az = f.p[i + 1],
        bx = f.p[i + 2],
        bz = f.p[i + 3],
        l = Math.hypot(bx - ax, bz - az);
      if (l < 0.2) continue;
      const st = Math.max(1, Math.ceil(l / 4)),
        ht = f.k === 2 ? 1.5 : f.k === 3 ? 0.8 : f.h,
        th =
          f.k === 1 || f.k === 4
            ? l < 0.6
              ? 0.24
              : 0.17
            : f.k === 2
              ? 0.35
              : 0,
        ux = (bx - ax) / l,
        uz = (bz - az) / l,
        nx = -uz,
        nz = ux,
        k0 = f.k === 4 ? 1 : f.k,
        S_ = f.k === 4 ? [ax, az, bx, bz, 0.3, 0, 4] : null,
        rows = [];
      for (let k = 0; k <= st; k++) {
        const t = k / st,
          x = ax + (bx - ax) * t,
          z = az + (bz - az) * t;
        if (!th) {
          const y = w.top(x, z),
            m = [nx * 0.7, 0.7, nz * 0.7];
          rows.push([
            V(x, y - 0.2, z, ...m, l * t, 0, k0),
            V(x, y + ht, z, ...m, l * t, ht, k0),
          ]);
          continue;
        }
        const Y = f.k === 4 ? w.fenceTop(S_, x, z) : 0,
          r = [x + nx * th, z + nz * th, x - nx * th, z - nz * th],
          yl = w.top(r[0], r[1]),
          yr = w.top(r[2], r[3]),
          T = f.k === 4 ? Y : Math.max(yl, yr) + ht,
          lo = Math.min(yl, yr) - 0.3;
        rows.push([
          V(r[0], lo, r[1], nx, 0.25, nz, l * t, 0, k0),
          V(r[0], T, r[1], nx, 0.25, nz, l * t, T - lo, k0),
          V(r[2], lo, r[3], -nx, 0.25, -nz, l * t, 0, k0),
          V(r[2], T, r[3], -nx, 0.25, -nz, l * t, T - lo, k0),
          V(r[0], T, r[1], 0, 1, 0, l * t, 0.1, k0),
          V(r[2], T, r[3], 0, 1, 0, l * t, 0.1 + th * 2, k0),
        ]);
      }
      for (let k = 1; k <= st; k++) {
        const a = rows[k - 1],
          b = rows[k];
        for (let q = 0; q < a.length; q += 2)
          I.push(a[q], b[q], a[q + 1], a[q + 1], b[q], b[q + 1]);
      }
      if (th)
        for (const [r, s] of [
          [rows[0], -1],
          [rows[st], 1],
        ]) {
          const c = r
            .slice(0, 4)
            .map((q, j) =>
              V(
                P[q * 3],
                P[q * 3 + 1],
                P[q * 3 + 2],
                ux * s,
                0.2,
                uz * s,
                j < 2 ? 0 : th * 2,
                F[q * 3 + 1],
                k0,
              ),
            );
          I.push(c[0], c[2], c[1], c[1], c[2], c[3]);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute("aF", new THREE.Float32BufferAttribute(F, 3));
    g.setIndex(I);
    h.mesh = new THREE.Mesh(g, this.fmat);
    h.mesh.receiveShadow = true;
    this.scene.add(h.mesh);
  }
  // skoky: hlina a trava su plynuly hrb na terene, drevo je z dosak
  jumps() {
    const w = this.w;
    this.jm = [];
    const mat = [0, 2].map((t) =>
        patch(
          new THREE.MeshLambertMaterial({
            transparent: true,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -3,
          }),
          "hrb" + t,
          {
            tG: { value: tex("gravel_road_Diffuse", 1) },
            tL: { value: tex("leafy_grass_Diffuse", 1) },
          },
          {
            vp: "attribute vec2 aE;attribute vec3 aG;varying vec2 vE;varying vec3 vGr;",
            vs: "vE=aE;vGr=aG;",
            fp: "uniform sampler2D tG,tL;varying vec2 vE;varying vec3 vGr;",
            map: `vec2 hp=vW.xz;float hn=vn(hp*1.3)*.6+vn(hp*4.1)*.4;float dg=dot(texture2D(tG,hp*.34).rgb/max(textureLod(tG,hp,9.).rgb,vec3(.02)),vec3(.333)),dl=dot(texture2D(tL,hp*.42).rgb/max(textureLod(tL,hp,9.).rgb,vec3(.02)),vec3(.333));vec3 di=vec3(.098,.076,.052)*clamp(dg,.5,1.6),gs=vGr*clamp(dl,.55,1.5);float gk=${t ? "smoothstep(.35,.62,hn+.25*vE.y)" : "smoothstep(.5,.78,hn*.5+vE.y*.75)"};diffuseColor=vec4(mix(di,gs,gk)*(.8+.3*hn),smoothstep(0.,.35,vE.x+(hn-.5)*.3));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.95),uSnow*.8);`,
          },
        ),
      ),
      wm = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const q of w.ramps) {
      let m;
      const X = (u, v) => q.x + q.s * u + q.c * v,
        Z = (u, v) => q.z + q.c * u - q.s * v;
      if (q.t === 1) {
        const G = [],
          n = Math.round(q.W / 0.24),
          an = Math.atan2(q.H, q.L),
          len = Math.hypot(q.H, q.L);
        for (let i = 0; i < n; i++)
          G.push(
            box(
              q.W / n - 0.015,
              0.05,
              len,
              0,
              0,
              0,
              [0x9a7448, 0x8a6640, 0xa5804f][(i * 7) % 3],
            ).translate(((i + 0.5) / n) * q.W - q.W / 2, 0, 0),
          );
        const top = mergeGeometries(G)
            .rotateX(-an)
            .translate(0, q.H / 2 - 0.03, q.L / 2),
          B = [top];
        for (const s of [-1, 1])
          for (const [u, k] of [
            [0.35, 0.35],
            [0.68, 0.68],
            [0.97, 0.97],
          ])
            B.push(
              box(
                0.1,
                q.H * k + 0.5,
                0.1,
                s * (q.W / 2 - 0.1),
                (q.H * k) / 2 - 0.28,
                q.L * u,
                0x6d5132,
              ),
            );
        B.push(
          box(q.W, 0.12, 0.07, 0, q.H * 0.55, q.L * 0.95, 0x6d5132),
          box(q.W, 0.12, 0.07, 0, q.H * 0.3, q.L * 0.66, 0x6d5132),
        );
        m = new THREE.Mesh(mergeGeometries(B), wm);
        m.position.set(q.x, w.h(q.x, q.z), q.z);
        const e = w.h(X(q.L, 0), Z(q.L, 0));
        m.rotation.set(-Math.atan2(e - m.position.y, q.L), q.a, 0, "YXZ");
      } else {
        const bk = q.t ? 0 : 2,
          sd = 1.4,
          nu = 20,
          nv = 10,
          P = [],
          E = [],
          I = [];
        for (let j = 0; j <= nu + (bk ? 5 : 0); j++) {
          const u = j <= nu ? (q.L * j) / nu : q.L + (bk * (j - nu)) / 5;
          for (let i = 0; i <= nv; i++) {
            const v = (i / nv - 0.5) * (q.W + sd * 2) * 0.998,
              x = X(u, v),
              z = Z(u, v),
              b = w.bump(x, z),
              ed_ = Math.min(
                1,
                (q.W / 2 + sd - Math.abs(v)) / 1,
                u / 1.4 + 0.02,
                (q.L + bk - u) / (q.t ? 1.4 : 0.4),
              );
            P.push(x - q.x, w.h(x, z) + b + 0.035 - q.y, z - q.z);
            E.push(
              Math.max(0, ed_),
              Math.min(
                1,
                Math.max(0, (Math.abs(v) - q.W * 0.3) / (q.W * 0.2 + sd)),
              ),
            );
          }
        }
        const r = nv + 1;
        for (let k = 0; k + r < P.length / 3; k++)
          if (k % r < nv) I.push(k, k + r, k + 1, k + 1, k + r, k + r + 1);
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute("aE", new THREE.Float32BufferAttribute(E, 2));
        g.setAttribute(
          "aG",
          new THREE.Float32BufferAttribute(
            P.map((_, i) => [0.06, 0.085, 0.03][i % 3]),
            3,
          ),
        );
        g.setIndex(I);
        g.computeVertexNormals();
        if (g.attributes.normal.getY(nv >> 1) < 0) {
          const x = g.index.array;
          for (let k = 0; k < x.length; k += 3) {
            const t = x[k];
            x[k] = x[k + 1];
            x[k + 1] = t;
          }
          g.computeVertexNormals();
        }
        m = new THREE.Mesh(g, mat[q.t ? 1 : 0]);
        m.position.set(q.x, q.y, q.z);
        m.renderOrder = 1;
      }
      m.receiveShadow = true;
      m.castShadow = q.t === 1;
      m.visible = false;
      this.scene.add(m);
      this.jm.push([q.x, q.z, m, q.t === 1 ? 1 : 0]);
    }
  }
  update(c, dt = 0) {
    this.liftUp(c, dt);
    for (const q of this.wch)
      q.m.visible = Math.hypot(q.x - c.x, q.z - c.z) < q.far;
    for (const J of this.jm) {
      const [x, z, m] = J;
      m.visible = Math.abs(x - c.x) < 700 && Math.abs(z - c.z) < 700;
      if (
        J[3] ||
        !m.visible ||
        !this.ground ||
        Math.hypot(x - c.x, z - c.z) > 260
      )
        continue;
      const P = m.geometry.attributes.position,
        A = m.geometry.attributes.aG,
        o = [0, 0, 0];
      let ok = true;
      for (let i = 0; i < P.count && ok; i++) {
        ok = this.ground(x + P.getX(i), z + P.getZ(i), o);
        if (ok) {
          const l = o.map(
            (v, k) => Math.pow(v / 255, 2.2) * [0.66, 0.645, 0.6][k],
          );
          A.setXYZ(
            i,
            l[0] * 0.7 + 0.02,
            l[1] * 0.7 + 0.028,
            l[2] * 0.7 + 0.009,
          );
        }
      }
      if (ok) {
        A.needsUpdate = true;
        J[3] = 1;
      }
    }
    /* hrb ma farbu travy okolo */ let fb = this.wait ? 4 : 1;
    this.pending = 0;
    for (const h of this.fch.values()) {
      const d = Math.hypot(h.x - c.x, h.z - c.z);
      if (d < 480 && !h.mesh) {
        if (fb-- > 0) this.fence(h);
        else this.pending++;
      } else if (d > 640 && h.mesh) {
        this.scene.remove(h.mesh);
        h.mesh.geometry.dispose();
        h.mesh = null;
      }
    }
    if (Math.hypot(c.x - this.last.x, c.z - this.last.z) < 25)
      return this.lights(c);
    this.last.copy(c);
    for (const o of this.sg)
      o.visible = Math.hypot(o.position.x - c.x, o.position.z - c.z) < 420;
    const L = this.w.lamps,
      o = [];
    for (let i = 0; i < L.length; i += 2) {
      const d = Math.hypot(L[i] - c.x, L[i + 1] - c.z);
      if (d < 480) o.push([d, i]);
    }
    o.sort((a, b) => a[0] - b[0]);
    const n = Math.min(this.q.lamps, o.length),
      M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      p = new THREE.Vector3(),
      s = new THREE.Vector3(1, 1, 1);
    this.rot ||= new Map();
    this.solid.length = 0;
    this.nl = [];
    for (const p of this.piers)
      if (Math.abs(p[0] - c.x) < 90 && Math.abs(p[1] - c.z) < 90)
        this.solid.push(p);
    for (let k = 0; k < n; k++) {
      const i = o[k][1],
        x = L[i],
        z = L[i + 1];
      let a = this.rot.get(i);
      if (a == null) {
        const r = this.w.nearest(x, z, 25, (r) => r.c <= 12 && r.c !== 9);
        a = r ? Math.atan2(r.x - x, r.z - z) : 0;
        this.rot.set(i, a);
      }
      q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, a);
      M.compose(p.set(x, this.w.top(x, z), z), q, s);
      for (const m of [this.lm, this.lh, this.lg]) m.setMatrixAt(k, M);
      if (k < 60) this.solid.push([x, z, 0.12, this.w.top(x, z)]);
      if (k < 24)
        this.nl.push([
          x + Math.sin(a) * 1.5,
          this.w.top(x, z) + 6.4,
          z + Math.cos(a) * 1.5,
        ]);
    }
    for (const m of [this.lm, this.lh, this.lg]) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
    this.lights(c);
  }
  lights(c) {
    const n = this.night || 0;
    this.lg.visible = n > 0.05;
    const l = (this.nl || [])
      .slice()
      .sort(
        (a, b) =>
          Math.hypot(a[0] - c.x, a[2] - c.z) -
          Math.hypot(b[0] - c.x, b[2] - c.z),
      );
    this.pl.forEach((p, i) => {
      p.visible = n > 0.05 && !!l[i];
      if (l[i]) p.position.set(...l[i]);
      p.intensity = 90 * n;
    });
  }
}
