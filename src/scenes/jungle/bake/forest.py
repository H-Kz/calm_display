import sys; sys.path.insert(0, 'D:/calm-mode/src/scenes/santorini/bake')
from cyc import *
import mathutils.noise as N
MODE = ARGS[0] if ARGS else 'quick'; T = ROOT+'/.dl/jungle'; OUT = T+'/out'; sc = reset(); R = random.Random(21); npr = np.random.default_rng(12)
SUN = Vector((.42, .56, .95)).normalized(); norm = lambda a: a/np.linalg.norm(a, axis=-1, keepdims=True); UP = Vector((0, 0, 1))
# ---------------- leaves
def tex_leaf(n, tint=(1, 1, 1), trans=(2.7, 2.35, .75), var=.35, mixf=.5):
    al = {}
    def col(m):
        uv = m.add('UVMap', uv_map='uv').outputs[0]; img = bpy.data.images.load(f'{T}/leaf/{n}.png', check_existing=True); x = m.add('TexImage', {'Vector': uv}); x.image = img; x.extension = 'CLIP'; al['a'] = x.outputs['Alpha']; al['uv'] = uv
        rnd = m.add('NewGeometry').outputs['Random Per Island']; c = m.mix(x.outputs['Color'], tint, 1., 'MULTIPLY'); return m.mix(c, m.ramp(rnd, [(0, (1-var, 1-var*.8, 1-var*.6)), (.55, (1, 1, 1)), (.88, (1.35, 1.25, .9)), (1, (2.2, 1.55, .7))]), 1., 'MULTIPLY')
    m = leaf_mat(n, col, trans, mixf, .055, .46, lambda m: m.bump(m.tex(f'{T}/leaf/{n}_h.png', al['uv'], False, False), .0035, .55)); s = m.o.inputs[0].links[0].from_socket; t = m.add('BsdfTransparent'); m.l.new(m.add('MixShader', {0: al['a'], 1: t, 2: s}).outputs[0], m.o.inputs[0]); m.mask(foli=1.); return m
MON = tex_leaf('monstera'); BAN = tex_leaf('banana', (.72, .80, .72), (2.5, 2.3, .8), .2, .5); ARO = tex_leaf('aroid', (1.05, 1.05, 1)); PLA = tex_leaf('plain'); PLB = tex_leaf('plain', (.75, .85, .9), (2.4, 2.4, .9)); PLY = tex_leaf('plain', (1.6, 1.35, .7), (2.8, 2.4, .8))
def solid(name, stops, trans=(2.6, 2.3, .8), mixf=.48): m = leaf_mat(name, lambda m: m.ramp(m.add('NewGeometry').outputs['Random Per Island'], stops), trans, mixf, .045, .5); m.mask(foli=1.); return m
FROND = solid('frond', [(0, (.03, .085, .012)), (.6, (.05, .125, .018)), (1, (.10, .17, .03))]); FERN = solid('fern', [(0, (.035, .11, .012)), (.6, (.06, .16, .02)), (1, (.13, .21, .03))], (2.8, 2.4, .7), .52)
STEM = M('stem'); STEM.set(Base_Color=STEM.mix((.05, .085, .02), (.10, .13, .035), STEM.noise(STEM.coord(), 6, 5)), Roughness=.5)
def bark(n, tx, tint, moss=.6):
    m = pbr(n, f'{T}/{tx}', .55, tint, .03); p = m.coord('World'); nz = m.add('SeparateXYZ', {0: m.add('NewGeometry').outputs['Normal']}).outputs[2]; mo = m.math('MULTIPLY', m.ramp(m.math('ADD', m.noise(p, 1.3, 8, .68), m.math('MULTIPLY', nz, .22)), [(.45, 0.), (.60, 1.)]), moss); f = m.noise(p, 45, 5, .72)
    li = m.ramp(m.noise(p, 3.1, 7, .6), [(.60, 0.), (.68, .5)]); c = m.mix(m.mix(m.col, (.34, .36, .29), li), m.mix((.028, .058, .010), (.13, .19, .028), f), mo); m.set(Base_Color=c, Roughness=.86, Normal=m.bump(m.math('ADD', m.math('MULTIPLY', m.h, 1.), m.math('MULTIPLY', m.math('MULTIPLY', f, mo), 1.2)), .035, 1.)); return m
