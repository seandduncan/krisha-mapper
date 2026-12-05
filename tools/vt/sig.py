"""Signature colours of hero decorations per art key (exact RGB of opaque sprite pixels), used by the blob tracker
on the current code. The new framework reports its items itself (KM_ART debug list), so this table goes away."""
SUN = [(252, 209, 22)]   # the flag-style eight-ray sun's gold (phi, php, mnl; the owner's choice, decisions-needed item 16)
SIG = {
    'phi': {'sun': SUN, 'bangka': [(230, 50, 60), (255, 206, 50), (36, 132, 72)], 'palm': [(20, 90, 70), (60, 170, 90)]},
    'php': {'sun': SUN},
    'mnl': {'sun': SUN, 'ship': [(44, 48, 70)], 'bunting': [(236, 226, 206)]},
    'nyhd': {'brownstone': [(96, 56, 42), (88, 52, 40), (130, 82, 60), (118, 74, 54)], 'steamer': [(44, 32, 24), (222, 196, 150)]},
    'nyc': {'skyline': [(30, 32, 68), (48, 50, 96)], 'ferry': [(255, 122, 28), (176, 70, 20)]},
    'ny': {'laker': [(170, 50, 36), (96, 86, 80)], 'sloop': [(246, 240, 226), (150, 40, 30)], 'falls': [(230, 246, 252), (200, 230, 240)]},
    'bag': {'pine': [(26, 80, 54), (62, 128, 90)], 'bloom': [(150, 96, 40)], 'berry': [(212, 38, 58), (226, 44, 62)]},
    'usa': {'schooner': [(246, 234, 204), (150, 90, 60)], 'compass': [(196, 58, 48)]},
    'usc': {'biplane': [(110, 40, 34)], 'compass': [(196, 58, 48)]},
    'world': {'moon': [(238, 234, 214)], 'sat': [(60, 100, 200), (140, 175, 245)]},
    'flg': {'moon': [(238, 234, 214)], 'sat': [(60, 100, 200), (140, 175, 245)]},
}
