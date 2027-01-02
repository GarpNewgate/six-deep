// Renderer core: one lighting model shared by levels, soldiers and guns, plus shadows, sky and post.
import * as T from '../../lib/three.module.min.js';
import { LAYERS, hex, settle } from './geo.js';
export { T };
const G3 = T.GLSL3, V3 = T.Vector3;
export const U = { // shared uniforms
  tA: { value: null }, tN: { value: null }, tSky: { value: null }, tLamp: { value: null }, uSkyK: { value: 1 }, uMinA: { value: new V3(.1, .1, .1) }, uLampK: { value: 1 }, uSunCol: { value: new V3(1, 1, 1) }, uSunDir: { value: new V3(0, 1, 0) },
  tSS: { value: null }, tSD: { value: null }, mSS: { value: new T.Matrix4() }, mSD: { value: new T.Matrix4() }, uSh: { value: 1 }, uNear: { value: 0 }, uFog: { value: new V3(.5, .5, .5) }, uFogN: { value: new T.Vector2(20, 150) }, uTime: { value: 0 },
  uPL: { value: [...Array(6)].map(() => new T.Vector4()) }, uPC: { value: [...Array(6)].map(() => new V3()) }, uPN: { value: 0 }, uSpotP: { value: new V3() }, uSpotD: { value: new V3(0, 0, 1) }, uSpotC: { value: new V3() }, uTop: { value: new V3() }, uMid: { value: new V3() }, uLow: { value: new V3() }, uCam: { value: new V3() }, uVP: { value: new T.Matrix4() }, uCamW: { value: new T.Matrix4() }, uExp: { value: 1 },
};
const COMMON = `
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform sampler2DArray tA, tN; uniform sampler2D tSky, tLamp; uniform vec3 uMinA; uniform float uSkyK, uLampK, uSh, uTime; uniform vec3 uSunCol, uSunDir, uFog, uTop, uMid, uLow, uCam; uniform sampler2DShadow tSS, tSD; uniform mat4 mSS, mSD; uniform vec2 uFogN;
uniform vec4 uPL[6]; uniform vec3 uPC[6]; uniform int uPN; uniform vec3 uSpotP, uSpotD, uSpotC;
vec3 skyCol(float y){ float t=max(y,0.); return t<.25?mix(uLow,uMid,t*4.):mix(uMid,uTop,(t-.25)/.75); }
float shadow(vec3 p, vec3 n){ if(uSh<.5) return 1.; vec3 q=p+n*.035; vec4 a=mSS*vec4(q,1.); float s=1.; const vec2 k[5]=vec2[5](vec2(0.),vec2(.9,.35),vec2(-.35,.9),vec2(-.9,-.35),vec2(.35,-.9));
 if(all(greaterThan(a.xyz,vec3(0.)))&&all(lessThan(a.xyz,vec3(1.)))){ s=0.; vec2 e=1.1/vec2(textureSize(tSS,0)); for(int i=0;i<5;i++) s+=texture(tSS,vec3(a.xy+k[i]*e,a.z-.0004)); s*=.2; }
 if(s>.01){ vec4 b=mSD*vec4(q,1.); if(all(greaterThan(b.xyz,vec3(.01)))&&all(lessThan(b.xyz,vec3(.99)))){ float d=0.; vec2 e=1.2/vec2(textureSize(tSD,0)); for(int i=0;i<5;i++) d+=texture(tSD,vec3(b.xy+k[i]*e,b.z-.0012)); s*=d*.2; } } return s; }
vec3 points(vec3 p, vec3 n){ vec3 o=vec3(0.); for(int i=0;i<uPN;i++){ vec3 d=uPL[i].xyz-p; float l2=dot(d,d), r=uPL[i].w; if(l2<r*r){ float l=sqrt(l2); o+=uPC[i]*max(.12,dot(n,d/l)*.8+.2)/(l2+.35)*pow(max(0.,1.-l/r),1.5); } }
 if(uSpotC.x>0.){ vec3 d=uSpotP-p; float l=length(d); d/=l; float c=dot(-d,uSpotD), k=smoothstep(.86,.985,c); o+=uSpotC*k*max(0.,dot(n,d)*.85+.15)/(1.+l*l*.06); } return o; }
vec3 fogged(vec3 c, vec3 p){ vec3 v=p-uCam; float d=length(v), f=1.-exp(-max(0.,d-uFogN.x)/uFogN.y*1.6); v/=max(d,.001); f*=mix(1.,.55,smoothstep(.02,.5,v.y)); vec3 k=uFog+uSunCol*.16*pow(max(0.,dot(v,uSunDir)),10.); return mix(c,k,f); }
`;
const VERT = COMMON + `
in vec4 aC; in float aLy;
#if defined(HERD)
in vec3 iS0, iS1, iL0, iL1; const vec2 aLm=vec2(0.);
#else
in vec2 aLm; in vec4 aSk; in vec4 aLa; in vec4 aB;
#endif
out vec3 vP, vN, vC, vSk, vLa; out vec2 vU, vLm; flat out float vLy; out float vG;
#if defined(GUNC)
out vec3 vO, vON;
#endif
uniform vec3 uAmb; uniform mat4 uB[24]; uniform mat4 uVP, uCamW;
#if defined(BONES)&&!defined(VIEW)
uniform vec4 uCut; out float vCt;
#endif
void main(){ vec3 p=position, n=normal;
#if defined(GUNC)
 vO=p; vON=n;
#endif
#if defined(BONES)
 mat4 m=uB[int(aB.x+.5)]*(1.-aB.z)+uB[int(aB.y+.5)]*aB.z; p=(m*vec4(p,1.)).xyz; n=mat3(m)*n;
#if !defined(VIEW)
 vCt=dot(p,uCut.xyz)-uCut.w;
#endif
#endif
#if defined(VIEW)
 vP=(uCamW*vec4(p,1.)).xyz; vN=normalize(mat3(uCamW)*n); gl_Position=uVP*vec4(p,1.); gl_Position.z=gl_Position.z*.04-.955*gl_Position.w;
#else
 mat4 M=modelMatrix;
#if defined(HERD)
 M=M*instanceMatrix;
#endif
 vec4 w=M*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(M)*n); gl_Position=projectionMatrix*viewMatrix*w;
#endif
 vU=uv; vLm=aLm; vC=aC.rgb*aC.rgb; vG=aC.a*8.; vLy=aLy;
#if defined(AMB)
 vSk=uAmb*(.72+.34*vN.y); vLa=vec3(0.);
#elif defined(HERD)
 { float g=min(1.,.5+p.y*.85), k=(.74+.3*vN.y)*(vN.y>.5?1.:g), t=clamp((p.y-.3)/1.6,0.,1.); vSk=mix(iS0,iS1,t)*k; vLa=mix(iL0,iL1,t)*k; }
#else
 vSk=aSk.rgb*aSk.rgb*4.; vLa=aLa.rgb*aLa.rgb*4.;
#endif
}`;
const FRAG = COMMON + `
in vec3 vP, vN, vC, vSk, vLa; in vec2 vU, vLm; flat in float vLy; in float vG; out vec4 o;
uniform vec3 uFlash; uniform float uRim, uFade;
#ifdef BONES
uniform float uNear; /* the picture is taken from inside a head: whatever of a body is that close to the lens is left out */
#endif
#if defined(BONES)&&!defined(VIEW)
in float vCt; uniform float uCutT;
#endif
#if defined(CAMO)
uniform vec3 uCm[4]; uniform vec2 uCmS; float hh(vec2 p){ return texture(tA,vec3(p,20.)).r; }
#endif
#if defined(GUNC)
// finishes earned on a gun, painted in the gun's own space
in vec3 vO, vON; uniform int uPat; uniform vec3 uGc[4];
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h2(vec2 p){ float n=h1(p); return vec2(n,h1(p+n+3.7)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.55+vn(p*2.1+7.3)*.3+vn(p*4.3+1.9)*.15; }
vec3 vor(vec2 p){ vec2 i=floor(p), f=fract(p), c=vec2(0.); float a=9., b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)), o=h2(i+g), r=g+o-f; float d=dot(r,r); if(d<a){ b=a; a=d; c=i+g; } else if(d<b) b=d; } return vec3(sqrt(a),sqrt(b)-sqrt(a),h1(c+.5)); }
vec3 cyc(float t){ t=fract(t)*3.; return t<1.?mix(uGc[1],uGc[2],t):t<2.?mix(uGc[2],uGc[3],t-1.):mix(uGc[3],uGc[1],t-2.); }
// c: colour, e: light it gives off, m: how metallic
void finish(vec3 V, vec3 N, out vec3 c, out vec3 e, out float m){
 vec3 w=abs(vON); vec2 q=w.y>w.z&&w.y>w.x?vO.xz+vec2(0.,.31):w.x>w.z?vO.zy+.7:vO.xy; float t=uTime; vec3 A=uGc[0], B=uGc[1], C=uGc[2], D=uGc[3]; c=A; e=vec3(0.); m=0.;
 if(uPat==1){ float a=fb(q*26.), b=fb(q*31.+9.), d=fb(q*22.+21.); if(a>.55) c=B; if(b>.58) c=D; if(d>.62) c=C; }
 else if(uPat==2){ vec2 g=floor(q*150.)/150.; float a=fb(g*24.)+h1(g*31.)*.09, b=fb(g*30.+5.)+h1(g*17.)*.09; if(a>.57) c=B; if(b>.6) c=C; else if(b<.4) c=D; }
 else if(uPat==3){ vec2 r=mat2(.8,.6,-.6,.8)*q*vec2(17.,34.); vec3 v=vor(r); c=v.z<.3?A:v.z<.55?B:v.z<.8?C:D; }
 else if(uPat==4){ vec2 r=mat2(.94,.34,-.34,.94)*q*vec2(11.,62.); float a=fb(r), b=fb(r*vec2(1.2,.8)+13.); if(a>.55) c=B; if(b>.6) c=C; if(b<.33) c=D; }
 else if(uPat==5){ float a=fb(q*13.)*9., f=fract(a), k=fwidth(a)*1.3; float l=smoothstep(k+.05,.03,min(f,1.-f)); c=mix(mix(A,C,step(.5,fract(a*.5))),B,l); e=B*l*.12; }
 else if(uPat==6){ vec2 r=q*62.; vec2 s=vec2(1.,1.732), a=mod(r,s)-s*.5, b=mod(r-s*.5,s)-s*.5, g=dot(a,a)<dot(b,b)?a:b, id=r-g; g=abs(g); float d=max(g.x,dot(g,vec2(.5,.866))); c=mix(h1(floor(id*3.))>.72?B:h1(floor(id*3.)+4.)>.6?C:A,D,smoothstep(.41,.46,d)); m=.3; }
 else if(uPat==7){ float a=q.x*46.+q.y*24.+fb(q*18.)*7.; c=mix(A,B,smoothstep(-.12,.12,sin(a)+.18*sin(a*.37))); }
 else if(uPat==8){ vec2 r=q*120.; vec2 f=fract(r); float k=mod(floor(r.x)+floor(r.y),2.); float s=k>.5?sin(f.x*3.14):sin(f.y*3.14); c=mix(A,B,s*s); m=.55; }
 else if(uPat==9){ float a=vor(q*20.).x, b=vor(q*52.+4.).x, d=fb(q*15.+2.); c=mix(A,D,step(.6,fb(q*40.))*.5); if(d>.56) c=B; if(a<.24*d*2.) c=B; if(b<.2) c=C; if(d>.66) c=C; }
 else if(uPat==10){ float a=clamp(vO.y*7.+.55+fb(q*vec2(9.,30.))*.24-.12,0.,1.); c=a<.4?mix(C,B,a/.4):mix(B,A,(a-.4)/.6); vec2 r=q*70.; float s=step(.965,h1(floor(r)))*smoothstep(.35,.05,length(fract(r)-.5))*step(.62,a); c+=D*s; e=C*(1.-smoothstep(0.,.3,a))*.25+D*s*.9; m=.25; }
 else if(uPat==11){ float a=0.; for(int i=0;i<3;i++){ float f=float(i); vec2 r=q*(12.+f*7.)+vec2(floor(t*7.+f)*3.1,f*5.); float l=abs(fb(r)-.5); a+=smoothstep(.028,.0,l)*(.5+.5*h1(vec2(floor(t*9.),f))); } c=mix(A,B,fb(q*17.)); e=mix(C,D,min(1.,a*.6))*a*1.5; m=.35; }
 else if(uPat==12){ vec3 v=vor(q*24.); float k=smoothstep(.13,.0,v.y), g=.55+.45*sin(t*1.4+v.z*6.+q.x*14.); c=mix(A,B,fb(q*60.)); e=mix(C,D,k*k)*k*g*1.7+C*.07*g; }
 else if(uPat==13){ float s=fb(q*vec2(16.,170.)), o=fb(q*vec2(26.,30.)); float eng=smoothstep(.03,.0,abs(fract(o*5.)-.5)*.5); c=mix(A,B,s*.35)*.72; c=mix(c,D,eng*.55); m=1.; float fl=pow(abs(dot(normalize(vON+.001),vec3(.3,.8,.5))),2.); c=mix(c,C,fl*.35); e=C*pow(max(0.,dot(reflect(-V,N),normalize(vec3(.3,.8,.35)))),14.)*.6; }
 else if(uPat==14){ vec3 v=vor(q*34.); vec2 oo=h2(vec2(v.z*91.,3.)); vec3 fn=normalize(N+vec3(oo-.5,h1(oo*7.)-.5)*1.25); float g=pow(max(0.,dot(reflect(-V,fn),normalize(vec3(.35,.8,.45)))),5.), sh=dot(fn,V)*.5+.5; c=mix(D,B,sh); c=mix(c,A,smoothstep(.45,.95,sh)*v.z); c=mix(c,C,smoothstep(.07,.02,v.y)*.75); vec3 pr=.5+.5*cos(6.28*(sh*1.4+v.z)+vec3(0.,2.1,4.2)); e=C*g*.95+pr*B*.16; m=.8; }
 else if(uPat==15){ vec2 r=q*9.+vec2(t*.05,-t*.03); vec2 z=vec2(fb(r+t*.04),fb(r+5.2)); float a=fb(r+z*3.4+vec2(-t*.09,t*.05)); float l=smoothstep(.06,.0,abs(a-.5)), k=smoothstep(.52,.72,a); c=mix(A,B,k*.7); e=cyc(a*1.7+t*.06+vO.x*.8)*(l*1.2+k*.34); vec2 s=q*95.; e+=D*step(.978,h1(floor(s)))*smoothstep(.4,.0,length(fract(s)-.5))*(.5+.5*sin(t*3.+h1(floor(s)+2.)*40.)); m=.5; }
 else if(uPat==16){ vec2 r=q*vec2(12.,17.)+vec2(-t*.07,t*.02); float a=fb(r+fb(r*1.4+t*.05)*2.2), k=smoothstep(.5,.68,a); c=mix(A,B,smoothstep(.36,.54,a)); e=mix(C,D,smoothstep(.62,.8,a))*k*1.5+B*.12*smoothstep(.36,.54,a); }
 else if(uPat==17){ float a=0., x=vO.x*7.; for(int i=0;i<3;i++){ float f=float(i); float y=vO.y*13.+.35+sin(x*(1.+f*.5)+t*(.5+f*.2)+f*2.)*.45+vn(vec2(x*2.+t*.4,f*7.))*.7-f*.35; a+=smoothstep(.0,.12,y)*exp(-y*2.6)*(.6+.4*vn(vec2(x*9.,t*.8+f))); } c=mix(A,B,a*.4); e=mix(C,D,clamp(vO.y*9.+.5,0.,1.))*a*.85; m=.35; }
 else if(uPat==18){ vec2 r=q*58., i=floor(r), f=fract(r)-.5; float k=h1(i), v=k>.5?abs(f.x):abs(f.y); if(k>.86) v=abs(length(f)-.24); float l=smoothstep(.13,.06,v), u=fract((i.x+i.y*.5)*.045-t*.35+k*.05); c=mix(A,B,.35*l+.2*step(.8,h1(i+9.))); e=mix(C,D,smoothstep(.82,1.,u))*l*(.16+1.5*smoothstep(.72,1.,u)); m=.3; }
 else if(uPat==19){ c=mix(A,B,smoothstep(.45,.75,fb(q*9.+t*.01))); for(int i=0;i<3;i++){ float f=float(i); vec2 r=(q+(V.xy*.03+t*.0012)*(f+1.)*.6)*(70.+f*45.)+f*17.; float s=step(.95,h1(floor(r)))*smoothstep(.42,.0,length(fract(r)-.5)); e+=mix(D,C,h1(floor(r)+1.)*.7)*s*(.6+.4*sin(t*2.+h1(floor(r)+5.)*30.))*1.2; } e+=C*pow(fb(q*7.+4.),3.)*.5; m=.4; }
 else if(uPat==20){ vec2 r=vec2(vO.x-.1,(vO.y-.0)*1.+(vO.x-.1)*.22); float d=length(r)*22., k=length(r*vec2(1.,3.6))*7.5, a=atan(r.y*3.6,r.x), s=fb(vec2(a*2.2+t*1.1-5./(k+.4),k*4.-t*.3)); float disc=smoothstep(.62,.8,k)*exp(-(k-.75)*1.05); c=A; e=mix(B,C,smoothstep(.45,1.,disc)*s)*disc*(.25+s*1.9)*1.5; float hole=smoothstep(1.,.92,d); e*=1.-hole*step(0.,-r.y+.004); e+=C*smoothstep(.12,.0,abs(d-1.06))*1.6; vec2 g=q*85.; e+=mix(D,C,h1(floor(g)+3.))*step(.972,h1(floor(g)))*smoothstep(.42,.0,length(fract(g)-.5))*(1.-hole)*.9; e+=D*pow(fb(q*6.+t*.02),4.)*1.1*(1.-hole); m=.2; }
}
#endif
const float SP[21]=float[21](.03,.04,.05,.05,.03,.10,.07,.30,.22,.42,.10,.10,.02,.03,.08,.02,.34,.16,.05,.1,.0);
const float CK[21]=float[21](.55,.7,.34,.42,.6,.8,.8,.7,.9,.8,.7,.75,.75,.6,.45,.16,.8,.8,.5,1.,1.);
void main(){
#ifdef BONES
 if(uNear>0.&&distance(vP,uCam)<uNear) discard;
#endif
 if(uFade>.01&&fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))))<uFade) discard;
#if defined(BONES)&&!defined(VIEW)
 if(uCutT>0.){ if(vCt<0.) discard; if(!gl_FrontFacing||vCt<.004){ o=vec4(vec3(.006)+vec3(9.,2.6,.5)*exp(-uCutT*2.2)*step(vCt,.004),1.); return; } }
#endif
 int L=int(vLy+.5); vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 a=mix(textureLod(tA,vec3(vU,float(L)),9.).rgb,texture(tA,vec3(vU,float(L))).rgb,CK[L]); vec3 t=texture(tN,vec3(vU,float(L))).xyz*2.-1.; t.xy*=CK[L]*.85;
#ifdef BONES
 if(uNear>0.){ float nk=smoothstep(.2,1.3,distance(vP,uCam)); a=mix(textureLod(tA,vec3(vU,float(L)),9.).rgb,a,.12+.88*nk); t.xy*=.2+.8*nk; } /* nobody sees the weave of his own sleeve as big as coins */
#endif
 vec3 dp1=dFdx(vP), dp2=dFdy(vP); vec2 d1=dFdx(vU), d2=dFdy(vU); vec3 q1=cross(dp2,n), q2=cross(n,dp1), tt=q1*d1.x+q2*d2.x, bb=q1*d1.y+q2*d2.y; float iv=inversesqrt(max(max(dot(tt,tt),dot(bb,bb)),1e-12)); vec3 N=normalize(tt*iv*t.x+bb*iv*t.y+n*t.z);
 vec3 al=a*vC;
#if defined(CAMO)
 if(vC.g<.001&&vC.r>.9){ vec2 q=vU*uCmS.x; float h=hh(q)+hh(q*2.3+.3)*.45, g=hh(q*1.2+.55)+hh(q*2.9)*.45; vec3 c=uCm[0]; c=mix(c,uCm[1],smoothstep(-.01,.01,h-uCmS.y)); c=mix(c,uCm[2],smoothstep(-.01,.01,g-uCmS.y*1.12)); c=mix(c,uCm[3],smoothstep(-.01,.01,(h+g)*.5-uCmS.y*1.25)); al=c*mix(vec3(1.),a*1.25,.8); }
#endif
#if defined(GUNC)
 vec3 gE=vec3(0.); float gM=0.; if(uPat>0&&vC.r>.9&&vC.g<.001){ vec3 gc; finish(normalize(uCam-vP),N,gc,gE,gM); float dk=vC.b>.5?.62:1.; al=gc*dk*mix(vec3(1.),a*1.25,.35); gE*=dk; }
#endif
#if !defined(AMB)
 float mac=texture(tA,vec3(vP.xz*.043+vP.y*.031,20.)).r+texture(tA,vec3(vP.zx*.011+vP.y*.017,20.)).r; al*=.72+.29*mac;
#endif
 vec3 sk, la;
#if defined(LMAP)
 sk=texture(tSky,vLm).rgb; la=texture(tLamp,vLm).rgb; sk*=sk*4.; la*=la*4.;
#else
 sk=vSk; la=vLa;
#endif
#if defined(AMB)
 vec3 am=sk;
#else
 vec3 am=sk*uSkyK+la*uLampK;
#endif
 am=sqrt(am*am+uMinA*uMinA); am*=clamp(1.+(N.y-n.y)*.7+dot(N-n,uSunDir)*.35,.4,1.6);
 float nl=max(0.,dot(N,uSunDir)), s=0.; if(uSunCol.x>.001&&dot(n,uSunDir)>-.02) s=nl>0.?shadow(vP,n):0.; vec3 V=normalize(uCam-vP), H=normalize(V+uSunDir), E=am+uSunCol*nl*s+points(vP,N);
 vec3 c=al*E; float sp=SP[L], f=pow(1.-max(0.,dot(N,V)),4.); vec3 R=reflect(-V,N); float lum=dot(am,vec3(.33)); c+=sp*(uSunCol*s*nl*pow(max(0.,dot(N,H)),L==7||L==9||L==16?60.:24.)*1.6+(.1+.9*f)*min(vec3(1.4),lum*(skyCol(R.y)/max(.05,dot(uMid,vec3(.33))))*.9)*mix(vec3(1.),al*2.,.5));

#if defined(GUNC)
 if(gM>0.){ vec3 env=skyCol(R.y)/max(.05,dot(uMid,vec3(.33)))*lum; c=mix(c,al*(env*1.7+E*.35)+al*uSunCol*s*pow(max(0.,dot(N,H)),36.)*2.2+al*f*lum*1.4,gM*.8); } c+=gE*(.55+lum*.5);
#endif
 c+=vC*vG*a; c+=(uRim+uFade*2.5)*f*lum*.45; c=mix(c,uFlash,clamp(uFlash.r*.0,0.,1.));
#if defined(BONES)&&!defined(VIEW)
 if(uCutT>0.){ c*=mix(.12,1.,smoothstep(.0,.05,vCt)); c+=vec3(7.,2.,.35)*exp(-uCutT*1.7)*smoothstep(.022,.004,vCt); }
#endif
#if !defined(VIEW)
 c=fogged(c,vP);
#endif
 o=vec4(max(c,vec3(0.)),1.); }`;
