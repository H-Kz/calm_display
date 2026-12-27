import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from common import *
OUT=os.path.dirname(__file__).replace('\\','/')+'/astro/'; os.makedirs(OUT,exist_ok=True)
reset(); s=setup(320,320,128); s.render.film_transparent=True
def cap(bm,p0,p1,r0,r1,n=9):
    p0,p1=Vector(p0),Vector(p1)
    for i in range(n): t=i/(n-1); bmesh.ops.create_icosphere(bm,subdivisions=3,radius=r0+(r1-r0)*t+.006*math.sin(t*26),matrix=Matrix.Translation(p0.lerp(p1,t)))
def ob(name,fn,mat,vox=.012,it=4,noise=0):
    bm=bmesh.new(); fn(bm); me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=vox; m.use_smooth_shade=True; k=o.modifiers.new('s','SMOOTH'); k.iterations=it
    o.data.materials.append(mat); return o
def fabric():
    n=N('suit'); co=n.coord('Object'); f=n.noise(7,6,co,.62); f2=n.noise(26,5,co); h=n.math('ADD',f,n.math('MULTIPLY',f2,.3)); c=n.mix(n.ramp(f,.3,.7),(.62,.61,.585),(.78,.775,.76)); return n.done(n.bsdf(c,.85,h,.9,.055,.2))
def plain(col,r,m=0.): n=N('p'); b=n.n('BsdfPrincipled'); b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=m; return n.done(b.outputs[0])
suit=fabric(); hard=plain((.72,.71,.69),.45); grey=plain((.16,.16,.17),.6); gold=plain((.95,.62,.22),.08,1.)
R=bpy.data.objects.new('root',None); bpy.context.collection.objects.link(R); L=[]
def body(bm):
    cap(bm,(0,0,.10),(0,-.01,.42),.185,.215); cap(bm,(-.17,0,.47),(.17,0,.47),.12,.12,5); cap(bm,(0,0,.02),(0,0,.1),.18,.185,3)
    for sd in (1,-1):
        sh=(sd*.25,-.01,.46); el=(sd*(.44 if sd>0 else .40),-.12,.26 if sd>0 else .36); wr=(sd*(.34 if sd>0 else .52),-.36,.28 if sd>0 else .52); cap(bm,sh,el,.098,.082); cap(bm,el,wr,.082,.066)
        hp=(sd*.105,0,-.02); kn=(sd*.17,-.20 if sd>0 else -.10,-.36 if sd>0 else -.42); an=(sd*.15,-.02 if sd>0 else .13,-.70 if sd>0 else -.76); cap(bm,hp,kn,.118,.098); cap(bm,kn,an,.098,.082)
def ext(bm):
    for sd in (1,-1):
        an=Vector((sd*.15,-.02 if sd>0 else .13,-.76 if sd>0 else -.82)); cap(bm,an,an+Vector((0,-.13,-.045)),.078,.062,5)
def glove(bm):
    for sd in (1,-1):
        w=Vector((sd*(.34 if sd>0 else .52),-.40,.29 if sd>0 else .56)); cap(bm,w,w+Vector((sd*-.01,-.07,.02)),.056,.045,4)
        for k in range(3): cap(bm,w+Vector((.03*(k-1),-.07,.02)),w+Vector((.036*(k-1),-.13,-.01)),.018,.015,4)
        cap(bm,w+Vector((-sd*.03,-.03,.03)),w+Vector((-sd*.07,-.08,.05)),.018,.015,4)
def box(bm,c,sz): bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Translation(c)@Matrix.Diagonal((*sz,1)))
def pack(bm): box(bm,(0,.29,.36),(.46,.22,.66)); box(bm,(0,.27,.74),(.34,.16,.16)); box(bm,(0,.28,.0),(.40,.18,.12))
L+=[ob('b',body,suit),ob('e',ext,grey),ob('g',glove,plain((.6,.59,.57),.8),.007,3),ob('k',pack,hard,.014,6)]
L.append(ob('c',lambda bm:(box(bm,(0,-.24,.36),(.24,.11,.15)),),hard,.01,3)); 
L.append(ob('h',lambda bm:bmesh.ops.create_icosphere(bm,subdivisions=5,radius=.175,matrix=Matrix.Translation((0,-.02,.70))),hard,.01,1))
L.append(ob('v',lambda bm:bmesh.ops.create_icosphere(bm,subdivisions=5,radius=.158,matrix=Matrix.Translation((0,-.050,.705))),gold,.006,1))
for o in L: o.parent=R
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); s.camera=co; cam.type='ORTHO'; cam.ortho_scale=2.15; co.location=(0,-6,0); co.rotation_euler=(math.pi/2,0,0)
l=bpy.data.lights.new('s','SUN'); l.energy=5; l.angle=.01; l.color=(1,.95,.88); so=bpy.data.objects.new('s',l); bpy.context.collection.objects.link(so); so.rotation_euler=Vector((-1,.42,-.30)).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; T=w.node_tree; bg=T.nodes['Background']; tc=T.nodes.new('ShaderNodeTexCoord'); sx=T.nodes.new('ShaderNodeSeparateXYZ'); T.links.new(tc.outputs['Generated'],sx.inputs[0]); mr=T.nodes.new('ShaderNodeMapRange'); T.links.new(sx.outputs[2],mr.inputs[0]); mr.inputs[1].default_value=-.05; mr.inputs[2].default_value=-.6; mr.inputs[3].default_value=0; mr.inputs[4].default_value=.42; T.links.new(mr.outputs[0],bg.inputs[1]); bg.inputs[0].default_value=(.55,.68,.92,1)
N_=16
for i in range(N_):
    t=i/(N_-1); R.rotation_euler=(math.radians(-14+34*t),math.radians(16),math.radians(-52+118*t)); render(OUT+'%02d.exr'%i)