BARK = bark('bark', 'bark_willow_02', (.80, .74, .62)); LIANA = bark('liana', 'chinese_cedar_bark', (.75, .62, .48), .85)
def blade(P0, D, S, L, W, bend, fold, mat, name='bl', nu=6, nv=14, twist=0., wave=.0):
    """textured leaf blades: grid along direction D, sideways S. arrays of n"""
    P0, D, S = map(np.asarray, (P0, D, S)); n = len(P0); D = norm(D); S = norm(S-D*(S*D).sum(1)[:, None]); u = np.linspace(-.5, .5, nu+1); v = np.linspace(0, 1, nv+1); V = []; UV = []; c = P0.copy(); d = D.copy(); st = (L/nv)[:, None]; cen = [c.copy()]; dirs = [d.copy()]
    for k in range(nv): d = norm(d+np.array([0, 0, -1.])*(bend/nv)[:, None]*1.6); c = c+d*st; cen.append(c.copy()); dirs.append(d.copy())
    ph = npr.random(n)*6
    for k in range(nv+1):
        nn = np.cross(S, dirs[k])
        for q in u: V.append(cen[k]+S*(q*W)[:, None]*(1-.10*abs(q))+nn*((fold*abs(q)*1.0-.55*fold*q*q*4*.5)*W+wave*W*np.sin(v[k]*17+ph+q*3)*abs(q))[:, None]); UV.append((q+.5, v[k]))
    m = (nu+1)*(nv+1); V = np.stack(V, 1).reshape(-1, 3); F = np.array([(k*(nu+1)+i, k*(nu+1)+i+1, (k+1)*(nu+1)+i+1, (k+1)*(nu+1)+i) for k in range(nv) for i in range(nu)]); uv = np.tile(np.array(UV)[F].reshape(-1, 2), (n, 1)); F = (F[None]+np.arange(n)[:, None, None]*m).reshape(-1, 4); return mesh(name, V, F, mat, uv=uv, smooth=True), cen[-1]
sidev = lambda D: norm(np.cross(np.asarray(D), np.array([0, 0, 1.]))+1e-6)
def join(obs, name):
    bpy.ops.object.select_all(action='DESELECT'); 
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); obs[0].name = name; return obs[0]
def rosette(name, mat, n, stem, L, asp, bend, fold, el=(20, 70), wave=.02, thick=.012):
    """leaves on arching stalks from one point"""
    g = Geo(); P = []; D = []; LL = []
    for i in range(n):
        a = i*2.4+R.gauss(0, .25); e = math.radians(R.uniform(*el)); s = stem*R.uniform(.65, 1.2); d = Vector((math.cos(a)*math.cos(e), math.sin(a)*math.cos(e), math.sin(e))); path = [Vector((0, 0, 0))]
        for k in range(8): d = (d+Vector((0, 0, -.07))).normalized(); path.append(path[-1]+d*s/8)
        g.tube(path, [thick*(1.1-.6*k/8) for k in range(9)], 6); P.append(path[-1]); dd = (d*.6+Vector((d.x, d.y, -.55))).normalized(); D.append(dd); LL.append(L*R.uniform(.7, 1.15))
    P, D = np.array([tuple(p) for p in P]), np.array([tuple(p) for p in D]); LL = np.array(LL); b, _ = blade(P, D, sidev(D)+npr.normal(0, .15, (n, 3)), LL, LL*asp, np.full(n, bend), fold, mat, name, wave=wave); return join([b, g.mesh(name+'s', [STEM])], name)
