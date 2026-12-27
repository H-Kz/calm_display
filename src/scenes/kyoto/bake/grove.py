import sys; sys.path.insert(0, 'D:/calm-mode/src/scenes/santorini/bake')
from cyc import *
import mathutils.noise as N
MODE = ARGS[0] if ARGS else 'quick'; T = ROOT+'/.dl/kyoto'; OUT = T+'/out'; sc = reset(); R = random.Random(4); npr = np.random.default_rng(8)
SUN = Vector((-.47, .72, .80)).normalized()  # direction towards the sun: ahead, left, high
norm = lambda a: a/np.linalg.norm(a, axis=-1, keepdims=True)
# ---------------- bamboo
def culm_mat():
    m = M('culm'); g = m.add('UVMap', uv_map='uv').outputs[0]; s = m.add('SeparateXYZ', {0: g}); v = s.outputs[1]; rnd = m.add('ObjectInfo').outputs['Random']; p = m.coord()
    base = m.ramp(rnd, [(0, (.055, .115, .022)), (.25, (.085, .155, .030)), (.5, (.125, .17, .035)), (.72, (.19, .20, .05)), (.9, (.27, .22, .075)), (1., (.33, .25, .12))]); base = m.mix(base, (.30, .33, .25), m.math('MULTIPLY', m.ramp(m.noise(m.scale(p, (9, 9, 1.3)), 1.6, 7, .65), [(.42, 0.), (.72, 1.)]), .42))
    streak = m.noise(m.scale(p, (60, 60, 2.2)), 1., 4); base = m.mix(base, m.mix(base, (.5, .5, .4), 1., 'MULTIPLY'), m.ramp(streak, [(.45, 0.), (.7, 1.)]))
    fr = m.math('FRACT', v); band = m.ramp(fr, [(0., (1, 1, 1)), (.012, (.12, .12, .12)), (.03, (0, 0, 0)), (.90, (0, 0, 0)), (.955, (.8, .8, .8)), (.985, (1, 1, 1))]); dark = m.ramp(fr, [(0., 1.), (.02, 0.), (.98, 0.), (1., 1.)])
    c = m.mix(base, (.46, .49, .40), m.math('MULTIPLY', band, .62)); c = m.mix(c, (.07, .055, .03), m.math('MULTIPLY', dark, .75)); low = m.add('SeparateXYZ', {0: m.coord('World')}).outputs[2]; c = m.mix(m.mix(c, (.07, .11, .025), m.math('MULTIPLY', m.ramp(m.noise(p, 14, 6, .7), [(.4, 0.), (.6, 1.)]), .85)), c, m.ramp(low, [(.1, 0.), (.9, 1.)]))
    # weathering: grey bloom and lichen patches, sooty mottling under the nodes, fine fibres, pin specks and a few long scratches
    lich = m.ramp(m.noise(m.scale(p, (16, 16, 5)), 1.3, 9, .72), [(.54, 0.), (.60, 1.)]); c = m.mix(c, (.36, .39, .31), m.math('MULTIPLY', lich, .55)); soot = m.math('MULTIPLY', m.ramp(m.noise(m.scale(p, (11, 11, 3.2)), 1.7, 8, .7), [(.44, 0.), (.60, 1.)]), m.ramp(fr, [(0., .75), (.35, .30), (.75, .35), (1., .9)])); c = m.mix(c, (.045, .048, .022), m.math('MULTIPLY', soot, .72))
    fib = m.noise(m.scale(p, (260, 260, 3.5)), 1., 4, .6); c = m.mix(c, m.ramp(fib, [(.32, .62), (.68, 1.22)]), .8, 'MULTIPLY'); pin = m.ramp(m.noise(m.scale(p, (150, 150, 90)), 1., 3, .5), [(.68, 0.), (.72, 1.)]); c = m.mix(c, (.035, .03, .015), m.math('MULTIPLY', pin, .7)); scr = m.ramp(m.noise(m.scale(p, (70, 70, .9)), 1., 5, .55), [(.69, 0.), (.72, 1.)]); c = m.mix(c, (.50, .44, .27), m.math('MULTIPLY', scr, .6))
    h = m.math('ADD', m.noise(m.scale(p, (40, 40, 3)), 1., 5), m.math('ADD', m.math('MULTIPLY', fib, .45), m.math('MULTIPLY', lich, .35))); m.set(Base_Color=c, Roughness=m.math('ADD', .42, m.math('MULTIPLY', m.math('ADD', lich, soot), .25)), Normal=m.bump(h, .006, .8)); return m
