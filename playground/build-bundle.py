#!/usr/bin/env python3
"""Package a built plugin and its demo Blueprint for WordPress Playground."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('plugin_zip', type=Path)
parser.add_argument('output', type=Path)
args = parser.parse_args()
blueprint = Path(__file__).with_name('blueprint.json')
json.loads(blueprint.read_text())
with ZipFile(args.plugin_zip) as plugin:
    files = set(plugin.namelist())
    required = {'plugin.php', 'build/index.js', 'build/index.css', 'build/index.asset.php'}
    if not any(all(prefix + name in files for name in required) for prefix in ('pigment/', '')):
        raise SystemExit('Plugin ZIP must contain Pigment PHP and compiled assets.')
    if plugin.testzip():
        raise SystemExit('Invalid plugin ZIP.')
args.output.parent.mkdir(parents=True, exist_ok=True)
with ZipFile(args.output, 'w', ZIP_DEFLATED) as bundle:
    bundle.write(blueprint, 'blueprint.json')
    bundle.write(args.plugin_zip, 'pigment.zip')
print(args.output)
