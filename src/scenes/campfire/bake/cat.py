# Builds a cat from a parametric skeleton; used on top of campfire.blend
import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from common import *
def lerp(a,b,t): return a+(b-a)*t
class Cat:
    # crouch 0..1, curl 0..1, phase = walk phase (None = standing), stride amplitude
    def build(s,phase=0.,stride=.085,crouch=0.,curl=0.,head=0.,breath=0.):
        B=[]; T=[] # balls (x,y,z,r) and tags
        def add(b,part,u): B.append(tuple(b)); T.append((part,u))
        def chain(P,R,n=10,part=0,u0=0.,u1=1.):
            P=np.array(P,float);R=np.array(R,float); t=np.linspace(0,len(P)-1,n*(len(P)-1)+1)
            # catmull-rom
            i=np.clip(np.floor(t).astype(int),0,len(P)-2); f=(t-i)[:,None]; Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); a,b,c,d=Q[i],Q[i+1],Q[i+2],Q[i+3]
            X=.5*((2*b)+(-a+c)*f+(2*a-5*b+4*c-d)*f**2+(-a+3*b-3*c+d)*f**3); r=np.interp(t,range(len(R)),R); B.extend(map(tuple,np.column_stack([X,r]))); T.extend((part,v) for v in np.linspace(u0,u1,len(X)))
        ph=0 if phase is None else phase; st=0 if phase is None else stride
        bob=.005*math.sin(4*math.pi*ph)*(st>0)
        L=.36; ns=25; sv=np.linspace(0,1,ns); bend=math.radians(168)*curl; th0=0
        # heading along spine; bends mostly in the middle
        w=np.exp(-((sv-.5)/.42)**2); w/=w.sum(); th=(np.cumsum(w)-.5)*bend; sway=.05*math.sin(2*math.pi*ph)*(st>0); th=th+sway*np.cos(sv*math.pi)
        ds=L/(ns-1)*(1-.06*curl); px=np.concatenate([[0],np.cumsum(np.cos(th[:-1])*ds)]); py=np.concatenate([[0],np.cumsum(np.sin(th[:-1])*ds)])
        cx,cy=(px[ns//2],py[ns//2]); px-=lerp(cx,px.mean(),curl);py-=lerp(cy,py.mean(),curl)
        zstand=.232+.012*np.cos(sv*2*math.pi)+.006*sv+bob; zlow=.082+.010*np.cos(sv*2*math.pi); z=lerp(zstand,zlow,crouch)
        rad=np.interp(sv,[0,.12,.3,.5,.72,.88,1],[.052,.066,.062,.063,.069,.062,.05])*(1+.14*curl)
        S=lambda k:(np.interp(k,sv,px),np.interp(k,sv,py),np.interp(k,sv,z),np.interp(k,sv,th))
        for i in range(ns): add((px[i],py[i],z[i],rad[i]),0,sv[i]); add((px[i],py[i],z[i]-.016*(1-.4*crouch),rad[i]*.92),0,sv[i])
        if curl>.3: add((0,.0,.050,.075*curl),5,.5); add((-.095,.050,.054,.064*curl),5,.12)
        # legs
        def leg(k,side,front,off):
            x,y,zz,t=S(k); fx,fy=math.cos(t),math.sin(t); sx,sy=-math.sin(t)*side,math.cos(t)*side
            p=(ph+off)%1; stz=.62
            if p<stz: dx=st*(1-2*p/stz); lift=0
            else: q=(p-stz)/(1-stz); dx=st*(-1+2*q*q*(3-2*q)); lift=.034*math.sin(math.pi*q)
            if st==0: dx=.012*(1 if front else -1)
            lat=lerp(.036,.045,crouch); fwd0=.015 if front else -.005
            fwd=lerp(fwd0+dx,.075+.085*curl if front else .055,crouch); lat=lerp(lat,.020 if front else -.012,curl)
            W=lambda f,l,zv:np.array([x+fx*f+sx*l,y+fy*f+sy*l,zv])
            hip=W(0,.030,zz+(-.005 if front else .0)); paw=W(fwd,lat,.012+lift)
            ank=paw+np.array([fx,fy,0])*(-.012 if front else -.034)+np.array([0,0,(.045 if front else .058)*(1-.65*crouch)])
            l1,l2=(.106,.098) if front else (.118,.104); d=ank-hip; D=min(np.linalg.norm(d),l1+l2-.002); u=d/np.linalg.norm(d); a=(l1*l1-l2*l2+D*D)/(2*D); hh=math.sqrt(max(0,l1*l1-a*a))
            f3=np.array([fx,fy,0])*(-1 if front else 1); perp=f3-u*np.dot(f3,u); perp/=np.linalg.norm(perp)+1e-6; kn=hip+u*a+perp*hh
            if kn[2]<.02: kn[2]=.02
            chain([hip,kn,ank,paw],[.048 if not front else .036,.027 if not front else .020,.0125,.0135],8,1,0,.85); toe=paw+np.array([fx,fy,0])*.016+np.array([0,0,-.001]); chain([paw,toe],[.0155,.0135],4,1,.88,1.)
        leg(.93,1,True,.25);leg(.93,-1,True,.75);leg(.07,1,False,0.);leg(.07,-1,False,.5)
        # haunches & shoulders
        for side in (1,-1):
            for k,r,dz in ((.07,.05,-.012),(.90,.042,-.012)): x,y,zz,t=S(k); add((x-math.sin(t)*side*.026,y+math.cos(t)*side*.026,zz+dz,r),0,k)
        # neck + head
        x,y,zz,t=S(1); hb=lerp(t,math.radians(97),curl); hd=lerp(math.radians(28),math.radians(2),crouch); hd=lerp(hd,math.radians(-20),max(curl,head)); nl=.095*(1+.05*curl)
        tm=t if curl>.5 else (t+hb)/2; n1=np.array([x+math.cos(tm)*math.cos(hd)*nl,y+math.sin(tm)*math.cos(hd)*nl,zz+.012+math.sin(hd)*nl]); n1[2]=max(n1[2],.060)
        chain([(x,y,zz),((x+n1[0])/2,(y+n1[1])/2,(zz+n1[2])/2+.006),n1],[.052,.043,.038],8,0,1.,1.1)
        hp=math.radians(lerp(-8,-6,max(curl,head))); F=np.array([math.cos(hb)*math.cos(hp),math.sin(hb)*math.cos(hp),math.sin(hp)]); R=np.array([-math.sin(hb),math.cos(hb),0]); U=np.cross(F,R)
        c=n1+F*.022+U*.010
        for f,u,l,r in ((0,0,0,.045),(.012,-.004,.017,.036),(.012,-.004,-.017,.036),(.038,-.014,0,.020),(.043,-.016,.008,.0145),(.043,-.016,-.008,.0145),(-.012,.004,0,.043),(.024,.006,0,.028)): add((*(c+(F*f+U*u+R*l)*1.13),r*1.13),2,0.)
        s.head=(c,F,R,U)
        # tail
        x,y,zz,t=S(0); bx,by=-math.cos(t),-math.sin(t); pts=[]; heading=math.atan2(by,bx); n=9; P=np.array([x+bx*.03,y+by*.03,zz+.012])
        for i in range(n):
            pts.append(P.copy()); u=i/(n-1); ang=heading-math.radians(230)*curl*min(1,u*1.3)-.15*math.sin(ph*2*math.pi+u*3)*(1-crouch)
            pit=lerp(math.radians(-48+88*u+10*math.sin(ph*2*math.pi)),math.radians(-35*(1-u)),crouch); st_=.034; P=P+np.array([math.cos(ang)*math.cos(pit),math.sin(ang)*math.cos(pit),math.sin(pit)])*st_; P[2]=max(P[2],.014)
        W_=np.array([(-.150,.035,.040),(-.160,.080,.030),(-.138,.118,.026),(-.100,.138,.024),(-.060,.148,.023),(-.022,.155,.023),(.012,.163,.023),(.040,.175,.023),(.062,.190,.022)])
        k=curl*curl*(3-2*curl); pts=[p*(1-k)+q*k for p,q in zip(pts,W_)]
        chain(pts,np.linspace(.021,.0145,n),7,3); s.T=np.array(T); return np.array(B)
def cat_object(B,head,fur=True,name='cat'):
    bm=bmesh.new()
    for x,y,z,r in B: bmesh.ops.create_icosphere(bm,subdivisions=2,radius=r,matrix=Matrix.Translation((x,y,z)))
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    for q in bpy.context.selected_objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active=o
    m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=.0042; k=o.modifiers.new('s','SMOOTH'); k.factor=.5; k.iterations=9; bpy.ops.object.modifier_apply(modifier='r'); bpy.ops.object.modifier_apply(modifier='s')
    # ears: thin curved cones, joined after smoothing so they stay crisp
    c,F,R,U=head
    bm=bmesh.new(); bm.from_mesh(o.data)
    for sd in (1,-1):
        base=c+U*.036+R*sd*.029-F*.004; tip=base+U*.050+R*sd*.013+F*.004; W1=(R*sd*.62-F*.78); W2=(R*sd*.78+F*.62); rows=[]
        for j in range(9):
            t=j/8; w=(1-t**1.5)*.028+.0012; ce=base+(tip-base)*t; rows.append([bm.verts.new(ce+W1*w*math.cos(a)+W2*(.007*(1-t)*math.sin(a))) for a in np.linspace(0,2*math.pi,14,endpoint=False)])
        for a,b in zip(rows,rows[1:]):
            for i in range(14): bm.faces.new((a[i],a[(i+1)%14],b[(i+1)%14],b[i]))
    bm.to_mesh(o.data); bm.free(); o.data.polygons.foreach_set('use_smooth',np.ones(len(o.data.polygons),bool)); o.data.update()
    return o

GI,DK,WH,PK=(np.array(v) for v in ((.56,.275,.105),(.17,.066,.024),(.80,.75,.68),(.62,.26,.22)))
def paint(o,cat,B): # ginger tabby with white bib, muzzle and paws; the pattern is tied to the body, so it does not swim
    me=o.data; n=len(me.vertices); V=np.empty(n*3,np.float32); me.vertices.foreach_get('co',V); V=V.reshape(-1,3).astype(float); D=np.full(n,9.); I=np.zeros(n,int)
    for a in range(0,n,4000): d=np.linalg.norm(V[a:a+4000,None]-B[None,:,:3],axis=-1)-B[None,:,3]; I[a:a+4000]=d.argmin(1)
    part=cat.T[I,0].copy(); u=cat.T[I,1].copy(); sp=np.where(cat.T[:,0]==0)[0]; w=np.where(part==5)[0]; J=sp[np.linalg.norm(V[w,None]-B[None,sp,:3],axis=-1).argmin(1)] if len(w) else []; u[w]=cat.T[J,1] if len(w) else 0; part[w]=0; C=np.repeat(GI[None],n,0); c,F,R,U=cat.head; h=V-c; f,l,q=h@F/1.13,h@R/1.13,h@U/1.13; rel=(V[:,2]-B[I,2])/np.maximum(B[I,3],1e-3); jit=.5*vn(V*38.,3)+.3*vn(V*90.,4)
    def mixc(m,col): m=np.clip(m,0,1)[:,None]; return C*(1-m)+col*m
    band=lambda x,k:ss(.15,.62,np.sin(x*k+jit*1.7))
    C=mixc((part==0)*band(u,56)*ss(-.75,.1,rel)*.92,DK); C=mixc((part==1)*band(u,20)*.8,DK); C=mixc((part==3)*band(u,34)*.95,DK)
    C=mixc((part==0)*(ss(-.35,-.8,rel+.25*jit)+(u>.93)*ss(.25,-.2,rel)),WH); C=mixc((part==1)*ss(.62,.74,u+.05*jit),WH); C=mixc((part==3)*ss(.86,.92,u),WH)
    hd=part==2; C=mixc(hd*ss(.35,.8,np.sin(l*340+jit*.6))*ss(.010,.022,q)*ss(-.03,.005,f),DK); C=mixc(hd*ss(.022,.030,np.abs(l))*band(q,260)*ss(.03,.0,f),DK)
    C=mixc(hd*ss(.0,-.010,q-.35*(f-.040)+.004*jit)*ss(.012,.026,f),WH); C=mixc(hd*ss(.006,.002,np.abs(l))*ss(.030,.040,f)*ss(.022,.012,q),WH)
    ear=(part==2)&(q>.036)&(np.abs(l)>.012); inner=ear&(np.sum(np.asarray([v.normal for v in me.vertices])*F,1)>.35); C=mixc(ear.astype(float),GI*.8); C=mixc(inner*.8,PK)
    L=me.vertex_colors.new(name='Col'); li=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',li); S=np.clip(C,0,1); S=np.where(S<.0031308,S*12.92,1.055*S**(1/2.4)-.055); L.data.foreach_set('color',np.concatenate([S[li],np.ones((len(li),1))],1).astype(np.float32).ravel())
def face(o,cat,closed): # nose, eyes, whiskers
    c,F,R,U=cat.head; p=lambda f,u,l:c+(F*f+U*u+R*l)*1.13; out=[]
    def flat(name,col,rough=.4):
        n=N(name); return n.done(n.bsdf(col,rough))
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1); me=bpy.data.meshes.new('nose'); bm.to_mesh(me); bm.free(); me.materials.append(flat('nose',(.55,.17,.14))); q=bpy.data.objects.new('nose',me); M_=Matrix((R*.0078,F*.0055,U*.0056)).transposed().to_4x4(); M_.translation=Vector(p(.0605,-.0085,0)); q.matrix_world=M_; out.append(q)
    def tube(P,rad,mat):
        cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=rad; sp=cu.splines.new('POLY'); sp.points.add(len(P)-1)
        for a,b in zip(sp.points,P): a.co=(*b,1)
        cu.materials.append(mat); q=bpy.data.objects.new('t',cu); out.append(q)
    dk=flat('eye',(.012,.008,.006),.25)
    for sd in (1,-1):
        if closed: tube([p(.0545-.30*abs(x)-.40*sd*x,.0115-.0065*math.cos(x/.0125*1.5),sd*.0200+x) for x in np.linspace(-.0125,.0125,11)],.0030,dk)
        else:
            bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=3,radius=.0105); me=bpy.data.meshes.new('eye'); bm.to_mesh(me); bm.free(); me.materials.append(flat('iris',(.30,.26,.04),.08)); q=bpy.data.objects.new('eye',me); q.location=p(.0400,.0105,sd*.0195); out.append(q)
        tube([p(.0610,-.0150,0),p(.0605,-.0195,sd*.004),p(.0570,-.0195,sd*.010)],.0014,dk)
        wh=flat('whisker',(.9,.88,.82),.3)
        for k in range(3): tube([p(.056,-.013-.003*k,sd*.012),p(.058,-.010-.006*k,sd*.035),p(.046,-.011-.010*k,sd*.058)],.00050,wh)
    for q in out: bpy.context.collection.objects.link(q); mw=q.matrix_basis.copy(); q.parent=o; q.matrix_parent_inverse=Matrix.Identity(4); q.matrix_basis=mw if q.type=='MESH' else Matrix.Identity(4)
    return out

