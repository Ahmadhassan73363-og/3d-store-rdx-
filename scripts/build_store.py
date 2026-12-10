"""
Blender Python Script: Automated 3D Virtual Retail Store Assembly
Run inside Blender's Scripting Tab or via CLI:
    blender --background --python scripts/build_store.py
Outputs:
    public/models/virtual_store_optimized.glb
    public/data/hotspots.json
"""

import bpy
import math
import json
import os

# 1. Clear default scene
bpy.ops.wm.read_factory_settings(use_empty=True)


def create_material(name, color, roughness=0.5, metallic=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


# 2. Create Store Shell (11m wide x 20m deep x 4.2m high)
floor_mat = create_material("PolishedConcrete", (0.12, 0.12, 0.13, 1.0), roughness=0.22)
wall_mat = create_material("SlatwallDark", (0.06, 0.06, 0.07, 1.0), roughness=0.7)
ceiling_mat = create_material("IndustrialCeiling", (0.04, 0.04, 0.05, 1.0), roughness=0.8)

# Floor
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
floor = bpy.context.active_object
floor.name = "Store_Floor"
floor.scale = (11, 20, 1)
floor.data.materials.append(floor_mat)

# Ceiling
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 4.2))
ceiling = bpy.context.active_object
ceiling.name = "Store_Ceiling"
ceiling.scale = (11, 20, 1)
ceiling.rotation_euler = (math.pi, 0, 0)
ceiling.data.materials.append(ceiling_mat)

# Left, Right & Back Walls
for side, x_pos in [("Wall_Left", -5.5), ("Wall_Right", 5.5)]:
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x_pos, 0, 2.1))
    wall = bpy.context.active_object
    wall.name = side
    wall.scale = (0.3, 20, 4.2)
    wall.data.materials.append(wall_mat)

bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -10.0, 2.1))
back_wall = bpy.context.active_object
back_wall.name = "Wall_Back"
back_wall.scale = (11, 0.3, 4.2)
back_wall.data.materials.append(wall_mat)


# 3. Helper to Import AI-Generated GLB Assets & Create Hotspot Anchors
hotspot_manifest = []


def place_ai_asset(
    filepath,
    name,
    location,
    rotation_deg=(0, 0, 0),
    scale=(1, 1, 1),
    product_meta=None,
):
    if os.path.exists(filepath):
        bpy.ops.import_scene.gltf(filepath=filepath)
        imported = bpy.context.selected_objects[0]
        imported.name = name
        imported.location = location
        imported.rotation_euler = tuple(math.radians(a) for a in rotation_deg)
        imported.scale = scale

    if product_meta:
        # Create an Empty Anchor Node in Blender for Three.js Raycasting/UI
        bpy.ops.object.empty_add(type="SPHERE", radius=0.1, location=location)
        anchor = bpy.context.active_object
        anchor.name = f"HOTSPOT_{product_meta['id']}"
        hotspot_manifest.append(
            {
                "id": product_meta["id"],
                "name": product_meta["name"],
                "category": product_meta.get("category", "GEAR"),
                "price": product_meta["price"],
                "numericPrice": product_meta.get("numericPrice", 0),
                "rating": product_meta.get("rating", 4.8),
                "reviews": product_meta.get("reviews", 50),
                "specs": product_meta["specs"],
                "features": product_meta.get("features", []),
                "sizes": product_meta.get("sizes", ["One Size"]),
                "defaultSize": product_meta.get("defaultSize", "One Size"),
                # Convert Blender (X, Y, Z) to Three.js (X, Z, -Y)
                "threePosition": [
                    round(location[0], 3),
                    round(location[2], 3),
                    round(-location[1], 3),
                ],
                "cameraOffset": product_meta.get("cameraOffset", [0, 0.05, 1.35]),
                "waypointIndex": product_meta.get("waypointIndex", 1),
            }
        )


# Example usage once you export AI .glb models from Meshy / Tripo3D / Rodin:
# place_ai_asset(
#     filepath="assets/ai_boxing_gloves.glb",
#     name="RDX_Pro_Gloves_Mesh",
#     location=(-1.55, -3.25, 1.48),
#     rotation_deg=(0, 0, 90),
#     product_meta={
#         "id": "rdx-pro-fight-gloves",
#         "name": "RDX PRO FIGHT GLOVES",
#         "category": "BOXING",
#         "price": "$79.99",
#         "numericPrice": 79.99,
#         "specs": "Premium Cowhide | Multi-Layer Gel Foam",
#     },
# )

# 4. Export Draco-Compressed GLB for Web
os.makedirs("public/models", exist_ok=True)
os.makedirs("public/data", exist_ok=True)

bpy.ops.export_scene.gltf(
    filepath="public/models/virtual_store_optimized.glb",
    export_format="GLB",
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
)

if hotspot_manifest:
    with open("public/data/hotspots.json", "w") as f:
        json.dump(hotspot_manifest, f, indent=2)

print("Store GLB exported to public/models/virtual_store_optimized.glb!")
