import numpy as np; from PIL import Image
L=lambda n:np.load('au/%s.npy'%n).astype(np.float32); W=np.array([.3,.59,.11],np.float32); l=lambda a:np.clip(a[...,:3]@W,0,None)
bg={k:L('bg'+k) for k in 'ABC'}; fg={k:L('fg'+k) for k in 'ABC'}; a=np.clip(bg['A'][...,3],0,1); r=np.where((a>.01).any(1))[0]; print('rows',r[0],r[-1],a.shape)
R0,R1=250,780; un=lambda x,al:x/np.maximum(al,.05)
from scipy import ndimage as nd
def fill(x,al): # bleed colours outward so edges do not darken
    m=al>.5; i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True); u=un(x,al); return np.where(m,u,u[i[0],i[1]])
S={'A':.26,'B':.29,'C':.32}
for k in 'ABC': print(k,np.percentile(l(bg[k])[a>.9],[50,99]),np.percentile(l(fg[k])[fg[k][...,3]>.9],[50,99]))
t=[np.sqrt(np.clip(fill(l(bg[k]),a),0,1)) for k in 'ABC']; o=np.vstack([x[R0:R1] for x in t]+[a[R0:R1]]); Image.fromarray((np.clip(o,0,1)*255+.5).astype(np.uint8)).save('au/land.png')
f=np.clip(fg['A'][...,3],0,1); u=un(l(fg['C']),f); z=np.zeros_like(f); z[780:1000,330:480]=1; z[780:1000,1490:1735]=1; bad=nd.binary_dilation((u<.05)&(z>0)&(f>.02)&(nd.uniform_filter(f,41)<.97),iterations=1); f=np.where(bad,0,f); print('ticks',bad.sum()); n=.85*l(fg['A'])+.18*l(fg['B']); o=np.vstack([np.sqrt(np.clip(fill(n,f),0,1)),np.sqrt(np.clip(fill(l(fg['C']),f),0,1)),f]); Image.fromarray((np.clip(o,0,1)*255+.5).astype(np.uint8)).save('au/fg.png')