CULM = culm_mat(); TWIG = M('twig'); TWIG.set(Base_Color=(.16, .17, .05), Roughness=.6)
LEAF = leaf_mat('leaf', lambda m: m.mix(m.ramp(m.add('NewGeometry').outputs['Random Per Island'], [(0, (.045, .10, .014)), (.6, (.085, .165, .022)), (.9, (.16, .20, .03)), (1, (.30, .24, .06))]), (.8, .8, .8), m.ramp(m.add('SeparateXYZ', {0: m.add('UVMap', uv_map='uv').outputs[0]}).outputs[0], [(.44, 0.), (.5, 1.), (.56, 0.)]), 'MULTIPLY'), (2.9, 2.6, 1.5), .52, .05, .5); LEAF.mask(foli=1.); CULM.mask(foli=0.)
def tree(i, H, r0, lod=1.):
    cv = Geo(); lean = Vector((R.gauss(0, .035), R.gauss(0, .035), 0)); arc = Vector((R.gauss(0, 1), R.gauss(0, 1), 0)).normalized()*R.uniform(.6, 2.6); pos = lambda z: Vector((lean.x*z+arc.x*max(z/H, 0)**3.2, lean.y*z+arc.y*max(z/H, 0)**3.2, z)); n = 18; P = []; Rd = []; V_ = []; z = -.3; k = 0; nodes = []
    while z < H:
        il = min(.13+.028*k, .36)*(1-.35*z/H)*R.uniform(.93, 1.07); r = r0*(1-.86*(max(z, 0)/H)**1.25)
        for f, q, vv in ((0., 1.075, 0.), (.035, 1.0, .035), (.5, .985, .5), (.93, 1.0, .93), (.985, 1.035, .985)): P.append(pos(z+il*f)); Rd.append(r*q); V_.append(k+vv)
        nodes.append(z); z += il; k += 1
    pts = np.array([[p.x+q*math.cos(a), p.y+q*math.sin(a), p.z] for p, q in zip(P, Rd) for a in np.linspace(0, 2*math.pi, n, endpoint=False)]); F = [(j*n+a, j*n+(a+1) % n, (j+1)*n+(a+1) % n, (j+1)*n+a) for j in range(len(P)-1) for a in range(n)]; uv = [(q[0], q[1]) for j in range(len(P)-1) for a in range(n) for q in ((a/n, V_[j]), ((a+1)/n, V_[j]), ((a+1)/n, V_[j+1] if V_[j+1] > V_[j] else V_[j]+.01), (a/n, V_[j+1]))]
    co = mesh(f'culm{i}', pts, F, CULM, uv=uv, smooth=True); tw = Geo(); LP = [[], [], [], [], []]
    z0 = R.uniform(.20, .36)*H
    for j, z in enumerate(nodes):
        if z < z0 or R.random() < .12: continue
        base = pos(z); a0 = (j % 2)*math.pi+R.gauss(0, .5)
        for b in (-.5, .5):
            a = a0+b; ln = R.uniform(.9, 1.9)*(1.15-.6*(z/H))*(1.2 if z > z0+1 else .6); d = Vector((math.cos(a), math.sin(a), R.uniform(.25, .8))).normalized(); path = [base]; 
            for q in range(7): d = (d+Vector((R.gauss(0, .06), R.gauss(0, .06), -.15))).normalized(); path.append(path[-1]+d*ln/7)
            tw.tube(path, [.007*(1-.8*q/7) for q in range(8)], 4)
            for q in range(2, 8):
                for sd in (-1, 1):
                    if R.random() < .2: continue
                    t = (path[q]-path[q-1]).normalized(); s = t.cross(Vector((0, 0, 1))).normalized()*sd; e = path[q]; dd = (t*.5+s+Vector((0, 0, -.2))).normalized(); tl = R.uniform(.16, .42); tip = e+dd*tl+Vector((0, 0, -.18*tl)); tw.tube([e, e.lerp(tip, .5)+Vector((0, 0, .02)), tip], .0025, 3, cap=False)
                    m = R.randrange(5, 10)
                    for w in range(m):
                        f = (w+.5)/m; o = e.lerp(tip, f); ld = (dd+Vector((R.gauss(0, .55), R.gauss(0, .55), -.55+R.gauss(0, .35)))).normalized(); LP[0].append(o); LP[1].append(ld); LP[2].append(Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, .5)))); LP[3].append(R.uniform(.085, .16)); LP[4].append(R.uniform(.012, .019))
    P0, D, S = (np.array([tuple(v) for v in LP[k]]) for k in (0, 1, 2)); S = norm(np.cross(D, S)); v, f, u = strips(P0, D, S, np.array(LP[3]), np.array(LP[4]), .25, .3); lo = mesh(f'lv{i}', v, f, LEAF, uv=u, smooth=True); to = tw.mesh(f'tw{i}', [TWIG]); return co, lo, to
