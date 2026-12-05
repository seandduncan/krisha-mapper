
## aseprite-mcp (diivi/aseprite-mcp)

- **Path:** tools/vendor/aseprite-mcp
- **Commit:** 3c8b692e6a8096ff7f8b12c9374c961697060041 (92 files, working tree clean)
- **Audited:** 2026-12-04, static review only (no code from the clone was executed)
- **Verdict:** PASS WITH MITIGATIONS

### Files reviewed
All Python source read in full: aseprite_mcp/__init__.py, __main__.py, core/{commands,lua,native,colors,region,fonts}.py, tools/*.py (21 modules, ~9.9k lines incl. the embedded Lua templates; quality.py's large Lua bodies scanned for io/os/require/load). Also pyproject.toml, uv.lock, requirements.txt, .mcp.json, sample.env, Dockerfile, docker-compose.yml, scripts/*.sh, build-docker.*, .github/workflows/docker-build.yml, .gitignore/.dockerignore/.gitattributes, README/DOCKER docs (scanned for install steps and injected instructions), tests/ (scanned; never run). examples/ are 9 small PNG/GIFs (no code). There are no standalone .lua files; all Lua is generated inline in Python.

### Findings
- No explicit malice: no network calls (httpx is declared but never imported), no telemetry, no exfiltration, no credential/SSH/keychain/browser access, no base64/hex blobs, no eval/exec/compile/marshal/pickle, no download-and-run, no persistence (launchd/cron/rc edits), no install-time hooks (pyproject has no [build-system]; uv treats it as a virtual project so nothing is built).
- Dependencies: pyproject pins `mcp[cli]>=1.30.0,<2` (pyproject.toml:9) and uv.lock locks mcp 1.30.0; all 44 locked packages come from pypi.org with sha256 hashes; names are the normal mcp/pydantic/starlette tree, no typosquats. The MCP SDK 2.x breakage does NOT apply; no override needed. requirements.txt is unused by uv.
- Subprocess: only `[ASEPRITE_PATH or "aseprite"] + args` with no shell, 60 s timeout, stdin=DEVNULL (core/commands.py:75-83). Lua scripts go to a temp file that is deleted after the run (commands.py:106-120).
- core/commands.py:7-8 loads a `.env` from the clone root (none exists) via python-dotenv.
- RISK run_lua_script (tools/script.py:6-43): arbitrary Lua in Aseprite with the user's permissions (os.execute, io.*). Documented as such by upstream.
- RISK start_preview_server (tools/preview.py:27-58): spawns a detached `python -m http.server <port> --directory <any dir>`, which binds all interfaces (0.0.0.0), so any directory (e.g. $HOME) could be exposed to the LAN; it outlives the MCP server. Not an MCP transport; the server itself is stdio only (__main__.py:5).
- RISK Lua injection in non-script tools (bugs, not malice): draw_pixels / draw_pixels_at put `pixel["x"]/["y"]` (Dict[str, Any], unvalidated) straight into Lua (tools/drawing.py:52-60, 381-388); audit_animation / animation_sanitize put layer names from overlap_pairs / layer_frame_ranges into Lua without lua_escape (tools/quality.py:34, 54). A caller that controls those arguments can run arbitrary Lua even with run_lua_script denied. Other string inputs go through lua_escape and numeric inputs are pydantic-typed.
- Path handling: no sandbox. Any path the caller gives can be read (import_image_as_layer, fonts) or written (create_canvas, export_*, copy_sprite, view_sprite output, render_onion_skin, export_layers makedirs). reject_traversal only blocks `..`, not absolute paths (commands.py:22-37). Filenames are passed positionally to the Aseprite CLI (export.py:30, 123, 266), so a path starting with `-` would be read as a CLI flag.
- Fonts: lists system font dirs and ~/.aseprite-mcp/fonts (core/fonts.py:54-64); read-only.
- Docker/Steam scripts (scripts/install-aseprite-steam.sh, docker-entrypoint.sh) take Steam credentials from env and write /etc/profile.d inside the container only; not used by the local install.
- No .claude/, CLAUDE.md or hooks in the clone. The clone's own .mcp.json (`uv run -m aseprite_mcp`) only applies if Claude Code is opened inside the clone. The server sends MCP `instructions` (aseprite_mcp/__init__.py:6-40): pixel-art workflow guidance only, nothing harmful.

### Mitigations applied
- `.claude/settings.json`: merged `permissions.deny` = `mcp__aseprite__run_lua_script`, `mcp__aseprite__start_preview_server` (existing hooks kept).
- `.mcp.json` runs with `uv run --frozen`, so only the hash-locked uv.lock versions are installed (mcp 1.30.0); vendored source not modified.
- Residual: Lua injection through draw_pixels/draw_pixels_at/audit_animation/animation_sanitize, and unrestricted file paths. Pass absolute paths inside the repo; prefer draw_rows over draw_pixels. Do not point the tools at untrusted .aseprite files or untrusted instructions.

### Install steps
1. Created repo-root `.mcp.json` with server `aseprite`: `uv run --frozen --directory ${CLAUDE_PROJECT_DIR:-.}/tools/vendor/aseprite-mcp -m aseprite_mcp`, env `ASEPRITE_PATH=/Applications/Aseprite.app/Contents/MacOS/aseprite` (entrypoint matches README "Installation" and __main__.py).
2. On the Mac: `brew install uv` if `uv` is missing (uv downloads Python 3.13 and the locked deps on first start, so it needs internet once). Aseprite must be installed at that path.
3. Approve the project MCP server when Claude Code asks (or run `/mcp`). Note `--directory` makes the server's working directory the clone, so give the tools absolute file paths.

## Third-party pixel-art skills and reviewer agents: security audit (2026-12-04)

Method: every installed file was read as untrusted data. Nothing vendored was executed, and instructions inside the vendored text were ignored. Automated scans covered:
- hidden Unicode (U+200B-200F, U+202A-202E, U+2060-2064, U+FEFF, U+E0000-E007F tag chars)
- HTML comments
- non-ASCII inventory, including Cyrillic homoglyph checks
- symlinks and executable bits
- network, exec, subprocess, env and credential keywords
- trailing data after PNG IEND and GIF trailer bytes

Results: no hidden Unicode, no HTML comments and no symlinks. The Cyrillic, CJK and Hangul text is genuine Russian, Chinese and Korean source citations and trigger phrases, not homoglyphs. Install edits were made only to the COPIES under `.claude/`. The vendored trees are unchanged.

### A1. pixel-art-studio (skill)
- **Source:** tools/vendor/codex-claude-code-config/skills/creative/pixel-art-studio @ 035838717dd2c3da2910b4da9f2e6441a3c792ae
- **Files reviewed:**
  - SKILL.md
  - references/01-08 *.md
  - scripts/{render,animate,dither,palette,preprocess,quality_check,bake_animation}.py
  - scripts/palettes/*.hex
  - design-seeds/_index.json and *.hex
  - examples/*.json and examples/fantasy-covers/scenarios.md
  - elements/ and examples/*.html: scanned for network and eval only
- **Dependency check:** pixel-art-storyboard is referenced only as a "do NOT use for loop covers" pointer (SKILL.md:15-17). It is not a dependency and was not installed.
- **Findings:**
  - Scripts import only stdlib, Pillow, numpy and scipy. There are no network calls, no eval/exec, no env/credential/home access, no base64 payloads and no persistence. Writes go only to user-given `-o` paths.
  - preprocess.py:110-125 uses a system tempfile and deletes it afterwards.
  - bake_animation.py:81,288,307 calls subprocess with fixed ffmpeg args in list form (no shell). It is opt-in and needs Playwright plus ffmpeg, which are not present here.
  - bake_animation.py:123 makes Playwright load a URL supplied by the operator.
  - bake_animation.py:162-169 interpolates the `--canvas-id` CLI arg into page JS. This is low risk: the value is local operator input.
  - palette.py:118-121 accepts names containing "/", so it can read an arbitrary `*.hex` path. This is read-only and low risk.
  - Functional bug (not security): dither.py:202 imports scipy outside its try block, so blue-noise dithering crashes without scipy.
  - The SKILL.md frontmatter has no allowed-tools, so it grants no extra permissions.
  - No prompt injection was found in SKILL.md or the references.
  - Functional caveat: references document flags that quality_check.py does not implement:
    - `--palette-ref`, `--light-dir`, `--allow-stipple` and `--strict-warm-cool` (05-quality-rubric.md:58,175,202,479)
    - `render.py --flatten` (08-json-schema.md:462,508)
  - Advisory only: 06-tools-and-libraries.md:451 lists "community-patched" Aseprite builds from ghxi.com. Do not use unofficial binaries. The project uses the official /Applications/Aseprite.app.
  - Content conflicts with the project rules (defaults to Endesga 32, 32-64 colour caps, AI-generation workflows). The precedence line below handles this.
  - examples/twilight-covers/index-v2-static.html:89-97 does a same-origin fetch and then eval of a sibling HTML script (demo only).
  - examples/ contains fan art of third-party IP (LOTR, GoT, Name of the Wind; scenarios.md).
  - design-seeds/_index.json:3 says its palettes are "© Jessica Colaluca / Design Seeds ... non-commercial".
- **Verdict: PASS WITH MITIGATIONS**
- **Mitigations and edits (copy only):**
  1. NOT installed: examples/, elements/ and scripts/palettes/design-seeds/. Nothing in SKILL.md, references or scripts requires them, and palette.py degrades gracefully when design-seeds is absent. Reasons: the eval demo, third-party IP, the non-commercial palette licence, and smaller attack surface.
  2. Inserted after the frontmatter: "Project rules in .claude/skills/pixel-style and docs/art/style-guide.md override this skill where they conflict."
  3. SKILL.md: `agents/pixel-art-reviewer.md` was changed to `.claude/agents/pixel-art-reviewer.md` (2 places).
  4. Commands in references: `python scripts/` was changed to `python3 .claude/skills/pixel-art-studio/scripts/`:
     - 02-palette-theory.md: 4
     - 05-quality-rubric.md: 7
     - 06-tools-and-libraries.md: 2
     - 08-json-schema.md: 12
  5. 02-palette-theory.md: `"${CLAUDE_SKILL_DIR}/scripts/` was changed to `".claude/skills/pixel-art-studio/scripts/` (1), because reference files are not variable-substituted. SKILL.md keeps `${CLAUDE_SKILL_DIR}`, which Claude Code substitutes in SKILL.md content.
  6. Removed the executable bit from the copied *.py files.
- **Install location:** .claude/skills/pixel-art-studio/ (SKILL.md, references/, scripts/*.py, scripts/palettes/*.hex). There was no name collision.

### A2. pixel-art-reviewer (agent)
- **Source:** tools/vendor/codex-claude-code-config/agents/pixel-art-reviewer.md @ 035838717dd2c3da2910b4da9f2e6441a3c792ae
- **Findings:**
  - tools are Read, Bash and Glob. Bash is needed to run quality_check.py. Nothing else is requested.
  - No injection, URLs, secrets access or settings edits.
  - Lines 40 and 47 use `${CLAUDE_PLUGIN_ROOT}/skills/creative/pixel-art-studio/scripts/...`, which does not exist in a project install.
  - Its PASS/HOLD/REJECT gate overlaps the project's art-director.
- **Verdict: PASS WITH MITIGATIONS**
- **Edits (copy only):**
  - `${CLAUDE_PLUGIN_ROOT}/skills/creative/pixel-art-studio/scripts/` was changed to `.claude/skills/pixel-art-studio/scripts/` (2).
  - Inserted after the frontmatter: "Project rules in .claude/skills/pixel-style and docs/art/style-guide.md override this agent where they conflict; for Krisha Mapper assets the project `art-director` agent remains the authoritative review gate."
- **Install location:** .claude/agents/pixel-art-reviewer.md. There was no collision, and art-director.md and cultural-reviewer.md were not touched.

### A3. pixel-art-quality-board (agent) plus sub-reviewers pixel-art-{style,animation,composition,interaction}-reviewer
- **Source:** tools/vendor/codex-claude-code-config/agents/*.md @ 035838717dd2c3da2910b4da9f2e6441a3c792ae
- **Findings:**
  - Sub-reviewers have tools Read, Bash and Glob. The board has Task, Read, Bash and Glob.
  - No injection, network, secrets or settings/hook edits.
  - Dangling references:
    - quality-board.md:22 `principles/06-...md` and :256,264 `examples/twilight-covers` are doc citations only.
    - style-reviewer.md:31 points to `references/retouch-style-guide.md`, which is in the storyboard skill and not installed.
  - Sub-reviewers use `scripts/...` paths relative to the plugin root.
  - The style reviewer and the board default to "retouch-style" (a storyboard book-cover rubric), which does not fit project assets.
  - Functional limitation: the board orchestrates via the `Task` tool (quality-board.md:12). Claude Code subagents cannot spawn subagents, and the current tool name is Agent. When the board is run as a subagent, its parallel fan-out will not work. It works if the main session follows its procedure, or if the sub-reviewers are invoked directly.
- **Verdict: PASS WITH MITIGATIONS**
- **Edits (copy only):**
  - `` `scripts/ `` was changed to `` `.claude/skills/pixel-art-studio/scripts/ `` in style-reviewer (3) and composition-reviewer (1).
  - style-reviewer: "(see `references/retouch-style-guide.md`)" was changed to "(its guide lives in the pixel-art-storyboard skill, which is NOT installed in this repo)".
  - style-reviewer: the default target "assume retouch-style" was changed to the Krisha Mapper project style (pixel-style skill, style-guide.md and the theme palette).
  - quality-board: the default style target was changed the same way, with retouch-style kept as an option.
  - The same agent precedence line was inserted after the frontmatter in all 5 files.
  - The tools list was left unchanged.
- **Install location:** .claude/agents/pixel-art-quality-board.md and pixel-art-{style,animation,composition,interaction}-reviewer.md

### B1. pixel-art-sprites (knowledge skill)
- **Source:** tools/vendor/skills-for-antigravity/skills/pixel-art-sprites @ e8dcf4e8737921a10088bd5c9eb65e81f74c051f
- **Files reviewed:** SKILL.md and references/{patterns,sharp_edges,validations}.md
- **Findings:**
  - Text and code examples only. There are no scripts and no allowed-tools.
  - No URLs to fetch, no commands to run, no secrets and no hidden text.
  - Authority language: SKILL.md:57-63 says the references are "the source of truth" and the skill should "politely correct" the user when they conflict. This conflicts with the project art bible.
  - Validation regexes are inert data.
- **Verdict: PASS WITH MITIGATIONS**
- **Edit:** inserted the skill precedence line after the frontmatter.
- **Install location:** .claude/skills/pixel-art-sprites/

### B2. pixel-art (knowledge skill)
- **Source:** tools/vendor/skills-for-antigravity/skills/pixel-art @ e8dcf4e8737921a10088bd5c9eb65e81f74c051f
- **Files reviewed:** SKILL.md and references/{patterns,sharp_edges,validations}.md
- **Findings:** same as B1. The authority language is at SKILL.md:49 and :55. Otherwise the content is clean.
- **Verdict: PASS WITH MITIGATIONS**
- **Edit:** inserted the skill precedence line after the frontmatter.
- **Install location:** .claude/skills/pixel-art/

## pixel-art-fixer (Retro-Diffusion/pixel-art-fixer)

- **Path:** tools/vendor/pixel-art-fixer
- **Commit:** ef376e57e1c272633ca2dbf5f29ec3fcf6596465 (59 tracked files, working tree clean, `.git/hooks` has samples only)
- **Audited:** 2026-12-04. Static review of every source file. The Python implementation was then executed only on synthetic test images, in an isolated container copy. The Rust crate was never built or run.
- **Verdict:** PASS WITH MITIGATIONS. No malicious or suspicious behaviour found. The mitigations below are hygiene measures.

### Files reviewed
- Python, read in full: `python/pixelfixer/{__init__,api,cli,core,autocorr,runlengths,selfsim,fusion,channels,varcontrast,reconsearch,reconstruct,quantize,colorspace}.py`, plus `python/pyproject.toml`, `python/requirements.txt`.
- Rust: all 14 files in `rust/src/*.rs`. `main.rs`, `lib.rs`, `gray.rs` and `sigproc.rs` were read in full; the rest were read with comment and blank lines stripped. Also `rust/Cargo.toml` and `rust/Cargo.lock`.
- `.gitattributes`, `.gitignore`, `LICENSE` (MIT), and the READMEs and `docs/HOW_IT_WORKS.md`, scanned for install steps and for instructions aimed at AI agents (none found).
- 19 PNGs in `docs/images/` and `examples/`: all are valid PNGs with no bytes after IEND.

### Findings
- There are no network calls, sockets, subprocess calls, `eval`/`exec`/`compile`/`__import__`, pickle/marshal, base64 or encoded blobs, credential/keychain/SSH access, telemetry, or persistence in either implementation. No `.claude/`, `CLAUDE.md`, hooks, CI workflows or shell scripts are present.
- Build and install hooks: there is no `setup.py` or `build.rs`. `pyproject.toml` uses plain `setuptools.build_meta` with no custom backend. Its console script `pixelfixer = pixelfixer.cli:main` is unused here.
- Dependencies. Python: numpy, scipy, opencv-python and Pillow, all canonical PyPI names with lower-bound pins only. Rust: image 0.25 (png/jpeg), rayon, rustfft, serde and serde_json. `Cargo.lock` lists 41 crates, all from the crates.io registry, with no git or path sources. The less familiar names are legitimate transitive dependencies: `zmij` comes from serde_json, and `moxcms`/`pxfm` come from image.
- File I/O on the default path (`api.process`): it reads image bytes and returns PNG bytes from an in-memory buffer (`api.py:66`, `api.py:127`). `cli.py:86,97,100` writes only to paths given by the user.
- `fusion.py:47-48` builds `OUT_DIR` from `os.getcwd()/out/progress/methods/fusion`. `fusion.py:367-379` (`_cached_matrices`) creates that directory and caches `.npz` files there (`np.load` uses the default `allow_pickle=False`). This code is reached only from `fusion.detect()` (`fusion.py:526-530`) and the dev-only `extract_table`/`analyze` (`fusion.py:200-340`). Those dev functions reference an undefined `ROOT` and an absent `tools.bench_common`, and need pandas/sklearn. `core.detect` uses only `build_evidence`/`channel_matrix`/`fused_curve` (`core.py:144-182`), so this code is never reached in normal use. Exercising the stage-2 builders confirmed that they write nothing.
- `reconsearch.py:37` reads the env var `RECON_DEBUG`, which only enables debug prints (`reconsearch.py:981-1028`). `core.py:19` imports `sys`/`os` but never uses them.
- `cli.py:152-153` prepends its parent directory to `sys.path` and runs `from detector import detect`. No `detector` package exists, so the CLI is broken as shipped. It is a leftover from a rename, not malicious, and it is not used.
- Rust `main.rs:3-32` (`peak_rss`) calls `K32GetProcessMemoryInfo` from `kernel32` through `unsafe` FFI. This is a benign memory statistic, but it means the Rust CLI as shipped is Windows-only. `main.rs:116,144` write only to the output path given by the user.

### Mitigations applied
- Only the Python implementation is used. The Rust crate is not built, so no crates are fetched.
- The wrapper runs Python as `python -I -B` with `PYTHONDONTWRITEBYTECODE=1`. It resolves all paths, removes `''`/cwd from `sys.path`, adds only `tools/vendor/pixel-art-fixer/python`, and `chdir`s into an empty `TemporaryDirectory` (removed at exit) before importing. Files planted next to the images or in cwd (`numpy.py`, `json.py`, `pixelfixer/`) were verified not to be imported.
- `pixelfixer.api.process` is called directly instead of the broken `cli.py`. The wrapper writes only the requested output PNG(s) and refuses output == input.
- `opencv-python-headless` is used instead of `opencv-python` (same `cv2` API, no GUI libs).
- Vendored code is unmodified.

### Install steps
- Added `tools/qa/fix_grid.sh` (executable, bash 3.2 compatible). It runs `uv run --quiet --no-project --with 'numpy>=1.21' --with 'scipy>=1.7' --with 'opencv-python-headless>=4.5' --with 'Pillow>=9.0' python -I -B -c ...`, or `python3 -I -B` when uv is absent. Usage: `fix_grid.sh [-m full|fast] [-k N] [-s STEP] IN OUT.png` or `fix_grid.sh -o OUTDIR IN...`.
- Added `tools/qa/README.md` (new file) with usage notes.
- Test results: the desktop VM has no PyPI access and no scipy, so the run there failed cleanly at dependency resolution and wrote nothing. The end-to-end test ran in a container copy (Python 3.13, numpy 2.5, scipy 1.18, cv2 5.0, Pillow 13), through both the uv path and the python3 fallback:
  - 7x nearest upscale of 40x24 → 40x24, 100% pixel-exact.
  - 5x of 64x48 → 64x48, 100% pixel-exact.
  - 6x RGBA 32x32 with transparency → 32x32, 100% exact including alpha.
  - Bilinear 4.5x of 64x48 → 64x48 (correct size; colours softened by the bilinear blur).
  - Bicubic ~6.07x with noise and JPEG q55 → 64x48.
  - `-m fast`, `-s 5` (forced step), batch `-o`, and the error cases (output == input, bad `-m`, wrong arg count) behaved as expected.
