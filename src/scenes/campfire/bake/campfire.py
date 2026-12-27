import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from common import *
D='D:/calm-mode/.dl/campfire/'; OUT=os.path.dirname(__file__).replace('\\','/')+'/cf/'
a=args(); spp=int(a[0]) if a else 64; pct=int(a[1]) if len(a)>1 else 50; which=a[2].split(',') if len(a)>2 else ['ember','left','right','moon','glow','mask']
reset(); s=setup(1920,1080,spp); s.render.resolution_percentage=pct
T=lambda t,k:D+t+'/'+k+'.jpg'
rs=np.random.RandomState(11)
EM=[]  # emission mix nodes
def emit(n,base,glow,col=(1.,.24,.03),k=1.):
    # emission: lights the scene, hidden from camera unless glow pass
    e=n.n('Emission'); e.inputs[0].default_value=(*col,1); v=n.n('Value'); v.outputs[0].default_value=0; EM.append((v,k))
    lp=n.n('LightPath'); cam=n.n('Value'); cam.outputs[0].default_value=0; EM.append((cam,None))
    vis=n.math('MAXIMUM',n.math('SUBTRACT',1,lp.outputs['Is Camera Ray']),cam.outputs[0]); n.l(n.math('MULTIPLY',n.math('MULTIPLY',glow,v.outputs[0]),vis),e.inputs[1])
    ad=n.n('AddShader'); n.l(base,ad.inputs[0]); n.l(e.outputs[0],ad.inputs[1]); return ad.outputs[0]
