// 體積雲：半解析度光線步進，讀場景深度，所以雲會切過島的底部、也會被山擋住
import * as THREE from 'three';
import { U, COMMON, fsMat, pass, rt, revZ } from './glsl.js';
const HEAD = COMMON.replace(/precision[^;]+;/g, '');
const N3 = /* glsl */`uniform float uZ;uint P(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
vec3 H3(ivec3 p,int per,uint s){p=((p%per)+per)%per;uint a=P(uint(p.x)+P(uint(p.y)+P(uint(p.z)+P(s))));uint b=P(a),c=P(b);return vec3(a,b,c)/4294967296.;}
float W(vec3 p,int per,uint s){p*=float(per);vec3 i=floor(p),f=p-i;float d=9.;for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 o=vec3(x,y,z);vec3 e=o+H3(ivec3(i+o),per,s)-f;d=min(d,dot(e,e));}return 1.-min(sqrt(d),1.);}
float G(vec3 p,int per,uint s){p*=float(per);vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);float r=0.;for(int k=0;k<8;k++){vec3 o=vec3(k&1,(k>>1)&1,k>>2);vec3 g=normalize(H3(ivec3(i+o),per,s)*2.-1.+1e-4);vec3 w=mix(1.-u,u,o);r+=w.x*w.y*w.z*dot(g,f-o);}return r;}`;
export class Clouds {
  constructor(P) {
    this.P = P; const r = P.r, mk = (n, fs) => { const t = new THREE.WebGL3DRenderTarget(n, n, n, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = THREE.RepeatWrapping; const m = fsMat(N3 + fs, { uZ: { value: 0 } }); for (let z = 0; z < n; z++) { m.uniforms.uZ.value = (z + .5) / n; pass(r, m, t, z); } return t; };
    this.base = mk(96, `void main(){vec3 p=vec3(vUv,uZ);float pn=0.,a=1.,n=0.;for(int i=0;i<4;i++){pn+=a*G(p,4<<i,uint(i)+3u);n+=a;a*=.5;}pn=clamp(pn/n*1.4+.5,0.,1.);float w1=W(p,5,9u),w2=W(p,10,19u),w3=W(p,20,29u);float w=w1*.6+w2*.27+w3*.13;float pw=clamp((pn-(w-1.))/(2.-w),0.,1.);oC=vec4(mix(pw,w,.35),w1,w2,w3);}`);
    this.det = mk(32, `void main(){vec3 p=vec3(vUv,uZ);float a=W(p,4,51u),b=W(p,8,61u),c=W(p,16,71u);oC=vec4(a*.6+b*.27+c*.13,a,b,c);}`);
    const D = revZ() ? { REVZ: 1 } : {}; this.u = { ...U, tB: { value: this.base.texture }, tDt: { value: this.det.texture }, tZ: { value: null }, uIVP: { value: new THREE.Matrix4() }, uFr: { value: 0 }, uNS: { value: 300 }, uLS: { value: 5 }, uSt: { value: 1 }, uCSun: { value: new THREE.Vector3(0, 1, 0) }, uCCol: { value: new THREE.Vector3() }, uTop: { value: 3500 } };
    this.mat = fsMat(HEAD + /* glsl */`precision highp sampler3D;uniform sampler3D tB,tDt;uniform sampler2D tZ;uniform mat4 uIVP;uniform float uFr,uTop;uniform int uNS,uLS;uniform float uSt;uniform vec3 uCSun,uCCol;
     /* 遠雲的雲底高低與疏密（每一步更新一次）：全部同高同密的話，透視壓縮後就是一條條等距橫紋 */float gO=0.,gC=1.,gB=0.;
     float dens(vec3 p,bool fine,float soft){vec2 q=p.xz+uCloud.yz;float bk=0.,cl=0.;for(int i=0;i<7;i++){vec2 e=(p.xz-uIslP[i].xz)/(uIslR[i].x*1.75);float r=dot(e,e);if(r>1.)continue;cl=max(cl,smoothstep(1.,.35,r));float yb=uIslP[i].y-uIslR[i].y*2.9;float y=(p.y-yb)/(uIslR[i].x*.050+55.);float an=atan(e.y,e.x);float sd=smoothstep(.15,.9,sin(an*1.+float(i)*2.4+1.1)*.6+sin(an*2.-float(i))*.4);bk=max(bk,(1.-r)*exp(-y*y)*sd);}
      float c=0.,g=0.;float h=(p.y-uCloud.w-gO)/(uTop-uCloud.w);if(h>0.&&h<1.){vec2 wb=vec2(sin(p.y*.0041+q.y*.0019),sin(p.y*.0047+q.x*.0023+2.1))*240.+vec2(sin(p.y*.0113+q.x*.0061+.7),sin(p.y*.0097+q.y*.0067))*90.;c=min(cloudCov(p.xz+wb)*gC,1.);c=max(0.,c-cl*.45);float ht=h/(.16+.84*c);g=ht<1.?smoothstep(0.,.05,h)*(1.-pow(ht,1.7)):0.;}float cg=max(sqrt(c)*g*mix(.76,.80,gB),bk*.60);if(cg<=.02)return 0.;h=sat(h);
      vec3 w=vec3(q.x,p.y*1.25,q.y);vec4 b=textureLod(tB,vec3(w.x*.809+w.z*.588,w.y,w.z*.809-w.x*.588)/3300.,0.);float n=smoothstep(.34,.74,b.r);if(gB>0.)n=mix(n,smoothstep(.36,.68,textureLod(tB,vec3(w.x*.809+w.z*.588,w.y*1.3,w.z*.809-w.x*.588)/9700.+.43,0.).r),gB*.62);float d=n-(1.-cg);if(d<=0.)return 0.;
      /* 中尺度：花椰菜般一團團往外鼓（沃利噪聲的格心是凸的），上面鼓得多、雲底較平 */
      vec4 m=textureLod(tB,w/1320.+.37,0.);float bl=sat((m.g*.50+m.b*.32+m.a*.18-.30)*2.4);d-=(1.-bl)*mix(.08,.30,sat(h*4.))*(1.-sat(d*.8));if(d<=0.)return 0.;float gn=soft;
      if(fine){vec3 wd=w+vec3(uTime*3.,-uTime*2.,0.);vec3 a=textureLod(tDt,wd/640.,0.).gba,f=textureLod(tDt,wd.zxy/171.+.3,0.).gba;float pd=distance(p,uCam),nr=smoothstep(11000.,3000.,pd),n2=smoothstep(5200.,1800.,pd);float e=a.x*.34+a.y*.24+f.x*.20+mix(.11,f.y*.22,nr);if(n2>0.){vec2 k=textureLod(tDt,wd.yzx/61.+.7,0.).gb;e+=((k.x*.6+k.y*.4)-.52)*.42*n2;}e=sat((e-.30)*2.5);gn=mix(6.,3.6,n2);d-=mix(e*.6,1.-e,sat(h*7.))*.34*(1.-sat(d*1.35));}return sat(d*gn);}
     float hg(float c,float g){return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5));}
     void main(){/* 半解析度像素中心剛好落在四個深度格的交角，偏半格才不會取樣搖擺 */float z=textureLod(tZ,vUv+.5/vec2(textureSize(tZ,0)),0.).r;vec4 q=uIVP*vec4(vUv*2.-1.,
      #ifdef REVZ
      max(z,1e-7)
      #else
      z*2.-1.
      #endif
      ,1.);vec3 wp=q.xyz/q.w;vec3 r=normalize(wp-uCam);float sd=distance(wp,uCam);
      #ifdef REVZ
      if(z<=1e-7)sd=1e9;
      #else
      if(z>=1.)sd=1e9;
      #endif
      oC=vec4(0,0,0,1);if(r.y<=.004&&uCam.y<950.){return;}
      float t0=(950.-uCam.y)/r.y,t1=(uTop-uCam.y)/r.y;if(t0>t1){float k=t0;t0=t1;t1=k;}t0=max(t0,0.);t1=min(t1,min(sd,t0+26000.));if(t1<=t0||t0>46000.)return;
      float jit=ign(gl_FragCoord.xy+uFr*5.588),jl0=ign(gl_FragCoord.yx+uFr*5.588+31.);float T=1.;vec3 C=vec3(0);float md=0.,mw=0.;float mu=dot(r,uCSun);
      float ph=mix(hg(mu,.72),hg(mu,-.22),.42)+.05;vec3 amb=texelFetch(tAmb,ivec2(2,0),0).rgb,gnd=texelFetch(tAmb,ivec2(3,0),0).rgb;
      /* 日落後背對夕陽那一側：地球的影子從雲底往上爬，只剩雲頂是粉紅的 */float es=uTwK*smoothstep(.35,-.55,mu);float t=t0,gone=0.;bool in_=false;t+=jit*clamp(t0*.012,40.,220.);
      for(int i=0;i<uNS;i++){if(t>=t1)break;float dt=clamp(t*.0050,16.,150.)*uSt;vec3 p=uCam+r*t;if(t>5000.){vec2 k=textureLod(tN,(p.xz+uCloud.yz)/27000.+.3,2.).rg;float w=smoothstep(5000.,13000.,t);gO=(k.r-.40)*900.*w;gC=mix(1.,smoothstep(.36,.60,k.g)*1.4,w*.88);/* 遠處併成幾座大雲堆，中間留大片空檔；到處都是一樣大的小雲像爆米花 */gB=w;}
       if(!in_){if(dens(p,false,6.)<=0.){t+=dt*4.;continue;}in_=true;t-=dt*3.6*(.35+.65*jit);gone=0.;t=max(t,t0);continue;}
       float d=dens(p,true,6.);if(d<=.002){gone+=1.;if(gone>7.)in_=false;}else gone=0.;if(d>.002){float s=d*.030;float od=0.,sl=uLS<5?42.:34.;/* 朝太陽走的每一段在段內隨機取點、越遠越柔：固定取點會讓雲底出現一圈圈迷彩般的色塊 */float lt=0.,jl=fract(jl0+float(i)*.618);for(int j=0;j<uLS;j++){vec3 lp=p+uCSun*(lt+sl*(.25+jl));od+=dens(lp,j<2,j<2?6.:j<3?3.:2.2)*sl*(j<3?.0165:.021);lt+=sl;sl*=uLS<5?2.4:2.;jl=fract(jl+.382);}
        float h=sat((p.y-uCloud.w)/(uTop-uCloud.w));vec3 S=vec3(0);float A=1.,B=1.;for(int o=0;o<3;o++){S+=A*exp(-od*B)*mix(ph,1./(4.*PI),float(o)*.4);A*=.46;B*=.30;}
        float pw=1.-exp(-d*5.-h*2.);vec3 l=uCCol*S*mix(1.42,.75,uNight)*mix(1.,mix(.30,1.35,smoothstep(.0,.55,h)),es)*mix(1.,pw,.72)*mix(.26,1.,islandShade(p))/* 島影裡的雲仍有四周雲光滲進來，不會黑成墨漬 */+amb*(.16+.84*sq(h))*.55*(.55+.45*exp(-od*.5))+(gnd*.07+amb*vec3(.80,1.,1.22)*.30)*(1.-h)*.55+uCoreGlow*(.0012*(1.-h)+.011*exp(-sq(distance(p.xz,uIslP[0].xz)/(uIslR[0].x*1.3))));
        float st=exp(-s*dt);C+=T*l*(1.-st);float w=T*(1.-st);md+=t*w;mw+=w;T*=st;if(T<.01){T=0.;break;}}t+=dt;}
      if(mw>0.){md/=mw;float al=1.-T;vec3 ap=aerial(C/max(al,1e-4),uCam+r*md);float fa=(1.-smoothstep(26000.,45000.,md))*mix(1.,.70,smoothstep(8000.,26000.,md));oC=vec4(ap*al*fa,1.-al*fa);}}`, this.u, { defines: D });
    // 依深度挑選的上採樣，島的邊緣不會有光暈
    this.mix = fsMat(/* glsl */`uniform sampler2D tS,tC,tZ,tZh;uniform vec2 uLo;float lin(float z){
      #ifdef REVZ
      return 1./max(z,1e-7);
      #else
      return 1./max(1.-z,1e-7);
      #endif
      }
      vec4 up(float z){vec2 p=vUv*uLo-.5,i=floor(p),f=p-i;vec4 c=vec4(0);float w=0.;for(int k=0;k<4;k++){vec2 o=vec2(k&1,k>>1);vec2 u=(i+o+.5)/uLo;float zz=lin(texture(tZ,u+.5/vec2(textureSize(tZ,0))).r);float a=mix(1.-f.x,f.x,o.x)*mix(1.-f.y,f.y,o.y)+.001;/* 容差要放寬到 1.5%：太嚴時奇數欄剛好對到同一深度就整格照抄、偶數欄用混的，島緣會冒出兩像素一齒的梳子 */a*=1./(1.5e-2+abs(zz-z)/max(z,zz));c+=texture(tC,u)*a;w+=a;}return c/w;}
      /* 深度是單一取樣、顏色是 MSAA：輪廓上的像素改用鄰點深度各算一次再平均，島緣才不會有階梯 */
      void main(){float z=lin(texture(tZ,vUv).r);vec4 c=up(z);vec2 e=.5/uLo*1.02;float wt=1.;for(int k=0;k<4;k++){vec2 o=k==0?vec2(e.x,0.):k==1?vec2(-e.x,0.):k==2?vec2(0.,e.y):vec2(0.,-e.y);float zn=lin(texture(tZ,vUv+o).r);if(abs(zn-z)>.12*min(z,zn)){c+=up(zn)*.42;wt+=.42;}}c/=wt;/* 半解析度放大會把雲緣抹開：往外推，但夾在鄰點的範圍內，邊緣變利而不生光暈 */if(wt<1.01&&c.a<.999){vec2 l=1./uLo;vec4 a=texture(tC,vUv+vec2(l.x,0.)),b=texture(tC,vUv-vec2(l.x,0.)),d=texture(tC,vUv+vec2(0.,l.y)),g=texture(tC,vUv-vec2(0.,l.y));vec4 mn=min(min(a,b),min(d,g)),mx=max(max(a,b),max(d,g));c=clamp(c+(c-(a+b+d+g)*.25)*1.5,min(mn,c),max(mx,c));}vec3 o=texture(tS,vUv).rgb;if(any(isnan(c))||any(isinf(c)))c=vec4(0,0,0,1);if(any(isnan(o))||any(isinf(o)))o=vec3(0);oC=vec4(min(o,vec3(4000.))*c.a+c.rgb,1.);}`, { tS: { value: null }, tC: { value: null }, tZ: { value: null }, tZh: { value: null }, uLo: { value: new THREE.Vector2() } }, { defines: D });
    // 4x4 交錯雜訊的去除
    this.blur = fsMat(/* glsl */`uniform sampler2D tC,tZ;uniform vec2 uPx;uniform float uK;float Z(vec2 u){float z=texture(tZ,u+.1*uPx).r;
      #ifdef REVZ
      return 1./max(z,1e-7);
      #else
      return 1./max(1.-z,1e-7);
      #endif
      }
      void main(){vec4 c=texture(tC,vUv),s=c*.02;float w=.02,z0=Z(vUv); /* 中心保底：鄰點全被剔除時不會 0/0 */for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec2 u=vUv+(vec2(x,y)-.5)*uPx;vec4 q=texture(tC,u);float z=Z(u);vec2 g=vec2(x,y)-.5;float k=exp(-dot(g,g)*uK)*exp(-abs(q.a-c.a)*3.)*(abs(z-z0)>.2*min(z,z0)?0.:1.);s+=q*k;w+=k;}oC=s/w;}`, { tC: { value: null }, tZ: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: .34 } }, { defines: D });
  }
  setSize(w, h) { this.t0?.dispose(); this.t1?.dispose(); this.t2?.dispose(); const a = Math.max(2, w >> 1), b = Math.max(2, h >> 1); this.t0 = rt(a, b); this.t1 = rt(a, b); this.t2 = rt(w, h); }
  render(r, src, depth, cam) { const u = this.u; u.tZ.value = depth; u.uIVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); /* 有時間累積時雜訊每格輪替，空間模糊可以收窄 */ const ta = this.P.taaOn; u.uFr.value = ta ? this.P.taa.n % 16 : 0; this.blur.uniforms.uK.value = ta ? .85 : .34; /* 低畫質：步距 1.6 倍、朝太陽取四點 */ const lo = this.P.q.rays === 0; u.uSt.value = lo ? 1.6 : 1; u.uLS.value = lo ? 4 : 5; u.uCSun.value.copy(this.P.sky.cSun); u.uCCol.value.copy(this.P.sky.cCol); this.P.mark('cloud'); pass(r, this.mat, this.t0); this.blur.uniforms.tC.value = this.t0.texture; this.blur.uniforms.tZ.value = depth; this.blur.uniforms.uPx.value.set(1 / this.t0.width, 1 / this.t0.height); pass(r, this.blur, this.t1); const m = this.mix.uniforms; m.tS.value = src; m.tC.value = this.t1.texture; m.tZ.value = depth; m.uLo.value.set(this.t1.width, this.t1.height); pass(r, this.mix, this.t2); if (this.after) { const q = this.afterU; q.tZb.value = depth; q.tClb.value = this.t1.texture; q.uRb.value.set(this.t2.width, this.t2.height); const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(this.t2); r.render(this.after, cam); r.autoClear = ac; } this.P.mark('post'); return this.t2.texture; }
}
