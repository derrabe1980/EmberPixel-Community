"""Bundle modular EmberPixel source to the standalone, offline index.html."""
from pathlib import Path
import argparse, re
ROOT=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser()
parser.add_argument("--check",action="store_true")
args=parser.parse_args()
shell=(ROOT/"src/shell.html").read_text(encoding="utf-8")
output=re.sub(r"@@MODULE:([^@]+)@@",lambda m:(ROOT/m.group(1)).read_text(encoding="utf-8"),shell)
p=ROOT/"index.html"
if args.check:
    if p.read_text(encoding="utf-8")!=output:
        raise SystemExit("index.html is stale. Run python tools/build.py.")
    print("Standalone bundle matches source.")
else:
    p.write_text(output,encoding="utf-8",newline="\n")
    print("Built index.html")
