"""The scenario matrix, as data (docs/visual_testing.md section 5).

A check is the product of: a game (discovered from the app: KM_TEST.games()), a theme (KM_TEST.themes()), a viewport
(VIEWPORTS) and, for some suites, a state (STATES). Adding a game to the carousel or a theme to themes.js adds its
checks; nothing here names a game except the few hand-picked cases at the bottom.
Check ids: <suite>.<case>.<game>.<theme>.<viewport>[.<state>], e.g. motion.pan.phi.classic.phone.
"""
# name: (width, height, touch, device scale factor)
VIEWPORTS = {
    'small':   (320, 568, True, 2),      # the narrowest phone
    'phone':   (390, 844, True, 3),
    'land':    (844, 390, True, 3),      # phone on its side
    'ipad':    (820, 1180, True, 2),
    'tab':     (1024, 1366, True, 2),    # 12.9-inch iPad upright
    'tabland': (1366, 1024, True, 2),    # and on its side
    'desktop': (1280, 800, False, 1),
    'laptop':  (1440, 900, False, 2),    # a 13/14-inch laptop
    'wide':    (1920, 1080, False, 1),
}
# the viewports every suite runs at in the full tier; the layout suite also runs at the rest of VIEWPORTS
CORE_VIEWPORTS = ['small', 'phone', 'land', 'ipad', 'desktop', 'wide']

# golden states: how to get there, and which images are kept (buf = the game's pixel buffer, page = screenshot)
STATES = {
    'browse':   dict(mode='browse', golden=('buf', 'page')),
    'play':     dict(mode='play', golden=('buf', 'page')),
    'zoom3':    dict(mode='play', zoom=3, golden=('buf',)),
    'selected': dict(mode='play', select=0, golden=('buf', 'page')),     # first place A-Z, keyboard up on touch
    'named':    dict(mode='play', solve=.4, golden=('buf', 'page')),     # 40 % named: labels, colours, markers
    'finished': dict(mode='play', finish=True, golden=('page',)),
    'card':     dict(mode='learn', open='card:0', golden=('page',)),     # Learn, first place's card
    'finder':   dict(mode='learn', open='places', golden=('page',)),
    'settings': dict(mode='browse', open='settings', golden=('page',)),
    'pause':    dict(mode='play', open='pause', golden=('page',)),
    'games':    dict(mode='browse', open='games', golden=('page',)),
}
# the dialog states are photographed for three representative games only (the dialogs are shared)
DIALOG_STATES = ['finished', 'card', 'finder', 'settings', 'pause', 'games']
DIALOG_GAMES = ['world', 'nyc', 'bag']

ALL_SUITES = ['errors', 'golden', 'motion', 'sprites', 'layout', 'map', 'flows', 'data', 'perf', 'themes', 'pipeline']
MOTION_CASES = ['pan', 'fastpan', 'release', 'zoomtrip', 'history', 'scatter', 'tween', 'fit', 'pinch', 'wheel', 'resize', 'idle', 'clock', 'dock', 'rotate', 'sheet', 'align', 'guard']

TIERS = {
    # one to three games, about 1 to 3 minutes: what a change touches (run.py --changed)
    'changed': dict(viewports=['phone', 'desktop'], states=['browse', 'play'],
                    suites=['errors', 'golden', 'motion', 'sprites', 'layout', 'map', 'themes'],
                    motion=['pan', 'release', 'fit', 'align', 'guard'], layout_states=['browse', 'play'], themes='changed', map=['seams', 'markers', 'colours', 'props'],
                    budget_s=240),
    # every game, phone and desktop, about 10 minutes: before merging a branch
    'quick': dict(viewports=['phone', 'desktop'], states=['browse', 'play'],
                  suites=['errors', 'golden', 'motion', 'sprites', 'layout', 'map', 'data', 'themes'],
                  motion=['pan', 'release', 'fit', 'align', 'guard'], layout_states=['browse', 'play'], themes='changed', map=['seams', 'markers', 'colours', 'props'],
                  budget_s=900),
    # everything: before a deploy (a push to main deploys) and before an iOS build for the owner
    'full': dict(viewports=CORE_VIEWPORTS, layout_viewports=list(VIEWPORTS), states=['browse', 'play', 'zoom3', 'selected', 'named'],
                 detail_viewports=['phone', 'desktop'],   # states beyond browse and play (golden, layout) at these viewports only
                 dialog_states=DIALOG_STATES, dialog_viewports=['phone', 'desktop'], page_viewports=['phone', 'desktop'],
                 suites=ALL_SUITES,
                 motion=MOTION_CASES,
                 motion_viewports=['phone', 'desktop'], map_viewports=['phone', 'desktop'], sprites_viewports=['phone', 'desktop'],
                 layout_states=['browse', 'play', 'selected', 'named', 'zoomed', 'dialogs', 'safe'], header_sizes=True, perf_themes=True, themes='all',
                 map=['seams', 'borders', 'markers', 'pick', 'sweep', 'labels', 'props', 'stable', 'minimap', 'colours', 'states'],
                 budget_s=3600),
}