# ---------- log material
n=N('log'); uv=n.n('UVMap').outputs[0]; ch=n.attr('char'); cr=n.attr('crack'); fc=n.attr('face'); cap=n.attr('cap'); heat=n.attr('heat'); rg=n.attr('ring'); ash=n.attr('ash')
bark=n.tex(T('pine_bark','diffuse'),uv=uv); wood=n.tex(T('rough_wood','diffuse'),uv=n.mapping(uv,(1.2,1.6,1),rot=(0,0,0)))
wood=n.mix(.55,wood,(.55,.36,.2),'MULTIPLY'); wood=n.mix(.35,wood,(.42,.27,.15))
ringc=n.mix(n.ramp(n.math('SINE',n.math('ADD',n.math('MULTIPLY',rg,46),n.math('MULTIPLY',n.noise(9,5),7))),-1.2,1.1),(.245,.16,.092),(.31,.205,.118)); ringc=n.mix(n.ramp(n.noise(40,6,rough=.7),.35,.7),n.mix(1,ringc,(.62,.6,.58),'MULTIPLY'),ringc)
bark=n.mix(1,bark,(.62,.56,.52),'MULTIPLY'); wood=n.mix(1,wood,(.86,.80,.74),'MULTIPLY'); c=n.mix(fc,bark,wood); c=n.mix(cap,c,ringc)
scorch=n.mix(n.ramp(ch,0,.55),c,n.mix(.86,c,(.012,.009,.007)))
co=n.coord(); chc=n.mix(n.ramp(n.noise(60,6),.35,.7),(.007,.0065,.0065),(.034,.032,.031)); 
c=n.mix(n.ramp(ch,.3,.75),scorch,chc)
c=n.mix(n.math('MULTIPLY',ash,n.ramp(n.noise(35,7,rough=.7),.46,.70)),c,(.21,.20,.19))
rough=n.math('SUBTRACT',.85,n.math('MULTIPLY',n.ramp(ch,.5,.9),.33))
b=n.bsdf(c,rough,n.noise(220,6,rough=.7),.45,.0025,.5)
gl=n.math('MULTIPLY',n.math('MULTIPLY',cr,heat),n.ramp(n.noise(14,4),.36,.62))
LOG=n.done(emit(n,b,gl,k=1.))
bkh=pix(T('pine_bark','displacement'))[...,0]; wdh=pix(T('rough_wood','displacement'))[...,0]
def log(p0,p1,R,seed,cuts=(),hot=(0,0,.12),hr=.34):
    p0=np.array(p0,float);p1=np.array(p1,float);L=np.linalg.norm(p1-p0);ax=(p1-p0)/L; up=np.array([0,0,1.]) if abs(ax[2])<.9 else np.array([0,1.,0]); sx=np.cross(up,ax);sx/=np.linalg.norm(sx);sy=np.cross(ax,sx)
    nu,nv,nc=560,300,26; t=np.linspace(0,1,nu)[:,None]; th=(np.arange(nv)/nv*2*np.pi)[None]; r0=np.full((nu,nv),R)
    cx=np.cos(th)*np.ones_like(t);cy=np.sin(th)*np.ones_like(t); P=np.stack([cx*1.2,cy*1.2,t*L*4*np.ones_like(th)],-1); r0*=1+.10*fbm(P+seed*7,3,seed)+.05*np.sin(th*2+seed)
    r=r0.copy(); face=np.zeros_like(r)
    for k,(phi,d) in enumerate(cuts):
        cc=np.cos(th-phi); wob=d*(1+.10*vn(np.stack([t*L*5*np.ones_like(th),0*t+seed+k+th*0,th*0+t*0],-1),k)); q=np.where(cc>.02,wob/np.maximum(cc,.02),9); m=q<r; face=np.where(m,1,face); r=np.minimum(r,q)
    U=np.stack([t*L*1.5*np.ones_like(th)+seed*.37, th/(2*np.pi)*max(1,round(2*np.pi*R*3))*np.ones_like(t)],-1)
    # position before detail
    end=np.minimum(t,1-t)*L
    wx=p0+ax*(t[...,None]*L)+sx*(r*np.cos(th))[...,None]+sy*(r*np.sin(th))[...,None]
    bow=(np.sin(t*np.pi)*.02*L)[...,None]*sy*(-1)**seed; wx=wx+bow
    # char by distance to fire core with noise
    dd=np.linalg.norm((wx-np.array(hot))*np.array([1,1,.62]),axis=-1); nn=fbm(wx*7,5,seed+3); char=1-ss(hr*.72,hr*1.18,dd+.13*nn)
    bh=samp(bkh,U[...,0],U[...,1]); wh=samp(wdh,U[...,0]*1.2,U[...,1]*1.6)
    # peeling bark patches away close to char
    q=np.stack([r*np.cos(th)*34,r*np.sin(th)*34,t*L*24*np.ones_like(th)],-1); q=q+.35*np.stack([vn(q*.7,5),vn(q*.7,6),vn(q*.7,7)],-1); f1,f2,_=vor(q,seed); f1b,f2b,_=vor(q*2.3,seed+9)
    crk=1-ss(.03,.24,f2-f1); crb=1-ss(.02,.2,f2b-f1b)
    det=(1-face)*((bh-.5)*.017)+face*((wh-.5)*.006)+.004*fbm(P*6,4,seed+5)
    dch=-.0062*crk-.0018*crb+.0035*(1-np.clip(f1,0,1))-.007*np.clip(fbm(wx*11,3,seed+8),0,1)
    r=r+det*(1-.75*char)+char*(dch-.10*R); r=r*(1-.45*char*np.exp(-end/(.45*R)))
    crack=np.maximum(crk**2,.55*crb**3)*ss(.35,.8,char)
    heat=np.clip(1.25-dd/hr,0,1)**1.3*ss(-.35,.35,fbm(wx*9,3,seed+31)+.15)
    wx=p0+ax*(t[...,None]*L)+sx*(r*np.cos(th))[...,None]+sy*(r*np.sin(th))[...,None]+bow
    ang=np.clip((np.gradient(wx,axis=1)[...,:]),-9,9)
    nz=(sx*np.cos(th)[...,None]+sy*np.sin(th)[...,None])[...,2]
    ash=char*np.clip(ss(.0,.9,nz)*.55+.5*(1-ss(0,.35,f1))*.5,0,1)*(1-crack)*ss(-.1,.35,fbm(wx*11,4,seed+17))
    # caps
    rows=[];ats=[]
    def cp(end):
        i=0 if end==0 else -1; cen=p0 if end==0 else p1; sg=-1 if end==0 else 1; ring=wx[i]; ks=np.linspace(1,0,nc+1)[1:]
        o=[];m=[]
        for k in ks:
            q=cen+(ring-cen)*k; nz2=vn(q*45+seed,3)*.0022+.005*vn(q*14,4)+ (-.004)*np.clip(1-abs(np.sin(np.arctan2((q-cen)@sy,(q-cen)@sx)*1.5+seed+2*k))*9,0,1)*(k>.15); q=q+ax*sg*(nz2[:,None]+(.004+.022*np.mean(char[i]))*np.sqrt(max(0,1-k*k))); o.append(q); m.append(np.full(nv,k))
        return np.array(o),np.array(m)
    c0,m0=cp(0);c1,m1=cp(1)
    V=np.concatenate([c0[::-1],wx,c1]);NU=len(V)
    ext=lambda A:np.concatenate([np.repeat(A[:1],nc,0),A,np.repeat(A[-1:],nc,0)])
    capm=np.concatenate([np.ones_like(m0),np.zeros((nu,nv)),np.ones_like(m1)]); ringm=np.concatenate([m0[::-1],np.ones((nu,nv)),m1])
    UU=np.concatenate([np.repeat(U[:1],nc,0),U,np.repeat(U[-1:],nc,0)])
    F=grid(NU,nv,True)
    o=mesh('log%d'%seed,V.reshape(-1,3),F,UU.reshape(-1,2),dict(char=ext(char),crack=ext(crack)*(1-capm*.6),face=ext(face),cap=capm,ring=ringm*R/.07,heat=ext(heat)*(1-.8*capm),ash=ext(ash)*(1-capm)),LOG); return o
