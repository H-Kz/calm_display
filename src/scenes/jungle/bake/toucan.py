# toco toucan, facing left (-x). Sprite sheet 4x3: 0-7 one wing beat, 8-11 perched (four head poses). Lit like the scene (sun behind, right, high).
import sys; sys.path.insert(0, 'D:/calm-mode/src/scenes/santorini/bake')
from cyc import *
import mathutils.noise as N
OUT = ROOT+'/.dl/jungle/out'; reset()
def feather(name, c, c2=None, rough=.45, scale=(16, 60, 60)):
    m = M(name); p = m.coord(); n = m.noise(m.scale(p, scale), 1., 5, .6); q = m.noise(p, 38, 4, .6); m.set(Base_Color=m.mix(c, c2 or tuple(x*.45 for x in c), m.ramp(n, [(.35, 0.), (.7, 1.)])), Roughness=rough, Normal=m.bump(m.math('ADD', n, q), .006, .7)); m.b.inputs['Specular IOR Level'].default_value = .22; return m
BLACK = feather('black', (.018, .018, .024), (.006, .006, .008)); WHITE = feather('white', (.82, .78, .66), (.62, .52, .36), .7); RED = feather('red', (.50, .02, .015)); SKIN = feather('skin', (.75, .28, .04), (.6, .16, .02)); BLUE = M('blue'); BLUE.set(Base_Color=(.03, .12, .45), Roughness=.5); EYE = M('eye'); EYE.set(Base_Color=(.004, .003, .003), Roughness=.06); LEG = M('leg'); LEG.set(Base_Color=(.10, .15, .22), Roughness=.6)
bm_ = M('bill'); p = bm_.coord(); s = bm_.add('SeparateXYZ', {0: p}); x, z = s.outputs[0], s.outputs[2]; n = bm_.noise(p, 22, 5); t = bm_.math('ADD', x, bm_.math('MULTIPLY', n, .012)); c = bm_.ramp(z, [(0., (.62, .13, .012)), (.35, (.85, .26, .018)), (1., (.92, .47, .05))])  # local bill space: x 0 base .. 1 tip
bm_.tipmix = None
def loft(sec, n=28, tw=0.):
    """sections: (x, z, ry, rz, [sup]) along x"""
    V = []; 
    for x, z, ry, rz in sec: V += [(x, ry*math.cos(a), z+rz*math.sin(a)) for a in np.linspace(0, 2*math.pi, n, endpoint=False)]
    F = [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(len(sec)-1) for i in range(n)]; return V, F
def smooth(sec, k=8):
    a = np.array(sec, float); t = np.linspace(0, len(a)-1, (len(a)-1)*k+1); out = []
    for u in t:
        i = min(int(u), len(a)-2); f = u-i; p0, p1, p2, p3 = a[max(i-1, 0)], a[i], a[i+1], a[min(i+2, len(a)-1)]; out.append(.5*((2*p1)+(-p0+p2)*f+(2*p0-5*p1+4*p2-p3)*f*f+(-p0+3*p1-3*p2+p3)*f**3))
    return np.array(out)
def paint(o, fn):
    me = o.data; mats = []; 
    for q in me.polygons: q.material_index = fn(q.center)
def head(yaw=0., pitch=0., loc=(0, 0, 0)):
    """head centre at origin, bill towards -x; returns objects"""
    obs = []; V, F = loft(smooth([(-.050, 0, .004, .005), (-.046, 0, .020, .026), (-.025, .003, .031, .038), (.005, .004, .036, .041), (.035, -.004, .036, .040), (.075, -.02, .036, .042), (.10, -.032, .030, .036)])); o = mesh('head', V, F, [BLACK, WHITE, SKIN], smooth=True); paint(o, lambda c: 1 if (c.z < -.006-.25*max(0, -c.x-.02)+.10*max(c.x, 0)) and c.x > -.036 and c.x < .085 else (2 if (c.x+.018)**2+(c.z-.010)**2 < .021**2 else 0)); obs.append(o)
    for s_ in (-1, 1):
        for r, y, m in ((.0095, .0325, BLUE), (.0062, .0365, EYE)): bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(-.018, s_*y, .010), segments=20, ring_count=12); q = bpy.context.object; q.scale = (1, .45, 1); q.data.materials.append(m.m); q.data.polygons.foreach_set('use_smooth', np.ones(len(q.data.polygons), bool)); obs.append(q)
    # bill: long, deep, laterally flat, culmen curving down to the tip
    up = smooth([(-.040, .000, .019, .031), (-.050, .001, .0195, .032), (-.085, .002, .0185, .031), (-.125, -.001, .016, .028), (-.165, -.009, .012, .022), (-.195, -.020, .007, .014), (-.212, -.031, .002, .004)]); V, F = loft(up, 32); o = mesh('bill', V, F, [BILL, BTIP, BLACK], smooth=True)
    paint(o, lambda c: 2 if c.x > -.0455 else (1 if ((c.x+.196)/.026)**2+((c.z+.016)/.020)**2 < 1 or c.x < -.196 else 0)); obs.append(o)
    V, F = loft([(x, -.0065-.03*max(0, -x-.06), .0205*(1-.5*max(0, (-x-.06)/.15)), .0012) for x in np.linspace(-.048, -.19, 14)], 20); obs.append(mesh('gape', V, F, BTIP, smooth=True))
    e = bpy.data.objects.new('hd', None); bpy.context.scene.collection.objects.link(e); 
    for q in obs: q.parent = e
    e.rotation_euler = (0, pitch, yaw); e.location = loc; return e