VAR = [tree(i, R.uniform(12.5, 17), R.uniform(.038, .068)) for i in range(12)]
def ground(x, y): c = path_x(y); d = abs(x-c); b = min(max((d-1.0)/3.2, 0), 1); return .42*b*b*(3-2*b)+.10*N.noise((x*.5, y*.4, 1))+.028*N.noise((x*1.9, y*1.9, 2))+.012*N.noise((x*6, y*6, 4))-.05*math.exp(-(d/.55)**2)+.012*y*0
def path_x(y): return .25+.9*math.sin((y-2)*.11)+.0024*max(y-6, 0)**2*1.15-.35*math.exp(-y/3)
CAM = Vector((.1, 0, 1.42)); placed = []
def ok(x, y, dmin): return all((x-a)**2+(y-b)**2 > dmin*dmin for a, b in placed)
tries = 0
while len(placed) < 1000 and tries < 60000:
    tries += 1; y = 1.9+62*R.random()**.80; hw = 4.5+y*.72; x = R.uniform(-hw, hw)+.1; d = abs(x-path_x(y)); 
    if d < 1.35+.35*N.noise((y*.4, x, 0)) or (d < 2.6 and R.random() < .45) or N.noise((x*.33, y*.33, 7)) < -.36 or not ok(x, y, .36): continue
    if y < 3.4 and abs(x) < 1.5: continue
    placed.append((x, y))
for x, y in placed:
    z = ground(x, y); v = R.choice(VAR); s = R.uniform(.82, 1.18); M4 = Matrix.Translation((x, y, z)) @ Matrix.Rotation(R.gauss(0, .03), 4, 'X') @ Matrix.Rotation(R.gauss(0, .03), 4, 'Y') @ Matrix.Rotation(R.uniform(0, 6.283), 4, 'Z') @ Matrix.Scale(s, 4)
    for o in v: inst(o, M4)
for i in range(5): # a few leaning or fallen dead canes, cut stumps
    y = R.uniform(15, 40); x = path_x(y)+R.choice((-1, 1))*R.uniform(2.2, 6); inst(R.choice(VAR)[0], Matrix.Translation((x, y, ground(x, y)-.1)) @ Matrix.Rotation(R.uniform(0, 6.28), 4, 'Z') @ Matrix.Rotation(R.uniform(.3, .75), 4, 'X') @ Matrix.Scale(.8, 4))
for v in VAR:
    for o in v: bpy.data.objects.remove(o)
