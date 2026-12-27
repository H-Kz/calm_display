import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cyc import *
import mathutils.noise as N
MODE = ARGS[0] if ARGS else 'preview'; T = ROOT+'/.dl/santorini'; OUT = T+'/out'; os.makedirs(OUT, exist_ok=True)
sc = reset(); R = random.Random(11); npr = np.random.default_rng(5)
SUN_AZ, SUN_EL = math.radians(52), math.radians(13)
SUNDIR = Vector((math.sin(SUN_AZ)*math.cos(SUN_EL), math.cos(SUN_AZ)*math.cos(SUN_EL), math.sin(SUN_EL)))
# ---------------- materials
def plaster(name, tint, disp=.012):
    m = pbr(name, T+'/white_plaster_rough_01', .35, None, 0, 1.)
    g = m.add('NewGeometry'); z = m.coord(); isl = g.outputs['Random Per Island']
    grime = m.noise(m.scale(z, (.9, .9, .25)), 1., 8, .62); fine = m.noise(z, 7., 5, .6)
    c = m.mix(m.mix((.90, .895, .88), m.raw, .16), tint, 1., 'MULTIPLY'); c = m.mix(c, (.55, .50, .44), m.math('MULTIPLY', m.ramp(grime, [(.54, 0.), (.76, 1.)]), .13)); c = m.mix(c, m.attr('col'), 1., 'MULTIPLY')
    b = m.add('Bevel', {'Radius': .15}, samples=8).outputs[0]; h = m.math('ADD', m.math('MULTIPLY', m.noise(z, 1.1, 3), 5.), m.math('MULTIPLY', fine, .5))
    m.set(Base_Color=c, Roughness=.85, Normal=m.bump(h, disp, .8, b)); return m
WHITE = plaster('white', (1, 1, 1)); CREAM = plaster('cream', (1., .87, .68)); PINK = plaster('pink', (.95, .68, .52)); OCHRE = plaster('ochre', (.93, .70, .42))
def flat(name, c, rough=.5, noise=.35, sc_=6., bevel=0, metal=0.):
    m = M(name); v = m.coord(); n = m.noise(v, sc_, 6, .6); m.set(Base_Color=m.mix(c, tuple(x*(1-noise) for x in c), n), Roughness=rough, Metallic=metal, Normal=m.bump(n, .01, .5)); return m
DOME = flat('dome', (.016, .125, .46), .30, .28, 2.5); BLUEW = flat('bluewood', (.022, .150, .42), .5, .5, 9.); BROWNW = flat('brownwood', (.16, .085, .045), .6, .5, 9.); GREYW = flat('greywood', (.38, .42, .42), .6, .3, 9.)
STONE = pbr('stone', T+'/stone_floor', .3, (.95, .9, .85), .02); WOOD = pbr('wood', T+'/wood_planks_grey', .5, (.75, .62, .5), .01); TERRA = flat('terra', (.36, .15, .075), .8, .4, 5.)
METAL = flat('metal', (.05, .05, .05), .4); CLOTH = flat('cloth', (.86, .83, .76), .9, .08, 3.); PAVE = flat('pave', (.50, .47, .43), .85, .35, 3.)
POOL = M('pool'); _v = POOL.coord(); _n = POOL.noise(_v, 2.6, 3, .5); POOL.set(Base_Color=(.012, .26, .33), Roughness=.04, Normal=POOL.bump(_n, .05, .5), Emission_Color=POOL.mix((.02, .42, .50), (.12, .78, .74), POOL.ramp(_n, [(.35, 0.), (.65, 1.)])), Emission_Strength=0.)
# rock: layered volcanic cliff
rk = pbr('rock', T+'/cliff_side', .045, None, .0); v = rk.coord(); big = rk.tex(T+'/rock_face_03/diff.jpg', rk.scale(v, .016)); 
strata = rk.noise(rk.scale(v, (.012, .012, .22)), 1., 7, .65); c = rk.mix(rk.raw, big, .5); c = rk.mix(c, rk.ramp(strata, [(.36, (.30, .19, .14)), (.47, (.62, .40, .28)), (.55, (.34, .27, .24)), (.66, (.75, .62, .50))]), .85, 'MULTIPLY'); c = rk.mix((0, 0, 0), c, 1.); c = rk.mix(c, rk.ramp(rk.noise(rk.scale(v, (.3, .3, .9)), 1., 12, .78), [(.36, (.35, .33, .33)), (.5, (1.45, 1.32, 1.2)), (.66, (2.3, 2.1, 1.9))]), 1., 'MULTIPLY')
scrub = rk.ramp(rk.noise(v, .35, 8, .7), [(.52, 0.), (.6, 1.)]); up = rk.add('SeparateXYZ', {0: rk.add('NewGeometry').outputs['Normal']}).outputs[2]; scrub = rk.math('MULTIPLY', scrub, rk.ramp(up, [(.45, 0.), (.75, .8)])); c = rk.mix(c, (.075, .08, .035), scrub)
rk.set(Base_Color=c, Roughness=.95, Normal=rk.bump(rk.math('ADD', rk.math('MULTIPLY', rk.h, 1.), rk.math('MULTIPLY', rk.noise(v, .5, 10, .7), 3.4)), 2.0, 1.))
# windows: three lamp groups, strength switched by a shared value node per state
PANES = [(1, POOL.b.inputs['Emission Strength'], .85)]; LAMPS = [[], [], []]
def pane(g, k):
    m = M(f'pane{g}{k}'); v = m.coord(); n = m.noise(v, 1.3, 3); col = [(1., .62, .27), (1., .70, .36), (1., .52, .19)][k % 3]
    e = m.mix(tuple(x*.35 for x in col), col, m.ramp(n, [(.3, 0.), (.65, 1.)])); m.set(Base_Color=(.03, .035, .045), Roughness=.12, Emission_Color=e, Emission_Strength=0.); PANES.append((g, m.b.inputs['Emission Strength'], [2.6, 1.6, 3.4][k % 3])); return m
