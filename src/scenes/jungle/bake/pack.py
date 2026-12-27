import numpy as np, os
from PIL import Image, ImageFilter as F
T='D:/calm-mode/.dl/jungle/out/'; A='D:/calm-mode/assets/jungle/'; d={k:v.astype(np.float32) for k,v in np.load(T+'final.npz').items()}; rng=np.random.default_rng(2)
srgb=lambda c:(lambda c:np.where(c<.0031308,c*12.92,1.055*np.power(c,1/2.4)-.055))(np.clip(c,0,1)); b8=lambda x:Image.fromarray(np.clip(x*255+rng.random(x.shape)*.98,0,255).astype(np.uint8)); g8=lambda x:Image.fromarray(np.clip(x*255+.5,0,255).astype(np.uint8))
def sv(im,n,q,**k): im.save(A+n,'WEBP',quality=q,method=6,**k); print(n,im.size,os.path.getsize(A+n)>>10,'KB')
print('p99.7',[float(np.percentile(d[k],99.7)) for k in ('sun0','sky0','sun1','sky1')]); tr=d['a0']*np.exp(-np.maximum(d['m0']-5,0)/70)
sv(b8(srgb(d['sun0']/1.6)),'sun.webp',80); sv(b8(srgb(d['sky0']/.7)),'sky.webp',80); sv(g8(tr),'air.webp',72)
bl=lambda im,r:im.filter(F.GaussianBlur(r)); a=d['a1'][:,:,None]; W=(1440,810)
fg=lambda k,s:bl(b8(srgb(d[k]/s)).resize(W,Image.LANCZOS),.7); sv(fg('sun1',2.2),'fsun.webp',86); r,g,b=fg('sky1',.9).split(); al=bl(g8(d['a1']).resize(W,Image.LANCZOS),.7); al=al.point(lambda v:round(v/17)*17); sv(Image.merge('RGBA',(r,g,b,al)),'fsky.webp',86,alpha_quality=100)
z=np.where(d['a0']>.3,np.clip(d['z0'],0,90),90.); rs=lambda x:Image.fromarray(x.astype(np.float32)).resize((960,540),Image.BOX); zz=(np.asarray(rs(z))/90)**.5; f=np.asarray(b8(np.clip(d['f0'],0,1)).resize((960,540),Image.BOX).filter(F.GaussianBlur(3)))/255.; sv(b8(np.dstack([zz,f,f*0])),'g.webp',93)
s=np.load(T+'shaft.npy').max(-1); print('shaft pct',np.percentile(s,[50,90,99.7])); s=s/np.percentile(s,99.7); sv(b8(np.sqrt(np.clip(s,0,1))),'shaft.webp',84)
sv(Image.open(T+'toucan.png'),'toucan.webp',86,alpha_quality=100)