# ---------------- ground: photographed litter, mud and moss mixed by noise and by distance to the walking line
gm = M('ground'); p = gm.coord(); q = gm.scale(p, .42); D = lambda n, k, s=True: gm.tex(f'{T}/{n}/{k}.jpg', q, s, False)
pd = gm.attr('col'); trod = gm.add('SeparateColor', {0: pd}).outputs[0]; n1 = gm.noise(p, .9, 8, .62); n2 = gm.noise(gm.scale(p, 1.7), 1.3, 9, .7); 
w = gm.ramp(gm.math('ADD', trod, gm.math('MULTIPLY', gm.math('SUBTRACT', n1, .5), 1.5)), [(.36, 0.), (.72, 1.)]); c = gm.mix(gm.mix(D('forest_leaves_03', 'diff'), (.80, .78, .60), 1., 'MULTIPLY'), gm.mix(D('brown_mud_leaves_01', 'diff'), (.90, .88, .74), 1., 'MULTIPLY'), w); c = gm.mix(c, D('dry_decay_leaves', 'diff'), gm.math('MULTIPLY', gm.ramp(gm.noise(p, .45, 5), [(.5, 0.), (.6, 1.)]), .6))
mo = gm.math('MULTIPLY', gm.ramp(n2, [(.40, 0.), (.55, 1.)]), gm.ramp(trod, [(.10, 1.), (.70, .05)])); fine = gm.noise(p, 55, 5, .7); mc = gm.mix((.035, .060, .010), (.13, .17, .030), fine); c = gm.mix(c, mc, gm.math('MULTIPLY', mo, .88))
h = gm.math('ADD', gm.math('MULTIPLY', gm.mix(D('forest_leaves_03', 'disp', False), D('brown_mud_leaves_01', 'disp', False), w), 1.), gm.math('MULTIPLY', gm.math('MULTIPLY', fine, mo), .9)); gm.set(Base_Color=c, Roughness=gm.math('SUBTRACT', .9, gm.math('MULTIPLY', w, .18)), Normal=gm.bump(h, .035, 1.))
xs = np.arange(-9, 9.01, .06); ys = np.r_[np.arange(.6, 12, .06), 12*1.02**np.arange(1, 90)]; V = [(x*max(1, y/9)+0, y, 0) for y in ys for x in xs]; V = [(x, y, ground(x, y)) for x, y, _ in V]; a, b = len(ys), len(xs); I = np.arange(a*b).reshape(a, b)
tr = [max(0, 1-(abs(x-path_x(y))/(1.15+.25*N.noise((y*.8, x*.5, 3))))**2) for x, y, z in V]; mesh('ground', V, np.stack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:], I[1:, :-1]], -1).reshape(-1, 4), gm, smooth=True, col=np.repeat(np.array(tr)[:, None], 3, 1))
# fallen bamboo leaves: straw coloured, thin, everywhere but thinner where people walk
LIT = leaf_mat('litter', lambda m: m.ramp(m.add('NewGeometry').outputs['Random Per Island'], [(0, (.10, .055, .025)), (.35, (.24, .15, .065)), (.7, (.38, .27, .13)), (.93, (.46, .36, .20)), (1, (.20, .22, .05))]), (1.2, 1.1, .8), .2)
n = 150000; y = .8+34*npr.random(n)**1.75; x = (npr.random(n)*2-1)*(2.6+y*.62)+.2; keep = np.array([R.random() < (.30 if abs(a-path_x(b)) < .75 else 1.)*(.35+1.3*max(0, .5+N.noise((a*.9, b*.9, 5)))) for a, b in zip(x, y)]); x, y = x[keep], y[keep]; z = np.array([ground(a, b) for a, b in zip(x, y)])+npr.random(len(x))*.018+.004
an = npr.random(len(x))*6.283; D_ = norm(np.stack([np.cos(an), np.sin(an), npr.normal(0, .16, len(x))], 1)); S_ = norm(np.cross(D_, np.stack([npr.normal(0, .3, len(x)), npr.normal(0, .3, len(x)), np.ones(len(x))], 1))); v, f, u = strips(np.stack([x, y, z], 1), D_, S_, npr.uniform(.06, .15, len(x)), npr.uniform(.008, .017, len(x)), .04, .35, 2); mesh('litter', v, f, LIT, uv=u, smooth=True)
# ---------------- plants, mossy stones, a small weathered stone lantern
def load_set(n):
    o = [q for q in gltf(f'{T}/{n}/{n}.gltf') if q.type == 'MESH']
    for q in o: q.parent = None
    return o
