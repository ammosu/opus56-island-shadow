// 草：每個 instance 是「一格地面 × 一層 64 根」，層數隨距離連續遞減，根據排名縮短淡出，看不到分級邊界。
import * as THREE from 'three';
import { U, worldMat, pass, fsMat, rt } from '../render/glsl.js';
import { SIZE, N } from './layout.js';
const BL = 64, D0 = 1400;           // 每平方公尺最多幾根；幾公尺內維持滿密度由畫質決定（this.nr）
export const TR_N = 1024, TR_S = 96; // 壓痕貼圖：環狀捲動 96 m
function bladeGeo(seg, per = BL) { // 一層的合併幾何：position = (側向 -1..1, 高度 0..1, 根編號)
  const v = [], ix = []; for (let b = 0; b < per; b++) { const o = v.length / 3; for (let s = 0; s < seg; s++) { v.push(-1, s / seg, b, 1, s / seg, b); } v.push(0, 1, b); for (let s = 0; s < seg - 1; s++) { const p = o + s * 2; ix.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); } const p = o + (seg - 1) * 2; ix.push(p, p + 1, p + 2); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.setIndex(ix); return g;
}
const VS = /* glsl */`
in vec4 iT;uniform float uTile,uDens,uFade0,uFade1,uIn0,uIn1,uMaxL,uPxA,uNR;
out vec3 vW,vN,vTan;out vec4 vC;out vec4 vA;out vec3 vAmb;flat out vec4 vR;out vec3 vCol2;
float densAt(float d){return uDens*pow(min(1.,uNR/max(d,.01)),1.28);}
void main(){
 int id=int(iT.z+.5)*${BL}+int(position.z+.5);vec4 r=h4(uvec2(ivec2(floor(iT.xy/uTile+.5))+ivec2(1<<18))*uvec2(3u,7u)+uvec2(id*131,id*17+int(uTile)));vec4 r2=h4(uvec2(uint(id)+uint(r.x*65535.),uint(r.y*65535.)));
 vec2 p=iT.xy+r.xy*uTile;float dist=distance(vec3(p.x,uCam.y,p.y),uCam);float D=densAt(dist)*smoothstep(uFade1,uFade0,dist)*smoothstep(uIn0,uIn1,dist);
 float rank=(float(id)+.5)/(uMaxL*${BL}.);float th=D*uTile*uTile/(uMaxL*${BL}.);float keep=smoothstep(0.,.22,(th-rank)/max(th,1e-5));
 // 排不上號、或整根在畫面外的，後面的幾十次貼圖取樣都省下來
 if(keep<=0.){gl_Position=vec4(2,2,2,1);return;}float gh=groundH(p);{vec4 q=projectionMatrix*viewMatrix*vec4(p.x,gh+.3,p.y,1.);vec2 e=q.ww+1.7*(vec2(projectionMatrix[0][0],projectionMatrix[1][1])+1.);if(any(greaterThan(abs(q.xy),e))){gl_Position=vec4(2,2,2,1);return;}}
 vec4 cv=cover(p);float dry;vec3 col=grassCol(p,cv,dry);
 // 成叢：找最近的叢心，同叢共享方向、高度與色調
 vec2 cp=p/.62;ivec2 ci=ivec2(floor(cp));float bd=9.;vec4 ch=vec4(0);vec2 cc=vec2(0);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ivec2 q=ci+ivec2(x,y);vec4 h=h4i(q);vec2 e=vec2(q)+h.xy-cp;float d=dot(e,e);if(d<bd){bd=d;ch=h;cc=e;}}
 float pd=cv.r*12.+(nzL(p/37.,0.).r-.5)*.7;float path=1.-smoothstep(.35,1.35,pd);vec2 wq=warpQ(p);float r8=nzL(wq/8.3,0.).r,r21=nzL(wq/21.+.7,0.).r,tk=smoothstep(.34,.66,r8*.42+nzL(wq/2.7+.31,0.).g*.33+r21*.25);/* 同 tuftK */
 vec3 spc=species(p);float cs=smoothstep(.10,.42,cv.b);float H=cv.b*mix(.99,.62+.75*ch.z,cs)*mix(.26,1.24,pow(r2.x,.85))*mix(1.,.20,path)*(1.+.18*spc.y-.12*spc.x);H*=.62+.78*tk;H=max(H,.045);float dk=dentK(p);H*=1.-.62*dk;col=mix(col,mix(vec3(.13,.105,.05),vec3(.17,.15,.065),r2.w),dk*.75);H*=mix(1.,step(.35,r2.y+.3*r2.z),dk*.98);float ru=rush(p,cv);H=mix(H,max(H*1.1,.56+.46*r2.x),ru);if(ru>0.){vec4 rc=rushCol(p,cv);rc.rgb=mix(rc.rgb,mix(vec3(.125,.100,.050),vec3(.075,.105,.036),rc.w),step(.78,r2.y)*.8);col=mix(col,rc.rgb,ru*.90);dry=mix(dry,rc.w,ru);}
 float kind=r2.y;float stalk=step(.965-.05*spc.y,kind)*(1.-path)*step(.22,cv.b)*step(20.+14.*r2.w,dist);float weed=step(kind,.045)*(1.-path);H*=1.+stalk*.55;H*=1.-weed*.35;H*=1.+.45*smoothstep(320.,800.,dist);
 vec3 N0=groundN(p);keep*=smoothstep(.30,.85,dist);float wd=shoreD(p)+(tk-.5)*2.6+(r2.x-.5)*.7;if((wd<.60&&r2.y<.94)||shoreD(p)<.0)keep=0.;H*=mix(.40,1.,smoothstep(.7,3.4,wd));if(1.-N0.y>.20+.1*r2.w+.22*(1.-smoothstep(3.,6.,shoreD(p)))||path>.6+.8*r2.w)keep=0.;
 if(keep<=0.){gl_Position=vec4(2,2,2,1);return;}
 vec4 tr=vec4(0);vec2 tc=abs(p-uTramp.xy);float inT=1.-smoothstep(${TR_S / 2 - 4}.,${TR_S / 2 - 1}.,max(tc.x,tc.y));if(inT>0.){tr=textureLod(tTramp,p*uTramp.z,0.);tr.z*=inT;}
 float fold=max(sat(tr.z)*mix(.25,1.,smoothstep(.10,.30,cv.b)),dk);/* 短草壓不出明顯的痕 */if(fold>.01){/* 倒伏的草：順著倒的方向看是亮的葉面，迎著看是暗的葉背 */vec2 lv=normalize(p-uCam.xz+1e-3);col=mix(col,dot(col,vec3(.35,.5,.15))*vec3(1.22,1.16,.80),fold*.45)*(1.+fold*(.14+.42*dot(tr.xy,lv)));}
 float ang=(ch.w*2.*cs+r2.z*mix(2.,1.1,cs)+r.w*.5)*PI;vec2 f=vec2(cos(ang),sin(ang));vec2 fc=normalize(f+cc*-.9*cs+1e-4);
 float g=gust(p);float lean=.20+.62*r2.w*r2.w+.24*ch.y+weed*.5-stalk*.2+.45*(1.-r2.x)*r.x;lean*=1.-.55*ru;
 vec2 bend=fc*lean;float fl=sin(uTime*(3.2+2.*r.z)+r.w*40.+dot(p,uWind.xy)*1.7);
 bend+=uWind.xy*uWind.z*(.10+.95*g*g+.06*fl*(.4+g))*(1.-.5*weed)*(.55+H);
 bend+=stepW(p)*(.6+H);bend=mix(bend,tr.xy*2.6+f*.25,fold);H*=(1.-.35*fold)*(1.-.82*sat(tr.w-1.));
 float bl=length(bend);float a=atan(bl)*1.18;vec2 bd2=bend/max(bl,1e-4);
 float t=position.y;vec3 up=normalize(mix(vec3(0,1,0),N0,.45));
 // 二次曲線的草葉：下半挺、上半垂，長度大致不變；壓倒時整根貼地
 float droop=(.15+.55*r2.z*r2.z)*(1.-stalk*.6)*smoothstep(.10,.34,H);float a1=mix(a*.42,1.30,fold),a2=mix(a*1.55+droop,1.50,fold);vec3 dn=vec3(bd2.x,0,bd2.y);
 vec3 P1=(up*cos(a1)+dn*sin(a1))*H*.52,P2=P1+(up*cos(a2)+dn*sin(a2))*H*.56;vec3 c=vec3(p.x,gh-.02,p.y)+P1*(2.*t*(1.-t))+P2*t*t;c.y=max(c.y,gh+.012*t-.02*(1.-t));vec3 tan_=normalize(P1*(1.-t)+(P2-P1)*t);
 float wide=pow(uDens/max(D,1e-3),.52);/* 少掉的根數由寬度補，但補太多中景就像玉米葉 */float w=(.0013+.0021*r.z*r.z)*clamp(sqrt(H/.42),.78,1.12)*(1.+weed*2.2+.35*spc.x-stalk*.3)*min(wide,60.)*mix(1.55,1.,smoothstep(.08,.26,H));
 float prof=stalk>.5?(t>.80?1.9*(1.-smoothstep(.93,1.,t))+.3:.45):mix(.75,1.,smoothstep(0.,.25,t))*(1.-pow(t,2.6)*.92);w*=prof;float mw=dist*uPxA*mix(mix(.50,.36,t),mix(.66,.50,t),smoothstep(60.,200.,dist));/* 中景的最小寬度收窄，否則一像素多的葉子讀起來像玉米葉 */
 vec3 vd=normalize(uCam-c);vec3 side=normalize(vec3(-f.y,0,f.x)+1e-4);vec3 sv=normalize(cross(tan_,vd));sv*=sign(dot(side,sv)+1e-4);side=normalize(mix(side,sv,.35+.55*smoothstep(8.,40.,dist)));vec3 off=side*w+sv*max(0.,mw-w*dot(side,sv));
 vec3 wp=c+off*position.x*keep;wp=mix(vec3(p.x,gh-.05,p.y),wp,keep);
 vec3 n=normalize(cross(side,tan_));if(dot(n,vd)<0.)n=-n;
 vW=wp;vN=n;vTan=side;float gfar=smoothstep(12.,70.,dist);col=mix(col,dot(col,vec3(.35,.5,.15))*vec3(1.16,1.18,.86),g*.30);col*=(1.+.66*(g-.42)*mix(.45,1.,gfar))*mix(1.,mix(.60,1.30,tk),mix(.45,1.,gfar));{/* 四十公尺外花就小到看不見了：先讓一部分草葉的上半帶花色，兩百公尺外再整片上色 */float fk=smoothstep(200.,420.,dist),fm=smoothstep(35.,95.,dist)*(1.-fk);if(fk+fm>0.&&cv.a>.2){vec4 fc=bloomC(p,cv.a);col=mix(col,fc.rgb*.62,fc.a*fk);float pick=step(fract(r2.w*13.7),fc.a*1.05);col=mix(col,fc.rgb*1.05,pick*fm*smoothstep(.30,.75,t));}}/* 花海的遠色，跟地表同一套 */vC=vec4(col,dry);vA=vec4(position.x,t,H,dist);vR=vec4(r2.xyz,stalk+weed*2.);
 float near=1.-smoothstep(12.,55.,dist);vAmb=ambient(normalize(mix(vec3(0,1,0),n,.35)));vR.w+=0.;
 vCol2=vec3(farShade(wp)*mix(1.,relief(wq,r8,r21),smoothstep(3.,14.,dist)*smoothstep(.10,.30,cv.b)),g,fold);
 gl_Position=keep<=0.?vec4(2,2,2,1):projectionMatrix*viewMatrix*vec4(wp,1.);}`;