BILL = M('billo'); p = BILL.coord(); sx = BILL.add('SeparateXYZ', {0: p}); n = BILL.noise(p, 30, 5); zt = BILL.math('ADD', BILL.math('MULTIPLY', sx.outputs[2], 14.), BILL.math('ADD', .5, BILL.math('MULTIPLY', n, .16))); BILL.set(Base_Color=BILL.ramp(zt, [(.12, (.50, .06, .01)), (.38, (.80, .20, .012)), (.75, (.90, .36, .025)), (1., (.95, .52, .07))]), Roughness=.22, Normal=BILL.bump(n, .002, .3)); BTIP = M('btip'); BTIP.set(Base_Color=(.012, .010, .010), Roughness=.25)
def body(fly):
    if fly: sec = [(-.135, .012, .030, .034), (-.10, .006, .048, .052), (-.04, -.002, .066, .068), (.04, -.006, .066, .066), (.11, .000, .048, .046), (.17, .006, .030, .026), (.20, .008, .020, .014)]
    else: sec = [(-.105, .062, .030, .034), (-.085, .035, .049, .052), (-.045, -.012, .066, .072), (.005, -.065, .070, .076), (.045, -.115, .060, .062), (.075, -.155, .042, .042), (.092, -.185, .024, .024)]
    sec = [(x, z, a*(1. if fly else 1.16), b*(1. if fly else 1.16)) for x, z, a, b in sec]; V, F = loft(smooth(sec), 36); o = mesh('body', V, F, [BLACK, WHITE, RED], smooth=True)
    if fly: paint(o, lambda c: 1 if (c.z < .012 and c.x < -.072) else (2 if (c.x > .125 and c.z < -.004) else (1 if c.x > .10 and c.z > .02 else 0)))
    else: paint(o, lambda c: 1 if (c.x < -.035-.40*(-.012-c.z) and c.z > -.045 and c.z < .055-(c.x+.10)*.5) else (2 if c.z < -.150 and c.x < .085 else 0))
    return o
def plank(P0, D, S, L, W, mat, bend=.1, fold=.12): v, f, u = strips(np.array(P0), np.array(D), np.array(S), np.array(L), np.array(W), bend, fold, 9, .36); return mesh('fe', v, f, mat, uv=u, smooth=True)
norm = lambda a: a/np.linalg.norm(a, axis=-1, keepdims=True)
def tail(o0, d, spread, ln, n=9):
    d = np.array(d, float); d /= np.linalg.norm(d); P = []; D = []; S = []
    for i in range(n): k = (i-(n-1)/2)/((n-1)/2); P.append(np.array(o0)+np.array([0, k*.012, k*.010])); D.append(d+np.array([0, k*spread, k*spread*.7])); S.append([.25, .75, .62])
    D = norm(np.array(D)); S = np.array(S, float); S = norm(S-D*(S*D).sum(1)[:, None]); return plank(P, D, S, [ln*(1-.10*abs((i-(n-1)/2)/4)) for i in range(n)], [.030]*n, BLACK, .05)
def wing(side, up, fold, sweep):
    """up: shoulder angle, fold: wrist angle; feathers fan from the arm"""
    sh = Vector((-.045, side*.045, .028)); arm = .115; fore = .135; a1 = up; a2 = up+fold; e = sh+Vector((.030, side*math.cos(a1)*arm, math.sin(a1)*arm)); w = e+Vector((-.045+sweep*.05, side*math.cos(a2)*fore, math.sin(a2)*fore)); P = []; D = []; S = []; L = []; W = []; out2 = (w-e).normalized(); out1 = (e-sh).normalized()
    for layer, (kl, kw, dz) in enumerate(((1., 1., 0.), (.55, 1.05, .004), (.30, 1.1, .008))):
        for i in range(20):
            f = i/19; base = sh.lerp(e, f/.42) if f < .42 else (e.lerp(w, (f-.42)/.33) if f < .75 else w); o = (out1 if f < .42 else out2); prim = max(0, (f-.62)/.38); d = Vector((1, 0, 0))*(1-prim*.86)+o*(.10+prim*1.05)+Vector((0, 0, -.05)); P.append(tuple(base+Vector((0, 0, dz))+Vector((-.004, 0, 0))*layer)); D.append(tuple(d.normalized())); S.append(tuple(o if prim < .6 else o-d*.3+Vector((-1, 0, 0)))); L.append((.135+.055*prim+.02*math.sin(f*3))*kl); W.append(.050*kw)
    D = norm(np.array(D)); S = np.array(S); S = norm(S-D*(S*D).sum(1)[:, None]); plank(P, D, S, L, W, BLACK, .06, .10); g = Geo(); g.tube([sh, sh.lerp(e, .5)+Vector((-.006, 0, .003)), e, e.lerp(w, .5)+Vector((-.004, 0, .004)), w, w+out2*.03], [.024, .021, .016, .013, .010, .004], 10); g.mesh('arm', [BLACK])
