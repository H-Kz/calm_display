# Small helper layer over Blender/Cycles for offline light plates. Used by santorini, kyoto, jungle, venice.
# Run: blender -b --factory-startup --python <scene>.py -- [preview|final]
import bpy, bmesh, math, os, sys, time, random
import numpy as np
from mathutils import Vector, Matrix
import OpenImageIO as oiio
ROOT = 'D:/calm-mode'
ARGS = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    c = s.cycles; c.device = 'GPU'; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    try: c.denoising_use_gpu = True
    except Exception: pass
    c.max_bounces = 8; c.diffuse_bounces = 4; c.glossy_bounces = 4; c.transmission_bounces = 6; c.transparent_max_bounces = 24; c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 6
    s.view_settings.view_transform = 'Standard'; s.render.use_persistent_data = True; s.render.film_transparent = True
    s.world = bpy.data.worlds.new('w'); return s

def nt(mat):
    try: mat.use_nodes = True
    except Exception: pass
    return mat.node_tree
class M:
    """node material builder"""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.t = nt(s.m); s.n = s.t.nodes; s.l = s.t.links
        s.b = next((x for x in s.n if x.type == 'BSDF_PRINCIPLED'), None) or s.n.new('ShaderNodeBsdfPrincipled')
        s.o = next((x for x in s.n if x.type == 'OUTPUT_MATERIAL'), None) or s.n.new('ShaderNodeOutputMaterial'); s.l.new(s.b.outputs[0], s.o.inputs[0])
    def add(s, typ, inp=None, **kw):
        x = s.n.new('ShaderNode'+typ)
        for k, v in kw.items(): setattr(x, k, v)
        for k, v in (inp or {}).items(): s.put(x.inputs[k], v)
        return x
    def put(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.l.new(v, sock)
        elif isinstance(v, bpy.types.Node): s.l.new(v.outputs[0], sock)
        else: sock.default_value = (*v, 1) if isinstance(v, (tuple, list)) and len(v) == 3 and sock.type == 'RGBA' else v
    def set(s, **kw):
        for k, v in kw.items(): s.put(s.b.inputs[k.replace('_', ' ')], v)
        return s
    def coord(s, kind='Object'): return s.add('TexCoord').outputs[kind] if kind != 'World' else s.add('NewGeometry').outputs['Position']
    def scale(s, v, k): return s.add('Mapping', {'Vector': v, 'Scale': (k, k, k) if not isinstance(k, (tuple, list)) else k}).outputs[0]
    def tex(s, file, vec, srgb=True, box=True):
        img = bpy.data.images.load(file, check_existing=True); img.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
        x = s.add('TexImage', {'Vector': vec}); x.image = img
        if box: x.projection = 'BOX'; x.projection_blend = .25
        return x.outputs['Color']
    def noise(s, vec, scale=1., detail=6., rough=.55): return s.add('TexNoise', {'Vector': vec, 'Scale': scale, 'Detail': detail, 'Roughness': rough}).outputs[0]
    def ramp(s, f, stops):
        r = s.add('ValToRGB', {0: f}); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for q, (p, c) in zip(e, stops): q.position = p; q.color = (*c, 1) if isinstance(c, (tuple, list)) else (c, c, c, 1)
        return r.outputs[0]
    def mix(s, a, b, f, mode='MIX'):
        x = s.add('Mix', data_type='RGBA', blend_type=mode); x.inputs[0].default_value = 1.
        s.put(x.inputs[0], f); s.put(x.inputs[6], a); s.put(x.inputs[7], b); return x.outputs[2]
    def math(s, op, a, b=0., c=0.):
        x = s.add('Math', operation=op); s.put(x.inputs[0], a); s.put(x.inputs[1], b); s.put(x.inputs[2], c); return x.outputs[0]
    def bump(s, h, dist=.02, strength=1., normal=None):
        x = s.add('Bump', {'Height': h, 'Distance': dist, 'Strength': strength})
        if normal is not None: s.put(x.inputs['Normal'], normal)
        return x.outputs[0]
    def attr(s, name, out='Color'): return s.add('Attribute', attribute_name=name).outputs[out]
    def mask(s, **kw): # named value AOVs
        for k, v in kw.items(): a = s.add('OutputAOV'); a.aov_name = k; s.put(a.inputs['Value'], v)
        return s
def pbr(name, d, scale=.3, tint=None, bump=.02, rough=1., box=True, vec=None, sat=None, coord='Object'):
    m = M(name); v = vec(m) if vec else m.scale(m.coord(coord), scale)
    f = lambda k: next((d+'/'+k+e for e in ('.jpg', '.png') if os.path.exists(d+'/'+k+e)), None)
    c = m.tex(f('diff'), v, True, box); m.raw = c
    if sat is not None: c = m.add('HueSaturation', {'Color': c, 'Saturation': sat}).outputs[0]
    if tint: c = m.mix(c, tint, 1., 'MULTIPLY')
    m.col = c; m.vec = v; m.set(Base_Color=c)
    if f('rough'): m.set(Roughness=m.math('MULTIPLY', m.tex(f('rough'), v, False, box), rough))
    if f('disp'): m.h = m.tex(f('disp'), v, False, box)
    if f('disp') and bump: m.set(Normal=m.bump(m.h, bump))
    return m

def obj(name, me, mat=None, coll=None):
    o = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(o)
    if mat is not None:
        for q in (mat if isinstance(mat, (list, tuple)) else [mat]): me.materials.append(q.m if isinstance(q, M) else q)
    return o
def mesh(name, v, f, mat=None, uv=None, smooth=False, mi=None, col=None):
    """v (N,3), f (M,k) uniform polygon size, uv (M*k,2), col (N,3|4) per-vertex colour 'col'"""
    v = np.asarray(v, np.float32); f = np.asarray(f, np.int32); me = bpy.data.meshes.new(name); k = f.shape[1]
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f), dtype=np.int32)*k)
    if mi is not None: me.polygons.foreach_set('material_index', np.asarray(mi, np.int32))
    if uv is not None: me.uv_layers.new(name='uv').data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    if col is not None:
        c = np.asarray(col, np.float32); c = np.c_[c, np.ones(len(c))] if c.shape[1] == 3 else c
        me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', c.astype(np.float32).ravel())
    me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.full(len(f), smooth)); me.validate(); return obj(name, me, mat)