GL = [pane(g, k) for g in range(3) for k in range(3)] + [None]; m = M('dark'); m.set(Base_Color=(.03, .038, .05), Roughness=.1); GL[9] = m
def bulb(p, g, e=16., col=(1, .60, .27)):
    o = light('POINT', p, e, col, .09); LAMPS[g].append((o, e))
# ---------------- ground plan
CP = np.array([(-37, -14), (-34, 12), (-31, 40), (-28, 72), (-22, 108), (-12, 146), (3, 182), (20, 212), (36, 232)], float); TOP = np.array([81, 81, 80, 79.5, 78, 76, 72, 66, 58.])
seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(CP, axis=0), axis=1))]
S = np.arange(0, seg[-1], .5); sm = lambda a: np.convolve(np.pad(a, 40, mode='reflect', reflect_type='odd'), np.hanning(81)/np.hanning(81).sum(), 'valid')
AX = np.stack([sm(np.interp(S, seg, CP[:, k])) for k in (0, 1)]+[sm(np.interp(S, seg, TOP))], 1); L = S[-1]
def axis(s):
    s = min(max(s, 0), L-.6); i = int(s*2); p = Vector(AX[i]); t = Vector((*(AX[min(i+4, len(AX)-1)]-AX[max(i-4, 0)])[:2], 0)).normalized(); return p, Vector((t.y, -t.x, 0)), t
RUN, RISE = 3.9, 3.45
def width(s): return 29+7*N.noise((s*.03, 3.1, 0))*2 - 14*max(0, (s-L*.72)/(L*.28))
def tz(s, d, top): # terrain height
    w = width(s); n = N.fractal((s*.05, d*.06, 7.), 1., 2.1, 5)
    if d < 0: return top-1+min(-d*.05, 3)+n*1.2
    if d < w: return top-1.6-d*RISE/RUN+n*.8
    q = d-w; z0 = top-1.6-w*RISE/RUN; k = min(q/7, 1); g = N.noise((s*.045, 9., q*.012))
    gul = N.fractal((s*.075+N.noise((s*.02, q*.04, 8.))*.8, 2., q*.014), .9, 2.2, 4); rid = 1-abs(gul)*1.6
    z = z0-q*(1.5+.45*g)+k*(rid*7-6.5+N.fractal((s*.12, q*.12, 5.), .8, 2.1, 5)*3.2)
    st = 5.2+N.noise((s*.03, 4., 1.)); u = (z+N.noise((s*.05, q*.05, 3.))*4)/st; f = u-math.floor(u); return z+k*st*.42*((f*f*(3-2*f))**2-f)*(.5+.8*abs(N.noise((s*.04, q*.03, 12.))))
ss = np.arange(-6, L+70, .8); dd = np.r_[np.arange(-90, 0, 4), np.arange(0, 44, 1.), np.arange(44, 150, .8)]; V = []
for s in ss:
    p, n, t = axis(s); ex = max(0, s-L+.6); p = p+t*ex
    for d in dd: z = tz(s, d, p.z)-ex*.9-(ex*.09)**2; q = p+n*d; j = N.noise_vector((s*.08, d*.08, 4.)); V.append((q.x+j.x*1.5*(d > 40), q.y+j.y*1.5*(d > 40), max(z, -6)))
a, b = len(ss), len(dd); I = np.arange(a*b).reshape(a, b); F = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4); V = np.array(V); F = F[(V[F][:, :, 2] > -.6).any(1)]; mesh('terrain', V, F, rk, smooth=True)
for f_ in ('namaqualand_cliff_01', 'namaqualand_cliff_02', 'rock_face_02', 'namaqualand_boulder_04'): # scanned rock set into the slope
    o = max([q for q in gltf(f'{T}/{f_}/{f_}.gltf') if q.type == 'MESH'], key=lambda q: len(q.data.polygons)); bb = [Vector(q) for q in o.bound_box]; ct = sum(bb, Vector())/8; sz_ = max(o.dimensions); print(f_, tuple(round(x, 1) for x in o.dimensions)); m = o.data.materials[0]; t = m.node_tree; pb = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED'); w = M.__new__(M); w.m = m; w.t = t; w.n = t.nodes; w.l = t.links
    k = pb.inputs['Base Color'].links[0].from_socket; hs = w.add('HueSaturation', {'Color': k, 'Saturation': .5, 'Value': .95}).outputs[0]; ob = w.add('ObjectInfo').outputs['Random']; w.l.new(w.mix(hs, w.ramp(ob, [(0, (.60, .34, .23)), (.4, (.92, .58, .42)), (.7, (.52, .38, .32)), (1, (1.05, .80, .60))]), 1., 'MULTIPLY'), pb.inputs['Base Color'])
    for i in range({'namaqualand_boulder_04': 16}.get(f_, 105)):
        s = R.uniform(40, L-2); p, n, t_ = axis(s); d = width(s)+(R.uniform(5, 45) if 'boulder' in f_ or i % 5 else R.uniform(-3, 2)); q = p+n*d; q.z = tz(s, d, p.z); k = R.uniform(9, 24)/sz_*(.3 if 'boulder' in f_ or d < width(s) else 1.); inst(o, Matrix.Translation(q-n*k*sz_*.12) @ Matrix.Rotation(math.atan2(n.y, n.x)+math.pi/2+R.gauss(0, .5), 4, 'Z') @ Matrix.Rotation(-R.uniform(.1, .6), 4, 'X') @ Matrix.Scale(k, 4) @ Matrix.Translation(-ct) @ Matrix.Rotation(0, 4, 'X') @ o.matrix_world.to_3x3().normalized().to_4x4())
    bpy.data.objects.remove(o)