def perched(yaw, pitch):
    body(False); head(yaw, pitch, (-.118, 0, .088)); V, F = loft(smooth([(-.080, .030, .040, .044), (-.098, .055, .036, .042), (-.112, .080, .034, .040), (-.112, .098, .024, .024)]), 28); o = mesh('neck', V, F, [BLACK, WHITE], smooth=True); paint(o, lambda c: 1 if c.x < -.092 and c.z < .098 else 0); tail((.078, 0, -.165), (.52, 0, -.85), .10, .195)
    for s_ in (-1, 1): # folded wing: layered feathers lying along the flank
        P = []; D = []; S = []; L = []; W = []
        for r, (n, l0, w0, y0) in enumerate(((9, .175, .034, 0.), (9, .115, .034, .005), (9, .070, .032, .009), (8, .045, .030, .012))):
            for i in range(n): f = i/(n-1); b = Vector((-.040+.045*f-.012*r, s_*(.064+.016*math.sin(math.pi*min(1, f+.2))+y0), .020-.075*f*(1-.0*r)+.005*r)); P.append(tuple(b)); D.append((.60, -s_*.10, -.80+.10*f)); S.append((.80, 0, .60)); L.append(l0*(1-.15*f)); W.append(w0)
        D = norm(np.array(D)); S = np.array(S, float); S = norm(S-D*(S*D).sum(1)[:, None]); plank(P, D, S, L, W, BLACK, .02, .16)
    g = Geo()
    for s_ in (-1, 1):
        g.tube([(.030, s_*.026, -.150), (.012, s_*.028, -.178), (.008, s_*.028, -.196)], [.012, .008, .0065], 8)
        for dx in (-.030, -.024, .026, .020): g.tube([(.008, s_*.028, -.196), (.008+dx*.6, s_*.028+dx*.18, -.193), (.008+dx, s_*.028+dx*.35, -.203), (.008+dx*1.05, s_*.028+dx*.35, -.216)], [.006, .0055, .0045, .002], 7)
    g.mesh('legs', [LEG])
def flying(ph):
    body(True); head(0, .10, (-.165, 0, .016)); V, F = loft(smooth([(-.115, .008, .038, .042), (-.140, .012, .036, .040), (-.165, .014, .032, .036)]), 28); o = mesh('neck', V, F, [BLACK, WHITE], smooth=True); paint(o, lambda c: 1 if c.z < .006 else 0); tail((.185, 0, .008), (1, 0, -.02), .22, .20)
    a = math.sin(ph); up = .22+.95*a; f = -.35+.50*math.cos(ph)*(1 if math.cos(ph) < 0 else .25); f = -.12-.62*max(0, math.cos(ph)) if True else f
    for s_ in (-1, 1): wing(s_, up, f, .5+.5*max(0, math.cos(ph)))
def clear():
    for o in list(bpy.data.objects):
        if o.type in ('MESH', 'EMPTY'): bpy.data.objects.remove(o)
c = camera((-.55, -5, .55), (0, 0, 0), 10); c.data.type = 'ORTHO'; c.data.ortho_scale = .86; world(sky_grad((.50, .62, .45), (1., 1.1, 1.1), (.07, .11, .04))); s = light('SUN', (0, 0, 5), 3.2, (1, .93, .72), .03); s.rotation_euler = (-Vector((.42, .50, .95))).to_track_quat('-Z', 'Y').to_euler(); light('AREA', (-2, -4, 2.5), 34, (.80, 1, .78), 3, (0, 0, 0)); sh = np.zeros((3*256, 4*256, 4), np.float32)
for k in range(12):
    clear()
    if k < 8: flying(k/8*2*math.pi)
    else: perched(*[(0, 0), (.42, -.05), (-.55, .03), (.05, .30)][k-8])
    r = render(f'{OUT}/tou', 512, 512, 128)['Combined']; r = r.reshape(256, 2, 256, 2, 4).mean((1, 3)); sh[k//4*256:k//4*256+256, k % 4*256:k % 4*256+256] = r
a = sh[:, :, 3:]; save(OUT+'/toucan.png', np.concatenate([srgb(np.clip(sh[:, :, :3]/np.maximum(a, 1e-3), 0, 1)), a], -1), enc=False); bg = np.array([.14, .22, .07]); save(OUT+'/toucan_view.png', tone(sh[:, :, :3]+bg*(1-a)))
