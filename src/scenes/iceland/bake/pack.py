# plate -> webp. usage: python -I pack.py quick|final
import numpy as np, sys, os
from PIL import Image
from scipy import ndimage as nd
T='D:/calm-mode/.dl/iceland/out/'; A='D:/calm-mode/assets/iceland/'; g=np.load(T+sys.argv[1]+'.npz'); c=g['c']; a=np.clip(c[:,:,3],0,1); d=g['d'].copy(); rng=np.random.default_rng(1)
rgb=c[:,:,:3]/np.maximum(a,.02)[:,:,None]; solid=a>.6; i=nd.distance_transform_edt(~solid,return_distances=False,return_indices=True); m=(a<.6); rgb[m]=rgb[i[0][m],i[1][m]]; d[~np.isfinite(d)]=1e4; d[m]=d[i[0][m],i[1][m]]  # colours and distance reach past the edge, so filtering stays clean
q=np.power(np.clip(rgb,0,2)/.62,1/1.42)/2.35; q=np.where(q<.0031308,q*12.92,1.055*np.power(np.maximum(q,1e-6),1/2.4)-.055) # inverse of rg() in the shader, then sRGB
u=lambda x:np.clip(x*255+rng.random(x.shape)*.98,0,255).astype(np.uint8); im=Image.fromarray(np.dstack([u(q),np.clip(a*255+.5,0,255).astype(np.uint8)])); 
if im.width<1920: im=im.resize((1920,1080),Image.LANCZOS)
im.save(A+'rock.webp','WEBP',quality=88,alpha_quality=95,method=6)
e=Image.fromarray(np.clip(np.dstack([d/(60+d)]*3)*255+.5,0,255).astype(np.uint8)); e=e if e.width==1920 else e.resize((1920,1080),Image.BILINEAR); e.save(A+'dep.webp','WEBP',lossless=True,method=6)
for n in ('rock','dep'): print(n,os.path.getsize(A+n+'.webp')>>10,'KB')
