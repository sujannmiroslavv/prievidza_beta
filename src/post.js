import * as THREE from "three";
import { G } from "./materials.js";
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  ToneMappingEffect,
  ToneMappingMode,
  SMAAEffect,
  SMAAPreset,
  VignetteEffect,
  HueSaturationEffect,
  BrightnessContrastEffect,
} from "postprocessing";
import { N8AOPostPass } from "n8ao";
// Uspornejsie kreslenie pre slabsie grafiky: scena ide priamo do vyhladeneho platna (MSAA) a jeden prechod ju
// bikubicky zvacsi na plne rozlisenie okna, zostri a dofarbi.
const UP = {
  vertexShader:
    "varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}",
  fragmentShader: `varying vec2 vU;uniform sampler2D tS;uniform vec2 uS;uniform float uC,uN;
  void main(){vec2 sp=vU*uS,t1=floor(sp-.5)+.5,f=sp-t1,f2=f*f,f3=f2*f;
    vec2 w0=uC*(2.*f2-f-f3),w1=1.+(uC-3.)*f2+(2.-uC)*f3,w2=uC*f+(3.-2.*uC)*f2+(uC-2.)*f3,w3=uC*(f3-f2),w12=w1+w2;
    vec2 a=(t1-1.)/uS,b=(t1+w2/w12)/uS,d=(t1+2.)/uS;
    vec4 c=vec4(texture2D(tS,b).rgb,1.)*w12.x*w12.y+vec4(texture2D(tS,vec2(b.x,a.y)).rgb,1.)*w12.x*w0.y+vec4(texture2D(tS,vec2(a.x,b.y)).rgb,1.)*w0.x*w12.y+vec4(texture2D(tS,vec2(d.x,b.y)).rgb,1.)*w3.x*w12.y+vec4(texture2D(tS,vec2(b.x,d.y)).rgb,1.)*w12.x*w3.y;
    ivec2 i=ivec2(t1),m=ivec2(uS)-1;vec3 p=texelFetch(tS,min(i,m),0).rgb,q=texelFetch(tS,min(i+ivec2(1,0),m),0).rgb,r=texelFetch(tS,min(i+ivec2(0,1),m),0).rgb,s=texelFetch(tS,min(i+1,m),0).rgb;
    vec3 lo=min(min(p,q),min(r,s)),hi=max(max(p,q),max(r,s)),e=(hi-lo)*.12+.004,o=clamp(c.rgb/c.a,lo-e,hi+e);
    float l=dot(o,vec3(.3,.59,.11));o=mix(vec3(l),o,1.07);o+=(o-.5)*.045*smoothstep(0.,.3,l);o=mix(o,pow(max(o,0.),vec3(.68))*.94,uN);vec2 v=vU-.5;o*=1.-smoothstep(.18,.62,dot(v,v))*.42;gl_FragColor=vec4(o,1.);}`,
};
export class Lean {
  // uN: v noci sa zosvetlia tiene

  constructor(r, scene, cam, q) {
    this.r = r;
    this.scene = scene;
    this.cam = cam;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.95;
    const t = (this.rt = new THREE.WebGLRenderTarget(4, 4, {
      samples: q.msaa || 0,
      generateMipmaps: false,
    }));
    t.texture.colorSpace = THREE.SRGBColorSpace;
    t.texture.internalFormat = "RGBA8";
    t.isXRRenderTarget = true; // material tak rovno zapise hotovu farbu
    this.m = new THREE.ShaderMaterial({
      ...UP,
      uniforms: {
        tS: { value: t.texture },
        uS: { value: new THREE.Vector2() },
        uC: { value: 0.72 },
        uN: G.uNight,
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.q2 = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m);
    this.q2.frustumCulled = false;
    this.s2 = new THREE.Scene();
    this.s2.matrixWorldAutoUpdate = false;
    this.s2.add(this.q2);
    this.c2 = new THREE.Camera();
    this.k = 1;
  }
  size(w, h, k = this.k) {
    this.k = k;
    const p = this.r.getPixelRatio(),
      W = Math.max(16, Math.round(w * p * k)),
      H = Math.max(16, Math.round(h * p * k));
    if (W !== this.rt.width || H !== this.rt.height) this.rt.setSize(W, H);
    this.m.uniforms.uS.value.set(W, H);
  }
  render() {
    const r = this.r;
    r.setRenderTarget(this.rt);
    r.render(this.scene, this.cam);
    r.setRenderTarget(null);
    const s = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.render(this.s2, this.c2);
    r.shadowMap.autoUpdate = s;
  }
}
export const makePost = (r, scene, cam, q) =>
  q.post > 1 ? new Post(r, scene, cam, q) : new Lean(r, scene, cam, q);
export class Post {
  constructor(r, scene, cam, q) {
    this.r = r;
    this.scene = scene;
    this.cam = cam;
    this.set(q);
  }
  set(q) {
    this.comp?.dispose();
    this.comp = null;
    this.q = q;
    if (!q.post) {
      this.r.toneMapping = THREE.ACESFilmicToneMapping;
      this.r.toneMappingExposure = 0.95;
      return;
    }
    this.r.toneMapping = THREE.NoToneMapping;
    const c = (this.comp = new EffectComposer(this.r, {
      frameBufferType: THREE.HalfFloatType,
      multisampling: 0,
    }));
    c.addPass(new RenderPass(this.scene, this.cam));
    if (q.ao) {
      const s = this.r.getSize(new THREE.Vector2()),
        n = new N8AOPostPass(this.scene, this.cam, s.x, s.y);
      n.configuration.aoRadius = 2.2;
      n.configuration.distanceFalloff = 1;
      n.configuration.intensity = 2.6;
      n.configuration.halfRes = true;
      n.setQualityMode("Low");
      c.addPass(n);
    }
    const bloom = new BloomEffect({
        mipmapBlur: true,
        luminanceThreshold: 1,
        luminanceSmoothing: 0.25,
        intensity: 0.34,
        levels: 5,
      }),
      tm = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    this.r.toneMappingExposure = 0.95;
    c.addPass(
      new EffectPass(
        this.cam,
        bloom,
        tm,
        new HueSaturationEffect({ saturation: 0.06 }),
        new BrightnessContrastEffect({ contrast: 0.05 }),
        new VignetteEffect({ offset: 0.3, darkness: 0.42 }),
      ),
    );
    c.addPass(
      new EffectPass(
        this.cam,
        new SMAAEffect({
          preset: q.post > 1 ? SMAAPreset.MEDIUM : SMAAPreset.LOW,
        }),
      ),
    );
  }
  size(w, h) {
    this.comp ? this.comp.setSize(w, h, false) : 0;
  }
  render(dt) {
    this.comp ? this.comp.render(dt) : this.r.render(this.scene, this.cam);
  }
}
