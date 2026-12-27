# paints leaf maps (colour+alpha, height) at 1024 px. u = across (midrib at .5), image top = tip
import numpy as np, math
from PIL import Image, ImageDraw, ImageFilter as F
O='D:/calm-mode/.dl/jungle/leaf/'; S=2048; rng=np.random.default_rng(3)
def nz(f,oct=5,seed=0):
    r=np.random.default_rng(seed); a=np.zeros((S,S),np.float32); w=.5
    for o in range(oct): n=int(f*2**o)+2; a+=w*np.asarray(Image.fromarray(r.random((n,n)).astype(np.float32)).resize((S,S),Image.BICUBIC)); w*=.5
    return (a-a.mean())/a.std()
def half(name,x): return None
yy,xx=np.mgrid[0:S,0:S].astype(np.float32)/S; X=xx-.5; Y=1-yy   # Y 0 base .. 1 tip
def finish(name,alpha,vein_main,vein_fine,base,vcol,blot=.12,edge=None):
    n1=nz(5,6,1); n2=nz(60,3,2); c=np.array(base,np.float32)[None,None]*(1+blot*n1[...,None]+.05*n2[...,None]); v=np.clip(vein_main,0,1)[...,None]; f=np.clip(vein_fine,0,1)[...,None]; vc=np.array(vcol,np.float32); c=c*(1-v)+vc*v; c=c*(1-.35*f)+vc*.8*.35*f
    if edge is not None: e=edge[...,None]; c=c*(1-e)+np.array([.36,.25,.08])*e
    spots=(nz(26,4,5)>2.35)[...,None]; c=np.where(spots,c*.5+np.array([.16,.10,.03])*.5,c); c=np.clip(c,0.002,1); s=np.where(c<.0031308,c*12.92,1.055*np.power(c,1/2.4)-.055)
    a=np.asarray(alpha.filter(F.GaussianBlur(1.2)),np.float32)/255 if isinstance(alpha,Image.Image) else alpha
    Image.fromarray((np.dstack([s,a])*255).astype(np.uint8),'RGBA').resize((1024,1024),Image.LANCZOS).save(O+name+'.png')
    h=.5-.32*vein_main-.13*vein_fine+.035*n2+.05*n1; Image.fromarray((np.clip(h,0,1)*255).astype(np.uint8)).resize((1024,1024),Image.LANCZOS).save(O+name+'_h.png')
def line(px,w): im=Image.new('L',(S,S)); d=ImageDraw.Draw(im); 
def veins(curves,w0,w1,blur):
    im=Image.new('L',(S,S)); d=ImageDraw.Draw(im)
    for c in curves:
        for i in range(len(c)-1): k=i/(len(c)-1); w=max(1,(w0*(1-k)+w1*k)*S); d.line([(c[i][0]*S,(1-c[i][1])*S),(c[i+1][0]*S,(1-c[i+1][1])*S)],fill=255,width=int(w))
    return np.asarray(im.filter(F.GaussianBlur(blur)),np.float32)/255
def close(im,r=70): # soften the waist between blade and lobes
    from scipy import ndimage as nd; a=np.asarray(im.resize((512,512),Image.BILINEAR))>127; a=np.pad(a,r); D=lambda m:nd.distance_transform_edt(m); b=D(~a)<r*.6; b=D(b)>r*.6; b=b[r:-r,r:-r]|a[r:-r,r:-r]; out=Image.fromarray((nd.gaussian_filter(b.astype(np.float32),2.5)*255).astype(np.uint8)).resize((S,S),Image.BICUBIC); return out.point(lambda v:255 if v>127 else 0)
