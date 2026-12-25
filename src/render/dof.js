// 相片模式的景深：依深度算模糊圈，螺旋取樣一次完成。清楚的前景不會被背景糊到，背景也不會把前景暈開
import * as THREE from 'three';
import { fsMat, pass, rt, revZ } from './glsl.js';
export class DOF {
  constructor(low) {
    this.u = { tS: { value: null }, tZ: { value: null }, uAB: { value: new THREE.Vector2() }, uFp: { value: new THREE.Vector2(.5, .5) }, uK: { value: 0 }, uH: { value: 1080 }, uAsp: { value: 1.8 }, uMx: { value: 10 } };
    this.mat = fsMat(/* glsl */`uniform sampler2D tS,tZ;uniform vec2 uAB,uFp;uniform float uK,uH,uAsp,uMx;
    float dst(vec2 u){float z=textureLod(tZ,u,0.).r;${revZ() ? '' : 'z=z*2.-1.;'}return uAB.y/max(uAB.x+z,1e-7);}
    /* 模糊半徑（像素）：無窮遠約 uK 倍畫面高；前景最多三倍，免得糊成一片 */
    float coc(float d,float f){return min(uK*uH*abs(d-f)/max(d,.05)*min(1.,9./f+.02),uMx);}
    void main(){float f=1e5;for(int i=0;i<5;i++){vec2 o=i==0?vec2(0):vec2(cos(float(i)*1.57),sin(float(i)*1.57))*.006;f=min(f,dst(uFp+o*vec2(1./uAsp,1.)));}f=max(f,.25);
     float d0=dst(vUv),c0=coc(d0,f);vec3 a=texture(tS,vUv).rgb;float w=1.;float gr=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;const int N=${low ? 56 : 150};
     for(int i=0;i<N;i++){float t=(float(i)+.5)/float(N),r=sqrt(t)*uMx,g=float(i)*2.39996+gr;vec2 u=vUv+vec2(cos(g)/uAsp,sin(g))*r/uH;if(any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1))))continue;float d=dst(u),c=coc(d,f);if(d>d0*1.02)c=min(c,c0*1.6);float m=smoothstep(r-1.4,r+1.4,c);vec3 s=min(texture(tS,u).rgb,vec3(60.));a+=mix(a/w,s,m);w+=1.;}
     oC=vec4(a/w,1.);}`, this.u);
  }
  render(r, src, depth, cam, w, h, o) { if (!this.t || this.t.width !== w || this.t.height !== h) { this.t?.dispose(); this.t = rt(w, h); } const u = this.u, e = cam.projectionMatrix.elements; u.tS.value = src; u.tZ.value = depth; u.uAB.value.set(e[10], e[14]); u.uFp.value.set(o.x, o.y); u.uK.value = o.k; u.uH.value = h; u.uAsp.value = w / h; u.uMx.value = Math.max(2, o.k * h * 2.2); pass(r, this.mat, this.t); return this.t.texture; }
  dispose() { this.t?.dispose(); this.t = null; }
}
