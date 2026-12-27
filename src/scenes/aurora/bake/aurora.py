import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from common import *
from collections import OrderedDict
a=args(); spp=int(a[0]); pct=int(a[1]); which=(a[2] if len(a)>2 else 'A,B,C').split(','); HERE=os.path.dirname(__file__).replace('\\','/'); OUT=HERE+'/au/'; D='D:/calm-mode/.dl/campfire/'
reset(); s=setup(1920,1080,spp); s.render.resolution_percentage=pct; rs=np.random.RandomState(7)
P=lambda *q:np.stack(np.broadcast_arrays(*[np.asarray(v,float) for v in q]),-1)
Z=np.load(OUT+'tomb.npy').astype(float); px=14.5; CX,CY,AZ,HF=880,280,236.,78.; z0=Z[CY,CX]+30; VZ=.86; EYE=3.
def dem(x,y): # local frame: y forward, x right (m)
    A=math.radians(AZ); e=x*math.cos(A)+y*math.sin(A); n=-x*math.sin(A)+y*math.cos(A); u=np.clip(CX+e/px,1,Z.shape[1]-3); v=np.clip(CY-n/px,1,Z.shape[0]-3)
    i=np.floor(u).astype(int); j=np.floor(v).astype(int); f=u-i; g=v-j
    def w(t): return [((-.5*t+1.)*t-.5)*t,(1.5*t-2.5)*t*t+1.,((-1.5*t+2.)*t+.5)*t,(.5*t-.5)*t*t]
    wx,wy=w(f),w(g); r=0
    for b in range(4):
        for c in range(4): r=r+wx[c]*wy[b]*Z[np.clip(j+b-1,0,Z.shape[0]-1),np.clip(i+c-1,0,Z.shape[1]-1)]
    return (r-z0)*VZ
nu,nv=(2300,1500) if pct>60 else (1200,900)
th=np.radians(np.linspace(-43,43,nu))[:,None]; r=np.geomspace(700,15500,nv)[None]; X=np.sin(th)*r; Y=np.cos(th)*r; H=dem(X,Y)
gx=(dem(X+12,Y)-dem(X-12,Y))/24; gy=(dem(X,Y+12)-dem(X,Y-12))/24; sl=np.hypot(gx,gy); st=ss(.45,1.1,sl)
H=H+st*(20*fbm(P(X/90.,Y/90.,H/70.),6,3)+26*(.35-np.abs(fbm(P(X/110.,Y/110.,H/260.),5,8))))+ (1-st)*1.5*fbm(P(X/60.,Y/60.,0),3,5)
H=H*(.35+.65*ss(0,60,H))+1.8*fbm(P(X/70.,Y/70.,0),4,9)-.4
xr,xt=np.gradient(X,axis=1),np.gradient(X,axis=0); yr,yt=np.gradient(Y,axis=1),np.gradient(Y,axis=0); hr,ht=np.gradient(H,axis=1),np.gradient(H,axis=0); dt_=xr*yt-xt*yr; sl=.45*sl+.62*np.hypot((hr*yt-ht*yr)/dt_,(xr*ht-xt*hr)/dt_)
def cut(n,sh): # nothing below the water line
    t=n.n('BsdfTransparent'); m=n.n('MixShader'); x=n.n('SeparateXYZ'); n.l(n.n('NewGeometry').outputs['Position'],x.inputs[0]); n.l(n.math('GREATER_THAN',x.outputs[2],0.),m.inputs[0]); n.l(t.outputs[0],m.inputs[1]); n.l(sh,m.inputs[2]); return n.done(m.outputs[0])
def snow(name,rock=True):
    n=N(name); g=n.n('NewGeometry'); pos=g.outputs['Position']; col=(.86,.88,.92)
    if rock:
        slope=n.attr('slope'); nz=n.noise(.012,8,pos,.68); k=n.math('ADD',slope,n.math('MULTIPLY',n.math('SUBTRACT',nz,.5),2.4)); f=n.ramp(k,.92,1.12); rc=n.mix(n.ramp(n.noise(.03,6,pos),.3,.7),(.10,.095,.09),(.035,.034,.036)); col=n.mix(f,col,rc)
        return cut(n,n.bsdf(col,.8,n.noise(.05,8,pos,.7),.6,6.,.2))
    return cut(n,n.bsdf(col,.75,n.math('ADD',n.noise(1.4,4,pos),n.math('MULTIPLY',n.noise(26,4,pos,.7),.10)),.7,.12,.3))
