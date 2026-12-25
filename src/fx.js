// Prach, hlina a dym od kolies.
import * as THREE from "three";
const N = 140;
export class Dust {
  constructor(scene) {
    this.i = 0;
    this.acc = 0;
    this.P = new Float32Array(N * 3);
    this.D = new Float32Array(N * 2);
    this.C = new Float32Array(N * 3);
    this.v = new Float32Array(N * 3);
    this.t = new Float32Array(N).fill(9);
    this.s = new Float32Array(N);
    const g = (this.g = new THREE.BufferGeometry());
    g.setAttribute(
      "position",
      new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage),
    );
    g.setAttribute(
      "aD",
      new THREE.BufferAttribute(this.D, 2).setUsage(THREE.DynamicDrawUsage),
    );
    g.setAttribute(
      "aC",
      new THREE.BufferAttribute(this.C, 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.u = { uS: { value: 900 }, uL: { value: 1 } };
    this.m = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        vertexShader:
          "attribute vec2 aD;attribute vec3 aC;varying vec3 vC;varying float vA;uniform float uS;void main(){vC=aC;vA=aD.y;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(420.,aD.x*uS/max(.4,-m.z));if(aD.y<=0.)gl_Position=vec4(2.,2.,2.,1.);}",
        fragmentShader:
          "varying vec3 vC;varying float vA;uniform float uL;void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);if(d>1.)discard;gl_FragColor=vec4(vC*uL*(1.05-.25*p.y),vA*(1.-d)*(1.-d));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
      }),
    );
    this.m.frustumCulled = false;
    this.m.renderOrder = 5;
    scene.add(this.m);
  }
  emit(x, y, z, vx, vy, vz, s, c) {
    const i = (this.i = (this.i + 1) % N);
    this.P.set([x, y, z], i * 3);
    this.v.set([vx, vy, vz], i * 3);
    this.C.set(c, i * 3);
    this.t[i] = 0;
    this.s[i] = s;
  }
  // stopa za vozidlom: pozicia kolesa, rychlost, povrch, preklz
  wheel(dt, x, y, z, dx, dz, v, sf, slip) {
    const K = {
        2: [0.42, 0.36, 0.28],
        3: [0.2, 0.19, 0.1],
        4: [0.2, 0.15, 0.1],
        5: [0.62, 0.7, 0.76],
        6: [0.42, 0.33, 0.23],
      }[sf],
      q = K
        ? Math.min(1, Math.max(0, (Math.abs(v) - 3) / 14)) + slip * 0.6
        : slip > 0.3
          ? slip
          : 0;
    if (q <= 0.05) return;
    this.acc += dt * 34 * Math.min(1.2, q);
    const r = () => Math.random() - 0.5;
    while (this.acc > 1) {
      this.acc--;
      this.emit(
        x + r() * 0.3,
        y + 0.1,
        z + r() * 0.3,
        dx * v * 0.12 + r() * 1.4,
        0.7 + Math.random() * 1.5,
        dz * v * 0.12 + r() * 1.4,
        K ? 0.5 : 0.7,
        K || [0.72, 0.72, 0.74],
      );
    }
  }
  update(dt, night, h) {
    this.u.uS.value = h;
    this.u.uL.value = 1 - 0.88 * night;
    let a = 0;
    for (let i = 0; i < N; i++) {
      if (this.t[i] > 1.4) {
        this.D[i * 2 + 1] = 0;
        continue;
      }
      a++;
      this.t[i] += dt;
      const t = this.t[i],
        k = i * 3;
      this.v[k + 1] -= 1.1 * dt;
      for (let c = 0; c < 3; c++) this.P[k + c] += this.v[k + c] * dt;
      this.D[i * 2] = this.s[i] * (0.5 + t * 2.1);
      this.D[i * 2 + 1] = 0.42 * Math.max(0, 1 - t / 1.4);
    }
    this.m.visible = a > 0;
    if (a || this.was)
      for (const n of ["position", "aD", "aC"])
        this.g.attributes[n].needsUpdate = true;
    this.was = a;
  }
}
