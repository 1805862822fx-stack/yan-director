"""Generate an editable camera blocking pass from a YAN shot list in Blender 5."""
import argparse
import json
import math
import re
import sys
from pathlib import Path

import bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

RATIOS = {"16:9": (640, 360), "9:16": (360, 640), "4:3": (640, 480)}
SIZES = ["远景", "全景", "中景", "近景", "特写"]
MOVES = ["固定", "推近", "拉远", "横移", "环绕", "跟随"]
MODES = ["chorus", "drama", "machine"]


def read_plan(path):
    if path.stat().st_size > 32 * 1024 * 1024:
        raise ValueError("项目过大，请导出不含媒体的 JSON")
    plan = json.loads(path.read_text(encoding="utf-8-sig"))
    if plan.get("mode") not in MODES or plan.get("ratio") not in RATIOS:
        raise ValueError("请检查项目画幅与创作模式")
    if type(plan.get("fps")) is not int or not 1 <= plan["fps"] <= 120:
        raise ValueError("fps 应为 1–120 的整数")
    shots = plan.get("shots")
    if not isinstance(shots, list) or not 1 <= len(shots) <= 1000:
        raise ValueError("需要 1–1000 条分镜")
    cursor, ids = 1, set()
    for shot in shots:
        sid = str(shot.get("id", ""))
        if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]{0,30}", sid) or sid.upper() in ids:
            raise ValueError(f"无效或重复的镜号 {sid[:32]}")
        ids.add(sid.upper())
        count = shot.get("frames")
        if type(count) is not int or count < 1 or cursor + count > 1048575:
            raise ValueError(f"{sid} 净帧数无效或超出时间线范围")
        shot["in"], shot["out"] = cursor, cursor + count - 1
        cursor += count
        if shot.get("size") not in SIZES or shot.get("move") not in MOVES:
            raise ValueError(f"{sid} 景别或运镜不在支持范围")
        lens = float(str(shot.get("lens", 50)).lower().removesuffix("mm"))
        if not 8 <= lens <= 400:
            raise ValueError(f"{sid} 焦距须在 8–400 mm 范围")
        shot["lens"] = lens
    return plan


def add_material(name, gray):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (gray, gray, gray, 1)
    shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = mat.diffuse_color
    shader.inputs["Roughness"].default_value = 0.9
    return mat


def node(name, xyz, parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.empty_display_size = 0.12
    obj.parent = parent
    obj.location = xyz
    return obj


def solid(name, xyz, dims, mat, parent=None, kind="box"):
    if kind == "round":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=0.5)
    elif kind == "roll":
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.5, depth=1)
    else:
        bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.object
    obj.name, obj.parent, obj.location, obj.scale = name, parent, xyz, dims
    obj.data.materials.append(mat)
    if kind == "round":
        for face in obj.data.polygons:
            face.use_smooth = True
    return obj


def actor(root, name, x, y, color, face, angle):
    body = node(name, (x, y, 0), root)
    body.rotation_euler.z = angle
    solid("Body", (0, 0, 1.13), (0.46, 0.32, 0.74), color, body, "round")
    solid("Head", (0, 0, 1.62), (0.27, 0.28, 0.35), face, body, "round")
    solid("Facing", (0, -0.135, 1.61), (0.055, 0.07, 0.06), face, body, "round")
    arms = []
    for side in (-1, 1):
        solid("Leg", (side * 0.11, 0, 0.46), (0.18, 0.22, 0.92), color, body, "round")
        solid("Shoe", (side * 0.11, -0.05, 0.06), (0.17, 0.32, 0.12), color, body, "round")
        arm = node("Shoulder", (side * 0.21, 0, 1.38), body)
        solid("Arm", (0, 0, -0.30), (0.13, 0.14, 0.67), color, arm, "round")
        solid("Hand", (0, 0, -0.64), (0.10, 0.11, 0.15), face, arm, "round")
        arms.append(arm)
    return arms


