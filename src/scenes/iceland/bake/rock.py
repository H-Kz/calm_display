# Black beach plate: basalt columns, weathered cliff, surf rocks and sea stacks, path traced under an overcast sky.
# run: .dl/bl.sh src/scenes/iceland/bake/rock.py quick|final   then   python -I src/scenes/iceland/bake/pack.py quick|final
import sys, os; sys.path.insert(0, 'D:/calm-mode/src/scenes/santorini/bake')
from cyc import *
import mathutils.noise as N
MODE = ARGS[0] if ARGS else 'quick'; T = ROOT+'/.dl/santorini'; OUT = ROOT+'/.dl/iceland/out'; sc = reset(); R = random.Random(4); npr = np.random.default_rng(4)
EYE = Vector((0, 0, 2.5)); fr = lambda x, y, z, o=5: N.fractal((x, y, z), .9, 2.1, o)
sst = lambda a, b, x: (lambda q: q*q*(3-2*q))(min(1, max(0, (x-a)/(b-a))))
def wall(y): # foot of the columns, x to the right
    x = -12+.115*(min(y, 95)-20)+1.1*N.noise((y*.07, 1.3, 0))+.5*N.noise((y*.21, 7.3, 0)); return x+.030*max(0, y-95)+.00016*max(0, y-95)**2
# ---------------- materials
bs = pbr('basalt', T+'/rock_face_03', .22, None, 0, 1.); v = bs.coord('World'); isl = bs.add('NewGeometry').outputs['Random Per Island']; pz = bs.add('SeparateXYZ', {0: v}).outputs[2]
g1 = bs.noise(bs.scale(v, (1., 1., .35)), 1.1, 8, .62); g2 = bs.noise(v, 9., 6, .65); g3 = bs.noise(bs.scale(v, (2.2, 2.2, .25)), 1.6, 5, .6)
lum = bs.add('HueSaturation', {'Color': bs.raw, 'Saturation': .12}).outputs[0]; c = bs.mix(lum, (.27, .27, .28), 1., 'MULTIPLY'); c = bs.mix(c, bs.ramp(isl, [(0, (.62,)*3), (.5, (1., .99, .97)), (1, (1.45, 1.40, 1.32))]), 1., 'MULTIPLY')
c = bs.mix(c, (.17, .165, .15), bs.math('MULTIPLY', bs.ramp(g3, [(.50, 0.), (.70, 1.)]), .50)); c = bs.mix(c, (.12, .085, .055), bs.math('MULTIPLY', bs.ramp(g1, [(.55, 0.), (.72, 1.)]), .45))
wet = bs.ramp(bs.math('ADD', bs.math('MULTIPLY', pz, .30), bs.math('MULTIPLY', g1, .5)), [(.42, 1.), (.85, 0.)]); c = bs.mix(c, (.40, .41, .43), wet, 'MULTIPLY')
bv = bs.add('Bevel', {'Radius': .045}, samples=6).outputs[0]
bs.set(Base_Color=c, Roughness=bs.math('SUBTRACT', .80, bs.math('MULTIPLY', wet, .48)), Normal=bs.bump(bs.math('ADD', bs.math('MULTIPLY', bs.h, .9), bs.math('ADD', bs.math('MULTIPLY', g2, .35), bs.math('MULTIPLY', g1, .8))), .07, .9, bv))
def cliffmat(name, far):
    m = pbr(name, T+'/cliff_side', .055, None, 0, 1.); v = m.coord('World'); a = m.tex(T+'/rock_face_03/diff.jpg', m.scale(v, .05)); c = m.mix(m.raw, a, .55); c = m.add('HueSaturation', {'Color': c, 'Saturation': .45}).outputs[0]
    st = m.noise(m.scale(v, (.03, .03, .30)), 1., 8, .65); bl = m.noise(v, .09, 8, .62); c = m.mix(c, m.ramp(st, [(.34, (.26, .24, .22)), (.48, (.52, .47, .41)), (.60, (.30, .28, .27)), (.70, (.62, .56, .48))]), 1., 'MULTIPLY'); c = m.mix(c, (.42, .42, .44), m.ramp(bl, [(.40, 0.), (.60, 1.)]), 'MULTIPLY')
    up = m.add('SeparateXYZ', {0: m.add('NewGeometry').outputs['Normal']}).outputs[2]; gn = m.noise(v, .35, 10, .72); gr = m.math('MULTIPLY', m.ramp(up, [(.26, 0.), (.52, 1.)]), m.ramp(gn, [(.40, 0.), (.54, 1.)])); z = m.add('SeparateXYZ', {0: v}).outputs[2]; gr = m.math('MULTIPLY', gr, m.ramp(m.math('MULTIPLY', z, .02), [(.18, 0.), (.40, 1.)]))
    gcol = m.mix((.060, .068, .022), (.125, .110, .045), m.noise(v, 1.3, 6, .7)); c = m.mix(c, (.50, .54, .60), 1. if far else 0., 'MULTIPLY'); c = m.mix(c, gcol, m.math('MULTIPLY', gr, 0. if far else .85))
    low = m.ramp(m.math('MULTIPLY', z, .1), [(.10, .75), (.42, 0.)]); c = m.mix(c, (.30, .31, .33), low, 'MULTIPLY')
    h = m.math('ADD', m.math('MULTIPLY', m.h, .8), m.math('ADD', m.math('MULTIPLY', m.noise(v, .55, 12, .70), 3.), m.math('MULTIPLY', st, 1.1))); m.set(Base_Color=c, Roughness=.92, Normal=m.bump(h, .9, 1.)); return m