def frond(name, n, ln, leaf, wid, droop, trunk=0., el=(35, 75), mat=FROND, dens=46, both=.5, hang=.35):
    """palm / tree fern crown of feather leaves"""
    g = Geo(); Q = [[], [], [], [], []]
    for i in range(n):
        a = i*2.4+R.gauss(0, .2); e = math.radians(R.uniform(*el)); d = Vector((math.cos(a)*math.cos(e), math.sin(a)*math.cos(e), math.sin(e))); s = ln*R.uniform(.8, 1.15); p = Vector((0, 0, trunk)); path = [p]; m = 20
        for k in range(m): d = (d+Vector((R.gauss(0, .012), R.gauss(0, .012), -droop/m*(1+1.2*k/m)))).normalized(); p = p+d*s/m; path.append(p)
        g.tube(path, [.018*ln/3*(1-.85*k/m)+.002 for k in range(m+1)], 6)
        for k in range(dens):
            f = .16+.84*k/dens; j = f*m; j0 = min(int(j), m-1); q = path[j0].lerp(path[j0+1], j-j0); t = (path[j0+1]-path[j0]).normalized(); sd = t.cross(UP).normalized(); L_ = leaf*math.sin(math.pi*min(1, (f*.86+.14)))**.6
            for s_ in (-1, 1): Q[0].append(q); dd = (sd*s_+t*both+Vector((0, 0, R.gauss(.08, .10)))).normalized(); Q[1].append(dd); Q[2].append(t+Vector((0, 0, R.gauss(0, .35)))); Q[3].append(L_*R.uniform(.9, 1.1)); Q[4].append(wid*R.uniform(.8, 1.1))
    P, D, S = (np.array([tuple(v) for v in Q[k]]) for k in (0, 1, 2)); S = norm(S-D*(S*D).sum(1)[:, None]); v, f, u = strips(P, D, S, np.array(Q[3]), np.array(Q[4]), hang, .3, 4, .9); lo = mesh(name, v, f, mat, uv=u, smooth=True); obs = [lo, g.mesh(name+'s', [STEM])]
    if trunk: t = Geo(); t.tube([(0, 0, -.3), (.03, .02, trunk*.5), (0, 0, trunk+.1)], [.13, .10, .12], 12); obs.append(t.mesh(name+'t', [LIANA]))
    return join(obs, name)
def fern2(name, n, ln, wid): # bipinnate, lacy
    g = Geo(); Q = [[], [], [], [], []]
    for i in range(n):
        a = i*2.4+R.gauss(0, .3); e = math.radians(R.uniform(30, 75)); d = Vector((math.cos(a)*math.cos(e), math.sin(a)*math.cos(e), math.sin(e))); s = ln*R.uniform(.7, 1.15); p = Vector((0, 0, 0)); path = [p]; m = 16
        for k in range(m): d = (d+Vector((0, 0, -1.25/m*(.6+k/m)))).normalized(); p = p+d*s/m; path.append(p)
        g.tube(path, [.006*(1-.8*k/m)+.001 for k in range(m+1)], 5)
        for k in range(26):
            f = .14+.86*k/26; j = f*m; j0 = min(int(j), m-1); q = path[j0].lerp(path[j0+1], j-j0); t = (path[j0+1]-path[j0]).normalized(); sd = t.cross(UP).normalized(); L_ = wid*math.sin(math.pi*min(1, f*.82+.16))**.8
            for s_ in (-1, 1):
                dd = (sd*s_+t*.35+Vector((0, 0, -.12))).normalized(); w2 = dd.cross(t).normalized(); 
                for h in range(9):
                    fh = (h+.6)/9; o = q+dd*L_*fh
                    for z in (-1, 1): Q[0].append(o); Q[1].append((t*z+dd*.45).normalized()); Q[2].append(dd); Q[3].append(L_*.24*(1-.75*fh)); Q[4].append(L_*.10*(1-.5*fh))
    P, D, S = (np.array([tuple(v) for v in Q[k]]) for k in (0, 1, 2)); S = norm(S-D*(S*D).sum(1)[:, None]); v, f, u = strips(P, D, S, np.array(Q[3]), np.array(Q[4]), .15, .2, 2, .8); return join([mesh(name, v, f, FERN, uv=u, smooth=True), g.mesh(name+'s', [STEM])], name)
