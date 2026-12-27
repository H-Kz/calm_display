# npz light plates -> webp assets. usage: python -I pack.py preview|final
import numpy as np, sys, os
from PIL import Image
T='D:/calm-mode/.dl/santorini/out/'; A='D:/calm-mode/assets/santorini/'; m=sys.argv[1]; d=np.load(T+m+'.npz'); g=np.load(T+m+'_g.npz'); rng=np.random.default_rng(2)
srgb=lambda c:(lambda c:np.where(c<.0031308,c*12.92,1.055*np.power(c,1/2.4)-.055))(np.clip(c,0,1))
b8=lambda x:Image.fromarray(np.clip(x*255+rng.random(x.shape)*.98,0,255).astype(np.uint8))
def sv(im,n,q,**k): im.save(A+n,'WEBP',quality=q,method=6,**k); print(n,im.size,os.path.getsize(A+n)>>10,'KB')
a=d['a'][:,:,0]; sun=d['sun']; sky=d['sky']; print('peaks',[np.percentile(d[k],99.9) for k in ('sun','sky','lamp0','lamp1','lamp2')])
sv(b8(srgb(sun/1.5)),'sun.webp',88); sv(b8(np.dstack([srgb(sky/.75),a[:,:,None]])),'sky.webp',86,alpha_quality=100)
L=np.concatenate([np.sqrt(np.clip(d[f'lamp{i}'].max(-1)/3.5,0,1)) for i in range(3)],0); im=b8(L); h,w=a.shape; sv(im.resize((1440,2430),Image.LANCZOS) if w==1920 else im,'lamp.webp',80)
f=Image.fromarray((np.clip(g['f'],0,1)*255).astype(np.uint8)).resize((960,540),Image.BOX); from PIL import ImageFilter as F; f=np.asarray(f.filter(F.MaxFilter(5)).filter(F.GaussianBlur(3)))/255.
z=np.where(np.isfinite(g['z'])&(g['z']<1e5),g['z'],400.); lo=lambda x:np.asarray(Image.fromarray(x.astype(np.float32)).resize((960,540),Image.BOX)); sv(b8(np.dstack([1-lo(a),np.clip(lo(z)/400,0,1)**.5,f])),'g.webp',88)
b=Image.open(T+'boat.png').crop((60,0,480,476)); sv(b.resize((226,256),Image.LANCZOS),'boat.webp',84,alpha_quality=90)
