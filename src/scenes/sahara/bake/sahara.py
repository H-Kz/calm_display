import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from common import *
a=args(); spp=int(a[0]); pct=int(a[1]); OUT=os.path.dirname(__file__).replace('\\','/')+'/sh/'
reset(); s=setup(1920,1080,spp); s.render.resolution_percentage=pct
def P3(x,y,z=0.): return np.stack([x,y,np.broadcast_to(np.asarray(z,float),x.shape)],-1)
def dunes(x,y):
    # system 1: long ridges running away from the viewer, slip faces to the right
    def sys_(s,t,lam,A0,seed,wa,wb):
        s=s+wa*vn(P3(t/105.,s*0+seed,1.),seed)+wb*vn(P3(t/38.,s/130.,2.),seed+1)+.9*vn(P3(t/8.,s/25.,3.),seed+2); u=s/lam; i=np.floor(u); f=u-i
        A=A0*(.62+.38*vn(P3(i*7.3,t/150.,4.),seed+4)+.22*vn(P3(i*3.1,t/60.,5.),seed+5)); A=np.maximum(A,.15*A0)
        w=np.minimum(A*1.62/lam,.42); c=.94-w; st=np.clip(f/c,0,1); up=st*st*(1.75-.75*st); up=.55*up+.45*st**1.25; lee=np.clip(1-(f-c)/w,0,1); foot=.06; lee=np.where(lee<foot,lee*lee/(2*foot)+foot/2,lee)-foot/2*np.clip(1-lee/foot,0,1)*0
        return A*np.where(f<c,up,lee), (f>=c)&(f<c+w*.97), np.abs(f-c)*lam
    h1,l1,c1=sys_(x,y,118.,25.,11,46.,12.)
    ca,sa=math.cos(.95),math.sin(.95); h2,l2,c2=sys_(x*ca+y*sa+40,-x*sa+y*ca,170.,21.,31,36.,10.); h2=h2-5.0
    big=10*vn(P3(x/520.,y/520.,7.),3)+4*vn(P3(x/210.,y/210.,9.),5)
    m=h2>h1; h=np.maximum(h1,h2); return h+big*np.clip(np.hypot(x,y-0)/160,0,1), np.where(m,l2,l1).astype(float), np.where(m,c2,c1)
CX,CY=float(a[2]) if len(a)>2 else 0.,float(a[3]) if len(a)>3 else 0.; EYE=float(a[4]) if len(a)>4 else 5.; YAW=float(a[5]) if len(a)>5 else 0.
gz=lambda x,y:float(dunes(np.array([[x]]),np.array([[y]]))[0][0,0])
camz=gz(CX,CY)+EYE; HF=62.
nu,nv=(1500,1700) if pct>60 else (900,1000)
th=np.radians(YAW+np.linspace(-38,38,nu))[:,None]; r=np.exp(np.linspace(math.log(3.),math.log(3600),nv))[None]; X=CX+np.sin(th)*r; Y=CY+np.cos(th)*r; H,Lee,Cd=dunes(X,Y)
H=H+.05*fbm(P3(X/3.,Y/3.),3,9)*(1-Lee)+.02*fbm(P3(X/1.1,Y/1.1),2,12)
n=N('sand'); uv=n.n('UVMap').outputs[0]; sl=n.attr('lee'); cd=n.attr('crest'); pos=n.n('NewGeometry').outputs['Position']
g1=n.tex('D:/calm-mode/.dl/sahara/sand_01/diffuse.jpg',uv=n.mapping(uv,(.35,.35,1))); col=n.mix(.62,n.mix(1,g1,(1.5,1.32,1.12),'MULTIPLY'),(.50,.36,.235)); big=n.noise(.018,5,pos); col=n.mix(n.ramp(big,.3,.7),n.mix(1,col,(.82,.80,.80),'MULTIPLY'),col)
# wind ripples: crossing the wind, forking, asymmetric, fading on slip faces
def rip(scale,dist,det,amp,rot):
    w=n.n('TexWave',wave_type='BANDS',bands_direction='X',wave_profile='SAW'); n.l(n.mapping(pos,(1,.55,1),rot=(0,0,rot)),w.inputs['Vector']); w.inputs['Scale'].default_value=scale; w.inputs['Distortion'].default_value=dist; w.inputs['Detail'].default_value=2.5; w.inputs['Detail Scale'].default_value=det; w.inputs['Detail Roughness'].default_value=.45; f=w.outputs[1]
    q=n.ramp(f,0,.72,0,1); q2=n.ramp(f,.72,1,1,0); return n.math('MULTIPLY',n.math('MULTIPLY',q,q2),amp)
