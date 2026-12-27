import sys; sys.path.insert(0, 'D:/calm-mode/src/scenes/santorini/bake')
from cyc import *
import mathutils.noise as N
MODE = ARGS[0] if ARGS else 'quick'; T = ROOT+'/.dl/venice'; OUT = T+'/out'; sc = reset(); R = random.Random(6); npr = np.random.default_rng(4)
CAMZ = 2.7; CAM = Vector((-.55, 0, CAMZ)); LOOK = Vector((.045, 1, .062)); HFOV = 58
# ---------------- walls: painted plaster that has fallen off in places, showing brick; tide line, salt, streaks
def wall(name, plaster, tint, brick='worn_brick_wall', loss=.5, sat=.85):
    m = pbr(name, f'{T}/{plaster}', .33, tint, .012, 1., sat=sat, coord='World'); p = m.coord('World'); z = m.add('SeparateXYZ', {0: p}).outputs[2]; b = m.scale(p, .62); bc = m.mix(m.tex(f'{T}/{brick}/diff.jpg', b), (.80, .62, .54), 1., 'MULTIPLY'); bh = m.tex(f'{T}/{brick}/disp.jpg', b, False)
    n = m.noise(p, .75, 9, .66); low = m.ramp(m.math('DIVIDE', z, 6.), [(0., .30), (.25, .13), (.6, .0), (1., .0)]); f = m.ramp(m.math('ADD', n, low), [(.735-.14*loss, 0.), (.75-.14*loss, 1.)]); rim = m.ramp(m.math('ADD', n, low), [(.715-.14*loss, 0.), (.735-.14*loss, .55), (.755-.14*loss, 0.)])
    streak = m.ramp(m.noise(m.scale(p, (2.4, 2.4, .16)), 1.4, 7, .6), [(.46, 1.), (.66, .52)]); blot = m.ramp(m.noise(p, .35, 6, .6), [(.35, .72), (.65, 1.12)]); c = m.mix(m.col, streak, .8, 'MULTIPLY'); c = m.mix(c, blot, .9, 'MULTIPLY'); c = m.mix(c, (.80, .74, .66), rim); c = m.mix(c, bc, f)
    wob = m.math('ADD', z, m.math('MULTIPLY', m.math('SUBTRACT', m.noise(p, 1.1, 6, .6), .5), .55)); salt = m.ramp(m.math('DIVIDE', wob, 2.), [(.36, 0.), (.45, .5), (.62, .0)]); c = m.mix(c, (.62, .60, .55), salt); al = m.ramp(m.math('DIVIDE', wob, 2.), [(.12, 1.), (.26, .85), (.40, 0.)]); c = m.mix(c, m.mix((.012, .020, .010), (.05, .065, .025), m.noise(p, 14, 5)), al)
    h = m.math('ADD', m.math('MULTIPLY', m.h, .35), m.math('ADD', m.math('MULTIPLY', m.math('SUBTRACT', 1., f), .9), m.math('MULTIPLY', m.math('MULTIPLY', bh, f), .8))); m.set(Base_Color=c, Roughness=m.math('SUBTRACT', .9, m.math('MULTIPLY', al, .55)), Normal=m.bump(h, .035, .9)); return m
WALLS = [wall('ochre', 'yellow_plaster', (1.0, .82, .58)), wall('rose', 'red_plaster_weathered', (1.15, .80, .70), loss=.35), wall('cream', 'plastered_wall', (1.05, .92, .74), loss=.6), wall('terra', 'plastered_wall_04', (1.0, .58, .40), loss=.5), wall('grey', 'worn_plaster_wall', (.95, .90, .82), loss=.7), wall('brick', 'plastered_wall', (.95, .75, .6), loss=2.1), wall('salmon', 'plastered_wall_04', (1.1, .74, .56), loss=.4), wall('bricks', 'plastered_wall', (.95, .75, .6), loss=4.6)]
def stone(name, tint, k=.45): m = pbr(name, f'{T}/white_sandstone_blocks_02', k, tint, .0035, sat=.4, coord='World'); p = m.coord('World'); z = m.add('SeparateXYZ', {0: p}).outputs[2]; g = m.ramp(m.noise(p, 1.6, 8, .65), [(.40, 1.), (.68, .55)]); w = m.math('ADD', z, m.math('MULTIPLY', m.noise(p, 1.3, 5), .5)); al = m.ramp(m.math('DIVIDE', w, 2.), [(.22, 1.), (.42, 0.)]); m.set(Base_Color=m.mix(m.mix(m.col, g, .9, 'MULTIPLY'), (.022, .034, .016), al), Roughness=.7); return m
STONE = stone('istria', (1.05, 1.0, .92)); TILE = pbr('tile', f'{T}/clay_roof_tiles_02', .5, (.75, .62, .55), .05, coord='World')
def paint(name, c, k=.5): m = pbr(name, f'{T}/wood_peeling_paint_weathered', .9, None, .006, sat=0.); v = m.mix(m.mix(c, (.26, .20, .15), .0), m.ramp(m.raw, [(.15, .35), (.6, 1.2)]), .9, 'MULTIPLY'); m.set(Base_Color=v, Roughness=.65); return m
GREEN = paint('green', (.035, .085, .055)); BROWN = paint('brown', (.12, .065, .035)); WOODD = pbr('door', f'{T}/wood_shutter', 1., (.45, .35, .28), .01); IRON = M('iron'); IRON.set(Base_Color=(.02, .02, .022), Roughness=.45, Metallic=.5); FRAMEW = paint('framew', (.42, .38, .32))
LAMPS = [[], [], []]; PANES = []
def pane(g, k):
    m = M(f'pane{g}{k}'); uv = m.add('NewGeometry'); p = m.coord('World'); n = m.noise(m.scale(p, (1, 1.5, .8)), 1.4, 3); fold = m.math('SINE', m.math('MULTIPLY', m.add('SeparateXYZ', {0: p}).outputs[1], 38.)); col = [(1., .60, .24), (1., .69, .35), (1., .50, .17), (1., .76, .47)][k]; c = m.mix(tuple(x*.30 for x in col), col, m.ramp(n, [(.32, 0.), (.62, 1.)])); c = m.mix(c, m.ramp(m.math('ADD', m.math('MULTIPLY', fold, .5), .5), [(0, .55), (1, 1.)]), .6 if k in (1, 3) else .1, 'MULTIPLY')
    m.set(Base_Color=(.02, .024, .03), Roughness=.08, Emission_Color=c, Emission_Strength=0.); PANES.append((g, m.b.inputs['Emission Strength'], [4.2, 2.5, 5.0, 2.9][k])); return m