pi=math.pi
front=[]
def lean(phi,rb,off,over,R,seed,cuts=(),apex=.47):
    ph=math.radians(phi); b=np.array([rb*math.cos(ph),rb*math.sin(ph),.035]); t=np.array([off[0],off[1],apex]); d=(t-b)/np.linalg.norm(t-b); return log(tuple(b),tuple(t+d*over),R,seed,cuts,hot=(0,-.02,.24),hr=.315)
lean(203,.50,(.045,-.03),.24,.053,1)
lean(243,.47,(-.035,-.075),.17,.047,2,[(2.6,.030)])
lean(309,.50,(.0,-.085),.29,.055,3)
lean(346,.49,(-.05,-.01),.16,.048,4,[(4.4,.028)])
lean(62,.46,(-.02,.05),.31,.052,5)
lean(133,.47,(.035,.045),.20,.049,6,[(1.2,.03)])
log((-.60,-.20,.062),(-.06,-.40,.058),.054,7,[(1.7,.034)],hot=(0,-.12,.10),hr=.30)
log((.58,-.30,.058),(.06,-.24,.075),.049,8,hot=(0,-.12,.10),hr=.32)
# ---------- embers
n=N('ember'); co=n.coord('Object'); geo=n.n('NewGeometry'); oi=n.n('ObjectInfo').outputs['Random']
ao=n.n('AmbientOcclusion'); ao.inputs['Distance'].default_value=.05; aof=ao.outputs[1]
nzv=n.n('SeparateXYZ'); n.l(geo.outputs['Normal'],nzv.inputs[0]); wp=geo.outputs['Position']
nn=n.noise(9,4,wp); fine=n.noise(70,6,wp,.7); vorn=n.n('TexVoronoi',feature='DISTANCE_TO_EDGE'); vorn.inputs['Scale'].default_value=62; n.l(wp,vorn.inputs['Vector']); vc=n.ramp(vorn.outputs[0],.0,.10,1,0)
hot=n.attr('hot') ; 
ashf=n.math('MULTIPLY',n.ramp(nzv.outputs[2],.05,.8),n.ramp(fine,.36,.56)); base=n.mix(n.ramp(fine,.3,.7),(.008,.0075,.007),(.045,.042,.04)); base=n.mix(ashf,base,(.36,.345,.33))
g=n.math('ADD',n.math('MULTIPLY',n.ramp(aof,.75,.15),1.1),n.math('MULTIPLY',vc,.55)); g=n.math('MULTIPLY',g,n.ramp(nn,.36,.62)); g=n.math('MULTIPLY',g,n.math('SUBTRACT',1,n.math('MULTIPLY',ashf,.72)))
d=n.n('SeparateXYZ'); n.l(wp,d.inputs[0]); rr=n.math('SQRT',n.math('ADD',n.math('POWER',d.outputs[0],2),n.math('POWER',d.outputs[1],2)))
g=n.math('MULTIPLY',g,n.ramp(n.math('ADD',rr,n.math('MULTIPLY',n.math('SUBTRACT',nn,.5),.25)),.44,.20)); g=n.math('MULTIPLY',g,n.ramp(fine,.2,.6,.45,1.15))
EMB=n.done(emit(n,n.bsdf(base,.8,fine,.6,.003),g))
var=[]
for k in range(26):
    bm=bmesh.new(); 
    for _ in range(16): v=rs.normal(size=3); v/=np.linalg.norm(v); v=np.clip(v*1.25,-.8,.8)*(1,.75,.62); bm.verts.new(v)
    bmesh.ops.convex_hull(bm,input=bm.verts[:]); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS'); bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=5,use_grid_fill=True); bmesh.ops.triangulate(bm,faces=bm.faces[:])
    me=bpy.data.meshes.new('ch%d'%k); bm.to_mesh(me); bm.free(); V=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',V); V=V.reshape(-1,3); f1,f2,_=vor(V*2.6,k); V=V*(1+.10*fbm(V*3,4,k)[:,None]-.10*(1-ss(0,.18,f2-f1))[:,None]); me.vertices.foreach_set('co',V.ravel()); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); me.update(); me.materials.append(EMB); o=bpy.data.objects.new(me.name,me); var.append(o)
