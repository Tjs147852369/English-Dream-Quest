"""Sculpt the collectible dioramas in Blender. Coordinates are Z-up, with the front at negative Y."""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

OUT, WORLD = sys.argv[sys.argv.index('--') + 1:]
OUT = Path(OUT)
OUT.mkdir(parents=True, exist_ok=True)
rng = random.Random(220)

MINT='8dcc9c'; LEAF='529d6e'; LIME='b9d487'; CREAM='ffe0aa'; INK='473851'
CYAN='66c9d9'; FOAM='d6ffff'; PINK='f49cba'; LILAC='b3a0ee'; GOLD='ffc956'; WOOD='a87558'; BLUE='73bdf0'
fixed=[]
moving=[]

def rgb(hex):
    values=[int(hex[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4 for v in values)+(1,)

def clay():
    mat=bpy.data.materials.new('Clay • matte vertex tint')
    mat.use_nodes=True
    n=mat.node_tree.nodes
    p=n.get('Principled BSDF'); p.inputs['Roughness'].default_value=.68
    v=n.new('ShaderNodeVertexColor'); v.layer_name='Clay'
    noise=n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value=68
    bump=n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=.13; bump.inputs['Distance'].default_value=.013
    links=mat.node_tree.links
    links.new(v.outputs['Color'],p.inputs['Base Color'])
    links.new(noise.outputs['Fac'],bump.inputs['Height']);links.new(bump.outputs['Normal'],p.inputs['Normal'])
    return mat

def paint(obj,tint,anim=False):
    colors=obj.data.color_attributes.new(name='Clay',type='BYTE_COLOR',domain='POINT')
    colors.data.foreach_set('color',[*rgb(tint)]*len(obj.data.vertices))
    for poly in obj.data.polygons: poly.use_smooth=True
    (moving if anim else fixed).append(obj)
    return obj

def mesh(name,verts,faces,tint,anim=False):
    m=bpy.data.meshes.new(name);m.from_pydata(verts,[],faces);m.update()
    obj=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(obj)
    return paint(obj,tint,anim)

def select(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True);bpy.context.view_layer.objects.active=obj

def rounded(name,p,s,tint,bevel=.045,angle=0,anim=False):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p)
    obj=bpy.context.object;obj.name=name;obj.scale=s
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    edge=obj.modifiers.new('Soft clay tooling','BEVEL');edge.width=bevel;edge.segments=2
    bpy.ops.object.modifier_apply(modifier=edge.name)
    normal=obj.modifiers.new('Planar highlights','WEIGHTED_NORMAL')
    bpy.ops.object.modifier_apply(modifier=normal.name)
    obj.rotation_euler.z=angle
    return paint(obj,tint,anim)

def power(x,p):return math.copysign(abs(x)**p,x)

def blob(name,p,s,tint,shape=1,tilt=0,animated=False,detail=12):
    verts=[];faces=[];cols=detail;rows=max(6,detail//2)
    for j in range(rows+1):
        lat=math.pi*(j/rows-.5)
        for i in range(cols):
            a=i/cols*math.tau; w=math.cos(lat)
            ripple=1+(.022 if shape>.9 else .013)*math.cos(3*a+.8)*w
            z=s[2]*power(math.sin(lat),shape)
            x=s[0]*power(w*math.cos(a),shape)*ripple
            y=s[1]*power(w*math.sin(a),shape)*ripple
            verts.append((p[0]+x*math.cos(tilt)+z*math.sin(tilt),p[1]+y,p[2]-x*math.sin(tilt)+z*math.cos(tilt)))
        if j:
            for i in range(cols):
                a=(j-1)*cols+i; b=(j-1)*cols+(i+1)%cols
                faces.append((a,b,b+cols,a+cols))
    return mesh(name,verts,faces,tint,animated)

def sweep(name,points,radii,tint,sides=8,animated=False):
    verts=[];faces=[]
    for i,p in enumerate(points):
        direction=(Vector(points[min(i+1,len(points)-1)])-Vector(points[max(i-1,0)])).normalized()
        helper=Vector((0,1,0)) if abs(direction.y)<.9 else Vector((1,0,0))
        xx=helper.cross(direction).normalized(); yy=direction.cross(xx).normalized()
        for j in range(sides):
            angle=j*math.tau/sides
            verts.append(tuple(Vector(p)+(xx*math.cos(angle)+yy*math.sin(angle))*radii[i]))
        if i:
            for j in range(sides):
                a=(i-1)*sides+j; b=(i-1)*sides+(j+1)%sides
                faces.append((a,b,b+sides,a+sides))
    faces.extend([tuple(range(sides-1,-1,-1)),tuple(range(len(verts)-sides,len(verts)))])
    return mesh(name,verts,faces,tint,animated)

def tier(name,z,r0,r1,depth,tint,seed):
    n=42
    bands=[(z-depth,r0*.88),(z-depth*.89,r0),(z-depth*.56,(r0+r1)/2),(z-depth*.17,r1),(z,r1*.95)]
    verts=[];face=[]
    for k,(level,r) in enumerate(bands):
        for i in range(n):
            a=i/n*math.tau; ripple=math.sin(a*3+seed)*.045+math.cos(a*7+seed)*.023
            verts.append(((r+ripple)*math.cos(a),(r+ripple)*math.sin(a)*.87,level+math.sin(3*a+seed)*(.015+k*.005)))
        if k:
            for i in range(n):
                a=(k-1)*n+i;b=(k-1)*n+(i+1)%n
                face.append((a,b,b+n,a+n))
    face.append(tuple(range((len(bands)-1)*n,len(bands)*n)))
    face.append(tuple(range(n-1,-1,-1)))
    mesh(name,verts,face,tint)

def island(colors):
    tier('Clay bedrock',-.43,.40,.79,.37,colors[0],3.3)
    tier('Soft stratified cliff',-.13,.77,1.04,.38,colors[1],3.3)
    tier('Soft meadow cap',.001,1.00,1.075,.19,colors[2],3.3)
    for i in range(11):
        a=i*.571+.1
        if i%3:
            blob('Weathered strata seam',(.94*math.cos(a),.82*math.sin(a),-.32-rng.random()*.10),
                (.11,.083,.085),colors[rng.randrange(2)],.78,detail=10)

def petals(x,y,z=.023, size=.045, tint=PINK):
    for i in range(5):
        a=i*math.tau/5
        blob('Petal',(x+size*.66*math.cos(a),y+size*.66*math.sin(a),z), (size*.53,size*.52,size*.30),tint,detail=8)
    blob('Pollen',(x,y,z+.012),(size*.34,size*.34,size*.27),GOLD,detail=8)

def grove(x,y,s=1,tint=LEAF):
    sweep('Twisting trunk',[(x,y,0),(x+.032*s,y,.17*s),(x-.019*s,y,.33*s),(x-.045*s,y,.42*s)],
        [.047*s,.046*s,.035*s,.019*s],WOOD)
    for side in [-1,1]:
        sweep('Branches',[(x,y,.19*s),(x+side*.11*s,y,.30*s),(x+side*.14*s,y,.38*s)],[.032*s,.022*s,.012*s],WOOD)
    for dx,dy,z,scale in [(0,0,.45,.18),(-.135,.02,.39,.13),(.13,.027,.40,.14),(.04,.02,.56,.12),(.005,-.087,.44,.12)]:
        blob('Pinched clay foliage',(x+dx*s,y+dy*s,z*s),(scale*s,scale*.92*s,scale*.81*s),tint, .80,detail=11)

def mushroom(x,y,s=.11):
    sweep('Toadstool stalk',[(x,y,0),(x-.02*s,y,s*.8),(x,y,s)],[s*.20,s*.205,s*.15],CREAM)
    blob('Toadstool cap',(x,y,s), (s*.63,s*.61,s*.41),'ec86a4',.76)
    for dx,dy in [(-.2,-.22),(.24,-.14),(0,.215)]:
        blob('Toadstool speckle',(x+dx*s,y+dy*s,s*1.335),(.09*s,.08*s,.022*s),CREAM,detail=8)

def buddy(x,y,s,kind):
    body={'rabbit':'ffe7cd','panda':'f7ead7','fox':'ed9263'}[kind]
    leg=INK if kind=='panda' else body
    blob(kind+' body',(x,y,.125*s),(.097*s,.083*s,.125*s),body,.85)
    for side in [-1,1]:
        blob(kind+' hind paw',(x+side*.072*s,y-.023*s,.038*s),(.058*s,.060*s,.044*s),leg,detail=10)
        blob(kind+' foreleg',(x+side*.043*s,y-.067*s,.09*s),(.033*s,.036*s,.068*s),leg, .82,detail=10)
        ear=.13 if kind=='rabbit' else .058
        earx=x+side*(.047 if kind=='rabbit' else .080)*s
        earz=(.343 if kind=='rabbit' else .305)*s
        blob(kind+' ear',(earx,y+.005*s,earz),(.033*s,.028*s,ear*s),leg,.82,side*.23,detail=10)
        if kind!='panda':
            blob('Ear inset',(earx,y-.023*s,earz+.010*s),(.018*s,.012*s,ear*.74*s),PINK,1,side*.23,detail=8)
    blob(kind+' head',(x,y-.027*s,.238*s),(.113*s,.082*s,.092*s),body,.83,detail=16)
    for side in [-1,1]:
        if kind=='panda':
            blob('Panda eye patch',(x+side*.047*s,y-.099*s,.240*s),(.038*s,.023*s,.044*s),INK,.82,-side*.25,detail=10)
        blob('Glossy cartoon eye',(x+side*.048*s,y-.107*s,.250*s),(.016*s,.012*s,.018*s),INK,detail=10)
        blob('Catchlight',(x+side*.048*s-.004*s,y-.117*s,.255*s),(.006*s,.003*s,.006*s),'ffffff',detail=8)
    blob('Cream muzzle',(x,y-.11*s,.208*s),(.048*s,.024*s,.027*s),CREAM,.88,detail=12)
    blob('Tiny nose',(x,y-.134*s,.220*s),(.021*s,.009*s,.012*s),INK,detail=8)
    if kind=='fox':
        sweep('Curled russet tail',[(x+.02*s,y+.04*s,.069*s),(x+.12*s,y+.06*s,.08*s),(x+.16*s,y+.02*s,.135*s),(x+.145*s,y-.026*s,.185*s)], [s*.025,s*.058,s*.057,s*.023],body,10)
        blob('Fox cream tail tip',(x+.145*s,y-.03*s,.186*s),(.028*s,.030*s,.038*s),CREAM,.86,-.4)
    elif kind=='rabbit':blob('Cotton tail',(x,y+.082*s,.081*s),(.039*s,.038*s,.038*s),'fff2de',detail=8)

def forest():
    island(['6a9b8d','88ad83','aed89a'])
    tier('Waterfall ledge',.27,.21,.33,.32,'83b68f',1.4)
    blob('Lake',(.05,-.25,.015),(.42,.34,.040),CYAN,.92,detail=30)
    blob('Water source',(0,.06,.277),(.253,.236,.027),'86dbe6',.84,detail=22)
    for i in range(9):
        x=(i-4)*.045
        sweep('Water ribbons',[(x,-.123,.276),(x,-.167,.245),(x,-.191,.159),(x,-.214,.061),(x,-.284,.036)],
              [.027,.027,.024,.026,.016],['70cde5','8adfeb','acedef'][i%3],7)
    for i in range(8):
        blob('Foam beads',((i-3.5)*.046,-.29-rng.random()*.035,.041),(.033,.031,.020),FOAM,detail=8)
    for x,y,s,tint in [(-.60,.24,1.19,LEAF),(-.22,.54,.9,LIME),(.55,.28,1.04,LEAF),(.71,.09,.66,'7fb578')]:grove(x,y,s,tint)
    buddy(-.54,-.31,.98,'rabbit');buddy(-.27,-.65,.89,'fox');buddy(.50,-.42,1.02,'panda')
    for x,y,s in [(-.81,-.04,.17),(-.91,.08,.10),(.80,-.16,.13),(.32,.55,.10)]:mushroom(x,y,s)
    for x,y in [(-.65,-.49),(.63,.02),(.16,-.67),(.3,-.51),(-.05,.52),(.71,-.33)]:petals(x,y,tint=CREAM if x>0 else PINK)
    for i in range(11):
        a=i*.45+.17
        blob('Pebbled lake shore',(.05+.43*math.cos(a),-.25+.336*math.sin(a),.025),(.069,.056,.031),['9bbb99','d6d2a8','92aca5'][i%3],.74,detail=8)
    blob('Butterfly body',(.44,.02,.69),(.022,.036,.039),GOLD,animated=True)
    for side in [-1,1]:
        blob('Butterfly wing',(.44+.048*side,.024,.70),(.047,.018,.060),PINK,.78,side*.53,True,10)
    blob('Bluebird breast',(-.56,.22,.82),(.057,.046,.046),BLUE,detail=12)
    blob('Bluebird head',(-.518,.196,.857),(.036,.034,.033),'8dd1f8',detail=10)
    blob('Bluebird beak',(-.507,.162,.851),(.014,.020,.012),GOLD,detail=8)
    for side in [-1,1]:
        blob('Bluebird wing',(-.567,.22+side*.037,.837),(.040,.023,.016),'5697d8', .82,detail=8)

def export_world(name, build):
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    fixed.clear();moving.clear();rng.seed(220)
    build()
    mat=clay()
    for group,label in ((fixed,'Diorama'),(moving,'Animated props')):
        if not group: continue
        bpy.ops.object.select_all(action='DESELECT')
        for obj in group:obj.select_set(True)
        bpy.context.view_layer.objects.active=group[0]
        bpy.ops.object.join()
        obj=bpy.context.object;obj.name=label;obj.data.materials.append(mat)
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',export_animations=False,
                             export_yup=True, export_all_vertex_colors=True)


def gable(name,x,y,z,w,d,h,tint):
    v=[(x+dx*w,y+dy*d,z+height*h) for dy in [-.5,.5] for dx,height in [(-.5,0),(.5,0),(0,1)]]
    o=mesh(name,v,[(0,1,2),(5,4,3),(0,3,4,1),(1,4,5,2),(2,5,3,0)],tint)
    select(o)
    bevel=o.modifiers.new('Rounded roof seams','BEVEL');bevel.width=.026;bevel.segments=2
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    return o

def arch(name,x,y,z,r,h,tint):
    points=[(x-r,y,z),(x-r,y,z+h)]
    points.extend([(x+r*math.cos(a*math.pi/10),y,z+h+r*math.sin(a*math.pi/10)) for a in range(9,-1,-1)])
    points.append((x+r,y,z))
    sweep(name,points,[.017]*len(points),tint)

def house(x,y,s,wall,roof,sign=None):
    rounded('Rounded cottage plaster',(x,y,.219*s),(.44*s,.38*s,.43*s),wall,.052*s)
    gable('Hand-shaped roof',x,y,.40*s,.54*s,.48*s,.19*s,roof)
    if sign:
        rounded('Shop sign',(x,y-.200*s,.355*s),(.21*s,.038*s,.066*s),sign,.020*s)
    rounded('Recessed door',(x+.024*s,y-.199*s,.101*s),(.106*s,.032*s,.193*s),WOOD,.029*s)
    arch('Door frame',x+.024*s,y-.221*s,.028*s,.065*s,.10*s,CREAM)
    for side in [-1,1]:
        rounded('Lit cottage window',(x+side*.139*s,y-.205*s,.235*s),(.065*s,.030*s,.096*s),GOLD,.019*s)
        rounded('Window mullion',(x+side*.139*s,y-.221*s,.235*s),(.010*s,.010*s,.087*s),CREAM,.004*s)
    rounded('Door step',(x+.020*s,y-.254*s,.028*s),(.190*s,.102*s,.053*s),CREAM,.022*s)

def symbol(text,x,y,z,size,tint):
    obj=bpy.data.objects.new('Readable '+text,bpy.data.curves.new('Letter mesh','FONT'))
    bpy.context.collection.objects.link(obj)
    obj.data.body=text;obj.data.align_x='CENTER';obj.data.size=size
    obj.data.extrude=.026;obj.data.bevel_depth=.010;obj.data.bevel_resolution=2
    obj.data.resolution_u=5;obj.rotation_euler.x=math.pi/2;obj.location=(x,y,z)
    select(obj);bpy.ops.object.convert(target='MESH')
    paint(bpy.context.object,tint)

def star(name,x,y,z,s,tint,anim=False):
    points=[]
    for i in range(10):
        a=i*math.pi*.2+math.pi*.5
        r=s*(1 if i%2==0 else .48)
        points.append((x+r*math.cos(a),z+r*math.sin(a)))
    v=[(a,y+d,b) for d in [-s*.17,s*.17] for a,b in points]
    f=[tuple(range(10)),tuple(range(19,9,-1))]+[(i,i+10,(i+1)%10+10,(i+1)%10) for i in range(10)]
    obj=mesh(name,v,f,tint,anim);select(obj)
    b=obj.modifiers.new('Rounded star tips','BEVEL');b.width=s*.10;b.segments=2
    bpy.ops.object.modifier_apply(modifier=b.name)

def strwb(x,y,z,s):
    blob('Heart-shaped strawberry',(x,y,z),(.136*s,.109*s,.150*s),'ee6f82',.79,detail=17)
    for row in range(3):
        for col in range(5):
            a=(col-2)*.44
            xx=x+.106*s*math.sin(a);yy=y-.105*s*math.cos(a)
            blob('Inset strawberry seed',(xx,yy,z+(row-1)*.061*s),(.010*s,.007*s,.014*s),CREAM,detail=7)
    for i in range(5):
        a=i*math.tau/5
        blob('Strawberry calyx',(x+.055*s*math.cos(a),y+.045*s*math.sin(a),z+.125*s),(.054*s,.033*s,.019*s),LEAF,.82,detail=9)

def fruit_world():
    island(['da988a','edb191','f2cf9f'])
    house(.27,.17,1.34,'ffdcb2','ea8390','f8bf5e')
    strwb(.23,.24,.69,1.60)
    for x,y,s in [(-.72,.26,.94),(.72,.35,.80),(-.36,.45,.72)]:
        grove(x,y,s,LIME)
        for j in range(3):blob('Orchard apples',(x+(j-1)*.087,y-.09,.36*s+j*.028),(.039,.031,.041),'ee7f7a',detail=8)
    strwb(-.46,-.32,.152,1.32)
    for x,y,col in [(.27,-.50,'ee737e'),(.54,-.47,'f6a54d')]:
        blob('Full orchard fruit',(x,y,.135),(.157,.141,.147),col,.86,detail=18)
        sweep('Fruit stem',[(x,y,.27),(x+.02,y+.01,.326)],[.017,.012],WOOD)
        blob('Fruit leaf',(x+.057,y,.303),(.077,.038,.021),LEAF,.86,.25)
    for lane in range(3):
        pts=[(-.34+.33*j/11,-.59+lane*.049,.18-.105*math.sin(math.pi*j/11)+lane*.022) for j in range(12)]
        sweep('Banana curve',pts,[.016+.031*math.sin(math.pi*j/11)**.7 for j in range(12)],GOLD,9)
    rounded('Fruit basket',(-.48,-.05,.065),(.29,.22,.13),'b77959',.028)
    for z in [.07,.11]:
        rounded('Basket woven rim',(-.48,-.05,z),(.306,.24,.022),CREAM,.011)
    for i in range(4):strwb(-.56+i*.059,-.056,.147,.36)
    sweep('Striped juice straw',[(.60,.02,.86),(.60,.02,1.),(.698,.02,1.02)],[.017]*3,CREAM)
    blob('Juice jar',(.60,.02,.735),(.083,.077,.140),'f9b249',.60,animated=True)
    for x,y in [(-.64,-.54),(.76,-.17),(.51,.48),(0,-.27)]:petals(x,y,tint='fff2cc')

def cloud(x,y,z,s,tint='ece0ff'):
    for i,(dx,dz,r) in enumerate([(-.43,0,.49),(0,.13,.59),(.46,-.01,.43)]):
        blob('Marshmallow cloud',(x+dx*s,y,z+dz*s),(r*s,r*.78*s,r*.66*s),tint,.86,detail=12)

def roof(x,y,z,s,col):
    pts=[(x,y,z),(x,y,z+.08*s),(x,y,z+.22*s),(x,y,z+.31*s),(x,y,z+.37*s)]
    sweep('Rounded turret roof',pts,[.17*s,.150*s,.10*s,.049*s,.010*s],col,16)
    blob('Turret finial',(x,y,z+.379*s),(.029*s,.029*s,.033*s),GOLD,detail=9)

def castle(col,roofcol,x=0,y=.28,middle=1):
    rounded('Castle keep',(x,y,.33*middle),(.58*middle,.40*middle,.66*middle),col,.062)
    arch('Castle door',x,y-.214*middle,.075,.13*middle,.18*middle,CREAM)
    rounded('Castle oak door',(x,y-.22*middle,.178),(.21*middle,.036,.32),WOOD,.047)
    for dx,dy,s in [(-.36,0,.83),(.36,0,.83),(-.199,.17,.68),(.19,.16,.67),(0,.06,1.06)]:
        xx,yy=x+dx*middle,y+dy
        sweep('Castellated towers',[(xx,yy,0),(xx,yy,.15),(xx,yy,.69*s)],[.169*s,.158*s,.132*s],col,15)
        roof(xx,yy,.67*s,s,roofcol)
        rounded('Glowing lancet window',(xx,yy-.142*s,.475*s),(.076*s,.018,.13*s),GOLD,.023)
    for i in range(4):
        rounded('Castle stair',(x,y-.28-i*.065,.070-i*.012),(.35+i*.040,.10,.10-i*.012),CREAM,.016)

def rainbow_world():
    island(['9489bc','b397dc','d3bee9'])
    castle('ffdacd','b694eb',x=.06,y=.36,middle=.88)
    for i,col in enumerate(['f68caf','ffc08f','fbe397','abdfb9','8ad5f4','bca9ec']):
        r=.64-i*.055
        pts=[(r*math.cos(j*math.pi/28),-.41+.16*math.sin(j*math.pi/28),.09+r*math.sin(j*math.pi/28)) for j in range(29)]
        sweep('Rainbow band '+str(i),pts,[.038]*29,col,10)
    cloud(-.60,-.44,.12,.34,'fce8fc');cloud(.61,-.43,.13,.34,'e7eaff')
    cloud(-.66,.20,.54,.24);cloud(.69,.21,.58,.25)
    for x,y,z,size in [(-.43,-.16,.94,.10),(.73,-.09,.75,.088),(.30,-.64,.11,.07)]:
        star('Dream star',x,y,z,size,GOLD,z>.4)
    rounded('Shape ride block',(-.37,-.62,.099),(.12,.12,.15),'bcdbfc',.025)
    blob('Round ride cushion',(.39,-.59,.09),(.085,.091,.073),'e495bc',.76)

def railway():
    for radius,col in [(.76,WOOD),(.82,'fbcb7b')]:
        pts=[(radius*math.cos(i*math.tau/52),radius*.83*math.sin(i*math.tau/52),.046) for i in range(53)]
        sweep('Railway',pts,[.015]*len(pts),col)
    for i in range(27):
        a=i*math.tau/27
        rounded('Railway sleeper',(.789*math.cos(a),.655*math.sin(a),.017),(.15,.034,.029),WOOD,.009,a)

def train(x,y):
    rounded('Train chassis',(x,y,.085),(.34,.14,.070),'ef9576',.025)
    rounded('Driver cabin',(x+.08,y,.206),(.14,.135,.19),'ed7883',.038)
    rounded('Cabin window',(x+.092,y-.067,.215),(.073,.013,.065),BLUE,.016)
    boiler=[(x-.177,y,.168),(x-.145,y,.168),(x+.001,y,.168)]
    sweep('Engine boiler',boiler,[.063,.073,.070],GOLD,13)
    sweep('Chimney',[(x-.10,y,.214),(x-.118,y,.315)],[.028,.036],BLUE,11)
    rounded('Chimney gasket',(x-.116,y,.30),(.084,.075,.040),BLUE,.016)
    for dx in [-.113,.056,.127]:
        for side in [-1,1]:
            sweep('Train wheel',[(x+dx,y+side*.075,.074),(x+dx,y+side*.096,.074)],[.045,.044],BLUE,11)
    for i in range(2):
        rounded('Passenger cart',(x+.263+i*.19,y+.034*i,.131),(.159,.142,.114),['b3d38e','a0d1e9'][i],.034)
        for dx in [-.044,.044]:
            sweep('Carriage wheel',[(x+.263+i*.19+dx,y-.049+.034*i,.060),(x+.263+i*.19+dx,y-.071+.034*i,.060)],[.036,.036],BLUE,9)

def number_world():
    island(['e3a46f','fac178','f8da95'])
    railway();train(-.31,-.55)
    house(-.44,.30,.91,CREAM,'efa16d')
    for i,(x,y) in enumerate([(-.38,-.168),(-.07,-.115),(.23,-.085)],1):
        rounded('Number block',(x,y,.133),(.236,.202,.266),['f7b17e',BLUE,'eb99ac'][i-1],.043)
        symbol(str(i),x,y-.109,.077,.185,'fff2da')
    x,y,z=.43,.32,.66
    sweep('Ferris wheel leg',[(x-.245,y,0),(x,y,z)],[.042,.034],BLUE)
    sweep('Ferris wheel leg',[(x+.245,y,0),(x,y,z)],[.042,.034],BLUE)
    for s in [-1,1]:
        pts=[(x+.345*math.cos(i*math.tau/36),y+s*.055,z+.345*math.sin(i*math.tau/36)) for i in range(37)]
        sweep('Ferris wheel rim',pts,[.023]*len(pts),BLUE)
    for i in range(7):
        a=i*math.tau/7
        xx=x+.327*math.cos(a); zz=z+.327*math.sin(a)
        sweep('Ferris wheel spoke',[(x,y,z),(xx,y,zz)],[.015,.012],CREAM)
        rounded('Ferris wheel gondola',(xx,y-.035,zz-.021),(.111,.124,.074),[PINK,GOLD,'acd7ec'][i%3],.025)
    star('Warm hub star',x,y-.10,z,.089,GOLD,True)
    for x,y in [(-.60,-.21),(.52,-.31),(-.08,.29)]:petals(x,y,tint=PINK)

def open_book(x,y,z,s=1):
    for side in [-1,1]:
        item=rounded('Book cover',(x+side*.138*s,y,z),(.282*s,.32*s,.052*s),'ae7fd2',.022*s)
        item.rotation_euler.y=-side*.14
        item=rounded('Open book pages',(x+side*.134*s,y,z+.044*s),(.254*s,.286*s,.055*s),CREAM,.027*s)
        item.rotation_euler.y=-side*.14
        for i in range(3):
            sweep('Debossed gold line',[(x+side*.060*s,y+(-.06+.05*i)*s,z+.082*s),(x+side*(.21-i*.016)*s,y+(-.06+.05*i)*s,z+.097*s)],
                  [.006*s,.008*s],GOLD,6)
    sweep('Gold bookmark',[(x,y,z+.070*s),(x,y-.15*s,z+.048*s),(x+.022*s,y-.22*s,z-.004*s)],[.012*s,.014*s,.021*s],GOLD,7)

def fairy():
    island(['9282b8','b49bd6','d7bdea'])
    castle('f1c8de','a981dc',y=.30,middle=.92)
    groves=[(-.64,.22,.98),(.64,.28,.86),(-.71,-.15,.62)]
    for x,y,s in groves: grove(x,y,s,LILAC)
    moon=[(-.57+.24*math.cos((14+i*31)*math.pi/180),.30, .82+.27*math.sin((14+i*31)*math.pi/180)) for i in range(12)]
    sweep('Sculpted crescent moon',moon,[.026+.050*math.sin(math.pi*i/11) for i in range(12)],CREAM,12)
    open_book(.06,-.50,.065,1.25)
    for x,y,s in [(-.61,-.29,.14),(.58,-.32,.16),(-.39,.12,.13)]:
        sweep('Brass lamp hook',[(x,y,0),(x,y,.26),(x+.044,y,.31),(x+.10,y,.25)],[.017,.014,.012,.012],WOOD)
        rounded('Warm lantern',(x+.10,y,.205),(.098,.075,.093),GOLD,.017)
        rounded('Lantern cap',(x+.10,y,.263),(.110,.087,.033),CREAM,.013)
    house(.52,.08,.56,'e7bde5','8e82cb')
    star('Floating story light',.58,.04,.77,.068,GOLD,True)
    for x,y in [(-.52,-.57),(.36,-.66),(.53,-.46),(-.25,-.67)]:petals(x,y,tint='f7b9dd')

def letter_world():
    island(['78a9ca','8ebbe2','b4dcda'])
    house(-.14,.26,1.43,CREAM,BLUE)
    house(.45,.26,.83,'ffe2c3','82c4f3')
    x,y=.66,.20
    sweep('Pencil hexagonal barrel',[(x,y,0),(x,y,.11),(x,y,.75)],[.113,.114,.113],GOLD,8)
    sweep('Shaved pencil wood',[(x,y,.739),(x,y,.88),(x,y,.95)],[.113,.052,.023],CREAM,8)
    sweep('Graphite tip',[(x,y,.905),(x,y,.966)],[.043,.007],INK,8)
    sweep('Pencil ferrule',[(x,y,.045),(x,y,.115)],[.120,.120],'f4c0c0',10)
    rounded('Phonics laboratory door',(x,y-.118,.244),(.115,.033,.232),'78b2e8',.029)
    for i,l in enumerate('ABC'):
        px=(i-1)*.305
        rounded('Letter plinth',(px,-.40,.052),(.257,.212,.104),['ffc684','fed896','abd2f9'][i],.03)
        symbol(l,px,-.431,.106,.331,['eb8492','f4b548','69b2ec'][i])
    open_book(.04,-.656,.036,.82)
    grove(-.64,.12,.75,'7db786')
    for x,y in [(-.63,-.41),(.57,-.32),(.63,-.52),(-.36,-.56)]:petals(x,y,tint=PINK)
    star('Phonics teaching light',-.43,.06,.70,.057,GOLD,True)

def town():
    island(['d88d82','efac9a','bcdaa2'])
    house(-.41,.15,1.06,'ffd7b0','eb917d','f6c581')
    house(.23,.37,1.22,'f6dfac','e79178','96c8b1')
    house(.57,.02,.89,'ffcfbe','6ebad0','b9d695')
    for i in range(5):
        rounded('Bakery awning',(-.60+i*.076,-.113-.02*i,.31),(.077,.15,.050),['f6b18b','ffdfaa'][i%2],.023)
    sweep('Twisting high street',[(-.88,-.54,.014),(-.58,-.47,.021),(-.29,-.37,.021),(.10,-.38,.020),(.39,-.49,.015),(.70,-.50,.014)],[.121]*6,'a9a7b4',10)
    for x,y in [(-.69,-.49),(-.38,-.409),(.11,-.41),(.38,-.49),(.66,-.49)]:
        rounded('Painted lane stripe',(x,y,.139),(.11,.024,.014),CREAM,.008)
    x,y=.22,-.46
    blob('Coral toy car body',(x,y,.204),(.199,.102,.083),'ea857e',.74,detail=16)
    blob('Toy car cabin',(x-.025,y,.270),(.108,.077,.068),'a4d8ed',.76,detail=14)
    for dx in [-.111,.109]:
        for side in [-1,1]:
            sweep('Rubber tyre',[(x+dx,y+side*.092,.167),(x+dx,y+side*.112,.167)],[.048,.047],INK,11)
            blob('Tyre hub',(x+dx,y+side*.114,.167),(.023,.009,.023),CREAM,detail=8)
    for yy in [-.042,.042]:blob('Headlamp',(x+.184,y+yy,.208),(.016,.029,.022),GOLD,detail=9)
    for x,y,s in [(-.76,.16,.72),(-.57,.49,.74),(.66,.34,.74)]:grove(x,y,s,'89be87')
    cloud(-.69,.42,.60,.16,'f8e5d7')
    for x,y in [(-.62,-.23),(-.43,-.61),(.47,-.63),(.74,-.23)]:petals(x,y,.021,tint='faedaa')
    star('Park ornament',-.66,-.02,.39,.052,GOLD,True)

worlds={'animals':forest,'food':fruit_world,'rainbow':rainbow_world,'numbers':number_world,
        'stories':fairy,'letters':letter_world,'daily':town}
if WORLD=='all':
    for name,build in worlds.items():export_world(name,build)
else:export_world(WORLD,worlds[WORLD])