CL = cliffmat('cliff', False); FAR = cliffmat('stack', True)
# ---------------- columns: jittered hexagonal packing, cells cut from their neighbours, each column jointed
A_ = .80; P = []; ROW = {}
for j in range(int(98/(A_*.866))):
    for i in range(18):
        y = 3+j*A_*.866; d = -3.1+(i+.5*(j % 2))*A_; P.append((d+R.gauss(0, .115), y+R.gauss(0, .115))); ROW[j, i] = len(P)-1
P = np.array(P); V = []; F = []
def cell(k, nb):
    c = P[k]; poly = [(c[0]+.9*math.cos(a), c[1]+.9*math.sin(a)) for a in np.linspace(0, 2*math.pi, 9)[:-1]]
    for n in nb:
        m = (P[n]+c)/2; e = P[n]-c; out = []; L_ = len(poly); s = [(q[0]-m[0])*e[0]+(q[1]-m[1])*e[1] for q in poly]
        for i in range(L_):
            a, b = poly[i], poly[(i+1) % L_]; sa, sb = s[i], s[(i+1) % L_]
            if sa <= 0: out.append(a)
            if sa*sb < 0: t = sa/(sa-sb); out.append((a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t))
        poly = out
        if len(poly) < 3: return None
    q = [poly[0]]
    for p in poly[1:]:
        if math.dist(p, q[-1]) > .07: q.append(p)
    return q if len(q) > 2 else None
def top(d, y):
    C = 11.2+5.*sst(28, 66, y)+3.2*N.noise((y*.085, 3., 0))+1.4*N.noise((y*.31, 5., 0)); grp = N.noise((y*.19, d*.35, 9.))
    e = d+1.5*N.noise((y*.13, 2., 4.))+.7*grp
    if e < -1.2: return max(.10, .45+max(0, e+3.2)*.75+R.uniform(-.40, .50))
    k = sst(-1.2, 1.1, e); return 2.3+(C-2.3)*k*(.82+.18*R.random())+R.uniform(-.5, .7)*(1-k)+R.gauss(0, .35)