def mound(r): return .085*np.clip(1-(r/.47)**2,0,1)
for i in range(3400):
    r=.58*rs.rand()**.62; th=rs.rand()*2*pi; z=mound(r)*(rs.rand()**.5); sz=(.007+.024*rs.rand()**2.6)*(1.3-r); inst(var[rs.randint(26)],(r*math.cos(th),r*math.sin(th),z+.004),tuple(rs.rand(3)*6.28),sz)
# ---------- ground
gx=np.sinh(np.linspace(-1,1,1500)*3.1)/np.sinh(3.1)*9; gy=np.sinh(np.linspace(-.62,1,1500)*3.1)/np.sinh(3.1)*15
X,Y=np.meshgrid(gx,gy,indexing='ij'); R=np.hypot(X,Y); Pp=np.stack([X,Y,X*0],-1)
bgh=pix(T('burned_ground_01','displacement'))[...,0]; lfh=pix(T('forest_leaves_03','displacement'))[...,0]
wn=fbm(Pp*2.2,4,2); burn=1-ss(.75,1.35,R+.45*wn); u1,v1=X/1.3+.31,Y/1.3+.13; u2,v2=X/1.7,Y/1.7
Z=(samp(bgh,u1,v1)-.5)*.05*burn+(samp(lfh,u2,v2)-.5)*.030*(1-burn)+.05*fbm(Pp*.8,3,4)*ss(.8,2.5,R)+.12*fbm(Pp*.25,2,6)*ss(2,6,R); pit=1-ss(.45,.62,R+.05*wn); Z=Z*(1-.85*pit)+.012*fbm(Pp*22,4,8)*pit+.05*np.exp(-((R-.78)/.14)**2)*0
n=N('ground'); uv=n.n('UVMap').outputs[0]; b1=n.tex(T('burned_ground_01','diffuse'),uv=n.mapping(uv,(1/1.3,1/1.3,1),(.31,.13,0))); b2=n.tex(T('forest_leaves_03','diffuse'),uv=n.mapping(uv,(1/1.7,1/1.7,1)))
b1=n.mix(.45,b1,(.10,.075,.055)); b2=n.mix(n.ramp(n.noise(1.3,4),.3,.7),b2,n.mix(1,b2,(.62,.5,.42),'MULTIPLY')); c=n.mix(n.attr('burn'),b2,b1); 
fine=n.noise(26,8,rough=.7); ashc=n.mix(n.ramp(fine,.3,.7),(.09,.085,.08),(.36,.345,.33)); c=n.mix(n.math('MULTIPLY',n.attr('pit'),n.ramp(n.noise(7,5),.25,.5)),c,ashc)
h2=n.tex(T('forest_leaves_03','displacement'),'Non-Color',uv=n.mapping(uv,(1/1.7,1/1.7,1))); h1=n.tex(T('burned_ground_01','displacement'),'Non-Color',uv=n.mapping(uv,(1/1.3,1/1.3,1),(.31,.13,0))); hh=n.math('ADD',n.mix(n.attr('burn'),h2,h1),n.math('MULTIPLY',fine,.06)); GR=n.done(n.bsdf(c,.9,hh,.8,.035,.3))
mesh('ground',np.stack([X,Y,Z],-1).reshape(-1,3),grid(1500,1500),np.stack([X,Y],-1).reshape(-1,2),dict(burn=burn,pit=pit),GR)
# ---------- stones: scanned rocks round the fire
stones=[]
for id in ('stone_01','rock_07','rock_09','namaqualand_boulder_03','namaqualand_boulder_05','moon_rock_01'):
    ms,al=gltf(D+id+'/'+id+'.gltf'); o=norm(join(ms,id),1.); o.location=(50,50,0); stones.append(o)
