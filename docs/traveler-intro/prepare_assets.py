"""Slice generated atlases without repainting; retain alpha and write runtime WebP.

Usage: python docs/traveler-intro/prepare_assets.py --source <generated directory>
Requires Pillow. Generation prompts and provenance are in production.md.
"""
import argparse
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "frontend/src/assets/traveler/intro"
SOURCES = {
    "character": "exec-40c0f0a4-6766-44a3-a524-e0a6c0af3c5c.png",
    "airport": "exec-1940eff9-5e18-458a-8818-974013cf0f55.png",
    "vehicles": "exec-a5f0adf4-025a-4ec8-b434-66206aea2a0f.png",
    "aircraft": "exec-fac32c62-00bd-4a5b-96a9-fe9e0ddccde0.png",
    "expressions": "exec-a2802a54-9989-4a05-9744-182744ddedf2.png",
    "airport-base": "exec-e79a4aa6-bd14-44af-b674-3dda04d001ca.png",
    "environment": "exec-48fb7f49-de4e-4f7c-b977-228c1275ac9a.png",
}
NAMES = {
    "character": (4, 4, ["head-smile", "head-laugh", "head-think", "head-profile",
        "torso", "torso-profile", "upper-left", "upper-right", "fore-left",
        "fore-right", "hand-wave", "hand-point", "thigh-left", "thigh-right", "shin-left", "shin-right"]),
    "vehicles": (2, 3, ["car-red", "car-yellow", "car-black", "car-blue", "car-white", "car-gold"]),
    "aircraft": (2, 2, ["jet-side", "jet-quarter", "jet-door", "jet-stairs"]),
    "expressions": (5, 2, ["face-neutral", "face-smile", "face-laugh", "face-speak", "face-closed", "face-think", "face-surprised", "face-confident", "face-direct", "face-blink"]),
    "environment": (2, 2, ["terminal", "hangar", "mountains", "carpet"]),
}

def prepare(source):
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = {"version": 1, "generator": "Built-in image_gen; original project assets", "atlases": {}, "sprites": {}}
    for key, filename in SOURCES.items():
        image = Image.open(source / filename)
        image.save(OUT / f"{key}.webp", quality=90, method=6)
        manifest["atlases"][key] = {"file": f"{key}.webp", "width": image.width, "height": image.height}
        if key not in NAMES:
            continue
        cols, rows, names = NAMES[key]
        if image.mode != "RGBA" or image.getchannel("A").getextrema()[0] != 0:
            raise ValueError(f"{key}: missing real transparency")
        for index, name in enumerate(names):
            x, y = round(index % cols * image.width / cols), round(index // cols * image.height / rows)
            right, bottom = round((index % cols + 1) * image.width / cols), round((index // cols + 1) * image.height / rows)
            cell = image.crop((x, y, right, bottom))
            bbox = cell.getchannel("A").point(lambda a: 255 if a > 32 else 0).getbbox()
            if not bbox:
                raise ValueError(f"Empty sprite {name}")
            l, t, r, b = bbox
            manifest["sprites"][name] = {"atlas": key, "rect": [x+l, y+t, r-l, b-t]}
            individual = OUT / "sprites"
            individual.mkdir(exist_ok=True)
            cell.crop(bbox).save(individual / f"{name}.png", optimize=True)
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf8")
    print(json.dumps({"output": str(OUT), "sprites": len(manifest["sprites"]), "runtimeBytes": sum(p.stat().st_size for p in OUT.glob("*.webp"))}))

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", required=True, type=Path)
    prepare(parser.parse_args().source)
