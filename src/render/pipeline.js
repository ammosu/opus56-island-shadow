// 渲染流程：天空 LUT → 陰影圖集 → HDR 主畫面（反向深度、MSAA）→ 雲 → AO/光束/bloom → 調色
import * as THREE from 'three';
import { U, fsMat, pass, rt, setRevZ, revZ, COMMON } from './glsl.js';
import { Sky } from './sky.js'; import { lerp, smooth } from '../core/noise.js';
import { TAA } from './taa.js'; import { DOF } from './dof.js';
const HEAD = COMMON.replace(/precision[^;]+;/g, '');
export const QUALITY = {
  high: { scale: 1, msaa: 4, shadow: 2048, grass: 1, bloom: 6, rays: 1 }, mid: { scale: .85, msaa: 4, shadow: 1024, grass: .55, bloom: 5, rays: 1 }, low: { scale: .7, msaa: 0, shadow: 1024, grass: .28, bloom: 4, rays: 0 },
};
export class Pipeline {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, reversedDepthBuffer: true, powerPreference: 'high-performance', stencil: false }); r.setPixelRatio(1); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.info.autoReset = false;
    setRevZ(r.capabilities.reversedDepthBuffer); this.sky = new Sky(r); this.q = QUALITY.high; this.casters = []; this.shScene = new THREE.Scene(); this.timers = {}; this.look = { sat: 1.04, vig: .22, bloom: .055, grain: .012, blur: 0, sharp: .35 }; this.frame = 0;
    // 可循環雜訊
    const nt = this.nt = rt(512, 512, { type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 16 });
    const NLIB = /* glsl */`uint P(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
      float H(ivec2 p,int per,uint s){p=((p%per)+per)%per;return float(P(uint(p.x)+P(uint(p.y)+P(s))))/4294967296.;}
      float G(vec2 p,int per,uint s){vec2 i=floor(p),f=p-i;ivec2 I=ivec2(i);vec2 u=f*f*f*(f*(f*6.-15.)+10.);
       #define K(a,b) dot(vec2(cos(6.2831*H(I+ivec2(a,b),per,s)),sin(6.2831*H(I+ivec2(a,b),per,s))),f-vec2(a,b))
       return mix(mix(K(0,0),K(1,0),u.x),mix(K(0,1),K(1,1),u.x),u.y);}
      float F(vec2 p,int per,uint s,int o){float a=1.,t=0.,n=0.;for(int i=0;i<o;i++){t+=a*G(p*float(per),per,s+uint(i));n+=a;a*=.55;per*=2;}return clamp(t/n*1.25+.5,0.,1.);}
      float W(vec2 p,int per,uint s){p*=float(per);vec2 i=floor(p),f=p-i;float d=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ivec2 q=ivec2(i)+ivec2(x,y);vec2 o=vec2(H(q,per,s),H(q,per,s+7u))+vec2(x,y)-f;d=min(d,dot(o,o));}return sqrt(d);}
      `; pass(r, fsMat(NLIB + `void main(){oC=vec4(F(vUv,5,11u,6),F(vUv,7,41u,6),1.-W(vUv,24,5u),F(vUv,48,91u,3));}`), nt); U.tN.value = nt.texture;
    const n2 = this.n2 = rt(256, 256, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); pass(r, fsMat(NLIB + `void main(){oC=vec4(F(vUv,5,211u,2),F(vUv,7,241u,3),F(vUv,11,271u,2),F(vUv,17,291u,2));}`), n2); U.tN2.value = n2.texture;
    // 陰影圖集 2x2
    this.makeShadow(2048);
    this.comp = fsMat(HEAD + /* glsl */`uniform sampler2D tS,tB,tR;uniform float uSharp,uExposure,uSat,uVig,uBloom,uGrain,uFrame,uFade,uAsp;uniform vec3 uSunS,uSh,uHi;uniform vec4 uGk;uniform vec2 uPx;uniform vec3 uPg;
      vec3 tone(vec3 x){ // Uchimura 曲線
       const float P=1.,a=1.06,m=.26,l=.32,c=1.26,b=0.;float l0=((P-m)*l)/a,S0=m+l0,S1=m+a*l0,C2=(a*P)/(P-S1),CP=-C2/P;vec3 w0=1.-smoothstep(0.,m,x),w2=step(m+l0,x),w1=1.-w0-w2;return (m*pow(x/m,vec3(c))+b)*w0+(m+a*(x-m))*w1+(P-(P-S1)*exp(CP*(x-S0)))*w2;}
      void main(){vec2 q=vUv-.5;vec3 c=texture(tS,vUv).rgb;
       /* TAA 會稍微變軟，補一點銳化；在壓縮過的亮度上做、並夾在鄰點範圍附近，亮邊才不會炸開 */if(uSharp>0.){vec3 a=texture(tS,vUv+vec2(uPx.x,0.)).rgb,b=texture(tS,vUv-vec2(uPx.x,0.)).rgb,d=texture(tS,vUv+vec2(0.,uPx.y)).rgb,e=texture(tS,vUv-vec2(0.,uPx.y)).rgb;float k=uExposure;vec4 l=vec4(dot(a,vec3(.33)),dot(b,vec3(.33)),dot(d,vec3(.33)),dot(e,vec3(.33)))*k;l/=1.+l;float L0=dot(c,vec3(.33))*k;float L1=L0/(1.+L0);float av=dot(l,vec4(.25)),lo=min(min(l.x,l.y),min(l.z,l.w)),hi=max(max(l.x,l.y),max(l.z,l.w));float L2=clamp(L1+(L1-av)*uSharp*2.,min(lo,L1)*.92,min(max(hi,L1)*1.05,.985));c*=(L2/(1.-L2))/max(L0,1e-5);}
       c=mix(c,texture(tB,vUv).rgb,uBloom);c+=texture(tR,vUv).rgb;
       c*=uExposure;c*=1.-uVig*smoothstep(.1,1.05,dot(q,q)*2.2);
       /* 草被低角度陽光照到會變成刺眼的芥末黃：黃色像素往綠推、去一點彩 */float mx=max(c.r,max(c.g,c.b)),yl=sat(min(c.r,c.g)-c.b>0.?(min(c.r,c.g)-c.b)/max(mx,1e-5):0.);c.r*=1.-yl*uGk.z;c.b+=yl*uGk.w*min(c.r,c.g);c*=1.-uPg.y*yl*smoothstep(.10,.38,mx);{/* 暗處的綠往藍推，亮的艙燈、螢火蟲不動 */float w=uPg.x*(1.-smoothstep(.10,.60,mx))*(1.-smoothstep(1.25,2.2,c.r/max(c.g,1e-5)));c.b=mix(c.b,max(c.b,c.g*mix(1.30,1.16,uPg.z)),w);c.r*=1.-w*mix(.08,.24,uPg.z);c.g*=1.-w*.06*(1.-uPg.z);}
       float L=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(L),c,uSat*uGk.x);L=max(L,1e-5);c*=pow(min(L,.9)/.18,uGk.y-1.);
       c*=mix(uSh,uHi,smoothstep(.015,.55,L));
       float pk=max(c.r,max(c.g,c.b));vec3 t=tone(max(c,0.));float tp=tone(vec3(pk)).x;vec3 hue=c/max(pk,1e-5)*tp;t=mix(t,hue,.35);t=mix(t,vec3(tp),smoothstep(.9,1.,tp)*.35);
       t=pow(clamp(t,0.,1.),vec3(1./2.2));float n=ign(gl_FragCoord.xy+uFrame*5.588)-.5;t+=n*uGrain*(1.-.6*min(L,1.))/* L 是 HDR，不夾住的話太陽圓盤上雜訊會被放大成黑白棋盤 */+(ign(gl_FragCoord.yx+uFrame*3.1)-.5)/255.;oC=vec4(t*uFade,1.);}`,
      { ...U, tS: { value: null }, tB: { value: null }, tR: { value: null }, uSharp: { value: 0 }, uSat: { value: 1 }, uVig: { value: .2 }, uBloom: { value: .05 }, uGrain: { value: .01 }, uFrame: { value: 0 }, uFade: { value: 1 }, uAsp: { value: 1 }, uSh: { value: new THREE.Vector3(1, 1, 1) }, uHi: { value: new THREE.Vector3(1, 1, 1) }, uGk: { value: new THREE.Vector4(1, 1, 0, 0) }, uPx: { value: new THREE.Vector2() }, uPg: { value: new THREE.Vector3() } });
    this.down = fsMat(/* glsl */`uniform sampler2D tS;uniform vec2 uPx;uniform float uFirst;vec3 S(vec2 o){vec3 c=texture(tS,vUv+o*uPx).rgb;return uFirst>.5?c/(1.+max(c.r,max(c.g,c.b))*.06):c;}
      void main(){vec3 a=S(vec2(-2,-2))+S(vec2(2,-2))+S(vec2(-2,2))+S(vec2(2,2)),b=S(vec2(-1,-1))+S(vec2(1,-1))+S(vec2(-1,1))+S(vec2(1,1)),c=S(vec2(0,-2))+S(vec2(0,2))+S(vec2(-2,0))+S(vec2(2,0)),d=S(vec2(0));oC=vec4(a*.03125+b*.125+c*.0625+d*.125,1.);}`, { tS: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.up = fsMat(/* glsl */`uniform sampler2D tS,tP;uniform vec2 uPx;uniform float uW;void main(){vec3 c=vec3(0);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)c+=texture(tS,vUv+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y)))/16.;oC=vec4(mix(texture(tP,vUv).rgb,c,uW),1.);}`, { tS: { value: null }, tP: { value: null }, uPx: { value: new THREE.Vector2() }, uW: { value: .6 } });
    // 光束：從太陽方向做放射狀取樣，只吃天空亮度
    this.rays = fsMat(/* glsl */`uniform sampler2D tS,tZ;uniform vec3 uSunS;uniform vec3 uCol;float D(vec2 u){float z=texture(tZ,u).r;
      #ifdef REVZ
      return z<=1e-7?1.:0.;
      #else
      return z>=1.?1.:0.;
      #endif
      }
      float ig(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){vec2 d=(uSunS.xy-vUv);float a=0.,w=1.,t=0.;vec2 s=d/28.*.9;vec2 u=vUv+s*ig(gl_FragCoord.xy);for(int i=0;i<28;i++){vec2 c=clamp(u,.001,.999);vec3 k=texture(tS,c).rgb;float l=min(dot(k,vec3(.3,.6,.1)),12.);a+=D(c)*l*w;t+=w;w*=.965;u+=s;}a/=t;float f=exp(-dot(d,d)*2.6);oC=vec4(uCol*a*f*uSunS.z,1.);}`, { tS: { value: null }, tZ: { value: null }, uSunS: { value: new THREE.Vector3() }, uCol: { value: new THREE.Vector3() } }, { defines: revZ() ? { REVZ: 1 } : {} });
    this.black = rt(1, 1); r.setRenderTarget(this.black); r.setClearColor(0, 0); r.clear(); r.setRenderTarget(null); this.post = []; this.taa = new TAA(this); this.taaOn = !/[?&]taa=0/.test(location.search);
  }
  exposure() { return U.uExposure.value; }
  makeShadow(n) { this.shN = n; this.sh?.dispose(); const dt = new THREE.DepthTexture(n * 2, n * 2, THREE.UnsignedIntType); dt.compareFunction = revZ() ? THREE.GreaterEqualCompare : THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter; this.sh = new THREE.WebGLRenderTarget(n * 2, n * 2, { depthTexture: dt, depthBuffer: true, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); U.tShadow.value = dt; this.shCam = [0, 1, 2, 3].map(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1000)); }
  setSize(w, h) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); this.W = w; this.H = h; this.r.setSize(w, h, false); this.main?.dispose(); this.main?.depthTexture?.dispose(); this.bl?.forEach(t => t.dispose()); this.bu?.forEach(t => t.dispose()); this.rr?.dispose();
    const z = new THREE.DepthTexture(w, h, THREE.FloatType); z.format = THREE.DepthFormat; z.minFilter = z.magFilter = THREE.NearestFilter; this.main = rt(w, h, { depthBuffer: true, depthTexture: z, samples: this.q.msaa }); this.bl = []; this.bu = []; let a = w, b = h; for (let i = 0; i < this.q.bloom; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.bl.push(rt(a, b)); this.bu.push(rt(a, b)); } this.rr = rt(Math.max(2, w >> 2), Math.max(2, h >> 2));
    this.post.forEach(p => p.setSize?.(w, h)); this.taa.setSize(w, h);
  }
  // 陰影：四級，視錐外接球＋貼齊 texel，不會閃爍
  shadows(camera, focus) {
    const r = this.r, R = U.uShR.value, rad = [R.x, R.y, R.z, R.w]; r.setRenderTarget(this.sh); r.setViewport(0, 0, this.shN * 2, this.shN * 2); r.setScissorTest(false); r.clear(true, true, false); const L = U.uSunDir.value, up = Math.abs(L.y) > .95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const fwd = camera.getWorldDirection(new THREE.Vector3());
    const vis = this.casters.map(c => c.visible); for (let i = 0; i < 4; i++) {
      const c = this.shCam[i], q = rad[i] * 1.12, ctr = camera.position.clone().addScaledVector(fwd, i < 1 ? rad[i] * .5 : rad[i] * .12); if (i < 2 && focus) ctr.lerp(focus, .5); const ext = 60 + q * 2; c.left = c.bottom = -q; c.right = c.top = q; c.near = 1; c.far = ext * 2; c.up.copy(up); c.position.set(0, 0, 0); c.lookAt(L.clone().negate()); c.updateMatrixWorld(); const inv = c.quaternion.clone().invert(), p = ctr.clone().applyQuaternion(inv), t = 2 * q / this.shN; p.x = Math.round(p.x / t) * t; p.y = Math.round(p.y / t) * t; ctr.copy(p.applyQuaternion(c.quaternion)); c.position.copy(ctr).addScaledVector(L, ext); c.updateMatrixWorld(); c.updateProjectionMatrix();
      r.setViewport((i & 1) * this.shN, (i >> 1) * this.shN, this.shN, this.shN); for (const m of this.casters) m.onShadow?.(i, ctr, q); r.render(this.shScene, c); U.uShM.value[i].multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    } r.setViewport(0, 0, this.W, this.H);
  }
  render(scene, camera, o = {}) {
    const r = this.r, L = this.look; this.frame++; r.info.reset(); camera.updateMatrixWorld(); U.uCam.value.setFromMatrixPosition(camera.matrixWorld); this.mark('shadow'); this.shadows(camera, o.focus); this.mark('main'); o.pre?.(this, camera); if (this.taaOn) this.taa.begin(camera);
    const su = this.sky.mesh.material.uniforms; su.uInvVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); r.setRenderTarget(this.main); r.setViewport(0, 0, this.W, this.H); r.clear(true, true, false); r.render(scene, camera); this.mark('post');
    let src = this.main.texture; for (const p of this.post) src = p.render(r, src, this.main.depthTexture, camera) || src;
    if (this.taaOn) { this.taa.end(camera); src = this.taa.render(r, src, this.main.depthTexture, o.rig); }
    if (o.dof) src = (this.dof ??= new DOF(!this.q.rays)).render(r, src, this.main.depthTexture, camera, this.W, this.H, o.dof); else if (this.dof?.t) this.dof.dispose();
    this.down.uniforms.tS.value = src; let pw = this.W, ph = this.H; this.bl.forEach((t, i) => { this.down.uniforms.uPx.value.set(1 / pw, 1 / ph); this.down.uniforms.uFirst.value = i ? 0 : 1; pass(r, this.down, t); this.down.uniforms.tS.value = t.texture; pw = t.width; ph = t.height; });
    let last = this.bl[this.bl.length - 1]; for (let i = this.bl.length - 2; i >= 0; i--) { this.up.uniforms.tS.value = last.texture; this.up.uniforms.tP.value = this.bl[i].texture; this.up.uniforms.uPx.value.set(1 / last.width, 1 / last.height); pass(r, this.up, this.bu[i]); last = this.bu[i]; }
    const c = this.comp.uniforms, sp = new THREE.Vector3().copy(U.uCam.value).addScaledVector(U.uTrueSun.value, 1000).project(camera), front = camera.getWorldDirection(new THREE.Vector3()).dot(U.uTrueSun.value) > 0; let rays = this.black.texture;
    if (this.q.rays && front && Math.abs(sp.x) < 1.7 && Math.abs(sp.y) < 1.7 && U.uTrueSun.value.y > -.02) { const u = this.rays.uniforms; u.tS.value = this.bl[1].texture; u.tZ.value = this.main.depthTexture; const e = Math.max(Math.abs(sp.x), Math.abs(sp.y)); u.uSunS.value.set(sp.x * .5 + .5, sp.y * .5 + .5, Math.min(1, Math.max(0, (1.7 - e) / .7))); u.uCol.value.copy(U.uSunCol.value).multiplyScalar(.022 * lerp(.55, 1, smooth(.04, .20, U.uTrueSun.value.y))); pass(r, this.rays, this.rr); rays = this.rr.texture; }
    c.tS.value = src; c.tB.value = last.texture; c.tR.value = rays; { const g = this.sky.G; if (g) { c.uSh.value.copy(g.sh); c.uHi.value.copy(g.hi); c.uGk.value.copy(g.k); c.uPg.value.set(g.pk, g.gd, g.pr); } } c.uSharp.value = this.taaOn && !this.taa.cut ? L.sharp : 0; c.uPx.value.set(1 / this.W, 1 / this.H); c.uSat.value = L.sat; c.uVig.value = L.vig; c.uBloom.value = L.bloom; c.uGrain.value = L.grain; c.uFrame.value = this.frame % 64; c.uFade.value = o.fade ?? 1; c.uAsp.value = this.W / this.H; pass(r, this.comp, null); this.mark(null);
  }
  // GPU 分段計時（EXT_disjoint_timer_query）
  mark(name) { if (!this.timing) return; const gl = this.r.getContext(), e = this.tq ??= gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!e) return; if (this.curQ) { gl.endQuery(e.TIME_ELAPSED_EXT); this.curQ = null; } if (name) { const q = gl.createQuery(); gl.beginQuery(e.TIME_ELAPSED_EXT, q); this.curQ = q; (this.pend ??= []).push([name, q]); }
    this.pend = (this.pend || []).filter(([n, q]) => { if (q === this.curQ || !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return true; const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; (this.timers[n] ??= []).push(ms); gl.deleteQuery(q); return false; }); }
}