# ---------------- houses
MATS = [WHITE, CREAM, PINK, OCHRE, DOME, BLUEW, BROWNW, GREYW, STONE, WOOD, TERRA, METAL, POOL, CLOTH, PAVE]; det = Geo(); BODY = []
def opening(cut, M4, y, z, w, h, arched, mi_frame, depth=.28, x=0., glass=None, door=False, bars=True, sill=True):
    P = arch(w, h) if arched else [(-w/2, 0), (w/2, 0), (w/2, h), (-w/2, h)]; Q = [(y+a, z+b) for a, b in P]
    cut.prism(Q, x-depth, x+.6, M4)
    cy, cz = y, z+h*.5; E = [(cy+(a-cy)*1.04, cz+(b-cz)*1.03) for a, b in Q]; xi = x-depth
    global GP
    if door:
        det.prism(E, xi, xi+.05, M4, mi_frame); det.box((xi+.05, y-.02, z), (xi+.07, y+.02, z+h*.9), M4, 11)
        for s in (-1, 1): det.box((xi+.05, y+s*w*.25-w*.14, z+h*.12), (xi+.08, y+s*w*.25+w*.14, z+h*.42), M4, mi_frame)
        if arched or w > .95: g = [(y+(a-y)*.72, z+h*.52+(b-z)*.36) for a, b in Q]; GP[glass].prism(g, xi+.05, xi+.07, M4)
    else:
        GP[glass].prism(E, xi-.02, xi, M4); f = .055
        for a in (-1, 0, 1): det.box((xi, y+a*(w/2-f/2)-f/2, z), (xi+.05, y+a*(w/2-f/2)+f/2, z+h*(1 if a == 0 or not arched else .72)), M4, mi_frame)
        for b in ((0, .5, 1) if not arched else (0, .45)): det.box((xi, y-w/2, z+b*(h-f)), (xi+.05, y+w/2, z+b*(h-f)+f), M4, mi_frame)
        if sill: det.box((x-.02, y-w/2-.08, z-.09), (x+.09, y+w/2+.08, z), M4, 0)
GP = [Geo() for _ in range(10)]
def gl(s): # lit or dark window
    r = R.random(); return 9 if r < .30 else 3*R.choice((0, 1, 1, 2, 2))+R.randrange(3)
def finish(g, cut, tint, mat):
    o = g.mesh('b', [mat], True)
    if cut and cut.v: boolean(o, cut.mesh('c', [mat], True))
    crisp(o); c = o.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.tile([*tint, 1.], len(o.data.vertices)).astype(np.float32)); BODY.append(o)
