// 3D postava: nacitanie, animacie, jazda na bicykli a v aute.
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
const LM = new THREE.LoadingManager();
LM.setURLModifier((u) =>
  /\/none\//.test(u)
    ? "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
    : u,
);
const L = new FBXLoader(LM),
  T = new THREE.TextureLoader(),
  DEF = {
    m: [
      "Male_Adult_01",
      "m002",
      ["m_walk_neutral", "m_run_neutral", "m_run_fast_01"],
    ],
    f: [
      "Female_Adult_01",
      "f001",
      ["f_walk_neutral", "f_run_neutral", "f_run_fast_01"],
    ],
  },
  cache = {},
  V = () => new THREE.Vector3(),
  Q = () => new THREE.Quaternion();
const quiet = (f) => {
  const w = console.warn;
  console.warn = () => {};
  try {
    return f();
  } finally {
    console.warn = w;
  }
};
async function base(sex) {
  const [file, id, an] = DEF[sex],
    get = (f) =>
      fetch("/char/" + f + ".fbx")
        .then((r) => r.arrayBuffer())
        .then((b) => quiet(() => L.parse(b, "/char/none/"))),
    [o, ...cl] = await Promise.all([get(file), ...an.map(get)]);
  const t = (n, s, e = "jpg") => {
      const x = T.load(`/char/${id}_${n}.${e}`);
      if (s) x.colorSpace = THREE.SRGBColorSpace;
      x.anisotropy = 4;
      x.wrapS = x.wrapT = THREE.RepeatWrapping;
      return x;
    },
    mats = {
      body: new THREE.MeshStandardMaterial({
        map: t("body_color", 1),
        normalMap: t("body_normal"),
        roughness: 0.82,
      }),
      head: new THREE.MeshStandardMaterial({
        map: t("head_color", 1),
        normalMap: t("head_normal"),
        roughness: 0.62,
      }),
      opacity: new THREE.MeshStandardMaterial({
        map: t("opacity_color", 1, "png"),
        roughness: 0.7,
        alphaTest: 0.35,
        side: THREE.DoubleSide,
      }),
    };
  o.traverse((m) => {
    if (m.isMesh) {
      const f = (a) =>
        mats[
          /head/.test(a.name)
            ? "head"
            : /opacity/.test(a.name)
              ? "opacity"
              : "body"
        ];
      m.material = Array.isArray(m.material)
        ? m.material.map(f)
        : f(m.material);
      m.castShadow = true;
      m.frustumCulled = false;
    }
  });
  o.scale.setScalar(0.01);
  const clips = cl.map((c, i) => {
    const a = c.animations[0];
    let speed = 1;
    const tr = [];
    for (const k of a.tracks) {
      if (/scale$/.test(k.name) || /Footsteps|Finger.*position/.test(k.name))
        continue;
      const root = /^Bip01\.position$/.test(k.name);
      if (/position$/.test(k.name) && !root) continue;
      if (root) {
        const v = k.values,
          n = k.times.length,
          D = v[(n - 1) * 3 + 2] - v[2],
          z0 = v[2];
        speed = Math.abs(D) / a.duration / 100;
        for (let j = 0; j < n; j++) {
          v[j * 3 + 2] -= z0 + (D * k.times[j]) / k.times[n - 1];
        }
      }
      tr.push(k);
    }
    return { clip: new THREE.AnimationClip(an[i], a.duration, tr), speed };
  });
  // pokojovy postoj = priemer kroku
  const idle = [];
  for (const k of clips[0].clip.tracks) {
    const s = k.getValueSize(),
      n = k.times.length,
      v = new Float32Array(s);
    for (let j = 0; j < n; j++) {
      let sg = 1;
      if (s === 4) {
        let d = 0;
        for (let c = 0; c < 4; c++) d += k.values[j * 4 + c] * k.values[c];
        sg = d < 0 ? -1 : 1;
      }
      for (let c = 0; c < s; c++) v[c] += (sg * k.values[j * s + c]) / n;
    }
    if (s === 4) {
      const l = Math.hypot(...v);
      for (let c = 0; c < 4; c++) v[c] /= l;
    }
    if (/^Bip01\.position/.test(k.name)) v[1] += 1.5;
    idle.push(new k.constructor(k.name, [0, 1], [...v, ...v]));
  }
  return { o, clips, idle: new THREE.AnimationClip("idle", 1, idle), mats };
}
export class Person {
  static async load(sex = "m") {
    return new Person(await (cache[sex] ||= base(sex)));
  }
  constructor(b) {
    this.root = new THREE.Group();
    this.o = clone(b.o);
    this.root.add(this.o);
    this.b = {};
    this.o.traverse((o) => {
      if (o.isBone) this.b[o.name.replace("Bip01_", "")] = o;
    });
    this.mx = new THREE.AnimationMixer(this.o);
    this.a = [b.idle, ...b.clips.map((c) => c.clip)].map((c) => {
      const a = this.mx.clipAction(c);
      a.play();
      a.setEffectiveWeight(0);
      return a;
    });
    this.sp = [0, ...b.clips.map((c) => c.speed)];
    this.w = [1, 0, 0, 0];
    this.ph = 0;
    this.t = Math.random() * 9;
    this.mats = b.mats;
  }
  tint(hex) {
    const c = new THREE.Color(hex);
    this.o.traverse((m) => {
      if (m.isMesh) {
        const f = (a) => {
          if (a !== this.mats.body) return a;
          const k = a.clone();
          k.color.copy(c);
          return k;
        };
        m.material = Array.isArray(m.material)
          ? m.material.map(f)
          : f(m.material);
      }
    });
    return this;
  }
  move(speed, dt, air = false) {
    // plynule miesanie podla rychlosti
    const s = this.sp,
      W = [0, 0, 0, 0];
    if (speed < 0.08) W[0] = 1;
    else if (speed < s[1]) {
      const t = Math.min(1, (speed / s[1]) * 1.6);
      W[1] = t;
      W[0] = 1 - t;
    } else if (speed < s[2]) {
      const t = (speed - s[1]) / (s[2] - s[1]);
      W[2] = t;
      W[1] = 1 - t;
    } else {
      const t = Math.min(1, (speed - s[2]) / (s[3] - s[2]));
      W[3] = t;
      W[2] = 1 - t;
    }
    let stride = 0,
      sw = 0;
    const k = 1 - Math.exp(-dt * 10);
    for (let i = 0; i < 4; i++) {
      this.w[i] += (W[i] - this.w[i]) * k;
      if (i) {
        stride += this.w[i] * s[i] * this.a[i].getClip().duration;
        sw += this.w[i];
      }
    }
    this.rest_();
    if (sw > 0.02 && !air)
      this.ph = (this.ph + (speed * dt) / (stride / sw)) % 1;
    for (let i = 0; i < 4; i++) {
      this.a[i].setEffectiveWeight(this.w[i]);
      if (i)
        this.a[i].time = (air ? 0.3 : this.ph) * this.a[i].getClip().duration;
    }
    this.mx.update(0);
    this.t += dt;
    for (const [n, ax, v] of [
      ["Spine1", "rotateZ", Math.sin(this.t * 1.7) * 0.03 * this.w[0]],
      ["Head", "rotateX", Math.sin(this.t * 0.43) * 0.16 * this.w[0]],
    ]) {
      const b = this.b[n],
        K = ((this.kp ||= {})[n] ||= { q: Q(), l: Q().set(9, 0, 0, 0) });
      if (!b) continue;
      if (b.quaternion.equals(K.l)) b.quaternion.copy(K.q);
      else K.q.copy(b.quaternion);
      b[ax](v);
      K.l.copy(b.quaternion);
    }
    this.step = this.ph;
  }
  aim(b, c, target) {
    b.updateWorldMatrix(true, true);
    const p = b.getWorldPosition(V()),
      d = c.getWorldPosition(V()).sub(p).normalize(),
      w = target.clone().sub(p).normalize(),
      q = Q().setFromUnitVectors(d, w),
      bw = b.getWorldQuaternion(Q()),
      pi = b.parent.getWorldQuaternion(Q()).invert();
    b.quaternion.copy(pi.multiply(q.multiply(bw)));
    b.updateWorldMatrix(false, true);
  }
  ik(a, m, e, target, pole) {
    a.updateWorldMatrix(true, true);
    const A = a.getWorldPosition(V()),
      M = m.getWorldPosition(V()),
      E = e.getWorldPosition(V()),
      l1 = A.distanceTo(M),
      l2 = M.distanceTo(E),
      D = target.clone().sub(A),
      d = Math.min(D.length(), (l1 + l2) * 0.998);
    D.normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
      h = Math.sqrt(Math.max(0, l1 * l1 - x * x)),
      n = pole.clone().addScaledVector(D, -pole.dot(D)).normalize();
    this.aim(a, m, A.clone().addScaledVector(D, x).addScaledVector(n, h));
    this.aim(m, e, A.addScaledVector(D, d));
  }
  // mixer zapisuje kost len pri zmene hodnoty, preto sa zakladny postoj uklada a vracia rucne
  rest_() {
    if (!this.sat) return;
    for (const [k, q, p] of this.idle) {
      k.quaternion.copy(q);
      k.position.copy(p);
    }
    this.sat = false;
  }
  // sed: body v suradniciach rodica (root)
  sit(o, dt) {
    if (!this.sat) {
      this.w = [1, 0, 0, 0];
      for (let i = 0; i < 4; i++) this.a[i].setEffectiveWeight(this.w[i]);
      if (this.kp)
        for (const n in this.kp) {
          const K = this.kp[n];
          if (this.b[n].quaternion.equals(K.l)) this.b[n].quaternion.copy(K.q);
        }
      this.mx.update(0);
      this.idle ||= Object.values(this.b).map((k) => [
        k,
        k.quaternion.clone(),
        k.position.clone(),
      ]);
      this.sat = true;
    }
    for (const [k, q, p] of this.idle) {
      k.quaternion.copy(q);
      k.position.copy(p);
    }
    const b = this.b;
    this.root.updateWorldMatrix(true, true);
    const W = (v) => this.root.localToWorld(V().fromArray(v)),
      hip = b.Pelvis.getWorldPosition(V()),
      want = W(o.hip);
    const bp = this.b.Bip01 || b.Pelvis.parent;
    const inv = bp.parent.worldToLocal(
      bp.getWorldPosition(V()).add(want.sub(hip)),
    );
    bp.position.copy(inv);
    bp.updateWorldMatrix(true, true);
    const ax = V()
        .set(1, 0, 0)
        .applyQuaternion(this.root.getWorldQuaternion(Q())),
      rot = (n, an) => {
        const k = b[n];
        if (!k) return;
        const bw = k.getWorldQuaternion(Q()),
          pi = k.parent.getWorldQuaternion(Q()).invert();
        k.quaternion.copy(
          pi.multiply(Q().setFromAxisAngle(ax, an).multiply(bw)),
        );
        k.updateWorldMatrix(false, true);
      };
    rot("Spine", o.lean * 0.5);
    rot("Spine1", o.lean * 0.5);
    rot("Neck", -o.lean * 0.55);
    const f = V()
        .set(0, 0, 1)
        .applyQuaternion(this.root.getWorldQuaternion(Q())),
      up = V().set(0, 1, 0),
      dn = V().set(0, -1, 0);
    for (const [s, i] of [
      ["L", 0],
      ["R", 1],
    ]) {
      this.ik(
        b[s + "_Thigh"],
        b[s + "_Calf"],
        b[s + "_Foot"],
        W(o.feet[i]),
        f.clone().addScaledVector(up, 0.6),
      );
      this.ik(
        b[s + "_UpperArm"],
        b[s + "_Forearm"],
        b[s + "_Hand"],
        W(o.hands[i]),
        dn
          .clone()
          .addScaledVector(f, -0.4)
          .addScaledVector(ax, (i ? -1 : 1) * (o.elbow || 0.15)),
      );
      const h = b[s + "_Hand"];
      if (h && o.grip) {
        const T = W(o.grip[i]);
        let c =
          h.children.find((k) => /Finger1$/.test(k.name)) ||
          h.children.find((k) => /Finger/.test(k.name));
        if (c) this.aim(h, c, T);
        for (const k of h.children)
          if (/Finger[1-4]$/.test(k.name)) {
            let q = k,
              n = 0;
            while (q && n < 3) {
              q.rotateZ((n ? 1.15 : 0.75) * (o.curl ?? 1));
              q = q.children.find((z) => z.isBone);
              n++;
            }
          }
      }
    }
  }
}