# rough seconds per job on the 2-vCPU VM, for scheduling only (run.py: longest job first, --shard splits by these).
# The run also learns each job's real time in out/vt/job_history.json and orders by that; --shard always uses these,
# so every machine splits a tier the same way. Measured 2026-12-05; they need not be exact.
COST = {
    'boot': 2,
    'golden': {'*': 5, 'finished': 8, 'dialogs': 12},                                 # per state
    'layout': {'*': 2, 'zoomed': 4, 'selected': 4, 'dialogs': 25, 'safe': 4},        # per state
    'motion': {'*': 2, 'pan': 6, 'fastpan': 3, 'align': 5, 'release': 3, 'fit': 2, 'pinch': 8, 'wheel': 8, 'tween': 6, 'dock': 4, 'resize': 4,
               'history': 4, 'rotate': 3, 'zoomtrip': 1, 'clock': 2, 'idle': 2, 'sheet': 2, 'scatter': 2, 'guard': 0},   # per case
    'map': {'*': 1, 'pick': 16, 'sweep': 45, 'labels': 6, 'stable': 6, 'borders': 3, 'minimap': 3, 'states': 4},   # per check
    'suite': {'errors': 7, 'sprites': 11, 'data': 5, 'flows': 12, 'perf': 33, 'themes': 26, 'pipeline': 13},
    'special': {('errors', '_storage'): 12, ('layout', '_hdr'): 19, ('flows', '_ui'): 60, ('themes', '_check'): 1, ('themes', '_none'): 1},
}

# golden clock and seed (section 7.1)
T_GOLD = 4000
SEED = 12345

# thresholds (docs/background_framework.md section 6; docs/visual_testing.md section 6)
TH = {
    'pan_unexplained_px': 0, 'release_px': 0, 'release_ids': 12,
    'same_view_px': 60, 'same_view_blob': 8,
    'tween_px': 1, 'alpha_step': .35, 'anchor_px': 1.5,
    'seam_px': 0, 'border_fail_frac': .005, 'marker_min_px': 9,
    'label_min_css_px': 12, 'label_contrast': 4.5, 'label_outline_px': 3,
    'target_min': 40, 'target_warn': 44, 'stage_frac': .40, 'stage_frac_land': .45,
    'dE_unnamed_named': (15, 10), 'dE_named_named': (12, 6), 'dE_selected': (25, 20), 'dE_land_water': (20, 20),
    'frame_median_ms': 4.0, 'frame_p95_ms': 8.3, 'frame_max_ms': 33, 'scene_median_ms': 1.5,
    'open_total_ms': 400, 'open_task_ms': 50, 'idle_fps': 10, 'memory_mb': 2.0,
}

# which files touch which games (run.py --changed). Anything not listed (app.js, scene.js, index.html, app.css, ...)
# touches every game. Patterns are regular expressions on the path relative to the repository.
CHANGED_MAP = [
    (r'^web/maps/facts_(\w+)\.js$', lambda m: [m.group(1)]),
    (r'^web/maps/(\w+)\.js$', lambda m: [m.group(1)] if m.group(1) not in ('answers', 'wiki') else None),
    (r'^web/js/subway\.js$', lambda m: ['nysub']),
    (r'^web/js/notes\.js$', lambda m: []),
    (r'^(docs|reports|pipeline|data|ios)/', lambda m: []),
    (r'^tools/vt/(baselines|README)', lambda m: []),
    (r'^[^/]+\.md$', lambda m: []),
]

# probes for the data suite: typed answer -> place. Their outcomes ('yes' / 'typo' / 'no: <hint>') are kept as a
# snapshot in baselines/data/answers.json; a changed outcome is a regression unless intended (accept like a golden).
from data_probes import ANSWER_PROBES   # noqa: E402