FAR=[mesh('far',np.stack([X,Y,H],-1).reshape(-1,3),grid(nu,nv)[:,::-1],None,dict(slope=sl),snow('snowrock'))]
# conifers: scanned sapling, thickened to tree size, snow resting on upward facing needles
ms,al=gltf(D+'fir_sapling/fir_sapling.gltf'); fl=[norm(join([o],'fir%d'%q),1.) for q,o in enumerate(ms)]
hs=[max(v.co.z for v in o.data.vertices) for o in fl]; print('FIRS',[(o.name,len(o.data.polygons),round(h,2)) for o,h in zip(fl,hs)])
for o in fl:
    o.location=(0,-500,0)
    for m in o.data.materials:
        t=m.node_tree; b=[q for q in t.nodes if q.type=='BSDF_PRINCIPLED'][0]; inp=b.inputs['Base Color']; src=inp.links[0].from_socket if inp.links else None
        g=t.nodes.new('ShaderNodeNewGeometry'); x=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'],x.inputs[0]); nz=t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=9; tc=t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'],nz.inputs['Vector'])
        ad=t.nodes.new('ShaderNodeMath'); ad.operation='ADD'; t.links.new(x.outputs[2],ad.inputs[0]); t.links.new(nz.outputs[0],ad.inputs[1]); mr=t.nodes.new('ShaderNodeMapRange'); t.links.new(ad.outputs[0],mr.inputs[0]); mr.inputs[1].default_value=.72; mr.inputs[2].default_value=1.12
        mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; ins=[i for i in mx.inputs if i.enabled]; t.links.new(mr.outputs[0],ins[0]); ins[2].default_value=(.8,.84,.9,1)
        if src: t.links.new(src,ins[1])
        else: ins[1].default_value=(.03,.05,.025,1)
        t.links.new([o_ for o_ in mx.outputs if o_.enabled][0],inp)
good=[i for i,h in enumerate(hs) if h>.8] or [int(np.argmax(hs))]
M=340000; thr=np.radians(rs.uniform(-42,42,M)); rr=np.sqrt(rs.uniform(900**2,6500**2,M)); x=np.sin(thr)*rr; y=np.cos(thr)*rr; h=dem(x,y); q=np.hypot((dem(x+10,y)-dem(x-10,y))/20,(dem(x,y+10)-dem(x,y-10))/20)
dn=fbm(P(x/420.,y/420.,0),4,21); keep=(h>2)&(h<210+140*dn)&(q<.75)&(dn+.42-.9*h/260+.35*rs.rand(M)>0); I=np.where(keep)[0]; print('TREES',len(I))
m=N('needles'); g=m.n('NewGeometry'); xx=m.n('SeparateXYZ'); m.l(g.outputs['Normal'],xx.inputs[0]); nz=m.noise(1.1,3,g.outputs['Position']); ND=m.done(m.bsdf(m.mix(m.ramp(m.math('ADD',xx.outputs[2],nz),1.12,1.5),(.022,.034,.022),(.72,.77,.84)),.8))
def spire(seed):
    q=np.random.RandomState(seed); V=[];F=[]
    for k in range(150):
        t=(k/150)**.85; z=.05+.95*t; L=(.165*(1-t)**.8+.012)*q.uniform(.7,1.2); A=k*2.4+q.rand(); d=np.array([math.cos(A),math.sin(A),0]); e=np.array([-d[1],d[0],0]); b=len(V); c=np.array([0,0,z]); w_=L*.30
        V+=[c,c+d*L*.6+e*w_+[0,0,-L*.30],c+d*L+[0,0,-L*.42],c+d*L*.6-e*w_+[0,0,-L*.30]]; F+=[[b,b+1,b+2,b+3]]
    o=mesh('spire%d'%seed,V,F,None,{},ND,False); o.location=(0,-500,0); return o