class Geo:
    """accumulates polygons with per-face material index; local frame matrix"""
    def __init__(s): s.v = []; s.f = []; s.mi = []; s.sm = []
    def poly(s, pts, faces, M4=None, mi=0, smooth=False):
        b = len(s.v); s.v += [tuple(M4 @ Vector(p)) if M4 is not None else tuple(p) for p in pts]; s.f += [tuple(b+i for i in f) for f in faces]; s.mi += [mi]*len(faces); s.sm += [smooth]*len(faces)
    def box(s, a, b, M4=None, mi=0):
        (x0, y0, z0), (x1, y1, z1) = a, b
        s.poly([(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)], [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], M4, mi)
    def prism(s, prof, x0, x1, M4=None, mi=0, smooth=False):
        """profile list of (y,z) counter-clockwise seen from +x, extruded along x"""
        n = len(prof); s.poly([(x0, y, z) for y, z in prof]+[(x1, y, z) for y, z in prof], [tuple(range(n))[::-1], tuple(range(n, 2*n))], M4, mi); b = len(s.v)-2*n
        s.f += [(b+i, b+(i+1)%n, b+n+(i+1)%n, b+n+i) for i in range(n)]; s.mi += [mi]*n; s.sm += [smooth]*n
    def lathe(s, prof, M4=None, mi=0, n=32, smooth=True):
        """prof list of (r,z)"""
        k = len(prof); pts = [(r*math.cos(a), r*math.sin(a), z) for r, z in prof for a in [2*math.pi*i/n for i in range(n)]]
        s.poly(pts, [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i) for j in range(k-1) for i in range(n)], M4, mi, smooth)
    def tube(s, path, r, n=8, mi=0, M4=None, cap=True):
        P = [Vector(p) for p in path]; pts = []; up = Vector((0, 0, 1))
        for i, p in enumerate(P):
            t = (P[min(i+1, len(P)-1)]-P[max(i-1, 0)]).normalized(); u = t.cross(up); u = u.normalized() if u.length > 1e-3 else Vector((1, 0, 0)); w = t.cross(u); q = r[i] if isinstance(r, (list, tuple, np.ndarray)) else r
            pts += [p+u*q*math.cos(2*math.pi*k/n)+w*q*math.sin(2*math.pi*k/n) for k in range(n)]
        F = [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i) for j in range(len(P)-1) for i in range(n)]
        if cap: F += [tuple(range(n))[::-1], tuple(range(len(pts)-n, len(pts)))]
        s.poly(pts, F, M4, mi, True)
    def mesh(s, name, mats=None, recalc=False):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); me.polygons.foreach_set('material_index', np.array(s.mi, np.int32)); me.polygons.foreach_set('use_smooth', np.array(s.sm, bool)); me.update()
        if recalc: bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        return obj(name, me, mats) if mats is not None else me