GL = [pane(g, k) for g in range(3) for k in range(4)]; DARK = M('dark'); DARK.set(Base_Color=(.012, .016, .022), Roughness=.06); GL.append(DARK); GP = [Geo() for _ in GL]
GLASSL = M('lampglass'); GLASSL.set(Base_Color=(.8, .7, .55), Roughness=.4, Emission_Color=(1, .62, .28), Emission_Strength=0.); LG = [Geo(), Geo(), Geo()]
det = Geo(); DM = [STONE, TILE, GREEN, BROWN, WOODD, IRON, FRAMEW]; roofs = Geo()
def bulb(p, g, e, r=.07): o = light('POINT', p, e, (1, .60, .27), r); LAMPS[g].append((o, e))
def lantern(M4, g, e=26, arm=.55):
    """iron bracket with a glazed lantern"""
    det.tube([(0, 0, .35), (arm*.5, 0, .48), (arm, 0, .42)], .016, 6, 5, M4); det.tube([(0, 0, 0), (arm*.35, 0, .12), (arm*.6, 0, .45)], .011, 6, 5, M4); c = M4 @ Matrix.Translation((arm, 0, 0)); det.lathe([(0, .40), (.02, .36), (.16, .27), (.17, .25), (.0, .25)], c, 5, 6, False); det.lathe([(.0, -.13), (.09, -.12), (.10, -.10), (0, -.10)], c, 5, 6, False)
    for k in range(6): a = k*math.pi/3; det.tube([(.095*math.cos(a), .095*math.sin(a), -.11), (.15*math.cos(a), .15*math.sin(a), .25)], .007, 4, 5, c)
    LG[g].lathe([(0, -.10), (.085, -.10), (.135, .24), (0, .24)], c, 0, 6, False); bulb(c @ Vector((0, 0, .05)), g, e, .10)
def ogee(w, h, n=9): # venetian gothic light: round-ish shoulders sweeping up to a point
    r = w/2; z0 = h-w*.95; P = [(-r, 0), (r, 0), (r, z0)]; S = [(r*(1-.0*t), z0) for t in ()]; 
    for t in np.linspace(0, 1, n)[1:]: P.append((r*(1-t)**(.62)*(1-.10*math.sin(math.pi*t)), z0+w*.95*(t**1.25*.72+.28*math.sin(t*math.pi/2))))
    return P+[(-a, b) for a, b in P[2:-1]][::-1]
def grow(P, k, y=0): # offset profile outwards
    c = (0, sum(b for a, b in P)/len(P)); w = max(a for a, b in P); h = max(b for a, b in P); return [(a*(w+k)/w, -k*.0+b*(h+k)/h) for a, b in P]
def window(cut, M4, y, z, w, h, kind, shut, glass, near):
    P = {'rect': [(-w/2, 0), (w/2, 0), (w/2, h), (-w/2, h)], 'arch': arch(w, h, 8), 'goth': ogee(w, h)}[kind]; at = lambda Q: [(y+a, z+b) for a, b in Q]; cut.prism(at(P), -.30, .5, M4); xi = -.24; GP[glass].prism(at(grow(P, .02)), xi-.03, xi, M4)
    O = at(grow(P, .15 if kind != 'rect' else .13)); I = at(P); n = len(P); b = len(det.v); x1 = .055 # stone surround as a ring
    V = [(x1, *q) for q in O]+[(x1, *q) for q in I]+[(-.02, *q) for q in O]+[(-.24, *q) for q in I]; F = [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)]+[(2*n+i, 2*n+(i+1) % n, (i+1) % n, i) for i in range(n)]+[(n+i, n+(i+1) % n, 3*n+(i+1) % n, 3*n+i) for i in range(n)]; det.poly(V, F, M4, 0)
    det.box((-.05, y-w/2-.2, z-.12), (.16, y+w/2+.2, z), M4, 0); f = .045
    for a in (-1, 0, 1): det.box((xi, y+a*(w/2-f)-f/2, z), (xi+.05, y+a*(w/2-f)+f/2, z+h*(1 if kind == 'rect' else .80 if a == 0 else .62)), M4, 6)
    for b_ in (.0, .33, .66): det.box((xi, y-w/2, z+b_*h), (xi+.045, y+w/2, z+b_*h+f), M4, 6)
    if shut:
        for s in (-1, 1):
            a = R.choice((0, 0, R.uniform(.2, .9), 0)); hw = w/2; Ms = M4 @ Matrix.Translation((.075, y+s*(w/2+.02), z)) @ Matrix.Rotation(-s*a, 4, 'Z'); m = 2 if shut == 1 else 3; q = (lambda u0, u1: (min(s*u0, s*u1), max(s*u0, s*u1))); y0, y1 = q(0, hw)
            for e0, e1 in (q(0, .05), q(hw-.05, hw)): det.box((0, e0, 0), (.04, e1, h), Ms, m)
            for zb in (0, h*.5-.03, h-.06): det.box((0, y0, zb), (.04, y1, zb+.06), Ms, m)
            for i in range(int(h/.075)): zz = .04+i*.075; det.poly([(.004, y0, zz), (.004, y1, zz), (.036, y1, zz+.052), (.036, y0, zz+.052)], [(0, 1, 2, 3)], Ms, m)
            det.box((0, y0, 0), (.006, y1, h), Ms, m)
