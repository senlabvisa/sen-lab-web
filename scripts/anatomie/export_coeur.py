"""Extrait le cœur de Z-Anatomy (dérivé de BodyParts3D) en maillages nommés et l'exporte en GLB Draco."""
import bpy, bmesh, sys, json
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
SORTIE, POINTS = argv[0], argv[1]

GROUPES = [
  ("oreillette-droite", "#B95A50", ["Right atrium"]),
  ("oreillette-gauche", "#B4544A", ["Left atrium"]),
  ("ventricule-droit", "#A8453D", ["Right ventricle"]),
  ("ventricule-gauche", "#9C3A34", ["Left ventricle"]),
  ("piliers", "#8E342F", ["Anterior papillary muscle of right ventricle", "Inferior papillary muscle of right ventricle",
     "Septal papillary muscle of right ventricle", "Inferior papillary muscle of left ventricle"]),
  ("valve-tricuspide", "#E8D9C0", ["Inferior leaflet of right atrioventricular valve", "Septal leaflet of right atrioventricular valve"]),
  ("valve-mitrale", "#EADCC4", ["Posterior leaflet of left atrioventricular valve"]),
  ("valve-aortique", "#E8D9C0", ["Left coronary leaflet", "Right coronary leaflet", "Non-coronary leaflet"]),
  ("valve-pulmonaire", "#E4D6C2", ["Anterior semilunar leaflet of pulmonary valve", "Left semilunar leaflet of pulmonary valve",
     "Right semilunar leaflet of pulmonary valve"]),
  ("aorte", "#C8463D", ["Ascending aorta", "Aortic arch", "Thoracic aorta", "Brachiocephalic trunk",
     "Left common carotid artery", "Left subclavian artery"]),
  ("artere-pulmonaire", "#4F6FB5", ["Pulmonary trunk", "Bifurcation of pulmonary trunk", "Right pulmonary artery", "Left pulmonary artery"]),
  ("veine-cave-superieure", "#3F5FA8", ["Superior vena cava"]),
  ("veine-cave-inferieure", "#3F5FA8", ["Inferior vena cava (thoracic part)"]),
  ("veines-pulmonaires", "#C24A44", ["Left superior pulmonary vein", "Left inferior pulmonary vein",
     "Right superior pulmonary vein", "Right inferior pulmonary vein"]),
  ("arteres-coronaires", "#D2483E", ["Left coronary artery", "Right coronary artery", "Anterior interventricular artery",
     "Circumflex artery of heart", "Right inferolateral branch of right coronary artery"]),
  ("veines-du-coeur", "#4A64A8", ["Coronary sinus", "Great cardiac vein", "Middle cardiac vein", "Inferior vein of left ventricle"]),
]

# Boîte de recadrage (repère Blender, mètres) : le cœur et le départ des gros vaisseaux.
XMIN, XMAX, YMIN, YMAX, ZMIN, ZMAX = -0.048, 0.088, -0.09, 0.052, 1.228, 1.405

def srgb_lin(h):
    h = h.lstrip('#'); out = []
    for i in (0, 2, 4):
        c = int(h[i:i+2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)

def materiau(nom, hexa):
    m = bpy.data.materials.new(f"coeur·{nom}")
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = srgb_lin(hexa)
    bsdf.inputs['Roughness'].default_value = 0.55
    bsdf.inputs['Metallic'].default_value = 0.0
    return m

dg = bpy.context.evaluated_depsgraph_get()
for o in bpy.context.view_layer.objects:
    o.select_set(False)

crees = []
for nom, hexa, sources in GROUPES:
    bm = bmesh.new()
    for s in sources:
        o = bpy.data.objects.get(s)
        if o is None:
            raise SystemExit(f"objet introuvable : {s}")
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        tmp = me.copy()
        tmp.transform(o.matrix_world)
        bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
        ev.to_mesh_clear()
    for co, no in (((XMIN, 0, 0), (-1, 0, 0)), ((XMAX, 0, 0), (1, 0, 0)), ((0, YMIN, 0), (0, -1, 0)),
                   ((0, YMAX, 0), (0, 1, 0)), ((0, 0, ZMIN), (0, 0, -1)), ((0, 0, ZMAX), (0, 0, 1))):
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no, clear_outer=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    for f in bm.faces:
        f.smooth = True
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me); bm.free()
    me.materials.append(materiau(nom, hexa))
    ob = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(ob)
    crees.append(ob)
    print(f"GROUPE {nom}: {len(me.vertices)} sommets, {len(me.polygons)} faces")

for ob in crees:
    ob.select_set(True)

# Repères : positions dans le repère normalisé d'<Organe3D> (glTF Y-up, cube d'arête 3,8).
def gltf(v):  # Blender Z-up -> glTF Y-up
    return Vector((v.x, v.z, -v.y))
tous = [gltf(v.co) for ob in crees for v in ob.data.vertices]
mn = Vector((min(p.x for p in tous), min(p.y for p in tous), min(p.z for p in tous)))
mx = Vector((max(p.x for p in tous), max(p.y for p in tous), max(p.z for p in tous)))
centre = (mn + mx) / 2
facteur = 3.8 / max(mx - mn)
points = {}
for ob in crees:
    pts = [(gltf(v.co) - centre) * facteur for v in ob.data.vertices]
    c = sum(pts, Vector()) / len(pts)
    # sommet le plus « en avant » (vers la caméra, +z) proche de l'axe du centre de la structure
    best = max(pts, key=lambda p: p.z - 0.6 * ((p.x - c.x) ** 2 + (p.y - c.y) ** 2) ** 0.5)
    points[ob.name] = {"centre": [round(c.x, 2), round(c.y, 2), round(c.z, 2)],
                       "avant": [round(best.x, 2), round(best.y, 2), round(best.z, 2)]}
with open(POINTS, 'w') as f:
    json.dump({"dimensions_m": [round(d, 4) for d in (mx - mn)], "facteur": facteur, "points": points}, f, indent=1)

bpy.ops.export_scene.gltf(
    filepath=SORTIE, export_format='GLB', use_selection=True, export_apply=True,
    export_yup=True, export_texcoords=False, export_normals=True, export_animations=False,
    export_cameras=False, export_lights=False, export_extras=False,
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=10,
    export_draco_position_quantization=14, export_draco_normal_quantization=10,
)
print("EXPORT OK", SORTIE)
