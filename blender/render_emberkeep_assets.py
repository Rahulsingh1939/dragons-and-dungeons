#!/usr/bin/env python3
"""
Procedural Blender 3D Asset & Art Direction Renderer for Dragons & Dungeons: Emberkeep.
Generates:
  1. key_art_poster.png   — 1280x720 dramatic dark-fantasy cover art (Dragon vs Knight over Lava Vault)
  2. dragon_ortho.png     — 640x480 orthographic side profile of Ignis Rex (for 2D PixelCore proportion ref)
  3. dragon_normal.png    — 640x480 normal-shaded pass of Ignis Rex (for 2D normal/form lighting ref)
  4. dungeon_diorama.png  — 960x540 vaulted Gothic dungeon lighting & palette study

Compatible with Blender 3.x and 4.x, Cycles GPU (CUDA/OptiX) with automatic CPU fallback.
Run: blender --background --python render_emberkeep_assets.py -- /output/dir
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Euler

# Parse output directory from CLI args after '--'
argv = sys.argv
out_dir = argv[argv.index("--") + 1] if "--" in argv and len(argv) > argv.index("--") + 1 else "/content/out"
os.makedirs(out_dir, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles(samples=32, res_x=960, res_y=540):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.04
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.volume_bounces = 0
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Filmic"
    try:
        scene.view_settings.look = "Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = 0.25

    # Enable CUDA GPU if present
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for dev_type in ("OPTIX", "CUDA"):
            try:
                prefs.compute_device_type = dev_type
                prefs.get_devices()
                gpu_found = False
                for d in prefs.devices:
                    if d.type in ("CUDA", "OPTIX"):
                        d.use = True
                        gpu_found = True
                    else:
                        d.use = False
                if gpu_found:
                    scene.cycles.device = "GPU"
                    print(f"[Cycles] Using GPU backend: {dev_type}")
                    break
            except Exception:
                continue
    except Exception as e:
        print(f"[Cycles] Fallback CPU: {e}")


def make_mat(name, base_color, roughness=0.6, metallic=0.0, emission_color=None, emission_strength=0.0, bump_scale=0.0, bump_strength=0.2):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic

    if emission_color and emission_strength > 0:
        em_inp = bsdf.inputs.get("Emission Color") or bsdf.inputs.get("Emission")
        if em_inp:
            em_inp.default_value = (*emission_color, 1.0)
        str_inp = bsdf.inputs.get("Emission Strength")
        if str_inp:
            str_inp.default_value = emission_strength

    if bump_scale > 0:
        tex = nt.nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = bump_scale
        tex.inputs["Detail"].default_value = 6.0
        tex.inputs["Roughness"].default_value = 0.65
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = bump_strength
        nt.links.new(tex.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def make_normal_mat():
    """Creates a vibrant tangent/world normal visualization shader for 2D normal-map reference."""
    mat = bpy.data.materials.new("NormalRefMat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    vec_math_mul = nt.nodes.new("ShaderNodeVectorMath")
    vec_math_mul.operation = "SCALE"
    vec_math_mul.inputs["Scale"].default_value = 0.5
    vec_math_add = nt.nodes.new("ShaderNodeVectorMath")
    vec_math_add.operation = "ADD"
    vec_math_add.inputs[1].default_value = (0.5, 0.5, 0.5)
    nt.links.new(geo.outputs["Normal"], vec_math_mul.inputs[0])
    nt.links.new(vec_math_mul.outputs["Vector"], vec_math_add.inputs[0])
    nt.links.new(vec_math_add.outputs["Vector"], em.inputs["Color"])
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def add_mesh_obj(name, bm, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    return obj


def add_primitive(kind, name, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), mat=None, smooth=True, **kwargs):
    if kind == "cube":
        bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot, **kwargs)
    elif kind == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(location=loc, rotation=rot, **kwargs)
    elif kind == "ico":
        bpy.ops.mesh.primitive_ico_sphere_add(location=loc, rotation=rot, **kwargs)
    elif kind == "cone":
        bpy.ops.mesh.primitive_cone_add(location=loc, rotation=rot, **kwargs)
    elif kind == "cylinder":
        bpy.ops.mesh.primitive_cylinder_add(location=loc, rotation=rot, **kwargs)
    elif kind == "plane":
        bpy.ops.mesh.primitive_plane_add(location=loc, rotation=rot, **kwargs)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    if smooth and obj.data.polygons:
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def add_light(name, kind, loc, energy, color=(1, 1, 1), size=1.0, rot=(0, 0, 0)):
    ld = bpy.data.lights.new(name, type=kind)
    ld.energy = energy
    ld.color = color
    if kind == "POINT":
        ld.shadow_soft_size = size
    elif kind == "AREA":
        ld.size = size
    elif kind == "SPOT":
        ld.shadow_soft_size = size
        ld.spot_size = math.radians(50)
        ld.spot_blend = 0.5
    obj = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    return obj


def set_dark_world(bg_color=(0.012, 0.016, 0.028), strength=0.35, fog_density=0.0):
    world = bpy.data.worlds.new("EmberWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (*bg_color, 1.0)
    bg.inputs["Strength"].default_value = strength
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    if fog_density > 0:
        vol = nt.nodes.new("ShaderNodeVolumeScatter")
        vol.inputs["Color"].default_value = (0.35, 0.24, 0.22, 1.0)
        vol.inputs["Density"].default_value = fog_density
        vol.inputs["Anisotropy"].default_value = 0.55
        nt.links.new(vol.outputs["Volume"], out.inputs["Volume"])


def build_dragon(root_loc=(0, 0, 0), root_rot=(0, 0, 0), mats=None):
    """Builds a sculpted procedural 3D Dragon (Ignis Rex) facing -X by default."""
    parent = bpy.data.objects.new("IgnisRexRoot", None)
    bpy.context.collection.objects.link(parent)
    parent.location = root_loc
    parent.rotation_euler = root_rot

    scale_mat = mats["dragon_scale"]
    belly_mat = mats["dragon_belly"]
    horn_mat = mats["dragon_horn"]
    wing_mat = mats["dragon_wing"]
    ember_mat = mats["ember_core"]

    parts = []

    def link_part(obj):
        obj.parent = parent
        parts.append(obj)
        return obj

    # Torso segments (ribcage + pelvis)
    link_part(add_primitive("ico", "DragonChest", loc=(0.2, 0, 2.3), scale=(1.55, 1.05, 1.15), mat=scale_mat, subdivisions=3))
    link_part(add_primitive("ico", "DragonPelvis", loc=(1.8, 0, 1.85), scale=(1.1, 0.85, 0.88), mat=scale_mat, subdivisions=3))
    # Glowing molten belly core plates
    for i in range(4):
        bx = -0.35 + i * 0.58
        bz = 1.62 - i * 0.08
        link_part(add_primitive("ico", f"BellyPlate_{i}", loc=(bx, 0, bz), scale=(0.42, 0.65 - i * 0.05, 0.28), mat=belly_mat, subdivisions=2))
    link_part(add_primitive("ico", "MoltenHeart", loc=(-0.3, 0, 2.0), scale=(0.85, 0.72, 0.62), mat=ember_mat, subdivisions=2))

    # S-curved muscular neck (6 overlapping segments)
    neck_pts = [
        (-0.85, 0, 2.65, 0.66),
        (-1.45, 0, 3.15, 0.58),
        (-1.85, 0, 3.72, 0.50),
        (-2.15, 0, 4.25, 0.45),
        (-2.55, 0, 4.55, 0.42),
    ]
    for i, (nx, ny, nz, r) in enumerate(neck_pts):
        link_part(add_primitive("ico", f"Neck_{i}", loc=(nx, ny, nz), scale=(r * 1.15, r * 0.82, r * 0.9), mat=scale_mat, subdivisions=2))
        # Dorsal spines along neck
        link_part(add_primitive("cone", f"NeckSpine_{i}", loc=(nx + 0.15, 0, nz + r * 0.95), rot=(0, math.radians(28), 0), scale=(0.14, 0.1, 0.48), mat=horn_mat, vertices=6))

    # Fierce horned dragon skull & open jaw
    link_part(add_primitive("cube", "SkullCranium", loc=(-3.05, 0, 4.72), rot=(0, math.radians(-12), 0), scale=(0.68, 0.46, 0.36), mat=scale_mat, smooth=False))
    link_part(add_primitive("cube", "SnoutUpper", loc=(-3.82, 0, 4.56), rot=(0, math.radians(-8), 0), scale=(0.55, 0.32, 0.22), mat=scale_mat, smooth=False))
    link_part(add_primitive("cube", "JawLower", loc=(-3.58, 0, 4.10), rot=(0, math.radians(24), 0), scale=(0.56, 0.28, 0.14), mat=scale_mat, smooth=False))
    # Glowing molten mouth interior + eyes
    link_part(add_primitive("sphere", "MouthGlow", loc=(-3.42, 0, 4.35), scale=(0.35, 0.22, 0.16), mat=ember_mat, segments=12, ring_count=8))
    for side in (-1, 1):
        link_part(add_primitive("sphere", f"Eye_{side}", loc=(-3.25, side * 0.38, 4.80), scale=(0.11, 0.08, 0.09), mat=ember_mat, segments=10, ring_count=8))
        # Swept back curved twin horns
        link_part(add_primitive("cone", f"HornMain_{side}", loc=(-2.35, side * 0.46, 5.28), rot=(side * math.radians(-18), math.radians(65), 0), scale=(0.15, 0.15, 1.05), mat=horn_mat, vertices=8))
        link_part(add_primitive("cone", f"HornSub_{side}", loc=(-2.55, side * 0.38, 4.88), rot=(side * math.radians(-26), math.radians(78), 0), scale=(0.10, 0.10, 0.65), mat=horn_mat, vertices=8))
        # Fangs
        link_part(add_primitive("cone", f"Fang_{side}", loc=(-4.10, side * 0.22, 4.34), rot=(math.radians(180), 0, 0), scale=(0.06, 0.06, 0.22), mat=horn_mat, vertices=6))

    # Sweeping articulated wings (left & right)
    for side in (-1, 1):
        # Wing arm bone
        link_part(add_primitive("cylinder", f"WingHumerus_{side}", loc=(0.35, side * 1.45, 3.55), rot=(side * math.radians(-42), math.radians(18), 0), scale=(0.18, 0.18, 1.45), mat=scale_mat, vertices=8))
        link_part(add_primitive("cylinder", f"WingForearm_{side}", loc=(0.65, side * 2.85, 4.85), rot=(side * math.radians(-25), math.radians(-30), 0), scale=(0.14, 0.14, 1.65), mat=scale_mat, vertices=8))
        # Wing thumb claw
        link_part(add_primitive("cone", f"WingClaw_{side}", loc=(0.05, side * 3.55, 5.75), rot=(0, math.radians(-35), 0), scale=(0.10, 0.10, 0.42), mat=horn_mat, vertices=6))
        # 4 wing fingers + membrane panels
        finger_tips = [
            (0.85, side * 5.2, 5.85),
            (2.25, side * 4.8, 4.75),
            (2.95, side * 3.9, 3.25),
            (2.65, side * 2.5, 2.05),
        ]
        joint = Vector((0.35, side * 3.35, 5.45))
        shoulder = Vector((0.25, side * 0.85, 2.55))
        hip = Vector((1.65, side * 0.72, 1.85))
        for fi, tip_t in enumerate(finger_tips):
            tip = Vector(tip_t)
            mid = (joint + tip) * 0.5
            vec = tip - joint
            rot_q = vec.to_track_quat("Z", "Y").to_euler()
            link_part(add_primitive("cylinder", f"WingFinger_{side}_{fi}", loc=mid, rot=rot_q, scale=(0.07, 0.07, vec.length * 0.5), mat=horn_mat, vertices=6))
        # Build winged membrane mesh via bmesh
        bm = bmesh.new()
        v_sh = bm.verts.new(shoulder)
        v_hp = bm.verts.new(hip)
        v_jt = bm.verts.new(joint)
        v_tips = [bm.verts.new(Vector(t)) for t in finger_tips]
        bm.faces.new((v_sh, v_jt, v_tips[0], v_tips[1]))
        bm.faces.new((v_sh, v_tips[1], v_tips[2]))
        bm.faces.new((v_sh, v_tips[2], v_tips[3], v_hp))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        wing_obj = add_mesh_obj(f"WingMembrane_{side}", bm, mat=wing_mat, smooth=True)
        mod = wing_obj.modifiers.new("Solidify", "SOLIDIFY")
        mod.thickness = 0.06
        link_part(wing_obj)

    # Legs & Talons
    for side in (-1, 1):
        # Front limb
        link_part(add_primitive("cylinder", f"FrontUpper_{side}", loc=(-0.4, side * 0.95, 1.35), rot=(0, math.radians(-22), 0), scale=(0.28, 0.25, 0.85), mat=scale_mat, vertices=8))
        link_part(add_primitive("cylinder", f"FrontLower_{side}", loc=(-0.75, side * 0.98, 0.52), rot=(0, math.radians(15), 0), scale=(0.22, 0.20, 0.65), mat=scale_mat, vertices=8))
        # Back limb
        link_part(add_primitive("cylinder", f"BackUpper_{side}", loc=(1.85, side * 0.88, 1.18), rot=(0, math.radians(24), 0), scale=(0.34, 0.30, 0.82), mat=scale_mat, vertices=8))
        link_part(add_primitive("cylinder", f"BackLower_{side}", loc=(1.55, side * 0.92, 0.45), rot=(0, math.radians(-18), 0), scale=(0.24, 0.22, 0.62), mat=scale_mat, vertices=8))
        # Claws
        for cx in (-1.05, 1.25):
            for c_off in (-0.16, 0.0, 0.16):
                link_part(add_primitive("cone", f"Talon_{side}_{cx}_{c_off}", loc=(cx, side * 0.95 + c_off, 0.12), rot=(0, math.radians(-78), 0), scale=(0.07, 0.07, 0.32), mat=horn_mat, vertices=6))

    # Whip-like sweeping tail with barbed spade tip
    for i in range(9):
        t = i / 8.0
        tx = 2.55 + t * 4.1
        ty = math.sin(t * 2.2) * 0.45
        tz = 1.65 - math.sin(t * 1.4) * 0.95 + (t ** 2) * 0.75
        r = 0.58 * (1.0 - t * 0.78)
        link_part(add_primitive("ico", f"Tail_{i}", loc=(tx, ty, tz), scale=(r * 1.35, r, r), mat=scale_mat, subdivisions=2))
        if i % 2 == 0:
            link_part(add_primitive("cone", f"TailSpine_{i}", loc=(tx, ty, tz + r * 1.1), rot=(0, math.radians(35), 0), scale=(0.10, 0.08, 0.38 * (1.0 - t * 0.5)), mat=horn_mat, vertices=5))
    # Tail spade barb
    link_part(add_primitive("cone", "TailSpade", loc=(6.95, math.sin(2.2) * 0.45, 1.58), rot=(0, math.radians(82), 0), scale=(0.32, 0.12, 0.65), mat=horn_mat, vertices=4, smooth=False))

    return parent, parts


def build_knight(loc=(-5.8, 0.2, 0.0), mats=None):
    """Builds a heroic silhouette Knight (Sir Rowan) facing +X toward the Dragon."""
    parent = bpy.data.objects.new("SirRowanRoot", None)
    bpy.context.collection.objects.link(parent)
    parent.location = loc

    steel = mats["knight_steel"]
    cape = mats["crimson_cape"]
    blade = mats["frost_blade"]
    ember = mats["ember_core"]

    def lp(obj):
        obj.parent = parent
        return obj

    # Legs & greaves
    lp(add_primitive("cylinder", "LegL", loc=(-0.15, -0.18, 0.52), rot=(0, math.radians(-10), 0), scale=(0.13, 0.13, 0.52), mat=steel, vertices=8))
    lp(add_primitive("cylinder", "LegR", loc=(0.18, 0.18, 0.50), rot=(0, math.radians(14), 0), scale=(0.13, 0.13, 0.50), mat=steel, vertices=8))
    # Armored torso & pauldrons
    lp(add_primitive("cube", "Cuirass", loc=(0.0, 0.0, 1.35), scale=(0.28, 0.34, 0.42), mat=steel, smooth=False))
    lp(add_primitive("ico", "PauldronL", loc=(-0.05, -0.44, 1.62), scale=(0.22, 0.22, 0.18), mat=steel, subdivisions=2))
    lp(add_primitive("ico", "PauldronR", loc=(0.05, 0.44, 1.62), scale=(0.22, 0.22, 0.18), mat=steel, subdivisions=2))
    # Greathelm + glowing visor + crest plume
    lp(add_primitive("cylinder", "Helm", loc=(0.05, 0.0, 1.98), scale=(0.21, 0.20, 0.24), mat=steel, vertices=10))
    lp(add_primitive("cube", "VisorGlow", loc=(0.24, 0.0, 1.98), scale=(0.04, 0.15, 0.03), mat=ember, smooth=False))
    lp(add_primitive("cone", "HelmPlume", loc=(-0.18, 0.0, 2.25), rot=(0, math.radians(-58), 0), scale=(0.08, 0.05, 0.34), mat=cape, vertices=6))
    # Billowing crimson cape
    bm = bmesh.new()
    verts = [
        bm.verts.new(Vector((-0.20, -0.34, 1.68))),
        bm.verts.new(Vector((-0.20,  0.34, 1.68))),
        bm.verts.new(Vector((-0.95,  0.48, 0.92))),
        bm.verts.new(Vector((-0.88, -0.46, 0.96))),
        bm.verts.new(Vector((-1.55,  0.56, 0.22))),
        bm.verts.new(Vector((-1.42, -0.52, 0.28))),
    ]
    bm.faces.new((verts[0], verts[1], verts[2], verts[3]))
    bm.faces.new((verts[3], verts[2], verts[4], verts[5]))
    cape_obj = add_mesh_obj("KnightCape", bm, mat=cape, smooth=True)
    mod = cape_obj.modifiers.new("Solidify", "SOLIDIFY")
    mod.thickness = 0.04
    lp(cape_obj)
    # Raised Glowing Greatsword
    lp(add_primitive("cube", "SwordBlade", loc=(0.78, 0.36, 1.85), rot=(math.radians(-12), math.radians(38), 0), scale=(0.06, 0.03, 1.18), mat=blade, smooth=False))
    lp(add_primitive("cube", "SwordGuard", loc=(0.28, 0.34, 1.24), rot=(0, math.radians(38), 0), scale=(0.05, 0.28, 0.04), mat=steel, smooth=False))
    return parent


def build_gothic_arch(name, x, y, z, span=6.5, height=9.0, mat=None):
    objs = []
    # Left & Right piers
    for side in (-1, 1):
        objs.append(add_primitive("cube", f"{name}_Pier_{side}", loc=(x, y + side * span * 0.5, z + height * 0.32), scale=(0.65, 0.65, height * 0.34), mat=mat, smooth=False))
    # Pointed Gothic arch ribs
    steps = 7
    for side in (-1, 1):
        for i in range(steps):
            t = i / (steps - 1)
            ang = t * math.radians(65)
            ay = y + side * (span * 0.5 * math.cos(ang))
            az = z + height * 0.62 + (height * 0.42 * math.sin(ang))
            rot_x = side * (math.radians(90) - ang)
            objs.append(add_primitive("cube", f"{name}_Arch_{side}_{i}", loc=(x, ay, az), rot=(rot_x, 0, 0), scale=(0.55, 0.42, 0.82), mat=mat, smooth=False))
    return objs


def make_lava_mat():
    """Procedural molten magma with dark cooling basalt crust & glowing fiery cracks."""
    mat = bpy.data.materials.new("LavaMolten")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.04, 0.02, 0.02, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.72

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 2.8
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.65

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.38
    ramp.color_ramp.elements[0].color = (0.02, 0.008, 0.006, 1.0)
    e1 = ramp.color_ramp.elements.new(0.56)
    e1.color = (0.75, 0.14, 0.01, 1.0)
    ramp.color_ramp.elements[1].position = 0.72
    ramp.color_ramp.elements[1].color = (1.0, 0.48, 0.06, 1.0)

    nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    em_inp = bsdf.inputs.get("Emission Color") or bsdf.inputs.get("Emission")
    if em_inp:
        nt.links.new(ramp.outputs["Color"], em_inp)
    str_inp = bsdf.inputs.get("Emission Strength")
    if str_inp:
        str_inp.default_value = 3.8
    return mat


def create_shared_materials():
    return {
        "stone_dark": make_mat("StoneDark", (0.05, 0.06, 0.09), roughness=0.85, bump_scale=12.0, bump_strength=0.35),
        "stone_crypt": make_mat("StoneCrypt", (0.10, 0.12, 0.17), roughness=0.80, bump_scale=16.0, bump_strength=0.30),
        "obsidian": make_mat("Obsidian", (0.03, 0.035, 0.05), roughness=0.30, metallic=0.18, bump_scale=20.0, bump_strength=0.25),
        "lava": make_lava_mat(),
        "gold": make_mat("GoldHoard", (0.92, 0.68, 0.18), roughness=0.24, metallic=0.94, bump_scale=35.0, bump_strength=0.35),
        "dragon_scale": make_mat("DragonScale", (0.12, 0.03, 0.028), roughness=0.40, metallic=0.24, bump_scale=28.0, bump_strength=0.38),
        "dragon_belly": make_mat("DragonBelly", (0.52, 0.22, 0.06), roughness=0.45, metallic=0.15, emission_color=(0.95, 0.32, 0.05), emission_strength=1.2),
        "dragon_horn": make_mat("DragonHorn", (0.26, 0.20, 0.15), roughness=0.50, metallic=0.08, bump_scale=18.0, bump_strength=0.22),
        "dragon_wing": make_mat("DragonWing", (0.20, 0.045, 0.03), roughness=0.65, emission_color=(0.65, 0.14, 0.02), emission_strength=0.25),
        "ember_core": make_mat("EmberCore", (1.0, 0.45, 0.08), roughness=0.2, emission_color=(1.0, 0.45, 0.06), emission_strength=7.5),
        "knight_steel": make_mat("KnightSteel", (0.34, 0.39, 0.48), roughness=0.30, metallic=0.88),
        "crimson_cape": make_mat("CrimsonCape", (0.55, 0.04, 0.05), roughness=0.78),
        "frost_blade": make_mat("FrostBlade", (0.40, 0.82, 1.0), roughness=0.18, metallic=0.65, emission_color=(0.30, 0.78, 1.0), emission_strength=4.2),
    }


def render_key_art():
    clear_scene()
    setup_cycles(samples=36, res_x=960, res_y=540)
    set_dark_world(bg_color=(0.008, 0.012, 0.024), strength=0.30, fog_density=0.0)
    mats = create_shared_materials()

    # Molten magma river floor with volcanic crust
    add_primitive("plane", "LavaFloor", loc=(0, 2.0, -2.0), scale=(36, 26, 1), mat=mats["lava"], smooth=False)

    # Stone bridge & Dragon obsidian dais
    add_primitive("cube", "KnightBridge", loc=(-6.4, 0.0, -0.6), scale=(3.6, 2.0, 0.65), mat=mats["stone_crypt"], smooth=False)
    add_primitive("ico", "DragonRock", loc=(2.6, 0.4, -0.7), scale=(4.4, 3.4, 1.4), mat=mats["obsidian"], subdivisions=3, smooth=False)
    for gx, gy, gs in [(0.4, 1.3, 0.9), (1.8, -1.3, 1.0), (3.8, 1.8, 1.25), (0.8, -0.8, 0.7)]:
        add_primitive("ico", f"GoldPile_{gx}", loc=(gx, gy, 0.25), scale=(gs * 1.3, gs, gs * 0.55), mat=mats["gold"], subdivisions=2)

    # Background cathedral cavern arches (behind y=+4.5 so camera view is 100% unobstructed!)
    for i, ax in enumerate((-10.0, -4.5, 1.0, 6.5, 12.0)):
        add_primitive("cube", f"BackPier_{i}", loc=(ax, 6.5, 2.5), scale=(0.75, 0.75, 6.5), mat=mats["stone_dark"], smooth=False)
        add_primitive("cube", f"BackLintel_{i}", loc=(ax + 2.75, 6.5, 8.6), scale=(2.8, 0.85, 0.75), mat=mats["stone_dark"], smooth=False)
    # Far back cavern wall
    add_primitive("plane", "DeepWall", loc=(0, 12.5, 4.0), rot=(math.radians(90), 0, 0), scale=(28, 14, 1), mat=mats["stone_dark"], smooth=False)

    # Hanging stalactites along upper cavern frame
    for i in range(11):
        sx = -9.0 + i * 2.1
        sy = 2.5 + (i % 3) * 1.5
        add_primitive("cone", f"Stalactite_{i}", loc=(sx, sy, 8.8), rot=(math.radians(180), 0, 0), scale=(0.45, 0.45, 1.7 + (i % 3) * 0.6), mat=mats["stone_dark"], vertices=6, smooth=False)

    # Dragon perched menacingly + Knight standing resolute
    build_dragon(root_loc=(1.6, 0.4, 0.45), root_rot=(0, 0, math.radians(-8)), mats=mats)
    build_knight(loc=(-5.0, -0.1, 0.05), mats=mats)

    # Dramatic lighting: cold moonlight shaft on knight + warm volcanic uplight + golden hoard rim
    add_light("MoonShaft", "SPOT", loc=(-7.8, -4.2, 11.5), energy=14000, color=(0.48, 0.72, 1.0), size=1.2, rot=(math.radians(22), math.radians(-22), 0))
    add_light("LavaGlowFront", "AREA", loc=(-0.8, -1.8, -1.4), energy=2600, color=(1.0, 0.30, 0.05), size=5.5, rot=(math.radians(180), 0, 0))
    add_light("LavaGlowBack", "POINT", loc=(4.8, 3.8, 1.8), energy=4200, color=(1.0, 0.26, 0.04), size=2.0)
    add_light("KnightRim", "POINT", loc=(-4.0, -2.0, 2.5), energy=750, color=(0.45, 0.85, 1.0), size=0.5)
    add_light("DragonEyeKey", "POINT", loc=(-1.8, -2.5, 5.0), energy=1200, color=(1.0, 0.52, 0.14), size=0.8)

    cam_data = bpy.data.cameras.new("PosterCam")
    cam_data.lens = 30
    cam = bpy.data.objects.new("PosterCam", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (-7.5, -12.8, 2.65)
    direction = Vector((-0.6, 0.4, 2.85)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam

    out_path = os.path.join(out_dir, "key_art_poster.png")
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[Rendered] {out_path}")


def render_dragon_ortho_and_normal():
    clear_scene()
    setup_cycles(samples=20, res_x=640, res_y=480)
    set_dark_world(bg_color=(0.025, 0.030, 0.045), strength=0.6, fog_density=0.0)
    mats = create_shared_materials()

    _, dragon_parts = build_dragon(root_loc=(-0.8, 0.0, 0.0), root_rot=(0, 0, 0), mats=mats)

    # Clean 3-point studio lighting to study 3D form for 2D pixel translation
    add_light("KeyLight", "AREA", loc=(-6.0, -7.0, 8.0), energy=4200, color=(1.0, 0.88, 0.72), size=4.0, rot=(math.radians(48), 0, math.radians(-35)))
    add_light("FillLight", "AREA", loc=(6.0, -6.0, 3.0), energy=1400, color=(0.55, 0.72, 1.0), size=5.0, rot=(math.radians(70), 0, math.radians(35)))
    add_light("UnderLava", "AREA", loc=(0.0, -3.0, -1.8), energy=2200, color=(1.0, 0.35, 0.06), size=6.0, rot=(math.radians(180), 0, 0))

    cam_data = bpy.data.cameras.new("OrthoCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 12.8
    cam = bpy.data.objects.new("OrthoCam", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.4, -14.0, 3.0)
    cam.rotation_euler = (math.radians(90), 0, 0)
    bpy.context.scene.camera = cam

    out_albedo = os.path.join(out_dir, "dragon_ortho.png")
    bpy.context.scene.render.filepath = out_albedo
    bpy.ops.render.render(write_still=True)
    print(f"[Rendered] {out_albedo}")

    # Normal-map pass
    normal_mat = make_normal_mat()
    for obj in dragon_parts:
        obj.data.materials.clear()
        obj.data.materials.append(normal_mat)
    set_dark_world(bg_color=(0.5, 0.5, 1.0), strength=1.0)
    bpy.context.scene.view_settings.view_transform = "Standard"
    bpy.context.scene.view_settings.exposure = 0.0
    bpy.context.scene.cycles.samples = 16

    out_norm = os.path.join(out_dir, "dragon_normal.png")
    bpy.context.scene.render.filepath = out_norm
    bpy.ops.render.render(write_still=True)
    print(f"[Rendered] {out_norm}")


def render_dungeon_diorama():
    clear_scene()
    setup_cycles(samples=24, res_x=960, res_y=540)
    set_dark_world(bg_color=(0.014, 0.020, 0.036), strength=0.4, fog_density=0.0)
    mats = create_shared_materials()

    # Side-view dungeon corridor slice (mirrors 2D side-scrolling gameplay camera!)
    add_primitive("plane", "BackWall", loc=(0, 4.5, 3.0), rot=(math.radians(90), 0, 0), scale=(18, 9, 1), mat=mats["stone_dark"], smooth=False)
    add_primitive("cube", "LeftFloor", loc=(-6.5, 0, -0.6), scale=(4.5, 2.4, 0.8), mat=mats["stone_crypt"], smooth=False)
    add_primitive("cube", "RightFloor", loc=(6.5, 0, -0.6), scale=(4.5, 2.4, 0.8), mat=mats["stone_crypt"], smooth=False)
    add_primitive("cube", "CenterBridge", loc=(0.0, 0, 0.35), scale=(2.8, 1.6, 0.25), mat=mats["stone_crypt"], smooth=False)
    add_primitive("plane", "LavaPit", loc=(0.0, 0.5, -1.6), scale=(5.0, 4.0, 1), mat=mats["lava"], smooth=False)

    # Vaulted arches in background
    for i, ax in enumerate((-8.0, -4.0, 0.0, 4.0, 8.0)):
        add_primitive("cube", f"Pillar_{i}", loc=(ax, 2.8, 3.0), scale=(0.45, 0.45, 3.8), mat=mats["stone_crypt"], smooth=False)
        add_primitive("cube", f"Header_{i}", loc=(ax + 2.0, 2.8, 6.2), scale=(2.0, 0.5, 0.55), mat=mats["stone_dark"], smooth=False)

    # Hanging iron brazier with glowing embers + Treasure Chest
    add_primitive("cylinder", "Chain", loc=(-3.2, 0.4, 5.0), scale=(0.05, 0.05, 2.1), mat=mats["obsidian"], vertices=6)
    add_primitive("cone", "BrazierBowl", loc=(-3.2, 0.4, 2.9), rot=(math.radians(180), 0, 0), scale=(0.55, 0.55, 0.38), mat=mats["obsidian"], vertices=8)
    add_primitive("ico", "BrazierFire", loc=(-3.2, 0.4, 3.15), scale=(0.35, 0.35, 0.28), mat=mats["ember_core"], subdivisions=2)
    add_primitive("cube", "ChestBody", loc=(4.8, 0.2, 0.48), scale=(0.55, 0.38, 0.32), mat=mats["dragon_horn"], smooth=False)
    add_primitive("cube", "ChestTrim", loc=(4.8, 0.2, 0.62), scale=(0.58, 0.40, 0.08), mat=mats["gold"], smooth=False)

    build_knight(loc=(-5.5, 0.0, 0.2), mats=mats)

    # Lighting: warm brazier, magma glow, cold moonbeam on left crypt
    add_light("BrazierLight", "POINT", loc=(-3.2, -0.2, 3.4), energy=2200, color=(1.0, 0.58, 0.18), size=0.45)
    add_light("LavaLight", "AREA", loc=(0.0, 0.2, -1.2), energy=3600, color=(1.0, 0.28, 0.04), size=4.2, rot=(math.radians(180), 0, 0))
    add_light("CryptMoon", "SPOT", loc=(-8.0, -2.5, 9.5), energy=9500, color=(0.52, 0.72, 1.0), size=1.0, rot=(math.radians(16), math.radians(-18), 0))
    add_light("ChestGlow", "POINT", loc=(4.8, -0.6, 1.2), energy=450, color=(1.0, 0.82, 0.30), size=0.35)

    cam_data = bpy.data.cameras.new("DioramaCam")
    cam_data.lens = 35
    cam = bpy.data.objects.new("DioramaCam", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.0, -14.5, 2.3)
    cam.rotation_euler = (math.radians(88), 0, 0)
    bpy.context.scene.camera = cam

    out_path = os.path.join(out_dir, "dungeon_diorama.png")
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[Rendered] {out_path}")


if __name__ == "__main__":
    print(f"Blender {bpy.app.version_string} rendering Emberkeep 3D art to {out_dir}")
    render_key_art()
    render_dragon_ortho_and_normal()
    render_dungeon_diorama()
    print("ALL BLENDER RENDERS COMPLETE!")
