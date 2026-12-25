// 程式建模工具：合併幾何＋頂點材質屬性（顏色、粗糙度、金屬度）
import * as THREE from 'three';
import { worldMat } from '../render/glsl.js';
import { WR } from './physics.js';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; }
  add(g, o = {}) { const { m = null, color = 0x888888, rough = .5, metal = 0 } = o; const G = g.index ? g : g, k = this.p.length / 3, P = G.attributes.position, N = G.attributes.normal, v = V(0, 0, 0), nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null, c = new THREE.Color(color), CA = G.attributes.color; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i); if (nm) v.applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); if (CA) this.c.push(CA.getX(i), CA.getY(i), CA.getZ(i)); else this.c.push(c.r, c.g, c.b); this.m.push(rough, metal); } if (G.index) for (const i of G.index.array) this.i.push(i + k); else for (let i = 0; i < P.count; i++) this.i.push(i + k); return this; }
  tube(a, b, r0, r1 = r0, o = {}, seg = 12) { const d = b.clone().sub(a), L = d.length(); const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, !!o.open); const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(o.sx || 1, 1, o.sz || 1)); return this.add(g, { ...o, m }); }
  curve(pts, r, o = {}, seg = 24, rs = 8) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rs), o); }
  box(c, s, o = {}, q) { return this.add(new THREE.BoxGeometry(s.x, s.y, s.z), { ...o, m: new THREE.Matrix4().compose(c, q || new THREE.Quaternion(), V(1, 1, 1)) }); }
  ball(c, s, o = {}, q, a = 20, b = 14) { return this.add(new THREE.SphereGeometry(1, a, b), { ...o, m: new THREE.Matrix4().compose(c, q || new THREE.Quaternion(), s) }); }
  // 圓角盒
  rbox(c, s, r, o = {}, q) { const g = new THREE.BoxGeometry(1, 1, 1, 8, 8, 8), P = g.attributes.position, N = g.attributes.normal, h = V(s.x / 2 - r, s.y / 2 - r, s.z / 2 - r), v = V(0, 0, 0), w = V(0, 0, 0); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); v.set(v.x * s.x, v.y * s.y, v.z * s.z); w.set(Math.max(-h.x, Math.min(h.x, v.x)), Math.max(-h.y, Math.min(h.y, v.y)), Math.max(-h.z, Math.min(h.z, v.z))); v.sub(w).normalize(); N.setXYZ(i, v.x, v.y, v.z); w.addScaledVector(v, r); P.setXYZ(i, w.x, w.y, w.z); } return this.add(g, { ...o, m: new THREE.Matrix4().compose(c, q || new THREE.Quaternion(), V(1, 1, 1)) }); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.m, 2)); g.setIndex(this.i); return g; }
}
const FS = /* glsl */`in vec3 vW,vN,vC,vP,vO;in vec2 vM;uniform float uMud,uCloth,uClear,uDeco;
 /* 布料起伏（xyz）與深淺（w）；k 是布面座標 */
 vec4 cl(vec2 k,vec3 n,vec3 t){vec2 S=vec2(3.1,4.6),e=vec2(.006,0.);float w=nz(k*S).r;return vec4(t*(w-nz((k+e.xy)*S).r)+cross(n,t)*(w-nz((k+e.yx)*S).r),(.90+.20*nz(k*1.9).g)*(.94+.12*nz(k*46.).a));}
 void main(){vec3 n=normalize(vN),v=normalize(uCam-vW);if(!gl_FrontFacing)n=-n;vec3 Ng=n;vec3 a=vC;float r=vM.x,me=vM.y;
  vec4 q=nz(vP.xy*2.3+vP.zz*1.7),q2=nz(vP.zy*7.+vP.xx*3.1);
  /* 車架塗裝：上亮下深的漸層、下管三道斜槓、上管一條細線。座標 (往前, 離地高) */
  if(uDeco>2.5){/* 鞋：-z 朝前。鞋頭、後跟、鞋舌、鞋帶孔片、鞋口襯墊各一片，邊界在像素端切 */
   float X=abs(vP.x),Y=vP.y,Z=vP.z,o=vC.g,f=max(fwidth(Y)+fwidth(Z),1e-5),nr=1.-smoothstep(1.5,4.,distance(vW,uCam));
   if(abs(r-.82)<.004){float dT=-.108-Z+Y*.30+X*X*7.,dH=.056-length(vec2(Z-.108,(Y-.010)*.92)),dV=min(.0145-length(vec2(X,Z-clamp(Z,-.066,.05))),(Y-.045)*2.),dE=min(dV+.0135,.034-Z),dC=Y-(.0925+.010*smoothstep(.02,.09,Z));
    vec3 base=vec3(.105,.114,.088),dk=vec3(.021,.024,.028);a=base*(.93+.14*q2.g);
    {vec2 g=(vP.zy+vec2(Y*.5,0.))/.0052;vec2 h=fract(g)-.5;float fz=smoothstep(-.100,-.090,Z)*smoothstep(-.012,-.022,Z)*smoothstep(.016,.021,Y)*smoothstep(.026,.031,X);a*=1.-.62*fz*nr*smoothstep(.24,.15,length(h))*smoothstep(1.2,.5,fwidth(g.x)+fwidth(g.y));}
    #define PN(d,c) a=mix(a,c,smoothstep(-f,f,d));a*=1.-.50*smoothstep(.0022,.0,abs(d+.0006))*nr;a=mix(a,vec3(.30,.28,.22),nr*.75*smoothstep(.0007+f,.0007,abs(d-.0030))*smoothstep(.25,.40,abs(fract((Z*.8+Y+vP.x)/.0052)-.5)))
    PN(dH,dk*1.25);PN(dT,dk);PN(dE,vec3(.046,.050,.046));
    a=mix(a,vec3(.030,.033,.037)*(.8+.4*step(.5,fract(Y*160.))*nr),smoothstep(-f,f,dV));a*=1.-.55*smoothstep(.0026,.0,abs(dV));
    {float zi=clamp(floor((Z+.060)/.0145+.5),0.,5.)*.0145-.060,e=length(vec2(X-.0212,Z-zi));e+=step(Y,.05);a=mix(a,vec3(.16,.16,.15),smoothstep(.0036+f,.0036,e));a=mix(a,vec3(.006),smoothstep(.0021+f,.0021,e));}
    a=mix(a,vec3(.033,.036,.040),smoothstep(-f,f,dC));a*=1.-.45*smoothstep(.0018,.0,abs(dC));a=mix(a,vec3(.44,.115,.030),smoothstep(-f,f,min(.0065-X,Z-.085)));/* 後跟拉帶 */a*=o;}
   else if(abs(r-.85)<.004){float ft=smoothstep(-.105,-.125,Z);a=vec3(.60,.55,.45)*(.90+.18*q2.r);a*=1.-.42*nr*smoothstep(.0011+f*.5,.0004,abs(Y+.0012))-.30*nr*ft*smoothstep(-.0030,-.0040,Y)*smoothstep(.2,.35,abs(fract((Z+vP.x*1.4)/.0046)-.5));a=mix(a,vec3(.012,.011,.010),smoothstep(f,-f,Y+.0098));}
  }else if(uDeco>.5){vec2 p=vec2(-vP.z,vP.y+${WR.toFixed(4)});float lo=uDeco>1.5?1.:smoothstep(.80,.42,p.y);bool dark=dot(a,vec3(1))<.03;if(!dark){a*=mix(vec3(1.12),vec3(.56,.70,.84),lo);
   if(uDeco<1.5&&abs(vP.x)>.009){vec2 d=p-vec2(.30,.862);float u=dot(d,vec2(-.570,-.821)),w=dot(d,vec2(.821,-.570)),f=fwidth(u)+1e-4,g=(u+w*.62-.095)/.021,b=0.;if(abs(w)<.055&&g>0.&&g<4.){float k=fract(g),e=f/.021;b=smoothstep(0.,e,k)*smoothstep(.62-g*.09,.62-g*.09-e,k);}vec2 d2=p-vec2(.285,.918);float u2=dot(d2,vec2(-.920,-.391)),w2=dot(d2,vec2(-.391,.920));b=max(b,smoothstep(.0022+f,.0022,abs(w2-.002))*smoothstep(.07,.075,u2)*smoothstep(.40,.39,u2));a=mix(a,vec3(.56,.44,.24),b*.9);}}}
  bool skin=me<-.5;if(skin){me=0.;/* 臉：座標是頭部自己的（-z 朝前，嘴在 y=.043）。毛孔、斑駁、鬍渣、法令紋 */
   float ds=distance(vW,uCam),nr=1.-smoothstep(1.1,3.4,ds),ax=abs(vP.x),y=vP.y,ft=smoothstep(-.02,-.06,vP.z);vec2 k=mix(vP.xy,vP.zy,smoothstep(.45,.75,abs(vO.x)));
   a*=.90+.20*q2.r;a=mix(a,a*vec3(1.05,.88,.82),smoothstep(.42,.72,nz(k*8.+.3).g)*.40*ft);a=mix(a,a*vec3(1.10,.78,.70),ft*(exp(-dot(vec2(ax-.040,y-.076),vec2(ax-.040,y-.076))/.00030)*.26+exp(-(vP.x*vP.x+(y-.074)*(y-.074))/.00014)*.22));
   float lip=smoothstep(.75,1.2,length(vec2(ax/.0215,(y-.0435)/.0092))),bd=smoothstep(.060,.036,y-ax*.42)*smoothstep(-.030,.004,y)*smoothstep(.022,-.018,vP.z),ms=smoothstep(.0090,.0030,abs(y-.0570))*smoothstep(.031,.017,ax)*ft;float be=max(bd,ms)*lip,st=nz(k*27.).a;
   a=mix(a,a*vec3(.56,.57,.63),be*.50);a=mix(a,vec3(.040,.030,.026),be*smoothstep(.52,.68,st)*.50*nr);
   {vec2 q0=vec2(ax,y)-vec2(.0150,.0690),dd=vec2(.0130,-.0240);float h=clamp(dot(q0,dd)/dot(dd,dd),0.,1.);a*=1.-.26*ft*smoothstep(.0045,.0,length(q0-dd*h))*(1.-h*.55);}
   vec3 t=normalize(cross(n,vec3(.1,1.,.2)));float w0=nz(k*24.).a;n=normalize(n+(t*(w0-nz((k+vec2(.0005,0.))*24.).a)+cross(n,t)*(w0-nz((k+vec2(0.,.0005))*24.).a))*.13*nr);r=.50-.10*ft*exp(-(vP.x*vP.x)/.0004)+.16*be+.10*(w0-.5);}
  if(uCloth>0.){
   if(!skin){vec3 t=normalize(cross(n,vec3(.1,1.,.2)));vec4 q3=mix(cl(vP.zy+vP.x*.3,n,t),cl(vP.xy+vP.z*.3+.37,n,t),smoothstep(.40,.75,abs(vO.z)));n=normalize(n+uCloth*3.2*q3.xyz);a*=q3.w;}}
  else {r=clamp(r+(q2.r-.5)*.18,.05,1.);}
  float mu=uMud;bool tire=uMud>.8;if(tire)mu*=.42+1.05*nz(vP.zy*1.6+.3).r;float mud=smoothstep(.50,.80,nz(vP.zy*11.+vP.xx*5.).r*.55+q2.g*.30+mu*.42-.08)*mu;/* 胎紋頂端磨乾淨，泥留在溝裡 */if(tire)mud*=mix(1.,.38,smoothstep(${(WR-.0045).toFixed(4)},${(WR-.0015).toFixed(4)},length(vP.yz)));a=mix(a,vec3(.12,.085,.05),mud*.8);r=mix(r,.95,mud);me*=1.-mud;
  /* 細管、鏈條的法線在一個像素裡轉太快，高光會碎成白點：把變化量加進粗糙度 */vec3 dx=dFdx(Ng),dy=dFdy(Ng);float va=min(.6,(dot(dx,dx)+dot(dy,dy))*.55);r=min(1.,sqrt(r*r+va));
  float dist=distance(vW,uCam);Surf s;s.alb=a;s.n=n;s.rough=r;s.metal=me;s.ao=.62+.38*smoothstep(-.9,.6,n.y+.25);s.emi=vec3(0);s.trans=vec3(0);s.shade=farShade(vW)*csm(vW+Ng*.006,Ng,dist)*smoothstep(.0,.12,dot(Ng,uSunDir));
  vec3 c=light(s,vW);if(skin){float gl=dot(Ng,uSunDir);c+=a*vec3(.26,.085,.05)/PI*uSunCol*farShade(vW)*smoothstep(-.22,.10,gl)*(1.-smoothstep(.10,.50,gl))*.13;}float rim=pow(1.-max(dot(n,v),0.),3.);c+=rim*uCloth*a*ambient(-v)*.6;if(uCloth>0.&&!skin)c=min(c,a*6.+.006*uSunCol);
  if(uClear>0.){/* 珠光：斜看時偏冷偏亮 */float fr=pow(1.-sat(dot(n,v)),2.);c+=a*ambient(n)*vec3(.25,.50,.60)*fr*(1.-mud);vec3 h=normalize(v+uSunDir);float nh=sat(dot(n,h));float F=.04+.96*pow(1.-sat(dot(n,v)),5.);c+=envSpec(reflect(-v,n),.08)*F*uClear*(1.-mud)+uSunCol*s.shade*pow(nh,900.)*6.*sat(1.-va*8.)*uClear*sat(dot(n,uSunDir));}
  c+=backRim(a,Ng,v,rimShade(vW,Ng,v,dist))*2.6;oC=vec4(aerial(glint(c),vW),1.);}`;