export function mat(defs = {}, uni = {}, opt = {}) { return new T.ShaderMaterial({ glslVersion: G3, defines: defs, uniforms: { ...U, uAmb: { value: new V3(.5, .5, .5) }, uFlash: { value: new V3() }, uRim: { value: 0 }, uFade: { value: 0 }, ...(defs.BONES && !defs.VIEW ? { uCut: { value: new T.Vector4() }, uCutT: { value: 0 } } : {}), ...uni }, vertexShader: VERT, fragmentShader: FRAG, ...opt }); }
export const depthMat = (bones, uni = {}) => new T.ShaderMaterial({ glslVersion: G3, uniforms: uni, defines: bones ? { BONES: 1 } : {}, colorWrite: false, side: T.DoubleSide, vertexShader: `
#if !defined(HERD)
in vec4 aB;
#endif
 uniform mat4 uB[24]; void main(){ vec3 p=position;
#ifdef BONES
 p=((uB[int(aB.x+.5)]*(1.-aB.z)+uB[int(aB.y+.5)]*aB.z)*vec4(p,1.)).xyz;
#endif
 
#if defined(HERD)
 p=(instanceMatrix*vec4(p,1.)).xyz;
#endif
 gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.); }`, fragmentShader: `precision highp float; out vec4 o; void main(){ o=vec4(1.); }` });