def balcony(M4, y, z, w):
    d = .75; det.box((0, y-w/2, z-.16), (d, y+w/2, z-.02), M4, 0); det.box((d-.17, y-w/2, z+.82), (d+.02, y+w/2, z+.95), M4, 0); n = int(w/.24)
    for i in range(n+1): det.lathe([(.055, 0), (.055, .06), (.03, .12), (.062, .32), (.035, .55), (.03, .68), (.055, .75), (.055, .84)], M4 @ Matrix.Translation((d-.08, y-w/2+.09+i*(w-.18)/n, z-.02)), 0, 10)
    for s in (-1, 1):
        det.box((0, y+s*(w/2-.08)-.08, z+.82), (d, y+s*(w/2-.08)+.08, z+.95), M4, 0); det.box((d-.2, y+s*(w/2-.09)-.1, z), (d+.03, y+s*(w/2-.09)+.1, z+.95), M4, 0)
        for i in range(2): det.lathe([(.055, 0), (.03, .12), (.062, .32), (.035, .55), (.055, .75), (.055, .84)], M4 @ Matrix.Translation((.17+i*.24, y+s*(w/2-.08), z-.02)), 0, 10)
        det.prism([(y+s*w*.36-.09, z-.16), (y+s*w*.36+.09, z-.16), (y+s*w*.36+.07, z-.55), (y+s*w*.36-.07, z-.55)], 0, d*.62, M4, 0)