r1=rip(1.25,15.,.22,1.,.20); r2=rip(1.95,17.,.26,.72,.06); r3=rip(3.1,14.,.4,.42,.13)
# patches of different wavelength meet in forks instead of crossing like cloth; whole areas stay smooth
m1=n.ramp(n.noise(.21,3,pos,.6),.44,.56); m2=n.ramp(n.noise(.13,3,n.mapping(pos,(1,1,1),(31,7,0)),.6),.50,.62); calm=n.ramp(n.noise(.055,4,n.mapping(pos,(1,.6,1),(5,50,0)),.6),.30,.54,.14,1.)
mx=lambda f,a,b:n.math('ADD',n.math('MULTIPLY',a,n.math('SUBTRACT',1,f)),n.math('MULTIPLY',b,f))
rr=n.math('MULTIPLY',mx(m2,mx(m1,r1,r2),r3),calm)
rr=n.math('MULTIPLY',rr,n.math('SUBTRACT',1,n.math('MULTIPLY',sl,.93))); rr=n.math('MULTIPLY',rr,n.ramp(cd,.4,3.,.25,1.))
gr=n.noise(9,5,pos,.7); hh=n.math('ADD',rr,n.math('MULTIPLY',gr,.05)); 
b=n.bsdf(col,.95,hh,1.,.05,.15); SD=n.done(b)
o=mesh('d',np.stack([X,Y,H],-1).reshape(-1,3),grid(nu,nv)[:,::-1],np.stack([X,Y],-1).reshape(-1,2),dict(lee=Lee,crest=np.clip(Cd,0,10)),SD)
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); s.camera=co; cam.clip_end=9000; cam.clip_start=.05; PITCH=float(a[6]) if len(a)>6 else 9.
co.location=(CX,CY,camz); d=Vector((math.sin(math.radians(YAW))*math.cos(math.radians(PITCH)),math.cos(math.radians(YAW))*math.cos(math.radians(PITCH)),math.sin(math.radians(PITCH)))); co.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); cam.lens=36/(2*math.tan(math.radians(HF)/2))
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(.30,.42,.80,1); bg.inputs[1].default_value=.10
sun=bpy.data.lights.new('s','SUN'); sun.energy=3.; sun.angle=.02; sun.color=(.84,.91,1.); so=bpy.data.objects.new('s',sun); bpy.context.collection.objects.link(so); sd=Vector((math.sin(math.radians(YAW-74))*math.cos(math.radians(13)),math.cos(math.radians(YAW-74))*math.cos(math.radians(13)),math.sin(math.radians(13)))); so.rotation_euler=(-sd).to_track_quat('-Z','Y').to_euler()
s.cycles.max_bounces=3; s.render.film_transparent=True
render(OUT+'beauty.exr')
if len(a)>7:
    # distance pass, and sand sources along crests and on the windward slopes
    m=N('Z'); e=m.n('Emission'); MW=m.done(e.outputs[0]); cd_=m.n('CameraData'); m.l(m.math('DIVIDE',cd_.outputs[2],4000),e.inputs[1]); s.view_layers[0].material_override=MW; s.cycles.samples=16; s.cycles.use_denoising=False; bg.inputs[1].default_value=0; so.hide_render=True; s.cycles.max_bounces=0; render(OUT+'dist.exr')
    rs=np.random.RandomState(4); q=Cd<.35; I=np.argwhere(q&(r*np.ones_like(X)<700)&(r*np.ones_like(X)>9)); k=rs.permutation(len(I))[:9000]; I=I[k]; p=np.stack([X[I[:,0],I[:,1]],Y[I[:,0],I[:,1]],H[I[:,0],I[:,1]]],-1)
    # keep only crests seen from the camera
    dg=bpy.context.evaluated_depsgraph_get(); cl=co.location; keep=[]
    for v in p:
        t=Vector(v)+Vector((0,0,.12)); dd=(t-cl); hit,loc,*_=s.ray_cast(dg,cl,dd.normalized(),distance=dd.length-.3); keep.append(not hit)
    p=p[np.array(keep)]; np.save(OUT+'crest.npy',p); print('CREST',len(p))
    J=np.argwhere((Lee<.5)&(r*np.ones_like(X)<120)&(r*np.ones_like(X)>6)&(Cd>.6)); J=J[rs.permutation(len(J))[:4000]]; g=np.stack([X[J[:,0],J[:,1]],Y[J[:,0],J[:,1]],H[J[:,0],J[:,1]]],-1); e_=1.2; g2=np.stack([g[:,0]+e_,g[:,1]+.25*e_,dunes((g[:,0]+e_)[None],(g[:,1]+.25*e_)[None])[0][0]],-1); np.save(OUT+'ground.npy',np.concatenate([g,g2-g],1))
    json_=dict(pos=[CX,CY,camz],yaw=YAW,pitch=PITCH,hfov=HF); import json; json.dump(json_,open(OUT+'cam.json','w'))