FUR=None
def fur(o,mat,n=3000,length=.0046):
    for q in bpy.context.selected_objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.particle_system_add(); st=o.particle_systems[-1].settings
    vg=o.vertex_groups.new(name='len'); T_,B_=FUR
    me=o.data; n_=len(me.vertices); V=np.empty(n_*3,np.float32); me.vertices.foreach_get('co',V); V=V.reshape(-1,3); hx=B_[T_[:,0]==2][:,:3]; ax=B_[(T_[:,0]==1)&(T_[:,1]>.7)][:,:3]; dh=np.linalg.norm(V[:,None]-hx[None],axis=-1).min(1); da=np.linalg.norm(V[:,None]-ax[None],axis=-1).min(1); f_=np.minimum(ss(.045,.075,dh)*.65+.35,ss(.02,.05,da)*.4+.6); q_=(f_*20).round().astype(int)
    for k_ in np.unique(q_): vg.add(np.where(q_==k_)[0].tolist(),float(k_/20),'REPLACE')
    o.particle_systems[-1].vertex_group_length='len'; st.type='HAIR'; st.count=n; st.hair_length=length; st.hair_step=4; st.child_type='INTERPOLATED'; st.rendered_child_count=60; st.child_percent=2; st.use_advanced_hair=True; st.normal_factor=.0045; st.object_align_factor=(-.0045,0,-.0015); st.brownian_factor=.0012
    st.root_radius=.10; st.tip_radius=.02; st.radius_scale=.004; st.roughness_endpoint=.004; st.roughness_2=.004; st.clump_factor=.25; st.child_length=1; st.render_step=3; st.material=1; return st
def furmat():
    n=N('cat'); c=n.n('Attribute',attribute_name='Col').outputs['Color']
    d=n.n('BsdfPrincipled'); n.l(c,d.inputs['Base Color']); d.inputs['Roughness'].default_value=.55; t=n.n('BsdfTranslucent'); n.l(c,t.inputs[0]); m=n.n('MixShader'); m.inputs[0].default_value=.35; n.l(d.outputs[0],m.inputs[1]); n.l(t.outputs[0],m.inputs[2]); return n.done(m.outputs[0])
