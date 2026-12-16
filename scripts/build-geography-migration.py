#!/usr/bin/env python3
"""
Build the SQL migration that loads every US county and Census place (incorporated places and
Census-designated places) for the 50 states and DC.

Sources (US Census Bureau, 2020 Census codes, pipe-delimited):
  https://www2.census.gov/geo/docs/reference/codes2020/national_county2020.txt
  https://www2.census.gov/geo/docs/reference/codes2020/national_place_by_county2020.txt

Optional, for places that cross county lines (US Census Bureau 2020 Gazetteer files, unzipped):
  https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2020_Gazetteer/2020_Gaz_place_national.zip
  https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2020_Gazetteer/2020_Gaz_counties_national.zip

Usage: python3 scripts/build-geography-migration.py COUNTY_FILE PLACE_BY_COUNTY_FILE OUT_SQL [GAZ_PLACE GAZ_COUNTY]

A place that spans several counties is assigned to the county whose internal point (from the Gazetteer) is
closest to the place's internal point, which is usually its main county. Without the Gazetteer files, the
first county listed is used.
Re-running the migration is safe: rows are matched on name or Census GEOID and never duplicated.
"""
import csv, re, sys
from collections import OrderedDict

EXCLUDE = {"60", "66", "69", "72", "74", "78"}  # territories: AS, GU, MP, PR, UM, VI

def rows(path):
    with open(path, encoding="utf-8-sig", errors="replace") as f:
        return list(csv.DictReader(f, delimiter="|"))

def q(s):
    return "'" + s.replace("'", "''") + "'"

COUNTY_SUFFIX = re.compile(r"\s+County$")
PLACE_SUFFIX = re.compile(
    r"\s+(city and borough|consolidated government \(balance\)|metropolitan government \(balance\)|"
    r"unified government \(balance\)|metro government \(balance\)|\(balance\)|urban county|municipality|"
    r"city|town|village|borough|township|plantation|corporation|CDP|comunidad|zona urbana)$"
)

def place_name(name):
    prev = None
    while prev != name:
        prev = name
        name = PLACE_SUFFIX.sub("", name).strip()
    return name

def points(path):
    """GEOID -> (lat, lon) from a Gazetteer file (tab-delimited, padded header)."""
    out = {}
    with open(path, encoding="utf-8-sig", errors="replace") as f:
        header = [h.strip() for h in f.readline().split("\t")]
        gi, la, lo = header.index("GEOID"), header.index("INTPTLAT"), header.index("INTPTLONG")
        for line in f:
            c = [x.strip() for x in line.split("\t")]
            out[c[gi]] = (float(c[la]), float(c[lo]))
    return out

def dist(a, b):
    import math
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))

def main(county_file, place_file, out, gaz_place=None, gaz_county=None):
    ppts = points(gaz_place) if gaz_place else {}
    cpts = points(gaz_county) if gaz_county else {}
    candidates = {}  # place GEOID -> every county GEOID it touches
    counties = []
    for r in rows(county_file):
        if r["STATEFP"] in EXCLUDE:
            continue
        counties.append((r["STATEFP"] + r["COUNTYFP"], r["STATE"], COUNTY_SUFFIX.sub("", r["COUNTYNAME"].strip())))
    places = OrderedDict()
    for r in rows(place_file):
        if r["STATEFP"] in EXCLUDE:
            continue
        geoid = r["STATEFP"] + r["PLACEFP"]
        candidates.setdefault(geoid, []).append(r["STATEFP"] + r["COUNTYFP"])
        if geoid in places:
            continue  # county chosen below
        kind = "CDP" if "census designated" in r["TYPE"].lower() else "INCORPORATED"
        places[geoid] = (geoid, r["STATE"], r["STATEFP"] + r["COUNTYFP"], place_name(r["PLACENAME"].strip()), kind)
    moved = 0
    for geoid, cs in candidates.items():
        if len(cs) > 1 and geoid in ppts and all(c in cpts for c in cs):
            best = min(cs, key=lambda c: dist(ppts[geoid], cpts[c]))
            g, st, cty, name, kind = places[geoid]
            if best != cty:
                places[geoid] = (g, st, best, name, kind)
                moved += 1
    multi = sum(len(cs) > 1 for cs in candidates.values())
    print(f"{multi} places cross county lines; {moved} assigned to a county other than the first listed")
    # One row per state + county + name: incorporated places win over a same-named CDP.
    seen = {}
    for p in sorted(places.values(), key=lambda p: (p[4] != "INCORPORATED", p[0])):
        seen.setdefault((p[1], p[2], p[3].lower()), p)
    final = sorted(seen.values(), key=lambda p: p[0])

    out_lines = [
        "-- All US counties and Census places (50 states + DC), from the US Census Bureau's 2020 Census codes.",
        f"-- {len(counties)} counties, {len(final)} places ({sum(p[4] == 'INCORPORATED' for p in final)} incorporated, {sum(p[4] == 'CDP' for p in final)} Census-designated).",
        "",
    ]
    for i in range(0, len(counties), 1000):
        chunk = counties[i:i + 1000]
        out_lines.append('INSERT INTO "County" ("id", "geoid", "stateId", "name")')
        out_lines.append('SELECT gen_random_uuid()::text, v.geoid, s."id", v.name FROM (VALUES')
        out_lines.append(",\n".join(f"  ({q(g)}, {q(a)}, {q(n)})" for g, a, n in chunk))
        out_lines.append(') AS v(geoid, abbr, name) JOIN "State" s ON s."abbreviation" = v.abbr')
        out_lines.append('ON CONFLICT ("stateId", "name") DO UPDATE SET "geoid" = EXCLUDED."geoid" WHERE "County"."geoid" IS NULL;')
        out_lines.append("")
    for i in range(0, len(final), 2000):
        chunk = final[i:i + 2000]
        out_lines.append('INSERT INTO "City" ("id", "geoid", "placeType", "stateId", "countyId", "name")')
        out_lines.append('SELECT gen_random_uuid()::text, v.geoid, v.kind::"PlaceType", s."id", k."id", v.name FROM (VALUES')
        out_lines.append(",\n".join(f"  ({q(g)}, {q(a)}, {q(c)}, {q(n)}, {q(t)})" for g, a, c, n, t in chunk))
        out_lines.append(') AS v(geoid, abbr, county_geoid, name, kind)')
        out_lines.append('JOIN "State" s ON s."abbreviation" = v.abbr JOIN "County" k ON k."geoid" = v.county_geoid')
        out_lines.append('ON CONFLICT ("stateId", "countyId", "name") DO UPDATE SET "geoid" = EXCLUDED."geoid", "placeType" = EXCLUDED."placeType" WHERE "City"."geoid" IS NULL;')
        out_lines.append("")
    with open(out, "w", encoding="utf-8") as f:
        f.write("\n".join(out_lines) + "\n")
    print(f"{len(counties)} counties, {len(final)} places written to {out}")

if __name__ == "__main__":
    if len(sys.argv) not in (4, 6):
        sys.exit(__doc__)
    main(*sys.argv[1:])