nc = 0
for (j, i), k in ROW.items():
    nb = [ROW[a, b] for a in range(j-2, j+3) for b in range(i-2, i+3) if (a, b) != (j, i) and (a, b) in ROW]; q = cell(k, nb)
    if not q: continue
    d, y = P[k]; h = top(d, y); x0 = wall(y)-d; cx = sum(a for a, _ in q)/len(q); cy = sum(b for _, b in q)/len(q); n = len(q); nc += 1; tl = (R.gauss(0, .05), R.gauss(0, .05))
    zs = [-1.6]; z = -1.6+R.random()
    while z < h-.35: zs.append(z); z += R.uniform(.45, 1.5)
    rings = [(-1.6, .985, 0, 0)]; sx = sy = 0.
    for z in zs[1:]: rings += [(z-.02, .985, sx, sy), (z, .950, sx, sy)]; sx, sy = R.gauss(0, .012), R.gauss(0, .012); rings += [(z+.02, .985, sx, sy)]
    rings += [(h-.05, .985, sx, sy), (h, .90, sx, sy)]; b = len(V); br = R.random() < .25
    for z, s, ox, oy in rings:
        ln = .018*max(z, 0)+.0018*max(z, 0)**2
        for a, c_ in q: V.append((x0-(cx-d)-(a-cx)*s+ox-ln, cy+(c_-cy)*s+oy, z+((a-cx)*tl[0]+(c_-cy)*tl[1])*(4 if z > h-.06 else 0)))
    m = len(rings)
    for r in range(m-1):
        for a in range(n): F.append((b+r*n+a, b+(r+1)*n+a, b+(r+1)*n+(a+1) % n, b+r*n+(a+1) % n))
    F.append(tuple(b+(m-1)*n+a for a in range(n))[::-1])
me = bpy.data.meshes.new('cols'); me.from_pydata(V, [], F); me.update(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); obj('cols', me, bs); print('columns', nc, len(F), flush=True)
# ---------------- cliff above and beyond the columns
ys = np.concatenate([np.arange(10, 130, .30), np.arange(130, 300, .6)]); us = np.linspace(0, 1, 230); V = []
for y in ys:
    x0 = wall(max(y, 3)); H = 72-.10*y+9*N.noise((y*.02, 4., 0))+4*N.noise((y*.07, 14., 0)); H *= 1-sst(205, 292, y)*.97; z0 = -2 if y > 99 else 9.6+4.8*sst(28, 66, y); ins = 2.4*(1-sst(92, 101, y)); nose = sst(235, 296, y)*26
    for u in us:
        z = z0+(H-z0)*u; w = (z*.045, y*.045, 2.)
        gul = 1-abs(fr(y*.045+.25*N.noise((z*.05, y*.03, 1.)), z*.010, 3., 4))*1.7; but = fr(y*.10, z*.035, 11., 6); led = (z+4*N.noise((y*.04, z*.03, 5.)))/6.5; lf = led-math.floor(led); led = (lf**3-lf)*1.9
        cr = N.voronoi((y*.16, z*.10, 6.))[0]; cr = min(1, (cr[1]-cr[0])*2.2)
        v2 = N.voronoi((y*.42, z*.24, 16.))[0]; blk = min(1, (v2[1]-v2[0])*2.); fine = fr(y*.33, z*.20, 31., 6)
        x = x0-ins-(z-z0)*(.40+.18*N.noise((y*.03, 8., 0)))-(gul*4.4+but*3.2+led+2.0*(1-cr)+.9*(1-blk)+1.5*fine)*sst(0, .06, u)-nose-(.012*max(0, z-34)**2)
        V.append((x, y+2.*N.noise((y*.08, z*.08, 20.)), z))
a, b = len(ys), len(us); I = np.arange(a*b).reshape(a, b); mesh('cliff', V, np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4), CL, smooth=True)
def scan(d, f_): # scanned stone -> centred mesh of size 1
    o = max([q for q in gltf(f'{ROOT}/.dl/{d}/{f_}/{f_}.gltf') if q.type == 'MESH'], key=lambda q: len(q.data.polygons)); me = o.data; v = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); c = (v.max(0)+v.min(0))/2; v = (v-c)/np.ptp(v, 0).max(); me.vertices.foreach_set('co', v.ravel()); me.update()
    print(f_, len(v), np.ptp(v, 0).round(2)); q = bpy.data.objects.new(f_, me); return q