hz=[.62,.5,.45,.6,.6,.7]
N_=15; ang=0; k=0
while ang<2*pi-.12:
    w=.19+.10*rs.rand(); r=.76+.03*rs.normal(); a_=ang+w/r/2+.4; x,y=r*math.cos(a_),r*math.sin(a_)
    fr=math.sin(a_)<-.55; sc=w*(.92 if fr else 1.35)
    j=[0,3,4,0,3,4,5,1,2][k%9]; inst(stones[j],(x,y,-.018-.015*rs.rand()),(rs.normal()*.25,rs.normal()*.25,rs.rand()*6.28),(sc,sc,sc*(1.35 if not fr else .95))); ang+=w/r*.86; k+=1
for i in range(150):
    r=.8+3.2*rs.rand()**1.6; th=rs.rand()*6.28; inst(stones[rs.randint(6)],(r*math.cos(th),r*math.sin(th),-.006),tuple(rs.rand(3)*6.28),.012+.055*rs.rand()**4)
# debris + branches
ms,al=gltf(D+'bark_debris_01/bark_debris_01.gltf')
for q,o in enumerate(ms):
    o=norm(join([o],'deb%d'%q),1.); o.location=(50,55,0)
    for i in range(max(1,int(46/len(ms)))): r=.85+2.4*rs.rand(); th=rs.rand()*6.28; inst(o,(r*math.cos(th),r*math.sin(th),.004),(0,0,rs.rand()*6.28),.05+.10*rs.rand())