def spray(name, mat, n, r, L, asp): # leafy branch end for tree crowns
    g = Geo(); P = []; D = []
    for b in range(7):
        a = R.uniform(0, 6.28); d = Vector((math.cos(a), math.sin(a), R.uniform(-.1, .9))).normalized(); p = Vector((0, 0, 0)); path = [p]
        for k in range(7): d = (d+Vector((R.gauss(0, .16), R.gauss(0, .16), R.gauss(-.05, .1)))).normalized(); p = p+d*r/7; path.append(p)
        g.tube(path, [.014*(1-.8*k/7) for k in range(8)], 5)
        for k in range(n//7): f = R.uniform(1.2, 7); j = min(int(f), 6); q = path[j].lerp(path[j+1], f-j); P.append(q); dd = (path[j+1]-path[j]).normalized()+Vector((R.gauss(0, .8), R.gauss(0, .8), R.gauss(-.25, .4))); D.append(dd.normalized())
    P, D = np.array([tuple(p) for p in P]), np.array([tuple(p) for p in D]); m = len(P); LL = L*npr.uniform(.65, 1.2, m); b, _ = blade(P, D, sidev(D)+npr.normal(0, .35, (m, 3)), LL, LL*asp, npr.uniform(.2, .9, m), .18, mat, name, 2, 5); return join([b, g.mesh(name+'s', [STEM])], name)
LIB = dict(mon=[rosette(f'mon{i}', MON, 11, 1.0, .62, .98, .75, .10) for i in range(2)], ban=[rosette(f'ban{i}', BAN, 9, .75, 2.3, .30, 1.05, .22, (55, 82), .012, .03) for i in range(2)], aro=[rosette(f'aro{i}', ARO, 10, 1.1, .85, .9, .8, .12, (40, 80)) for i in range(2)],
    pal=[frond('pal0', 13, 3.0, .75, .045, 1.5, 0), frond('pal1', 11, 2.6, .6, .06, 1.2, 2.2, (15, 70))], tfe=[frond('tfe0', 15, 2.2, .50, .050, 1.35, 0, (30, 75), FERN, 44, .25, .5)], fer=[frond('fer0', 14, .95, .17, .024, 1.3, 0, (30, 80), FERN, 34, .3, .4), frond('fer1', 11, .65, .14, .020, 1.1, 0, (30, 80), FERN, 28, .3, .3)],
    spr=[spray('sp0', PLA, 90, 1.5, .27, .72), spray('sp1', PLB, 120, 1.4, .20, .55), spray('sp2', PLY, 80, 1.3, .24, .66), spray('sp3', PLA, 60, 1.6, .38, .8)])
def model(n):
    o = [q for q in gltf(f'{T}/{n}/{n}.gltf') if q.type == 'MESH']
    for q in o:
        q.parent = None
        for m in q.data.materials:
            w = M.__new__(M); w.m = m; w.t = m.node_tree; w.n = w.t.nodes; w.l = w.t.links; w.mask(foli=1.)
    return o
LIB['cal'] = model('calathea_orbifolia_01'); LIB['ant'] = model('anthurium_botany_01'); LIB['nes'] = model('fern_02'); LIB['pac'] = model('pachira_aquatica_01'); ROOTS = model('root_cluster_01'); ROCK = model('rock_moss_set_01')
print({k: [tuple(round(x, 1) for x in o.dimensions) for o in v] for k, v in LIB.items()}, flush=True)
def put(k, x, y, z, s, rot=None, tilt=.12, i=None):
    src = LIB[k] if isinstance(k, str) else k; o = src[R.randrange(len(src)) if i is None else i]; b = o.matrix_world.to_3x3().normalized().to_4x4() if o.rotation_euler.x or o.rotation_quaternion.w != 1 else Matrix(); return inst(o, Matrix.Translation((x, y, z)) @ Matrix.Rotation(R.uniform(0, 6.28) if rot is None else rot, 4, 'Z') @ Matrix.Rotation(R.gauss(0, tilt), 4, 'X') @ Matrix.Scale(s, 4) @ b)
# ---------------- ground
def gz(x, y): return .9*N.noise((x*.13, y*.13, 3))+.22*N.noise((x*.5, y*.5, 1))+.05*N.noise((x*2, y*2, 2))+.035*max(0, y-4)+.35*max(0, abs(x+.4)-2.6)**.8*.5
gm = pbr('ground', T+'/forest_leaves_02', .5, (.55, .6, .42), .04); p = gm.coord(); gm.set(Base_Color=gm.mix(gm.col, gm.mix((.02, .05, .008), (.10, .16, .02), gm.noise(p, 50, 5, .7)), gm.ramp(gm.noise(p, .9, 8, .68), [(.42, 0.), (.56, .9)])), Roughness=.8)
xs = np.arange(-26, 26, .2); ys = np.arange(.4, 48, .2); a, b = len(ys), len(xs); I = np.arange(a*b).reshape(a, b); mesh('ground', [(x, y, gz(x, y)) for y in ys for x in xs], np.stack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:], I[1:, :-1]], -1).reshape(-1, 4), gm, smooth=True)
# ---------------- trees: buttressed trunks, crowns in several storeys
def trunk(x, y, r, h, lean=(0, 0), but=1., mat=BARK):
    n = 72; hs = np.r_[np.linspace(-.4, 3.5, 34), np.linspace(3.8, h, 22)]; V = []; k = R.choice((4, 5, 6)); ph = R.random()*6; z0 = gz(x, y)
    for z in hs:
        for i in range(n):
            a = 2*math.pi*i/n; w = max(0., math.cos(k*a+ph+.5*math.sin(a*2)))**2.2; q = r*(1-.35*max(z, 0)/h)*(1+.07*N.noise((math.cos(a)*1.4, math.sin(a)*1.4, z*.5+x)))+but*r*(1.9*w+.25)*math.exp(-max(z+.2, 0)*1.15/max(r*2.4, .4)); V.append((x+lean[0]*z+q*math.cos(a)+.10*math.sin(z*.35+x), y+lean[1]*z+q*math.sin(a), z0+z))
    m = len(hs); mesh('trunk', V, [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(m-1) for i in range(n)], mat, smooth=True); return lambda z: Vector((x+lean[0]*z+.10*math.sin(z*.35+x), y+lean[1]*z, z0+z))
