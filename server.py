#!/usr/bin/env python3
"""
Flow Analyzer — Static file server + filesystem browse API
Serves the Vite-built frontend on the LAN and exposes local project browsing.
"""

import os
import sys
import argparse
from pathlib import Path
from flask import Flask, send_from_directory, request, jsonify

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DIST_DIR = os.path.join(BASE_DIR, "dist")

# Mirrors the frontend skip logic in processFiles
SKIP_DIRS = {"node_modules", ".git", "__pycache__", "vendor", ".next", "dist", "build", ".egg-info", ".venv", "venv", ".mypy_cache", ".pytest_cache"}
TEXT_EXT = {"js","jsx","ts","tsx","py","rb","go","rs","java","kt","swift","c","cpp","h","hpp","cs","php","html","css","scss","less","vue","svelte","json","yaml","yml","toml","xml","sql","sh","bash","lua","r","ex","exs","hs","clj","scala","zig","md","txt","ini","cfg","conf","env","graphql","proto","prisma"}
TEXT_NAMES = {"makefile","dockerfile","gemfile","rakefile","procfile"}
MAX_FILES = 500
MAX_FILE_SIZE = 500_000  # 500 KB

# Set by main() after arg parse
PROJECT_ROOT = Path.home()

app = Flask(__name__, static_folder=DIST_DIR, static_url_path="")


def safe_resolve(rel_path: str) -> Path | None:
    """Resolve rel_path under PROJECT_ROOT, returning None on traversal."""
    try:
        resolved = (PROJECT_ROOT / rel_path).resolve()
        resolved.relative_to(PROJECT_ROOT.resolve())  # raises ValueError if outside
        return resolved
    except (ValueError, Exception):
        return None


def is_text(name: str) -> bool:
    ext = name.rsplit(".", 1)[-1].lower() if "." in name else ""
    return ext in TEXT_EXT or name.lower() in TEXT_NAMES


# ─── API routes (must be registered before the catch-all) ───────────────────

@app.route("/api/project-root")
def api_project_root():
    """Return the configured root label so the frontend can detect server support."""
    return jsonify({"root": str(PROJECT_ROOT), "label": PROJECT_ROOT.name or str(PROJECT_ROOT)})


@app.route("/api/browse")
def api_browse():
    """List directory entries under PROJECT_ROOT."""
    rel = request.args.get("path", "")
    target = safe_resolve(rel) if rel else PROJECT_ROOT.resolve()
    if target is None or not target.is_dir():
        return jsonify({"error": "Invalid path"}), 400
    entries = []
    try:
        for item in sorted(target.iterdir(), key=lambda p: (p.is_file(), p.name.lower())):
            if item.name.startswith("."):
                continue
            entries.append({
                "name": item.name,
                "path": str(item.relative_to(PROJECT_ROOT.resolve())),
                "isDir": item.is_dir(),
                "skip": item.is_dir() and item.name in SKIP_DIRS,
            })
    except PermissionError:
        return jsonify({"error": "Permission denied"}), 403
    return jsonify({"entries": entries, "path": str(target.relative_to(PROJECT_ROOT.resolve()))})


@app.route("/api/load-project", methods=["POST"])
def api_load_project():
    """Recursively read all eligible source files under a directory."""
    data = request.get_json(silent=True) or {}
    rel = data.get("path", "")
    target = safe_resolve(rel) if rel else PROJECT_ROOT.resolve()
    if target is None or not target.is_dir():
        return jsonify({"error": "Invalid path"}), 400

    files = []
    root_resolved = PROJECT_ROOT.resolve()

    def walk(d: Path):
        if len(files) >= MAX_FILES:
            return
        try:
            items = sorted(d.iterdir(), key=lambda p: p.name.lower())
        except PermissionError:
            return
        for item in items:
            if item.name.startswith("."):
                continue
            if item.is_dir():
                if item.name not in SKIP_DIRS:
                    walk(item)
            elif item.is_file() and is_text(item.name) and item.stat().st_size <= MAX_FILE_SIZE:
                try:
                    content = item.read_text(encoding="utf-8", errors="strict")
                    files.append({
                        "name": item.name,
                        "path": str(item.relative_to(root_resolved)),
                        "content": content,
                        "size": item.stat().st_size,
                    })
                except (UnicodeDecodeError, PermissionError):
                    pass

    walk(target)
    return jsonify({"files": files, "count": len(files)})


# ─── Static SPA routes ───────────────────────────────────────────────────────

@app.route("/")
def index():
    return send_from_directory(DIST_DIR, "index.html")


@app.route("/<path:path>")
def static_files(path):
    """Serve static assets; fall back to index.html for SPA routing."""
    file_path = os.path.join(DIST_DIR, path)
    if os.path.isfile(file_path):
        return send_from_directory(DIST_DIR, path)
    return send_from_directory(DIST_DIR, "index.html")


def main():
    global PROJECT_ROOT
    parser = argparse.ArgumentParser(description="Flow Analyzer server")
    parser.add_argument("--host", default="0.0.0.0", help="Bind address (default: 0.0.0.0)")
    parser.add_argument("--port", type=int, default=8090, help="Port (default: 8090)")
    parser.add_argument("--root", default=str(Path.home()), help="Root directory for project browsing (default: ~)")
    parser.add_argument("--debug", action="store_true", help="Enable debug mode")
    args = parser.parse_args()

    PROJECT_ROOT = Path(args.root).expanduser().resolve()
    if not PROJECT_ROOT.is_dir():
        print(f"ERROR: Root directory not found: {PROJECT_ROOT}")
        sys.exit(1)

    if not os.path.isdir(DIST_DIR):
        print(f"ERROR: Build directory not found at {DIST_DIR}")
        print("Run 'npm run build' first to generate static files.")
        sys.exit(1)

    print(f"Flow Analyzer serving on http://{args.host}:{args.port}")
    print(f"  Static files: {DIST_DIR}")
    print(f"  Browse root:  {PROJECT_ROOT}")
    app.run(host=args.host, port=args.port, debug=args.debug)


if __name__ == "__main__":
    main()
