import bpy, bmesh, numpy as np, math, os, sys
from mathutils import Vector, Matrix
def args():
    return sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def setup(w=1920,h=1080,spp=256,denoise=True):
    s=bpy.context.scene; s.render.engine='CYCLES'
    p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type=='OPTIX'
    c=s.cycles; c.device='GPU'; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.use_denoising=denoise
    try: c.denoiser='OPENIMAGEDENOISE'; c.denoising_use_gpu=True
    except Exception as e: print(e)
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100
    s.view_settings.view_transform='Raw'; s.render.image_settings.file_format='OPEN_EXR'; s.render.image_settings.color_depth='32'
    s.render.use_persistent_data=True
    return s
def render(path):
    s=bpy.context.scene; s.render.filepath=path; bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(path,check_existing=False); im.colorspace_settings.name='Non-Color'
    w,h=im.size; a=np.empty(w*h*4,np.float32); im.pixels.foreach_get(a); a=a.reshape(h,w,4)[::-1]; bpy.data.images.remove(im); np.save(path[:-4]+'.npy',a.astype(np.float16)); os.remove(path); return a
_c={}
def img(path,cs='sRGB'):
    k=(path,cs)
    if k not in _c: im=bpy.data.images.load(path,check_existing=False); im.colorspace_settings.name=cs; _c[k]=im
    return _c[k]
def pix(path):
    im=img(path,'Non-Color'); w,h=im.size; a=np.empty(w*h*4,np.float32); im.pixels.foreach_get(a); return a.reshape(h,w,4)
def samp(a,u,v): # bilinear repeat, single channel
    h,w=a.shape; x=(u%1)*w-.5; y=(v%1)*h-.5; x0=np.floor(x).astype(int); y0=np.floor(y).astype(int); fx=x-x0; fy=y-y0
    g=lambda i,j:a[j%h,i%w]
    return (g(x0,y0)*(1-fx)+g(x0+1,y0)*fx)*(1-fy)+(g(x0,y0+1)*(1-fx)+g(x0+1,y0+1)*fx)*fy
def h3(i,j,k,s=0):
    n=(i*374761393+j*668265263+k*1274126177+s*974711)&0xffffffff; n=((n^(n>>13))*1274126177)&0xffffffff; n=((n^(n>>16))*2246822519)&0xffffffff; return ((n^(n>>13))&0xffffff)/0xffffff
def vn(p,s=0): # value noise -1..1
    i=np.floor(p).astype(np.int64); f=p-i; f=f*f*(3-2*f); x,y,z=i[...,0],i[...,1],i[...,2]; r=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): r=r+h3(x+a,y+b,z+c,s)*(f[...,0] if a else 1-f[...,0])*(f[...,1] if b else 1-f[...,1])*(f[...,2] if c else 1-f[...,2])
    return r*2-1
def fbm(p,o=4,s=0):
    r=0;a=.5
    for k in range(o): r=r+a*vn(p,s+k); p=p*2.03+1.7; a*=.5
    return r
def vor(p,s=0): # F1,F2,id
    i=np.floor(p).astype(np.int64); f=p-i; A=np.full(p.shape[:-1],9.); B=A.copy(); I=A*0
    for a in (-1,0,1):
        for b in (-1,0,1):
            for c in (-1,0,1):
                x,y,z=i[...,0]+a,i[...,1]+b,i[...,2]+c
                d=(a+h3(x,y,z,s)-f[...,0])**2+(b+h3(x,y,z,s+1)-f[...,1])**2+(c+h3(x,y,z,s+2)-f[...,2])**2
                m=d<A; B=np.where(m,A,np.minimum(B,d)); A=np.where(m,d,A); I=np.where(m,h3(x,y,z,s+3),I)
    return np.sqrt(A),np.sqrt(B),I
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def mesh(name,V,F,uv=None,attrs={},mat=None,smooth=True):
    me=bpy.data.meshes.new(name); V=np.asarray(V,np.float32); F=np.asarray(F,np.int32)
    me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel()); k=F.shape[1]
    me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,k,dtype=np.int32))
    try: me.polygons.foreach_set('loop_total',np.full(len(F),k,np.int32))
    except Exception: pass
    if uv is not None: l=me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv',np.asarray(uv,np.float32)[F.ravel()].ravel())
    for n,a in attrs.items(): at=me.attributes.new(n,'FLOAT','POINT'); at.data.foreach_set('value',np.asarray(a,np.float32).ravel())
    me.update(calc_edges=True); me.validate()
    if smooth: me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool))
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    if mat: me.materials.append(mat)
    return o
