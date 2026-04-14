# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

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

# Full setup (install deps, build, create systemd service)
sudo bash setup.sh --port 8090

# Service management
sudo systemctl start flow-analyzer
sudo systemctl stop flow-analyzer
sudo systemctl status flow-analyzer
journalctl -u flow-analyzer -f
```

## Testing

No tests currently. When adding tests, use Vitest:
- Test files next to source: `App.test.jsx`
- Run single test: `npx vitest run src/App.test.jsx`
- Run all tests: `npx vitest run`

## Architecture

```
flow-analyzer/
├── src/
│   ├── main.jsx        # React mount entry (~10 lines)
│   └── App.jsx         # Full application (~560 lines)
├── server.py           # Flask static file server + /api/* endpoints
├── vite.config.js      # Vite config (proxy /api → :8090)
├── setup.sh            # Install, build, systemd service setup
└── dist/               # Built static files (generated)
```

**Key architectural decisions:**

1. **Single-file frontend** — All React logic is in `src/App.jsx`. The analysis engine, flowchart generation, and viewer components are self-contained.

2. **Client-side analysis** — Code parsing runs entirely in the browser via regex extractors (`EXTRACTORS` dict). The server only serves static files and provides filesystem browsing.

3. **3-tier flowchart model**:
   - Tier 1: System overview (files grouped by role)
   - Tier 2: Module detail (individual files)
   - Tier 3: Component detail (functions/classes within files)

4. **File role classification** — `classifyFile()` assigns roles (entry, routes, models, middleware, auth, database, services, ui, config, utils) based on path patterns and detected features.

5. **No external API required** — The only external call is the optional "AI Enhance" button, which uses a user-provided Claude API key.

## Server API

| Endpoint | Description |
|----------|-------------|
| `GET /api/project-root` | Returns configured root label |
| `GET /api/browse?path=` | Lists directory entries |
| `POST /api/load-project` | Recursively reads source files (max 500 files, 500KB each) |

All paths are validated against the configured root to prevent directory traversal.

## Code Style

See `AGENTS.md` for detailed style guidelines (JSX formatting, Python conventions, shell scripts). Key points:

- **JSX**: No semicolons, single quotes, 2-space indent, inline styles (no CSS files)
- **React**: Functional components with hooks, named exports preferred
- **Python**: PEP 8, 4-space indent, 88 char line length, type hints (`Path | None`)
- **No comments** in production code — self-document through naming

## Common Modifications

**Add language support:**
1. Add entry to `LANG_DETECT` dict (extension → language)
2. Add regex patterns to `EXTRACTORS` dict
3. Handle extracted features in `extractFeatures()`

**Add file role:**
1. Add detection logic to `classifyFile()`
2. Add metadata to `ROLE_META`
3. Add color to `COLORS`

**Add server endpoint:**
1. Add route to `server.py` before the static catch-all
2. Use `jsonify()` for responses
3. Validate paths with `safe_resolve()`

## Related Documentation

- `README.md` — User-facing documentation
- `AGENTS.md` — Detailed code style and conventions