def house(p, ang, w, d, h, kind, near):
    """p: roof-level centre of the front edge line, front faces +x"""
    M4 = frame(p, ang); g = Geo(); cut = Geo(); tint = [1-abs(R.gauss(0, .045)) for _ in range(1)]*3; tint = [tint[0], tint[0]*R.uniform(.965, 1.), tint[0]*R.uniform(.90, 1.)]
    mat = R.choices([WHITE, CREAM, PINK, OCHRE], [91, 5, 3, 1])[0]; fr = R.choices([5, 6, 7, 0], [66, 14, 10, 10])[0]; f0 = 0.; e = near
    if kind == 'vault':
        r = w/2; hv = h-.2; P = [(-r, -h-4), (r, -h-4)]+[(r*math.cos(a), -h*.42+(h*.42+.35)*math.sin(a)) for a in np.linspace(0, math.pi, 22)]; g.prism(P, -d, 0, M4, 0, False)
        z = -h; dw = .95; opening(cut, M4, 0, z, dw, 2.05, False, fr, door=True, glass=gl(0)); 
        for s in (-1, 1): opening(cut, M4, s*w*.29, z+.95, .62, 1.05, False, fr, glass=gl(0))
        opening(cut, M4, 0, z+2.3, .85, .55, True, fr, glass=gl(0), sill=False)
        det.prism([(-r-.12, -.45*h)]+[(-r-.12, -.5*h)]+[(-r, -.5*h), (-r, -.45*h)], -d, .05, M4, 0)
    else:
        g.box((-d, -w/2, -h-4), (0, w/2, .38), M4); cut.box((-d+.22, -w/2+.22, .02), (-.22, w/2-.22, 1), M4)
        z = -h; arched = R.random() < .45; n = max(1, int(w/2.0)); dz = R.randrange(n)
        for i in range(n):
            y = -w/2+(i+.5)*w/n+R.uniform(-.12, .12)
            if i == dz: opening(cut, M4, y, z, R.uniform(.95, 1.2), R.uniform(2.05, 2.25), arched, fr, door=True, glass=gl(0))
            elif R.random() < .85: opening(cut, M4, y, z+R.uniform(.85, 1.05), R.uniform(.65, .95), R.uniform(.95, 1.25), arched, fr, glass=gl(0))
    for s in (-1, 1): # side walls, the -y one faces the camera
        Ms = M4 @ Matrix.Translation((-d/2, s*w/2, 0)) @ Matrix.Rotation(s*math.pi/2, 4, 'Z'); k = R.choices([0, 1, 2], [2, 5, 3])[0]
        for i in range(k): opening(cut, Ms, (i-(k-1)/2)*d*.42+R.uniform(-.3, .3), -h+R.uniform(.95, 1.2), R.uniform(.5, .8), R.uniform(.7, 1.1), R.random() < .25, fr, glass=gl(0))
    finish(g, cut, tint, mat)
    # terrace in front: slab edge parapet, sometimes awning, chimney, pots
    pool = R.random() < (.42 if p.y < 100 else .30); tw = R.uniform(3.0, 3.7) if pool else R.uniform(1.6, 2.6)
    if pool: # plunge pool in a white rim, lit from inside at dusk
        y0 = -w*.44; y1 = y0+w*R.uniform(.48, .62); det.box((tw-2.05, y0-.22, -h-.2), (tw-.05, y1+.22, -h+.20), M4, 0); det.box((tw-1.83, y0, -h-.1), (tw-.27, y1, -h+.215), M4, 12)
    if (pool or R.random() < .22) and w > 4.6: # parasol and two loungers
        yu = w*.33; Mu = M4 @ Matrix.Translation((tw*.55, yu, -h)); det.tube([(0, 0, 0), (0, 0, 2.5)], .03, 6, 9, Mu); det.lathe([(1.22, 2.02), (1.25, 2.08), (.62, 2.36), (0, 2.58)], Mu, 13, 8, False)
        for q in (-.62, .62): det.box((-.75, q-.27, .22), (.55, q+.27, .32), Mu, 9); det.box((-.75, q-.25, .32), (.55, q+.25, .42), Mu, 13); det.poly([(-.75, q-.25, .36), (-.75, q+.25, .36), (-1.2, q+.25, .82), (-1.2, q-.25, .82)], [(0, 1, 2, 3)], Mu, 13)
    if pool or R.random() < .85:
        g = Geo(); g.box((-.1, -w/2-.1, -h-4), (tw, w/2+.1, -h), M4); g.box((tw-.24, -w/2-.1, -h-.1), (tw, w/2+.1, -h+(.30 if pool else R.uniform(.45, .8))), M4)
        for s in (-1, 1):
            if R.random() < .6: g.box((0, s*(w/2)-.12, -h-.1), (tw, s*(w/2)+.12, -h+.7), M4)
        finish(g, None, tint, WHITE)
        for _ in range(R.choice((0, 1, 1, 2, 3))):
            y = R.uniform(-w/2+.4, w/2-.4); r = R.uniform(.16, .26); Mp = M4 @ Matrix.Translation((tw-.6, y, -h)); det.lathe([(r*.6, 0), (r*.95, r*1.1), (r*.85, r*1.8), (r, r*2), (r*.8, r*1.95), (0, r*1.8)], Mp, 10, 14); BUSH.append((Mp @ Vector((0, 0, r*2.6)), r*1.6, 'g' if R.random() < .7 else 'p'))
    if not pool and R.random() < .16: # pergola of round beams with reed roof
        for s in (-1, 0, 1): det.tube([(tw-.3, s*w*.4, -h), (tw-.3, s*w*.4, -.75)], .05, 6, 9, M4)
        for i in range(7): y = -w*.45+i*w*.15; det.tube([(0, y, -.6), (tw+.1, y, -.72)], .035, 6, 9, M4)
        for i in range(12): x = .1+i*tw/12; det.box((x, -w*.48, -.68), (x+.1, w*.48, -.65), M4, 9)
    if R.random() < .45: # chimney
        q = (R.uniform(-d*.8, -d*.3), R.uniform(-w*.3, w*.3)); u = R.uniform(.7, 1.2); g = Geo(); g.box((q[0]-.25, q[1]-.25, -.5), (q[0]+.25, q[1]+.25, u), M4); g.box((q[0]-.32, q[1]-.32, u), (q[0]+.32, q[1]+.32, u+.1), M4); finish(g, None, tint, WHITE)
    if R.random() < .42: bulb(M4 @ Vector((.25, R.uniform(-w*.35, w*.35), -h+2.25)), R.choice((0, 1, 2)), R.uniform(9, 24))
