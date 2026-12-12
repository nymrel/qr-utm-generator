"""Build direct accessible rail patterns from a downloaded TriMet GTFS zip."""
import csv
import io
import json
import sys
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile


def rows(name):
    with archive.open(name + ".txt") as file:
        yield from csv.DictReader(io.TextIOWrapper(file, encoding="utf-8-sig"))


with ZipFile(sys.argv[1]) as archive:
    feed = next(rows("feed_info"))
    lines = {r["route_id"]: r["route_long_name"].split()[1] for r in rows("routes")
             if r["route_long_name"].startswith("MAX ")}
    trips = {t["trip_id"]: lines[t["route_id"]] for t in rows("trips")
             if t["route_id"] in lines and t["wheelchair_accessible"] == "1"}
    stops = {s["stop_id"]: s["stop_name"].removesuffix(" MAX Station")
             for s in rows("stops") if s["wheelchair_boarding"] == "1"}
    paths = defaultdict(list)
    for r in rows("stop_times"):
        if r["trip_id"] not in trips or r["stop_id"] not in stops:
            continue
        if r["pickup_type"] in ("0", "") and r["drop_off_type"] in ("0", ""):
            paths[r["trip_id"]].append((int(r["stop_sequence"]), int(r["stop_id"])))

patterns = sorted({(trips[trip], tuple(stop for _, stop in sorted(path)))
                   for trip, path in paths.items() if len(path) > 1})
names = {stop: stops[str(stop)] for _, path in patterns for stop in path}
data = dict(start=feed["feed_start_date"], end=feed["feed_end_date"],
            names=names, patterns=patterns)
assert len(names) > 100 and len({line for line, _ in patterns}) == 5
Path(__file__).with_name("rail.js").write_text(
    "const rail = " + json.dumps(data, sort_keys=True) + ";\n", encoding="utf-8")
print(len(names), "platforms,", len(patterns), "patterns")