def scatter(src, n, yr, dr, sr, sink=0., upright=.15):
    for _ in range(n):
        y = yr[0]+(yr[1]-yr[0])*R.random()**1.5; s = R.choice((-1, 1)); x = path_x(y)+s*R.uniform(*dr); o = R.choice(src); k = R.uniform(*sr); inst(o, Matrix.Translation((x, y, ground(x, y)-sink*k)) @ Matrix.Rotation(R.uniform(0, 6.28), 4, 'Z') @ Matrix.Rotation(R.gauss(0, upright), 4, 'X') @ Matrix.Scale(k, 4) @ Matrix.Translation(-Vector((*o.location[:2], 0))) @ o.matrix_world)
sets = {n: load_set(n) for n in ('fern_02', 'rock_moss_set_01', 'rock_moss_set_02', 'moss_01')}; print({k: [(o.name, tuple(round(x, 2) for x in o.dimensions)) for o in v] for k, v in sets.items()}, flush=True)
scatter(sets['fern_02'], 70, (3, 26), (1.7, 6), (.7, 1.5)); scatter(sets['rock_moss_set_01'], 8, (3.8, 20), (1.5, 2.8), (.10, .24), .12); scatter(sets['rock_moss_set_02'], 9, (4, 22), (1.4, 3.4), (.14, .32), .1); scatter(sets['moss_01'], 2600, (1.6, 9), (.8, 2.6), (.6, 1.3), .0)
for v in sets.values():
    for o in v: bpy.data.objects.remove(o)
