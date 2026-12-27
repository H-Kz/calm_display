# npz -> webp. Fog is folded into the plates: alpha = coverage * transmittance, so the live fog colour shows through 1-alpha.
import numpy as np, os
from PIL import Image, ImageFilter as F
T='D:/calm-mode/.dl/kyoto/out/'; A='D:/calm-mode/assets/kyoto/'; d={k:v.astype(np.float32) for k,v in np.load(T+'final.npz').items()}; rng=np.random.default_rng(2)
srgb=lambda c:(lambda c:np.where(c<.0031308,c*12.92,1.055*np.power(c,1/2.4)-.055))(np.clip(c,0,1)); b8=lambda x:Image.fromarray(np.clip(x*255+rng.random(x.shape)*.98,0,255).astype(np.uint8))
def sv(im,n,q,**k): im.save(A+n,'WEBP',quality=q,method=6,**k); print(n,im.size,os.path.getsize(A+n)>>10,'KB')
tr=np.exp(-np.maximum(d['m']-4,0)/85)[:,:,None]; a=d['a'][:,:,None]*tr; print('p99.9',np.percentile(d['sun']*tr,99.7),np.percentile(d['sky']*tr,99.7))
g8=lambda x:Image.fromarray(np.clip(x*255+.5,0,255).astype(np.uint8))
sv(b8(srgb(d['sun']*tr/1.2)),'sun.webp',74); sv(b8(srgb(d['sky']*tr/.45)),'sky.webp',75); sv(g8(a[:,:,0]),'air.webp',62)
z=np.where(d['a']>.3,np.clip(d['z'],0,90),90.); r=lambda x:Image.fromarray(x.astype(np.float32)).resize((960,540),Image.BOX)
zz=(np.asarray(r(z))/90)**.5; f=np.asarray(b8(np.clip(d['f'],0,1)).resize((960,540),Image.BOX).filter(F.MaxFilter(3)).filter(F.GaussianBlur(4)))/255.; sv(b8(np.dstack([zz,f,f*0])),'g.webp',84)
s=np.load(T+'shaft.npy').max(-1); s=s/np.percentile(s,99.7); print('shaft',s.mean()); sv(b8(np.sqrt(np.clip(s,0,1))),'shaft.webp',86)
