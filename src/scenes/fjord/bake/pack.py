# Raw float bakes -> WebP. python pack.py fjord
import sys, os, numpy as np
from PIL import Image
R = 'D:/calm-mode/.dl/raw/'; A = 'D:/calm-mode/assets/'
def raw(n, w, h): return np.fromfile(R + n + '.f32', np.float32).reshape(h, w, 4)[::-1]
def srgb(v): v = np.clip(np.nan_to_num(v), 0, 1); return np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)
def dither(s, k=1.): r = np.random.default_rng(1); return np.clip(s * 255 + .5 + (r.random(s.shape) - .5) * k, 0, 255).astype(np.uint8)
def size(f): print(os.path.basename(f), os.path.getsize(f) >> 10, 'KB')
def col(c, name, q, scale=1., k=1.): f = A + name; Image.fromarray(dither(srgb(c / scale), k)).save(f, quality=q, method=6); size(f)
def dist(d): return np.clip(np.log2(np.maximum(d, 15) / 15) / 11, 0, 1) # 15 m .. 30 km
def masks(ch, name, step, div=1):
    m = np.stack([np.round(c * s) / s for c, s in zip(ch, step)], -1)
    m = np.repeat(m, 3, -1) if m.shape[-1] == 1 else m; im = Image.fromarray((np.clip(m, 0, 1) * 255 + .5).astype(np.uint8))
    if div > 1: im = im.resize((im.width // div, im.height // div), Image.BOX)
    f = A + name; im.save(f, lossless=True, quality=100, method=6); size(f)
if __name__ == '__main__' and sys.argv[1] == 'fjord':
    W, H = 1920, 1080; c, g = raw('fjord.0', W, H), raw('fjord.1', W, H); col(c[..., :3], 'fjord/land.webp', 92)
    d = dist(1000 * g[..., 0] / np.maximum(g[..., 3], 1e-3)); d = np.where(c[..., 3] < .02, np.maximum(dist(9 / np.maximum(.42 - (1 - (np.arange(H)[:, None] + .5) / H), 1e-4) / .6495), 0), d); masks([d], 'fjord/land_d.webp', (255,), 2); masks([g[..., 1], c[..., 3], c[..., 3] * 0], 'fjord/land_g.webp', (31, 31, 1))
    h = round(H * .43); c, g = raw('fjordr.0', W, h), raw('fjordr.1', W, h); im = Image.fromarray(dither(srgb(c[..., :3]))); f = A + 'fjord/mirror.webp'; im.resize((1440, h * 3 // 4), Image.LANCZOS).save(f, quality=84, method=6); size(f)
    masks([dist(1000 * g[..., 0] / np.maximum(g[..., 3], 1e-3)), g[..., 1], g[..., 1] * 0], 'fjord/mirror_g.webp', (127, 31, 1), 2)
def rgba(c, name, q, k=1.): # un-premultiplied colour, spread outwards so that filtering has no dark fringe
    from scipy.ndimage import distance_transform_edt as edt
    a = c[..., 3]; rgb = c[..., :3] / np.maximum(a, 1e-4)[..., None]; i = edt(a < .35, return_distances=False, return_indices=True); rgb = rgb[i[0], i[1]]
    f = A + name; Image.fromarray(np.dstack([dither(srgb(rgb), k), (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)])).save(f, quality=q, method=6, exact=True); size(f)
if __name__ == '__main__' and sys.argv[1] == 'fjord':
    b = np.concatenate([raw('boat', 416, 234), raw('boatr', 416, 234)], 0); rgba(b, 'fjord/boat.webp', 88)
if __name__ == '__main__' and sys.argv[1] == 'alps':
    W, H, h = 1920, 1080, round(1080 * .36)
    def comp(far, near, w, h):
        a, b, g = [raw(far + '.%d' % i, w, h) for i in range(3)]; s, k, x = [raw(near + '.' + n, w, h) for n in ('sun', 'sky', 'aux')]; al = k[..., 3:]; als = s[..., 3:]
        sky = k[..., :3] + a[..., :3] * (1 - al); sun = s[..., :3] + b[..., :3] * (1 - als); cov = al[..., 0] + a[..., 3] * (1 - al[..., 0]); sc = g[..., 1] * (1 - al[..., 0])
        d = np.where(al[..., 0] > .4, 1000 * x[..., 0] / np.maximum(x[..., 3], 1e-3), 1000 * g[..., 0] / np.maximum(g[..., 3], 1e-3)); return sky, sun, cov, sc, d, x[..., 1]
    sky, sun, cov, sc, d, fr = comp('alps', 'alpsn', W, H)
    col(sky, 'alps/sky_lit.webp', 86); col(sun, 'alps/sun_lit.webp', 88, 1.6)
    d = np.where(cov < .02, 34 / np.maximum(.45 - (1 - (np.arange(H)[:, None] + .5) / H), 1e-4) / .61875, d); masks([dist(d)], 'alps/dist.webp', (255,), 2); masks([sc, cov, fr], 'alps/mask.webp', (31, 31, 15))
    sky, sun, cov, sc, d, fr = comp('alpsr', 'alpsnr', W, h)
    for c, n, s in ((sky, 'mirror_sky', 1), (sun, 'mirror_sun', 1.6)): f = A + 'alps/' + n + '.webp'; Image.fromarray(dither(srgb(c / s))).resize((1280, h * 2 // 3), Image.LANCZOS).save(f, quality=80, method=6); size(f)
    masks([dist(d), sc, sc * 0], 'alps/mirror_g.webp', (127, 31, 1), 2)
    c = raw('cow', 1536, 288); rgba(c, 'alps/cow.webp', 86)
if __name__ == '__main__' and sys.argv[1] == 'provence':
    W, H = 1920, 1080; a, b, g = [raw('provf.%d' % i, W, H) for i in range(3)]; s, k, x = [raw('prov.' + n, W, H) for n in ('sun', 'sky', 'aux')]; al = k[..., 3:]; als = s[..., 3:]
    fa = np.clip(1 - al, 0, 1); col(k[..., :3] + a[..., :3] * fa, 'provence/sky_lit.webp', int(sys.argv[2])); col(s[..., :3] + b[..., :3] * np.clip(1 - als, 0, 1), 'provence/sun_lit.webp', int(sys.argv[3]), 2.)
    sc = np.clip(1 - a[..., 3] + g[..., 1], 0, 1) * fa[..., 0]; d = np.where(al[..., 0] > .4, 1000 * x[..., 0] / np.maximum(x[..., 3], 1e-3), 1000 * g[..., 0] / np.maximum(g[..., 3], 1e-3)); d = np.where(sc > .9, 30000, d)
    d = np.clip(np.log2(np.maximum(d, 2) / 2) / 14, 0, 1); from scipy.ndimage import gaussian_filter; sw = gaussian_filter(np.clip(x[..., 1], 0, 1), 1.5) # 2 m .. 32 km
    m = np.stack([d, np.round(sw * 14) / 14, d * 0], -1); im = Image.fromarray((m * 255 + .5).astype(np.uint8)).resize((480, 270), Image.BOX); im.save(A + 'provence/dist.webp', lossless=True, quality=100, method=6); size(A + 'provence/dist.webp'); masks([sc], 'provence/mask.webp', (31,))
if __name__ == '__main__' and sys.argv[1] == 'bali':
    W, H = 1920, 1080; s, k, x, m = [raw(n, W, H) for n in ('bali.sun', 'bali.sky', 'bali.aux', 'balim.sky')]; ps, pk = raw('balip.sun', W, H), raw('balip.sky', W, H); al = k[..., 3]; v = 1 - (np.arange(H)[:, None] + .5) / H
    col(s[..., :3] + k[..., :3], 'bali/land.webp', int(sys.argv[2]), 1.4); from scipy.ndimage import distance_transform_edt as edt
    pm = m[..., 0]; i = edt(pm < .5, return_distances=False, return_indices=True); thr = (m[..., 1] / np.maximum(pm, 1e-3))[i[0], i[1]]; oc = (m[..., 2] / np.maximum(pm, 1e-3))[i[0], i[1]]; print('paddy top v', v[(pm > .5).any(1)].max(), 'crest v', v[(al < .5).any(1)].min(), 'share', pm.mean())
    lo = v < .668; masks([np.where(lo, pm, 1 - al), np.where(lo, thr, 0), np.where(lo, oc, 0)], 'bali/mask.webp', (15, 15, 7))
    d = np.where(al > .4, 1000 * x[..., 0] / np.maximum(x[..., 3], 1e-3), 4000); rx = ((np.arange(W) + .5) / W - .5)[None] * 1.1; ry = (v - .66) * .61875; z = d / np.sqrt(1 + rx * rx + ry * ry); y = np.where(d < 420, 36 + ry * z, 40)
    from scipy.ndimage import gaussian_filter as gf; z = np.minimum(z, 420); f = np.stack([gf(np.clip(np.log2(np.maximum(z, 8) / 8) / 9, 0, 1), 14), gf(np.clip(y / 48, 0, 1), 16), z * 0], -1); im = Image.fromarray((f * 255 + .5).astype(np.uint8)).resize((480, 270), Image.BOX); im.save(A + 'bali/dist.webp', lossless=True, quality=100, method=6); size(A + 'bali/dist.webp')
    e = np.clip(x[..., 1] / np.maximum(x[..., 3], 1e-3), 0, 1); Image.fromarray((e * 255).astype(np.uint8)).resize((1280, 720), Image.LANCZOS).save(A + 'bali/wet.webp', quality=60, method=6); size(A + 'bali/wet.webp')
    p = np.dstack([ps[..., :3] + pk[..., :3], pk[..., 3]]); ys, xs = np.where(p[..., 3] > .02); rt = xs > W * .6; 
    for n, q in (('palm_a', ~rt), ('palm_b', rt)): a, b, c, d2 = [int(z) for z in (xs[q].min(), xs[q].max() + 1, ys[q].min(), ys[q].max() + 1)]; a = max(a - 12, 0); b = min(b + 12, W); c = max(c - 12, 0); d2 = min(d2 + 12, H); print(n, 'box uv', [round(z, 5) for z in (a / W, 1 - d2 / H, b / W, 1 - c / H)]); rgba(p[c:d2, a:b], 'bali/' + n + '.webp', 82)
    rgba(raw('egret', 1536, 384), 'bali/egret.webp', 84, .5)