def glas(lit): return 12 if R.random() > lit else R.choice((0, 0, 1, 2, 2, 1))*4+R.randrange(4)
def building(x, y0, w, side, h, mat, style, near, ang=0.):
    """side -1: left bank facing +x, side 1: right bank facing -x"""
    M4 = Matrix.Translation((x, y0+w/2, 0)) @ Matrix.Rotation(0 if side < 0 else math.pi, 4, 'Z') @ Matrix.Rotation(ang, 4, 'Z'); g = Geo(); g.box((-7, -w/2, 0), (0, w/2, h), M4); cut = Geo(); fl = max(2, round((h-3.2)/3.35)); fh = (h-3.3)/fl; n = max(2, int(w/2.15)); lit = R.uniform(.30, .62); sh = R.choice((1, 1, 2, 0)) if style != 'goth' else 0
    det.box((-.02, -w/2, .0), (.10, w/2, .62+R.random()*.2), M4, 0)
    dy = R.uniform(-.28, .28)*w # water door with steps
    P = arch(1.35, 2.5, 8); cut.prism([(dy+a, .55+b) for a, b in P], -.5, .5, M4); det.prism([(dy+a*1.03, .5+b) for a, b in P], -.45, -.38, M4, 4); O = [(dy+a, .55+b) for a, b in grow(P, .22)]; I = [(dy+a, .55+b) for a, b in P]; k = len(P); det.poly([(.07, *q) for q in O]+[(.07, *q) for q in I]+[(-.02, *q) for q in O]+[(-.4, *q) for q in I], [(i, (i+1) % k, k+(i+1) % k, k+i) for i in range(1, k)]+[(2*k+i, 2*k+(i+1) % k, (i+1) % k, i) for i in range(1, k)]+[(k+i, k+(i+1) % k, 3*k+(i+1) % k, 3*k+i) for i in range(1, k)], M4, 0)
    for i in range(3): det.box((0, dy-1.1, 0), (.95-i*.28, dy+1.1, .12+i*.17), M4, 0)
    if R.random() < .85: lantern(M4 @ Matrix.Translation((.02, dy+1.25*(1 if dy < 0 else -1), 3.15)), R.randrange(2), 30)
    ys = [-w/2+(i+.5)*w/n for i in range(n)]
    for i, y in enumerate(ys): # small barred ground floor windows
        if abs(y-dy) > 1.5: window(cut, M4, y, 1.75, .8, .95, 'rect', 0, glas(.35), near); [det.tube([(.03, y+j*.17, 1.75), (.03, y+j*.17, 2.7)], .012, 5, 5, M4) for j in (-2, -1, 0, 1, 2)]
    for f in range(fl):
        z = 3.55+f*fh; top = f == fl-1; det.box((-.02, -w/2, z-.50), (.09, w/2, z-.36), M4, 0) if f < 2 else None
        if style in ('goth', 'arch') and f in ((0, 1) if h > 12 else (0,)): # grouped lights in the middle, singles outside
            c = min(4, n+1); ww = .86; hh = 2.35 if style == 'goth' else 2.15; y1 = -(c-1)*.5*1.16
            for i in range(c): window(cut, M4, y1+i*1.16, z, ww, hh, style, 0, glas(.75), near)
            for i in range(c+1): det.lathe([(.10, 0), (.10, .1), (.06, .16), (.055, hh*.52), (.09, hh*.56), (.12, hh*.62)], M4 @ Matrix.Translation((.06, y1-.58+i*1.16, z)), 0, 12)
            balcony(M4, 0, z-.08, c*1.16+.5) if f == 0 or R.random() < .4 else None
            for s in (-1, 1):
                if w/2-(c*.58+.5) > .9: window(cut, M4, s*(w/2-.75), z+.1, .85, 1.9, style, 0, glas(lit), near)
        else:
            hh = (1.75 if not top else 1.35)*R.uniform(.95, 1.05); bal = R.random() < .22
            for i, y in enumerate(ys):
                if R.random() < .07: continue
                window(cut, M4, y, z+.15, .92, hh, 'rect' if style != 'arch' or top else 'arch', sh, glas(lit), near)
                if R.random() < .16 and near: FLOW.append(M4 @ Vector((.22, y, z+.12)))
            if bal: balcony(M4, ys[n//2], z-.02, 2.1)
    o = g.mesh('wall', [mat], True); boolean(o, cut.mesh('c', [mat], True)); crisp(o, 30)
    for i in range(int(w/.42)): det.box((-.05, -w/2+.12+i*.42, h-.26), (.42, -w/2+.27+i*.42, h-.10), M4, 0 if style != 'rect' else 3)
    det.box((-7, -w/2-.05, h-.12), (.50, w/2+.05, h+.02), M4, 0); roofs.poly([(.62, -w/2-.1, h), (.62, w/2+.1, h), (-3.6, w/2+.1, h+1.35), (-3.6, -w/2-.1, h+1.35), (-7.5, -w/2-.1, h), (-7.5, w/2+.1, h)], [(0, 1, 2, 3), (3, 2, 5, 4), (0, 3, 4), (1, 5, 2)], M4)
    for i in range(int(w/.24)): yy = -w/2+.12+i*.24; det.prism([(yy+.085*math.cos(a), h+.02+.085*math.sin(a)) for a in np.linspace(0, math.pi, 7)], .50, .66, M4, 1)
    if R.random() < .75: # flared chimney
        q = Matrix.Translation((-1.4, R.uniform(-w*.35, w*.35), h+.3)); det.box((-.3, -.3, 0), (.3, .3, 1.5), M4 @ q, 0); det.lathe([(.32, 1.5), (.62, 2.35), (.62, 2.5), (0, 2.5)], M4 @ q, 0, 8, False)
FLOW = []; W2 = 4.3
def bank(side, specs, x0):
    y = -5.
    for w, h, m, st, gap in specs:
        if gap: y += gap
        bend = .0035*max(y-22, 0)**2*(.55); building(x0+bend+R.uniform(-.18, .18)*side, y, w-.02, side, h, WALLS[m], st, y < 26, R.gauss(0, .012)); y += w
YC = 21.4; SG = 3.4 # side canal crossing
bank(-1, [(8.2, 12.2, 0, 'rect', 0), (7.0, 14.2, 1, 'goth', 0), (9.4, 11.0, 5, 'arch', 0), (7.2, 13.4, 2, 'rect', SG), (6.4, 10.8, 3, 'rect', 0), (8.4, 13.2, 6, 'goth', 0), (7, 11.6, 4, 'rect', 0), (9, 12.8, 0, 'arch', 0), (9, 11.4, 1, 'rect', 0)], -W2)
bank(1, [(6.6, 13.0, 4, 'rect', 0), (8.6, 11.4, 3, 'arch', 0), (9.4, 13.6, 2, 'goth', 0), (6.8, 12., 1, 'rect', SG), (8.2, 13.8, 0, 'arch', 0), (6.6, 11.2, 5, 'rect', 0), (8.2, 12.8, 6, 'rect', 0), (8, 11.8, 2, 'rect', 0), (9, 13.2, 3, 'rect', 0)], W2)
for s in (-1, 1): # walls along the side canal, seen through the gap
    for i, (y0, m) in enumerate(((YC-SG/2-7.2, 4), (YC+SG/2+.1, 3))): M4 = Matrix.Translation((s*(W2+13), YC+(SG/2+.12)*(1 if i else -1), 0)) @ Matrix.Rotation(math.pi/2*(-1 if i else 1), 4, 'Z'); g = Geo(); g.box((-4, -6, 0), (0, 6, 12), M4); g.mesh('sw', [WALLS[m]], True); [GP[R.choice((0, 1, 5, 12, 12))].box((0, y, z), (.02, y+.9, z+1.4), M4) for y in (-5, -2, 1, 4) for z in (4, 7.4)]
# campanile and skyline beyond
M4 = Matrix.Translation((3.2, 92, 0)); g = Geo(); g.box((-2.6, -2.6, 0), (2.6, 2.6, 26), M4); cut = Geo(); [cut.prism([(a+q, 21+b) for a, b in arch(1.1, 3.2, 8)], -5, 5, M4 @ Matrix.Rotation(r, 4, 'Z')) for q in (-1.25, 1.25) for r in (0, math.pi/2)]; o = g.mesh('camp', [WALLS[7]], True); boolean(o, cut.mesh('c', [STONE], True)); det.box((-2.9, -2.9, 25.8), (2.9, 2.9, 26.5), M4, 0); roofs.poly([(-2.6, -2.6, 26.5), (2.6, -2.6, 26.5), (2.6, 2.6, 26.5), (-2.6, 2.6, 26.5), (0, 0, 33.5)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], M4); bulb(M4 @ Vector((0, -1, 22)), 2, 500)
for i in range(7): x = -16+i*5.6; building(x, 74+R.uniform(-3, 3), 7, -1, R.uniform(9, 13), WALLS[i % 7], 'rect', False, -math.pi/2)
# ---------------- stone bridge
YB = 35.; XB = .30; BW = 4.9; g = Geo(); nA = 30; hA = 2.75; th = lambda x: 3.35-.95*(abs(x)/BW)**1.7*1.0; Ax = np.linspace(-BW, BW, nA*2+1); ar = [(x, hA*math.sqrt(max(0, 1-(x/3.95)**2)) if abs(x) < 3.95 else 0) for x in Ax]
for yy in (-1.25, 1.25): g.poly([(x, yy, z) for x, z in ar]+[(x, yy, th(x)) for x in Ax], [(i, i+1, len(Ax)+i+1, len(Ax)+i) for i in range(len(Ax)-1)])
g.poly([(x, -1.25, z) for x, z in ar]+[(x, 1.25, z) for x, z in ar], [(i, len(Ax)+i, len(Ax)+i+1, i+1) for i in range(len(Ax)-1)]); g.poly([(x, -1.25, th(x)) for x in Ax]+[(x, 1.25, th(x)) for x in Ax], [(i, i+1, len(Ax)+i+1, len(Ax)+i) for i in range(len(Ax)-1)]); MB = Matrix.Translation((XB, YB, 0)); o = g.mesh('bridge', [WALLS[7]], True); o.matrix_world = MB
vs = [math.atan2(z, x) for x, z in ar]; 
for i in range(26): # voussoirs around the arch
    a0, a1 = math.pi*i/26, math.pi*(i+1)/26-.012; q = lambda a, k: ((3.95+k)*math.cos(a), (hA+k)*math.sin(a)); det.poly([(*(lambda t: (t[0], -1.31, t[1]))(q(a, k)),) for a, k in ((a0, 0), (a1, 0), (a1, .42), (a0, .42))]+[(*(lambda t: (t[0], -1.2, t[1]))(q(a, k)),) for a, k in ((a0, 0), (a1, 0), (a1, .42), (a0, .42))], [(0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], MB, 0)
for s in (-1.18, 1.18):
    for i in range(nA*2): x0, x1 = Ax[i], Ax[i+1]; det.poly([(x0, s-.11, th(x0)+.88), (x1, s-.11, th(x1)+.88), (x1, s+.11, th(x1)+.88), (x0, s+.11, th(x0)+.88), (x0, s-.11, th(x0)+1.02), (x1, s-.11, th(x1)+1.02), (x1, s+.11, th(x1)+1.02), (x0, s+.11, th(x0)+1.02)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6)], MB, 0); det.poly([(x0, s-.09, th(x0)), (x1, s-.09, th(x1)), (x1, s-.09, th(x1)+.12), (x0, s-.09, th(x0)+.12)], [(0, 1, 2, 3)], MB, 0)
    for i in range(38): x = -BW+.15+i*(2*BW-.3)/37; det.lathe([(.06, .1), (.032, .2), (.068, .42), (.038, .64), (.06, .8), (.06, .9)], MB @ Matrix.Translation((x, s, th(x))), 0, 10)
    for x in (-BW+.05, -2.2, 2.2, BW-.05): det.box((x-.16, s-.16, th(x)), (x+.16, s+.16, th(x)+1.12), MB, 0)
for x in (-2.2, 2.2): c = MB @ Matrix.Translation((x, -1.18, th(x)+1.1)); det.tube([(0, 0, 0), (0, 0, 1.3)], .035, 8, 5, c); lantern(c @ Matrix.Translation((0, 0, 1.45)) @ Matrix.Rotation(-math.pi/2, 4, 'Z'), 1, 44, .02)
# ---------------- mooring poles
def pole(x, y, h, stripe, lean=(0, 0)):
    n = 30; pts = [(x+lean[0]*z, y+lean[1]*z, z) for z in np.linspace(0, h, n)]; (SP if stripe else PO).tube(pts, [.11*(1-.18*i/n) for i in range(n)], 14)
    if stripe: PO.lathe([(.10, h-.02), (.125, h+.02), (.12, h+.12), (.05, h+.17), (.07, h+.25), (0, h+.32)], Matrix.Translation((x+lean[0]*h, y+lean[1]*h, 0)), 0, 14)
SP = Geo(); PO = Geo(); POLES = [(3.75, 7.7, 2.5, 0, (.02, -.02)), (2.32, 8.7, 2.9, 1, (-.015, .02)), (4.0, 12.4, 2.4, 0, (.01, 0)), (-1.75, 20.6, 2.7, 1, (.02, .01)), (-3.7, 9.3, 2.9, 1, (-.02, 0)), (-3.98, 14.2, 2.3, 0, (.01, .02)), (2.3, 19.4, 2.6, 0, (.0, .02)), (-3.4, 27.5, 2.6, 1, (.01, 0)), (3.6, 28.5, 2.5, 0, (-.02, 0))]
for p in POLES: pole(*p)
wet = lambda m, c: m.mix(c, (.012, .018, .010), m.ramp(m.add('SeparateXYZ', {0: m.coord('World')}).outputs[2], [(.35, 1.), (.62, 0.)]))
sp = M('stripe'); p = sp.coord('World'); s = sp.add('SeparateXYZ', {0: p}); 
TW = sp.math('SINE', sp.math('ADD', sp.math('MULTIPLY', s.outputs[2], 9.5), sp.math('MULTIPLY', s.outputs[0], 14.))); c = sp.mix((.07, .10, .17), (.62, .58, .50), sp.ramp(TW, [(.47, 0.), (.53, 1.)])); c = sp.mix(c, sp.ramp(sp.noise(p, 5, 7, .7), [(.35, .5), (.6, 1.)]), .9, 'MULTIPLY'); sp.set(Base_Color=wet(sp, c), Roughness=.6); SP.mesh('striped', [sp]); po = pbr('polew', f'{T}/wood_peeling_paint_weathered', 1.2, (.55, .42, .32), .02, sat=.3); po.set(Base_Color=wet(po, po.col), Roughness=.8); PO.mesh('poles', [po])
# flowers in window boxes
if FLOW:
    P = []; C = []
    for f in FLOW: det.box((f.x-.13, f.y-.42, f.z-.02), (f.x+.13, f.y+.42, f.z+.16), None, 4); m = 420; q = np.array(f)+npr.normal(size=(m, 3))*np.array([.10, .24, .10])+np.array([0, 0, .22])-np.array([0, 0, .5])*(npr.random((m, 1))**4); P.append(q); red = npr.random(m) < .38; C.append(np.where(red[:, None], np.array([.55, .03, .06] if R.random() < .6 else [.6, .2, .35]), np.array([.045, .09, .025]))*npr.uniform(.6, 1.4, (m, 1)))
    P = np.concatenate(P); C = np.concatenate(C); m = len(P); a = npr.normal(size=(m, 3)); a /= np.linalg.norm(a, axis=1)[:, None]; b = np.cross(a, npr.normal(size=(m, 3))); b /= np.linalg.norm(b, axis=1)[:, None]; k = .034; fm = M('flow'); fm.set(Base_Color=fm.attr('col'), Roughness=.7); mesh('flow', np.stack([P-a*k, P-b*k*.7, P+a*k, P+b*k*.7], 1).reshape(-1, 3), np.arange(4*m).reshape(-1, 4), fm, col=np.repeat(C, 4, 0))
det.mesh('details', DM); roofs.mesh('roofs', [TILE], True); [g_.mesh('panes', [m_], True) for g_, m_ in zip(GP, GL) if g_.v]; LGM = []
for g_ in range(3): m = GLASSL.m.copy(); LG[g_].mesh('lg', [m], True) if LG[g_].v else None; LGM.append(next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'])
print('lamps', [len(l) for l in LAMPS], flush=True)
# ---------------- gondolas
LAQ = M('laq'); n = LAQ.noise(LAQ.coord(), 3, 5); LAQ.set(Base_Color=(.008, .008, .010), Roughness=LAQ.ramp(n, [(.3, .14), (.7, .30)])); STEEL = M('steel'); STEEL.set(Base_Color=(.62, .62, .64), Roughness=.25, Metallic=1.); RED_ = M('red'); RED_.set(Base_Color=(.22, .012, .018), Roughness=.75, Normal=RED_.bump(RED_.noise(RED_.coord(), 9, 4), .02, .6)); GOLD = M('gold'); GOLD.set(Base_Color=(.75, .48, .16), Roughness=.3, Metallic=1.); OAK = M('oak'); OAK.set(Base_Color=(.30, .17, .08), Roughness=.5); TARP = M('tarp'); q = TARP.noise(TARP.scale(TARP.coord(), (1, 3.5, 1)), 1.6, 5); TARP.set(Base_Color=(.018, .055, .16), Roughness=.6, Normal=TARP.bump(q, .12, 1.)); GM = [LAQ, STEEL, RED_, GOLD, OAK, TARP]
SKIN = M('skin'); SKIN.set(Base_Color=(.52, .30, .20), Roughness=.55); STR = M('str'); z = STR.add('SeparateXYZ', {0: STR.attr('rest')}).outputs[2]; STR.set(Base_Color=STR.mix((.72, .70, .66), (.02, .035, .09), STR.ramp(STR.math('FRACT', STR.math('MULTIPLY', z, 13.)), [(.48, 0.), (.52, 1.)])), Roughness=.8); TROU = M('trou'); TROU.set(Base_Color=(.012, .013, .018), Roughness=.8); STRAW = M('straw'); STRAW.set(Base_Color=(.62, .47, .24), Roughness=.7)
def gondola(cover):
    """bow at +x. length 10.8 m, water at z=0"""
    g = Geo(); n = 64; m = 14; L = 10.8; hw = lambda u: .70*max(0, math.sin(math.pi*min(1, max(0, .03+.94*u))))**.72; sh = lambda u: .42+1.02*abs(2*u-1.04)**3.1+(.25*max(0, (u-.90)/.1)**1.5); bt = lambda u: -.16+1.02*abs(2*u-1.04)**3.6*1.0; X = lambda u: (u-.5)*L; V = []
    for i in range(n+1):
        u = i/n
        for j in range(m+1): t = j/m*2-1; b = hw(u); y = b*math.copysign(abs(t)**.72, t); z = bt(u)+(sh(u)-bt(u))*abs(t)**2.7; V.append((X(u), y*(1-.07*(1-abs(t))), z))
    g.poly(V, [(i*(m+1)+j, (i+1)*(m+1)+j, (i+1)*(m+1)+j+1, i*(m+1)+j+1) for i in range(n) for j in range(m)], None, 0, True)
    def strip(u0, u1, f, mi, k=40, w=1., nn=8): # deck-like surface between the gunwales, crowned
        P = []; 
        for i in range(k+1):
            u = u0+(u1-u0)*i/k
            for j in range(nn+1): t = j/nn*2-1; P.append((X(u), hw(u)*w*t, sh(u)+f*(1-t*t)))
        g.poly(P, [(i*(nn+1)+j, (i+1)*(nn+1)+j, (i+1)*(nn+1)+j+1, i*(nn+1)+j+1) for i in range(k) for j in range(nn)], None, mi, True)
    strip(.012, .30, .07, 0); strip(.70, .988, .08, 0)
    if cover: strip(.29, .71, .30, 5, 40, 1.04)
    else:
        P = []; 
        for i in range(31): u = .30+.40*i/30; b = hw(u)*.93; P += [(X(u), -b, sh(u)), (X(u), -b*.85, .02), (X(u), b*.85, .02), (X(u), b, sh(u))]
        g.poly(P, [(i*4+j, (i+1)*4+j, (i+1)*4+j+1, i*4+j+1) for i in range(30) for j in range(3)], None, 0); g.box((-1.1, -.52, .30), (-.55, .52, .46), None, 2); g.box((-1.28, -.54, .30), (-1.08, .54, 1.02), None, 2); g.lathe([(.0, 0), (.30, 0), (.42, .12), (.46, .34), (.40, .36), (0, .36)], Matrix.Translation((-1.2, 0, .94)) @ Matrix.Rotation(math.pi/2, 4, 'Y') @ Matrix.Rotation(math.pi/2, 4, 'Z'), 3, 20) if False else None
        for s in (-1, 1): g.box((.25, s*.36-.16, .30), (.75, s*.36+.16, .44), None, 2)
        g.tube([(-1.18, -.54, 1.02), (-1.18, -.3, 1.16), (-1.18, 0, 1.22), (-1.18, .3, 1.16), (-1.18, .54, 1.02)], .028, 8, 3)
    for s in (-1, 1): g.tube([(X(u), s*hw(u)*1.01, sh(u)+.012) for u in np.linspace(.015, .985, 60)], .024, 6, 0); g.tube([(X(u), s*hw(u)*1.03, sh(u)-.09) for u in np.linspace(.08, .92, 50)], .009, 5, 3)
    # ferro: steel blade with six teeth
    xb = X(1)-.02; zb = sh(1)-.02; pf = [(xb-.05, zb-.75), (xb+.02, zb-.2), (xb+.04, zb+.15), (xb+.0, zb+.42), (xb+.10, zb+.62), (xb+.34, zb+.66), (xb+.36, zb+.50), (xb+.20, zb+.36), (xb+.17, zb+.10), (xb+.14, zb-.2), (xb+.06, zb-.75)]; k = len(pf); g.poly([(x, -.012, z) for x, z in pf]+[(x, .012, z) for x, z in pf], [tuple(range(k)), tuple(range(k, 2*k))[::-1]]+[(i, k+i, k+(i+1) % k, (i+1) % k) for i in range(k)], None, 1)
    for i in range(6): g.box((xb+.15, -.011, zb+.26-i*.085), (xb+.40-.008*i, .011, zb+.31-i*.085), None, 1)
    g.box((xb-.16, -.011, zb+.02), (xb+.02, .011, zb+.07), None, 1); g.tube([(X(0)+.02, 0, sh(0)-.1), (X(0)-.05, 0, sh(0)+.18), (X(0)+.05, 0, sh(0)+.32), (X(0)+.16, 0, sh(0)+.26)], [.035, .03, .025, .01], 8, 1)
    us = .235; FO = Vector((X(us)+.32, -hw(us+.03)-.02, sh(us+.03))); g.tube([FO, FO+Vector((.02, -.02, .22)), FO+Vector((.10, -.05, .38)), FO+Vector((.04, -.07, .50)), FO+Vector((-.05, -.05, .56))], [.055, .05, .055, .045, .03], 8, 4); return g, FO, Vector((X(us)-.25, .05, sh(us)+.07))
def person(g, foot, ph, MI):
    """gondolier rowing, facing the bow (+x), leaning into the stroke. returns hand positions"""
    lean = .30*math.sin(ph); hip = foot+Vector((.02+.10*math.sin(ph), 0, .90-.03*abs(math.sin(ph)))); ch = hip+Vector((.17+lean*.62, -.03, .46-.07*max(0, lean))); hd = ch+Vector((.09+lean*.16, 0, .30))
    for s, dx in ((-1, .24), (1, -.26)): kn = (foot+hip)/2+Vector((dx*.72+.07*math.sin(ph), s*.10, 0)); f = foot+Vector((dx, s*.11, .03)); g.tube([hip+Vector((0, s*.09, 0)), kn, f+Vector((0, 0, .06))], [.095, .068, .048], 10, MI['trou']); g.tube([f+Vector((-.06, 0, .01)), f+Vector((.06, 0, .02)), f+Vector((.17, 0, 0))], [.045, .05, .03], 8, MI['trou'])
    b0 = len(g.v); g.tube([hip-Vector((0, 0, .06)), hip+Vector((.01, 0, .06)), hip.lerp(ch, .45), ch-Vector((0, 0, .04)), ch+Vector((.02, 0, .11)), ch+Vector((.045, 0, .16))], [.13, .145, .150, .172, .125, .06], 14, MI['str']); g.tube([ch+Vector((.045, 0, .12)), hd-Vector((.0, 0, .06))], [.055, .055], 8, MI['skin']); g.lathe([(0, -.13), (.06, -.115), (.083, -.05), (.093, .02), (.085, .09), (.05, .125), (0, .135)], Matrix.Translation(hd+Vector((.01, 0, .03))), MI['skin'], 14)
    g.lathe([(0, .19), (.085, .185), (.098, .16), (.104, .085), (.19, .07), (.195, .062), (.10, .055), (0, .055)], Matrix.Translation(hd+Vector((0, 0, .02))) @ Matrix.Rotation(.10, 4, 'Y'), MI['straw'], 20); g.lathe([(.100, .125), (.107, .12), (.108, .088), (.102, .085)], Matrix.Translation(hd+Vector((0, 0, .02))) @ Matrix.Rotation(.10, 4, 'Y'), MI['red'], 20); return ch
def rower(ph):
    g, FO, foot = gondola(False); MI = dict(trou=6, str=7, skin=8, straw=9, red=2); ch = person(g, foot, ph, MI); s = math.sin(ph); c = math.cos(ph)
    pv = FO+Vector((.06, -.07, .36)); ha = ch+Vector((.36+.17*s, -.10, -.06-.05*c)); d = (pv-ha).normalized(); end = pv+d*(2.6); lift = .20*max(0, -c); end = Vector((end.x, end.y-.15, max(-.18, -.18+lift*1.3) if True else 0)); d2 = (end-pv).normalized(); ha = pv-d2*(pv-ha).length; hb = ha+d2*.40
    g.tube([ha-d2*.18, pv, end], [.022, .028, .024], 8, 4); w = d2.cross(Vector((0, 1, 0))).normalized(); a = pv+d2*1.35; g.poly([tuple(a+Vector((0, .012, 0))-w*.05), tuple(end-w*.085), tuple(end+w*.085), tuple(a+w*.05), tuple(a-Vector((0, .012, 0))-w*.05), tuple(end-Vector((0, .012, 0))-w*.085), tuple(end-Vector((0, .012, 0))+w*.085), tuple(a-Vector((0, .012, 0))+w*.05)], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3)], None, 4)
    for hnd, sd in ((ha, 1), (hb, -1)): sh_ = ch+Vector((.02, sd*.17, .05)); el = (sh_+hnd)/2+Vector((-.05, sd*.10, -.12)); g.tube([sh_, sh_.lerp(el, .5), el], [.062, .055, .046], 9, 7); g.tube([el, el.lerp(hnd, .5), hnd], [.043, .038, .032], 9, 8); g.lathe([(0, -.045), (.04, -.02), (.042, .02), (0, .045)], Matrix.Translation(hnd), 8, 8)
    return g
def place(g, M4, name, mats):
    REST = list(g.v); g.v[:] = [(v[0], v[1], max(v[2], -.03)) for v in g.v] # cut flat at the waterline
    o = g.mesh(name, mats, True); a = o.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.array([tuple(v) for v in REST], np.float32).ravel()); o.matrix_world = M4; return o