BUSH = []
def dome(p, ang, s, gable=True):
    M4 = frame(p, ang, s); g = Geo(); cut = Geo(); h = 4.6; w = 6.4; d = 7.
    g.box((-d, -w/2, -h-6), (0, w/2, .3), M4); cut.box((-d+.25, -w/2+.25, .02), (-.25, w/2-.25, 1), M4)
    opening(cut, M4, 0, -h, 1.5, 2.9, True, 5, door=True, glass=1)
    for y in (-2, 2): opening(cut, M4, y, -h+1.4, .7, 1.5, True, 5, glass=4)
    Ms = M4 @ Matrix.Translation((-d/2, -w/2, 0)) @ Matrix.Rotation(-math.pi/2, 4, 'Z')
    for y in (-1.8, 1.8): opening(cut, Ms, y, -h+1.6, .8, 1.6, True, 5, glass=7)
    finish(g, cut, (1, 1, .97), WHITE)
    Mc = M4 @ Matrix.Translation((-d*.52, 0, 0)); r = 2.55; g = Geo(); g.lathe([(0, -.5), (r, -.5), (r, 1.25), (r+.16, 1.3), (r+.16, 1.45), (r*.97, 1.5), (0, 1.5)], Mc, 0, 48, False)
    cut = Geo()
    for i in range(8): opening(cut, Mc @ Matrix.Rotation(i*math.pi/4+.2, 4, 'Z') @ Matrix.Translation((r, 0, 0)), 0, .3, .5, .8, True, 5, glass=9 if i % 2 else 4, depth=.2, sill=False)
    finish(g, cut, (1, 1, .97), WHITE)
    det.lathe([(r*.985*math.cos(a), 1.45+r*1.04*math.sin(a)) for a in np.linspace(0, math.pi/2, 26)], Mc, 4, 64)
    top = 1.45+r*1.04; det.lathe([(.3, top-.1), (.3, top+.35), (.36, top+.38), (.2, top+.6), (0, top+.65)], Mc, 0, 20)
    for a, b in (((-.045, -.045, top+.6), (.045, .045, top+1.6)), ((-.045, -.32, top+1.18), (.045, .32, top+1.28))): det.box(a, b, Mc, 0)
    if gable: # bell gable
        g = Geo(); P = [(-1.5, -.3), (1.5, -.3), (1.5, 2.3), (1.0, 2.5), (.75, 3.5), (0, 4.1), (-.75, 3.5), (-1.0, 2.5), (-1.5, 2.3)]; Mg = M4 @ Matrix.Translation((-.3, 0, 0)); g.prism(P, -.3, .3, Mg); cut = Geo()
        for y, z, a, b in ((-.72, .55, .85, 1.5), (.72, .55, .85, 1.5), (0, 2.35, .7, 1.1)):
            cut.prism([(y+q, z+t) for q, t in arch(a, b)], -1, 1, Mg); det.lathe([(0, .55), (.1, .52), (.15, .3), (.26, 0), (.22, 0)], Mg @ Matrix.Translation((0, y, z+b-.75)), 11, 14)
        finish(g, cut, (1, 1, .97), WHITE)
    for y in (-1.3, 1.3): bulb(M4 @ Vector((.5, y, -h+3.)), 0, 30*s)
    bulb(Mc @ Vector((-r-.7, -1.4, .5)), 1, 26*s); bulb(Mc @ Vector((.6, -r-.8, .5)), 1, 26*s)