SP=[spire(k) for k in range(6)]
for i in I: sc=rs.uniform(9,19); FAR.append(inst(SP[rs.randint(6)],(x[i],y[i],h[i]*(.35+.65*float(ss(0,60,h[i])))-1.),(0,0,rs.rand()*6.28),(sc*1.15,sc*1.15,sc)))
TB=N('stem'); TK=TB.done(TB.bsdf((.05,.04,.032),.9,TB.noise(9,6),.6,.03))
def spruce(x,y,z,Ht,seed): # trunk plus whorls of real conifer sprays (the scanned sapling, laid sideways)
    q=np.random.RandomState(seed); t=np.linspace(0,1,40)[:,None]; th=(np.arange(14)/14*2*np.pi)[None]; R=.017*Ht*(1-t)**.9+.012; bx=.012*Ht*np.sin(t*3+seed)*t
    FG.append(mesh('stem',np.stack([x+bx+R*np.cos(th),y+R*np.sin(th),z+t*Ht*np.ones_like(th)],-1).reshape(-1,3),grid(40,14,True),None,{},TK))
    n=int(15*Ht**.92)+40
    for k in range(n):
        u=(k+.5)/n; u=u**1.12; zz=.06+.93*u; L=Ht*(.215*(1-u)**.78+.020)*q.uniform(.68,1.18)*(1 if u>.12 else .8); A=k*2.39996+q.normal()*.3; el=-.42+.95*u**1.6+q.normal()*.09
        d=Vector((math.cos(A)*math.cos(el),math.sin(A)*math.cos(el),math.sin(el))); o=inst(fl[q.randint(len(fl))],(x+.012*Ht*math.sin(u*3+seed)*u,y,z+zz*Ht)); rot=d.to_track_quat('Z','Y').to_matrix(); 
        o.rotation_euler=rot.to_euler(); o.scale=(L*.95,L*.50,L); FG.append(o)
# near bank, snow covered, with framing trees
def bank(x,y):
    sh=8.6+11.*(np.abs(x-1.5)/11.)**1.7+1.3*vn(P(x/6.,0,0),4)+.5*vn(P(x/1.9,y/3.,0),5); d=sh-y; return np.where(d>0,.42*(1-np.exp(-np.maximum(d,0)/1.1))+.05*np.maximum(d,0)+.16*fbm(P(x/3.,y/3.,0),4,6)*ss(0,3,d)+.9*ss(9,24,np.abs(x-1.5)),-.5+0*d)
gx_=np.linspace(-46,46,1500)[:,None]; gy_=np.linspace(3.,70,1300)[None]; BX,BY=np.broadcast_arrays(gx_,gy_); BH=bank(BX,BY); FG=[mesh('bank',np.stack([BX,BY,BH],-1).reshape(-1,3),grid(1500,1300)[:,::-1],None,{},snow('near',False))]
for (x_,y_,sc,k) in [(-19.5,28,15.5,0),(-24.5,33,20,1),(-15.6,25,8.,2),(-28.5,35,17,3),(-12.6,21.5,3.6,1),(-21.5,40,13,4),(21.5,31,11.5,2),(26.5,36,16.5,0),(17.6,26.5,5.4,3),(31,38,13,1),(14.6,22.5,2.2,0)]:
    z_=float(bank(np.array([x_]),np.array([y_]))[0]); spruce(x_,y_,max(z_,.3)-.1,sc,k+int(abs(x_)*10))
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); s.camera=co; co.location=(0,0,EYE); co.rotation_euler=(math.radians(90),0,0); cam.lens=36/(2*math.tan(math.radians(HF)/2)); cam.shift_y=.20*9/16; cam.clip_end=30000; cam.clip_start=.5
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(1,1,1,1); s.render.film_transparent=True
def sun(az,el,ang):
    l=bpy.data.lights.new('s','SUN'); l.energy=1.; l.angle=math.radians(ang); o=bpy.data.objects.new('s',l); bpy.context.collection.objects.link(o); d=Vector((math.sin(math.radians(az))*math.cos(math.radians(el)),math.cos(math.radians(az))*math.cos(math.radians(el)),math.sin(math.radians(el)))); o.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); return o
# A: curtain standing to the left, B: overhead arc coming towards the viewer from the right, C: rest of the sky
SA,SB=sun(-68,30,34),sun(72,46,60); s.cycles.max_bounces=3
for layer,objs in (('bg',FG),('fg',FAR)):
    for o in FAR+FG: o.hide_render=False
    for o in objs: o.hide_render=True
    for k in which:
        SA.hide_render=k!='A'; SB.hide_render=k!='B'; bg.inputs[1].default_value=.32 if k=='C' else 0
        render(OUT+layer+k+'.exr'); print('DONE',layer,k,flush=True)