def grid(nu,nv,wrapv=False):
    I=np.arange(nu*nv).reshape(nu,nv); J=np.roll(I,-1,1) if wrapv else None
    if wrapv: a=I[:-1];b=I[1:];c=J[1:];d=J[:-1]
    else: a=I[:-1,:-1];b=I[1:,:-1];c=I[1:,1:];d=I[:-1,1:]
    return np.stack([a,b,c,d],-1).reshape(-1,4)
class N: # tiny node builder
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.t.nodes.new('ShaderNodeOutputMaterial')
    def n(s,ty,**k):
        x=s.t.nodes.new('ShaderNode'+ty)
        for a,b in k.items(): setattr(x,a,b)
        return x
    def l(s,a,b):
        s.t.links.new(a,b)
    def put(s,sock,v):
        if hasattr(v,'is_output'): s.t.links.new(v,sock)
        else: sock.default_value=v
    def math(s,op,a,b=0,c=None,clamp=False):
        x=s.n('Math',operation=op,use_clamp=clamp); s.put(x.inputs[0],a); s.put(x.inputs[1],b)
        if c is not None: s.put(x.inputs[2],c)
        return x.outputs[0]
    def ramp(s,x,a,b,c=0.,d=1.):
        m=s.n('MapRange',interpolation_type='SMOOTHSTEP'); 
        for i,v in enumerate((x,a,b,c,d)): s.put(m.inputs[i],v)
        return m.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        m=s.n('Mix',data_type='RGBA',blend_type=mode); ins=[i for i in m.inputs if i.enabled]
        s.put(ins[0],f); s.put(ins[1],a if hasattr(a,'is_output') else (*a,1)); s.put(ins[2],b if hasattr(b,'is_output') else (*b,1)); return [o for o in m.outputs if o.enabled][0]
    def attr(s,n): return s.n('Attribute',attribute_name=n).outputs['Fac']
    def tex(s,path,cs='sRGB',uv=None,scale=None,box=False):
        t=s.n('TexImage'); t.image=img(path,cs)
        if uv is not None: s.l(uv,t.inputs[0])
        return t.outputs[0]
    def noise(s,scale,detail=5,vec=None,rough=.55):
        t=s.n('TexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=detail; t.inputs['Roughness'].default_value=rough
        if vec is not None: s.l(vec,t.inputs['Vector'])
        return t.outputs[0]
    def coord(s,o='Object'): return s.n('TexCoord').outputs[o]
    def mapping(s,v,scale,loc=(0,0,0),rot=(0,0,0)):
        m=s.n('Mapping'); s.l(v,m.inputs[0]); m.inputs[1].default_value=loc; m.inputs[2].default_value=rot; m.inputs[3].default_value=scale; return m.outputs[0]
    def bsdf(s,col,rough=.8,bump=None,bstr=.5,bdist=.01,spec=.4):
        b=s.n('BsdfPrincipled'); s.put(b.inputs['Base Color'],col if hasattr(col,'is_output') else (*col,1)); s.put(b.inputs['Roughness'],rough)
        for k in ('Specular IOR Level','Specular'):
            if k in b.inputs: b.inputs[k].default_value=spec
        if bump is not None:
            u=s.n('Bump'); u.inputs['Strength'].default_value=bstr; u.inputs['Distance'].default_value=bdist; s.l(bump,u.inputs['Height']); s.l(u.outputs[0],b.inputs['Normal'])
        return b.outputs[0]
    def done(s,sh): s.l(sh,s.out.inputs[0]); return s.m
def gltf(path):
    b=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); n=[o for o in bpy.data.objects if o not in b]
    return [o for o in n if o.type=='MESH'], n
def join(meshes,name):
    for o in bpy.context.selected_objects: o.select_set(False)
    for o in meshes:
        mw=o.matrix_world.copy(); o.parent=None; o.matrix_world=mw; o.select_set(True)
    bpy.context.view_layer.objects.active=meshes[0]
    if len(meshes)>1: bpy.ops.object.join()
    o=meshes[0]; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); o.name=name; return o
def norm(o,size=1.): # center xy, rest on z=0, largest dim = size
    me=o.data; a=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',a); a=a.reshape(-1,3); lo,hi=a.min(0),a.max(0); a=(a-np.array([(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2]]))*(size/(hi-lo).max()); me.vertices.foreach_set('co',a.ravel()); me.update(); return o
def inst(o,loc,rot=(0,0,0),scale=1.):
    c=bpy.data.objects.new(o.name+'_i',o.data); bpy.context.collection.objects.link(c); c.location=loc; c.rotation_euler=rot; c.scale=(scale,)*3 if not hasattr(scale,'__len__') else scale
    return c