ALL = GM+[TROU, STR, SKIN, STRAW]; BO = []
for x, y, a, cv in ((2.25, 11.2, -math.pi/2+.035, 1), (2.55, 21.5, -math.pi/2-.03, 1)) if False else ((3.05, 13.4, -math.pi/2+.02, True), (1.45, 14.7, -math.pi/2-.03, False), (-2.9, 15.0, -math.pi/2+.03, True)): BO.append(place(gondola(cv)[0], Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(R.uniform(-.02, .02), 4, 'X'), 'moored', GM))
camera(CAM, CAM+LOOK, HFOV)
wm = M('water'); wm.set(Base_Color=(.006, .016, .018), Roughness=.12, Normal=wm.bump(wm.noise(wm.scale(wm.coord('World'), (1., 1.6, 1)), 2.2, 4), .03, .5)); WATER = mesh('water', [(-40, -30, -.025), (40, -30, -.025), (40, 140, -.025), (-40, 140, -.025)], [(0, 1, 2, 3)], wm); WATER.visible_camera = False # only bounces light and shows in the lacquer
# ---------------- states
def state(which):
    world(sky_grad((.60, .62, .78), (.20, .34, .82), (.012, .018, .024), (.75, .42, .30), (.05, 1, .04), 5.) if which in ('sky', 'all') else None)
    for g in range(3):
        on = which in (f'lamp{g}', 'all')
        for o, e in LAMPS[g]: o.data.energy = e*(1 if which != 'all' else .8); o.hide_render = not on
        LGM[g].default_value = 9. if on else 0
    for g, s, e in PANES: s.default_value = e if which in (f'lamp{g}', 'all') else 0