def stage(mode):
    white = add_material("Chalk", 0.84)
    gray = add_material("Clay", 0.39)
    dark = add_material("Slate", 0.13)
    solid("Stage", (0, 0, -0.08), (120, 120, 0.16), gray)
    solid("Wall", (0, 5, 15), (100, 0.1, 32), gray)
    for i in range(-9, 10):
        solid("Depth scale", (i * 1.5, 4.83, 2), (0.12, 0.18, 4), gray)
        solid("Floor mark", (i, 0, 0.002), (0.012, 10, 0.002), dark)
    root = node("Blocking", (0, 0, 0))
    moving = []
    if mode == "machine":
        solid("Conveyor", (0, 0, 0.67), (6, 1.1, 0.16), dark)
        for i in range(-7, 8):
            obj = solid("Roller", (0.4*i, 0, 0.76), (0.26, 0.26, 1.14), gray, kind="roll")
            obj.rotation_euler.x = math.pi / 2
        for side in (-1, 1):
            solid("Pillar", (side*1.24, 0.48, 1.24), (0.18, 0.2, 2.45), dark)
        solid("Crossbar", (0, 0.48, 2.38), (2.6, 0.24, 0.2), dark)
        moving.append(solid("Press", (0, 0, 1.85), (1.0, 0.97, 0.25), gray))
        for i in range(-2, 3):
            solid("Workpiece", (i*0.83, 0, 1.04), (0.35, 0.35, 0.30),
                  white if i == 0 else dark, root, "round")
    elif mode == "chorus":
        for i in (0, -1, 1, -2, 2):
            arms = actor(root, f"Performer {i}", i*0.82, abs(i)*0.43,
                         white if i == 0 else dark, white, 0)
            moving.append(arms[1])
    else:
        left = actor(root, "A", -0.64, 0, white, white, 0.92)
        right = actor(root, "B", 0.64, 0, dark, white, -0.92)
        moving = [left[1], right[0]]
    return root, moving


def animate(mode, root, moving, frame, progress, travel):
    root.location.x = travel
    root.keyframe_insert("location", frame=frame)
    for i, part in enumerate(moving):
        if mode == "machine":
            part.location.z = 1.85 - 0.52*math.sin(math.pi*progress)
            part.keyframe_insert("location", frame=frame)
        else:
            if mode == "chorus":
                part.rotation_euler.y = -2.5*progress
            else:
                part.rotation_euler.x = -(0.12 + 0.95*progress)
            part.keyframe_insert("rotation_euler", frame=frame)


def setup(plan):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, plan["shots"][-1]["out"]
    r = sc.render
    r.resolution_x, r.resolution_y = RATIOS[plan["ratio"]]
    r.resolution_percentage, r.fps, r.fps_base = 100, plan["fps"], 1
    r.engine = "CYCLES"
    sc.cycles.device, sc.cycles.samples = "CPU", 5
    sc.cycles.max_bounces = 2
    sc.cycles.use_denoising = True
    r.image_settings.file_format = "PNG"
    r.filepath = "//frames/"
    r.use_overwrite = False
    sc.world = bpy.data.worlds.new("Soft fill")
    sc.world.color = (0.32, 0.32, 0.32)
    bpy.ops.object.light_add(type="AREA", location=(-3, -3, 5))
    light = bpy.context.object
    light.data.energy, light.data.size = 620, 4
    light.rotation_euler = (Vector((0, 0, 1))-light.location).to_track_quat("-Z", "Y").to_euler()
    return sc


