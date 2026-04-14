# AGENTS.md — Flow Analyzer

Guidelines for AI agents working in this codebase.

For a quick reference on build commands and architecture, see **CLAUDE.md**.

## Project Overview

Flow Analyzer is a 3-tier application flow visualizer with client-side static code analysis. The frontend is built with React + Vite, and the backend is a Python Flask server that serves static files and provides a filesystem browsing API.

**Architecture:**
- `src/App.jsx` — Main React component (analysis engine + viewer, ~550 lines)
- `src/main.jsx` — React mount entry point
- `server.py` — Flask server for production (serves `dist/` + `/api/*` endpoints)
- `vite.config.js` — Vite build configuration
- `setup.sh` — Install script (npm deps, build, systemd service)
- `scripts/` — Release and version management scripts

## Build / Run Commands

```bash
# Development (hot reload, port 5173)
npm run dev

# Build for production (creates dist/)
npm run build

# Preview production build locally (port 4173)
npm run preview

# Run production server manually
python3 server.py --port 8090 --root ~

# Run full setup (installs deps, builds, creates systemd service)
sudo bash setup.sh --port 8090

# Create release tarball
npm run release  # or: bash scripts/release.sh

# Bump version
npm run bump-patch  # or: bash scripts/bump-version.sh patch
npm run bump-minor  # or: bash scripts/bump-version.sh minor
```

## Testing

**Currently no tests.** When adding tests:
- Use Vitest (compatible with Vite, drop-in Jest replacement)
- Place test files next to source: `App.test.jsx`, `main.test.jsx`
- Run single test: `npx vitest run src/App.test.jsx`
- Run all tests: `npx vitest run`

## Linting / Formatting

**No config currently.** Recommended setup:
```bash
# Install
npm install --save-dev eslint prettier eslint-plugin-react

# Format check
npx prettier --check "src/**/*.{js,jsx}"

# Format fix
npx prettier --write "src/**/*.{js,jsx}"

# Lint
npx eslint src/
```

## Code Style Guidelines

### JavaScript / JSX

**Imports:**
```javascript
// React first
import { useState, useRef } from "react";

// Then 3rd party
import axios from "axios";

// Then local (use relative paths)
import { parseCode } from "./parser.js";
```

**Formatting:**
- No semicolons (match existing code style)
- Single quotes for strings (consistency with existing code)
- 2-space indentation
- Inline styles (no CSS files) — project uses the inline pattern

**Components:**
- Functional components with hooks (no class components)
- Component names: PascalCase (`App`, `FlowChart`, `FileCard`)
- Named exports preferred, avoid `default` except for entry points

**Naming:**
- Variables/functions: `camelCase`
- Constants: `UPPER_SNAKE_CASE` (e.g., `COLORS`, `LANG_DETECT`)
- Boolean variables: use `is`, `has`, `should` prefixes (`isDir`, `hasDB`, `skipDir`)
- Event handlers: use `handle` prefix (`handleDrop`, `handleClick`)

**No Comments:**
- This codebase removes all inline comments from production code (docstrings in Python acceptable)
- Code should be self-documenting through clear naming

**Error Handling:**
```javascript
// Use try/catch for async operations
try {
  const data = await fetchData();
  setFiles(data);
} catch (err) {
  setError(err.message);
}

// Validate input early
if (!path) {
  return null;
}
```

**Regex Safety:**
- Reset regex.lastIndex in loops (already done in existing code)
- Use case-insensitive flags where appropriate
- Cache compiled regex when used repeatedly

### Python

**Style:** PEP 8, 4-space indentation, max line length 88 (Black default)

**Imports:**
```python
# Standard library first
import os
import sys
from pathlib import Path

# Third party
from flask import Flask, request, jsonify

# Local (none currently)
```

**Type Hints:** 
- Use Python 3.10+ union syntax (`Path | None` instead of `Optional[Path]`)
- Add return types to public functions

```python
def safe_resolve(rel_path: str) -> Path | None:
    """Resolve rel_path under PROJECT_ROOT, returning None on traversal."""
    ...

def is_text(name: str) -> bool:
    """Check if file is text based on extension."""
    ...
```

**Error Handling:**
```python
# Return None/empty on expected errors
try:
    resolved = (PROJECT_ROOT / rel_path).resolve()
    resolved.relative_to(PROJECT_ROOT.resolve())
    return resolved
except (ValueError, Exception):
    return None

# Raise on unexpected/config errors
if not PROJECT_ROOT.is_dir():
    print(f"ERROR: Root directory not found: {PROJECT_ROOT}")
    sys.exit(1)
```

**Environment/Config:**
- Use `argparse` for CLI args (already implemented)
- No hardcoded secrets or paths
- Constants defined at module level (`MAX_FILES`, `SKIP_DIRS`, etc.)

### Shell Scripts

**Bash Mode:** Always use strict mode
```bash
#!/usr/bin/env bash
set -euo pipefail
```

**Naming:**
- Variables: `UPPER_SNAKE_CASE` for constants, `snake_case` for locals
- Functions: `snake_case()`
- Use `log()`, `warn()`, `err()` helper functions

**Colors:**
```bash
RED='\033[0;31m'
GREEN='\033[0;32m'
NC='\033[0m'  # No Color
```

**Safety:**
- Quote all variables (`"$VAR"`, not `$VAR`)
- Use `[[ ]]` for conditions (not `[ ]`)
- Use `$(command)` for substitution (not backticks)
- Check if commands exist: `command -v node &>/dev/null || err "Node not found"`

## Architecture Notes

1. **Client-side analysis** — All code parsing runs in the browser via regex extractors. The server only serves static files and browses the filesystem.

2. **No API keys** — The only external call is the optional "AI Enhance" feature, which calls Claude API with a user-provided key.

3. **3-tier flowchart** — Files are classified by role (entry, routes, models, etc.), then organized into system/module/component levels.

4. **File classification** — Based on path patterns and detected features (see `classifyFile` function).

5. **React hook dependencies** — Always list all dependencies in `useEffect`, `useCallback`, `useMemo`.

## Common Tasks

**Add new language support:**
1. Add language code to `LANG_DETECT` dict in `App.jsx`
2. Add regex patterns to `EXTRACTORS` dict
3. Handle new patterns in `extractFeatures()` function

**Add new file role:**
1. Add detection logic to `classifyFile()` function
2. Add metadata to `ROLE_META` dict
3. Add entry to `COLORS` dict

**Add API endpoint:**
1. Add route to `server.py` before the static catch-all
2. Use `jsonify()` for responses
3. Validate paths with `safe_resolve()` to prevent traversal

**Modify build process:**
- Edit `vite.config.js` for build changes
- Update `scripts/release.sh` for release packaging changes