ms,al=gltf(D+'dry_branches_medium_01/dry_branches_medium_01.gltf')
for q,o in enumerate(ms):
    o=norm(join([o],'br%d'%q),1.); o.location=(50,60,0)
    for i in range(4): r=1.1+2.5*rs.rand(); th=rs.rand()*6.28; inst(o,(r*math.cos(th),r*math.sin(th),.0),(0,0,rs.rand()*6.28),.35+.5*rs.rand())
# spare firewood stack, right rear
for i,(x,y,z) in enumerate([(1.25,.75,.06),(1.38,.9,.065),(1.5,.72,.06),(1.33,.8,.17),(1.46,.84,.175),(1.40,.8,.275)]):
    log((x-.33+.03*rs.normal(),y-.2,z),(x+.30,y+.18+.04*rs.normal(),z+.01),.058+.008*rs.rand(),20+i,[(rs.rand()*6,.02),(rs.rand()*6,.03)][:1+i%2],hot=(0,0,-9))
# ---------- trunks
n=N('trunk'); uv=n.n('UVMap').outputs[0]; c=n.tex(T('pine_bark','diffuse'),uv=uv); c=n.mix(n.math('MULTIPLY',n.ramp(n.noise(2.2,6),.45,.7),n.attr('low')),c,(.045,.06,.018)); TR=n.done(n.bsdf(c,.9,n.noise(80,6),.4,.006,.3))
def trunk(x,y,R,seed,lean=(0,0),H=4.6):
    nu,nv=900,360; t=np.linspace(0,1,nu)[:,None]**1.25; th=(np.arange(nv)/nv*2*np.pi)[None]; z=t*H-.1; o1=np.ones_like(t*th)
    flare=1+.75*np.exp(-np.clip(z,0,9)/(R*1.25))*(.65+.5*np.sin(th*5+seed)**2+.3*np.sin(th*3+seed*2)); P=np.stack([np.cos(th)*o1,np.sin(th)*o1,z*1.3*o1],-1); r=R*flare*(1+.09*fbm(P*1.3+seed,3,seed))*(1-.05*z/H)
    k=max(2,round(2*np.pi*R/.62)); U=np.stack([z/.62*o1+seed*.3+.03*vn(P*2,3), (th/(2*np.pi))*k*o1],-1) ; h=samp(bkh,U[...,0],U[...,1]); r=r+(h-.55)*.055*(.7+R)
    V=np.stack([x+r*np.cos(th)+lean[0]*z+.05*np.sin(z*1.3+seed),y+r*np.sin(th)+lean[1]*z,z*o1],-1); mesh('trunk%d'%seed,V.reshape(-1,3),grid(nu,nv,True),U.reshape(-1,2),dict(low=np.exp(-np.clip(z,0,9)/.7)*o1),TR)
for i,t_ in enumerate([(-1.55,2.0,.19,(.02,0)),(1.95,2.7,.24,(-.03,0)),(-.42,3.6,.17,(.01,0)),(.75,4.6,.2,(.02,0)),(-2.75,3.4,.26,(-.02,0)),(3.3,4.4,.24,(0,0)),(-1.25,5.6,.2,(.0,0)),(1.75,6.4,.24,(-.02,0)),(-3.9,6.2,.3,(0,0)),(-.1,7.6,.25,(.01,0)),(4.6,7.,.28,(0,0)),(-2.3,8.6,.26,(0,0)),(2.9,9.2,.3,(0,0)),(.9,10.5,.28,(0,0))]): trunk(t_[0],t_[1],t_[2],40+i,t_[3])
ms,al=gltf(D+'fern_02/fern_02.gltf')
fs=[norm(join([o],'fern%d'%q),1.) for q,o in enumerate(ms)]
for o in fs: o.location=(50,65,0)
for i in range(46):
    x=rs.uniform(-5,5); y=rs.uniform(1.5,7.5)
    if math.hypot(x,y)<1.7 or (abs(x)<.5 and y<2.6): continue
    inst(fs[rs.randint(len(fs))],(x,y,0),(0,0,rs.rand()*6.28),.4+.45*rs.rand())