def camera(sc, mode, shot, root, moving):
    size, move = SIZES.index(shot["size"]), shot["move"]
    first, last = shot["in"], shot["out"]
    bpy.ops.object.camera_add()
    cam = bpy.context.object
    cam.name, cam.data.lens = shot["id"], shot["lens"]
    cam.data.sensor_fit, cam.data.sensor_width = "HORIZONTAL", 36
    cam.data.clip_start, cam.data.clip_end = 0.005, 1000
    cam.data.show_composition_thirds = True
    for key in ("scene", "group", "subject", "action", "start", "end", "move", "size"):
        cam[key] = str(shot.get(key, ""))[:1000]
    marker = sc.timeline_markers.new(cam.name, frame=first)
    marker.camera = cam
    aspect = sc.render.resolution_x / sc.render.resolution_y
    height = (4.0, 2.5, 1.45, 0.86, 0.44)[size]
    z = (1.0, 1.03, 1.27, 1.49, 1.62)[size]
    x = -0.64 if mode == "drama" and size >= 3 else 0
    width = (6.3, 4.2, 2.15, 0.73, 0.44)[size]
    if mode == "machine":
        z = (1.2, 1.23, 1.2, 1.1, 1.04)[size]
        height *= 1.15
    elif mode == "drama":
        width = (4.0, 2.4, 1.96, 0.75, 0.43)[size]
    distance = max(width, height*aspect)*cam.data.lens/36 + 0.14
    points = []
    for frame in sorted({round(first + (last-first)*j/8) for j in range(9)}):
        p = (frame-first)/max(1, last-first)
        travel = 0.85*(p-0.5) if move == "跟随" else 0
        animate(mode, root, moving, frame, p, travel)
        target = Vector((x+travel, 0, z))
        angle = (p-0.5)*0.83 if move == "环绕" else 0
        radius = distance
        if move == "推近":
            radius *= 1.35-0.35*p
        elif move == "拉远":
            radius *= 1+0.35*p
        if move == "横移":
            target.x += (p-0.5)*min(width, 2.5)*0.38
        cam.location = target + Vector((radius*math.sin(angle), -radius*math.cos(angle),
                                        0.24 if mode == "machine" else 0.085))
        cam.rotation_euler = (target-cam.location).to_track_quat("-Z", "Y").to_euler()
        for key in ("location", "rotation_euler"):
            cam.keyframe_insert(key, frame=frame)
        points.append((frame, Vector((x+travel, 0, z))))
    return cam, points


def run():
    if not bpy.app.background or bpy.data.filepath:
        raise RuntimeError("请使用 Blender 后台模式启动，不要载入现有工程")
    parser = argparse.ArgumentParser()
    parser.add_argument("project", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--render", action="store_true", help="每镜渲染一张中帧")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:])
    plan = read_plan(args.project)
    out = args.output.resolve()
    out.mkdir(parents=True, exist_ok=False)
    sc = setup(plan)
    root, moving = stage(plan["mode"])
    cameras = [camera(sc, plan["mode"], shot, root, moving) for shot in plan["shots"]]
    sc.camera = cameras[0][0]
    manifest = []
    for shot, (cam, points) in zip(plan["shots"], cameras):
        for frame, target in points:
            sc.frame_set(frame)
            if sc.camera != cam:
                raise RuntimeError(f"切镜失败 {cam.name} @ {frame}")
            ndc = world_to_camera_view(sc, cam, target)
            if ndc.z <= 0 or not (0 <= ndc.x <= 1 and 0 <= ndc.y <= 1):
                raise RuntimeError(f"构图中心出画 {cam.name} @ {frame}")
        manifest.append({k: shot[k] for k in ("id", "in", "out", "frames", "move", "size", "lens")})
    sc.frame_set(1)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                area.spaces.active.region_3d.view_perspective = "CAMERA"
                area.spaces.active.shading.color_type = "MATERIAL"
                area.spaces.active.overlay.show_overlays = False
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "previs.blend"))
    (out / "cuts.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    if args.render:
        for shot in plan["shots"]:
            sc.frame_set((shot["in"]+shot["out"])//2)
            sc.render.filepath = str(out / ("still_"+shot["id"]+".png"))
            bpy.ops.render.render(write_still=True)
    print(f"YAN OK | {len(manifest)} shots | {sc.frame_end} frames | {out}")


if __name__ == "__main__":
    run()