def dark(o, mul, wetz): # keep the scan's own colour and relief, but as wet black basalt
    for ms in o.data.materials:
        t = ms.node_tree; pb = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); w = M.__new__(M); w.t = t; w.n = t.nodes; w.l = t.links; w.b = pb; k = pb.inputs['Base Color'].links[0].from_socket
        c = w.mix(w.add('HueSaturation', {'Color': k, 'Saturation': .3}).outputs[0], mul, 1., 'MULTIPLY'); z = w.add('SeparateXYZ', {0: w.coord('World')}).outputs[2]; q = w.ramp(w.math('MULTIPLY', z, 1/wetz), [(.3, 1.), (1., 0.)]); c = w.mix(c, (.5, .52, .55), q, 'MULTIPLY')
        w.set(Base_Color=c, Roughness=w.math('SUBTRACT', .85, w.math('MULTIPLY', q, .45)))
CF = [scan('santorini', 'namaqualand_cliff_01'), scan('santorini', 'namaqualand_cliff_02'), scan('santorini', 'rock_face_02')]; BO = [scan('santorini', 'namaqualand_boulder_04'), scan('aquarium', 'coast_rocks_05'), scan('campfire', 'namaqualand_boulder_05'), scan('campfire', 'namaqualand_boulder_03')]
for o in CF: dark(o, (.30, .27, .235), 3)
for o in BO: dark(o, (.17, .175, .185), 4)
def eul(*a): return Matrix.Rotation(a[2], 4, 'Z') @ Matrix.Rotation(a[1], 4, 'Y') @ Matrix.Rotation(a[0], 4, 'X')
def put(o, p, s, r, sq=(1, 1, 1)): return inst(o, Matrix.Translation(p) @ eul(*r) @ Matrix.Diagonal((s*sq[0], s*sq[1], s*sq[2], 1)))
# surf rocks: the spray emitters of the scene sit on the first five
for (x, y, s, k) in [(-4.2, 63, 7.5, 0), (-7.4, 68, 9.5, 2), (3.0, 63.5, 3.4, 3), (27, 96, 5.6, 2), (-10.4, 72, 9, 3), (-1.2, 66, 4.5, 2), (-6.0, 60.5, 3.6, 3), (30.8, 99, 4., 0), (.8, 64.5, 2.2, 0), (-9.4, 58, 4.2, 0), (-8.8, 81, 10, 2), (-3.6, 77, 5, 0)]:
    put(BO[k], (x, y, .10*s), s, (R.uniform(-.2, .2), R.uniform(-.2, .2), R.uniform(0, 6)), (1, 1, 1.15))
