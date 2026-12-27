import numpy as np; from PIL import Image
o=[]
for i in (5,15,17,19):
    a=np.load('catf/%02d.npy'%i).astype('f'); o.append(np.clip((a[...,:3]*2+.02*(1-a[...,3:])),0,1)**(1/2.2)); print(i,np.where(a[...,3].max(1)>.1)[0][[0,-1]],np.where(a[...,3].max(0)>.1)[0][[0,-1]],a.shape)
Image.fromarray((np.vstack([np.hstack(o[:2]),np.hstack(o[2:])])*255).astype('uint8')).save('a.png')