st = pbr('stone', T+'/rock_pitted_mossy', 1.6, (.62, .68, .66), .012, sat=.35); up = st.add('SeparateXYZ', {0: st.add('NewGeometry').outputs['Normal']}).outputs[2]; f = st.math('MULTIPLY', st.ramp(up, [(.15, 0.), (.7, 1.)]), st.ramp(st.noise(st.coord(), 7, 7, .7), [(.40, 0.), (.55, 1.)])); st.set(Base_Color=st.mix(st.col, st.mix((.03, .055, .01), (.12, .16, .03), st.noise(st.coord(), 60, 4, .7)), f), Roughness=.9)
def hexp(prof, M4, g): g.lathe(prof, M4, 0, 6, False)
def lantern(x, y, s, a):
    M4 = Matrix.Translation((x, y, ground(x, y)-.05)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(.025, 4, 'X') @ Matrix.Scale(s, 4); g = Geo(); g.lathe([(0, 0), (.30, 0), (.30, .09), (.22, .16), (.13, .19), (.115, .22), (.11, .52), (.13, .54), (.13, .58), (.11, .60), (.115, .92), (.14, .95)], M4, 0, 24)
    hexp([(.14, .94), (.29, 1.04), (.31, 1.06), (.31, 1.12), (.22, 1.13), (0, 1.13)], M4, g)
    for k in range(6): A = math.pi/3*k; g.box((-.028, -.028, 1.12), (.028, .028, 1.40), M4 @ Matrix.Rotation(A, 4, 'Z') @ Matrix.Translation((.165, 0, 0)))
    for k in range(6):
        if k % 2: g.box((-.012, -.085, 1.12), (.012, .085, 1.40), M4 @ Matrix.Rotation(math.pi/3*(k+.5), 4, 'Z') @ Matrix.Translation((.145, 0, 0)))
    hexp([(0, 1.39), (.24, 1.39), (.40, 1.42), (.415, 1.47), (.27, 1.54), (.13, 1.63), (.07, 1.66), (0, 1.66)], M4, g); g.lathe([(.07, 1.65), (.075, 1.69), (.05, 1.71), (.085, 1.76), (.08, 1.82), (.035, 1.87), (0, 1.90)], M4, 0, 18)
    for k in range(6): A = math.pi/3*k; g.lathe([(0, 0), (.035, .01), (.04, .05), (.02, .09), (0, .09)], M4 @ Matrix.Rotation(A, 4, 'Z') @ Matrix.Translation((.39, 0, 1.46)), 0, 10)
    o = g.mesh('lantern', [st], True); m = o.modifiers.new('b', 'BEVEL'); m.width = .012*s; m.segments = 2; m.limit_method = 'ANGLE'
lx, ly = path_x(7.6)-1.75, 7.6; lantern(lx, ly, .82, .3)
for o in [o for o in bpy.context.scene.objects if o.name.startswith(('culm', 'lv', 'tw'))]:
    if (o.location.x-lx)**2+(o.location.y-ly)**2 < .3: bpy.data.objects.remove(o)
camera(CAM, CAM+Vector((-.02, 1, .095)), 62)
sun = light('SUN', (0, 0, 50), 1, (1, 1, 1), math.radians(.9)); sun.rotation_euler = (-SUN).to_track_quat('-Z', 'Y').to_euler(); sc.cycles.transparent_max_bounces = 8; sc.cycles.max_bounces = 10; sc.cycles.diffuse_bounces = 6; mist_on(100)
def state(k): sun.data.energy = 9. if k != 'sky' else 0; world(sky_grad((.30, .36, .30), (.95, 1.08, 1.12), (.02, .03, .01)) if k in ('sky', 'all') else None)
if MODE == 'quick':
    state('all'); r = render(OUT+'/quick', 960, 540, 32); a = r['Combined'][:, :, 3:]*np.exp(-r['Mist'][:, :, :1]*100/62); save(OUT+'/quick.png', tone(r['Combined'][:, :, :3]*np.exp(-r['Mist'][:, :, :1]*100/62)+(1-a)*np.array([.50, .62, .27])*np.linspace(1.25, .75, 540)[:, None, None])); sys.exit()
W_, H_, SPP = (1920, 1080, 256); res = {}
for k in ('sun', 'sky'):
    state(k); r = render(f'{OUT}/{k}', W_, H_, SPP, passes=k == 'sun', aovs=('foli',)); res[k] = r['Combined'][:, :, :3].astype(np.float16); res['a'] = r['Combined'][:, :, 3].astype(np.float16); res['m'] = r['Mist'][:, :, 0]*100
    if k == 'sun': res['z'] = r['Depth'][:, :, 0]; res['f'] = r['foli'][:, :, 0]
    np.savez_compressed(OUT+'/final', **res)
# light shafts: the same canopy inside a thin haze, everything else black
blk = M('black'); blk.set(Base_Color=(0, 0, 0), Roughness=1.); blk.b.inputs['Specular IOR Level'].default_value = 0
for me in bpy.data.meshes:
    for i in range(len(me.materials)): me.materials[i] = blk.m
vm = bpy.data.materials.new('haze'); t = nt(vm); t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); vs = t.nodes.new('ShaderNodeVolumeScatter'); vs.inputs['Density'].default_value = .012; vs.inputs['Anisotropy'].default_value = .55; t.links.new(vs.outputs[0], o.inputs['Volume']); g = Geo(); g.box((-45, -3, -1), (45, 60, 22)); g.mesh('haze', [vm]); state('sun'); sc.cycles.max_bounces = 0; sc.cycles.volume_bounces = 0; sc.render.film_transparent = False
r = render(OUT+'/shaft', 640, 360, 1024); np.save(OUT+'/shaft', r['Combined'][:, :, :3]); save(OUT+'/shaft.png', r['Combined'][:, :, :3]/np.percentile(r['Combined'][:, :, :3], 99.5))
