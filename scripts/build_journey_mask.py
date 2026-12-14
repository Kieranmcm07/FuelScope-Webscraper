"""Derive a coarse local UK coverage check from the existing ONS ITL1 spans.

Source: Office for National Statistics licensed under the Open Government Licence v3.0.
Contains OS data © Crown copyright and database right 2021. See docs/PROGRESS.md.
"""
import gzip
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
with gzip.open(root/'backend/itl1-2021.json.gz') as source:
    spans = json.load(source)

# Each 0.02 degree row contains pairs of first/last occupied columns.
mask = [set() for _ in range(600)]
for row, segments in spans.items():
    y = int(row)//20 - 2450
    if 0 <= y < len(mask):
        for west, east, _ in segments:
            mask[y].update(range(west//2000, east//2000+1))
rows = []
for occupied in mask:
    pairs = []
    for x in sorted(occupied):
        if not pairs or x > pairs[-1]+1:
            pairs.extend([x, x])
        else:
            pairs[-1] = x
    rows.append(pairs)
(root/'frontend/src/ukCoverage.json').write_text(json.dumps(rows, separators=(',', ':'))+'\n')