for x,y,sc in [(-2.05,1.35,.55),(-2.3,1.1,.6),(2.35,1.5,.6),(2.6,1.3,.5),(-1.15,1.75,.4)]: inst(fs[rs.randint(len(fs))],(x,y,0),(0,0,rs.rand()*6.28),sc)
ms,al=gltf(D+'fir_sapling/fir_sapling.gltf'); 
fl=[norm(join([o],'fir%d'%q),1.) for q,o in enumerate(ms)]
for o in fl: o.location=(50,70,0)
for i,(x,y,sc) in enumerate([(-3.3,2.7,1.6),(3.0,3.3,1.9),(-.95,4.6,1.7),(1.35,5.2,2.1),(-2.0,6.5,2.4),(4.,5.8,2.4),(.2,6.2,1.8),(-4.7,4.6,2.4)]): inst(fl[i%len(fl)],(x,y,-.03),(0,0,rs.rand()*6.28),sc)
# ---------- camera, lights
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); s.camera=co; co.location=(0,-3.8,1.0); tg=Vector((0,0,.33)); co.rotation_euler=(tg-co.location).to_track_quat('-Z','Y').to_euler(); cam.sensor_width=36; cam.lens=36/(2*math.tan(math.radians(39)/2)); cam.dof.use_dof=False
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=0
def pt(p,r,e):
    l=bpy.data.lights.new('p','POINT'); l.energy=e; l.shadow_soft_size=r; o=bpy.data.objects.new('p',l); bpy.context.collection.objects.link(o); o.location=p; o.visible_camera=False; o.visible_glossy=True; return o
Lt={'left':[pt((-.26,-.42,.32),.12,3.6),pt((-.10,-.05,.42),.10,5),pt((-.10,-.12,.80),.14,7)],'right':[pt((.26,-.44,.36),.12,3.6),pt((.09,-.02,.36),.10,4.5),pt((.07,-.10,.92),.14,8)]}
sun=bpy.data.lights.new('s','SUN'); sun.energy=1.4; sun.angle=.06; so=bpy.data.objects.new('s',sun); bpy.context.collection.objects.link(so); so.rotation_euler=(math.radians(-48),math.radians(-28),0)
s.cycles.sample_clamp_indirect=6; s.cycles.max_bounces=6
def mode(k):
    for g_,ls in Lt.items():
        for o in ls: o.hide_render=(g_!=k)
    so.hide_render=(k!='moon'); bg.inputs[1].default_value=.22 if k=='moon' else 0
    for v,kk in EM: v.outputs[0].default_value=(26 if k=='ember' else 1 if k=='glow' else 0) if kk is not None else (1 if k=='glow' else 0)
    s.cycles.max_bounces=0 if k=='glow' else 6
for k in which:
    if k=='mask': continue
    mode(k); render(OUT+k+'.exr'); print('DONE',k,flush=True)
if 'mask' in which:
    # front things only, seen as white; everything behind the flame plane black
    m=N('W'); e=m.n('Emission'); MW=m.done(e.outputs[0]); 
    g_=m.n('NewGeometry'); x=m.n('SeparateXYZ'); m.l(g_.outputs['Position'],x.inputs[0]); 
    cc=m.n('CombineColor'); m.l(m.ramp(x.outputs[1],.10,-.10),cc.inputs[0]); m.l(m.math('DIVIDE',m.math('ADD',x.outputs[1],3),12),cc.inputs[1]); m.l(m.math('DIVIDE',x.outputs[2],3),cc.inputs[2]); m.l(cc.outputs[0],e.inputs[0])
    s.view_layers[0].material_override=MW; mode('none'); s.cycles.max_bounces=0; s.cycles.use_denoising=False; render(OUT+'mask.exr')
#bpy.ops.wm.save_as_mainfile(filepath=OUT+'campfire.blend',compress=False)