def crown(c, r, n, i, s=(.8, 1.3), flat=.6):
    for _ in range(n): v = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized()*r*R.random()**.4; put('spr', c.x+v.x, c.y+v.y, c.z+v.z*flat, R.uniform(*s), tilt=.5, i=i if R.random() < .85 else None)
def climbers(f, r, z0, z1, n, k='mon', s=(.3, .55), tight=.6):
    for _ in range(n): z = R.uniform(z0, z1); a = R.uniform(math.pi, 2*math.pi); p = f(z); put(k, p.x+math.cos(a)*r*tight, p.y+math.sin(a)*r*tight, p.z, R.uniform(*s), rot=a, tilt=.9)
t1 = trunk(-3.5, 8.6, .52, 19, (.012, .01)); t2 = trunk(4.7, 11.5, .62, 22, (-.02, .0)); climbers(t1, .55, 1.4, 7, 15); climbers(t1, .55, 2, 7.5, 5, 'nes', (.6, 1.)); climbers(t2, .62, 1.8, 8, 12, 'aro', (.35, .6)); climbers(t2, .62, 2.5, 7, 5, 'nes', (.6, 1.))
for x, y, r, h in ((-8.2, 14, .4, 18), (.6, 21, .5, 24), (9.8, 17, .45, 20), (-4.9, 23, .38, 22), (5.6, 27, .55, 24), (-12, 24, .5, 22), (13, 28, .5, 24), (-1.8, 33, .5, 26), (3., 38, .5, 26), (-8.5, 36, .5, 26), (10, 38, .5, 26), (2.1, 16, .16, 14), (-1.9, 15, .13, 12), (-6.3, 18, .17, 13), (7.3, 20, .15, 13)):
    f = trunk(x, y, r, h, (R.gauss(0, .02), R.gauss(0, .02)), 1. if r > .3 else .4); 
    if r > .3: climbers(f, r, 1.5, 9, 7, R.choice(('mon', 'aro')), (.35, .65))
    c = f(h*.86); 
    for _ in range(3): crown(c+Vector((R.uniform(-3, 3), R.uniform(-3, 3), R.uniform(-3, 1.5))), R.uniform(1.8, 2.8), 11, R.randrange(4), (1., 1.7))
for i in range(112): # middle storey, leaving a bright gap right of the centre
    y = R.uniform(8.5, 36); x = R.uniform(-1, 1)*(3+y*.62); z = R.uniform(2.6, 4+y*.42); u = x/y
    if abs(u-.10-.05*math.sin(y)) < .11 and z > 2.8+y*.06 and y < 30 and R.random() < .85: continue
    crown(Vector((x, y, gz(x, y)+z)), R.uniform(1.0, 2.1), R.randrange(7, 14), R.randrange(4), (.6, 1.25))
for i in range(120): # far wall of foliage
    y = R.uniform(28, 46); x = R.uniform(-1, 1)*(4+y*.62); crown(Vector((x, y, gz(x, y)+R.uniform(1, 22))), R.uniform(2.2, 3.6), 11, R.randrange(4), (1.5, 2.6))