def arch(w, h, n=10, pointed=0.):
    """closed profile (y,z), base at z=0, total height h, counter-clockwise from +x"""
    r = w/2; P = [(-r, 0), (r, 0)]
    if pointed: # two arcs meeting at the top
        R = r*(1+pointed); hh = math.sqrt(R*R-(R-r)**2); z0 = h-hh; a1 = math.acos((R-r)/R)
        P += [(r-R+R*math.cos(a), z0+R*math.sin(a)) for a in np.linspace(0, a1, n)] + [(-(r-R+R*math.cos(a)), z0+R*math.sin(a)) for a in np.linspace(a1, 0, n)[1:]]
    else: P += [(r*math.cos(a), h-r+r*math.sin(a)) for a in np.linspace(0, math.pi, 2*n)]
    return P
def frame(p, ang, s=1.): return Matrix.Translation(p) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Scale(s, 4)
def boolean(o, cut, op='DIFFERENCE', solver='EXACT'):
    """runs in its own small scene, so the cost does not grow with the main scene"""
    b = bpy.data.scenes.get('bool') or bpy.data.scenes.new('bool'); main = bpy.context.scene.collection
    for x in (o, cut): b.collection.objects.link(x); main.objects.unlink(x)
    m = o.modifiers.new('b', 'BOOLEAN'); m.object = cut; m.operation = op; m.solver = solver; vl = b.view_layers[0]; vl.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(vl.depsgraph)); o.modifiers.clear(); old = o.data; o.data = me
    b.collection.objects.unlink(o); main.objects.link(o); c = cut.data; bpy.data.objects.remove(cut); bpy.data.meshes.remove(c); bpy.data.meshes.remove(old)