for i in range(60): y = R.uniform(24, 95); s = R.uniform(.35, 1.5); put(BO[R.choice((0, 2, 3))], (wall(y)+R.uniform(3.1, 4.9)+.4*s, y, .12*s), s, (R.uniform(0, 6), R.uniform(0, 6), R.uniform(0, 6)))
# ---------------- sea stacks: bundles of broken slabs, leaning together
def stack(cx, cy, H, W, n, seed, horns):
    r_ = random.Random(seed); V = []; F = []
    for k in range(n):
        a = r_.uniform(0, 6.283); rr = W*math.sqrt(r_.random())*.62; px, py = rr*math.cos(a), rr*.7*math.sin(a); f = max(math.exp(-((px-hx*W)/(hw*W))**2)*hh for hx, hw, hh in horns); h = H*f*r_.uniform(.62, 1.0); r0 = W*r_.uniform(.17, .33); nf = r_.choice((5, 6, 7)); ph = r_.uniform(0, 6); off = [r_.uniform(.78, 1.15) for _ in range(nf)]; ang = sorted(ph+(i+r_.uniform(-.28, .28))*6.283/nf for i in range(nf))
        m, q = 110, 110; b = len(V); tx, ty = r_.gauss(0, .06), r_.gauss(0, .06); cut = (r_.gauss(0, .55), r_.gauss(0, .55))
        for j in range(m+1):
            t = j/m; z = -3+(h+3)*t; tap = (1-.42*t**1.1)*(1 if t < .93 else 1-(t-.93)*5.5)*(1+.16*math.exp(-max(z, 0)/(.07*H)))
            for i in range(q):
                th = 6.283*i/q; rad = 9.
                for u in range(nf):
                    c_ = math.cos(th-ang[u]-.4)
                    if c_ > .05: rad = min(rad, off[u]/c_)
                rad = min(rad, 1.5); X, Y = math.cos(th)*rad*r0*tap, math.sin(th)*rad*r0*tap; w = (px+X+cx, py+Y+cy, z); vo = N.voronoi((w[0]*.22, w[1]*.22, z*.08))[0]; e = 1+.17*fr(w[0]*.13, w[1]*.13, z*.06+seed, 7)-.20*(1-min(1, (vo[1]-vo[0])*2.6)); top_ = z+(X*cut[0]+Y*cut[1])*sst(.75, 1, t)
                V.append((cx+px*(1-.45*t)+X*e+tx*z, cy+py*(1-.45*t)+Y*e+ty*z, top_))
        F += [(b+j*q+i, b+j*q+(i+1) % q, b+(j+1)*q+(i+1) % q, b+(j+1)*q+i) for j in range(m) for i in range(q)]
    mesh('stack', V, F, FAR, smooth=True)
stack(64, 330, 66, 27, 34, 3, [(-.10, .34, 1.), (.42, .30, .70), (-.62, .25, .42)]); stack(141, 405, 60, 19, 24, 8, [(.05, .33, 1.), (-.55, .3, .5), (.6, .3, .36)]); stack(27, 420, 17, 10, 8, 12, [(0, .6, 1.)]); stack(98, 372, 13, 9, 7, 5, [(0, .7, 1.)])
# ---------------- light: thick cloud, brighter over the sea
pl = mesh('ground', [(-300, -60, -.02), (600, -60, -.02), (600, 900, -.02), (-300, 900, -.02)], [(0, 1, 2, 3)], None); gm = M('g'); gm.set(Base_Color=(.05, .055, .06), Roughness=.35); pl.data.materials.append(gm.m); pl.visible_camera = False
def sky(m, d):
    z = m.add('SeparateXYZ', {0: d}).outputs[2]; c = m.mix((.62, .68, .74), (1.12, 1.16, 1.2), m.math('POWER', m.math('MAXIMUM', z, 0.), .6)); q = m.math('MAXIMUM', m.add('VectorMath', {0: d, 1: Vector((.80, .25, .55)).normalized()}, operation='DOT_PRODUCT').outputs['Value'], 0.)
    return m.mix(c, m.mix((0, 0, 0), (1.5, 1.45, 1.38), m.math('POWER', q, 5.)), 1., 'ADD')
world(sky)
camera(EYE, EYE+Vector((0, 1, 0)), 2*math.degrees(math.atan(1.1547/2)), (0, .03*.5625))
W_, H_, SPP = (960, 540, 24) if MODE == 'quick' else (1920, 1080, 256)
r = render(f'{OUT}/{MODE}', W_, H_, SPP, passes=True); p = r['Position']; dist = np.linalg.norm(p-np.array(EYE), axis=-1); np.savez_compressed(f'{OUT}/{MODE}', c=r['Combined'], d=dist)
save(f'{OUT}/{MODE}.png', tone(r['Combined'][:, :, :3]+np.array([.62, .67, .71])*(1-r['Combined'][:, :, 3:])))