// Mesh builder output -> GPU geometry
export function geometry(m, light) {
  if (!m.set) { settle(m, 0, m.gap || .0015, m.gap ? .000003 : .00005); m.set = true; }
  const n = m.p.length / 3, g = new T.BufferGeometry(), nn = new Int8Array(n * 4), c = new Uint8Array(n * 4), ly = new Uint8Array(n), b = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { nn[i * 4 + k] = Math.round(m.n[i * 3 + k] * 127); c[i * 4 + k] = Math.min(255, Math.sqrt(Math.max(0, m.c[i * 3 + k])) * 255 + .5); } c[i * 4 + 3] = Math.min(255, m.g[i] / 8 * 255); ly[i] = m.l[i]; const q = m.b[i] | 0; b[i * 4] = q & 31; b[i * 4 + 1] = q >> 5 & 31; b[i * 4 + 2] = (q >> 10) * 4.05; }
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(m.p), 3)); g.setAttribute('normal', new T.BufferAttribute(nn, 4, true)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(m.uv), 2)); g.setAttribute('aC', new T.BufferAttribute(c, 4, true)); g.setAttribute('aLy', new T.BufferAttribute(ly, 1)); if (m.lm[0] >= 0) g.setAttribute('aLm', new T.BufferAttribute(new Float32Array(m.lm), 2));
  const w = new Float32Array(n * 4); for (let i = 0; i < n; i++) { w[i * 4] = b[i * 4]; w[i * 4 + 1] = b[i * 4 + 1]; w[i * 4 + 2] = b[i * 4 + 2] / 255; } if (m.b.some(v => v)) g.setAttribute('aB', new T.BufferAttribute(w, 4));
  if (light) { g.setAttribute('aSk', new T.BufferAttribute(light[0], 4, true)); g.setAttribute('aLa', new T.BufferAttribute(light[1], 4, true)); }
  g.setIndex(new T.BufferAttribute(n > 65535 ? new Uint32Array(m.i) : new Uint16Array(m.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
const img = src => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => j(new Error('missing ' + src)); i.src = src; });
export async function loadTextures(R, base = 'assets/tex/') {
  const S = 512, N = LAYERS.length, cv = document.createElement('canvas'); cv.width = cv.height = S; const cx = cv.getContext('2d', { willReadFrequently: true }), A = new Uint8Array(S * S * 4 * N), B = new Uint8Array(S * S * 4 * N);
  await Promise.all(LAYERS.map(async (l, i) => { const [a, b] = await Promise.all([img(base + l + '.jpg'), img(base + l + '_n.jpg')]); cx.drawImage(a, 0, 0, S, S); A.set(cx.getImageData(0, 0, S, S).data, i * S * S * 4); cx.drawImage(b, 0, 0, S, S); B.set(cx.getImageData(0, 0, S, S).data, i * S * S * 4); }));
  const mk = (d, cs) => { const t = new T.DataArrayTexture(d, S, S, N); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); if (cs) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  U.tA.value = mk(A, true); U.tN.value = mk(B, false);
}
export async function lightTexture(src) { const i = await img(src), t = new T.Texture(i); t.flipY = false; t.minFilter = T.LinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }

export class Shadow { // an orthographic depth map along the sun
  constructor(size, sh = size) { this.rt = new T.WebGLRenderTarget(size, sh, { depthBuffer: true, format: T.RedFormat, type: T.UnsignedByteType }); const d = new T.DepthTexture(size, sh, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; this.rt.depthTexture = d; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 200); this.m = new T.Matrix4(); this.size = size; }
  // a long map: the picture lies along it, so that no part of it is wasted
  fit(X, Z, y0, y1, dir) { const C = this.cam, up = new V3().crossVectors(dir, new V3(1, 0, 0)).normalize(); C.up.copy(up); C.position.copy(dir).multiplyScalar(100); C.lookAt(0, 0, 0); C.updateMatrixWorld(); const I = C.matrixWorld.clone().invert(), lo = new V3(1e9, 1e9, 1e9), hi = new V3(-1e9, -1e9, -1e9); for (const x of [-X, X]) for (const y of [y0, y1]) for (const z of [-Z, Z]) { const v = new V3(x, y, z).applyMatrix4(I); lo.min(v); hi.max(v); } C.left = lo.x; C.right = hi.x; C.bottom = lo.y; C.top = hi.y; C.near = -hi.z - 1; C.far = -lo.z + 1; C.updateProjectionMatrix(); this.m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(C.projectionMatrix).multiply(C.matrixWorldInverse.copy(I)); return this; }
  aim(c, dir, r, depth = 90) { const C = this.cam, up = Math.abs(dir.y) > .97 ? new V3(1, 0, 0) : new V3(0, 1, 0); C.left = C.bottom = -r; C.right = C.top = r; C.near = .1; C.far = depth * 2; C.position.copy(c).addScaledVector(dir, depth); C.up.copy(up); C.lookAt(c); C.updateProjectionMatrix(); C.updateMatrixWorld(); const t = r * 2 / this.size; const v = C.position.clone().applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(C.quaternion).invert()); const ox = Math.round(v.x / t) * t - v.x, oy = Math.round(v.y / t) * t - v.y; C.translateX(ox); C.translateY(oy); C.updateMatrixWorld(); this.m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(C.projectionMatrix).multiply(C.matrixWorldInverse); return this; }
  render(R, scene) { const o = R.getRenderTarget(); R.setRenderTarget(this.rt); R.clear(true, true, false); R.render(scene, this.cam); R.setRenderTarget(o); }
}
export function skyMesh() {
  const m = new T.ShaderMaterial({ glslVersion: G3, uniforms: { ...U, uCloud: { value: .5 }, uStars: { value: 0 } }, side: T.BackSide, depthWrite: false, vertexShader: `out vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`, fragmentShader: COMMON + `in vec3 d; out vec4 o; uniform float uCloud, uStars; float h3(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
 void main(){ vec3 v=normalize(d); vec3 c=skyCol(v.y*1.7); float s=max(0.,dot(v,uSunDir)); c+=uSunCol*(pow(s,900.)*9.+pow(s,60.)*.12+pow(s,8.)*.05); if(v.y>.015){ vec2 q=v.xz/(v.y+.12)*.11+uTime*.0011; float n=texture(tA,vec3(q,20.)).r*.62+texture(tA,vec3(q*2.7+.3,20.)).r*.27+texture(tA,vec3(q*6.1,20.)).r*.13; float k=smoothstep(.56,.8,n+uCloud*.2-.08)*smoothstep(.015,.22,v.y); vec3 cc=mix(uMid*1.05,uSunCol*.28+uMid*.75,.6-.35*smoothstep(.6,.95,n)+s*.25); c=mix(c,cc,k*.8*uCloud*1.4); }
 if(uStars>0.){ vec3 g=v*170., id=floor(g), f=fract(g)-.5; float r=h3(id); c+=uStars*step(.992,r)*smoothstep(.32,.0,length(f))*smoothstep(.0,.3,v.y)*vec3(.8,.9,1.)*(.4+r); }
 c=mix(uFog,c,smoothstep(-.05,.13,v.y)); o=vec4(max(c,vec3(0.)),1.); }` });
  const g = new T.SphereGeometry(1, 32, 16), q = new T.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 5; return q;
}