def gltf(path):
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); return [o for o in bpy.data.objects if o not in old]
def camera(pos, look, hfov, shift=(0, 0)):
    c = bpy.data.cameras.new('c'); c.sensor_width = 36; c.lens = 18/math.tan(math.radians(hfov)/2); c.shift_x, c.shift_y = shift; c.clip_end = 5000; o = bpy.data.objects.new('cam', c); o.location = pos
    o.rotation_euler = (Vector(look)-Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o; bpy.context.view_layer.update()
    R = o.matrix_world.to_3x3(); print('CAMERA pos', tuple(pos), 'right', tuple(R.col[0]), 'up', tuple(R.col[1]), 'back', tuple(R.col[2]), 'tan', math.tan(math.radians(hfov)/2), 'shift', shift); return o
def project(p):
    from bpy_extras.object_utils import world_to_camera_view as w; return w(bpy.context.scene, bpy.context.scene.camera, Vector(p))
def light(kind, pos, energy, col=(1, 1, 1), size=.1, look=None, **kw):
    l = bpy.data.lights.new('l', kind); l.energy = energy; l.color = col; o = bpy.data.objects.new('l', l); o.location = pos
    if kind == 'SUN': l.angle = size
    elif kind == 'AREA': l.size = size
    else: l.shadow_soft_size = size
    for k, v in kw.items(): setattr(l, k, v)
    if look is not None: o.rotation_euler = (Vector(look)-Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o); return o
def world(fn=None):
    """fn(M-like builder, direction socket) -> colour socket. None = black"""
    w = bpy.context.scene.world; t = nt(w); t.nodes.clear(); m = M.__new__(M); m.t = t; m.n = t.nodes; m.l = t.links; bg = t.nodes.new('ShaderNodeBackground'); o = t.nodes.new('ShaderNodeOutputWorld'); t.links.new(bg.outputs[0], o.inputs[0])
    if fn is None: bg.inputs[1].default_value = 0; bg.inputs[0].default_value = (0, 0, 0, 1)
    else: m.put(bg.inputs[0], fn(m, m.add('TexCoord').outputs['Generated']))
def sky_grad(horizon, zenith, ground, warm=None, warm_dir=(1, 0, 0), warm_pow=4.):
    def f(m, d):
        s = m.add('SeparateXYZ', {0: d}); z = s.outputs[2]; c = m.mix(horizon, zenith, m.math('POWER', m.math('MAXIMUM', z, 0.), .55)); c = m.mix(c, ground, m.math('GREATER_THAN', m.math('MULTIPLY', z, -1.), 0.))
        if warm: q = m.math('POWER', m.math('MAXIMUM', m.add('VectorMath', {0: d, 1: Vector(warm_dir).normalized()}, operation='DOT_PRODUCT').outputs['Value'], 0.), warm_pow); c = m.mix(c, m.mix((0, 0, 0), warm, q), 1., 'ADD')
        return c
    return f
def render(out, w=1920, h=1080, spp=128, aovs=(), passes=False, denoise=True, border=None):
    """-> dict of float arrays (h,w,c), top row first"""
    s = bpy.context.scene; r = s.render; r.resolution_x = w; r.resolution_y = h; r.resolution_percentage = 100; s.cycles.samples = spp; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .01; s.cycles.use_denoising = denoise
    vl = bpy.context.view_layer; vl.use_pass_z = passes; vl.use_pass_normal = passes; vl.use_pass_position = passes
    for a in aovs:
        if a not in [x.name for x in vl.aovs]: q = vl.aovs.add(); q.name = a; q.type = 'VALUE'
    if border: r.use_border = True; r.use_crop_to_border = True; r.border_min_x, r.border_min_y, r.border_max_x, r.border_max_y = border
    else: r.use_border = False
    r.image_settings.media_type = 'MULTI_LAYER_IMAGE'; r.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; r.image_settings.color_depth = '16'; r.use_file_extension = True
    f = out+'.exr'; r.filepath = f; t = time.time(); bpy.ops.render.render(write_still=True); print('RENDER', out, round(time.time()-t, 1), 's', flush=True)
    return load(f)
def load(f):
    i = oiio.ImageInput.open(f); d = {}; k = 0
    while i.seek_subimage(k, 0):
        sp = i.spec(); a = i.read_image('float').reshape(sp.height, sp.width, sp.nchannels); part = str(sp.getattribute('name') or 'Combined'); k += 1
        for j, n in enumerate(sp.channelnames):
            q = n.split('.'); lay, ch = q[-2] if len(q) > 1 else part.split('.')[-1], q[-1]; d.setdefault(lay, {})[ch] = a[:, :, j]
    i.close()
    out = {}
    for lay, c in d.items():
        o = [x for x in ('R', 'G', 'B', 'A') if x in c] or [x for x in ('X', 'Y', 'Z') if x in c] or list(c); out[lay] = np.stack([c[x] for x in o], -1)
    return out
def srgb(c): c = np.clip(c, 0, 1); return np.where(c < .0031308, c*12.92, 1.055*np.power(c, 1/2.4)-.055)
def save(f, a, enc=True):
    """8 bit png, dithered"""
    a = a if a.ndim == 3 else a[:, :, None]; a = srgb(a) if enc else np.clip(a, 0, 1); a = np.clip(a*255+np.random.default_rng(1).random(a.shape), 0, 255).astype(np.uint8); o = oiio.ImageOutput.create(f); o.open(f, oiio.ImageSpec(a.shape[1], a.shape[0], a.shape[2], 'uint8')); o.write_image(np.ascontiguousarray(a)); o.close()
def tone(c): A = .55; k = np.maximum(c-A, 0)/(1-A); return np.where(c < A, c, A+(1-A)*k/(1+k))
def mist_on(depth, start=0.):
    s = bpy.context.scene; s.world.mist_settings.start = start; s.world.mist_settings.depth = depth; s.world.mist_settings.falloff = 'LINEAR'; bpy.context.view_layer.use_pass_mist = True
def leaf_mat(name, col, trans, mixf=.45, gloss=.08, rough=.4, bump=None):
    """thin leaf: diffuse + translucent + a little sheen"""
    m = M(name); m.b.inputs['Base Color'].default_value = (0, 0, 0, 1); c = col(m) if callable(col) else col; t = m.mix(c, trans, 1., 'MULTIPLY'); d = m.add('BsdfDiffuse', {'Color': c}); tr = m.add('BsdfTranslucent', {'Color': t}); g = m.add('BsdfGlossy', {'Color': (1, 1, 1), 'Roughness': rough}, distribution='GGX')
    if bump: 
        n = bump(m)
        for x in (d, tr, g): m.put(x.inputs['Normal'], n)
    a = m.add('MixShader', {0: mixf, 1: d, 2: tr}); fr = m.add('Fresnel', {'IOR': 1.4}); f = m.math('ADD', m.math('MULTIPLY', fr.outputs[0], gloss*6), gloss*.2); m.l.new(m.add('MixShader', {0: f, 1: a, 2: g}).outputs[0], m.o.inputs[0]); return m
def inst(o, M4, coll=None):
    q = bpy.data.objects.new(o.name, o.data); q.matrix_world = M4; (coll or bpy.context.scene.collection).objects.link(q); return q
def strips(P0, D, S, L, W, bend=.35, fold=.25, segs=3, tip=.75, npr=None):
    """many lanceolate leaves at once. P0,D(direction),S(side) (n,3); L,W (n). -> verts, faces, uv (u across, v along)"""
    n = len(P0); N_ = np.cross(D, S); prof = np.array([.0, .0]+[0]); t = np.linspace(0, 1, segs+1); wid = np.sin(np.pi*np.clip(t**tip*.93+.07, 0, 1)); V = []; UV = []
    for k in range(segs+1):
        c = P0+D*(L*t[k])[:, None]-np.array([0, 0, 1.])*(bend*L*t[k]**2)[:, None]
        for s in (-1, 0, 1): V.append(c+S*(s*W*.5*wid[k])[:, None]+N_*(abs(s)*fold*W*.5*wid[k])[:, None]); UV.append((s*.5+.5, t[k]))
    m = 3*(segs+1); V = np.stack(V, 1).reshape(-1, 3); F = []; 
    for k in range(segs):
        for s in (0, 1): F.append((k*3+s, k*3+s+1, k*3+s+4, k*3+s+3))
    F = np.array(F); UV = np.array(UV)[F].reshape(-1, 2); F = (F[None]+np.arange(n)[:, None, None]*m).reshape(-1, 4); return V, F, np.tile(UV, (n, 1))
def crisp(o, deg=32):
    """smooth curved parts, hard corners"""
    me = o.data; me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.set_sharp_from_angle(angle=math.radians(deg)); me.update()