for i in range(26): # leafy twigs hanging in from above
    y = R.uniform(5.5, 10); x = R.uniform(-1, 1)*(1.6+y*.5); put('spr', x, y, 1.75+y*R.uniform(.30, .46), R.uniform(.5, .9), tilt=.8)
# understorey
for k, n, yr, s, wd in (('pal', 17, (7.5, 24), (.8, 1.35), .60), ('tfe', 13, (9, 24), (.8, 1.2), .6), ('ban', 10, (6.5, 20), (.75, 1.2), .6), ('aro', 26, (4.8, 18), (.7, 1.25), .6), ('mon', 22, (4.6, 16), (.8, 1.3), .6), ('fer', 90, (3.2, 20), (.7, 1.5), .62), ('cal', 30, (3.4, 12), (1.2, 2.2), .55), ('ant', 22, (3.4, 11), (1.2, 2.2), .55), ('nes', 34, (3.3, 14), (.9, 1.7), .6), ('pac', 6, (8, 18), (1.2, 2.), .6)):
    for _ in range(n):
        for _t in range(20):
            y = yr[0]+(yr[1]-yr[0])*R.random()**1.3; x = R.uniform(-1, 1)*(1.2+y*wd)
            if y > 7.5 or abs(x+.1) > (.55 if k in ('fer', 'cal', 'ant', 'nes') else 1.5)+.1*max(0, 6-y): break
        z = gz(x, y)-.03; big = k in ('pal', 'ban', 'tfe'); put(k, x, y, z+(R.uniform(0, 1.2) if k == 'tfe' else 0), R.uniform(*s)*(.75 if big and y < 9 else 1))
for i in range(0): put(ROOTS, R.uniform(-4, 4), R.uniform(5, 12), -.0+gz(0, 8), .8, tilt=.05)
for i in range(7): x, y = R.uniform(-3.5, 3.5), R.uniform(4, 11); put(ROCK, x, y, gz(x, y)-.12, R.uniform(.15, .36), tilt=.2)
# lianas: hanging loops, twisted pairs, one mossy bough across the clearing as a perch
lg = Geo()
def liana(a, b, sag, r, n=40, twist=0, seed=0):
    A, B = Vector(a), Vector(b); P = [A.lerp(B, i/n)+Vector((.12*N.noise((i*.23, seed, 0)), .12*N.noise((i*.23, seed, 5)), -sag*4*(i/n)*(1-i/n)+.08*N.noise((i*.2, seed, 9)))) for i in range(n+1)]
    for q in range(max(1, twist)):
        W = [p+Vector((math.cos(i*.42+q*math.pi*2/max(1, twist)), math.sin(i*.42+q*math.pi*2/max(1, twist)), 0))*(r*.9 if twist else 0) for i, p in enumerate(P)]; lg.tube(W, [r*(1+.18*N.noise((i*.4, seed+q, 3))) for i in range(n+1)], 9)
    return P
for s_, a, b, sag, r, tw in ((1, (-3.3, 8.2, 9.5), (4.3, 11, 10), 3.6, .035, 2), (2, (-6, 11, 12), (1.6, 13, 13), 5.2, .03, 0), (3, (2.2, 9.5, 12), (6.6, 10.5, 11), 4.4, .028, 2), (4, (-2.1, 6.4, 9), (-2.35, 6.5, .2), 0, .032, 2), (5, (3.0, 7.4, 9), (3.35, 7.6, .4), 0, .026, 0), (6, (-1., 10, 12), (-1.5, 10.2, 1), 0, .022, 0), (7, (3.9, 9, 11), (3.5, 9.4, .6), 0, .03, 3)): P = liana(a, b, sag, r, 60, tw, s_*3.3); [put('spr', *(p+Vector((0, 0, -.05))), R.uniform(.12, .22), tilt=1.) for p in P[4:-4:5] if R.random() < .55]
PERCH = liana((-1.0, 7.0, 3.55), (4.7, 9.2, 3.05), .28, .058, 50, 0, 1.7); lg.tube([PERCH[20], PERCH[20]+Vector((-.1, -.25, .35)), PERCH[20]+Vector((-.35, -.5, .62))], [.028, .02, .008], 7)
for p in PERCH[2:48:4]:
    if R.random() < .7: put(R.choice(('nes', 'fer')), p.x, p.y, p.z+.03, R.uniform(.14, .32), tilt=.5)