const FS = /* glsl */`
in vec3 vW,vN,vTan;in vec4 vC;in vec4 vA;in vec3 vAmb;flat in vec4 vR;in vec3 vCol2;
void main(){float t=vA.y,dist=vA.w;vec3 v=normalize(uCam-vW),l=uSunDir;float far=smoothstep(10.,60.,dist);
 vec3 n=normalize(vN+vTan*vA.x*.75*(1.-far));n=normalize(mix(n,vec3(0,1,0),.25+.45*far));if(dot(n,v)<0.&&far<.5)n=normalize(n-2.*dot(n,v)*v*.5);
 vec3 base=vC.rgb;float mid=smoothstep(30.,130.,dist);float live=fract(vR.x*7.31+vR.y*3.7);base=mix(base,vec3(.062,.118,.024)*(.8+.5*vR.z),smoothstep(.45,.75,live)*(.62-.25*vC.a)*(1.-mid));base=mix(base,vec3(.235,.195,.095),step(live,.12)*.40*(1.-mid));float dead=step(.90,vR.x)*(1.-vC.a*.5)*(1.-.7*mid);base=mix(base,vec3(.27,.215,.105),dead*.6);base=mix(base,vec3(.27,.21,.12),step(.5,vR.w)*(1.-step(1.5,vR.w))*smoothstep(.5,.85,t)*.85);base=mix(base,vec3(.055,.10,.026),step(1.5,vR.w)*.7);
 base*=(1.+.30*vCol2.z*(1.-far*.5))*mix(.74+.52*vR.y,1.,mid*.75)*(1.-.20*(1.-smoothstep(.0,.34,abs(vA.x)))*(1.-far));base=mix(base,vec3(.24,.175,.080),smoothstep(.70,1.,t)*step(.66,vR.z)*.55*(1.-far*.6));base=mix(base,vec3(.19,.155,.08),(1.-smoothstep(.0,.26,t))*.32*(1.-far));vec3 tip=mix(base*vec3(1.16,1.24,1.02),vec3(.30,.255,.12),vC.a*.24*t);
 vec3 alb=mix(base*vec3(.62,.70,.55),tip,smoothstep(.0,.9,t));alb=mix(alb,base*1.02,mid*.55);alb*=.9+.2*abs(vA.x)*(1.-far);
 float ao=mix(.11,1.,pow(sat(t*1.12+.02),.90+.75*(1.-far)));ao=mix(ao,1.,far*.35+.38*mid)*(1.-.3*vCol2.z);
 float sh=vCol2.x*csm(vW,vec3(0,1,0),dist);sh*=mix(ao,1.,.14);
 float nl=dot(n,l);vec3 c=alb/PI*(max(nl,0.)*.85+.15)*uSunCol*sh;
 float vl=sat(dot(-v,l));vec3 tr=alb*vec3(.86,1.22,.46);c+=tr/PI*uSunCol*sh*(sat(-nl)*.55+.18+1.9*pow(vl,4.))*(1.-.80*uNight)*smoothstep(.05,.7,t)*.95;
 vec3 h=normalize(l+v);float sp=pow(sat(dot(n,h)),38.)*(.05+.95*pow(1.-sat(dot(v,h)),5.));c+=uSunCol*sh*sp*mix(.40,1.7,uNight)*smoothstep(.2,.8,t)*(1.+vCol2.y+uWet*2.);
 c=glint(c);c+=alb*vAmb*ao*1.05*mix(.68,1.,vCol2.x);c+=pulse(vW.xz)*(dot(alb,vec3(.33))*vec3(.7)+alb*1.7)*t*t*t;oC=vec4(aerial(c,vW),1.);}`;
