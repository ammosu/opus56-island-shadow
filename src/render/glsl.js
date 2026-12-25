// 共用 GLSL：地形取樣、天空、空氣、陰影、材質光照。所有材質都吃同一組 uniform（U）。
import * as THREE from 'three';
import { SIZE, N, CELL, FAR_SIZE, FAR_N, FAR_CELL } from '../world/layout.js';
import { DET_SIZE } from '../world/terrain-data.js';
export const MAX_ISL = 8;
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), f = v => ({ value: v });
export const U = {
  uSee: { value: new THREE.Vector4() }, uTime: f(0), uCam: v3(), uSunDir: v3(0, 1, 0), uSunCol: v3(), uTrueSun: v3(0, 1, 0), uMoonDir: v3(0, -1, 0), uNight: f(0), uAmbK: f(1), uAmbT: v3(1, 1, 1), uTwK: f(0), uFarK: f(0), uExposure: f(1),
  tH: f(null), tF: f(null), tC: f(null), tW: f(null), tD: f(null), tN: f(null), tN2: f(null), tSlope: f(null), tSky: f(null), tTrans: f(null), tAmb: f(null),
  uHaze: f(3e-5), uMist: f(0), uMistH: f(40), uFogTint: v3(1, 1, 1),
  tShadow: f(null), uShM: { value: [0, 1, 2, 3].map(() => new THREE.Matrix4()) }, uShR: { value: new THREE.Vector4(8, 32, 120, 420) }, uShOn: f(1),
  uIslP: { value: Array.from({ length: MAX_ISL }, () => new THREE.Vector4()) }, uIslR: { value: Array.from({ length: MAX_ISL }, () => new THREE.Vector4(1, 1, 1, 0)) },
  tIslS: f(null), uIslX: v3(1, 0, 0), uIslY: v3(0, 1, 0), uIslS: { value: Array.from({ length: MAX_ISL }, () => new THREE.Vector4(0, 0, 0, 1)) },
  uCloud: { value: new THREE.Vector4(.42, 0, 0, 1900) }, // 覆蓋率、位移 x z、雲底高
  uWind: { value: new THREE.Vector4(.8, .6, 1, 0) },      // 方向 xz、強度、相位
  tTramp: f(null), uTramp: { value: new THREE.Vector4(0, 0, 1 / 96, 0) }, uDent: { value: Array.from({ length: 10 }, () => new THREE.Vector4(1e6, 0, 1, 0)) }, uDentA: { value: new Array(10).fill(-9) }, uDentB: { value: new THREE.Vector4(0, 0, 0, 0) },
  uCoreGlow: v3(), uWet: f(0), uPulse: { value: new THREE.Vector4(0, 0, 0, 0) }, uStepW: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uStepB: { value: new THREE.Vector4(0, 0, 0, 0) },
};
export const COMMON = /* glsl */`
precision highp float; precision highp sampler2D; precision highp sampler2DShadow;
#define PI 3.14159265
uniform vec3 uAmbT;uniform float uTwK;uniform float uTime,uNight,uAmbK,uFarK,uHaze,uMist,uMistH,uShOn,uWet; uniform vec4 uSee;uniform vec3 uCam,uSunDir,uSunCol,uTrueSun,uMoonDir,uFogTint,uCoreGlow;
uniform sampler2D tH,tF,tC,tW,tD,tN,tN2,tSlope,tSky,tAmb,tTramp,tIslS; uniform sampler2DShadow tShadow;
uniform float uDentA[10]; uniform mat4 uShM[4]; uniform vec4 uShR,uCloud,uWind,uTramp,uPulse,uDent[10],uDentB,uStepW[4],uStepB; uniform vec4 uIslP[${MAX_ISL}],uIslR[${MAX_ISL}],uIslS[${MAX_ISL}]; uniform vec3 uIslX,uIslY;
float sat(float x){return clamp(x,0.,1.);} vec3 sat3(vec3 x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
uint pcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
float h1(uint s){return float(pcg(s))*(1./4294967296.);}
vec4 h4(uvec2 p){uint a=pcg(p.x+pcg(p.y));uint b=pcg(a),c=pcg(b),d=pcg(c);return vec4(a,b,c,d)*(1./4294967296.);}
vec4 h4i(ivec2 p){return h4(uvec2(p+ivec2(1<<20)));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec4 bspl(sampler2D t,vec2 uv,float n){vec2 p=uv*n-.5,i=floor(p),f=p-i,f2=f*f,f3=f2*f;
 vec2 w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3;
 vec2 a=(i-.5+w1/g0)/n,b=(i+1.5+w3/g1)/n; // 四次雙線性
 return g0.y*(g0.x*textureLod(t,a,0.)+g1.x*textureLod(t,vec2(b.x,a.y),0.))+g1.y*(g0.x*textureLod(t,vec2(a.x,b.y),0.)+g1.x*textureLod(t,b,0.));}
/* 巨像的腳印：地面凹下去、周圍擠出一圈土。xy 位置、z 半徑、w 深度；uDentB 是包住全部的圓，外面直接跳過。算式要和 terrain-data.js 的 dent() 一樣 */
/* 輪廓：前面三根趾、邊緣歪歪扭扭；uDentA 是腳的朝向，-9 是沒有趾的坑 */float dentR(vec2 p,int i){vec4 D=uDent[i];vec2 v=p-D.xy;float r=length(v)/D.z;if(r>1.75||r<.4)return r;float R=1.+.035*sin(p.x*1.3+p.y*.9)+.030*sin(p.y*1.9-p.x*1.1),A=uDentA[i];if(A>-8.){float s=sin(A),c=cos(A),f=v.x*s-v.y*c,t=atan(v.x*c+v.y*s,f);R+=smoothstep(1.25,.75,abs(t))*(.05+.15*cos(t*9.24));}return r/R;}
float dentH(vec2 p){if(distance(p,uDentB.xy)>uDentB.z)return 0.;float s=0.;for(int i=0;i<10;i++){vec4 D=uDent[i];if(D.w<=0.)continue;float r=dentR(p,i);if(r<1.6&&D.w>0.)s+=D.w*(.34*smoothstep(.84,1.02,r)*smoothstep(1.6,1.06,r)-smoothstep(1.04,.62,r));}return s;}
float dentK(vec2 p){if(distance(p,uDentB.xy)>uDentB.z)return 0.;float s=0.;for(int i=0;i<10;i++){vec4 D=uDent[i];if(D.w>0.)s=max(s,smoothstep(1.12,.94,dentR(p,i))*sat(D.w*5.));}return s;}
float macroH(vec2 p){vec2 u=p/${SIZE}.+.5;vec2 q=abs(p);if(max(q.x,q.y)<${SIZE / 2 - 8}.)return bspl(tH,u,${N}.).r+dentH(p);return bspl(tF,p/${FAR_SIZE}.+.5,${FAR_N}.).r;}
float detH(vec2 p){return textureLod(tD,p/${DET_SIZE}.,0.).r;}
float groundH(vec2 p){return macroH(p)+detH(p);}
vec3 groundN(vec2 p){vec2 q=abs(p);vec2 s;if(max(q.x,q.y)<${SIZE / 2 - 8}.){s=textureLod(tSlope,p/${SIZE}.+.5,0.).rg;if(distance(p,uDentB.xy)<uDentB.z)s+=vec2(dentH(p+vec2(.2,0))-dentH(p-vec2(.2,0)),dentH(p+vec2(0,.2))-dentH(p-vec2(0,.2)))/.4;}else{float e=60.;s=vec2(macroH(p+vec2(e,0))-macroH(p-vec2(e,0)),macroH(p+vec2(0,e))-macroH(p-vec2(0,e)))/(2.*e);}return normalize(vec3(-s.x,1.,-s.y));}
vec4 cover(vec2 p){vec2 q=abs(p);vec4 c=textureLod(tC,p/${SIZE}.+.5,0.);float e=smoothstep(1900.,2040.,max(q.x,q.y));return mix(c,vec4(1.,.5,.6,.05),e);}
// 離水邊的距離（公尺，負值在水裡，最多 12）
float shoreD(vec2 p){return textureLod(tW,p/4096.+.5,0.).r*16.-4.;}
float yellowF(vec2 p){return textureLod(tW,p/4096.+.5,0.).g;}/* 黃花的範圍 */
// 結局的光波：三圈往外擴散，草尖先亮
/* 河床卵石一層：一顆顆圓石疊在 b 上，石縫留給底下那層；k 是疏密 */vec3 cobble(vec3 b,vec2 p,float s,float k){vec2 c=p/s;ivec2 i=ivec2(floor(c));float a=9.;vec4 hh=vec4(0);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ivec2 q=i+ivec2(x,y);vec4 h=h4i(q);if(h.x>k)continue;vec2 e=vec2(q)+.1+.8*vec2(h.y,fract(h.x*7.3))-c;float t=h.z*3.14,cs=cos(t),sn=sin(t);e=vec2(e.x*cs+e.y*sn,(e.y*cs-e.x*sn)*(1.15+.55*h.w));float r=length(e)/(.34+.26*fract(h.w*5.7));if(r<a){a=r;hh=h;}}float m=smoothstep(1.,.88,a);vec3 g=mix(vec3(.15,.145,.125),vec3(.33,.30,.25),hh.w);g=mix(g,vec3(.27,.19,.12),step(.82,fract(hh.z*3.7))*.6);g*=.42+.66*sqrt(max(0.,1.-a*a*.92));return mix(b*mix(1.,.55,smoothstep(1.45,.9,a)),g,m);}
vec3 pulse(vec2 p){if(uPulse.w<=0.)return vec3(0);float d=distance(p,uPulse.xy),s=0.;for(int i=0;i<3;i++){float r=uPulse.z-float(i)*130.;if(r<0.)continue;float x=(d-r)/(3.+r*.035);s+=exp(-x*x)*(1.-.25*float(i))+.055*(1.-smoothstep(-1.,0.,x))*exp(min(x,0.)*.06);}return vec3(.50,.66,1.)*s*uPulse.w;}
// gF：每像素涵蓋幾個 1 m 雜訊 texel 的 log2，只有地表片段著色器會設定；頂點端維持最細
float gF=-99.;vec4 nzS(vec2 p,float S){return textureLod(tN,p,max(0.,gF-log2(S)));}
vec4 nz(vec2 p){return texture(tN,p);} vec4 nzL(vec2 p,float l){return textureLod(tN,p,l);}
// ---- 天空 LUT：x 方位（相對太陽 -pi..pi），y 仰角（地平線附近較密）----
vec2 skyUV(vec3 d){float az=atan(d.x,-d.z),el=asin(clamp(d.y,-1.,1.));float v=.5+.5*sign(el)*sqrt(abs(el)/(PI*.5));return vec2(az/(2.*PI)+.5,v);}
vec3 skyAt(vec3 d){return textureLod(tSky,skyUV(d),0.).rgb;}
// ---- 風：陣風是在草面上推進的低頻波 ----
/* 巨像落腳推出去的一圈風：草先往外倒、再彈回來。xy 位置、z 半徑、w 力道；uStepB 是包住全部的圓 */
vec2 stepW(vec2 p){if(uStepB.w<=0.||distance(p,uStepB.xy)>uStepB.z)return vec2(0);vec2 s=vec2(0);for(int i=0;i<4;i++){vec4 S=uStepW[i];if(S.w<=0.)continue;vec2 v=p-S.xy;float d=length(v),x=(d-S.z)/(1.8+S.z*.10);if(abs(x)<3.)s+=v/max(d,.1)*S.w*(exp(-x*x)-.42*exp(-sq(x+1.7)*1.3));}return s;}
float gust(vec2 p){vec2 d=uWind.xy,n=vec2(-d.y,d.x);vec2 q=p-d*uTime*8.5;q+=(nzS(p/260.+.2,260.).rg-.5)*46.;vec2 w=vec2(dot(q,d),dot(q,n));float a=nzS(w/vec2(165.,430.),165.).r,b=nzS(w/vec2(74.,190.)+.37,74.).g,c=nzS((p-d*uTime*4.5)/23.,23.).r;float e=sat(smoothstep(.40,.66,a*.60+b*.40)*.92+(c-.5)*.30);if(uPulse.w>0.){float x=(distance(p,uPulse.xy)-uPulse.z)/(2.5+uPulse.z*.03);e=max(e,min(1.,uPulse.w*3.)*exp(-x*x));}return e;}
// ---- 太陽遮蔽 ----
/* 島投在地上與雲上的影子：每座島從太陽方向看過去的真實剪影（含承環、門框、桁架），已依落地距離糊出半影；見 islands.js shadow() */
float islandShade(vec3 p){float s=1.,ik=mix(.16,.85,smoothstep(.16,.50,uSunDir.y));/* 太陽低時幾公里厚的空氣把影子洗淡，黃昏的草原才留得住金光；正午也留一成多的散射光 */for(int i=0;i<${MAX_ISL};i++){vec3 o=p-uIslP[i].xyz;o.y-=uIslR[i].w;vec4 r=uIslS[i];float t=dot(o,uSunDir)*r.w;if(t>0.)continue;vec2 q=vec2(dot(o,uIslX),dot(o,uIslY))*r.w;if(max(abs(q.x),abs(q.y))>.995)continue;s*=1.-textureLod(tIslS,r.xy+(q*.5+.5)*r.z*vec2(1.,4./3.),0.).r*smoothstep(0.,-.35,t)*ik;}return s;}
float cloudCov(vec2 wp){vec2 q=wp+uCloud.yz;float a=textureLod(tN2,q/13000.,0.).r*.62+textureLod(tN2,q/7100.+.21,0.).g*.38;float c=smoothstep(1.-uCloud.x-.04,1.-uCloud.x+.16,a);return c*mix(.10,1.,smoothstep(3600.,8500.,distance(wp,uIslP[0].xz)));}
float cloudShade(vec3 p){float t=(uCloud.w-p.y)/max(uSunDir.y,.12);vec2 q=p.xz+uSunDir.xz*t;return 1.-.66*smoothstep(.12,.55,cloudCov(q));}
float shTap(vec2 uv,float z){return texture(tShadow,vec3(uv,z));}
float csm(vec3 p,vec3 n,float dist){if(uShOn<.5)return 1.;int c=dist<uShR.x?0:dist<uShR.y?1:dist<uShR.z?2:dist<uShR.w?3:4;if(c>3)return 1.;
 float tx=(c==0?uShR.x:c==1?uShR.y:c==2?uShR.z:uShR.w)*2.4/2048.;vec4 q=uShM[c]*vec4(p+n*tx*1.6+uSunDir*tx,1.);vec2 uv=q.xy*.5+.5;if(any(lessThan(uv,vec2(.004)))||any(greaterThan(uv,vec2(.996))))return 1.;
 #ifdef REVZ
 float z=q.z;if(z<=0.)return 1.;
 #else
 float z=q.z*.5+.5;if(z>=1.)return 1.;
 #endif
 uv=(uv+vec2(c&1,c>>1))*.5;vec2 e=vec2(1./4096.);float s=0.;s+=shTap(uv+e*vec2(-.5,-1.5),z);s+=shTap(uv+e*vec2(1.5,-.5),z);s+=shTap(uv+e*vec2(-1.5,.5),z);s+=shTap(uv+e*vec2(.5,1.5),z);s*=.25;
 return mix(s,1.,c==3?smoothstep(uShR.w*.8,uShR.w,dist):0.);}
float farShade(vec3 p){return mix(min(islandShade(p),cloudShade(p)),1.,uFarK);}/* 太陽貼近地平線後光來自整片餘暉，雲影要淡掉 */
// ---- 環境光：六方向 ambient cube ----
vec3 ambient(vec3 n){vec3 q=n*n;return uAmbK*uAmbT*(q.x*texelFetch(tAmb,ivec2(n.x>0.?0:1,0),0).rgb+q.y*texelFetch(tAmb,ivec2(n.y>0.?2:3,0),0).rgb+q.z*texelFetch(tAmb,ivec2(n.z>0.?4:5,0),0).rgb);}
// ---- 空氣：瑞利 + 霾 + 谷地薄霧。無限遠時收斂到天空 LUT 的顏色 ----
vec3 aerial(vec3 col,vec3 wp){vec3 v=wp-uCam;float d=length(v);vec3 r=v/d;
 float H=1400.,y0=max(uCam.y,0.),k=r.y*d/H;float hz=uHaze*exp(-y0/H)*d*(abs(k)>1e-3?(1.-exp(-k))/k:1.);
 float HR=8000.,kr=r.y*d/HR;float ra=d*exp(-y0/HR)*(abs(kr)>1e-3?(1.-exp(-kr))/kr:1.);
 vec3 tau=ra*vec3(5.8e-6,13.5e-6,30e-6)+hz;vec3 T=exp(-tau);
 vec3 hd=normalize(vec3(r.x,max(r.y,.015)*1.,r.z));vec3 sky=skyAt(hd)*uFogTint;/* 日落後低處的空氣在地球的影子裡，只剩頭頂的藍紫天光；照抄地平線的橘色，山腳會像岩漿 */if(uTwK>0.){vec3 cool=texelFetch(tAmb,ivec2(2,0),0).rgb*vec3(.86,.84,1.22);sky=mix(sky,cool+sky*.10,uTwK*.96*exp(-d/80000.));}
 col=col*T+sky*(1.-T);
 if(uMist>0.){/* 濃淡在霧頂的高度取樣、越遠越柔；照地面取樣會被透視壓成一條條，像鹽灘 */float hm=13.,te=(uMistH+9.-uCam.y)/min(r.y,-1e-4),ll=clamp(log2(d/300.),0.,3.5);vec2 mp=(uCam+r*(r.y<0.&&te>0.?min(te,d):d)).xz;float nz1=nzL(mp/1300.+uTime*.0009,3.+ll).r,nz2=nzL(mp/420.-uTime*.0015,3.+ll).g;float y0=uMistH+(nz1-.5)*16.,a=(uCam.y-y0)/hm,b=(wp.y-y0)/hm;float o;if(abs(b-a)<.01)o=exp(-clamp(a,-6.,30.));else o=(exp(-clamp(a,-6.,30.))-exp(-clamp(b,-6.,30.)))/(b-a);float n=.38+.78*smoothstep(.28,.74,nz1*.6+nz2*.4);/* 人在霧裡時減量；往上看的霧收斂到天空色——天空本身沒有霧，不收斂的話遠山與島會變成一片死白 */float od=min(uMist*o*d*n*.72,2.1)*mix(.55,1.,smoothstep(-14.,26.,uCam.y-uMistH)),m=1.-exp(-od),upK=smoothstep(-.012,.045,r.y);m*=1.-.45*upK;
  /* 霧被陽光照亮：朝太陽的方向透亮，雲影落在霧面上是暗的，越厚越白 */float mu=max(dot(r,uSunDir),0.),cs=mix(.52,1.,smoothstep(.26,1.,cloudShade(vec3(mp.x,uMistH,mp.y))));vec3 mc=texelFetch(tAmb,ivec2(2,0),0).rgb*(1.+.26*(uAmbK-1.))*(.62+.22*m)+mix(uSunCol,vec3(dot(uSunCol,vec3(.3,.6,.1))),.42)*cs*(.045+.050*(1.-exp(-od*.7))+.06*mu*mu+.30*pow(mu,10.));col=mix(col,mix(mc,sky,upK*.92),m);}
 return col;}
vec3 envSpec(vec3 r,float rough){vec3 s=skyAt(normalize(vec3(r.x,max(r.y,.02),r.z)));vec3 g=texelFetch(tAmb,ivec2(3,0),0).rgb;vec3 e=mix(g*.7,s,smoothstep(-.12-.4*rough,.1+.4*rough,r.y));return mix(e,ambient(r),sat(rough*1.3-.25));}
// 掠射高光可以比白色亮上百倍，MSAA 平均後仍是全白，輪廓就成了一串亮點；先壓到 2.6 以內
vec3 glint(vec3 c){float m=max(c.r,max(c.g,c.b));return m>1.5?c*(1.5+(m-1.5)/(1.+(m-1.5)*.9))/m:c;}
// 逆光時布料細毛與邊緣透出的一圈亮邊；fs 是太陽有沒有照到
vec3 backRim(vec3 a,vec3 n,vec3 v,float fs){float e=pow(1.-sat(dot(n,v)),2.4);return (a*.9+.006)*uSunCol*fs*e*smoothstep(-.50,.15,dot(n,uSunDir))*sq(sat(dot(-v,uSunDir)));}
/* 逆光輪廓專用的陰影：往外偏 7 公分取樣，否則輪廓那一圈剛好被自己擋住，永遠不亮 */
float rimShade(vec3 p,vec3 n,vec3 v,float d){return dot(-v,uSunDir)>.05?farShade(p)*csm(p+n*.07,n,d):0.;}
struct Surf{vec3 alb;vec3 n;float rough;float metal;float ao;vec3 trans;vec3 emi;float shade;};
// 草原反光：被太陽照亮的草地往上打在巨像的側面與肚子上，太陽低的時候最看得出來
vec3 bounce(vec3 n){return uSunCol/PI*vec3(.150,.136,.074)*(.55-.45*n.y)*mix(.55,1.5,smoothstep(.50,.12,uSunDir.y))*(1.-.6*uNight);}
vec3 light(Surf s,vec3 wp){vec3 v=normalize(uCam-wp),l=uSunDir,h=normalize(l+v);float nl=dot(s.n,l),nv=max(dot(s.n,v),.02),nh=sat(dot(s.n,h)),vh=sat(dot(v,h));
 vec3 f0=mix(vec3(.04),s.alb,s.metal),dif=s.alb*(1.-s.metal);float a=max(s.rough*s.rough,.003),a2=a*a,d=a2/(PI*sq(nh*nh*(a2-1.)+1.));float k=a*.5+.0;float g=1./((max(nl,0.)*(1.-k)+k)*(nv*(1.-k)+k)*4.);vec3 F=f0+(1.-f0)*pow(1.-vh,5.);
 float ln=max(nl,0.);vec3 dir=(dif/PI+min(d*g,60.)*F)*ln;
 dir+=s.trans/PI*(sat(-nl)*.75+.25*pow(sat(dot(-v,l)),4.));
 vec3 c=dir*uSunCol*s.shade;
 vec3 r=reflect(-v,s.n);vec4 rr=s.rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(rr.x*rr.x,exp2(-9.28*nv))*rr.x+rr.y;vec2 ab=vec2(-1.04,1.04)*a4+rr.zw;
 c+=(dif+s.trans*.5)*ambient(s.n)*s.ao+envSpec(r,s.rough)*(f0*ab.x+ab.y)*s.ao*mix(1.,.6+.4*s.shade,.7);
 c+=uCoreGlow*dif*.0; return c+s.emi;}
// 草叢場：0 叢間、1 叢頂。葉片高度、葉色與遠處地表共用（l<0 自動選 mip）
// 草叢座標：先用大尺度雜訊把座標推歪，8 公尺的貼圖才不會在遠處排成格子
vec2 warpQ(vec2 p){return p*mat2(.86,.51,-.51,.86)+(nzS(p/310.+.3,310.).rg-.5)*88.+(nzS(p/97.+.6,97.).gb-.5)*17.;}
float tuftK(vec2 p,float l){vec2 q=warpQ(p);float a,b,c;if(l<0.){a=mix(nz(q/8.3).r,.5,smoothstep(7.2,9.2,gF));b=mix(nz(q/2.7+.31).g,.5,smoothstep(5.2,7.2,gF));c=nz(q/21.+.7).r;}else{a=nzL(q/8.3,l).r;b=nzL(q/2.7+.31,l).g;c=nzL(q/21.+.7,l).r;}return smoothstep(.34,.66,a*.42+b*.33+c*.25);}
// ---- 草色：地表著色器與草葉共用，遠近才接得起來 ----
// 品種：x 藍綠薹草、y 紅褐抽穗草、z 嫩綠新草（公尺級色塊，邊緣用小尺度雜訊打散）
// 燈心草：深色直挺的草墩，一格約 1.9 m，成片長在濕一點的地方；草、地表共用
float rush(vec2 p,vec4 cv){float z=smoothstep(.46,.56,nzS(p/113.+.45,113.).g*.62+nzS(p/27.+.15,27.).r*.38+(cv.g-.5)*.10)*smoothstep(.09,.16,cv.b)*(1.-smoothstep(.10,.35,cv.a))*smoothstep(.10,.22,cv.r);return z<=0.?0.:z*smoothstep(.56,.72,nzS(p*mat2(.93,.37,-.37,.93)/52.,52.).b);}
// 草墩的顏色：濕地是深藍綠的燈心草，乾坡是乾黃的叢生禾草；w = 乾黃的程度
vec4 rushCol(vec2 p,vec4 cv){float b=smoothstep(.45,.55,nzS(p/231.+.35,231.).b*.7+nzS(p/19.+.4,19.).b*.3+(.5-cv.g)*.12);return vec4(mix(vec3(.026,.058,.036),vec3(.245,.205,.098),b),b);}
// 叢面明暗：草叢朝太陽的一側亮、背後暗（草沒有進陰影貼圖，靠這個讀出一墩一墩的起伏）。太陽越低越明顯
float relief(vec2 a,float r8,float r21){float l=length(uSunDir.xz);vec2 m=uSunDir.xz/max(l,.05)*mat2(.86,.51,-.51,.86);float d=(nzS((a+m*.75)/8.3,8.3).r-r8)*3.1+(nzS((a+m*2.)/21.+.7,21.).r-r21)*4.4;return clamp(1.-d*smoothstep(.1,.75,l)*1.2,.46,1.34);}
float relief(vec2 p){vec2 a=warpQ(p);return relief(a,nzS(a/8.3,8.3).r,nzS(a/21.+.7,21.).r);}
vec3 species(vec2 p){vec4 a=nzS(p/53.+.21,53.),b=nzS(p/12.7+.6,12.7);float e=b.r*.34;return vec3(smoothstep(.50,.60,a.r*.66+e),smoothstep(.51,.62,a.g*.66+b.g*.34),smoothstep(.53,.62,nzS(p/29.+.8,29.).g*.66+e));}
// 花的遠色：rgb 是顏色，a 是濃度
vec4 bloomC(vec2 p,float a){float yw=smoothstep(.15,.8,yellowF(p));vec3 c=mix(vec3(.62,.50,.30),mix(vec3(.55,.20,.32),vec3(.34,.26,.60),nzL(p/61.,0.).g),smoothstep(.40,.62,nzL(p/143.,0.).r));return vec4(mix(c,vec3(.74,.60,.10),yw),max(smoothstep(.22,.90,a),yw*(.25+.65*smoothstep(.36,.62,nzL(p/19.,0.).g*.6+nzL(p/7.1+.3,0.).b*.4)))*(.30+.46*smoothstep(.42,.72,nzL(p/6.3,0.).r)));}
vec3 grassCol(vec2 p,vec4 cv,out float dry){vec4 a=nzS(p/420.,420.),b=nzS(p/83.+.13,83.),c=nzS(p/17.+.7,17.);
 dry=sat(.19+(a.r-.5)*2.3+(b.g-.5)*1.3+(c.r-.5)*.45-(cv.g-.45)*1.05);
 vec3 lush=vec3(.060,.104,.022),mid=vec3(.112,.138,.036),str=vec3(.232,.198,.086);
 vec3 g=mix(lush,mid,smoothstep(.0,.5,dry));g=mix(g,str,smoothstep(.42,1.,dry)*.85);vec3 sp=species(p);g=mix(g,vec3(.128,.172,.040),sp.z*.55*(1.-dry));g=mix(g,vec3(.058,.112,.046),sp.x*.55);g=mix(g,vec3(.200,.132,.080),sp.y*.40);return g*(.86+.28*b.r);}
`;
export const FULL_VS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
let REVZ = false; export const setRevZ = v => { REVZ = v; };
export const revZ = () => REVZ;
// 世界材質：自動帶共用 uniform
export function worldMat({ vs, fs, uniforms = {}, defines = {}, ...o }) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...uniforms }, defines: { ...(REVZ ? { REVZ: 1 } : {}), ...defines },
    vertexShader: COMMON + vs, fragmentShader: COMMON + 'layout(location=0) out vec4 oC;\n' + fs, ...o });
}
// 全螢幕 pass
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; const sc = new THREE.Scene(); sc.add(mesh);
export function fsMat(fs, uniforms = {}, o = {}) { return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;precision highp sampler2D;precision highp sampler3D;in vec2 vUv;layout(location=0) out vec4 oC;\n' + fs, depthTest: false, depthWrite: false, ...o }); }
export function pass(r, mat, target, layer = 0) { mesh.material = mat; r.setRenderTarget(target, layer); r.render(sc, cam); }
export const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o });