lg.mesh('lianas', [LIANA])
for v in list(LIB.values())+[ROOTS, ROCK]:
    for o in v: o.hide_render = True
# ---------------- foreground leaves, rendered as their own layer
FG = bpy.data.collections.new('fg'); sc.collection.children.link(FG); CAM = Vector((0, 0, 1.75)); camera(CAM, CAM+Vector((.02, 1, .085)), 60); cm = sc.camera.matrix_world.to_3x3(); TN = math.tan(math.radians(30))
def at(u, v, d): return CAM+cm @ Vector(((u-.5)*2*TN, (v-.5)*2*TN*9/16, -1))*d
TIPS = []; sg = Geo()
def big(mat, u0, v0, u1, v1, d0, d1, asp, bend, roll=0., fold=.12, name='fg', stalk=None, wave=.015):
    """leaf from screen point 0 (base) to 1 (tip direction)"""
    a, b = at(u0, v0, d0), at(u1, v1, d1); D = (b-a); L = D.length; D.normalize(); view = (a-CAM).normalized(); S = D.cross(view).normalized(); S = S*math.cos(roll)+view*math.sin(roll); o, e = blade([tuple(a)], [tuple(D)], [tuple(S)], np.array([L]), np.array([L*asp]), np.array([bend]), fold, mat, name, 16, 30, wave=wave); sc.collection.objects.unlink(o); FG.objects.link(o)
    q = project(Vector(e[0])); TIPS.append((round(q.x, 4), round(q.y, 4), round(q.z, 2)))
    if stalk: s0 = at(*stalk); m = (a+s0)/2+Vector((0, 0, .06)); sg.tube([s0, m, a, a+D*L*.12], [.011, .009, .007, .004], 8)
big(MON, .115, .93, .245, .47, 1.25, 1.05, .98, .55, .35, .10, 'fgM1', (.02, 1.1, 1.5)); big(MON, -.03, .60, .085, .22, 1.0, .95, 1., .5, -.3, .1, 'fgM2', (-.12, .8, 1.2)); big(MON, .30, 1.10, .335, .77, 1.5, 1.4, 1., .5, .5, .1, 'fgM3', (.25, 1.3, 1.6))
big(BAN, .90, 1.24, .905, .44, 1.95, 1.5, .22, .5, .75, .3, 'fgB1', None, .02); big(BAN, 1.10, .86, .895, .10, 1.7, 1.5, .24, .6, -.6, .3, 'fgB2', None, .02); big(PLA, .60, 1.12, .575, .84, 1.6, 1.5, .5, .6, .4, .15, 'fgP1', (.62, 1.3, 1.7)); big(PLA, .685, 1.10, .66, .86, 1.7, 1.6, .5, .6, -.5, .15, 'fgP2', (.70, 1.3, 1.8)); big(ARO, .02, .10, .20, -.12, .9, .85, .95, .4, .6, .1, 'fgA1', (-.1, -.2, 1.))
P = []; D = []; S = []; LL = [] # a palm feather across the top left
c0, c1 = at(-.06, .86, 1.7), at(.47, .985, 1.9); pts = [c0.lerp(c1, k/30)+Vector((0, 0, .16*math.sin(math.pi*k/30))) for k in range(31)]; sg.tube(pts, [.011*(1-.8*k/30)+.001 for k in range(31)], 7)
for k in range(2, 30):
    t = (pts[k+1]-pts[k-1]).normalized()
    for z in (-1, 1): P.append(tuple(pts[k])); D.append(tuple((Vector((0, 0, z*.8-.35))+t*.75+Vector((0, R.uniform(-.3, .3), 0))).normalized())); S.append(tuple(t+Vector((0, R.gauss(0, .4), 0)))); LL.append(.36*math.sin(math.pi*min(1, .2+.8*k/30))**.6*R.uniform(.85, 1.1))
