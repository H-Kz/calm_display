# atlas.py dir n cols cellw cellh gain out.png [cropx0 y0 x1 y1]
import numpy as np,sys; from PIL import Image
d,n,cols,cw,ch,g,out=sys.argv[1:8]; n,cols,cw,ch=map(int,(n,cols,cw,ch)); cr=list(map(int,sys.argv[8:12])); rows=-(-n//cols)
A=np.zeros((rows*ch,cols*cw,4),np.float32)
for i in range(n):
    a=np.load('%s/%02d.npy'%(d,i)).astype(np.float32); 
    if cr: a=a[cr[1]:cr[3],cr[0]:cr[2]]
    r=np.stack([np.asarray(Image.fromarray(a[...,k]).resize((cw,ch),Image.LANCZOS)) for k in range(4)],-1); A[(i//cols)*ch:(i//cols+1)*ch,(i%cols)*cw:(i%cols+1)*cw]=r
al=np.clip(A[...,3],0,1); al[al<.02]=0; c=A[...,:3]*float(g)/np.maximum(al,.02)[...,None]; c=np.clip(c,0,1); c=np.where(c<.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055); c[al==0]=0
Image.fromarray((np.concatenate([c,al[...,None]],-1)*255+.5).astype(np.uint8),'RGBA').save(out)
