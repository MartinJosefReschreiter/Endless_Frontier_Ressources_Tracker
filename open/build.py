#!/usr/bin/env python3
"""Build the open (standalone) version of the tracker.

Usage:
    python3 open/build.py <folder with the artifact's files> [output folder]

The input folder holds either the single-file export of the claude.ai artifact
(index.html plus atk-data.js, wsv-data.js, bingo-data.js, relic-data.js,
fossil-data.js, unit-img.js) or the split layout from tools/split_artifact.py
(index.html plus css/, js/, data/). In both, the adapter tag goes before the
first <script> in index.html (in the split layout: before js/overlay.js). The output folder (default: dist/)
gets the same files, with claude-adapter.js loaded before the tracker's own
scripts, and the vendored Anthropic SDK next to it.

The claude.ai artifact itself is not touched.
"""
import json
import pathlib
import shutil
import sys

HERE = pathlib.Path(__file__).resolve().parent
TAG = '<script src="claude-adapter.js"></script>\n'


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    src = pathlib.Path(sys.argv[1]).resolve()
    out = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else "dist").resolve()
    page = src / "index.html"
    if not page.is_file():
        print(f"missing {page}")
        return 1

    html = page.read_text(encoding="utf-8")
    if TAG.strip() in html:
        print("index.html already loads the adapter")
    else:
        i = html.find("<script")
        if i < 0:
            print("no <script> found in index.html")
            return 1
        html = html[:i] + TAG + html[i:]

    out.mkdir(parents=True, exist_ok=True)
    (out / "index.html").write_text(html, encoding="utf-8")
    # Copy everything else as-is: works for the single-file export (data files
    # next to index.html) and for the split layout (css/, js/, data/ folders).
    for f in src.iterdir():
        if f.name == "index.html" or f.name.startswith("."):
            continue
        if f.is_dir():
            shutil.copytree(f, out / f.name, dirs_exist_ok=True)
        else:
            shutil.copy2(f, out / f.name)
    shutil.copy2(HERE / "claude-adapter.js", out / "claude-adapter.js")
    (out / "vendor").mkdir(exist_ok=True)
    for f in (HERE / "vendor").iterdir():
        shutil.copy2(f, out / "vendor" / f.name)
    # Classic-script copy of the SDK for pages opened from disk (file://), where
    # module imports are blocked. claude-adapter.js only loads it as a fallback.
    sdk = (HERE / "vendor" / "anthropic-sdk.mjs").read_text(encoding="utf-8")
    (out / "vendor" / "anthropic-sdk.js").write_text(
        "window.__EFRT_SDK_SRC=" + json.dumps(sdk) + ";\n", encoding="utf-8")
    print(f"built {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
