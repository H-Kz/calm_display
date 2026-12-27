# rare actor: small sloop, lit from the right-rear like the scene; output premultiplied-free PNG with alpha
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cyc import *
OUT = ROOT+'/.dl/santorini/out'; reset(); g = Geo(); n = 40; m = 12; V = []
for i in range(n+1):
    u = i/n; x = -5+10.5*u; b = 1.45*max(0, math.sin(math.pi*min(1, .22+u*.80)))**.8*(1-u**6*.98); sheer = .95+.45*(2*u-.9)**2; dep = .55*math.sin(math.pi*min(1, .1+u*.92))**.7
    for j in range(m+1): a = math.pi*j/m; V.append((x+(.35 if u > .9 else 0)*(abs(math.cos(a)))*(u-.9)*10, -b*math.cos(a)*(abs(math.cos(a))**-.35 if abs(math.cos(a)) > .05 else 0), sheer-(sheer+dep)*math.sin(a)**.75))
F = [(i*(m+1)+j, i*(m+1)+j+1, (i+1)*(m+1)+j+1, (i+1)*(m+1)+j) for i in range(n) for j in range(m)]
white = M('hull'); white.set(Base_Color=(.82, .80, .76), Roughness=.3); wood = M('deck'); wood.set(Base_Color=(.33, .17, .08), Roughness=.5); alu = M('alu'); alu.set(Base_Color=(.6, .6, .6), Roughness=.35, Metallic=.8); navy = M('navy'); navy.set(Base_Color=(.02, .04, .12), Roughness=.35)
mesh('hull', V, F, white, smooth=True); D = [(*V[i*(m+1)][:2], V[i*(m+1)][2]-.12) for i in range(n+1)]+[(*V[i*(m+1)+m][:2], V[i*(m+1)+m][2]-.12) for i in range(n+1)]; mesh('deck', D, [(i, i+1, n+2+i, n+1+i) for i in range(n)], wood)
g.box((-1.2, -.7, .9), (2.0, .7, 1.45), None, 0); g.box((-1.0, -.72, 1.12), (1.8, .72, 1.3), None, 2); g.tube([(1.0, 0, .8), (1.0, 0, 13.4)], .075, 8, 1); g.tube([(1, 0, 2.1), (-3.9, .5, 2.0)], .06, 8, 1); g.tube([(1, 0, 13.3), (5.6, 0, 1.4)], .015, 5, 1); g.tube([(1, 0, 13.3), (-4.9, 0, 1.4)], .015, 5, 1)
g.tube([(-3.4, .5, .9), (-3.35, .5, 1.5), (-3.3, .48, 1.95)], [.2, .24, .12], 8, 2); g.tube([(-3.3, .48, 1.95), (-3.28, .48, 2.2)], [.1, .1], 8, 3)
g.mesh('parts', [white, alu, navy, wood], True)
sail = M('sail'); c = sail.mix((.80, .77, .70), (.70, .66, .58), sail.noise(sail.scale(sail.coord(), (.3, 1, 2.2)), 1.5, 3)); d = sail.add('BsdfDiffuse', {'Color': c}); t = sail.add('BsdfTranslucent', {'Color': c}); sail.l.new(sail.add('MixShader', {0: .45, 1: d, 2: t}).outputs[0], sail.o.inputs[0])
def sailm(tack, head, clew, belly, name):
    T, H, C = map(Vector, (tack, head, clew)); V = []; N = 24
    for i in range(N+1):
        v = i/N; a = T.lerp(H, v); b = C.lerp(H, v)+Vector((-.75*math.sin(math.pi*v)*(1 if name == 'main' else .15), 0, 0))
        for j in range(N+1): u = j/N; p = a.lerp(b, u); p.y += belly*math.sin(math.pi*u**.8)*(math.sin(math.pi*min(1, v*.85+.15)))*1.2; V.append(p)
    mesh(name, [tuple(p) for p in V], [(i*(N+1)+j, i*(N+1)+j+1, (i+1)*(N+1)+j+1, (i+1)*(N+1)+j) for i in range(N) for j in range(N)], sail, smooth=True)
sailm((.9, 0, 2.2), (.95, 0, 13.0), (-3.8, .5, 2.1), .55, 'main'); sailm((5.5, 0, 1.6), (1.1, 0, 12.6), (.2, .75, 1.9), .7, 'jib')
camera((9, -60, 7), (0, 0, 6.3), 14.5); world(sky_grad((.42, .40, .46), (.17, .26, .5), (.10, .13, .19), (.7, .4, .22), (.75, .75, .08), 3.)); s = light('SUN', (0, 0, 50), 4.2, (1, .60, .30), .02); s.rotation_euler = Vector((-.62, -.75, -.22)).to_track_quat('-Z', 'Y').to_euler()
r = render(OUT+'/boat', 512, 512, 256)['Combined']; a = r[:, :, 3:]; save(OUT+'/boat.png', np.concatenate([srgb(np.clip(r[:, :, :3]/np.maximum(a, 1e-3), 0, 1)), a], -1), enc=False)
