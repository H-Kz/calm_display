import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from cat import *
a=args(); only=[int(x) for x in a[0].split(',')] if a else None; OUT=os.path.dirname(__file__).replace('\\','/')+'/catf2/'; os.makedirs(OUT,exist_ok=True)
NW=24; seq=[dict(phase=i/NW,stride=.10) for i in range(NW)]
KEY=((0,0,.0),(.4,0,.1),(.8,.08,.15),(1,.26,.2),(1,.48,.3),(1,.70,.5),(1,.88,.8),(1,1.,1.)); NL=25
for j in range(NL):
    u=j/(NL-1)*7; q=min(6,int(u)); w=u-q; c,k,h=[KEY[q][m]*(1-w)+KEY[q+1][m]*w for m in range(3)]; seq.append(dict(phase=None,crouch=c,curl=k,head=h))
reset(); s=setup(1920,1080,96); s.render.film_transparent=True; M=furmat()
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); s.camera=co; co.location=(0,-3.8,1.0); co.rotation_euler=(Vector((0,0,.33))-co.location).to_track_quat('-Z','Y').to_euler(); cam.lens=36/(2*math.tan(math.radians(39)/2))
def pt(p,r,e,c):
    l=bpy.data.lights.new('p','POINT'); l.energy=e; l.shadow_soft_size=r; l.color=c; o=bpy.data.objects.new('p',l); bpy.context.collection.objects.link(o); o.location=p; o.visible_camera=False
warm=(1,.50,.18); P=(-.12,-1.02)
pt((-.05,-.1,.40),.16,60,warm); pt((0,0,.7),.14,46,warm); pt((0,-.12,.13),.25,16,(1,.33,.07)); pt((-.9,-2.9,1.1),.5,20,(1,.66,.42))
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(.50,.45,.50,1); b.inputs[1].default_value=.09
g=N('g'); GM=g.done(g.bsdf((.12,.09,.07),.9)); bpy.ops.mesh.primitive_plane_add(size=14); gp=bpy.context.object; gp.data.materials.append(GM); gp.is_holdout=False; gp.visible_camera=False
s.render.use_border=True; s.render.use_crop_to_border=True; s.render.border_min_x=.27; s.render.border_max_x=.67; s.render.border_min_y=.0; s.render.border_max_y=.40
s.cycles.use_adaptive_sampling=False
o=None
for i,p in enumerate(seq):
    if only and i not in only: continue
    if o:
        for q in parts: bpy.data.objects.remove(q,do_unlink=True)
        bpy.data.objects.remove(o,do_unlink=True)
    c=Cat(); B=c.build(**p); o=cat_object(B,c.head,name='cat%d'%i); o.data.materials.append(M); paint(o,c,B); sys.modules['cat'].FUR=(c.T,B); fur(o,M); parts=face(o,c,p.get('head',0)>.85)
    k=p.get('curl',0); o.location=(P[0],P[1]+.20*k,0); o.rotation_euler=(0,0,math.pi+math.radians(6)+0*k); o.scale=(.92,)*3
    render(OUT+'%02d.exr'%i); print('CAT',i,flush=True)