const FVS = /* glsl */`
in vec4 iT;in vec2 aF;uniform float uTile,uMaxL,uPxA;out vec3 vW,vN;out vec4 vA;flat out vec3 vFc,vFd;out vec2 vS;
void main(){int id=int(iT.z+.5)*16+int(position.z+.01);vec4 r=h4(uvec2(ivec2(floor(iT.xy/uTile+.5))+ivec2(1<<18))*uvec2(11u,5u)+uvec2(id*77,id*31));vec4 r2=h4(uvec2(uint(r.x*65535.),uint(r.w*65535.)+uint(id)));
 vec2 p=iT.xy+r.xy*uTile;float dist=distance(vec3(p.x,uCam.y,p.y),uCam);vec4 cv=cover(p);float pd=cv.r*12.;
 float cl=nzL(p/5.7,0.).r;float yel=smoothstep(.3,.8,yellowF(p));float den=max(cv.a*cv.a*1.1,.95*yel)*smoothstep(.34,.62,cl+max(cv.a,.95*yel)*.35)+.012*step(.55,cl);
 int kd=int(position.z+.01)&3;/* 穗狀與球狀各自成片，不是均勻混在一起 */if(kd==2)den*=mix(2.1*smoothstep(.44,.60,nzL(p/47.+.3,0.).r*.6+nzL(p/11.,0.).g*.4)+.05,.06,yel);if(kd==3)den*=mix(1.8*smoothstep(.45,.60,nzL(p/39.+.7,0.).b*.6+nzL(p/9.+.4,0.).r*.4)+.10,.15,yel);float fall=1.;float keep=step(r.z,den*1.)*step(.55,pd)*step(.8,shoreD(p))*(1.-smoothstep(150.,190.,dist))*step(r2.w,fall)*step(dentK(p),.4);
 float zone=nzL(p/143.,0.).r,z2=nzL(p/61.,0.).g;float ty=r2.x+(zone-.5)*2.4;vec3 fc=ty<.33?vec3(.80,.72,.42):ty<.62?vec3(.72,.14,.30):ty<.85?vec3(.30,.22,.68):vec3(.86,.84,.80);if(yel>.3?r2.y>.1:cv.a<.45&&r2.y>.4)fc=mix(vec3(.84,.66,.10),vec3(1.05,.80,.06),yel);if(kd==2)fc=r2.x<.62?mix(vec3(.20,.17,.62),vec3(.36,.20,.66),r2.w):r2.x<.86?vec3(.66,.22,.44):vec3(.78,.74,.78);if(kd==3)fc=mix(vec3(.60,.12,.42),vec3(.72,.36,.60),r2.w);
 float H=(cv.b*.95+.20+.10*yel)*(.75+.5*r2.z)*(kd==3?.88:1.);float g=gust(p);vec2 b=vec2(cos(r.w*6.28),sin(r.w*6.28))*.12+uWind.xy*uWind.z*(.05+.5*g*g+.03*sin(uTime*3.+r.w*30.));
 vec4 tr=vec4(0);vec2 tc=abs(p-uTramp.xy);if(max(tc.x,tc.y)<${TR_S / 2 - 2}.)tr=textureLod(tTramp,p*uTramp.z,0.);b+=stepW(p)*.5;b=mix(b,tr.xy*2.,sat(tr.z));
 int part=int(fract(position.z)*8.+.5);float gh=groundH(p);vec3 up=normalize(vec3(b.x,1.,b.y));vec3 root=vec3(p.x,gh,p.y),uh=up;vec3 wp;vec3 n;vS=position.xy;vec2 q2=position.xy;
 vec3 tx=normalize(cross(up,vec3(.3,.1,.9))),tz=cross(tx,up);
 if(part==0){vec3 vd=normalize(uCam-root);vec3 sd=normalize(cross(up,vd));float t=position.y;wp=root+up*H*t*t+vec3(0,1,0)*H*(t-t*t)+sd*position.x*max(.0017,dist*uPxA*.5);n=vd;vFd=vec3(.07,.11,.03);}
 else{float R=(.015+.014*r2.y)*(1.+dist*.030)*mix(cv.a>.45?1.2:.9,1.45,yel)*(.72+.62*r.x*r.x);vec3 c=root+up*H;/* 每朵朝自己的方向歪 */{vec3 fn=normalize(up+vec3(cos(r.y*40.),0.,sin(r.y*40.))*(.15+.75*r2.w*r2.w));tx=normalize(cross(fn,vec3(.3,.1,.9)));tz=cross(tx,fn);up=fn;}vec2 q=position.xy;float rr=length(q);float cup=.35+.5*r2.z;wp=c+(tx*q.x+tz*q.y)*R+up*R*rr*cup;n=normalize(up-(tx*q.x+tz*q.y)*cup*.9);vFd=vec3(1.);}
 if(part>=2){float ds=1.+dist*.030,sa=aF.y+r.x*6.28;vec3 rd=tx*cos(sa)+tz*sin(sa),sd=normalize(cross(up,rd)),c0=root+uh*H,dr;float S;if(part==2){/* 穗：由下往上變小，頂端是還沒開的花苞 */float L=(.10+.10*r2.y)*min(ds,2.5);c0+=up*L*(aF.x-.35)+rd*.004*ds;S=mix(.021,.007,aF.x*aF.x)*ds;dr=normalize(rd+up*mix(.25,1.6,aF.x));vFd=vec3(1.-.45*aF.x);}else{/* 球：半球面上三圈小花 */float e=mix(1.57,.10,aF.x);S=(.013+.008*r2.y)*ds;dr=normalize(rd*cos(e)+up*sin(e)+up*.12);vFd=vec3(1.15-.4*aF.x);}wp=c0+dr*S*q2.y+sd*S*.62*q2.x*(part==3?.75:1.);n=normalize(dr*.5+rd*.35+up*.55);}
 vFc=fc;vW=wp;vN=n;vA=vec4(float(part),position.y,H,dist);if(keep<.5)gl_Position=vec4(2,2,2,1);else gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`;