P, D, S = map(np.array, (P, D, S)); S = norm(S-D*(S*D).sum(1)[:, None]); v, f, u = strips(P, D, S, np.array(LL), np.full(len(P), .021), .45, .3, 6, .9); o = mesh('fgfrond', v, f, FROND, uv=u, smooth=True); sc.collection.objects.unlink(o); FG.objects.link(o); o = sg.mesh('fgstem', [STEM]); sc.collection.objects.unlink(o); FG.objects.link(o)
print('TIPS', TIPS); q = project(PERCH[26]); print('PERCH', round(q.x, 4), round(q.y, 4), round(q.z, 2), 'slope', [(round(project(PERCH[k]).x, 3), round(project(PERCH[k]).y, 3)) for k in (12, 18, 22, 26, 30, 36)])
sun = light('SUN', (0, 0, 50), 1, (1, 1, 1), math.radians(.9)); sun.rotation_euler = (-SUN).to_track_quat('-Z', 'Y').to_euler(); sc.cycles.transparent_max_bounces = 32; sc.cycles.max_bounces = 10; sc.cycles.diffuse_bounces = 5; sc.cycles.transmission_bounces = 6; mist_on(100)
def state(k): sun.data.energy = 10. if k != 'sky' else 0; world(sky_grad((.55, .66, .60), (1.0, 1.12, 1.25), (.02, .03, .01)) if k in ('sky', 'all') else None)
def layer(fg):
    FG.hide_render = not fg
    for o in FG.objects: o.hide_render = not fg
    for o in sc.collection.objects:
        if o.type == 'MESH' and not any(o in v for v in list(LIB.values())+[ROOTS, ROCK]): o.visible_camera = not fg
if MODE == 'quick':
    state('all'); layer(False); r = render(OUT+'/quick', 960, 540, 32); c = r['Combined']; f = np.exp(-np.maximum(r['Mist'][:, :, :1]*100-5, 0)/70); a = c[:, :, 3:]*f; img = c[:, :, :3]*f+(1-a)*np.array([.42, .60, .27])*np.linspace(1.3, .6, 540)[:, None, None]; layer(True); r = render(OUT+'/quickfg', 960, 540, 32)['Combined']; save(OUT+'/quick.png', tone(1.6*(img*(1-r[:, :, 3:])+r[:, :, :3]))); sys.exit()
W_, H_, SPP = 1920, 1080, 256; res = {}
for lay in (0, 1):
    layer(bool(lay))
    for k in ('sun', 'sky'):
        state(k); r = render(f'{OUT}/{k}{lay}', W_, H_, SPP, passes=k == 'sun', aovs=('foli',)); res[f'{k}{lay}'] = r['Combined'][:, :, :3].astype(np.float16); res[f'a{lay}'] = r['Combined'][:, :, 3].astype(np.float16); res[f'm{lay}'] = r['Mist'][:, :, 0]*100
        if k == 'sun': res[f'z{lay}'] = r['Depth'][:, :, 0]; res[f'f{lay}'] = r['foli'][:, :, 0]
np.savez_compressed(OUT+'/final', **res); layer(False)
for m in bpy.data.materials: # shafts: black forest, thin haze; leaf cut-outs keep their alpha
    o = next(x for x in m.node_tree.nodes if x.type == 'OUTPUT_MATERIAL'); s = o.inputs[0].links[0].from_node; h = m.node_tree.nodes.new('ShaderNodeBsdfDiffuse'); h.inputs[0].default_value = (0, 0, 0, 1)
    if s.type == 'MIX_SHADER' and s.inputs[1].links and s.inputs[1].links[0].from_node.type == 'BSDF_TRANSPARENT': m.node_tree.links.new(h.outputs[0], s.inputs[2])
    else: m.node_tree.links.new(h.outputs[0], o.inputs[0])
vm = bpy.data.materials.new('haze'); t = nt(vm); t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); vs = t.nodes.new('ShaderNodeVolumeScatter'); vs.inputs['Density'].default_value = .014; vs.inputs['Anisotropy'].default_value = .5; t.links.new(vs.outputs[0], o.inputs['Volume']); g = Geo(); g.box((-40, -2, -2), (40, 45, 30)); g.mesh('haze', [vm]); state('sun'); sc.cycles.max_bounces = 0; sc.cycles.volume_bounces = 0; sc.render.film_transparent = False
r = render(OUT+'/shaft', 640, 360, 1024); np.save(OUT+'/shaft', r['Combined'][:, :, :3]); save(OUT+'/shaft.png', r['Combined'][:, :, :3]/np.percentile(r['Combined'][:, :, :3], 99.5))