def notch(d,y,w): d.polygon([(.5*S,(1-y)*S)]+[((.5-w*k**1.3)*S,(1-y*(1-k))*S) for k in np.linspace(0,1,9)[1:]]+[((.5+w*k**1.3)*S,(1-y*(1-k))*S) for k in np.linspace(1,0,9)[:-1]],fill=0)
def net(k,seed): # fine vein network from cell borders
    r=np.random.default_rng(seed); n=k; P=r.random((n*n,2)); gx,gy=np.meshgrid(np.arange(n),np.arange(n)); P=(np.stack([gx.ravel(),gy.ravel()],1)+P)/n; from scipy.spatial import cKDTree; t=cKDTree(P); q=np.stack([xx[::2,::2].ravel(),yy[::2,::2].ravel()],1); d,_=t.query(q,k=2); e=np.exp(-((d[:,1]-d[:,0])*n/.09)**2).reshape(S//2,S//2); return np.asarray(Image.fromarray(e.astype(np.float32)).resize((S,S),Image.BILINEAR))
N1=net(70,1)
# ---- monstera
def heart(t): # t 0..1 base notch -> tip, half width
    return .49*np.sin(np.pi*np.clip(t,0,1)**.62)**.85*(1-.12*t)
im=Image.new('L',(S,S)); d=ImageDraw.Draw(im); T=np.linspace(0,1,300); by=.10; top=.985
ys=by+(top-by)*T; R=[(.5+heart(t)*(1+.0),y) for t,y in zip(T,ys)]; L=[(1-x,y) for x,y in R]; lob=lambda s:[(.5+s*.30*math.sin(a)*1.05+s*.02,.17-.17*abs(math.cos(a*.5))**1.5*1.0) for a in np.linspace(.25,2.4,30)]
d.polygon([(x*S,(1-y)*S) for x,y in R+L[::-1]],fill=255); 
for s in (-1,1): d.ellipse([(.5+s*.235-.215)*S,(1-.31)*S,(.5+s*.235+.215)*S,(1-.012)*S],fill=255)
im=close(im); d=ImageDraw.Draw(im); notch(d,.19,.05)
main=[[(.5,.17),(.5,.5),(.502,.985)]]; side=[]; 
for s in (-1,1):
    for i in range(8):
        y0=.19+.085*i; a=math.radians(8+3.5*i) if i>1 else math.radians(-32+24*i); ln=.52*(1-.42*(i/8)**1.6); side.append([(.5+s*math.cos(a)*ln*k,y0+(math.sin(a)*ln*k)+.12*k*k*ln*(1 if i>0 else -.4)) for k in np.linspace(0,1,10)])
for s in (-1,1): # splits between side veins, from the margin inwards, rounded inner end; some closed windows near the midrib
    for i in range(1,7):
        y0=.232+.085*i; a=math.radians(10+3.5*i); r0=.155+.03*((i*7)%3)+.01*i*(i>4); f=lambda k:(.5+s*math.cos(a)*k,y0+math.sin(a)*k+.12*k*k/.52); w=.0125+.004*((i*5)%3)
        pts=[f(k) for k in np.linspace(r0,.62,14)]
        for j,(x,y) in enumerate(pts): rr=w*(.75+j/14*1.35); d.ellipse([(x-rr)*S,(1-y-rr)*S,(x+rr)*S,(1-y+rr)*S],fill=0)
        for j in range(13):
            (x,y),(x2,y2)=pts[j],pts[j+1]; d.line([(x*S,(1-y)*S),(x2*S,(1-y2)*S)],fill=0,width=int(2*w*(.75+j/14*1.35)*S))
        if i in(2,3,5): x,y=f(.075+.01*i); d.ellipse([(x-.026)*S,(1-y-.0105)*S,(x+.026)*S,(1-y+.0105)*S],fill=0)
finish('monstera',im,veins(main,.013,.003,3)+.8*veins(side,.0065,.0015,2.5),N1*.8,(.022,.085,.016),(.15,.24,.06))
# ---- banana: long blade, many parallel side veins, torn margin
hw=.47*np.clip(np.sin(np.pi*np.clip(Y,0,1)**.8),0,1)**.42; tear=np.zeros((S,S),np.float32)
for s in (-1,1):
    for i in range(17): y0=.08+rng.random()*.84; dep=rng.uniform(.08,.36); w=rng.uniform(.0012,.0055); yl=y0+.16*np.abs(X)-.02; tear=np.maximum(tear,((np.sign(X)==s)&(np.abs(X)>.47-dep)&(np.abs(Y-yl)<w*(np.abs(X)-.47+dep)/dep*(1+0*X))).astype(np.float32))
al=((np.abs(X)<hw+.006*nz(14,3,8)*.6)&(tear<.5)).astype(np.float32); al=np.asarray(Image.fromarray((al*255).astype(np.uint8)).filter(F.GaussianBlur(1.3)),np.float32)/255
ph=(Y-.16*np.abs(X))*95; sv=np.exp(-((ph-np.round(ph))/.09)**2)*.55+.25*np.exp(-((ph*4-np.round(ph*4))/.16)**2); mr=np.exp(-(X/.012)**2); edge=np.clip((np.abs(X)-hw+.018)/.018,0,1)*np.clip(nz(9,4,11),0,1)
finish('banana',al,mr,sv*(1-mr),(.045,.135,.018),(.22,.31,.08),.14,edge)
# ---- elephant ear (alocasia / philodendron)
im=Image.new('L',(S,S)); d=ImageDraw.Draw(im); T=np.linspace(0,1,300); ys=.20+.785*T; w=.44*np.sin(np.pi*(T*.84+.16))**.9*(1-T**3*.35); d.polygon([(x*S,(1-y)*S) for x,y in list(zip(.5+w,ys))+list(zip(.5-w,ys))[::-1]],fill=255)
for s in (-1,1): d.ellipse([(.5+s*.20-.17)*S,(1-.42)*S,(.5+s*.20+.17)*S,(1-.02)*S],fill=255)
im=close(im); d=ImageDraw.Draw(im); notch(d,.27,.07); side=[]
for s in (-1,1):
    for i in range(8): a=math.radians(-58+17*i if i<3 else 2+9*(i-3)); y0=.25+max(0,i-2)*.105; ln=.40 if i<3 else .47*(1-.09*(i-3)); side.append([(.5+s*math.cos(a)*ln*k,y0+math.sin(a)*ln*k+.10*k*k*ln*(i>2)) for k in np.linspace(0,1,10)])
finish('aroid',im,veins([[(.5,.25),(.5,.985)]],.014,.003,3)+.85*veins(side,.007,.0015,2.5),N1,(.035,.12,.02),(.24,.34,.10))
# ---- plain tropical leaf with drip tip
hw=.36*np.clip(np.sin(np.pi*np.clip(Y*1.0,0,1)**.75),0,1)**.95*(1-.0*Y);  hw=np.maximum(hw,.35*np.clip(1-Y,0,1)**1.5*(Y>.6)); al=(np.abs(X)<hw).astype(np.float32); al=np.asarray(Image.fromarray((al*255).astype(np.uint8)).filter(F.GaussianBlur(1.3)),np.float32)/255
ph=(Y-.55*np.abs(X)-.35*X*X)*13; sv=np.exp(-((ph-np.round(ph))/.055)**2)*np.clip(1-np.abs(X)/.4,0,1)*.7; finish('plain',al,np.exp(-(X/.009)**2),np.clip(sv+N1*.4,0,1),(.03,.105,.018),(.17,.27,.07))
im=Image.new('RGB',(1640,410),(200,200,200)); [im.paste(Image.open(O+n+'.png').resize((400,400)),(i*410,5),Image.open(O+n+'.png').resize((400,400))) for i,n in enumerate(('monstera','banana','aroid','plain'))]; im.save(O+'sheet.png')
