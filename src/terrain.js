// Teren ako stvorstrom mapovych dlazdic so satelitnou snimkou.
import * as THREE from "three";
import { G, patch, tex } from "./materials.js";
const CC = 2 * Math.PI * 6378137;
export const PROVIDERS = {
  esri: {
    name: "Esri World Imagery",
    attr: "Snímky: Esri, Maxar, Earthstar Geographics",
    url: (z, x, y) =>
      `https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}?blankTile=false`,
  },
  gku: {
    name: "Ortofoto SR (GKÚ, NLC)",
    attr: "Ortofotomozaika SR © GKÚ Bratislava, NLC",
    url: (z, x, y) => {
      const s = CC / 2 ** z,
        a = x * s - CC / 2,
        b = CC / 2 - y * s;
      return `https://zbgisws.skgeodesy.sk/zbgis_ortofoto_wms/service.svc/get?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=1,2,3&STYLES=&CRS=EPSG:3857&BBOX=${a},${b - s},${a + s},${b}&WIDTH=256&HEIGHT=256&FORMAT=image/jpeg`;
    },
  },
};
export class Terrain {
  constructor(scene, w, q) {
    this.w = w;
    this.q = q;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.provider = "esri";
    this.queue = [];
    this.loading = 0;
    this.failed = 0;
    this.loaded = 0;
    this.frame = 0;
    this.count = 0;
    this.mat = new THREE.MeshLambertMaterial();
    this.detail = [
      tex("leafy_grass_Diffuse", 1),
      tex("aerial_grass_rock_Diffuse", 1),
      tex("forrest_ground_01_Diffuse", 1),
    ];
    this.reset();
  }
  reset() {
    this.px = this.cw = null;
    this.cd = null;
    if (this.roots) for (const r of this.roots) this.drop(r, true);
    this.roots = [];
    const Z = 12,
      f = 2 ** (this.w.tz - Z);
    for (
      let x = Math.floor(this.w.tx0 / f);
      x <= Math.floor((this.w.tx0 + this.w.nx - 1) / f);
      x++
    )
      for (
        let y = Math.floor(this.w.ty0 / f);
        y <= Math.floor((this.w.ty0 + this.w.ny - 1) / f);
        y++
      )
        this.roots.push(this.node(Z, x, y, null));
  }
  node(z, x, y, parent) {
    const w = this.w,
      s = (CC / 2 ** z) * w.k,
      x0 = ((x * CC) / 2 ** z - CC / 2 - w.mx0) * w.k,
      z0 = -(CC / 2 - (y * CC) / 2 ** z - w.my0) * w.k;
    return {
      z,
      x,
      y,
      s,
      x0,
      z0,
      parent,
      st: 0,
      ch: null,
      mesh: null,
      tex: null,
      y0: w.h(x0 + s / 2, z0 + s / 2),
      used: 0,
      pr: 0,
    };
  }
  want(n) {
    if (n.st === 0) {
      n.st = 1;
      this.queue.push(n);
    }
  }
  pump() {
    this.queue.sort((a, b) => a.pr - b.pr);
    while (this.loading < 24 && this.queue.length) {
      const n = this.queue.shift();
      if (n.dead) continue;
      if (n.used < this.frame - 90) {
        n.st = 0;
        continue;
      }
      this.loading++;
      fetch(PROVIDERS[this.provider].url(n.z, n.x, n.y))
        .then((r) => {
          if (!r.ok || !/image/.test(r.headers.get("content-type") || "image"))
            throw 0;
          return r.blob();
        })
        .then((b) => createImageBitmap(b))
        .then((img) => {
          if (n.dead) return img.close();
          if (n.z === 17) this.keep(n, img);
          else if (n.z === 16) this.crowns(n, img);
          const t = new THREE.Texture(img);
          t.flipY = false;
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 8;
          t.generateMipmaps = true;
          t.minFilter = THREE.LinearMipmapLinearFilter;
          t.needsUpdate = true;
          t.onUpdate = () => {
            img.close();
            t.onUpdate = null;
          };
          n.tex = t;
          this.loaded++;
        })
        .catch(() => {
          this.failed++;
        })
        .finally(() => {
          this.loading--;
          if (!n.dead) n.st = 2;
        });
    }
  }
  // mala kopia snimky: podla nej sa farbi trava
  keep(n, img) {
    const c = (this.kc ||= Object.assign(document.createElement("canvas"), {
      width: 64,
      height: 64,
    }).getContext("2d", { willReadFrequently: true }));
    c.drawImage(img, 0, 0, 64, 64);
    (this.px ||= new Map()).set(
      n.x + "_" + n.y,
      c.getImageData(0, 0, 64, 64).data,
    );
  }
  // koruny stromov zo snimky: tmava zelena so zrnitym povrchom (mriezka 128x128 na dlazdicu, bunka asi 3 m)
  crowns(n, img) {
    const c = (this.kw ||= Object.assign(document.createElement("canvas"), {
      width: 256,
      height: 256,
    }).getContext("2d", { willReadFrequently: true }));
    c.drawImage(img, 0, 0, 256, 256);
    const d = c.getImageData(0, 0, 256, 256).data,
      N = 128,
      L = new Float32Array(N * N),
      V = new Float32Array(N * N),
      Q = new Uint8Array(N * N),
      o = new Uint8Array(N * N);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        let r = 0,
          g = 0,
          b = 0,
          m = 0,
          s = 0;
        for (const [a, e] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ]) {
          const k = ((j * 2 + e) * 256 + i * 2 + a) * 4,
            l = d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11;
          r += d[k];
          g += d[k + 1];
          b += d[k + 2];
          m += l;
          s += l * l;
        }
        const k = j * N + i;
        L[k] = m / 4;
        V[k] = s / 4;
        Q[k] = g > r * 1.02 && g > b * 1.08 ? 1 : 0;
      }
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * N + i;
        if (L[k] > 88) continue;
        let m = 0,
          s = 0,
          q = 0,
          n_ = 0;
        for (let b = Math.max(0, j - 2); b <= Math.min(N - 1, j + 2); b++)
          for (let a = Math.max(0, i - 2); a <= Math.min(N - 1, i + 2); a++) {
            const t = b * N + a;
            m += L[t];
            s += V[t];
            q += Q[t];
            n_++;
          }
        m /= n_;
        const sd = Math.sqrt(Math.max(0, s / n_ - m * m));
        if (q > n_ * 0.5 && sd > 6.5 && L[k] < m + sd * 0.55) o[k] = 1;
      }
    const u = o.slice();
    for (let j = 2; j < N - 2; j++)
      for (let i = 2; i < N - 2; i++) {
        const k = j * N + i;
        if (u[k] || L[k] > 62) continue;
        let q = 0;
        for (let b = -2; b <= 2; b++)
          for (let a = -2; a <= 2; a++) q += u[k + b * N + a];
        if (q > 8) o[k] = 1;
      } // aj tienisty stred koruny patri k stromu
    (this.cw ||= new Map()).set(n.x * 65536 + n.y, o);
    if (this.cw.size > 2200) this.cw.delete(this.cw.keys().next().value);
  }
  // 1 strom, 0 volno, -1 snimka tu este nie je
  crown(x, z) {
    if (!this.cw) return -1;
    const w = this.w,
      s = CC / 65536,
      u = (x / w.k + w.mx0 + CC / 2) / s,
      v = (CC / 2 - (w.my0 - z / w.k)) / s,
      a = Math.floor(u),
      b = Math.floor(v),
      k = a * 65536 + b;
    if (k !== this.wk || !this.wd) {
      this.wd = this.cw.get(k);
      this.wk = k;
    }
    return this.wd
      ? this.wd[Math.floor((v - b) * 128) * 128 + Math.floor((u - a) * 128)]
      : -1;
  }
  color(x, z, o) {
    if (!this.px) return false;
    const w = this.w,
      s = CC / 131072,
      u = (x / w.k + w.mx0 + CC / 2) / s,
      v = (CC / 2 - (w.my0 - z / w.k)) / s,
      a = Math.floor(u),
      b = Math.floor(v),
      k = a * 1048576 + b;
    if (k !== this.ck || !this.cd) {
      this.cd = this.px.get(a + "_" + b);
      this.ck = k;
    }
    if (!this.cd) return false;
    const i = (Math.floor((v - b) * 64) * 64 + Math.floor((u - a) * 64)) * 4;
    o[0] = this.cd[i];
    o[1] = this.cd[i + 1];
    o[2] = this.cd[i + 2];
    return true;
  }
  build(n) {
    const w = this.w,
      seg = n.z >= 19 ? 16 : 32,
      N = seg + 1,
      pos = new Float32Array((N * N + 4 * N) * 3),
      nor = new Int8Array((N * N + 4 * N) * 4),
      uv = new Float32Array((N * N + 4 * N) * 2),
      e = Math.max(w.cell, n.s / seg),
      q = {};
    let a = n;
    while (a && !a.tex) a = a.parent;
    const us = a ? n.s / a.s : 1,
      u0 = a ? (n.x0 - a.x0) / a.s : 0,
      v0 = a ? (n.z0 - a.z0) / a.s : 0;
    let p = 0,
      lo = 1e9,
      hi = -1e9;
    const put = (i, j, drop) => {
      const fx = i / seg,
        fz = j / seg,
        x = n.x0 + fx * n.s,
        z = n.z0 + fz * n.s,
        y = w.h(x, z);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
      pos[p * 3] = fx * n.s;
      pos[p * 3 + 1] = y - drop;
      pos[p * 3 + 2] = fz * n.s;
      w.normal(x, z, q, e);
      nor[p * 4] = q.x * 127;
      nor[p * 4 + 1] = q.y * 127;
      nor[p * 4 + 2] = q.z * 127;
      uv[p * 2] = u0 + fx * us;
      uv[p * 2 + 1] = v0 + fz * us;
      p++;
    };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) put(i, j, 0);
    const sk = n.s * 0.03 + 0.5;
    for (let i = 0; i < N; i++) put(i, 0, sk);
    for (let i = 0; i < N; i++) put(i, seg, sk);
    for (let i = 0; i < N; i++) put(0, i, sk);
    for (let i = 0; i < N; i++) put(seg, i, sk);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(Terrain.index(seg));
    g.boundingBox = new THREE.Box3(
      new THREE.Vector3(0, lo - sk, 0),
      new THREE.Vector3(n.s, hi, n.s),
    );
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    n.y0 = (lo + hi) / 2;
    n.lo = lo;
    n.hi = hi;
    const m = new THREE.MeshLambertMaterial({
      map: a ? a.tex : null,
      color: a ? 0xffffff : 0x5f7446,
    });
    patch(
      m,
      "terrain",
      {
        tA: { value: this.detail[0] },
        tB: { value: this.detail[1] },
        tC: { value: this.detail[2] },
        uLo: { value: a ? Math.max(1, Math.log2((7 * 256) / a.s)) : 0 },
      },
      TERR,
    );
    n.mesh = new THREE.Mesh(g, m);
    n.mesh.position.set(n.x0, 0, n.z0);
    n.mesh.receiveShadow = true;
    n.mesh.visible = false;
    n.mesh.matrixAutoUpdate = false;
    n.mesh.updateMatrix();
    this.group.add(n.mesh);
    n.st = 3;
    this.count++;
  }
  static index(s) {
    const c = (Terrain.ic ||= {});
    if (c[s]) return c[s];
    const N = s + 1,
      o = [];
    for (let j = 0; j < s; j++)
      for (let i = 0; i < s; i++) {
        const a = j * N + i,
          b = a + N,
          d = a + 1;
        o.push(a, b, d, b, b + 1, d);
      }
    const B = N * N,
      sk = (base, top, flip) => {
        for (let i = 0; i < s; i++) {
          const a = top(i),
            b = top(i + 1),
            c1 = base + i,
            d = base + i + 1;
          flip ? o.push(a, c1, b, b, c1, d) : o.push(a, b, c1, b, d, c1);
        }
      };
    sk(B, (i) => i, false);
    sk(B + N, (i) => s * N + i, true);
    sk(B + 2 * N, (i) => i * N, true);
    sk(B + 3 * N, (i) => i * N + s, false);
    return (c[s] = new THREE.BufferAttribute(new Uint16Array(o), 1));
  }
  dist(n, c) {
    const dx = Math.max(n.x0 - c.x, 0, c.x - n.x0 - n.s),
      dz = Math.max(n.z0 - c.z, 0, c.z - n.z0 - n.s),
      dy = Math.max(
        0,
        Math.abs(c.y - n.y0) - ((n.hi ?? n.y0) - (n.lo ?? n.y0)) / 2,
      );
    return Math.hypot(dx, dy, dz);
  }
  // je pod bodom uz podrobny teren?
  near(x, z, lv = 17) {
    let n = this.roots.find(
      (r) => x >= r.x0 && x < r.x0 + r.s && z >= r.z0 && z < r.z0 + r.s,
    );
    while (n) {
      if (n.mesh?.visible) return n.z >= Math.min(lv, this.q.maxZ);
      n = n.ch?.find(
        (r) => x >= r.x0 && x < r.x0 + r.s && z >= r.z0 && z < r.z0 + r.s,
      );
    }
    return false;
  }
  hide(n) {
    if (n.mesh) n.mesh.visible = false;
    if (n.ch) for (const c of n.ch) this.hide(c);
  }
  visit(n, c) {
    n.used = this.frame;
    const d = this.dist(n, c);
    n.pr = n.z * 40 + (d / n.s) * 10;
    if (n.st < 3) {
      this.want(n);
      return false;
    }
    if (n.z < this.q.maxZ && d < n.s * this.q.tileF) {
      n.ch ||= [0, 1, 2, 3].map((i) =>
        this.node(n.z + 1, n.x * 2 + (i & 1), n.y * 2 + (i >> 1), n),
      );
      let ok = true;
      for (const k of n.ch) {
        k.used = this.frame;
        if (k.st < 3) {
          k.pr = k.z * 40 + (this.dist(k, c) / k.s) * 10;
          this.want(k);
          ok = false;
        }
      }
      if (ok) {
        for (const k of n.ch) this.visit(k, c);
        n.mesh.visible = false;
        return true;
      }
    }
    if (n.ch) for (const k of n.ch) this.hide(k);
    n.mesh.visible = true;
    return true;
  }
  pre(n, a) {
    n.used = this.frame;
    if (n.st < 3) {
      n.pr = n.z * 40 + (this.dist(n, a) / n.s) * 10 + 25;
      this.want(n);
      return;
    }
    if (n.z < this.q.maxZ && this.dist(n, a) < n.s * this.q.tileF) {
      n.ch ||= [0, 1, 2, 3].map((i) =>
        this.node(n.z + 1, n.x * 2 + (i & 1), n.y * 2 + (i >> 1), n),
      );
      for (const k of n.ch) this.pre(k, a);
    }
  }
  drop(n, all) {
    if (n.ch) {
      for (const c of n.ch) this.drop(c, true);
      n.ch = null;
    }
    if (all) {
      n.dead = true;
      if (n.z === 17 && this.px?.delete(n.x + "_" + n.y)) this.cd = null;
      if (n.mesh) {
        this.group.remove(n.mesh);
        n.mesh.geometry.dispose();
        n.mesh.material.dispose();
        this.count--;
      }
      n.tex?.dispose();
    }
  }
  clean(n) {
    if (!n.ch) return;
    if (n.ch.every((c) => c.used < this.frame - 240)) this.drop(n, false);
    else for (const c of n.ch) this.clean(c);
  }
  ready(n, out) {
    if (n.st === 2) out.push(n);
    if (n.ch) for (const c of n.ch) this.ready(c, out);
  }
  update(c, budget = 2, ahead) {
    this.frame++;
    for (const r of this.roots) {
      this.visit(r, c);
      if (ahead) this.pre(r, ahead);
    }
    if (this.queue.length) this.pump();
    const o = [];
    for (const r of this.roots) this.ready(r, o);
    o.sort((a, b) => a.pr - b.pr);
    for (let i = 0; i < Math.min(budget, o.length); i++) this.build(o[i]);
    if (this.frame % 120 === 0) for (const r of this.roots) this.clean(r);
    this.pending = o.length + this.loading + this.queue.length;
  }
}
const TERR = {
  fp: "uniform sampler2D tA,tB,tC;uniform float uLo;",
  map: `
  { vec3 o=diffuseColor.rgb; float vd=length(vVP);
    #ifdef USE_MAP
    // zblizka sa z fotky berie len celkova farba travnika: odfotene koruny a ich tiene by na zemi robili skvrny
    { vec3 lo=textureLod(map,vMapUv,uLo).rgb;vec2 ed=min(vMapUv,1.-vMapUv);float gr=smoothstep(-.012,.012,min(lo.g-lo.r*.93,lo.g-lo.b*1.02))*(1.-smoothstep(.16,.26,lo.g))*(1.-smoothstep(.2,.34,o.r));float kk=smoothstep(170.,40.,vd)*gr*smoothstep(0.,.1,min(ed.x,ed.y));o=mix(o,lo+(o-lo)*.22,kk*.92); }
    #endif
    // tiene zo snimky su takmer cierne a vyzeraju ako diery: zosvetlia sa na farbu travy a hliny
    float lu=dot(o,vec3(.3,.59,.11)),sh=(1.-smoothstep(.02,.115,lu))*mix(.35,1.,smoothstep(1100.,250.,vd));o=mix(o,vec3(.072,.098,.036)*(.72+lu*5.),sh*.86);o.b=min(o.b,mix(o.b,max(o.r,o.g)*.92,sh)); float g=clamp((o.g-max(o.r,o.b)*.96)*14.,0.,1.); float dark=1.-smoothstep(.02,.11,o.g);
    vec2 p=vW.xz; vec3 a=texture2D(tA,p*.42).rgb/max(textureLod(tA,p,9.).rgb,vec3(.02)); vec3 b=texture2D(tB,p*.16).rgb/max(textureLod(tB,p,9.).rgb,vec3(.02)); vec3 c=texture2D(tC,p*.3).rgb/max(textureLod(tC,p,9.).rgb,vec3(.02));
    vec3 det=mix(mix(b,a,g),c,dark*g); float k=smoothstep(110.,6.,vd); det=mix(vec3(dot(det,vec3(.333))),det,.45);
    o=mix(o,o*clamp(det,.5,1.5),k*.85); float m=texture2D(tB,p*.021).g/max(textureLod(tB,p,9.).g,.02); o*=mix(1.,m,.22*smoothstep(900.,60.,vd));
    // hradny kopec v Bojniciach: na snimke su cez svah prevratene strechy, v skutocnosti je zarasteny
    float ck=1.-smoothstep(57.,69.,length(vW.xz-vec2(-3350.,-893.)));if(ck>0.){float cn=texture2D(tB,p*.05).g/max(textureLod(tB,p,9.).g,.02);o=mix(o,mix(vec3(.05,.085,.025),vec3(.115,.12,.05),clamp(cn-.55,0.,1.))*clamp(det,.6,1.4),ck);}
    // vybielene dvory a chodniky na snimke: betonova siva namiesto snehovej bielej
    float hl=dot(o,vec3(.3,.59,.11));o=mix(o,vec3(hl)*vec3(1.02,1.,.96),.45*smoothstep(.2,.5,hl)*(1.-g))*mix(1.,.5,smoothstep(.2,.75,hl));
    o=pow(o,vec3(1.08))*vec3(.66,.645,.6); o*=mix(1.,.72,uWet); float sn=uSnow*smoothstep(.55,.85,vWN.y); o=mix(o,vec3(.86,.9,.95)*(.9+.1*m),sn*.96); diffuseColor.rgb=o; }`,
};
