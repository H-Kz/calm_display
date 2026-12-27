# npz light plates -> webp assets
import numpy as np, os
from PIL import Image
T='D:/calm-mode/.dl/venice/out/'; A='D:/calm-mode/assets/venice/'; d={k:v.astype(np.float32) for k,v in np.load(T+'final.npz').items()}; rng=np.random.default_rng(2)
srgb=lambda c:(lambda c:np.where(c<.0031308,c*12.92,1.055*np.power(c,1/2.4)-.055))(np.clip(c,0,1)); b8=lambda x:Image.fromarray(np.clip(x*255+rng.random(x.shape)*.98,0,255).astype(np.uint8)); g8=lambda x:Image.fromarray(np.clip(x*255+.5,0,255).astype(np.uint8))
def sv(im,n,q,**k): im.save(A+n,'WEBP',quality=q,method=6,**k); print(n,im.size,os.path.getsize(A+n)>>10,'KB')
root=lambda x,k:np.clip(x/k,0,1)**.4 # lamp light has a long range: 2.5 power code
rgba=lambda c,a:Image.merge('RGBA',(*b8(c).split(),g8(a)))
for p in ('','b_','r_'): d[p+'A']=d[p+'lamp0']+d[p+'lamp2']; d[p+'B']=d[p+'lamp1']; print(p,'p99.5',[round(float(np.percentile(d[p+k],99.5)),3) for k in ('sky','A','B')],'max',[round(float(d[p+k].max()),2) for k in ('sky','A','B')])
S=.5; L=6.
sv(rgba(srgb(d['sky']/S),d['a']),'sky.webp',91,alpha_quality=100); sv(b8(root(d['A'],L)),'la.webp',88); sv(b8(root(d['B'],L)),'lb.webp',88)
h,w=d['a'].shape; ys,xs=np.where(d['b_a']>.004); x0,x1,y0=xs.min()//8*8-8,(xs.max()//8+2)*8,ys.min()//8*8-8; x0=max(x0,0); x1=min(x1,w); c=lambda k:d[k][y0:,x0:x1]; print('BOATBOX uv',x0/w,x1/w,'v0..',1-y0/h)
occ=1-np.where(d['b_a']>.05,np.clip(np.load(T+'hold.npy')/np.maximum(d['b_a'],.05),0,1),1.); sv(rgba(srgb(c('b_sky')/S),c('b_a')),'bsky.webp',90,alpha_quality=100); sv(b8(np.concatenate([root(c('b_A'),L),root(c('b_B'),L)],0)),'blamp.webp',90)
sv(rgba(srgb(d['r_sky']/S),d['r_a']),'rsky.webp',88,alpha_quality=90); sv(b8(np.concatenate([root(d['r_A'],L),root(d['r_B'],L)],0)),'rlamp.webp',88)
z=np.where(d['a']>.3,np.clip(d['z'],0,120),120.); lo=lambda x,m=Image.BOX:np.asarray(Image.fromarray(x.astype(np.float32)).resize((960,540),m)); sv(g8((lo(z)/120)**.5),'z.webp',92); sv(g8(occ),'occ.webp',80)
q=np.load(T+'pass.npz'); f=q['f'].astype(np.float32); bd=q['bd']; n,H,W=f.shape[:3]; print('PASS bd',bd.tolist(),W,H); diff=np.abs(f-f[:1]).max((0,1,3)) if False else np.abs(f-f[:1])[...,3].max((0,1)); xs=np.where(diff>.15)[0]; a,b=xs.min()-8,xs.max()+8; print('ROWER u',a/W,b/W)
k=.75; chan=lambda im,wh:(lambda c:Image.merge('RGBA',[Image.fromarray(np.where(np.asarray(c[3])<2,0,np.asarray(v)).astype(np.uint8)) for v in c]))([v.resize(wh,Image.LANCZOS) for v in im.split()]) # colour is already multiplied by alpha: resize channel by channel and keep empty pixels black
rs=lambda im,s:chan(im,(round(im.width*s),round(im.height*s)))
im=lambda x:rgba(srgb(x[:,:,:3]/S),x[:,:,3]); sv(rs(im(f[0]),k),'hull.webp',92,alpha_quality=95,exact=True); cells=[chan(im(x[:,a:b]),(round((b-a)*k)//2*2,round(H*k)//2*2)) for x in f]; cw,ch=cells[0].size; sh=Image.new('RGBA',(cw*8,ch*2)); [sh.paste(c_,((i%8)*cw,(i//8)*ch)) for i,c_ in enumerate(cells)]; sv(sh,'row.webp',84,alpha_quality=95,exact=True); print('CELL',cw,ch)
