"""Build the 3D hero scene from the raw Semarang Central OSM snapshot JSON."""

import argparse
import json
import math
from pathlib import Path

LAT, LON = -6.99045, 110.42295  # Same origin as build-hero-map.mjs.
KX, KY = math.cos(math.radians(LAT)) * 111320, 110574
RADIUS = 1050


def height(tags):
    for key, factor in (("height", 1), ("building:levels", 3.4)):
        try:
            value = float(tags.get(key, "").removesuffix("m")) * factor
            if math.isfinite(value) and value > 0:
                return round(min(100, value), 1)
        except ValueError:
            pass
    return 7  # Illustrative height where the map has no height or level count.


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path, help="Path to raw/semarang-central.json")
    args = parser.parse_args()
    snapshot = json.loads(args.snapshot.read_text(encoding="utf-8-sig"))
    buildings = []
    square = []
    for way in snapshot["elements"]:
        tags = way.get("tags", {})
        geometry = way.get("geometry")
        if way["type"] != "way" or not geometry or geometry[0] != geometry[-1]:
            continue
        if not tags.get("building") and tags.get("name") != "Lapangan Simpang Lima":
            continue
        points = [(round((p["lon"] - LON) * KX), round((LAT - p["lat"]) * KY)) for p in geometry[:-1]]
        coords = [coord for point in points for coord in point]
        if tags.get("name") == "Lapangan Simpang Lima":
            square = coords
            continue
        area = abs(sum(x * v - u * y for (x, y), (u, v) in zip(points, points[1:] + points[:1]))) / 2
        distance = min(math.hypot(x, y) for x, y in points)
        if distance > RADIUS or area < 30:
            continue
        # Favor nearby footprints and landmarks without shipping the whole district.
        rank = distance / max(1, math.log10(area))
        buildings.append((rank, [height(tags), *coords]))

    asset = Path(__file__).resolve().parents[1] / "src/features/site/hero-buildings.json"
    footprints = [building for _, building in sorted(buildings)[:460]]
    if not footprints:
        parser.error("No building footprints found near Simpang Lima")
    scene = {"square": square, "buildings": footprints}
    asset.write_text(json.dumps(scene, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Wrote {len(footprints)} building footprints from OpenStreetMap")


if __name__ == "__main__":
    main()