const FFS = /* glsl */`in vec3 vW,vN;in vec4 vA;flat in vec3 vFc,vFd;in vec2 vS;void main(){vec3 v=normalize(uCam-vW),n=normalize(vN);if(dot(n,v)<0.)n=-n;vec3 a=vFd;float tr=.4;if(vA.x>1.5){a=vFc*vFd*mix(.55,1.12,vS.y);tr=.8;}else if(vA.x>.5){float r=length(vS);a=mix(vFc*.62,vFc,smoothstep(.2,.9,r));a=mix(vec3(.62,.42,.06),a,smoothstep(.22,.34,r));a*=a*.55+.45;tr=.9;}
 float sh=farShade(vW)*csm(vW,n,vA.w);float nl=dot(n,uSunDir);vec3 c=a/PI*uSunCol*sh*(max(nl,0.)+.12+tr*(1.-.6*uNight)*(sat(-nl)*.6+pow(sat(dot(-v,uSunDir)),4.)*.8))+a*ambient(n)+pulse(vW.xz)*a*1.6;oC=vec4(aerial(c,vW),1.);}`;
// 草穗：每個 instance 16 根莖，每根＝四節細莖＋12 個小穗。散穗（紅褐）、緊穗（梯牧草狀）、垂穗三型
const SVS = /* glsl */`
in vec4 iT;in float aQ;uniform float uTile,uPxA;out vec3 vW,vN;out vec4 vA;flat out vec3 vCc;
void main(){int id=int(iT.z+.5)*16+int(position.z+.01);vec4 r=h4(uvec2(ivec2(floor(iT.xy/uTile+.5))+ivec2(1<<18))*uvec2(13u,9u)+uvec2(id*57,id*23));vec4 r2=h4(uvec2(uint(r.x*65535.)+uint(id),uint(r.w*65535.)));
 vec2 p=iT.xy+r.xy*uTile;float dist=distance(vec3(p.x,uCam.y,p.y),uCam);vec4 cv=cover(p);vec3 sp=species(p);float pd=cv.r*12.;
 float cl=nzL(p/6.1+.3,0.).g;float den=(.16+.84*sp.y+.25*smoothstep(.5,.62,cl))*smoothstep(.16,.34,cv.b)*(1.-.6*sp.x);
 float keep=step(r.z,den)*step(.9,pd)*step(1.9,shoreD(p))*step(dist,21.+13.*r2.w)*smoothstep(.75,1.7,dist)*smoothstep(.8,1.3,distance(p,uTramp.xy))*step(dentK(p),.4);/* 貼著車手的草穗會像印在衣服上的圖案 */
 float ty=r2.x+sp.y*.45;float H=cv.b*(1.12+.50*r2.y)+.10;float g=gust(p);float ang=r.w*6.28;vec2 b=vec2(cos(ang),sin(ang))*(.10+.16*r2.z)+uWind.xy*uWind.z*(.06+.62*g*g+.05*sin(uTime*(2.6+r.w)+r.w*30.)*(.4+g));
 vec4 tr=vec4(0);vec2 tc=abs(p-uTramp.xy);if(max(tc.x,tc.y)<${TR_S / 2 - 2}.)tr=textureLod(tTramp,p*uTramp.z,0.);float fold=sat(tr.z);b+=stepW(p)*.8;b=mix(b,tr.xy*2.4,fold);
 float bl=length(b);vec2 bd=b/max(bl,1e-4);vec3 dn=vec3(bd.x,0,bd.y),up=vec3(0,1,0);float a=atan(bl);float nod=(ty<.40?.10:ty<.75?.35:.75)*(.6+.8*r2.z);float a1=mix(a*.5,1.3,fold),a2=mix(a*1.35+nod,1.5,fold);
 vec3 P1=(up*cos(a1)+dn*sin(a1))*H*.62,P2=P1+(up*cos(a2)+dn*sin(a2))*H*.42;vec3 root=vec3(p.x,groundH(p)-.01,p.y);vec3 vd=normalize(uCam-root-P1);vec3 wp,n;float t;float L=ty<.40?.055+.05*r2.z:.11+.09*r2.z;
 vec3 stem=mix(vec3(.13,.145,.045),vec3(.27,.21,.095),r2.z);
 if(aQ<.5){t=position.y;vec3 T=normalize(P1*(1.-t)+(P2-P1)*t);vec3 sd=normalize(cross(T,vd));wp=root+P1*2.*t*(1.-t)+P2*t*t+sd*position.x*max(.00085,dist*uPxA*.42);n=normalize(cross(sd,T));vCc=stem;vA=vec4(0.,t*.8,H,dist);}
 else{float k=(aQ-1.)/23.;float t0=1.-L/H*(1.-k);t=t0;vec3 T=normalize(P1*(1.-t)+(P2-P1)*t),c=root+P1*2.*t*(1.-t)+P2*t*t;float az=aQ*2.399+r.w*6.;vec3 e1=normalize(cross(T,vec3(.31,.2,.93))),e2=cross(T,e1),rd=e1*cos(az)+e2*sin(az);
  float open_=ty<.40?.0035:L*(ty<.75?.24:.17)*(1.-.75*k);vec3 ax=normalize(T*(ty<.40?1.3:.9)+rd*(ty<.40?.45:.6)-up*(ty>.75?.35:0.));float ls=(ty<.40?L*.10+.005:.0052+.0040*r2.w)*(1.+dist*.045),ws=(ty<.40?.0030:.0015)*(1.+dist*.07);ws=max(ws,dist*uPxA*.55);
  vec3 sd=normalize(cross(ax,vd)+1e-4);vec3 q=position.y<.25?c-T*open_*.8:c+rd*open_+ax*((position.y-.25)*ls*1.33)+sd*position.x*ws;wp=q;n=normalize(vd+rd*.8);vec3 hc=ty<.40?mix(vec3(.24,.25,.10),vec3(.40,.31,.16),r2.z):ty<.75?mix(vec3(.23,.125,.095),vec3(.36,.24,.14),r2.z):mix(vec3(.31,.245,.125),vec3(.25,.155,.105),r2.w*.8);vCc=hc*(.8+.4*fract(aQ*.37));vA=vec4(1.,.8+.2*k,H,dist);}
 vW=wp;vN=n;gl_Position=keep<=.02?vec4(2,2,2,1):projectionMatrix*viewMatrix*vec4(mix(root,wp,keep),1.);}`;
