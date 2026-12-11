import json
import struct
import sys
from pathlib import Path

import numpy as np


def load_glb(path):
    data = Path(path).read_bytes()
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    assert magic == b"glTF", magic
    offset = 12
    chunks = []
    while offset < length:
        chunk_len, chunk_type = struct.unpack_from("<II", data, offset)
        offset += 8
        chunks.append((chunk_type, data[offset : offset + chunk_len]))
        offset += chunk_len
    j = json.loads(chunks[0][1].decode("utf-8"))
    bin_chunk = next((c[1] for c in chunks if c[0] == 0x004E4942), b"")
    return j, bin_chunk


def node_matrix(n):
    if "matrix" in n:
        return np.array(n["matrix"], dtype=float).reshape(4, 4).T
    t = np.eye(4)
    if "translation" in n:
        t[:3, 3] = n["translation"]
    r = np.eye(4)
    if "rotation" in n:
        x, y, z, w = n["rotation"]
        r[:3, :3] = np.array(
            [
                [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
            ]
        )
    s = np.eye(4)
    if "scale" in n:
        s[0, 0], s[1, 1], s[2, 2] = n["scale"]
    return t @ r @ s


def main():
    path = sys.argv[1]
    j, b = load_glb(path)
    print("asset", j.get("asset"))
    print("scene", j.get("scene"), "scenes", j.get("scenes"))
    print("nodes", len(j.get("nodes", [])), "meshes", len(j.get("meshes", [])))
    print("materials", len(j.get("materials", [])), "textures", len(j.get("textures", [])))
    print("animations", len(j.get("animations", [])))
    print("\nMATERIALS")
    for i, m in enumerate(j.get("materials", [])):
        pbr = m.get("pbrMetallicRoughness", {})
        print(
            i,
            m.get("name"),
            "base", pbr.get("baseColorFactor"),
            "tex", pbr.get("baseColorTexture"),
            "metal", pbr.get("metallicFactor"),
            "rough", pbr.get("roughnessFactor"),
            "ext", list(m.get("extensions", {}).keys()),
        )
        for k, v in m.get("extensions", {}).items():
            print("   ", k, json.dumps(v)[:300])
    print("\nMESHES")
    for i, m in enumerate(j.get("meshes", [])):
        prims = []
        for p in m.get("primitives", []):
            attrs = p.get("attributes", {})
            prims.append(
                {
                    "mat": p.get("material"),
                    "pos": p.get("POSITION"),
                    "count": j["accessors"][attrs["POSITION"]]["count"]
                    if "POSITION" in attrs
                    else None,
                    "attrs": list(attrs),
                }
            )
        print(i, m.get("name"), prims)
    print("\nNODES")
    for i, n in enumerate(j.get("nodes", [])):
        print(
            i,
            repr(n.get("name")),
            "mesh", n.get("mesh"),
            "children", n.get("children"),
            "t", n.get("translation"),
            "r", n.get("rotation"),
            "s", n.get("scale"),
            "matrix", bool(n.get("matrix")),
        )

    # world bounds
    nodes = j.get("nodes", [])
    parent = {}
    for i, n in enumerate(nodes):
        for c in n.get("children", []):
            parent[c] = i

    def world(i):
        m = node_matrix(nodes[i])
        p = parent.get(i)
        return world(p) @ m if p is not None else m

    lo = np.array([np.inf] * 3)
    hi = np.array([-np.inf] * 3)
    for i, n in enumerate(nodes):
        if "mesh" not in n:
            continue
        wm = world(i)
        for p in j["meshes"][n["mesh"]]["primitives"]:
            ai = p["attributes"].get("POSITION")
            if ai is None:
                continue
            a = j["accessors"][ai]
            mn, mx = np.array(a["min"]), np.array(a["max"])
            corners = np.array(
                [[x, y, z, 1] for x in (mn[0], mx[0]) for y in (mn[1], mx[1]) for z in (mn[2], mx[2])]
            )
            out = (wm @ corners.T).T[:, :3]
            lo = np.minimum(lo, out.min(axis=0))
            hi = np.maximum(hi, out.max(axis=0))
    print("\nWORLD BOUNDS", lo, hi, "size", hi - lo)
    print("\nSCENE ROOTS", j["scenes"][j.get("scene", 0)]["nodes"])


if __name__ == "__main__":
    main()
