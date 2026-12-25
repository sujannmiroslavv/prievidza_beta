// Lampy, tabule obci, voda, ploty, mosty, zastavky.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { key } from "./world.js";
import { patch, tex, TBN, paving } from "./materials.js";
import { places, furniture } from "./places.js";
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
    this.urady();
    this.podniky();
    places(this);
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
        map: "float fa=1.;if(vF.z<.5){float fw=fwidth(vF.x*7.);float sl=step(.28,fract(vF.x*7.));fa=max(sl,step(abs(fract(vF.y*1.6)-.5),.07));fa=max(fa,step(fract(vF.x/2.4),.04));fa=mix(fa,.72,smoothstep(.45,.9,fw));diffuseColor.rgb=mix(vec3(.2,.13,.08),vec3(.3,.21,.13),h21(vec2(floor(vF.x*7.),1.)));}else if(vF.z<1.5){vec2 bq=vec2(vF.x*1.9,vF.y*3.4);float br=floor(bq.y);bq.x+=fract(sin(br*7.3)*43.)*.9;bq.x*=1.+.35*fract(br*.37);vec2 bi=floor(bq),bf=fract(bq),bw=max(fwidth(bq),vec2(.001));float mo=1.-(1.-smoothstep(.0,.05+bw.x,bf.x)*smoothstep(0.,.05+bw.x,1.-bf.x)*smoothstep(0.,.08+bw.y,bf.y)*smoothstep(0.,.08+bw.y,1.-bf.y))*(1.-smoothstep(.3,.9,max(bw.x,bw.y)));vec3 st=mix(vec3(.36,.33,.285),vec3(.52,.48,.41),h21(bi));diffuseColor.rgb=mix(vec3(.27,.255,.23),st,mo)*(.84+.26*vn(vF.xy*7.))*(.86+.14*smoothstep(0.,1.2,vF.y));}else if(vF.z<2.5){diffuseColor.rgb=mix(vec3(.03,.07,.015),vec3(.1,.17,.04),vn(vF.xy*9.));fa=step(vF.y,1.25+.2*vn(vF.xx*5.));}else if(vF.z<3.5){fa=step(abs(vF.y-.62),.17);diffuseColor.rgb=vec3(.5);}else if(vF.z<5.5){float fw=max(fwidth(vF.x),fwidth(vF.y));vec2 dq=vec2(vF.x+vF.y,vF.x-vF.y)*11.5;vec2 dl=abs(fract(dq)-.5);float lw=.07+fw*8.;fa=step(.5-lw,max(dl.x,dl.y));if(fw>.014)fa=step(mod(floor(gl_FragCoord.x)+2.*floor(gl_FragCoord.y),4.),fw>.05?.5:1.5);fa=max(fa,step(vF.y,.12));diffuseColor.rgb=vF.y<.12?vec3(.36,.35,.33):vec3(.045,.13,.075);}else if(vF.z<6.5){float fw=fwidth(vF.x);fa=step(abs(fract(vF.x*7.5)-.5),.075+fw*2.);if(fw>.05)fa=step(mod(floor(gl_FragCoord.x)+2.*floor(gl_FragCoord.y),4.),1.5);fa=max(fa,max(step(abs(vF.y-.16),.025),step(abs(fract(vF.y+.001)-.93),.0)));diffuseColor.rgb=vec3(.07,.075,.085);}else if(vF.z<8.5){diffuseColor.rgb=vF.z<7.5?vec3(.05,.15,.085):vec3(.022,.023,.026);}else if(vF.z<9.5||(vF.z>10.5&&vF.z<11.5)){bool bk=vF.z>10.;vec2 bq=bk?vF.xy*vec2(4.,13.):vF.xy*vec2(2.6,5.2);float br=floor(bq.y);bq.x+=mod(br,2.)*.5;vec2 bi=floor(bq),bf=fract(bq),bw=max(fwidth(bq),vec2(.001));float mo=mix(1.,smoothstep(0.,.05+bw.x,bf.x)*smoothstep(0.,.05+bw.x,1.-bf.x)*smoothstep(0.,.09+bw.y,bf.y)*smoothstep(0.,.09+bw.y,1.-bf.y),1.-smoothstep(.3,.9,max(bw.x,bw.y)));vec3 st=bk?mix(vec3(.3,.12,.07),vec3(.42,.2,.12),h21(bi)):mix(vec3(.5,.39,.25),vec3(.62,.51,.35),h21(bi));diffuseColor.rgb=mix(bk?vec3(.42,.38,.33):vec3(.4,.32,.22),st,mo)*(.86+.22*vn(vF.xy*9.));}else if(vF.z<10.5){diffuseColor.rgb=vec3(.72,.58,.38)*(.9+.14*vn(vF.xy*3.));}else if(vF.z<14.5){diffuseColor.rgb=vec3(.47,.42,.34)*(.85+.25*vn(vF.xy*8.));}else if(vF.z<15.5){vec2 q=vF.xy*vec2(4.6,6.2),c=floor(q);float d1=9.,d2=9.,id=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 e=c+vec2(float(i),float(j));vec2 o=e+.5+(vec2(h21(e),h21(e+7.3))-.5)*.75-q;float d=dot(o,o);if(d<d1){d2=d1;d1=d;id=h21(e+3.1);}else d2=min(d2,d);}float fw=max(fwidth(q.x),fwidth(q.y)),mo=mix(smoothstep(.03,.16+fw,sqrt(d2)-sqrt(d1)),.8,smoothstep(.4,1.,fw));diffuseColor.rgb=mix(vec3(.21,.19,.165),mix(vec3(.25,.21,.165),vec3(.47,.41,.33),id),mo)*(.82+.3*vn(vF.xy*11.));}else if(vF.z<16.5){diffuseColor.rgb=mix(vec3(.062,.04,.027),vec3(.125,.082,.052),vn(vec2(vF.x*1.3+floor(vW.y*4.7)*3.,vF.y*46.)));}else if(vF.z<17.5){vec2 q=vec2(vF.x*2.9,vF.y*6.4);float r=floor(q.y);q.x+=h21(vec2(r,4.))*3.;q.x*=.75+.5*h21(vec2(r,9.));vec2 i=floor(q),f=fract(q),bw=max(fwidth(q),vec2(.001));float k=1.-smoothstep(.25,.8,max(bw.x,bw.y)),mo=smoothstep(0.,.14,f.x)*smoothstep(0.,.14,1.-f.x),sh=smoothstep(0.,.3,f.y)*(1.-.55*smoothstep(.72,1.,f.y)),sm=smoothstep(.01,.035,abs(fract(vF.y*1.6)-.5));diffuseColor.rgb=vec3(.72,.7,.65)*mix(1.,(.74+.26*mo*sh)*(.92+.12*h21(i)),k)*mix(1.,.7+.3*sm,k)*(.84+.24*vn(vF.xy*3.));}else{diffuseColor.rgb=mix(vec3(.13,.066,.04),vec3(.2,.115,.075),vn(vW.xy*7.+vW.zz*5.));}diffuseColor.a=fa;",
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
  // vchod uradu: strieska na stlpoch s napisom, tri vlajky a uradna tabula
  urady() {
    const M = (c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }),
      st = M(0xcdc6b8),
      pm = M(0xb9bdc0),
      gr = M(0x2f6b45),
      col = [[0xffffff, 0x0b4ea2, 0xee1c25], [0x003399, 0x003399, 0x003399], [0x1d7a3c, 0xf2c100, 0x1d7a3c]].map((q) => q.map(M)),
      B = (o, m, x, y, z, a, b, c) => {
        const q = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m);
        q.position.set(x, y, z);
        q.castShadow = q.receiveShadow = true;
        o.add(q);
        return q;
      };
    for (const [x, z, a, t] of this.w.offices || []) {
      const o = new THREE.Group();
      B(o, st, 0, 3.1, 1.25, 4.6, 0.5, 2.7);
      for (const s of [-2, 2]) B(o, st, s, 1.2, 2.3, 0.42, 3.4, 0.42);
      B(o, st, 0, 0.02, 1.3, 4.6, 0.3, 2.6);
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(3, 0.42),
        new THREE.MeshLambertMaterial({ map: this.sign(t, { bg: "#5b2f22" }) }),
      );
      m.position.set(0, 3.1, 2.62);
      o.add(m);
      for (let i = 0; i < 3; i++) {
        const p = B(o, pm, -1.3 + i * 1.3, 4.35, 2.35, 0.05, 2.1, 0.05);
        p.rotation.x = 0.35;
        for (let k = 0; k < 3; k++) {
          const f = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.2), col[i][k]);
          f.position.set(-0.9 + i * 1.3, 5.15 - k * 0.2, 2.62 - k * 0.07);
          o.add(f);
        }
      }
      B(o, gr, 3.9, 1.6, 1.4, 1.7, 1, 0.12);
      for (const s of [3.1, 4.7]) B(o, pm, s, 1.05, 1.4, 0.07, 2.1, 0.07);
      o.position.set(x, this.w.top(x + Math.sin(a) * 1.6, z + Math.cos(a) * 1.6), z);
      o.rotation.y = a;
      o.visible = false;
      this.scene.add(o);
      this.sg.push(o);
    }
  }
  // obchod a pizzeria v Cigli: vymodelovane priecelie nad domami z mapy (nazvy su zamerne pozmenene)
  podniky() {
    const w = this.w,
      vm = new THREE.MeshLambertMaterial({ vertexColors: true }),
      gl = new THREE.MeshLambertMaterial({ color: 0xcfdde4, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }),
      // miestna sustava: s pozdlz steny (smer ux,uz), d pred stenu, vyska nad y
      mk = (x, z, ux, uz, y) => {
        const o = new THREE.Group(),
          G = [];
        return {
          o,
          G,
          g: (s, d) => w.h(x + ux * s - uz * d, z + uz * s + ux * d) - y,
          B: (s, yy, d, a, b, c, k) => G.push(box(a, b, c, s, yy, d, k)),
          // rurka medzi dvoma bodmi
          R: (a, b, r, k) => {
            const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
              l = v.length(),
              g = new THREE.CylinderGeometry(r, r, l, 5);
            if (l < 0.01) return;
            g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP, v.divideScalar(l)));
            g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
            G.push(col(g, k));
          },
          S: (t, bg, s, yy, d, a, b, ry = 0) => {
            const m = this.sign(t, { bg }),
              p = new THREE.Mesh(
                new THREE.PlaneGeometry(a, b),
                new THREE.MeshLambertMaterial({ map: m, transparent: true, emissive: 0xffffff, emissiveMap: m, emissiveIntensity: 0.12 }),
              );
            p.position.set(s, yy, d);
            p.rotation.y = ry;
            o.add(p);
          },
          end: () => {
            const m = new THREE.Mesh(mergeGeometries(G), vm);
            m.castShadow = m.receiveShadow = true;
            o.add(m);
            o.position.set(x, y, z);
            o.rotation.y = Math.atan2(-uz, ux);
            o.visible = false;
            this.scene.add(o);
            this.sg.push(o);
          },
        };
      };
    {
      // ---- obchod: s ide od vchodu (juhovychod) na severozapad, d pred priecelie k hlavnej ceste
      const T = mk(1281.1, 6477.75, -0.7162, -0.6979, 172.1),
        { B, R, S, g } = T,
        WA = 0xaab3bc,
        CO = 0x565d64,
        ZB = 0x8e9aa6,
        BE = 0xa39f97,
        OR = "#e2571e",
        okno = (s, y, a, b, c = 0x26323a, f = 0xdfe3e6) => {
          B(s, y, 0.02, a + 0.16, b + 0.16, 0.08, f);
          B(s, y, 0.05, a, b, 0.05, c);
        };
      // rimsa a zvisle piliere
      B(19.1, 3.98, 0.17, 38.6, 0.8, 0.34, WA);
      B(19.1, 4.42, 0.19, 38.8, 0.12, 0.44, CO);
      B(19.1, 3.55, 0.18, 38.6, 0.07, 0.37, CO);
      for (let s = 0.2; s < 38.6; s += 3.82) {
        const y = g(s, 0.2) - 0.3;
        if (s < 1 || s > 5.6) B(s, (3.55 + y) / 2, 0.06, 0.36, 3.55 - y, 0.14, 0xb4bdc6);
      }
      // vchod: sklenene dvere s polepom
      okno(3.1, 1.18, 2.3, 2.3, 0x2f3d46);
      B(3.1, 1.18, 0.09, 0.06, 2.3, 0.05, 0xdfe3e6);
      B(3.1, 1.95, 0.09, 2.3, 0.05, 0.05, 0xdfe3e6);
      B(2.55, 1.35, 0.085, 0.42, 0.6, 0.02, 0xe2571e);
      // plosinka je v mape ako pevna stavba; schody k ceste, rampa popri stene
      const dn = g(3.1, 3),
        n = Math.max(2, Math.round(-dn / 0.17)),
        de = 1.9 + (n - 1) * 0.32;
      for (let i = 1; i < n; i++) B(3.1, (i * dn) / n - 0.4, 1.9 + (i - 0.5) * 0.32, 2.5, 0.8, 0.32, BE);
      const r1 = 11.4,
        ry = g(r1, 1) + 0.03,
        rq = box(Math.hypot(r1 - 5.6, ry), 0.5, 1.5, 0, -0.25, 0, BE);
      rq.rotateZ(Math.atan2(ry, r1 - 5.6));
      rq.translate((5.6 + r1) / 2, ry / 2, 1.05);
      T.G.push(rq);
      for (const h of [0.5, 0.95]) {
        R([5.6, h, 1.75], [r1, ry + h, 1.75], 0.024, ZB);
        R([4.4, h, 1.82], [5.6, h, 1.78], 0.024, ZB);
        R([1.05, h, 0.1], [1.05, h, 1.82], 0.024, ZB);
        R([1.05, h, 1.82], [1.8, h, 1.82], 0.024, ZB);
        for (const s of [1.8, 4.4]) R([s, h, 1.82], [s, h + dn, de], 0.024, ZB);
      }
      for (const [s, d, y] of [[1.05, 1.82, 0], [1.8, 1.82, 0], [4.4, 1.82, 0], [5.6, 1.78, 0], [7.5, 1.75, (ry * 1.9) / 5.8], [9.4, 1.75, (ry * 3.8) / 5.8], [r1, 1.75, ry], [1.8, de, dn], [4.4, de, dn]])
        R([s, y - 0.1, d], [s, y + 0.97, d], 0.028, ZB);
      // oblukova priehladna strieska na stlpikoch
      const arc = (t) => [0.7 + 5.2 * t, 2.72 + 0.42 * Math.sin(Math.PI * t)],
        ag = new THREE.BufferGeometry(),
        ap = [],
        ai = [];
      for (let k = 0; k <= 10; k++) {
        const [s, y] = arc(k / 10);
        ap.push(s, y, 0.05, s, y, 2.5);
        if (k === 10) break;
        ai.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 2, k * 2 + 1, k * 2 + 3);
        const e = arc((k + 1) / 10);
        for (const d of [0.1, 1.25, 2.48]) R([s, y, d], [e[0], e[1], d], 0.03, 0x9fb0c0);
      }
      ag.setAttribute("position", new THREE.Float32BufferAttribute(ap, 3));
      ag.setIndex(ai);
      ag.computeVertexNormals();
      T.o.add(new THREE.Mesh(ag, gl));
      R([0.7, 2.72, 2.48], [5.9, 2.72, 2.48], 0.035, 0x9fb0c0);
      for (const s of [0.75, 5.85]) {
        R([s, g(s, 2.4) - 0.1, 2.48], [s, 2.72, 2.48], 0.045, 0x9fb0c0);
        R([s, 2.72, 0.1], [s, 2.72, 2.48], 0.03, 0x9fb0c0);
      }
      // napisy a pasove okna s polepom
      S("JEDNOTKA", OR, 7.4, 4, 0.4, 2.5, 0.64);
      S("SUPERMARKET", OR, 10.3, 4, 0.4, 3, 0.64);
      for (const s of [7.9, 13.6, 17.4]) {
        okno(s, 2.75, 2.5, 0.75);
        S("SUPERMARKET", OR, s, 2.75, 0.1, 2.1, 0.5);
      }
      // velky vyklad s obrazkom ovocia (vlastna kresba)
      okno(10.75, 1.95, 1.9, 2.4, 0xf0eee6);
      for (const [a, b, r, c] of [[-0.45, -0.7, 0.36, 0xc8261c], [0.3, -0.75, 0.33, 0xe08a1a], [-0.1, -0.2, 0.34, 0x5c9a2c], [0.52, -0.15, 0.28, 0xd8b91e], [-0.6, 0.05, 0.24, 0x7a2a5e], [0.15, 0.4, 0.3, 0xc8261c], [-0.42, 0.6, 0.26, 0x5c9a2c], [0.6, 0.62, 0.22, 0xe08a1a]])
        T.G.push(col(new THREE.CircleGeometry(r, 14).translate(10.75 + a, 1.95 + b, 0.09 + r * 0.03), c));
      // vyvysena terasa krcmy: mur so stlpikmi, drevene ramy, schody z parkoviska
      const D = 3.2,
        WO = 0xb98a55,
        dt = g(15.6, 2.4),
        m = Math.max(3, Math.round(-dt / 0.19)),
        se = 17.5 - (m - 1) * 0.3;
      for (let s = 17.6; s < 38.1; s += 2.55) {
        B(s, 0.55, D, 0.3, 1.1, 0.26, 0xb4bdc6);
        if (s + 2.55 < 38.2) B(s + 1.27, 0.42, D, 2.25, 0.8, 0.14, WA);
      }
      B(37.9, 0.42, 1.6, 0.14, 0.8, 3, WA);
      for (let i = 1; i < m; i++) B(17.5 - (i - 0.5) * 0.3, (i * dt) / m - 0.5, 2.5, 0.3, 1, 1.3, BE);
      for (const h of [0.5, 0.95]) R([17.5, h, 3.1], [se, h + dt, 3.1], 0.024, ZB);
      R([se, dt - 0.1, 3.1], [se, dt + 0.95, 3.1], 0.028, ZB);
      for (let s = 27.8; s < 38.1; s += 2.55) {
        B(s, 1.75, D, 0.12, 1.9, 0.12, WO);
        B(s, 2.72, 1.6, 0.1, 0.14, 3.2, WO);
      }
      B(32.9, 2.7, D, 10.4, 0.16, 0.14, WO);
      B(32.9, 1.2, D, 10.4, 0.1, 0.1, WO);
      const fo = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 1.4), gl);
      fo.position.set(32.9, 1.95, D - 0.03);
      T.o.add(fo);
      S("POHOSTINSTVO", "#a3201a", 32.9, 2.98, D + 0.08, 2.6, 0.5);
      okno(24.5, 1.2, 1.1, 2.1, 0x4a3324);
      for (const s of [21.6, 28.6, 32.4, 36]) okno(s, 1.8, 1.9, 1.2);
      // vchod do pivnice pod terasou a kontajnery na satstvo
      B(27.2, g(27.2, 3.4) + 1, 3.31, 1.5, 2.1, 0.06, 0x3b3f42);
      for (let i = 0; i < 3; i++) {
        const s = 21.2 + i * 1.35,
          y = g(s, 4.3);
        B(s, y + 0.9, 4.3, 1.22, 1.8, 1.05, 0xe4e8e4);
        B(s, y + 0.75, 4.3, 1.24, 1, 1.07, 0x63b32e);
        B(s, y + 1.45, 4.85, 0.8, 0.24, 0.05, 0x2c3130);
      }
      // smetne nadoby pri vjazde
      for (const [s, d] of [[-2.6, 4.2], [-2.7, 5]]) {
        const y = g(s, d);
        B(s, y + 0.55, d, 0.6, 1, 0.58, 0x20262e);
        B(s, y + 1.08, d, 0.64, 0.07, 0.64, 0x2c343e);
      }
      T.end();
    }
    {
      // ---- pizzeria: s ide popri ulici k rohu s vyveskou (10.8), d do ulice; vyska 0 je ulica
      const T = mk(1279.1, 6595.1, -0.7955, 0.606, 183.5),
        { B, R, S } = T,
        K = [0x7d6c58, 0x877560, 0x746452, 0x8c7a65],
        BR = 0x4a2f20,
        IR = 0x23262a,
        fy = 1.5;
      // sokel z nepravidelneho kamena
      B(5.4, 0.35, 0, 10.8, 1.9, 0.08, 0x4c443b);
      for (let y = 0; y < 5; y++)
        for (let s = 0, i = 0; s < 10.75; i++) {
          const a = Math.min(10.8 - s, 0.45 + 0.4 * Math.abs(Math.sin(i * 7.7 + y * 3.1)));
          B(s + a / 2, y * 0.37 - 0.36, 0.03, a - 0.025, 0.345, 0.1 + 0.03 * Math.abs(Math.sin(i * 3.3 + y)), K[(i * 7 + y * 3) & 3]);
          s += a;
        }
      // male hnede okna do ulice
      for (const s of [9.4, 7.7]) {
        B(s, 2.75, 0.02, 0.72, 0.78, 0.1, BR);
        B(s, 2.75, 0.05, 0.5, 0.56, 0.08, 0x1d262b);
      }
      // vyveska na rohu kolmo na stenu a napis na stene
      R([10.55, 3.95, 0], [10.55, 3.95, 1.25], 0.025, IR);
      for (const q of [-1, 1]) S("PIZZERIA", "#b3271e", 10.55 + q * 0.015, 3.58, 0.72, 1, 0.62, (q * Math.PI) / 2);
      // vchod z terasy
      B(11.12, fy + 1.08, -5, 0.14, 2.3, 1.2, 0xe6e2d8);
      B(11.17, fy + 1.05, -5, 0.14, 2.1, 1, BR);
      B(11.2, fy + 1.45, -5, 0.12, 0.9, 0.6, 0x26323a);
      S("PIZZERIA ŠENČEK", "#b3271e", 3.6, 2.75, 0.09, 3.8, 0.66);
      // terasa vpravo od rohu: kamenny podstavec, schody od ulice, kovane zabradlie, stoly
      B(15.7, fy - 1, -5.6, 8.4, 2, 7.2, 0xa89c8a);
      B(15.7, fy - 0.98, -1.97, 8.5, 1.95, 0.1, 0x8f7b62);
      for (let i = 0; i < 8; i++) B(12.2, (fy * (8 - i)) / 8 - 0.6, -1.8 + i * 0.3, 1.5, 1.2, 0.3, 0x9b968c);
      for (const h of [0.12, 0.95]) {
        R([13, fy + h, -2.05], [19.8, fy + h, -2.05], 0.022, IR);
        R([19.8, fy + h, -2.05], [19.8, fy + h, -9.1], 0.022, IR);
        R([13, fy + h, -2.05], [13, h + 0.1, 0.45], 0.022, IR);
      }
      for (let s = 13; s < 19.9; s += 0.17) R([s, fy + 0.12, -2.05], [s, fy + 0.95, -2.05], 0.01, IR);
      for (let d = 2.2; d < 9.2; d += 0.17) R([19.8, fy + 0.12, -d], [19.8, fy + 0.95, -d], 0.01, IR);
      R([13, 0, 0.45], [13, 1.1, 0.45], 0.022, IR);
      for (const s of [13.2, 16.5, 19.7]) for (const d of [-2.2, -9]) B(s, fy + 1.35, d, 0.16, 2.8, 0.16, 0x6e4526);
      for (const d of [-2.2, -9]) B(16.4, fy + 2.55, d, 8.2, 0.18, 0.14, 0x6e4526);
      for (const s of [14.6, 17.8])
        for (const d of [-4, -7]) {
          B(s, fy + 0.74, d, 1.4, 0.05, 0.8, 0x7a5230);
          B(s, fy + 0.36, d, 0.1, 0.72, 0.5, 0x5a3c24);
          for (const q of [-0.72, 0.72]) B(s, fy + 0.44, d + q, 1.4, 0.05, 0.3, 0x6e4a2c);
          for (const q of [-0.72, 0.72]) for (const e of [-0.55, 0.55]) B(s + e, fy + 0.21, d + q, 0.06, 0.42, 0.24, 0x5a3c24);
        }
      T.end();
    }
    {
      // ---- zahrada pizzerie: dreveny altanok a hojdacka
      const T = mk(1287.6, 6618.2, -0.7955, 0.606, w.h(1287.6, 6618.2)),
        { B } = T,
        WO = 0x8a5c34,
        W2 = 0x6e4526;
      for (const s of [-1.9, 1.9]) for (const d of [-1.5, 1.5]) B(s, 1.1, d, 0.14, 2.6, 0.14, WO);
      for (const d of [-1, 1]) {
        const q = box(4.8, 0.07, 2.25, 0, 0, 0, 0x5b3a2a);
        q.rotateX(0.5 * d);
        q.translate(0, 2.8, d * 0.95);
        T.G.push(q);
      }
      for (const d of [-0.8, 0.8]) B(0, 0.45, d, 2.6, 0.06, 0.32, W2);
      B(0, 0.78, 0, 2.6, 0.06, 0.8, WO);
      for (const s of [-1, 1]) B(s, 0.38, 0, 0.1, 0.8, 1.7, W2);
      T.end();
    }
    {
      // ---- dlazdena terasa so stolmi a slnecnikmi
      const T = mk(1293.9, 6609.2, -0.7955, 0.606, w.h(1293.9, 6609.2)),
        { B, R, G, g } = T,
        top = Math.max(g(-3.6, -3), g(3.6, -3), g(-3.6, 3), g(3.6, 3), 0) + 0.06;
      B(0, top - 0.6, 0, 7.4, 1.2, 6.4, 0xb2754f);
      for (const [s, d, c] of [[-2.2, -1.8, 0xe9e6de], [1.9, -2, 0xb3271e], [0, 0.2, 0xe9e6de], [-2.3, 2, 0xb3271e], [2.3, 1.9, 0xe9e6de]]) {
        B(s, top + 0.72, d, 0.9, 0.05, 0.9, 0x7a5230);
        for (const q of [-0.75, 0.75]) B(s + q, top + 0.42, d, 0.36, 0.05, 0.4, 0x6e4a2c);
        for (const q of [-0.75, 0.75]) B(s + q, top + 0.2, d, 0.3, 0.42, 0.34, 0x5a3c24);
        R([s, top, d], [s, top + 2.35, d], 0.03, 0xd8d8d4);
        G.push(col(new THREE.ConeGeometry(1.35, 0.5, 8).translate(s, top + 2.25, d), c));
      }
      T.end();
    }
    {
      // ---- drevena hojdacka v zahrade
      const T = mk(1300, 6602, 0.7, 0.714, w.h(1300, 6602)),
        { B, R } = T,
        WO = 0x8a5c34;
      for (const s of [-1.5, 1.5]) for (const d of [-0.9, 0.9]) R([s, -0.2, d], [s, 2.2, 0], 0.06, WO);
      R([-1.7, 2.2, 0], [1.7, 2.2, 0], 0.07, WO);
      for (const s of [-0.75, 0.75]) R([s, 0.5, 0], [s, 2.2, 0], 0.012, 0x9a9a9a);
      B(0, 0.5, 0, 1.6, 0.06, 0.45, 0x6e4526);
      B(0, 0.85, -0.22, 1.6, 0.5, 0.05, 0x6e4526);
      T.end();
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
        for (const s of cov || !w.cuts?.length ? [-1, 1] : []) {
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
          let q = a.r ? a : b;
          // prievlak presne na hrane portalu
          const c = (w.cuts || []).find((c) => Math.hypot(c.p[0] - q.x, c.p[1] - q.z) < 6);
          if (c) q = { ...q, x: c.p[0], z: c.p[1] };
          const m = w.top(q.x - q.dx * (a.r ? 1 : -1) * 0.5, q.z - q.dz * (a.r ? 1 : -1) * 0.5),
            hh = Math.max(0.9, m + 0.8 - q.y - 4),
            g = box(hw * 2 + (w.cuts?.length ? 1.6 : 9), hh, 0.7, 0, q.y + 4 + hh / 2, 0, 0x9d988e);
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
            let x = w.ox + (t.i + i) * w.cell,
              z = w.oz + (t.j + j) * w.cell;
            // bunky strechy, ktore by trcali pred portal, sa zarovnaju s jeho hranou
            for (const c of w.cuts || []) {
              const q = c.p,
                l = Math.hypot(q[6] - q[0], q[7] - q[1]),
                dx = (q[6] - q[0]) / l,
                dz = (q[7] - q[1]) / l,
                s = (x - q[0]) * dx + (z - q[1]) * dz;
              if (s > -0.1 && s < 14 && Math.abs((x - q[0]) * dz - (z - q[1]) * dx) < 15) {
                x -= dx * (s + 0.1);
                z -= dz * (s + 0.1);
              }
            }
            rp.push(x, t.y[k] - 270 + 0.02, z);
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
      for (const e of w.lids || []) {
        const k = rp.length / 3;
        for (const [s, o] of [[-3, -1], [0, -1], [-3, 1], [0, 1]]) {
          rp.push(e.x + e.dx * s - e.dz * o * e.w, (o < 0 ? e.a : e.b) - 0.01, e.z + e.dz * s + e.dx * o * e.w);
          rc.push(0.13, 0.15, 0.06);
        }
        ri.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
      const rg = new THREE.BufferGeometry();
      rg.setAttribute("position", new THREE.Float32BufferAttribute(rp, 3));
      rg.setAttribute("color", new THREE.Float32BufferAttribute(rc, 3));
      rg.setAttribute("uv", new THREE.Float32BufferAttribute(Array.from({ length: (rp.length / 3) * 2 }, (_, k) => rp[(k >> 1) * 3 + (k & 1) * 2] * 0.4), 2));
      rg.setIndex(ri);
      rg.computeVertexNormals();
      add(rg, new THREE.MeshLambertMaterial({ vertexColors: true, map: paving() }));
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
    // hranol pozdlz ciary: prierez od a po b naprieč, od lo po hi na vysku; v zakrute na seba kusy presne nadvazuju
    const beam = (G_, q, a, b, lo, hi, c) => {
      const n = q.length;
      if (n < 2) return;
      const P = [],
        N = [],
        I = [],
        pt = (p, o, y) => [p.x + p.nx * o, p.y + y, p.z + p.nz * o],
        E = [
          [a, hi, b, hi, 0, 1],
          [b, hi, b, lo, 1, 0],
          [b, lo, a, lo, 0, -1],
          [a, lo, a, hi, -1, 0],
        ];
      for (const [o0, y0, o1, y1, s, u] of E)
        for (let i = 0; i < n; i++) {
          const k = P.length / 3;
          P.push(...pt(q[i], o0, y0), ...pt(q[i], o1, y1));
          for (let e = 0; e < 2; e++) N.push(q[i].nx * s, u, q[i].nz * s);
          if (i + 1 < n) I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
        }
      for (const [p, r, s] of [
        [q[0], q[1], 1],
        [q[n - 1], q[n - 2], -1],
      ]) {
        const k = P.length / 3,
          x = p.x - r.x,
          z = p.z - r.z,
          l = Math.hypot(x, z) || 1;
        P.push(...pt(p, a, lo), ...pt(p, b, lo), ...pt(p, a, hi), ...pt(p, b, hi));
        for (let e = 0; e < 4; e++) N.push(x / l, 0, z / l);
        if (s > 0) I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
        else I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
      g.setIndex(I);
      G_.push(col(g, c));
    };
    // obrubnik mosta a na nom rurkove zabradlie so stlpikmi, vzdy aj na oboch koncoch
    const side = (G_, q, th, c) => {
      beam(G_, q, -0.16, 0.16, -0.05 - th * 0.6, 0.25, CON);
      beam(G_, q, -0.025, 0.025, 1.02, 1.08, c);
      beam(G_, q, -0.02, 0.02, 0.63, 0.67, c);
      let L = 0;
      for (let i = 1; i < q.length; i++) L += Math.hypot(q[i].x - q[i - 1].x, q[i].z - q[i - 1].z);
      const n = Math.max(1, Math.round(L / 2.4));
      let i = 1,
        u = 0;
      for (let k = 0; k <= n; k++) {
        const s = Math.max(0.04, Math.min(L - 0.04, (L * k) / n));
        let l = Math.hypot(q[i].x - q[i - 1].x, q[i].z - q[i - 1].z);
        while (u + l < s && i < q.length - 1) {
          u += l;
          i++;
          l = Math.hypot(q[i].x - q[i - 1].x, q[i].z - q[i - 1].z);
        }
        const a = q[i - 1],
          b = q[i],
          t = Math.min(1, (s - u) / (l || 1)),
          g = box(0.055, 0.98, 0.055, 0, 0.57, 0, c);
        g.rotateY(Math.atan2(b.x - a.x, b.z - a.z));
        g.translate(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
        G_.push(g);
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
      // doska sa kresli len mimo inych ciest, aby jej hrana netrcala do krizovatky
      let q = [];
      for (const p of [...r.ax, null]) {
        if (p && !p.in) {
          q.push(p);
          continue;
        }
        // na rovnom useku stacia krajne body
        beam(G_, q.filter((e, i) => !i || i === q.length - 1 || e.v), -r.w / 2 - 0.45, r.w / 2 + 0.45, -0.05 - th, -0.05, DRK);
        q = [];
      }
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
      const q = y.map((v, i) => {
        const a = Math.max(0, i - 1),
          b = Math.min(y.length - 1, i + 1),
          x = p[b * 2] - p[a * 2],
          z = p[b * 2 + 1] - p[a * 2 + 1],
          l = Math.hypot(x, z) || 1;
        return { x: p[i * 2], z: p[i * 2 + 1], y: v - 270, nx: -z / l, nz: x / l };
      });
      beam(G_, q, -2.45, 2.45, -0.85, -0.05, DRK);
      for (const s of [-1, 1])
        side(G_, q.map((e) => ({ ...e, x: e.x + e.nx * 2.3 * s, z: e.z + e.nz * 2.3 * s })), 0.8, ST);
      for (let i = 0; i + 1 < y.length; i++) {
        const dx = p[i * 2 + 2] - p[i * 2],
          dz = p[i * 2 + 3] - p[i * 2 + 1];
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
      }
    }
    // male dedinske mosty maju hrdzavohnede rurky, velke modrosive
    for (const { r, p } of w.brl)
      side(at(r.p[0], r.p[1]), p, r.len < 9 ? 0.4 : r.len < 26 ? 0.65 : 0.95, r.len < 14 && r.c > 4 ? 0x6d4a37 : ST);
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
  // plot a brana vymodelovane podla skutocneho miesta: stlpy, mur po usekoch a kovana vypln
  nice(f, ax, az, bx, bz, l, V, I) {
    const w = this.w,
      ux = (bx - ax) / l,
      uz = (bz - az) / l,
      at = (s) => [ax + ux * s, az + uz * s],
      box = (s, hl, hw, y0, y1, k, o = 0) => {
        const c = at(s),
          P = [
            [-hl, -hw],
            [hl, -hw],
            [hl, hw],
            [-hl, hw],
          ].map(([a, b]) => [
            c[0] + ux * a - uz * (b + o),
            c[1] + uz * a + ux * (b + o),
          ]),
          N = [
            [uz, -ux],
            [ux, uz],
            [-uz, ux],
            [-ux, -uz],
          ];
        for (let i = 0; i < 4; i++) {
          const a = P[i],
            b = P[(i + 1) & 3],
            n = N[i],
            m = i & 1 ? hw * 2 : hl * 2,
            u = s + i * 1.7,
            v = V(a[0], y0, a[1], n[0], 0.15, n[1], u, 0, k);
          V(b[0], y0, b[1], n[0], 0.15, n[1], u + m, 0, k);
          V(a[0], y1, a[1], n[0], 0.15, n[1], u, y1 - y0, k);
          V(b[0], y1, b[1], n[0], 0.15, n[1], u + m, y1 - y0, k);
          I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
        }
        const v = V(P[0][0], y1, P[0][1], 0, 1, 0, 0, 0, k);
        V(P[1][0], y1, P[1][1], 0, 1, 0, hl * 2, 0, k);
        V(P[2][0], y1, P[2][1], 0, 1, 0, hl * 2, hw * 2, k);
        V(P[3][0], y1, P[3][1], 0, 1, 0, 0, hw * 2, k);
        I.push(v, v + 1, v + 2, v, v + 2, v + 3);
      },
      bars = (s0, s1, y0, y1, k) => {
        const a = at(s0),
          b = at(s1),
          n = [-uz * 0.8, 0.6, ux * 0.8],
          v = V(a[0], y0, a[1], ...n, s0, 0.3, k);
        V(b[0], y0, b[1], ...n, s1, 0.3, k);
        V(a[0], y1, a[1], ...n, s0, 0.3 + y1 - y0, k);
        V(b[0], y1, b[1], ...n, s1, 0.3 + y1 - y0, k);
        I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
      },
      g = (s) => w.top(...at(s));
    if (f.k === 13) {
      // tuje: rad uzkych kuzelov
      const n = Math.max(1, Math.round(l / 1.15));
      for (let i = 0; i <= n; i++) {
        const [x, z] = at((l * i) / n),
          y = w.top(x, z) - 0.1,
          q = Math.abs(Math.sin(x * 12.9 + z * 78.2)),
          H = 2.7 + q * 0.7,
          R = 0.55 + q * 0.12;
        const ring = [
          [0, 0.75],
          [0.18, 1],
          [0.55, 0.72],
          [0.85, 0.34],
          [1, 0.02],
        ];
        for (let r = 0; r + 1 < ring.length; r++)
          for (let k = 0; k < 7; k++) {
            const a0 = (k / 7) * 6.2832 + q * 6,
              a1 = ((k + 1) / 7) * 6.2832 + q * 6,
              p = (a, t) => [
                x + Math.cos(a) * R * t[1],
                y + H * t[0],
                z + Math.sin(a) * R * t[1],
              ],
              A = [p(a0, ring[r]), p(a1, ring[r]), p(a0, ring[r + 1]), p(a1, ring[r + 1])];
            const v = [0, 1, 2, 3].map((e) => {
              const a = e & 1 ? a1 : a0;
              return V(...A[e], Math.cos(a), 0.35, Math.sin(a), i * 3.1 + a, (e > 1 ? ring[r + 1] : ring[r])[0] * 1.1, 2);
            });
            I.push(v[0], v[1], v[2], v[2], v[1], v[3]);
          }
      }
      return;
    }
    if (f.k === 8) {
      const n = Math.max(1, Math.round(l / 3.1)),
        d = l / n;
      for (let i = 0; i <= n; i++) {
        const y = g(i * d);
        box(i * d, 0.22, 0.22, y - 0.4, y + 1.62, 9);
        box(i * d, 0.27, 0.27, y + 1.62, y + 1.7, 14);
        if (i === n) break;
        const y0 = Math.max(y, g((i + 1) * d)) + 0.62,
          m = (i + 0.5) * d;
        box(m, d / 2 - 0.22, 0.15, Math.min(y, g((i + 1) * d)) - 0.4, y0, 9);
        box(m, d / 2 - 0.22, 0.19, y0, y0 + 0.06, 14);
        bars(i * d + 0.22, (i + 1) * d - 0.22, y0 + 0.1, y0 + 0.82, 6);
        box(m, d / 2 - 0.22, 0.015, y0 + 0.15, y0 + 0.18, 8);
        box(m, d / 2 - 0.22, 0.015, y0 + 0.72, y0 + 0.75, 8);
      }
      return;
    }
    if (f.k === 14) {
      // stlpiky a nizky mur z lomoveho kamena, medzi nimi tmave vodorovne dosky
      const n = Math.max(1, Math.round(l / 2.5)),
        d = l / n;
      for (let i = 0; i <= n; i++) {
        const y = g(i * d);
        box(i * d, 0.21, 0.21, y - 0.4, y + f.h, 15);
        box(i * d, 0.26, 0.26, y + f.h, y + f.h + 0.07, 14);
        if (i === n) break;
        const a = g(i * d),
          b = g((i + 1) * d),
          m = (i + 0.5) * d,
          y0 = Math.max(a, b) + 0.34,
          e = Math.floor((Math.min(a, b) + f.h - y0) / 0.21);
        box(m, d / 2 - 0.2, 0.14, Math.min(a, b) - 0.4, y0, 15);
        for (let k = 0; k < e; k++)
          box(m, d / 2 - 0.2, 0.016, y0 + 0.06 + k * 0.21, y0 + 0.23 + k * 0.21, 16);
      }
      return;
    }
    if (f.k === 16) {
      // betonove panely s reliefom kamena zasunute medzi stlpiky, po svahu odstupnovane
      const n = Math.max(1, Math.round(l / 2.1)),
        d = l / n;
      for (let i = 0; i <= n; i++) {
        const y = g(i * d),
          hi = Math.max(i ? g((i - 1) * d) : y, y, i < n ? g((i + 1) * d) : y);
        box(i * d, 0.075, 0.075, y - 0.4, hi + f.h + 0.05, 14);
        if (i === n) break;
        const b = g((i + 1) * d);
        box((i + 0.5) * d, d / 2 - 0.07, 0.03, Math.min(y, b) - 0.3, Math.max(y, b) + f.h, 17);
      }
      return;
    }
    if (f.k === 17) {
      // rurkove zabradlie: kopiruje teren
      const n = Math.max(1, Math.round(l / 2.2));
      for (let i = 0; i <= n; i++) {
        const y = g((l * i) / n);
        box((l * i) / n, 0.028, 0.028, y - 0.3, y + f.h, 18);
        if (i === n) break;
        const [x0, z0] = at((l * i) / n),
          [x1, z1] = at((l * (i + 1)) / n),
          y1 = g((l * (i + 1)) / n);
        for (const h of [f.h - 0.03, f.h * 0.52])
          for (const [a, b] of [[0, 0.028], [0.028, 0]]) {
            const v = V(x0 - uz * a, y + h - b, z0 + ux * a, -uz, 0.7, ux, 0, 0, 18);
            V(x1 - uz * a, y1 + h - b, z1 + ux * a, -uz, 0.7, ux, 0, 0, 18);
            V(x0 + uz * a, y + h + b, z0 - ux * a, -uz, 0.7, ux, 0, 0, 18);
            V(x1 + uz * a, y1 + h + b, z1 - ux * a, -uz, 0.7, ux, 0, 0, 18);
            I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
          }
      }
      return;
    }
    // brany
    const y = Math.max(g(0), g(l / 2), g(l)),
      pk = f.k === 9 ? 9 : 11;
    if (f.k === 15) {
      // doskova brana (nad 2 m dvojkridlova) medzi kamennymi stlpmi
      for (const s of [0, l]) {
        box(s, 0.21, 0.21, g(s) - 0.4, y + f.h, 15);
        box(s, 0.26, 0.26, y + f.h, y + f.h + 0.07, 14);
      }
      for (const [a, b] of l > 2
        ? [[0.24, l / 2 - 0.02], [l / 2 + 0.02, l - 0.24]]
        : [[0.24, l - 0.24]]) {
        const m = (a + b) / 2,
          hl = (b - a) / 2;
        for (let k = 0; k < 7; k++) box(m, hl, 0.018, y + 0.1 + k * 0.2, y + 0.27 + k * 0.2, 16);
        for (const s of [a + 0.03, b - 0.03]) box(s, 0.03, 0.03, y + 0.06, y + 1.52, 8);
      }
      return;
    }
    for (const s of [0, l]) {
      const h = g(s);
      box(s, 0.3, 0.3, h - 0.4, y + 1.95, pk);
      box(s, 0.37, 0.37, y + 1.95, y + 2.05, 14);
    }
    if (f.k === 9) {
      bars(0.3, l - 0.3, y + 0.06, y + 1.52, 6);
      for (const q of [0.08, 0.42, 0.56, 1.42])
        box(l / 2, l / 2 - 0.3, 0.018, y + q, y + q + 0.045, 8);
      for (const s of [0.34, l / 2 - 0.05, l / 2 + 0.05, l - 0.34])
        box(s, 0.03, 0.03, y + 0.04, y + 1.66, 8);
    } else {
      const n = 8;
      for (let i = 0; i < n; i++) {
        const s = 0.3 + ((l - 0.6) * (i + 0.5)) / n;
        box(s, (l - 0.6) / n / 2, 0.03, y + 0.08, y + 1.35 + 0.4 * Math.sin((Math.PI * (i + 0.5)) / n), 8);
      }
    }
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
      if (f.k === 8 || f.k === 9 || f.k > 11) {
        this.nice(f, ax, az, bx, bz, l, V, I);
        continue;
      }
      const st = Math.max(1, Math.ceil(l / 4)),
        ht = f.k === 2 ? 1.5 : f.k === 3 ? 0.8 : f.h,
        th =
          f.k === 1 || f.k === 4 || f.k > 9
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
      if (k0 === 5 || k0 === 6) {
        // stlpiky a horna tyc, nech plot vyzera pevne aj zboku
        const r = k0 === 5 ? 0.028 : 0.035,
          c = k0 + 2,
          m = Math.max(1, Math.round(l / 2.5)),
          top = (x, z) => w.top(x, z) + ht;
        let q = null;
        for (let k = 0; k <= m; k++) {
          const x = ax + ((bx - ax) * k) / m,
            z = az + ((bz - az) * k) / m,
            y = w.top(x, z) - 0.2,
            t = top(x, z) + 0.05,
            e = [
              [r, r],
              [r, -r],
              [-r, -r],
              [-r, r],
            ];
          for (let s = 0; s < 4; s++) {
            const [a, b] = e[s],
              [d, g] = e[(s + 1) & 3],
              n0 = (a + d) / r / 2,
              n1 = (b + g) / r / 2,
              v = V(x + a, y, z + b, n0, 0.2, n1, 0, 0, c);
            V(x + d, y, z + g, n0, 0.2, n1, 0, 0, c);
            V(x + a, t, z + b, n0, 0.2, n1, 0, 0, c);
            V(x + d, t, z + g, n0, 0.2, n1, 0, 0, c);
            I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
          }
          const p = [x, t - 0.06, z];
          if (q)
            for (const [a, b] of [
              [0, 0.022],
              [0.022, 0],
            ]) {
              const v = V(q[0] - nx * a, q[1] - b, q[2] - nz * a, 0, 1, 0, 0, 0, c);
              V(p[0] - nx * a, p[1] - b, p[2] - nz * a, 0, 1, 0, 0, 0, c);
              V(q[0] + nx * a, q[1] + b, q[2] + nz * a, 0, 1, 0, 0, 0, c);
              V(p[0] + nx * a, p[1] + b, p[2] + nz * a, 0, 1, 0, 0, 0, c);
              I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
            }
          q = p;
        }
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
      o.visible = Math.hypot(o.position.x - c.x, o.position.z - c.z) < (o.userData.r || 420);
    furniture(this, c);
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
