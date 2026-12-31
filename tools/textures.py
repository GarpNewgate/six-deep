# Paints every tiling surface texture (colour and normal) with numpy. Colours stay near neutral so map tints can steer them.
import numpy as np, os
from PIL import Image
N=512; rng=np.random.default_rng(7); OUT='game/assets/tex'; os.makedirs(OUT,exist_ok=True)
yy,xx=np.mgrid[0:N,0:N]/N
def fbm(f0=4,oct=5,seed=0,gain=.5):
    r=np.random.default_rng(seed); out=np.zeros((N,N)); a=1;t=0
    for o in range(oct):
        f=f0*2**o
        if f>N//2: break
        g=r.random((f,f)); u=xx*f; v=yy*f; i=u.astype(int); j=v.astype(int); fu=u-i; fv=v-j; fu=fu*fu*(3-2*fu); fv=fv*fv*(3-2*fv)
        A=g[j%f,i%f]; B=g[j%f,(i+1)%f]; C=g[(j+1)%f,i%f]; D=g[(j+1)%f,(i+1)%f]
        out+=a*((A*(1-fu)+B*fu)*(1-fv)+(C*(1-fu)+D*fu)*fv); t+=a; a*=gain
    return out/t
def cells(n,seed):
    r=np.random.default_rng(seed); p=r.random((n,2)); d1=np.full((N,N),9.); d2=d1.copy(); idx=np.zeros((N,N),int)
    for k,(a,b) in enumerate(p):
        dx=np.abs(xx-a); dx=np.minimum(dx,1-dx); dy=np.abs(yy-b); dy=np.minimum(dy,1-dy); d=np.hypot(dx,dy); m=d<d1; d2=np.where(m,d1,np.minimum(d2,d)); idx=np.where(m,k,idx); d1=np.minimum(d1,d)
    return d1,d2,idx
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def save(name,col,h,ns=2.0):
    if col.ndim==2: col=np.repeat(col[...,None],3,2)
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*N/64*ns; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*N/64*ns; l=np.sqrt(dx*dx+dy*dy+1); n=np.stack([-dx/l,dy/l,1/l],2)*.5+.5
    Image.fromarray((np.clip(col,0,1)*255).astype('u1')).save(f'{OUT}/{name}.jpg',quality=86); Image.fromarray((np.clip(n,0,1)*255).astype('u1')).save(f'{OUT}/{name}_n.jpg',quality=88)
