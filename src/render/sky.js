// 物理式天空：透射 LUT、多重散射 LUT、天空視圖 LUT、環境光立方；加上日月、星空、薄雲。
import * as THREE from 'three';
import { U, COMMON, fsMat, pass, rt, worldMat } from './glsl.js';
import { sat, smooth, lerp } from '../core/noise.js';
const ATM = /* glsl */`
#define PI 3.14159265
const float Rg=6360.,Rt=6460.; // km
const vec3 bR=vec3(5.802e-3,13.558e-3,33.1e-3);const vec3 bO=vec3(.65e-3,1.881e-3,.085e-3);
uniform float uMie;
void med(float h,out vec3 sR,out float sM,out vec3 ext){float dR=exp(-h/8.),dM=exp(-h/1.2),dO=max(0.,1.-abs(h-25.)/15.);sR=bR*dR;sM=uMie*dM;ext=sR+vec3(sM*1.11)+bO*dO;}
float raySph(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,D=b*b-c;if(D<0.)return -1.;D=sqrt(D);float t0=-b-D,t1=-b+D;return t0>0.?t0:t1;}
vec2 tUV(float h,float mu){float H=sqrt(Rt*Rt-Rg*Rg),r=Rg+h,rho=sqrt(max(r*r-Rg*Rg,0.)),d=max(-r*mu+sqrt(max(r*r*(mu*mu-1.)+Rt*Rt,0.)),0.),dm=Rt-r,dM=rho+H;return vec2((d-dm)/(dM-dm),rho/H);}
`;
const T_FS = ATM + /* glsl */`void main(){float H=sqrt(Rt*Rt-Rg*Rg),rho=H*vUv.y,r=sqrt(rho*rho+Rg*Rg),dm=Rt-r,dM=rho+H,d=dm+vUv.x*(dM-dm);float mu=d==0.?1.:clamp((H*H-rho*rho-d*d)/(2.*r*d),-1.,1.);
vec3 o=vec3(0,r,0),v=vec3(sqrt(1.-mu*mu),mu,0),t=vec3(0);float L=raySph(o,v,Rt);for(int i=0;i<40;i++){vec3 p=o+v*L*(float(i)+.5)/40.;vec3 a,e;float m;med(length(p)-Rg,a,m,e);t+=e*L/40.;}oC=vec4(exp(-t),1.);}`;
const M_FS = ATM + /* glsl */`uniform sampler2D tT;void main(){float mu=vUv.x*2.-1.,h=vUv.y*(Rt-Rg)*.98+.05;vec3 o=vec3(0,Rg+h,0),s=vec3(sqrt(1.-mu*mu),mu,0),L=vec3(0),F=vec3(0);
for(int i=0;i<8;i++)for(int j=0;j<8;j++){float th=PI*(float(i)+.5)/8.*2.,ph=acos(1.-2.*(float(j)+.5)/8.);vec3 v=vec3(cos(th)*sin(ph),cos(ph),sin(th)*sin(ph));float tg=raySph(o,v,Rg),tt=raySph(o,v,Rt);bool g=tg>0.;float D=g?tg:tt;vec3 T=vec3(1),l=vec3(0),f=vec3(0);
for(int k=0;k<16;k++){float t=D*(float(k)+.5)/16.;vec3 p=o+v*t;vec3 a,e;float m;med(length(p)-Rg,a,m,e);vec3 st=exp(-e*D/16.);float hs=length(p)-Rg,ms=dot(p,s)/length(p);vec3 up=normalize(p);float sh=raySph(p,s,Rg)>0.?0.:1.;vec3 S=(a+m)*(1./(4.*PI))*texture(tT,tUV(hs,ms)).rgb*sh;l+=T*(S-S*st)/e;f+=T*((a+m)-(a+m)*st)/e;T*=st;}
if(g){vec3 p=o+v*D;float ms=dot(p,s)/length(p);l+=T*.25/PI*max(ms,0.)*texture(tT,tUV(0.,ms)).rgb;}L+=l/64.;F+=f/64.;}
oC=vec4(L/(1.-F),1.);}`;
const S_FS = ATM + /* glsl */`uniform sampler2D tT,tM;uniform vec3 uS,uM;uniform float uE,uEm,uTw;uniform vec3 uNightC;
vec3 scat(vec3 o,vec3 v,vec3 s,float D,bool g){vec3 T=vec3(1),L=vec3(0);float c=dot(v,s),pr=3./(16.*PI)*(1.+c*c),G=.78,pm=3./(8.*PI)*(1.-G*G)*(1.+c*c)/((2.+G*G)*pow(1.+G*G-2.*G*c,1.5));float t0=0.;
for(int k=0;k<36;k++){float t1=D*pow((float(k)+1.)/36.,1.7),t=mix(t0,t1,.4),dt=t1-t0;t0=t1;vec3 p=o+v*t;vec3 a,e;float m;med(max(length(p)-Rg,0.),a,m,e);vec3 st=exp(-e*dt);float h=length(p)-Rg,ms=dot(p,s)/length(p);float sh=raySph(p,s,Rg)>0.?0.:1.;vec3 tr=texture(tT,tUV(max(h,0.),ms)).rgb*sh,mm=texture(tM,vec2(ms*.5+.5,h/(Rt-Rg))).rgb;vec3 S=(a*pr+m*pm)*tr+(a+m)*mm;L+=T*(S-S*st)/e;T*=st;}return L;}
void main(){float az=(vUv.x-.5)*2.*PI,q=vUv.y*2.-1.,el=sign(q)*q*q*PI*.5;vec3 v=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)),o=vec3(0,Rg+.12,0);float tg=raySph(o,v,Rg);bool g=tg>0.&&v.y<0.;float D=g?tg:raySph(o,v,Rt);
vec3 c=scat(o,v,uS,D,g)*uE;if(uEm>0.)c+=scat(o,v,uM,D,g)*uEm;/* 藍調時刻：臭氧吸掉黃橙光，天頂轉深藍，地平線留住暖色 */c*=mix(vec3(1),vec3(.50,.84,1.34),uTw*smoothstep(.02,.42,v.y));c+=uNightC*(.55+.45*exp(-max(v.y,0.)*5.));oC=vec4(c,1.);}`;
// 六方向輻照（平均輻亮度×PI/PI＝直接乘 albedo）
const A_FS = COMMON.replace(/precision[^;]+;/g, '') + /* glsl */`uniform vec3 uGnd;/* 積雲：被太陽照亮的雲比藍天亮得多，背光面靠它補光；少了這項，晴天的陰影會死黑 */
vec3 dome(vec3 d,vec3 c){float k=min(uCloud.x*1.05,.85)*smoothstep(.02,.22,d.y)*(1.-.45*smoothstep(.45,1.,d.y));return mix(skyAt(d),c,k);}
void main(){int i=int(gl_FragCoord.x);vec3 n=i==0?vec3(1,0,0):i==1?vec3(-1,0,0):i==2?vec3(0,1,0):i==3?vec3(0,-1,0):i==4?vec3(0,0,1):vec3(0,0,-1);
vec3 up=vec3(0),s=vec3(0);float w=0.;vec3 cl=uSunCol*.070*smoothstep(-.02,.30,uSunDir.y)+skyAt(vec3(0,1,0))*.9;
for(int a=0;a<16;a++)for(int b=0;b<8;b++){float ph=(float(a)+.5)/16.*2.*PI,z=(float(b)+.5)/8.;float r=sqrt(1.-z*z);vec3 d=vec3(cos(ph)*r,z,sin(ph)*r);up+=dome(d,cl)*z*2./128.;}
vec3 g=uGnd*(up+uSunCol*max(uSunDir.y,0.)/PI);
for(int a=0;a<16;a++)for(int b=0;b<16;b++){float ph=(float(a)+.5)/16.*2.*PI,z=(float(b)+.5)/8.-1.;float r=sqrt(1.-z*z);vec3 d=vec3(cos(ph)*r,z,sin(ph)*r);float c=max(dot(d,n),0.);s+=(z>0.?dome(d,cl):g)*c;w+=c;}oC=vec4(s/w,1.);}`;
const HAZE = 3.996e-3;
export class Sky {
  constructor(r) {
    this.r = r; this.tT = rt(256, 64); this.tM = rt(32, 32); this.tS = rt(256, 192, { wrapS: THREE.RepeatWrapping }); this.tA = rt(6, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.cSun = new THREE.Vector3(0, 1, 0); this.cCol = new THREE.Vector3(); const mie = { value: HAZE }; this.mie = mie; this.mT = fsMat(T_FS, { uMie: mie }); this.mM = fsMat(M_FS, { uMie: mie, tT: { value: this.tT.texture } });
    this.uS = { uMie: mie, tT: { value: this.tT.texture }, tM: { value: this.tM.texture }, uS: U.uTrueSun, uM: U.uMoonDir, uE: { value: 12 }, uEm: { value: 0 }, uTw: { value: 0 }, uNightC: { value: new THREE.Vector3() } };
    this.mS = fsMat(S_FS, this.uS); this.mA = fsMat(A_FS, { ...U, uGnd: { value: new THREE.Vector3(.10, .115, .045) } });
    U.tSky.value = this.tS.texture; U.tAmb.value = this.tA.texture; U.tTrans.value = this.tT.texture; this.lastMie = -1;
    // 天空本體：最遠處的全螢幕三角形
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mesh = new THREE.Mesh(g, worldMat({ depthWrite: false, uniforms: { uInvVP: { value: new THREE.Matrix4() }, uSunDisc: { value: new THREE.Vector3() }, uStarRot: { value: new THREE.Matrix3() }, uAur: { value: 0 } },
      vs: /* glsl */`uniform mat4 uInvVP;out vec3 vD;void main(){
      #ifdef REVZ
      float z=0.;
      #else
      float z=1.;
      #endif
      gl_Position=vec4(position.xy,z,1.);vec4 p=uInvVP*vec4(position.xy,.5,1.);vD=p.xyz/p.w-uCam;}`,
      fs: /* glsl */`in vec3 vD;uniform vec3 uSunDisc;uniform mat3 uStarRot;uniform float uAur;
      vec3 stars(vec3 d){vec3 c=vec3(0);d=uStarRot*d;vec3 a=abs(d);float m=max(a.x,max(a.y,a.z));vec2 uv;int f;if(m==a.x){uv=d.yz/a.x;f=d.x>0.?0:1;}else if(m==a.y){uv=d.xz/a.y;f=d.y>0.?2:3;}else{uv=d.xy/a.z;f=d.z>0.?4:5;}
       for(int k=0;k<2;k++){float S=k==0?64.:230.;vec2 q=uv*S;vec2 i=floor(q);vec4 h=h4(uvec2(ivec2(i)+4096*(f+1)+k*999));vec2 e=q-i-.15-.7*h.xy;float b=pow(h.z,k==0?90.:22.);float w=fwidth(q.x)*(k==0?.42+.55*b:.40)+.010;b*=k==0?3.6:.42;float tw=.8+.2*sin(uTime*(2.+5.*h.w)+h.x*40.);c+=b*tw*exp(-dot(e,e)/(w*w))*mix(vec3(1.,.82,.62),vec3(.7,.84,1.),h.w);}
       vec3 gn=normalize(vec3(.3,.55,.78));float g=dot(d,gn);float mw=exp(-g*g*16.);vec3 ga=normalize(cross(gn,vec3(0,0,1))),gb=cross(gn,ga);vec2 mu=vec2(atan(dot(d,gb),dot(d,ga)),g);float n=nzL(mu*vec2(.9,1.2),0.).r*.6+nzL(mu*3.1,0.).g*.4,dk=nzL(mu*2.1+.3,0.).r;c+=mw*(vec3(.34,.42,.66)*.10+vec3(.72,.55,.46)*.11*exp(-g*g*55.))*smoothstep(.25,.75,n)*(1.-.75*smoothstep(.5,.68,dk)*exp(-g*g*90.));return c;}
      void main(){vec3 d=normalize(vD);vec3 c=skyAt(d);float mu=dot(d,uTrueSun);float hz=smoothstep(-.012,.004,d.y);
       c+=uSunDisc*(smoothstep(.99994,.999965,mu)+.0022*pow(max(mu,0.),1800.)+.0004*pow(max(mu,0.),160.))*hz;
       if(uNight>.001){vec3 s=stars(d)*smoothstep(.30,1.,uNight)*smoothstep(.02,.45,d.y)*.13;float mm=dot(d,uMoonDir);float md=smoothstep(.99992,.99995,mm);vec3 mt=normalize(cross(uMoonDir,vec3(0,1,0)));vec2 mq=vec2(dot(d,mt),dot(d,cross(mt,uMoonDir)))*90.;float mr=.62+.5*nzL(mq*.14+.2,0.).r;float ph=smoothstep(-.35,.5,dot(normalize(vec3(mq,.6)),normalize(vec3(.75,.3,.6))));c+=s*(1.-md)+uNight*hz*(md*mr*ph*vec3(.95,.93,.86)*.55+vec3(.5,.6,.8)*(.012*pow(max(mm,0.),700.)+.004*pow(max(mm,0.),60.)));}
       oC=vec4(c,1.);}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 900;
  }
  // CPU 端的透射率，用來決定直射光顏色
  trans(y, h0 = .1) { const Rg = 6360, Rt = 6460, mu = Math.max(y, -.03), o = Rg + h0; const b = o * mu, L = -b + Math.sqrt(b * b - o * o + Rt * Rt); const t = [0, 0, 0], n = 60; let p = 0; for (let i = 0; i < n; i++) { const q = L * Math.pow((i + 1) / n, 2), m = (p + q) / 2, dt = q - p; p = q; const h = Math.max(0, Math.sqrt(o * o + m * m + 2 * o * m * mu) - Rg), dR = Math.exp(-h / 8), dM = Math.exp(-h / 1.2) * this.mie.value * 1.11, dO = Math.max(0, 1 - Math.abs(h - 25) / 15); t[0] += (5.802e-3 * dR + dM + .65e-3 * dO) * dt; t[1] += (13.558e-3 * dR + dM + 1.881e-3 * dO) * dt; t[2] += (33.1e-3 * dR + dM + .085e-3 * dO) * dt; } return t.map(v => Math.exp(-v)); }
  // hour 0..24；wx {cloud, mist, haze}
  update(hour, wx, time) {
    // 夏季高緯：日出東北、日落西北，黃金時段的太陽在島群那一側
    const lat = 46 * Math.PI / 180, dec = 21 * Math.PI / 180, ha = (hour - 12) / 24 * Math.PI * 2; const sinEl = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha), el = Math.asin(sinEl); const north = Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.cos(ha) * Math.sin(lat), east = -Math.cos(dec) * Math.sin(ha);
    const S = U.uTrueSun.value.set(east, sinEl, -north).normalize(); /* 包到 ±半天，午夜前後月亮才不會跳 */ const ma = ((((hour - 22.6) % 24 + 36) % 24) - 12) / 24 * Math.PI * 2, me = Math.sin(.62) * Math.cos(ma * .9) ; U.uMoonDir.value.set(Math.sin(ma - .75) * .8, Math.max(me, -.5), -Math.cos(ma - .75) * .8).normalize();
    const night = this.night = U.uNight.value = smooth(-.04, -.16, S.y), useMoon = S.y < -.075; const E = 12;
    const y = S.y, ev = y > .3 ? lerp(.80, .58, smooth(.35, .88, y)) : y > .05 ? lerp(1.22, .80, smooth(.05, .3, y)) : y > -.06 ? lerp(2.5, 1.22, smooth(-.06, .05, y)) : lerp(12.5, 2.5, smooth(-.2, -.06, y)); /* 曝光：手調曲線，黃昏與夜晚保留該有的暗 */
    const day = smooth(-.018, .020, S.y); const T = this.trans(S.y); const c = U.uSunCol.value;
    if (!useMoon) { U.uSunDir.value.copy(S); if (S.y < .02) U.uSunDir.value.setY(.02).normalize(); c.set(T[0], T[1], T[2]).multiplyScalar(E * day); const l = c.x * .3 + c.y * .6 + c.z * .1; c.lerp(new THREE.Vector3(l, l, l), .12 + .20 * (1 - smooth(.05, .35, S.y))); /* 貼地的夕陽太紅，綠草乘上去只剩泥褐；往金色推 */ const w = smooth(.10, .052, S.y) * smooth(-.02, .03, S.y); c.x *= 1 + .14 * w; c.y *= 1 + .36 * w; c.z *= 1 + .55 * w; }
    /* 日落後：地平線那片餘暉本身就是一盞又寬又低的柔光，草才有明暗面 */ if (!useMoon) { const a = smooth(.105, -.005, S.y); U.uFarK.value = .92 * a; if (a > 0) { const t = this.trans(S.y + .03, 1.6), g = a * (1 - smooth(-.052, -.075, S.y)) * 1.05; c.x += t[0] * g * .58; c.y += t[1] * g * 1.35 + .10 * g; c.z += t[2] * g * 1.8 + .15 * g; /* 太陽剛沉下去那半小時，草靠西北那片粉紅的低光才有明暗面 */ const q = smooth(.012, -.028, S.y) * (1 - smooth(-.055, -.075, S.y)); c.x += .46 * q; c.y += .42 * q; c.z += .48 * q; /* 再紅也要留住綠：綠草乘上純橘光只會是泥褐 */ c.y = Math.max(c.y, c.x * .64); c.z = Math.max(c.z, c.x * .32); U.uSunDir.value.setY(Math.max(S.y, lerp(.02, .17, a))).normalize(); } }
    else { U.uFarK.value = Math.max(.52, .92 * smooth(-.13, -.075, S.y)); const M = U.uMoonDir.value; U.uSunDir.value.copy(M); if (M.y < .1) U.uSunDir.value.setY(.1).normalize(); /* 日月交接時曝光還沒拉起來，月光先補上，地面才不會有一段全黑 */ const k = smooth(-.075, -.115, S.y) * smooth(-.10, .50, M.y) * .27 * Math.min(12.5 / ev, 2.4) * lerp(.50, .92, smooth(-.09, -.19, S.y)); c.set(.66 * k, .80 * k, 1.0 * k); }
    { /* 雲在兩三公里高，太陽落到地平線下還照得到，從底下染紅 */ const cd = this.cSun, cc = this.cCol; if (!useMoon && S.y > -.075) { cd.copy(S); const t = this.trans(S.y + .022, 1.6); cc.set(t[0], t[1], t[2]).multiplyScalar(E * smooth(-.072, -.004, S.y)); const l = cc.x * .3 + cc.y * .6 + cc.z * .1, q = smooth(.03, -.045, S.y); /* 太陽越低越紅，但雲還吃得到整片天空的粉紫，不會是純紅 */ cc.lerp(new THREE.Vector3(l * (1 + q * .62), l * (1 + q * .10), l * (1 + q * .42)), .10 + .52 * q).multiplyScalar(1 - .30 * q); } else { cd.copy(U.uSunDir.value); cc.copy(c); } }
    this.mesh.material.uniforms.uSunDisc.value.set(T[0], T[1], T[2]).multiplyScalar(E * 260 * smooth(-.03, 0, S.y));
    const tw = this.tw = smooth(.055, -.05, S.y) * (1 - smooth(-.13, -.21, S.y)); this.uS.uTw.value = tw; U.uTwK.value = smooth(.03, -.045, S.y) * (1 - smooth(-.13, -.21, S.y)); U.uAmbT.value.set(lerp(1, .70, tw), lerp(1, 1, tw), lerp(1, 1.34, tw)); U.uAmbK.value = 1 + .70 * night + .45 * Math.exp(-(((S.y - .045) / .04) ** 2)) + 6.5 * tw * (1 - night * .45) + 5.5 * Math.exp(-(((S.y + .082) / .026) ** 2)); /* 天已暗、曝光正在拉：這段草會比天還亮，壓平 */ U.uAmbK.value *= 1 - .44 * Math.exp(-(((S.y + .044) / .020) ** 2)) + .16 * Math.exp(-(((S.y + .003) / .012) ** 2)); /* 太陽落下後天空真的只剩千分之幾的亮度，靠曝光拉不回來；餘暉直接加亮，地面才吃得到藍色天光 */ this.uS.uE.value = E * (1 + 15 * Math.pow(smooth(.005, -.125, S.y), 1.6) * (1 - smooth(-.125, -.215, S.y))); this.uS.uEm.value = night * .026 * smooth(0, .2, U.uMoonDir.value.y); this.uS.uNightC.value.set(.0026, .0044, .0090).multiplyScalar(night);
    const m3 = this.mesh.material.uniforms.uStarRot.value; m3.setFromMatrix4(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(0, .7, -.7).normalize(), hour * .26 + time * .0004));
    U.uCloud.value.x = wx.cloud; U.uHaze.value = wx.haze; U.uMist.value = wx.mist; this.mie.value = HAZE * (.7 + wx.haze * 9000);
    this.grade(y, (hour + 24) % 24 < 12); U.uExposure.value = ev;
    if (this.lastMie !== this.mie.value) { this.lastMie = this.mie.value; pass(this.r, this.mT, this.tT); pass(this.r, this.mM, this.tM); }
    pass(this.r, this.mS, this.tS); pass(this.r, this.mA, this.tA);
  }
  // 色彩腳本：依太陽高度與早晚內插。sh 暗部色、hi 亮部色、k＝[飽和, 對比, 黃轉綠, 黃去彩]
  grade(y, am) {
    const u = smooth(.03, -.075, y), G = this.G ??= { pk: 0, pr: 0, gd: 0, sh: new THREE.Vector3(1, 1, 1), hi: new THREE.Vector3(1, 1, 1), k: new THREE.Vector4(1, 1, 0, 0) }; const low = am ? [[.90, .97, 1.17], [1.05, .985, .985], [.94, 1.02, .06, .17]] : [[.90, .965, 1.15], [1.07, .99, .92], [1.04, 1.06, .055, .10]];
    const K = [[-.22, [.80, .95, 1.24], [.95, 1.0, 1.07], [.98, 1.14, .0, .08]], [-.09, [.84, .95, 1.24], [1.05, .97, 1.02], [1.12, 1.08, .08, .04]], [.04, ...low], [.26, [.93, .985, 1.10], am ? [1.02, 1.0, .985] : [1.045, 1.0, .945], [am ? .98 : 1.03, 1.07, .08, .10]], [.55, [.955, 1.0, 1.065], [1.0, 1.0, 1.0], [1.05, 1.10, .13, .02]]];
    let a = K[0], b = K[0]; for (let i = 0; i < K.length; i++) { if (y >= K[i][0]) a = K[i]; if (y < K[i][0]) { b = K[i]; break; } b = K[i]; } const t = a === b ? 0 : smooth(a[0], b[0], y), m = (u, v) => u.map((q, i) => lerp(q, v[i], t)); /* 暗處眼睛偏藍（普金耶）；正午草的亮部壓深一點，雲維持白 */ G.pk = u * .8; G.pr = smooth(-.09, -.19, y); G.gd = lerp(.05, .32, smooth(.15, .6, y)); G.sh.set(...m(a[1], b[1])); G.hi.set(...m(a[2], b[2])); G.k.set(...m(a[3], b[3]));
  }
}
