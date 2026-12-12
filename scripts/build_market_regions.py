"""Offline only. Convert the ONS ITL1 January 2021 BGC WGS84 GeoJSON to interior spans.

Source: Office for National Statistics licensed under the Open Government Licence v.3.0
Contains OS data © Crown copyright and database right 2021. See docs/PROGRESS.md.
"""
import gzip
import json
import math
import sys
from collections import defaultdict
from pathlib import Path


def interior(geometry):
    # Scan each polygon at the centre of each 0.001 degree latitude strip.
    # Even/odd intersections include islands and exclude holes. Discard any
    # longitude touched by an edge anywhere in the strip, plus a safety margin.
    crossings, edges = defaultdict(list), defaultdict(list)
    polygons = geometry['coordinates']
    if geometry['type'] == 'Polygon':
        polygons = [polygons]
    for polygon in polygons:
        for ring in polygon:
            for (x, y), (u, v) in zip(ring, ring[1:]):
                if y > v:
                    x, y, u, v = u, v, x, y
                y, v = y*1000, v*1000
                slope = (u-x)/(v-y) if y != v else 0
                for row in range(math.floor(y-.3), math.floor(v+.3)+1):
                    if y <= row+.5 < v:
                        crossings[row].append(x+slope*(row+.5-y))
                    a = x+slope*(max(row-.3, y)-y)
                    b = x+slope*(min(row+1.3, v)-y) if v != y else u
                    edges[row].append((min(a,b)-.0006, max(a,b)+.0006))
    for row, hits in crossings.items():
        hits.sort()
        if len(hits)%2:
            raise ValueError('Unclosed polygon')
        cuts = sorted(edges[row])
        pos = 0
        for start, end in zip(hits[::2], hits[1::2]):
            while pos < len(cuts) and cuts[pos][0] < end:
                left, right = cuts[pos]
                if left > start:
                    yield row, start, left
                start = max(start, right)
                if right > end:
                    break
                pos += 1
            if start < end:
                yield row, start, end


def build(source):
    rows = defaultdict(list)
    codes = set()
    for feature in json.loads(source.read_bytes())['features']:
        code = feature['properties']['ITL121CD']
        codes.add(code)
        for row, left, right in interior(feature['geometry']):
            lo, hi = math.ceil(left*100000), math.floor(right*100000)
            if hi > lo:
                rows[row].append((lo, hi, code))
    if codes != {'TL'+letter for letter in 'CDEFGHIJKLMN'}:
        raise ValueError('Expected all 12 UK regions')
    raw = json.dumps(rows, sort_keys=True, separators=(',', ':')).encode()
    return gzip.compress(raw, mtime=0)


if __name__ == '__main__':
    (Path(__file__).resolve().parents[1]/'backend'/'itl1-2021.json.gz').write_bytes(build(Path(sys.argv[1])))
