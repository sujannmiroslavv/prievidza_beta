// Cesty ako pasy polozene na terene, s vodorovnym znacenim.
import * as THREE from "three";
import { key } from "./world.js";
import { patch, tex, paving, TBN } from "./materials.js";
const S = 256;
export class Roads {
  constructor(scene, w, q) {
    this.w = w;
    this.q = q;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.ch = new Map();
    const at = (x, z) => {
      const a = Math.floor(x / S),
        b = Math.floor(z / S),
        k = key(a, b);
      let h = this.ch.get(k);
      if (!h)
        this.ch.set(
          k,
          (h = {
            x: (a + 0.5) * S,
            z: (b + 0.5) * S,
            seg: [],
            cr: [],
            rail: [],
            dk: [],
            lot: [],
            bay: [],
            mesh: null,
          }),
        );
      return h;
    };
    for (const r of w.roads) {
      if (r.tu && !r.tn) continue;
      if (r.ds) {
        let L = 0;
        for (const s of r.ds) {
          at(s.ax + (s.dx * s.l) / 2, s.az + (s.dz * s.l) / 2).dk.push([s, L]);
          L += s.l;
        }
        continue;
      }
      for (let i = 0; i < r.n - 1; i++)
        at(
          (r.p[i * 2] + r.p[i * 2 + 2]) / 2,
          (r.p[i * 2 + 1] + r.p[i * 2 + 3]) / 2,
        ).seg.push([r, i]);
    }
    for (let i = 0; i < w.crossings.length; i += 2)
      at(w.crossings[i], w.crossings[i + 1]).cr.push(i);
    w.rails.forEach((p, q) => {
      for (let i = 0; i + 3 < p.length; i += 2)
        at((p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2).rail.push([
          p,
          i,
          w.railY?.[q],
        ]);
    });
    for (const l of w.parks || []) {
      let a = [1e9, 1e9, -1e9, -1e9];
      for (let i = 1; i < l.length; i += 2) a = [Math.min(a[0], l[i]), Math.min(a[1], l[i + 1]), Math.max(a[2], l[i]), Math.max(a[3], l[i + 1])];
      for (let x = Math.floor(a[0] / S); x <= Math.floor(a[2] / S); x++) for (let z = Math.floor(a[1] / S); z <= Math.floor(a[3] / S); z++) at((x + 0.5) * S, (z + 0.5) * S).lot.push([l, a]);
    }
    for (let i = 0; i < (w.bays || []).length; i += 3) at(w.bays[i] / 10, w.bays[i + 1] / 10).bay.push(i);
    this.mat = patch(
      new THREE.MeshStandardMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -6,
      }),
      "road",
      {
        tA: { value: tex("asphalt_02_Diffuse", 1) },
        tN: { value: tex("asphalt_02_nor_gl") },
        tG: { value: tex("gravel_road_Diffuse", 1) },
        tP: { value: paving() },
      },
      {
        vp: "attribute vec4 aR;attribute vec4 aK;varying vec4 vR;flat varying vec4 vK;",
        vs: "vR=aR;vK=aK;",
        fp: `uniform sampler2D tA,tN,tG,tP;varying vec4 vR;flat varying vec4 vK;float mk,pud;${TBN}`,
        map: `float u=vR.x,v=vR.y,hw=vR.z,jd=vR.w,kd=vK.x,au=abs(u);vec2 p=vW.xz;float n1=vn(p*1.7),n2=vn(p*.23);vec3 c;mk=0.;
        if(kd<.5){c=texture2D(tA,p*.22).rgb*.92;c*=.82+.3*n2;c=mix(c,vec3(dot(c,vec3(.33))),.6);float patchy=smoothstep(.72,.74,vn(floor(p*.35)+.5));c*=1.-.16*patchy;float wheel=exp(-pow((mod(au,3.3)-.85)*2.6,2.))+exp(-pow((mod(au,3.3)-2.35)*2.6,2.));c*=1.-.09*wheel;
          float fl=vK.y;float jf=smoothstep(7.,9.,jd);if(fl>.5){float cl=(1.-smoothstep(.055,.085,au))*step(mod(v,9.),4.5);float ed=fl>1.5?1.-smoothstep(.05,.08,abs(au-hw+.32)):0.;float ln=0.;if(vK.z>2.5)ln=(1.-smoothstep(.055,.085,abs(au-3.3)))*step(mod(v,9.),3.);mk=max(max(cl,ed),ln)*jf*smoothstep(.1,.35,n1+.35);}c=mix(c,vec3(.78),mk*.88);}
        else if(kd<1.5){c=texture2D(tP,vec2(u,v)*.6).rgb*(.8+.3*n2);}
        else if(kd<2.5){c=texture2D(tG,p*.3).rgb*(.85+.3*n2);float gr=exp(-pow(u*2.2,2.));c=mix(c,vec3(.16,.2,.07)*(.7+.6*n1),gr*.75*step(hw,1.9));if(vK.y>.5)c=vec3(dot(c,vec3(.4)))*vec3(1.03,1.,.95)*1.3;}
        else if(kd<3.5){mk=step(.5,fract(u))*smoothstep(.05,.3,n1+.2);c=vec3(.8);}
        else{c=texture2D(tG,p*.5).rgb*.75;float sl=step(fract(v/.62),.42)*step(au,1.3);c=mix(c,vec3(.23,.18,.14),sl);float ra=1.-smoothstep(.03,.045,abs(au-.75));c=mix(c,vec3(.5,.46,.43),ra);mk=ra;}
        float al=1.-smoothstep(hw-.12,hw+.3,au+(n1-.5)*(kd>1.5&&kd<2.5?.7:.18));if(kd>2.5&&kd<3.5)al=mk*.9;
        pud=uWet*smoothstep(.52,.7,n2*.75+n1*.25)*step(kd,1.5);c*=mix(1.,.55,uWet);float trk=exp(-pow((mod(au,3.3)-.85)*2.,2.))+exp(-pow((mod(au,3.3)-2.35)*2.,2.));float sc=uSnow*clamp(.9-(kd<.5?.8:.35)*trk+(n1-.5)*.5,0.,1.);c=mix(c,vec3(.84,.88,.93),sc);diffuseColor=vec4(c,al);`,
        rough:
          "roughnessFactor=mix(.93,.5,uWet*.8);roughnessFactor=mix(roughnessFactor,.04,pud);if(vK.x>3.5)roughnessFactor=mix(roughnessFactor,.35,mk);metalnessFactor=vK.x>3.5?mk*.8:0.;",
        normal:
          "vec2 rn=(texture2D(tN,vW.xz*.22).xy*2.-1.)*smoothstep(70.,5.,length(vVP))*.8*(1.-pud);if(vK.x<.5)normal=bump(normal,vW.xz,rn);",
      },
    );
  }
  build(h) {
    const w = this.w,
      P = [],
      R = [],
      K = [],
      N = [],
      I = [],
      o = {},
      OF = 0.045;
    let n = 0,
      up = false;
    const V = (x, y, z, u, v, hw, jd, k) => {
      P.push(x - h.x, y + OF, z - h.z);
      R.push(u, v, hw, jd);
      K.push(k[0], k[1], k[2], 0);
      if (up) N.push(0, 1, 0);
      else {
        w.normal(x, z, o, 2.5);
        N.push(o.x, o.y, o.z);
      }
      return n++;
    };
    // parkoviska: obrys rozrezany po bunkach terenu, aby plocha lezala presne na zemi; kresli sa pod cestami
    const cut = (p, ax, v, sg) => {
      const o = [];
      for (let i = 0; i < p.length; i++) {
        const a = p[i],
          b = p[(i + 1) % p.length],
          da = (a[ax] - v) * sg,
          db = (b[ax] - v) * sg;
        if (da >= 0) o.push(a);
        if (da >= 0 !== db >= 0) {
          const t = da / (da - db);
          o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
      }
      return o;
    };
    const cl = w.cell;
    for (const [l, a] of h.lot) {
      const q = [],
        k = [l[0], 0, 0],
        x0 = Math.max(a[0], h.x - S / 2),
        x1 = Math.min(a[2], h.x + S / 2),
        z0 = Math.max(a[1], h.z - S / 2),
        z1 = Math.min(a[3], h.z + S / 2);
      for (let i = 1; i < l.length; i += 2) q.push([l[i], l[i + 1]]);
      const big = cut(cut(cut(cut(q, 0, x0, 1), 0, x1, -1), 1, z0, 1), 1, z1, -1);
      for (let j = Math.floor((z0 - w.oz) / cl); j <= Math.floor((z1 - w.oz) / cl) && big.length > 2; j++) {
        const rw = cut(cut(big, 1, w.oz + j * cl, 1), 1, w.oz + (j + 1) * cl, -1);
        if (rw.length < 3) continue;
        for (let i = Math.floor((x0 - w.ox) / cl); i <= Math.floor((x1 - w.ox) / cl); i++) {
          const c = cut(cut(rw, 0, w.ox + i * cl, 1), 0, w.ox + (i + 1) * cl, -1);
          if (c.length < 3) continue;
          const v = c.map(([x, z]) => new THREE.Vector2(x, z)),
            f = THREE.ShapeUtils.triangulateShape(v, []),
            m = n;
          for (const [x, z] of c) V(x, w.h(x, z), z, k[0] ? x - h.x : 0, k[0] ? z - h.z : 0, 1e5, 99, k);
          for (const [e, d, g] of f) {
            const s = (c[d][1] - c[e][1]) * (c[g][0] - c[e][0]) - (c[d][0] - c[e][0]) * (c[g][1] - c[e][1]);
            if (Math.abs(s) > 1e-5) s > 0 ? I.push(m + e, m + d, m + g) : I.push(m + e, m + g, m + d);
          }
        }
      }
    }
    // ciary medzi miestami na statie
    for (const i of h.bay) {
      const t = w.bays[i + 2];
      if (t & 2) continue;
      const x = w.bays[i] / 10,
        z = w.bays[i + 1] / 10,
        a = (t >> 2) / 100,
        s = Math.sin(a),
        c = Math.cos(a),
        ln = (s0, d0, s1, d1) => {
          // s pozdlz auta, d naprieč
          const l = Math.hypot(s1 - s0, d1 - d0),
            es = (-(d1 - d0) / l) * 0.055,
            ed = ((s1 - s0) / l) * 0.055,
            m = n;
          for (let q = 0; q < 3; q++)
            for (const e of [-1, 1]) {
              const u = s0 + ((s1 - s0) * q) / 2 + es * e,
                v = d0 + ((d1 - d0) * q) / 2 + ed * e,
                X = x + s * u + c * v,
                Z = z + c * u - s * v;
              V(X, w.h(X, Z), Z, 0.75, 0, 1, 99, [3, 0, 0]);
            }
          for (let q = 0; q < 2; q++) I.push(m + q * 2, m + q * 2 + 2, m + q * 2 + 1, m + q * 2 + 1, m + q * 2 + 2, m + q * 2 + 3);
        };
      if (t & 1) {
        ln(-2.95, -1, -2.95, 1);
        ln(2.95, -1, 2.95, 1);
      } else {
        ln(-2.45, -1.275, 2.45, -1.275);
        ln(-2.45, 1.275, 2.45, 1.275);
      }
    }
    const deckY = (x, z, y, low) => {
      if (!low) return y;
      const g = w.lay(x, z);
      return g > y && g - y < 0.6 ? g : y;
    };
    const strip = (
      ax,
      az,
      bx,
      bz,
      nax,
      naz,
      nbx,
      nbz,
      hw,
      v0,
      v1,
      jd0,
      jd1,
      k,
      br,
    ) => {
      const L = v1 - v0,
        ov = k[0] === 3 ? 0 : 0.32;
      // na najazde mosta lezi doska skoro na zemi: tam sa asfalt drzi vyssieho z dvojice doska a teren
      const low =
        br &&
        [0, 0.25, 0.5, 0.75, 1].some((t) => {
          const x = ax + (bx - ax) * t,
            z = az + (bz - az) * t;
          return [-1, 0, 1].some(
            (c) =>
              Math.abs(
                w.lay(x + nax * c * hw, z + naz * c * hw) -
                  br[0] -
                  (br[1] - br[0]) * t,
              ) < 0.45,
          );
        });
      let st = Math.max(1, Math.ceil(L / (br ? (low ? 0.9 : 8) : 1.6))),
        cols = br && !low
          ? [-1, 1]
          : hw < 1
            ? [-1, 0, 1]
            : hw < 3
              ? [-1, -0.5, 0, 0.5, 1]
              : [-1, -0.66, -0.33, 0, 0.33, 0.66, 1];
      let prev = null,
        H = [],
        ks = 0;
      const hy = (X, Z, t) =>
        br ? deckY(X, Z, br[0] + (br[1] - br[0]) * t, low) : tn ? w.h(X, Z) : w.lay(X, Z);
      // na hrboloch treba hustejsiu siet, inak cez dlazbu presvita teren
      for (let ps = 0; !br && ps < 3; ps++) {
        H = [];
        for (let s = 0; s <= st; s++) {
          const t = s / st,
            x = ax + (bx - ax) * t,
            z = az + (bz - az) * t,
            nx = nax + (nbx - nax) * t,
            nz = naz + (nbz - naz) * t;
          H.push(
            cols.map((c) => {
              const u = c * (hw + ov);
              return hy(x + nx * u, z + nz * u, t);
            }),
          );
        }
        let m = 0;
        const lift = H.map((a, s) =>
          a.map((y, i) => {
            const p = H[s - 1],
              q = H[s + 1],
              f = p && q ? y * 2 - p[i] - q[i] : 0,
              g = i && i + 1 < a.length ? y * 2 - a[i - 1] - a[i + 1] : 0;
            m = Math.max(m, Math.abs(f), Math.abs(g));
            return Math.min(0.05, Math.max(0, f, g) * 0.28);
          }),
        );
        if (m < 0.06 || ps === 2 || st > 60) {
          for (let s = 0; s <= st; s++)
            for (let i = 0; i < cols.length; i++) H[s][i] += lift[s][i];
          break;
        }
        st *= 2;
        cols = cols.flatMap((c, i) => (i ? [(c + cols[i - 1]) / 2, c] : [c]));
      }
      const skip = (s) => {
        if (br || !s || s === st || s + 1 - ks > 8) return false;
        const A = H[ks],
          B = H[s + 1],
          n = s + 1 - ks;
        for (let q = ks + 1; q <= s; q++)
          for (let i = 0; i < A.length; i++)
            if (
              Math.abs(A[i] + ((B[i] - A[i]) * (q - ks)) / n - H[q][i]) > 0.012
            )
              return false;
        return true;
      }; // rovne useky netreba delit
      for (let s = 0; s <= st; s++) {
        if (skip(s)) continue;
        ks = s;
        const t = s / st,
          x = ax + (bx - ax) * t,
          z = az + (bz - az) * t,
          nx = nax + (nbx - nax) * t,
          nz = naz + (nbz - naz) * t,
          row = cols.map((c, ci) => {
            const u = c * (hw + ov),
              X = x + nx * u,
              Z = z + nz * u;
            return V(
              X,
              br ? hy(X, Z, t) : H[s][ci],
              Z,
              u,
              v0 + L * t,
              hw,
              jd0 + (jd1 - jd0) * t,
              k,
            );
          });
        if (prev)
          for (let i = 0; i + 1 < row.length; i++)
            I.push(
              prev[i],
              prev[i + 1],
              row[i],
              prev[i + 1],
              row[i + 1],
              row[i],
            );
        prev = row;
      }
    };
    let tn = 0;
    const cap = (r, i, k) => {
      const x = r.p[i * 2],
        z = r.p[i * 2 + 1],
        c = V(x, tn ? w.h(x, z) : w.lay(x, z), z, 0, 0, r.w / 2, 0, k),
        m = 12;
      let a = -1;
      for (let q = 0; q <= m; q++) {
        const an = (q / m) * Math.PI * 2,
          X = x + Math.cos(an) * (r.w / 2 + 0.32),
          Z = z + Math.sin(an) * (r.w / 2 + 0.32),
          b = V(
            X,
            tn ? w.h(X, Z) : w.lay(X, Z),
            Z,
            r.w / 2 + 0.32,
            0,
            r.w / 2,
            0,
            k,
          );
        if (a >= 0) I.push(c, b, a);
        a = b;
      }
    };
    for (const [p, i, ry] of h.rail) {
      const dx = p[i + 2] - p[i],
        dz = p[i + 3] - p[i + 1],
        l = Math.hypot(dx, dz) || 1;
      strip(
        p[i],
        p[i + 1],
        p[i + 2],
        p[i + 3],
        -dz / l,
        dx / l,
        -dz / l,
        dx / l,
        1.9,
        0,
        l,
        99,
        99,
        [4, 0, 0],
        (up = ry && [ry[i / 2] - 270 + 0.02, ry[i / 2 + 1] - 270 + 0.02]),
      );
      up = false;
    }
    up = true;
    for (const [s, L] of h.dk) {
      const r = s.r,
        i = r.ds.indexOf(s),
        a = r.ds[i - 1] || s,
        b = r.ds[i + 1] || s,
        nr = (u, v) => {
          let x = -u.dz - v.dz,
            z = u.dx + v.dx;
          const l = Math.hypot(x, z) || 1,
            m = Math.min(1.4, 2 / l);
          return [(x / l) * m, (z / l) * m];
        },
        n0 = nr(a, s),
        n1 = nr(s, b),
        k = [
          r.sf,
          r.c <= 4 && !r.sf && r.w > 5.5 ? (r.c <= 3 ? 2 : 1) : 0,
          r.ln,
        ];
      strip(
        s.ax,
        s.az,
        s.ax + s.dx * s.l,
        s.az + s.dz * s.l,
        ...n0,
        ...n1,
        r.w / 2,
        L,
        L + s.l,
        99,
        99,
        k,
        [s.y0 - OF + 0.02, s.y1 - OF + 0.02],
      );
    }
    up = false;
    h.seg.sort((a, b) => b[0].c - a[0].c);
    for (const [r, i] of h.seg) {
      tn = r.tn || r.lo;
      const main = r.c <= 4,
        k = [
          r.sf,
          r.sf
            ? r.sf === 2 && r.c < 9
              ? 1
              : 0
            : main && r.w > 5.5
              ? r.c <= 3 && w.mask(r.p[i * 2], r.p[i * 2 + 1]) && r.ms !== 50
                ? 2
                : 1
              : 0,
          r.ln,
        ];
      let j0 = 99,
        j1 = 99;
      if (k[1]) {
        for (const q of r.j) {
          j0 = Math.min(j0, Math.abs(r.L[q] - r.L[i]));
          j1 = Math.min(j1, Math.abs(r.L[q] - r.L[i + 1]));
        }
      }
      const seg = r.L[i + 1] - r.L[i],
        mid = k[1] && j0 < 12 && j1 < 12 && seg > 24,
        y = null,
        A = [r.p[i * 2], r.p[i * 2 + 1], r.N[i * 2], r.N[i * 2 + 1]],
        B = [r.p[i * 2 + 2], r.p[i * 2 + 3], r.N[i * 2 + 2], r.N[i * 2 + 3]];
      if (mid && !y) {
        const M = A.map((v, q) => (v + B[q]) / 2),
          ml = r.L[i] + seg / 2;
        strip(
          A[0],
          A[1],
          M[0],
          M[1],
          A[2],
          A[3],
          M[2],
          M[3],
          r.w / 2,
          r.L[i],
          ml,
          j0,
          j0 + seg / 2,
          k,
        );
        strip(
          M[0],
          M[1],
          B[0],
          B[1],
          M[2],
          M[3],
          B[2],
          B[3],
          r.w / 2,
          ml,
          r.L[i + 1],
          j1 + seg / 2,
          j1,
          k,
        );
      } else
        strip(
          ...A.slice(0, 2),
          ...B.slice(0, 2),
          A[2],
          A[3],
          B[2],
          B[3],
          r.w / 2,
          r.L[i],
          r.L[i + 1],
          j0,
          j1,
          k,
          y,
        );
      if (!r.br && r.c <= 9) {
        if (i === 0 && !r.c0) cap(r, 0, k);
        if (i === r.n - 2 && !r.c1) cap(r, r.n - 1, k);
      }
    }
    for (const c of h.cr) {
      const x = w.crossings[c],
        z = w.crossings[c + 1],
        r = w.nearest(x, z, 5, (q) => q.c <= 7 && !q.br && q.sf === 0);
      if (r)
        strip(
          r.x - r.dx * 1.8,
          r.z - r.dz * 1.8,
          r.x + r.dx * 1.8,
          r.z + r.dz * 1.8,
          -r.dz,
          r.dx,
          -r.dz,
          r.dx,
          r.r.w / 2 - 0.25,
          0,
          3.6,
          99,
          99,
          [3, 0, 0],
        );
    }
    if (!n) {
      h.mesh = new THREE.Object3D();
      return;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute("aR", new THREE.Float32BufferAttribute(R, 4));
    g.setAttribute("aK", new THREE.BufferAttribute(new Uint8Array(K), 4));
    g.setIndex(I);
    g.computeBoundingSphere();
    h.mesh = new THREE.Mesh(g, this.mat);
    h.mesh.position.set(h.x, 0, h.z);
    h.mesh.receiveShadow = true;
    h.mesh.renderOrder = 1;
    h.mesh.matrixAutoUpdate = false;
    h.mesh.updateMatrix();
    this.group.add(h.mesh);
  }
  update(c, budget = 1) {
    const o = [];
    for (const h of this.ch.values()) {
      const d = Math.hypot(h.x - c.x, h.z - c.z) - S * 0.7;
      if (d > this.q.road * 1.2) {
        if (h.mesh) {
          this.group.remove(h.mesh);
          h.mesh.geometry?.dispose();
          h.mesh = null;
        }
      } else if (d < this.q.road && !h.mesh) o.push([d, h]);
    }
    o.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < Math.min(budget, o.length); i++) this.build(o[i][1]);
    this.pending = o.length;
  }
}
