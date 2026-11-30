"""Build the 3D hero scene from the raw Semarang Central OSM snapshot JSON."""

import argparse
import json
import math
from pathlib import Path
import xml.etree.ElementTree as ET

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


def project(point):
    return (round((point["lon"] - LON) * KX), round((LAT - point["lat"]) * KY))


def building_ways(osm_file):
    """Read an OpenStreetMap XML map export with full neighborhood footprints."""
    osm = ET.parse(osm_file).getroot()
    nodes = {
        node.attrib["id"]: {"lat": float(node.attrib["lat"]), "lon": float(node.attrib["lon"])}
        for node in osm.iterfind("node")
    }
    for way in osm.iterfind("way"):
        tags = {tag.attrib["k"]: tag.attrib["v"] for tag in way.iterfind("tag")}
        if not tags.get("building") or tags["building"] in ("no", "demolished"):
            continue
        refs = [node.attrib["ref"] for node in way.iterfind("nd")]
        if len(refs) >= 4 and refs[0] == refs[-1] and all(ref in nodes for ref in refs):
            yield {
                "id": int(way.attrib["id"]), "type": "way", "tags": tags,
                "geometry": [nodes[ref] for ref in refs],
            }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path, help="Path to raw/semarang-central.json")
    parser.add_argument("--buildings", type=Path, help="OpenStreetMap XML export around Simpang Lima")
    args = parser.parse_args()
    dense = args.buildings is not None
    minimum_area = 18 if dense else 30
    building_limit = 680 if dense else 460
    snapshot = json.loads(args.snapshot.read_text(encoding="utf-8-sig"))
    buildings = {}
    square = []
    walkways = []

    def collect(way):
        nonlocal square
        tags = way.get("tags", {})
        geometry = way.get("geometry")
        if way["type"] == "way" and geometry and tags.get("highway") in ("footway", "pedestrian", "path"):
            path = [project(point) for point in geometry]
            if any(math.hypot(x, y) < 620 for x, y in path):
                walkways.append([coord for point in path for coord in point])
        if way["type"] != "way" or not geometry or geometry[0] != geometry[-1]:
            return
        if not tags.get("building") and tags.get("name") != "Lapangan Simpang Lima":
            return
        points = [project(point) for point in geometry[:-1]]
        coords = [coord for point in points for coord in point]
        if tags.get("name") == "Lapangan Simpang Lima":
            square = coords
            return
        area = abs(sum(x * v - u * y for (x, y), (u, v) in zip(points, points[1:] + points[:1]))) / 2
        distance = min(math.hypot(x, y) for x, y in points)
        if distance > RADIUS or area < minimum_area:
            return
        # Favor nearby footprints and landmarks without shipping the whole district.
        rank = distance / max(1, math.log10(area))
        buildings[way["id"]] = (rank, [height(tags), *coords])

    for way in snapshot["elements"]:
        collect(way)
    if args.buildings:
        for way in building_ways(args.buildings):
            collect(way)

    filename = "hero-buildings.json" if dense else "hero-buildings-original.json"
    asset = Path(__file__).resolve().parents[1] / "src/features/site" / filename
    footprints = [building for _, building in sorted(buildings.values())[:building_limit]]
    if not footprints:
        parser.error("No building footprints found near Simpang Lima")
    scene = {"square": square, "buildings": footprints, "walkways": walkways}
    asset.write_text(json.dumps(scene, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Wrote {len(footprints)} building footprints from OpenStreetMap")


if __name__ == "__main__":
    main()