// ---- post ----
const FSV = `out vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const fs = (f, uni) => new T.ShaderMaterial({ glslVersion: G3, uniforms: uni, vertexShader: FSV, fragmentShader: 'precision highp float; in vec2 u; out vec4 o; uniform sampler2D t; uniform vec2 px;' + f, depthTest: false, depthWrite: false });
export class Post {
  constructor(R) {
    this.R = R; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.tri = new T.Mesh(g); this.tri.frustumCulled = false; this.sc = new T.Scene(); this.sc.add(this.tri); this.w = this.h = 0; this.samples = 4; this.bloomOn = true;
    const u = () => ({ t: { value: null }, px: { value: new T.Vector2() } });
    this.down = fs(`uniform float th; void main(){ vec3 c=(texture(t,u+px*vec2(-1.,-1.)).rgb+texture(t,u+px*vec2(1.,-1.)).rgb+texture(t,u+px*vec2(-1.,1.)).rgb+texture(t,u+px*vec2(1.,1.)).rgb)*.25; if(th>0.){ c=min(c,vec3(24.)); float l=max(c.r,max(c.g,c.b)); c*=max(0.,l-th)/max(l,.001); } o=vec4(c,1.); }`, { ...u(), th: { value: 0 } });
    this.up = fs(`void main(){ vec3 c=texture(t,u).rgb*4.; c+=(texture(t,u+px*vec2(-1.,0.)).rgb+texture(t,u+px*vec2(1.,0.)).rgb+texture(t,u+px*vec2(0.,-1.)).rgb+texture(t,u+px*vec2(0.,1.)).rgb)*2.; c+=texture(t,u+px*vec2(-1.,-1.)).rgb+texture(t,u+px*vec2(1.,-1.)).rgb+texture(t,u+px*vec2(-1.,1.)).rgb+texture(t,u+px*vec2(1.,1.)).rgb; o=vec4(c/16.,1.); }`, u()); this.up.blending = T.AdditiveBlending; this.up.transparent = true;
    this.fin = fs(`uniform sampler2D b; uniform float ex, sat, hurt, stun, wh, vig, tm, sharp, bl, night, zoom; uniform vec3 tint;
 vec3 aces(vec3 x){ const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(c*x,0.,1.); }
 void main(){ vec2 q=u-.5; vec2 uu=u; if(stun>0.){ uu+=vec2(sin(u.y*9.+tm*3.),cos(u.x*8.+tm*2.4))*.006*stun; } vec3 c=texture(t,uu).rgb; if(sharp>0.){ vec3 n=texture(t,uu+vec2(0.,px.y)).rgb+texture(t,uu-vec2(0.,px.y)).rgb+texture(t,uu+vec2(px.x,0.)).rgb+texture(t,uu-vec2(px.x,0.)).rgb; vec3 cc=c/(1.+c), nn=n*.25; nn/=1.+nn; cc=clamp(cc+(cc-nn)*sharp,vec3(0.),vec3(.995)); c=cc/(1.-cc); }
 if(stun>0.) c=mix(c,(texture(t,uu+vec2(.012,.004)*stun).rgb+texture(t,uu-vec2(.01,.006)*stun).rgb)*.5,.65*stun);
 c+=texture(b,uu).rgb*bl; c*=ex; c=aces(c*1.35); c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,sat*(1.-hurt*.75)); c*=tint; c=mix(c,c*c*(3.-2.*c),.12); if(night>0.) c=mix(c,vec3(l)*vec3(.75,.9,1.15),.28*night);
 float r=dot(q,q)*2.; c*=1.-vig*r*r-hurt*.45*smoothstep(.1,.9,r); c+=vec3(.32,.01,.0)*hurt*smoothstep(.22,1.,r)*(.7+.3*sin(tm*6.)); c=mix(c,vec3(1.),wh); float g=fract(sin(dot(gl_FragCoord.xy+fract(tm)*61.,vec2(12.9898,78.233)))*43758.5453); c+=(g-.5)*.018; o=vec4(c,1.); }`, { ...u(), b: { value: null }, ex: { value: 1 }, sat: { value: 1 }, tint: { value: new V3(1, 1, 1) }, hurt: { value: 0 }, stun: { value: 0 }, wh: { value: 0 }, vig: { value: .28 }, tm: { value: 0 }, sharp: { value: .35 }, bl: { value: .35 }, night: { value: 0 }, zoom: { value: 0 } });
  }
  size(w, h) { w = Math.max(64, w | 0); h = Math.max(64, h | 0); if (this.w === w && this.h === h && this.rt?.samples === this.samples) return; this.w = w; this.h = h; this.rt?.dispose(); this.bl?.forEach(b => b.dispose()); this.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: this.samples, depthBuffer: true, magFilter: T.LinearFilter }); this.bl = []; let a = w, b = h; for (let i = 0; i < 5; i++) { a = Math.max(4, a >> 1); b = Math.max(4, b >> 1); this.bl.push(new T.WebGLRenderTarget(a, b, { type: T.HalfFloatType, depthBuffer: false })); } }
  pass(m, rt, tex, w, h) { m.uniforms.t.value = tex; m.uniforms.px.value.set(1 / w, 1 / h); this.tri.material = m; this.R.setRenderTarget(rt); this.R.render(this.sc, this.cam); }
  render(scene, cam) {
    const R = this.R; R.setRenderTarget(this.rt); R.clear(true, true, false); R.render(scene, cam);
    if (this.bloomOn) { let s = this.rt, w = this.w, h = this.h; this.bl.forEach((b, i) => { this.down.uniforms.th.value = i ? 0 : 1.1; this.pass(this.down, b, s.texture, w * 1, h * 1); s = b; w = b.width; h = b.height; }); for (let i = 3; i >= 0; i--) this.pass(this.up, this.bl[i], this.bl[i + 1].texture, this.bl[i + 1].width, this.bl[i + 1].height); }
    this.fin.uniforms.b.value = this.bl[0].texture; this.fin.uniforms.bl.value = this.bloomOn ? .16 : 0; if (this.view) R.setViewport(...this.view); this.pass(this.fin, null, this.rt.texture, this.w, this.h); if (this.view) R.setViewport(0, 0, R.domElement.width, R.domElement.height);
  }
}
export function makeRenderer(canvas) { const R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false }); R.autoClear = false; R.outputColorSpace = T.LinearSRGBColorSpace; R.info.autoReset = false; R.setClearColor(0, 1); return R; }
export { hex };
