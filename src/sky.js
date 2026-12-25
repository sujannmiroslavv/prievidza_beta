// Obloha, slnko, pocasie, hmla.
import * as THREE from "three";
import { G } from "./materials.js";
const C = (h) => new THREE.Color(h),
  mix = (a, b, t) => a.clone().lerp(b, t),
  ss = (a, b, x) => {
    x = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };
export const WEATHER = {
  clear: { n: "Jasno", cl: 0.38, fog: 0.000075, dim: 1, wet: 0, snow: 0 },
  cloudy: { n: "Zamračené", cl: 0.82, fog: 0.00014, dim: 0.5, wet: 0, snow: 0 },
  rain: { n: "Dážď", cl: 0.96, fog: 0.0004, dim: 0.3, wet: 1, snow: 0 },
  fog: { n: "Hmla", cl: 0.8, fog: 0.0042, dim: 0.42, wet: 0.35, snow: 0 },
  snow: { n: "Sneženie", cl: 0.92, fog: 0.0009, dim: 0.5, wet: 0, snow: 1 },
};
export class Sky {
  constructor(scene, r, q) {
    this.scene = scene;
    this.r = r;
    this.q = q;
    this.time = 15.2;
    this.speed = 0;
    this.weather = "clear";
    this.cur = { ...WEATHER.clear };
    this.sunDir = new THREE.Vector3();
    this.envKey = "";
    this.u = {
      sun: { value: new THREE.Vector3(0, 1, 0) },
      top: { value: C(0x2f6fb5) },
      hor: { value: C(0xbfd4e2) },
      sunC: { value: C(0xfff1d6) },
      cl: { value: 0.4 },
      uTime: G.uTime,
      night: { value: 0 },
      clC: { value: C(0xffffff) },
      clS: { value: C(0x8d9aa8) },
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      fog: false,
      vertexShader:
        "varying vec3 d;void main(){d=normalize(position);vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}",
      fragmentShader: `varying vec3 d;uniform vec3 sun,top,hor,sunC,clC,clS;uniform float cl,uTime,night;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.07+vec2(3.1,1.7);a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,1.-pow(1.-y,3.2));float sd=max(dot(v,sun),0.);c+=sunC*(pow(sd,900.)*9.+pow(sd,60.)*.28+pow(sd,7.)*.16)*(1.-cl*.75);
      if(night>.01){vec2 q=v.xz/(abs(v.y)+.25)*90.;float s=step(.9965,h(floor(q)))*smoothstep(.45,.1,length(fract(q)-.5));c+=s*night*(1.-cl)*step(0.,v.y)*.9;}
      if(v.y>.015){vec2 p=v.xz/(v.y+.12)*1.25+uTime*vec2(.0035,.0016);float f=fb(p),e=fb(p+sun.xz*.16);float a=smoothstep(1.-cl-.12,1.-cl+.24,f*1.15+.08);vec3 k=mix(clC,clS,clamp((e-f)*2.6+.42+cl*.25,0.,1.));k+=sunC*pow(sd,10.)*.35*(1.-a);c=mix(c,k,a*smoothstep(.015,.16,v.y)*.95);}
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 20), this.mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    scene.add(this.dome);
    scene.fog = new THREE.FogExp2(0xbfd4e2, 0.0001);
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x445533, 1);
    scene.add(this.sun, this.sun.target, this.hemi);
    this.shadow(q);
    const pn = 2600,
      pa = new Float32Array(pn * 3);
    for (let i = 0; i < pn * 3; i++) pa[i] = Math.random();
    const pg = new THREE.InstancedBufferGeometry();
    pg.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0],
        3,
      ),
    );
    pg.setIndex([0, 1, 2, 0, 2, 3]);
    pg.setAttribute("sd", new THREE.InstancedBufferAttribute(pa, 3));
    pg.instanceCount = pn;
    this.pu = {
      uTime: G.uTime,
      sn: { value: 0 },
      am: { value: 0 },
      li: { value: 1 },
    };
    this.fall = new THREE.Mesh(
      pg,
      new THREE.ShaderMaterial({
        uniforms: this.pu,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader:
          "attribute vec3 sd;uniform float uTime,sn,am;varying vec2 q;varying float a;void main(){vec3 b=vec3(26.,18.,26.);vec3 p=sd*b;p.y-=uTime*mix(17.,1.7,sn)*(.8+.4*sd.x);p.xz+=sn*vec2(sin(uTime*.9+sd.y*40.),cos(uTime*.7+sd.x*40.))*.5;p=mod(p-cameraPosition,b)-b*.5+cameraPosition;vec3 f=normalize(cameraPosition-p),r=normalize(cross(vec3(0.,1.,0.),f));vec3 u=mix(vec3(0.,1.,0.),cross(f,r),sn);p+=r*position.x*mix(.012,.055,sn)+u*position.y*mix(.55,.055,sn);q=vec2(position.x*2.,position.y*2.-1.);a=step(sd.z,am)*smoothstep(13.,6.,distance(p,cameraPosition))*smoothstep(.4,1.4,distance(p,cameraPosition));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}",
        fragmentShader:
          "uniform float sn,li;varying vec2 q;varying float a;void main(){float d=mix(1.-abs(q.x),smoothstep(1.,.35,length(q)),sn);gl_FragColor=vec4(vec3(mix(.7,.95,sn)*li),d*a*mix(.3,.9,sn));}",
      }),
    );
    this.fall.frustumCulled = false;
    this.fall.renderOrder = 5;
    scene.add(this.fall);
    this.pm = new THREE.PMREMGenerator(r);
    this.envS = new THREE.Scene();
    const ed = this.dome.clone();
    this.envS.add(ed);
    const gr = new THREE.Mesh(
      new THREE.CircleGeometry(90, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x4a5340 }),
    );
    gr.position.y = -3;
    this.envS.add(gr);
    this.gr = gr;
  }
  shadow(q) {
    const s = this.sun;
    s.castShadow = !!q.shadow;
    if (!q.shadow) return;
    s.shadow.map?.dispose();
    s.shadow.map = null;
    s.shadow.mapSize.set(q.shadow, q.shadow);
    const c = s.shadow.camera,
      R = q.shadowR;
    c.left = c.bottom = -R;
    c.right = c.top = R;
    c.near = 1;
    c.far = 700;
    c.updateProjectionMatrix();
    s.shadow.bias = -0.00009;
    s.shadow.normalBias = (0.09 * R) / 70;
  }
  update(dt, cam, focus) {
    this.time = (this.time + (dt * this.speed) / 3600 + 24) % 24;
    const W = WEATHER[this.weather],
      k = Math.min(1, dt * 0.5);
    for (const p of ["cl", "fog", "dim", "wet", "snow"])
      this.cur[p] += (W[p] - this.cur[p]) * (this.instant ? 1 : k);
    this.instant = false;
    const c = this.cur;
    const a = ((this.time - 6) / 12) * Math.PI,
      el = Math.sin(a) * 0.98,
      az = Math.cos(a);
    this.sunDir.set(az, el, 0.62).normalize();
    const e = this.sunDir.y,
      day = ss(-0.09, 0.16, e),
      gold = ss(-0.12, 0.04, e) * (1 - ss(0.08, 0.4, e)),
      night = 1 - ss(-0.14, 0.05, e),
      u = this.u,
      gr = ss(0.45, 0.95, c.cl);
    let top = mix(C(0x05080f), C(0x2b68ad), day),
      hor = mix(C(0x0c131d), C(0xb4cfe2), day);
    hor = mix(hor, C(0xf0a468), gold * 0.75 * (1 - gr));
    top = mix(top, C(0x47628c), gold * 0.5);
    const gy = mix(C(0x0b0f14), C(0x9aa6ae), day);
    top = mix(top, gy.clone().multiplyScalar(0.82), gr * 0.9);
    hor = mix(hor, gy, gr * 0.85);
    u.top.value.copy(top);
    u.hor.value.copy(hor);
    u.cl.value = c.cl;
    u.night.value = night;
    u.sunC.value.copy(mix(C(0xfff0d8), C(0xff9a4a), gold)).multiplyScalar(day);
    u.clC.value.copy(
      mix(mix(C(0x141a22), C(0xffffff), day), C(0xffc79a), gold * 0.7),
    );
    u.clS.value.copy(mix(C(0x080b10), C(0x7d8a99), day));
    const moon = e < -0.04;
    u.sun.value.copy(this.sunDir);
    this.scene.fog.color.copy(hor).lerp(top, 0.12);
    this.scene.fog.density = c.fog;
    const L = moon
      ? this.sunDir
          .clone()
          .multiplyScalar(-1)
          .setY(Math.abs(e) + 0.3)
          .normalize()
      : this.sunDir;
    this.sun.color.copy(
      moon ? C(0x8fa9d8) : mix(C(0xfff3e0), C(0xff9c55), gold),
    );
    this.sun.intensity = moon ? 0.28 * c.dim : 3.5 * ss(-0.03, 0.22, e) * c.dim;
    this.hemi.color.copy(mix(hor, C(0xffffff), 0.3));
    this.hemi.groundColor.set(0x5a5a45);
    this.hemi.intensity = 0.16 + 1.05 * day * (0.75 + 0.25 * c.dim);
    this.night = night;
    G.uNight.value = night;
    G.uWet.value = c.wet;
    G.uSnow.value = Math.max(0, c.snow);
    {
      const s = c.snow > 0.4 && this.weather === "snow" ? 1 : 0,
        a = s ? c.snow : this.weather === "rain" ? c.wet : 0;
      this.pu.sn.value = s;
      this.pu.am.value = a;
      this.pu.li.value = 0.18 + 0.82 * day;
      this.fall.visible = a > 0.05;
    }
    this.gr.material.color.set(0x4a5340).multiplyScalar(0.08 + day * 0.9);
    if (this.sun.castShadow) {
      const R = this.q.shadowR,
        t = (2 * R) / this.q.shadow,
        s = this.sun,
        m = (this._m ||= new THREE.Matrix4()),
        q = (this._q ||= new THREE.Vector3());
      m.lookAt(L, q.set(0, 0, 0), THREE.Object3D.DEFAULT_UP);
      const inv = m.clone().invert();
      q.copy(focus).applyMatrix4(inv);
      q.x = Math.round(q.x / t) * t;
      q.y = Math.round(q.y / t) * t;
      q.applyMatrix4(m);
      s.target.position.copy(q);
      s.position.copy(q).addScaledVector(L, 330);
      s.target.updateMatrixWorld();
    } else {
      this.sun.target.position.copy(focus);
      this.sun.position.copy(focus).addScaledVector(L, 330);
      this.sun.target.updateMatrixWorld();
    }
    const kE = `${Math.round(e * 14)}|${this.weather}|${Math.round(c.cl * 5)}`;
    if (kE !== this.envKey) {
      this.envKey = kE;
      const o = this.env;
      this.env = this.pm.fromScene(this.envS, 0, 0.1, 200, { size: 64 });
      this.scene.environment = this.env.texture;
      o?.dispose();
    }
    this.scene.environmentIntensity = 0.42 + 0.3 * day;
  }
}