def stairs(s, d0, d1, w=1.25):
    p, n, t = axis(s); ang = math.atan2(n.y, n.x); k = int((d1-d0)/.36); g = Geo(); M4 = frame(Vector((p.x, p.y, p.z)), ang); top = lambda x: -x*RISE/RUN+.30; bend = lambda x: 1.1*math.sin(x*.16+s)
    for i in range(k):
        x = d0+i*.36; z = top(x); y = bend(x); g.box((x, y-w/2, z-2.5), (x+.37, y+w/2, z), M4, 0); det.box((x+.05, y-w/2+.06, z), (x+.35, y+w/2-.06, z+.012), M4, 14)
    N_ = 26; X = np.linspace(d0, d1, N_)
    for sd in (-1, 1):
        V = []; 
        for x in X:
            y = bend(x)+sd*(w/2+.12)
            for dy, dz in ((-.13, -3.), (.13, -3.), (.13, .50), (.07, .58), (-.07, .58), (-.13, .50)): V.append((x, y+dy, top(x)+dz))
        g.poly(V, [(j*6+i, j*6+(i+1) % 6, (j+1)*6+(i+1) % 6, (j+1)*6+i) for j in range(N_-1) for i in range(6)]+[tuple(range(6))[::-1], tuple(range(len(V)-6, len(V)))], M4, 0)
        for i in range(3, k, 16): x = d0+i*.36; bulb(M4 @ Vector((x, bend(x)+sd*(w/2+.45), top(x)+1.2)), (i//16) % 3, 8)
    finish(g, None, (.99, .985, .97), WHITE)
def windmill(p, ang, sc_=1.):
    M4 = frame(p, ang, sc_); g = Geo(); g.lathe([(0, -3), (3.0, -3), (2.75, 0), (2.35, 5.6), (2.45, 5.75), (0, 5.8)], M4, 0, 40); cut = Geo(); opening(cut, M4 @ Matrix.Translation((2.62, 0, 0)), 0, .2, 1.0, 2.0, True, 5, door=True, glass=1); opening(cut, M4 @ Matrix.Translation((2.45, 0, 0)), 0, 3.4, .6, .8, False, 5, glass=4); finish(g, cut, (1, 1, .97), WHITE)
    det.lathe([(2.75, 5.7), (2.6, 5.95), (0, 8.0)], M4, 6, 28); H_ = Vector((3.1, 0, 5.9)); det.tube([(0, 0, 5.9), tuple(H_+Vector((.5, 0, 0)))], .16, 8, 6, M4); rim = []
    for i in range(12):
        a = i*math.pi/6+.15; e = H_+Vector((0, 4.1*math.cos(a), 4.1*math.sin(a))); det.tube([tuple(H_), tuple(e)], .055, 5, 6, M4); rim.append(e)
        if i % 2 == 0: a2 = a+.40; det.poly([tuple(H_+Vector((.05, 1.1*math.cos(a), 1.1*math.sin(a)))), tuple(H_+Vector((.05, 3.9*math.cos(a), 3.9*math.sin(a)))), tuple(H_+Vector((.16, 3.3*math.cos(a2), 3.3*math.sin(a2))))], [(0, 1, 2)], M4, 13) # half-furled sails
    for i in range(12): det.tube([tuple(rim[i]), tuple(rim[(i+1) % 12])], .025, 4, 6, M4)
    bulb(M4 @ Vector((3.3, 1.6, 2.6)), 0, 22)
DOMES = [(108, 2, 1.12, -.1), (84, 5, 1.02, .1), (132, 4, 1.05, -.15), (188, 1, 1.15, .1), (160, 3, .9, .2), (92, 0, .95, 0)]; STAIR = [74, 120, 172]; MILLS = [(146, -7.5, 1.05), (212, -4., 1.)]
for s, k, z, a in DOMES: p, n, t = axis(s); dome(p+n*(k*RUN+2.6)+Vector((0, 0, -(k-1)*RISE+.4)), math.atan2(n.y, n.x)+a, z)
for s in STAIR: stairs(s, 0, width(s)-2)
for s, d, z in MILLS: p, n, t = axis(s); q = p+n*d+Vector((0, 0, 1.6)); windmill(q, math.atan2(n.y, n.x)-.75, z); a_ = project(q+Vector((0, 0, 6))) if bpy.context.scene.camera else None; print('mill', tuple(q))
for k in range(-1, 11):
    s = R.uniform(0, 4) + 9
    while s < L-3:
        w = R.uniform(4., 7.6); c = s+w/2; p, n, t = axis(c); d = k*RUN+R.uniform(-.5, .9); keep = d < width(c)-2 and R.random() < (.99 if k < 7 else .99-.10*(k-6)) and N.noise((c*.06, k*.5, 2.2)) > -.62-(.05*(6-k) if k < 6 else 0)
        if k > 7 and c < 104: keep = False
        if any(abs(c-x) < w/2+1.5 for x in STAIR) and k >= 0: keep = False
        if any(abs(c-x) < w/2+3.6*z and q-1.6 <= k <= q+1 for x, q, z, a in DOMES): keep = False
        if keep: h = R.uniform(2.85, 3.3); two = R.random() < .16; house(p+n*(d+2)+Vector((0, 0, -d*RISE/RUN+R.uniform(-.2, .75)+(1.6 if two else 0))), math.atan2(n.y, n.x)+R.gauss(0, .1), w, R.uniform(4.6, 6.2), h+(1.6 if two else 0), 'vault' if R.random() < .50 else 'cube', s < 90)
        s += w+R.choice((0, .05, .3, 1.2, 2.4)) if keep else w*.6
import time as _t; print('gen', _t.process_time()); print('houses', len(BODY), 'lamps', [len(l) for l in LAMPS], flush=True)
# ---------------- bougainvillea and green shrubs: thousands of small bent bracts
LEAF = []
def bush(p, r, kind, n, size, squash=(1, 1, .75)):
    c = npr.normal(size=(n, 3)); c /= np.linalg.norm(c, axis=1)[:, None]; lump = np.array([N.noise(Vector(q)*1.7+Vector(p)) for q in c]); q = c*(r*(.72+.55*lump)*(npr.random(n)**.25))[:, None]*np.array(squash)+np.array(p)
    u = npr.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; nn = c+.9*npr.normal(size=(n, 3)); w = np.cross(u, nn); w /= np.linalg.norm(w, axis=1)[:, None]; u = np.cross(nn, w); u /= np.linalg.norm(u, axis=1)[:, None]; sz = size*npr.uniform(.6, 1.3, n)[:, None]; k = c*size*.25
    g = npr.random(n) < {'p': .28, 'g': 1., 'o': .4}[kind]; cl = np.where(g[:, None], np.array([.055, .10, .025])*npr.uniform(.6, 1.6, n)[:, None], np.array([[.62, .018, .20], [.72, .04, .30], [.50, .01, .14]])[npr.integers(0, 3, n)]*npr.uniform(.75, 1.15, n)[:, None])
    LEAF.append((np.stack([q-u*sz, q-w*sz*.55+k, q+u*sz, q+w*sz*.55+k], 1), cl))
for p, r, k in BUSH: bush(p, r, k, 140, .055 if p.y < 60 else .08)
for s, k, r in ((40, 5.2, 1.6), (44, 2.6, 1.9), (60, 1.2, 1.7), (76, 4.5, 1.9), (84, 2.6, 1.8), (106, 5.3, 1.8), (120, 2.2, 2.2), (150, 2.7, 2.), (172, 3., 2.2), (66, 3.4, 1.6), (92, 1.8, 1.7), (100, 3.8, 1.8), (114, .8, 2.), (128, 5.6, 1.9), (140, 1.4, 2.1), (180, 4.6, 2.4), (52, 4.2, 1.5)):
    p, n, t = axis(s); 
    for j in range(5): q = p+n*(k*RUN+1.9+R.uniform(-.8, 1.))+t*R.uniform(-1.7, 1.7)*r*.6; bush((q.x, q.y, q.z-k*RISE+.5-j*.45), r*R.uniform(.45, .75), 'p', 900, .07 if s < 70 else .11)
for i in range(260): # low shrubs and flowers wherever soil shows between the houses
    q = R.uniform(30, L-4); d = R.uniform(1, width(q)+3); p, n, t = axis(q); v = p+n*d; bush((v.x, v.y, tz(q, d, p.z)+.25), R.uniform(.5, 1.1), 'p' if i % 4 == 0 else 'g', 260, .09, (1, 1, .55))
# ---------------- foreground terrace, bottom right, with pergola post and bougainvillea
CAM = Vector((0, 0, 82.5)); YAW = math.radians(9); camera(CAM, CAM+Vector((math.sin(YAW), math.cos(YAW), -.115)), 57); cm = bpy.context.scene.camera.matrix_world.to_3x3(); TN = .543
def ray(u, v): return (cm @ Vector(((u-.5)*2*TN, (v-.5)*2*TN*9/16, -1)))
def onz(u, v, z): d = ray(u, v); k = (z-CAM.z)/d.z; return CAM+d*k
def at(u, v, dist): return CAM+ray(u, v)*dist
zt = 79.45; fg = Geo(); path = [tuple(onz(u, v, zt+.46))[:2] for u, v in ((.545, -.10), (.60, .035), (.685, .15), (.79, .222), (.92, .262), (1.1, .285))]
def ribbon(g, path, z0, z1, th, mi=0):
    P = [Vector((*p, 0)) for p in path]; D = []
    for i in range(len(P)*8-7): u = i/8; a = min(int(u), len(P)-2); D.append(P[a].lerp(P[a+1], u-a))
    for _ in range(14): D = [D[0]]+[(D[i-1]+D[i]*2+D[i+1])/4 for i in range(1, len(D)-1)]+[D[-1]]
    prof = [(-th/2, z0), (th/2, z0)]+[(th/2*math.cos(a), z1-th*.35+th*.35*math.sin(a)) for a in np.linspace(0, math.pi, 12)]; k = len(prof); pts = []
    for i, p in enumerate(D): t = (D[min(i+1, len(D)-1)]-D[max(i-1, 0)]).normalized(); n = Vector((t.y, -t.x, 0)); pts += [p+n*a+Vector((0, 0, b)) for a, b in prof]
    g.poly(pts, [(j*k+i, j*k+(i+1) % k, (j+1)*k+(i+1) % k, (j+1)*k+i) for j in range(len(D)-1) for i in range(k)]+[tuple(range(k))[::-1], tuple(range(len(pts)-k, len(pts)))], None, mi, True); return D
W = ribbon(fg, path, 72, zt+.46, .42); finish(fg, None, (1, 1, 1), WHITE)
g = Geo(); g.poly([(*p, zt-.02) for p in path]+[(9, -2, zt-.02), (-1, -2, zt-.02)], [tuple(range(len(path)+2))]); g.mesh('floor', [STONE], True)
# pergola: visible corner post and beams at the right edge; slats further towards the sun only cast the shadow
pp = onz(.965, .21, zt); det.tube([pp, pp+Vector((0, 0, 3.6))], .1, 14, 9); rt = cm.col[0]; fw = Vector((-rt.y, rt.x, 0))
for i in range(4): q = pp+Vector((0, 0, 3.55+.12*(i % 2)))+rt*(.1+i*.55); det.tube([q-fw*4, q+fw*1.], .055, 10, 9)
det.tube([pp+Vector((0, 0, 3.45))-rt*.7, pp+Vector((0, 0, 3.45))+rt*4], .075, 12, 9)
sh = Geo(); hz = Vector((SUNDIR.x, SUNDIR.y, 0)).normalized(); side = Vector((hz.y, -hz.x, 0)); c0 = onz(.84, .07, zt)+SUNDIR*5
for i in range(-9, 10): q = c0+hz*0+side*(i*.58+R.uniform(-.05, .05)); sh.tube([q-Vector((0, 0, .9)), q+Vector((0, 0, .75))], .1, 6)
for j in (-.85, .72): sh.tube([c0-side*7+Vector((0, 0, j)), c0+side*7+Vector((0, 0, j))], .09, 6)
so = sh.mesh('casters', [WOOD]); so.visible_camera = False; so.visible_diffuse = False
_w = min(W, key=lambda q: abs(project(q+Vector((0, 0, zt+.46))).x-.80) if (q-Vector((CAM.x, CAM.y, 0))).length > 2 else 9); Mp = Matrix.Translation(Vector((_w.x, _w.y, zt+.445))) @ Matrix.Scale(.72, 4); det.lathe([(.17, 0), (.27, .3), (.3, .5), (.25, .62), (.29, .68), (.25, .68), (0, .58)], Mp, 10, 40); bush(tuple(Mp @ Vector((0, 0, 1.05))), .36, 'g', 1500, .03)
def spray(o, d, ln, n, droop=1., size=.026, fl=.8):
    '''one arching cane: leaves along it, flower tufts towards the tip'''
    d = Vector(d).normalized(); P = []; p = Vector(o); st = ln/14
    for i in range(15): P.append(p.copy()); d = (d+Vector((R.gauss(0, .13), R.gauss(0, .13), -.11*droop+R.gauss(0, .06)))).normalized(); p = p+d*st
    det.tube(P, [.012*(1-i/16) for i in range(15)], 5, 6); q = []; kn = []
    for i in range(n):
        f = npr.random()**.7; c = P[min(int(f*14), 13)].lerp(P[min(int(f*14)+1, 14)], f*14 % 1); tuft = npr.random() < fl*f
        c0 = np.array(c)+npr.normal(size=3)*(.045 if tuft else .06); m = 5 if tuft else 1
        for _ in range(m): q.append(c0+npr.normal(size=3)*size*(.8 if tuft else 1)); kn.append(tuft)
    q = np.array(q); kn = np.array(kn); k = len(q); u = npr.normal(size=(k, 3))+np.array([0, 0, -.5]); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(u, npr.normal(size=(k, 3))); w /= np.linalg.norm(w, axis=1)[:, None]; nn = np.cross(u, w); sz = size*npr.uniform(.65, 1.25, k)[:, None]
    cl = np.where(kn[:, None], np.array([[.60, .02, .20], [.74, .05, .33], [.47, .012, .13], [.68, .09, .28]])[npr.integers(0, 4, k)]*npr.uniform(.8, 1.2, k)[:, None], np.array([.06, .11, .028])*npr.uniform(.6, 1.7, k)[:, None])
    LEAF.append((np.stack([q-u*sz, q-w*sz*.62+nn*sz*.3, q+u*sz, q+w*sz*.62+nn*sz*.3], 1), cl))
top = at(1.02, .98, 6.6)
for i in range(170):
    u0 = R.uniform(.90, 1.06); o = at(u0, 1.0+R.uniform(-.05, .06)-.03*(u0-.9), R.uniform(6.2, 7.2)); spray(o, rt*R.gauss(-.25, .5)+fw*R.gauss(0, .35)+Vector((0, 0, R.uniform(-.5, .5))), R.uniform(.35, .75+(u0-.9)*8.5), 46, R.uniform(.7, 1.5))
for i in range(95):
    u0 = R.uniform(.60, .715); o = onz(u0, .075+(u0-.6)*1.1, zt+.3)+fw*R.uniform(.0, .3); spray(o, rt*R.gauss(0, .6)+fw*R.gauss(-.25, .45)+Vector((0, 0, R.uniform(.35, 1.2))), R.uniform(.3, .85), 44, R.uniform(.8, 1.7), .024)
q = np.concatenate([l[0] for l in LEAF]); cl = np.repeat(np.concatenate([l[1] for l in LEAF]), 4, 0); lm = M('leaf'); c = lm.attr('col'); d = lm.add('BsdfDiffuse', {'Color': c}); tr = lm.add('BsdfTranslucent', {'Color': lm.mix(c, (1.25, 1.1, 1.1), 1., 'MULTIPLY')}); lm.l.new(lm.add('MixShader', {0: .42, 1: d, 2: tr}).outputs[0], lm.o.inputs[0])
mesh('leaves', q.reshape(-1, 3), np.arange(len(q)*4).reshape(-1, 4), lm, col=cl)
for m in MATS+[rk]: m.mask(foli=0.)
lm.mask(foli=1.)
dm = det.mesh('details', MATS); c = dm.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.ones(len(dm.data.vertices)*4, np.float32))
for g_, m_ in zip(GP, GL):
    if g_.v: g_.mesh('glass', [m_], True)
for o in BODY:
    if len(o.data.polygons) == 0: print('EMPTY body')
sun = light('SUN', (0, 0, 200), 0, (1, 1, 1), math.radians(1.2), look=None); sun.rotation_euler = (-SUNDIR).to_track_quat('-Z', 'Y').to_euler()
for (s, k, z, a) in DOMES: p, n, t = axis(s); q = project(p+n*k*RUN); print('dome at', round(q.x, 2), round(q.y, 2))
# ---------------- states
def state(which):
    sun.data.energy = 4. if which == 'sun' else 0
    world(sky_grad((.42, .42, .52), (.17, .26, .52), (.10, .13, .19), (.55, .32, .18), (.75, .75, .08), 3.) if which == 'sky' else None)
    for g in range(3):
        for o, e in LAMPS[g]: o.data.energy = e if which == f'lamp{g}' else 0; o.hide_render = which != f'lamp{g}'
    for g, sock, e in PANES: sock.default_value = e if which == f'lamp{g}' else 0
W_, H_, SPP = (960, 540, 48) if MODE == 'preview' else (1920, 1080, 224)
res = {}
if MODE == 'quick': # one picture with every light on, for composition checks
    state('sky'); sun.data.energy = 4; sun.data.color = (1, .62, .33); r = render(f'{OUT}/quick', 960, 540, 24)['Combined']; save(f'{OUT}/quick.png', tone(r[:, :, :3]+np.array([.75, .45, .3])*(1-r[:, :, 3:]))); sys.exit()
for st in ('sun', 'sky', 'lamp0', 'lamp1', 'lamp2'):
    state(st); r = render(f'{OUT}/{MODE}_{st}', W_, H_, SPP if not st.startswith('lamp') else SPP*2, aovs=('foli',), passes=st == 'sun'); 
    if st == 'sun': print({k: v.shape for k, v in r.items()}); np.savez_compressed(f'{OUT}/{MODE}_g', a=r['Combined'][:, :, 3], z=r['Depth'][:, :, 0], n=r['Normal'], f=r['foli'][:, :, 0]); res['a'] = r['Combined'][:, :, 3:]
    res[st] = r['Combined'][:, :, :3]
np.savez_compressed(f'{OUT}/{MODE}', **res)
bg = np.array([.75, .45, .3])*(1-res['a']); save(f'{OUT}/{MODE}_day.png', tone(res['sun']*np.array([1., .62, .33])+res['sky']*.5+bg)); save(f'{OUT}/{MODE}_dusk.png', tone(res['sun']*np.array([.5, .2, .08])+res['sky']*np.array([.2, .2, .27])+(res['lamp0']+res['lamp1']+res['lamp2'])+bg*.4))
