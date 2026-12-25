// 時間性抗鋸齒：投影矩陣每格微抖，用深度把上一格的結果搬到這一格，再夾在鄰域顏色的範圍內防拖影
import * as THREE from 'three';
import { fsMat, pass, rt, revZ } from './glsl.js';
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = i / b | 0; } return r; };
const SEQ = Array.from({ length: 8 }, (_, i) => [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5]);
export class TAA {
  constructor(P) {
    this.P = P; this.n = 0; this.jit = [0, 0]; this.has = false; this.pVP = new THREE.Matrix4(); this.pRig = new THREE.Matrix4(); this.pCam = new THREE.Vector3(); this.pFwd = new THREE.Vector3(); this.pFov = 0; const M = () => ({ value: new THREE.Matrix4() });
    this.u = { tS: { value: null }, tH: { value: null }, tZ: { value: null }, uIVP: M(), uPVP: M(), uRigD: M(), uRigP: { value: new THREE.Vector4() }, uPx: { value: new THREE.Vector2() }, uJ: { value: new THREE.Vector2() }, uE: { value: 1 }, uCut: { value: 1 } };
    this.mat = fsMat(/* glsl */`uniform sampler2D tS,tH,tZ;uniform mat4 uIVP,uPVP,uRigD;uniform vec4 uRigP;uniform vec2 uPx,uJ;uniform float uE,uCut;
      /* 先壓成 0..1 再混，單一超亮像素才不會主導 */vec3 T(vec3 c){c=max(c,0.)*uE;return c/(1.+max(c.r,max(c.g,c.b)));}vec3 I(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),1e-3)/uE;}
      vec3 Y(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 R(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
      vec3 cub(vec2 u){vec2 s=1./uPx,p=u*s,c=floor(p-.5)+.5,f=p-c,f2=f*f,f3=f2*f;vec2 w0=f2-.5*(f3+f),w1=1.5*f3-2.5*f2+1.,w3=.5*(f3-f2),w2=1.-w0-w1-w3,w=w1+w2,a=(c+w2/w)*uPx,b=(c-1.)*uPx,d=(c+2.)*uPx;
       vec4 r=vec4(texture(tH,a).rgb,1.)*w.x*w.y;r+=vec4(texture(tH,vec2(b.x,a.y)).rgb,1.)*w0.x*w.y;r+=vec4(texture(tH,vec2(d.x,a.y)).rgb,1.)*w3.x*w.y;r+=vec4(texture(tH,vec2(a.x,b.y)).rgb,1.)*w.x*w0.y;r+=vec4(texture(tH,vec2(a.x,d.y)).rgb,1.)*w.x*w3.y;return max(r.rgb/r.a,0.);}
      void main(){ivec2 ip=ivec2(gl_FragCoord.xy);ivec2 mx=textureSize(tS,0)-1;vec3 s=vec3(0),m1=vec3(0),m2=vec3(0);float w=0.;float zb=texelFetch(tZ,ip,0).r;
       for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ivec2 q=clamp(ip+ivec2(x,y),ivec2(0),mx);vec3 c=texelFetch(tS,q,0).rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0);c=Y(T(c));m1+=c;m2+=c*c;vec2 d=vec2(x,y)-uJ;float k=exp(-2.29*dot(d,d));s+=c*k;w+=k;float z=texelFetch(tZ,q,0).r;
        #ifdef REVZ
        zb=max(zb,z);
        #else
        zb=min(zb,z);
        #endif
       }
       vec3 cur=s/w;if(uCut>.5){oC=vec4(I(R(cur)),1.);oC.rgb=texelFetch(tS,ip,0).rgb;if(any(isnan(oC.rgb))||any(isinf(oC.rgb)))oC.rgb=vec3(0);return;}
       #ifdef REVZ
       vec4 p=uIVP*vec4(vUv*2.-1.,max(zb,1e-7),1.);
       #else
       vec4 p=uIVP*vec4(vUv*2.-1.,zb*2.-1.,1.);
       #endif
       vec3 P=p.xyz/p.w;/* 車與車手跟著鏡頭走，要用車身自己的位移 */vec3 rd=P-uRigP.xyz;if(uRigP.w>.5&&dot(rd.xz,rd.xz)<1.1&&rd.y>.10&&rd.y<2.4)P=(uRigD*vec4(P,1.)).xyz;
       vec4 h=uPVP*vec4(P,1.);vec2 u=h.xy/h.w*.5+.5;if(h.w<=0.||any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))){oC=vec4(I(R(cur)),1.);return;}
       m1/=9.;vec3 sg=sqrt(max(m2/9.-m1*m1,0.))*1.15;vec3 H=Y(T(cub(u)));vec3 d=H-m1,a=abs(d)/max(sg,vec3(1e-4));float k=max(a.x,max(a.y,a.z));if(k>1.)H=m1+d/k;
       float v=length((u-vUv)/uPx);oC=vec4(I(max(R(mix(H,cur,mix(.09,.62,smoothstep(.8,10.,v)) /* 動得快的地方以當格為主，近草才不會糊成水彩 */)),0.)),1.);}`, this.u, { defines: revZ() ? { REVZ: 1 } : {} });
  }
  setSize(w, h) { this.a?.dispose(); this.b?.dispose(); this.a = rt(w, h); this.b = rt(w, h); this.w = w; this.h = h; this.has = false; }
  // 畫場景之前：判斷是不是跳接，並把投影矩陣抖半個像素
  begin(cam) {
    cam.updateMatrixWorld(); const f = cam.getWorldDirection(new THREE.Vector3()), p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld); this.cut = !this.has || p.distanceTo(this.pCam) > 3 || f.dot(this.pFwd) < .97 || Math.abs(cam.fov - this.pFov) > 4; this.pCam.copy(p); this.pFwd.copy(f); this.pFov = cam.fov;
    this.VP = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.n = this.cut ? 0 : this.n + 1; const j = this.cut ? [0, 0] : SEQ[this.n % 8]; this.jit = j; this.save = [cam.projectionMatrix.elements[8], cam.projectionMatrix.elements[9]]; cam.projectionMatrix.elements[8] -= j[0] * 2 / this.w; cam.projectionMatrix.elements[9] -= j[1] * 2 / this.h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  end(cam) { cam.projectionMatrix.elements[8] = this.save[0]; cam.projectionMatrix.elements[9] = this.save[1]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
  render(r, src, depth, rig) {
    const u = this.u; u.tS.value = src; u.tH.value = this.a.texture; u.tZ.value = depth; u.uIVP.value.copy(this.VP).invert(); u.uPVP.value.copy(this.pVP); u.uPx.value.set(1 / this.w, 1 / this.h); u.uJ.value.set(this.jit[0], this.jit[1]); u.uE.value = this.P.exposure(); u.uCut.value = this.cut ? 1 : 0;
    if (rig) { const e = rig.elements; u.uRigP.value.set(e[12], e[13], e[14], 1); u.uRigD.value.copy(rig).invert().premultiply(this.pRig); this.pRig.copy(rig); if (this.cut) u.uRigD.value.identity(); } else u.uRigP.value.w = 0;
    pass(r, this.mat, this.b); [this.a, this.b] = [this.b, this.a]; this.pVP.copy(this.VP); this.has = true; return this.a.texture;
  }
}