const SFS = /* glsl */`in vec3 vW,vN;in vec4 vA;flat in vec3 vCc;void main(){vec3 v=normalize(uCam-vW),n=normalize(vN),l=uSunDir;if(dot(n,v)<0.)n=-n;float ao=mix(.2,1.,sat(vA.y*1.2));float sh=farShade(vW)*csm(vW,vec3(0,1,0),vA.w)*mix(ao,1.,.3);float nl=dot(n,l),vl=sat(dot(-v,l));
 vec3 c=vCc/PI*uSunCol*sh*(max(nl,0.)*.8+.22+(sat(-nl)*.5+2.4*pow(vl,5.))*mix(.5,1.,vA.x));c+=vCc*ambient(normalize(n+vec3(0,1.5,0)))*ao;oC=vec4(aerial(c,vW),1.);}`;
function seedGeo() { const v = [], q = [], ix = []; for (let b = 0; b < 16; b++) { let o = v.length / 3; for (let s = 0; s <= 4; s++) { v.push(-1, s / 4, b, 1, s / 4, b); q.push(0, 0); if (s) ix.push(o + s * 2 - 2, o + s * 2 - 1, o + s * 2, o + s * 2 - 1, o + s * 2 + 1, o + s * 2); } for (let k = 1; k <= 24; k++) { o = v.length / 3; v.push(0, 0, b, -1, .5, b, 1, .5, b, 0, 1, b); q.push(k, k, k, k); ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array(q), 1)); g.setIndex(ix); return g; }
function flowerGeo() { const v = [], ix = []; const per = 16, F = []; /* 每四株：兩株平開的花、一株穗狀（羽扇豆樣）、一株球狀（苜蓿／矢車菊樣）。aF＝(沿穗高度 0..1, 方位) */ for (let b = 0; b < per; b++) { let o = v.length / 3; const z0 = b, z1 = b + .126; v.push(-1, 0, z0, 1, 0, z0, -1, .5, z0, 1, .5, z0, 0, 1, z0); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); for (let k = 0; k < 5; k++) F.push(0, 0); o = v.length / 3; const kd = b & 3; if (kd > 1) { const petal = (h, a, z) => { const q = v.length / 3; v.push(0, 0, z, -1, .52, z, 1, .52, z, 0, 1, z); for (let k = 0; k < 4; k++) F.push(h, a); ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }; if (kd === 2) for (let l = 0; l < 7; l++) for (let k = 0; k < 3; k++) petal(l / 6, k * 2.094 + l * 1.15, b + .251); else { petal(0, 0, b + .376); for (let k = 0; k < 5; k++) petal(.42, k * 1.257, b + .376); for (let k = 0; k < 7; k++) petal(1, k * .898 + .3, b + .376); } continue; } v.push(0, 0, z1); F.push(0, 0); const P = 6; for (let p = 0; p < P; p++) { const a = p / P * Math.PI * 2, w = .40; const q = v.length / 3; v.push(Math.cos(a - w) * .62, Math.sin(a - w) * .62, z1, Math.cos(a - w * .55) * .98, Math.sin(a - w * .55) * .98, z1, Math.cos(a + w * .55) * .98, Math.sin(a + w * .55) * .98, z1, Math.cos(a + w) * .62, Math.sin(a + w) * .62, z1); for (let k = 0; k < 4; k++) F.push(0, 0); ix.push(o, q, q + 1, o, q + 1, q + 2, o, q + 2, q + 3); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.setAttribute('aF', new THREE.BufferAttribute(new Float32Array(F), 2)); g.setIndex(ix); return g; }
// 草叢裡的雜草與野花：貼地的闊葉蓮座、帶葉的直莖、頂著一片白色小花的繖形花（像蓍草與野胡蘿蔔）
//   aQ：0 莖、1～6 葉、7～20 小花；position＝(側向, 長度 0..1, 株號)
const PVS = /* glsl */`
in vec4 iT;in float aQ;uniform float uTile,uPxA;out vec3 vW,vN;out vec4 vA;out vec2 vS;flat out vec4 vR;
void main(){int id=int(iT.z+.5)*4+int(position.z+.01);vec4 r=h4(uvec2(ivec2(floor(iT.xy/uTile+.5))+ivec2(1<<18))*uvec2(19u,23u)+uvec2(id*91,id*37));vec4 r2=h4(uvec2(uint(r.x*65535.)+uint(id)*7u,uint(r.w*65535.)));
 vec2 p=iT.xy+r.xy*uTile;float dist=distance(vec3(p.x,uCam.y,p.y),uCam);vec4 cv=cover(p);float pd=cv.r*12.;float c1=nzL(p/9.3+.1,0.).g,c2=nzL(p/21.+.6,0.).b;
 float ros=step(r2.x,.40);float den=ros>.5?.40+.9*smoothstep(.45,.62,c1):.10+smoothstep(.44,.60,c2)*(.55+.8*smoothstep(.42,.6,c1));
 float keep=step(r.z,den)*step(ros>.5?.35:.8,pd)*step(1.2,shoreD(p))*step(.10,cv.b)*(1.-smoothstep(ros>.5?12.:42.,ros>.5?17.:54.,dist))*smoothstep(.45,1.1,dist)*step(dentK(p),.4);
 float H=ros>.5?.05:(cv.b*(1.02+.42*r2.y)+.12);float g=gust(p);vec2 b=vec2(cos(r.w*6.28),sin(r.w*6.28))*.10+uWind.xy*uWind.z*(.04+.34*g*g+.03*sin(uTime*2.7+r.w*30.));
 vec4 tr=vec4(0);vec2 tc=abs(p-uTramp.xy);if(max(tc.x,tc.y)<${TR_S / 2 - 2}.)tr=textureLod(tTramp,p*uTramp.z,0.);float fold=sat(tr.z);b+=stepW(p)*.6;b=mix(b,tr.xy*2.2,fold);H*=(1.-.3*fold)*(1.-.8*sat(tr.w-1.));
 vec3 up=normalize(vec3(b.x,1.,b.y)),root=vec3(p.x,groundH(p)-.01,p.y),wp,n;vec3 vd=normalize(uCam-root-up*H);float kd=0.;
 #define ST(t) (root+vec3(0,1,0)*H*(t)*(1.-.12*(t))+vec3(b.x,0,b.y)*H*(t)*(t))
 if(aQ<.5){float t=position.y;vec3 sd=normalize(cross(up,vd));wp=ST(t)+sd*position.x*max(.0016*(1.25-t*.7),dist*uPxA*.42)*(1.-ros);n=normalize(cross(sd,up));vA=vec4(0.,t,H,dist);}
 else if(aQ<6.5){float k=aQ-1.,t=position.y,az=k*2.4+r.w*6.28+r2.z;vec3 rd=vec3(cos(az),0,sin(az));float L=ros>.5?(.085+.10*r2.y)*(.7+.5*fract(r2.w*7.+k*.37)):(.075+.05*r2.y)*(1.15-.10*k),W=L*(ros>.5?.24:.11);
  vec3 o=ros>.5?root+vec3(0,.015,0):ST(.10+.12*k);float el=ros>.5?mix(.95,.30,fract(k*.41+r2.z)):.75;el*=1.-.75*fold;/* 葉子先往上再垂 */vec3 c=o+rd*L*t*cos(el*.6)+vec3(0,1,0)*L*(t*sin(el)-t*t*(.40+.25*r2.w));
  vec3 sd=normalize(cross(rd,vec3(0,1,0)));float pr=pow(sin(PI*pow(min(t*.94+.06,1.),.72)),.8);float fx=position.x;wp=c+sd*fx*max(W*pr,dist*uPxA*.4*step(.01,pr))+vec3(0,1,0)*abs(fx)*W*pr*.42;n=normalize(vec3(0,1,0)-rd*.35+sd*fx*-.55);vA=vec4(1.,t,H,dist);kd=abs(fx);}
 else{float k=aQ-7.,a=k*2.399+r.w*5.,q=sqrt((k+.4)/14.),R=(.018+.020*r2.y);vec3 top=ST(1.);vec3 e1=normalize(cross(up,vec3(.31,.2,.93))),e2=cross(up,e1);float s=(.0052+.002*fract(k*.37))*(1.+dist*.030);vec3 c=top+(e1*cos(a)+e2*sin(a))*R*q*(1.+dist*.010)+up*(.004-.008*q*q);
  vec3 sx=normalize(cross(vd,vec3(0,1,0))),sy=mix(cross(sx,vd),e2,.5);float on=(1.-ros)*step(.32,r2.w);wp=c+(sx*position.x+sy*position.y)*max(s,dist*uPxA*.55)*on;n=normalize(up+vd*.4);vA=vec4(2.,q,H,dist);}vS=position.xy;
 vR=vec4(r2.xyz,ros);vA.y=vA.x==1.?vA.y+floor(kd*8.+.5)*2.:vA.y;vW=wp;vN=n;gl_Position=keep<=.01?vec4(2,2,2,1):projectionMatrix*viewMatrix*vec4(mix(root,wp,keep),1.);}`;
const PFS = /* glsl */`in vec3 vW,vN;in vec4 vA;in vec2 vS;flat in vec4 vR;void main(){vec3 v=normalize(uCam-vW),n=normalize(vN),l=uSunDir;if(dot(n,v)<0.)n=-n;vec3 a;float tr,ao=1.,h=vW.y-groundH(vW.xz);
 if(vA.x<.5){a=mix(vec3(.10,.13,.045),vec3(.17,.12,.07),vR.z);tr=.25;}else if(vA.x<1.5){a=mix(vec3(.052,.105,.040),vec3(.090,.135,.035),vR.x);a=mix(a,vec3(.17,.14,.055),step(.86,vR.y)*.6);tr=1.;}else{float e=length(vS);if(e>1.)discard;a=vR.z<.20?vec3(.74,.50,.60):vR.z<.42?vec3(.80,.60,.08):vec3(.80,.79,.73);a*=mix(1.,.72,smoothstep(.55,.0,e))*(.80+.2*vA.y);tr=.5;}
 ao=mix(.30,1.,smoothstep(.0,.30,h));float sh=farShade(vW)*csm(vW+n*.004,vec3(0,1,0),vA.w)*mix(ao,1.,.25),nl=dot(n,l),vl=sat(dot(-v,l));vec3 c=a/PI*uSunCol*sh*(max(nl,0.)*.9+.12)+a*vec3(1.0,1.25,.55)/PI*uSunCol*sh*tr*(sat(-nl)*.55+1.3*pow(vl,4.))*(1.-.6*uNight)*step(vA.x,1.5);if(vA.x>1.5)c+=a/PI*uSunCol*sh*(.12+.75*sat(-nl)+.5*pow(vl,3.))*(1.-.6*uNight);/* 小花瓣薄，從下面逆光看是透亮的 */
 vec3 hh=normalize(l+v);c+=uSunCol*sh*pow(sat(dot(n,hh)),24.)*.012*step(vA.x,1.5);c+=a*ambient(normalize(n+vec3(0,.6,0)))*ao;c+=pulse(vW.xz)*a*1.4;oC=vec4(aerial(c,vW),1.);}`;
function forbGeo() { const v = [], q = [], ix = []; for (let b = 0; b < 4; b++) { let o = v.length / 3; for (let s = 0; s <= 3; s++) { v.push(-1, s / 3, b, 1, s / 3, b); q.push(0, 0); if (s) ix.push(o + s * 2 - 2, o + s * 2 - 1, o + s * 2, o + s * 2 - 1, o + s * 2 + 1, o + s * 2); } for (let k = 1; k <= 6; k++) { o = v.length / 3; for (let s = 0; s <= 4; s++) { for (const x of [-1, 0, 1]) { v.push(x, s / 4, b); q.push(k); } if (s) for (const x of [0, 1]) { const p = o + (s - 1) * 3 + x; ix.push(p, p + 1, p + 3, p + 1, p + 4, p + 3); } } } for (let k = 7; k <= 20; k++) { o = v.length / 3; v.push(-1, -1, b, 1, -1, b, -1, 1, b, 1, 1, b); q.push(k, k, k, k); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array(q), 1)); g.setIndex(ix); return g; }
export class Grass {
  constructor(r, data) {
    this.r = r; this.data = data; this.group = new THREE.Group(); this.k = 1; this.nearR = 11; this.uNR = { value: 8.4 }; this.fr = new THREE.Frustum(); this.sp = new THREE.Sphere();
    const mk = (geo, tile, max, u, vs = VS, fs = FS) => { const at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); at.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iT', at); const m = new THREE.Mesh(geo, worldMat({ vs, fs, side: THREE.DoubleSide, uniforms: { uTile: { value: tile }, uDens: { value: D0 }, uFade0: { value: 1e5 }, uFade1: { value: 2e5 }, uIn0: { value: -2 }, uIn1: { value: -1 }, uMaxL: { value: 1 }, uPxA: { value: .001 }, uNR: this.uNR, ...u } })); m.frustumCulled = false; m.renderOrder = 10; this.group.add(m); return { m, at, tile, max, n: 0 }; };
    const L4 = D0 * 16 / BL; this.L4 = L4;
    this.a = mk(bladeGeo(9), 4, 14000, { uMaxL: { value: L4 }, uFade0: { value: 62 }, uFade1: { value: 82 } });
    this.b = mk(bladeGeo(3), 4, 60000, { uMaxL: { value: L4 }, uFade0: { value: 62 }, uFade1: { value: 82 } });
    this.e = mk(bladeGeo(2), 4, 110000, { uMaxL: { value: L4 }, uFade0: { value: 62 }, uFade1: { value: 82 } });
    /* 260 公尺外換成更大的格子、四成的根數，一路長到一公里 */ this.d = mk(bladeGeo(1), 128, 60000, { uMaxL: { value: 1 }, uIn0: { value: 260 }, uIn1: { value: 420 }, uFade0: { value: 620 }, uFade1: { value: 1000 } });
    this.c = mk(bladeGeo(2), 32, 110000, { uMaxL: { value: 1 }, uIn0: { value: 58 }, uIn1: { value: 80 }, uFade0: { value: 260 }, uFade1: { value: 420 } });
    this.f = mk(flowerGeo(), 8, 16000, {}, FVS, FFS); this.f.m.renderOrder = 12; this.s = mk(seedGeo(), 4, 4000, {}, SVS, SFS); this.s.m.renderOrder = 11; this.p = mk(forbGeo(), 4, 9000, {}, PVS, PFS); this.p.m.renderOrder = 11;
    // 壓痕
    const o = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }; this.t0 = rt(TR_N, TR_N, o); this.t1 = rt(TR_N, TR_N, o); r.setRenderTarget(this.t0); r.setClearColor(0, 0); r.clear(); r.setRenderTarget(this.t1); r.clear(); U.tTramp.value = this.t0.texture; U.uTramp.value.set(1e6, 1e6, 1 / TR_S, 0); this.old = new THREE.Vector2(1e6, 1e6);
    this.seg = Array.from({ length: 8 }, () => new THREE.Vector4()); this.segA = Array.from({ length: 8 }, () => new THREE.Vector4());
    this.mT = fsMat(/* glsl */`uniform sampler2D tP;uniform vec2 uC,uO;uniform float uDt;uniform vec4 uS[8],uSA[8];const float S=${TR_S}.;
      vec2 wp(vec2 c){vec2 q=vUv*S;return q+floor((c-q)/S+.5)*S;}
      void main(){vec2 p=wp(uC),o=wp(uO);vec4 t=texture(tP,vUv);if(distance(p,o)>1.)t=vec4(0);
       t.z=max(0.,t.z-uDt*(t.z>.75?.008:.014));t.w=max(0.,t.w-uDt*.006); // 慢慢彈回；泥痕留更久
       for(int i=0;i<8;i++){if(uSA[i].w<=0.)continue;vec2 a=uS[i].xy,b=uS[i].zw,e=b-a;float k=clamp(dot(p-a,e)/max(dot(e,e),1e-6),0.,1.);vec2 d=p-a-e*k;float D=length(d);float w=uSA[i].z;float sa=min(uSA[i].w,1.),gz=uSA[i].w-1.;float m=(1.-smoothstep(w*.55,w,D))*sa;if(m>t.z*.8){vec2 dir=normalize(uSA[i].xy+d/max(w,.01)*.55+1e-4);t.xy=mix(t.xy,dir,m);t.z=max(t.z,m);}float g=1.-smoothstep(.022,.05,D);t.w=max(t.w,g*sa);/* 巨像的腳：整片壓平、中間露土 */if(w>2.)t.w=max(t.w,(1.-smoothstep(w*.45,w*.72,D))*1.7*sa);/* 鎖死的後輪把草皮刮開：w 超過 1 的部分 */if(gz>.02){float gg=gz*(1.-smoothstep(.05,.15,D));if(gg>.02)t.w=max(t.w,1.+gg);}}
       oC=t;}`, { tP: { value: null }, uC: { value: new THREE.Vector2() }, uO: { value: new THREE.Vector2() }, uDt: { value: 0 }, uS: { value: this.seg }, uSA: { value: this.segA } });
  }
  stamp(i, x0, z0, x1, z1, dx, dz, w, s) { this.seg[i].set(x0, z0, x1, z1); this.segA[i].set(dx, dz, w, s); }
  trample(x, z, dt) { const u = this.mT.uniforms; u.tP.value = this.t0.texture; u.uC.value.set(x, z); u.uO.value.copy(this.old); u.uDt.value = dt; pass(this.r, this.mT, this.t1); this.old.set(x, z);[this.t0, this.t1] = [this.t1, this.t0]; U.tTramp.value = this.t0.texture; U.uTramp.value.set(x, z, 1 / TR_S, Math.min(1, Math.max(0, (.9 - this.k) / .6)) /* 草疏的畫質：地面要補位 */); this.segA.forEach(s => s.w = 0); }
  hAt(x, z) { const i = (x + SIZE / 2) >> 1, j = (z + SIZE / 2) >> 1; if (i < 0 || j < 0 || i >= N || j >= N) return this.data.macro(x, z); return this.data.h[j * N + i]; }
  update(cam, H) {
    const k = this.k, fr = this.fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), THREE.WebGLCoordinateSystem, cam.reversedDepth), sp = this.sp, cx = cam.position.x, cz = cam.position.z, cy = cam.position.y; const px = 2 * Math.tan(cam.fov * Math.PI / 360) / H;
    const NR = this.uNR.value = k > .9 ? 8.4 : k > .4 ? 7 : 5.6; const dens = d => D0 * k * Math.pow(Math.min(1, NR / Math.max(d, .01)), 1.28); const { a, b, c, d: far, e, f, p: fb, s: sd } = this, ALL = [a, b, c, far, e, f, fb, sd]; for (const g of ALL) { g.n = 0; g.m.material.uniforms.uPxA.value = px; g.m.material.uniforms.uDens.value = D0 * k * (g === far ? .4 : 1); }
    const push = (g, x, z, n) => { const A = g.at.array; for (let i = 0; i < n && g.n < g.max; i++) { const o = g.n++ * 4; A[o] = x; A[o + 1] = z; A[o + 2] = i; } };
    const vis = (x, z, s) => { sp.center.set(x + s / 2, this.hAt(x + s / 2, z + s / 2) + .4, z + s / 2); sp.radius = s * .75 + .6; return fr.intersectsSphere(sp); };
    const R = 84; for (let z = Math.floor((cz - R) / 4) * 4; z < cz + R; z += 4) for (let x = Math.floor((cx - R) / 4) * 4; x < cx + R; x += 4) { const dx = Math.max(x - cx, 0, cx - x - 4), dz = Math.max(z - cz, 0, cz - z - 4), d2 = Math.hypot(dx, dz); if (d2 > 82 || !vis(x, z, 4)) continue; const dy = cy - this.hAt(x + 2, z + 2), d = Math.hypot(d2, Math.max(0, Math.abs(dy) - 1.5)); const n = Math.min(Math.ceil(this.L4 * k), Math.ceil(dens(d) * 16 / BL)); push(d < this.nearR ? a : d < 28 ? b : e, x, z, n); if (d < 54) push(fb, x, z, d < 17 ? 6 : 4); if (d < 34) push(sd, x, z, Math.ceil(20 * Math.sqrt(k) * Math.min(1, 14 / Math.max(d, 1)))); }
    const S = 32, R2 = 420, ml = Math.ceil(dens(58) * S * S / BL); c.m.material.uniforms.uMaxL.value = ml; for (let z = Math.floor((cz - R2) / S) * S; z < cz + R2; z += S) for (let x = Math.floor((cx - R2) / S) * S; x < cx + R2; x += S) { const dx = Math.max(x - cx, 0, cx - x - S), dz = Math.max(z - cz, 0, cz - z - S), d = Math.hypot(dx, dz), fx = Math.hypot(Math.max(Math.abs(x - cx), Math.abs(x + S - cx)), Math.max(Math.abs(z - cz), Math.abs(z + S - cz)), cy - this.hAt(x + 16, z + 16)); if (d > R2 || fx < 58 || !vis(x, z, S)) continue; push(c, x, z, Math.min(ml, Math.ceil(dens(Math.max(58, d)) * S * S / BL))); }
    if (k > .4) { const S = 128, R = 1000, w = D0 * k * .4 * S * S / BL, q = d => Math.pow(Math.min(1, NR / d), 1.28) * w, ml = Math.ceil(q(260)); far.m.material.uniforms.uMaxL.value = ml; for (let z = Math.floor((cz - R) / S) * S; z < cz + R; z += S) for (let x = Math.floor((cx - R) / S) * S; x < cx + R; x += S) { const dx = Math.max(x - cx, 0, cx - x - S), dz = Math.max(z - cz, 0, cz - z - S), d = Math.hypot(dx, dz), fx = Math.hypot(Math.max(Math.abs(x - cx), Math.abs(x + S - cx)), Math.max(Math.abs(z - cz), Math.abs(z + S - cz))); if (d > R || fx < 260) continue; sp.center.set(x + S / 2, this.hAt(x + S / 2, z + S / 2), z + S / 2); sp.radius = S * .75 + 25; if (!fr.intersectsSphere(sp)) continue; push(far, x, z, Math.min(ml, Math.ceil(q(Math.max(260, d))))); } }
    const FT = 8; for (let z = Math.floor((cz - 184) / FT) * FT; z < cz + 184; z += FT) for (let x = Math.floor((cx - 184) / FT) * FT; x < cx + 184; x += FT) { const d = Math.hypot(x + 4 - cx, z + 4 - cz); if (d > 184 || !vis(x, z, FT)) continue; const M = this.data.coverN, i = (x + SIZE / 2) >> 2, j = (z + SIZE / 2) >> 2; if (i < 0 || j < 0 || i >= M || j >= M) continue; const fl = this.data.cover[(j * M + i) * 4 + 3] / 255; push(f, x, z, Math.ceil((fl > .45 ? 70 : fl > .1 ? 26 : 5) * Math.min(1, Math.pow(25 / Math.max(d, 1), 1.4)) * Math.sqrt(k))); }
    for (const g of ALL) { g.m.geometry.instanceCount = g.n; g.m.visible = g.n > 0; g.at.clearUpdateRanges(); g.at.addUpdateRange(0, g.n * 4); g.at.needsUpdate = true; }
  }
}
