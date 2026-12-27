import numpy as np; from PIL import Image; from scipy import ndimage as nd
O='D:/calm-mode/.dl/campfire/'
L=lambda k:np.load('cf/%s.npy'%k)[...,:3].astype(np.float32)
E,A,B,M=L('ember'),L('left'),L('right'),L('moon'); lum=lambda c:c@np.array([.2126,.7152,.0722],np.float32)
# chroma from the white lights; the ember pass only gives brightness
W=A+B+.25*M+1e-5; ch=W/np.maximum(lum(W),1e-5)[...,None]; ch=np.clip(ch,0,3)
e=E[...,0]*.55; m=lum(M)*.16; m=np.minimum(m,.10); l=lum(A)*1.; r=lum(B)*1.; T=e+l+r+m
C=ch*T[...,None]; K=1.6; enc=np.clip(C/K,0,1)**(1/2.6); print('clip',(C>K).mean(), 'T',np.percentile(T,[1,50,99]))
Image.fromarray((enc*255+.5).astype(np.uint8)).save('cf/base.png')
S=np.stack([e,l,r],-1)/np.maximum(T,1e-5)[...,None]; w,h=960,540
def rs(x,w,h): return np.asarray(Image.fromarray(x.astype(np.float32)).resize((w,h),Image.LANCZOS))
s=np.vstack([rs(nd.gaussian_filter(S[...,i],.8),w,h) for i in range(3)]); Image.fromarray((np.clip(s,0,1)*255+.5).astype(np.uint8)).save('cf/share.png')
G=np.load('cf/glow.npy')[...,0].astype(np.float32); print('glow',G.max(),np.percentile(G,[90,99,99.9])); mk=np.load('cf/mask.npy').astype(np.float32); front=nd.gaussian_filter(mk[...,0],.7)
y0,y1,x0,x1=216,918,576,1344; a=np.vstack([np.clip(G[y0:y1,x0:x1],0,1)**.5,front[y0:y1,x0:x1]]); Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save('cf/aux.png')