let GH = false; export const ghostMode = v => { GH = v; }; export const ghostFS = () => GH ? GFS : null;
// 幽靈車先只寫深度，再畫顏色：否則衣服、身體、背包一層層透出來，會變成一團線框
export function ghostPrepass(root) { const L = []; root.traverse(o => { if (o.isMesh) L.push(o); }); for (const o of L) { const s = o.material, m = new THREE.ShaderMaterial({ glslVersion: s.glslVersion, uniforms: s.uniforms, defines: s.defines, vertexShader: s.vertexShader, fragmentShader: s.fragmentShader, side: s.side, transparent: true, colorWrite: false, depthWrite: true }); const p = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, m, o.count) : new THREE.Mesh(o.geometry, m); if (o.isInstancedMesh) p.instanceMatrix = o.instanceMatrix; p.frustumCulled = false; p.renderOrder = 970; o.renderOrder = 971; o.add(p); } }
const GFS = `in vec3 vW,vN,vC,vP;in vec2 vM;uniform float uExposure;void main(){vec3 n=normalize(vN),v=normalize(uCam-vW);float f=pow(1.-abs(dot(n,v)),2.2);float d=distance(vW,uCam),h=vW.y-groundH(vW.xz);/* 只剩一層：身體是薄薄的光，輪廓亮，往地面化開 */oC=vec4(mix(vec3(.30,.66,1.),vec3(.80,.95,1.),f)*mix(1.,.40,uNight)*(.42+1.25*f)/uExposure,(.32+.58*f)*smoothstep(1.2,3.5,d)*mix(.25,1.,smoothstep(.05,.75,h)));}`;
export function solidMat({ mud = 0, cloth = 0, clear = 0, deco = 0, side = THREE.FrontSide } = {}) {
  const VSS = d => /* glsl */`in vec3 color;in vec2 aM;out vec3 vW,vN,vC,vP,vO;out vec2 vM;void main(){vec3 p=position,n=normal;vP=p;vO=n;
   #ifdef USE_INSTANCING
   p=(instanceMatrix*vec4(p,1.)).xyz;n=mat3(instanceMatrix)*n;
   #endif
   vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=mat3(modelMatrix)*n;vC=color;vM=aM;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const u = { uMud: { value: mud }, uCloth: { value: cloth }, uClear: { value: clear }, uDeco: { value: deco } };
  const m = worldMat({ vs: VSS(), fs: GH ? GFS : FS, uniforms: u, side, ...(GH ? { transparent: true, depthWrite: false } : {}) }); m.shadowMat = worldMat({ vs: VSS(), fs: 'void main(){oC=vec4(0);}', uniforms: u, side: THREE.DoubleSide }); return m;
}