def rgb(v,a,b): a=np.array(a);b=np.array(b); return a+(b-a)*v[...,None]
def lines(c,w,x): d=np.abs(((x*c+.5)%1)-.5)/c; return 1-sm(w*.4,w,d)
f=fbm(3,6,1); f2=fbm(8,5,2); f3=fbm(32,4,3); big=fbm(2,3,4)
# plaster: trowelled, patchy, chipped to a darker coat
chip=sm(.63,.66,fbm(5,5,9)); c=.86+.1*(f-.5)+.05*(f3-.5); c=rgb(np.clip(c,0,1),(0,0,0),(1,.985,.96)); c=c*(1-chip[...,None]*.11)-.05*sm(.5,.8,big)[...,None]; save('plaster',c,f2*.25+f3*.1-chip*.25,1.2)
# concrete with form seams, pits, stains
pit=sm(.74,.8,fbm(40,2,11)); seam=np.maximum(lines(1,.004,xx),lines(2,.004,yy)); c=.72+.16*(f-.5)+.1*(f3-.5)-.16*sm(.5,.75,fbm(3,4,12))-.22*pit-.2*seam; save('concrete',rgb(np.clip(c,0,1),(.0,.0,.0),(1,.99,.965)),f2*.15+f3*.1-pit*.4-seam*.5,1.5)
# brick
rows=16; r=np.floor(yy*rows); bx=xx*8+(r%2)*.5; ci=np.floor(bx)%8; ex=np.minimum(bx%1,1-bx%1)/8; ey=np.minimum((yy*rows)%1,1-(yy*rows)%1)/rows; e=np.minimum(ex,ey); wob=(f3-.5)*.004; m=sm(.0035,.0065,e+wob); br=rng.random((rows,8))[r.astype(int),ci.astype(int)]; hue=rng.random((rows,8))[r.astype(int),ci.astype(int)]
c=(.62+.34*br+.18*(f2-.5)+.12*(f3-.5))*m; c=np.stack([c*(1+.05*hue),c*(.97-.05*hue),c*(.94-.06*hue)],2)+((1-m)*(.7+.1*f3))[...,None]*np.array([1,.98,.93]); save('brick',c,m*.8+f3*.15*m,1.8)
# asphalt
ag=fbm(90,2,20); cr=1-sm(.0,.012,cells(14,21)[1]-cells(14,21)[0]); c=.42+.22*(ag-.5)+.12*(f-.5)-.16*cr*sm(.45,.6,big); save('asphalt',rgb(np.clip(c,0,1),(0,0,.01),(1,1,1)),ag*.35-cr*.4,1.1)
# sand: ripples and grit
rp=np.sin((yy*22+f*2.4+np.sin(xx*TAU*2)*.25 if (TAU:=2*np.pi) else 0)*TAU); c=.8+.05*rp*sm(.35,.7,big)+.12*(f-.5)+.12*(fbm(80,2,31)-.5); save('sand',rgb(np.clip(c,0,1),(.0,.0,.0),(1,.9,.72)),rp*.14*sm(.3,.7,big)+f3*.12,1.2)
# wood grain and planks
def grain(seed,sx=1): g=fbm(4,5,seed); u=(yy*26*sx+g*3.0); return .5+.5*np.sin(u*2*np.pi)*(.4+.6*fbm(6,3,seed+1))
def fine(seed): r=np.random.default_rng(seed); a=r.random((N,1))*.6+r.random((N,1))*.4; return np.repeat(a,N,1)
g=grain(40); c=.7+.16*(g-.5)+.14*(fine(41)-.5)+.1*(f-.5); save('wood',rgb(np.clip(c,0,1),(.02,.0,-.02),(1,.88,.72)),g*.12+fine(41)*.12,1.2)
P=8; pi=np.floor(yy*P).astype(int); off=rng.random(P)[pi]; tone=rng.random(P)[pi]; gap=lines(P,.0045,yy); u2=(xx+off)%1; endj=1-sm(.0015,.004,np.minimum(u2,1-u2)); gg=np.stack([np.roll(grain(50+k%3,1.6)[:,:],int(off_*N),1) for k,off_ in enumerate([0])],0)[0]
c=(.62+.26*tone+.16*(gg-.5)+.14*(fine(43)-.5)+.1*(f2-.5))*(1-.65*np.maximum(gap,endj)); nail=0; save('planks',rgb(np.clip(c,0,1),(.02,.0,-.02),(1,.9,.78)),(1-np.maximum(gap,endj))*.6+gg*.08+fine(43)*.08,1.6)
# painted metal: scratches, worn seams
sc=np.zeros((N,N)); 
for k in range(70): a=rng.random(4); t=np.linspace(0,1,260); X=((a[0]+t*(a[2]-.5)*.5)%1*N).astype(int)%N; Y=((a[1]+t*(a[3]-.5)*.5)%1*N).astype(int)%N; sc[Y,X]=1
ru=sm(.66,.78,fbm(6,5,61)); c=.8+.07*(f-.5)+.05*(f3-.5)+.14*sc; c=np.stack([c-ru*.2,c-ru*.32,c-ru*.42],2); save('metal',c,f3*.06-sc*.15+ru*f3*.3,1.0)
# corrugated sheet
w=np.sin(xx*2*np.pi*12); prof=np.clip(w*1.6,-1,1); ru=sm(.58,.75,fbm(4,5,63))*sm(.2,.9,yy*.4+.6*fbm(3,3,64)); c=.76+.12*prof+.08*(f-.5)+.05*(f3-.5); c=np.stack([c-ru*.12,c-ru*.27,c-ru*.38],2); save('corrug',c,prof*.9+ru*f3*.2,1.7)
# tiles
T=8; tg=np.maximum(lines(T,.0045,xx),lines(T,.0045,yy)); tv=rng.random((T,T))[np.floor(yy*T).astype(int),np.floor(xx*T).astype(int)]; ck=(np.floor(yy*T)+np.floor(xx*T))%2; dirt=sm(.5,.8,f); c=(.78+.08*tv+.07*ck+.06*(f3-.5)-.12*dirt)*(1-.42*tg); save('tile',rgb(np.clip(c,0,1),(0,0,0),(1,.99,.97)),(1-tg)*.5+f*.05,1.5)
# snow
c=.93+.05*(f-.5)+.05*(fbm(60,2,71)-.5); sp=sm(.86,.95,fbm(120,1,72)); save('snow',rgb(np.clip(c+sp*.08,0,1),(-.02,.0,.03),(.97,.985,1.0)),f*.5+f3*.15,1.6)
# rust plate
ru=fbm(5,6,81); c=rgb(np.clip(ru*1.3-.15,0,1),(.36,.2,.13),(.86,.52,.3)); save('rust',c+(.12*(f3-.5))[...,None],ru*.4+f3*.2,1.4)
# grass, dirt
bl=fbm(70,3,91); c=.5+.42*(bl-.5)+.3*(f-.5); save('grass',rgb(np.clip(c,0,1),(.16,.2,.08),(.98,1.0,.62)),bl*.7+f2*.2,1.6)
d1,d2,_=cells(120,95); st=sm(.03,.015,d1)*(rng.random(120)[_]>.55); c=.62+.24*(f-.5)+.2*(f3-.5)+.16*st; save('dirt',rgb(np.clip(c,0,1),(.0,.0,.0),(1,.9,.77)),f2*.3+f3*.25+st*.45,1.6)
# roof tar, carpet, diamond plate, panel, rock
gv=fbm(110,1,101); c=.5+.25*(gv-.5)+.1*(f-.5)-.12*lines(3,.006,yy); save('tar',c,gv*.35,1.2)
wv=np.sin(xx*2*np.pi*64)*np.sin(yy*2*np.pi*64); c=.74+.1*wv+.14*(f-.5)-.1*sm(.55,.8,big); save('carpet',c,wv*.25+f3*.1,1.0)
u=(xx+yy)*12; v=(xx-yy)*12; di=((np.floor(u)+np.floor(v))%2); du=np.abs(u%1-.5); dv=np.abs(v%1-.5); lug=np.where(di>0,sm(.16,.1,du)*sm(.42,.36,dv),sm(.16,.1,dv)*sm(.42,.36,du)); c=.66+.2*lug+.1*(f-.5)-.12*sm(.5,.8,f2); save('plate',c,lug*.8,1.7)
g2=np.maximum(lines(2,.004,xx),lines(1,.004,yy)); c=.86+.05*(f-.5)+.03*(f3-.5)-.3*g2-.12*sm(.55,.85,fbm(3,4,111))*sm(.4,1,yy); save('panel',rgb(np.clip(c,0,1),(0,0,0),(1,.99,.97)),-g2*.6+f*.05,1.3)
d1,d2,id_=cells(26,121); fc=rng.random(26)[id_]; rg=1-sm(0,.02,d2-d1); c=.58+.24*fc+.2*(f2-.5)+.12*(f3-.5)-.2*rg; save('rock',rgb(np.clip(c,0,1),(.0,.0,.0),(1,.96,.9)),fc*.6+f2*.5-rg*.4,1.8)
save('emit',.9+.3*(f2-.5)-.35*sm(.55,.7,fbm(6,4,131)),f2*.4,1.0)
# the upper floors of a city. One picture covers 14 m: four storeys of 3.5 m. Row 0 of the picture is the bottom of the wall
def facade(name,bays,ww,wh,sill,base,seed,strip=False):
    r=np.random.default_rng(seed); h=yy*14; w=xx*14; bw=14/bays; st=np.floor(h/3.5).astype(int)%4; bay=np.floor(w/bw).astype(int)%bays; hy=h%3.5; wx=w%bw-bw/2; px=14/N
    inx=1-sm(ww/2-px,ww/2+px,np.abs(wx)); iny=sm(sill-px,sill+px,hy)*(1-sm(sill+wh-px,sill+wh+px,hy)); win=inx*iny
    fr=win*(1-sm(.05,.09,np.minimum(ww/2-np.abs(wx),np.minimum(hy-sill,sill+wh-hy)))); mull=win*(1-sm(.025,.05,np.abs(wx))) if ww<2.2 else 0; bar=win*(1-sm(.025,.05,np.abs(hy-sill-wh*.62)))
    k=r.random((4,bays))[st,bay]; q=r.random((4,bays))[st,bay]; up=(hy-sill)/wh; glass=np.stack([.10+.10*up,.13+.12*up,.16+.13*up],2)*(1+.5*(f2-.5))[...,None]
    cur=((k>.45)&(np.abs(wx)>ww*(.10+.3*q))).astype(float); cloth=np.array([.62,.58,.5])*(.55+.3*np.abs(np.sin(wx*26)))[...,None]; glass=glass*(1-cur[...,None]*.75)+cloth*cur[...,None]*.6
    lit=(k<.09)[...,None]; glass=np.where(lit,np.array([1.,.8,.5])*(.8+.25*up)[...,None],glass); board=((q>.9)&(k>.3))[...,None]; glass=np.where(board,np.array([.46,.36,.25])*(.7+.5*((hy*3)%1>.08))[...,None]*(.8+.4*f3)[...,None],glass)
    led=sm(sill-.17,sill-.14,hy)*(1-sm(sill-.02,sill,hy))*(1-sm(ww/2+.12,ww/2+.16,np.abs(wx))); band=(1-sm(.10,.16,hy))+sm(3.36,3.42,hy); streak=(1-sm(ww/2,ww/2+.1,np.abs(wx)))*(1-sm(0,sill,sill-hy))*(hy<sill)*fbm(60,2,seed+5)
    c=base*(.92+.16*(f-.5)+.1*(f3-.5))[...,None]*np.ones(3)-.16*streak[...,None]; c=c*(1-.12*band[...,None])+.10*led[...,None]; c=c*(1-win[...,None])+glass*win[...,None]; m=np.clip(fr+mull+bar,0,1)[...,None]; c=c*(1-m)+np.array([.7,.68,.64])*m
    save(name,c,-win*.7+m[...,0]*.3+led*.5+f3*.06*(1-win),1.6)
facade('flats',5,1.25,1.75,.9,.82,201); facade('office',4,2.9,1.9,.85,.7,211)
save('noise',np.stack([fbm(3,5,141),fbm(6,5,142),fbm(24,4,143)],2),f*.0,1.0)
print(sum(os.path.getsize(f'{OUT}/{n}') for n in os.listdir(OUT))//1024,'KB',len(os.listdir(OUT)))
im=Image.new('RGB',(6*256,4*256)); 
for k,n in enumerate(sorted(n for n in os.listdir(OUT) if '_n' not in n)): im.paste(Image.open(f'{OUT}/{n}').resize((256,256)),((k%6)*256,(k//6)*256))
im.save('dist/tex.png')