sc.cycles.max_bounces = 7
if MODE == 'quick':
    state('all'); r = render(OUT+'/quick', 960, 540, 48)['Combined']; save(OUT+'/quick.png', tone(r[:, :, :3]*np.array([.55, .6, .8])*1.3+(1-r[:, :, 3:])*np.array([.10, .16, .34]))); sys.exit()
def mirror():
    WATER.hide_render = True
    c = sc.camera; c.location = (CAM.x, CAM.y, -CAM.z); l = Vector((LOOK.x, LOOK.y, -LOOK.z)); c.rotation_euler = l.to_track_quat('-Z', 'Y').to_euler(); bpy.context.view_layer.update()
def straight(): WATER.hide_render = False; c = sc.camera; c.location = CAM; c.rotation_euler = LOOK.to_track_quat('-Z', 'Y').to_euler(); bpy.context.view_layer.update()
W_, H_, SPP = 1920, 1080, 224
print('BOATS', [[tuple(round(c, 4) for c in project(o.matrix_world @ Vector((x, 0, 0)))) for x in (-5.4, 5.4)] for o in BO], flush=True)
if MODE == 'final':
    res = {}; others = [o for o in sc.collection.objects if o.type == 'MESH' and o not in BO and o != WATER]
    for st in ('sky', 'lamp0', 'lamp1', 'lamp2'):
        state(st); [setattr(o, 'visible_camera', False) for o in BO]; r = render(f'{OUT}/{st}', W_, H_, SPP, passes=st == 'sky'); res[st] = r['Combined'][:, :, :3].astype(np.float16)
        if st == 'sky': res['a'] = r['Combined'][:, :, 3].astype(np.float16); res['z'] = r['Depth'][:, :, 0]
        [setattr(o, 'visible_camera', True) for o in BO]; [setattr(o, 'visible_camera', False) for o in others]; r = render(f'{OUT}/b_{st}', W_, H_, 128); res['b_'+st] = r['Combined'][:, :, :3].astype(np.float16); res['b_a'] = r['Combined'][:, :, 3].astype(np.float16); [setattr(o, 'visible_camera', True) for o in others]
        mirror(); r = render(f'{OUT}/r_{st}', W_//2, H_//2, SPP); res['r_'+st] = r['Combined'][::-1, :, :3].astype(np.float16); res['r_a'] = r['Combined'][::-1, :, 3].astype(np.float16); straight()
    np.savez_compressed(OUT+'/final', **res)
# where mooring poles stand in front of the moored boats
hold = [o for o in sc.collection.objects if o.name.startswith(('striped', 'poles'))]
for o in sc.collection.objects:
    if o.type == 'MESH': o.visible_camera = o in BO or o in hold
for o in hold: o.is_holdout = True
state('sky'); np.save(OUT+'/hold', render(OUT+'/hold', W_, H_, 64)['Combined'][:, :, 3])
# passing gondola crossing at YC, sixteen phases of one stroke, lit by the real surroundings
for o in sc.collection.objects:
    if o.type == 'MESH': o.visible_camera = False
state('all'); X0 = 0.; M4 = Matrix.Translation((X0, YC, 0)); a = project(Vector((X0-5.75, YC, 0))); b = project(Vector((X0+6.1, YC, 0))); t = project(Vector((X0-3, YC, 3.05))); bd = (a.x, min(a.y, b.y)-.004, b.x, t.y); print('SPRITE border', bd, 'zero', project(Vector((X0, YC, 0))), flush=True); fr = []
for i in range(16):
    o = place(rower(i/16*2*math.pi), M4, 'pass', ALL); r = render(f'{OUT}/p', 2560, 1440, 128, border=bd)['Combined']; fr.append(r.astype(np.float16)); bpy.data.objects.remove(o)
np.savez_compressed(OUT+'/pass', f=np.array(fr), bd=np.array(bd)); f0 = np.concatenate([fr[0], fr[4], fr[8], fr[12]], 0).astype(np.float32); save(OUT+'/pass.png', tone(f0[:, :, :3]*3+(1-f0[:, :, 3:])*np.array([.10, .16, .24])))
