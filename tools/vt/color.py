"""Colour checks: WCAG contrast, CIE Lab distance, colour-vision-deficiency simulation (Machado et al. 2009, severity 1)."""
import numpy as np
def _lin(c): c = np.asarray(c, float) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def luminance(c): r, g, b = _lin(c); return .2126 * r + .7152 * g + .0722 * b
def contrast(a, b): la, lb = luminance(a), luminance(b); return (max(la, lb) + .05) / (min(la, lb) + .05)
def lab(c):
    r, g, b = _lin(c); x = (.4124 * r + .3576 * g + .1805 * b) / .95047; y = .2126 * r + .7152 * g + .0722 * b; z = (.0193 * r + .1192 * g + .9505 * b) / 1.08883
    f = lambda t: t ** (1 / 3) if t > .008856 else 7.787 * t + 16 / 116
    return np.array([116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))])
def delta_e(a, b): return float(np.linalg.norm(lab(a) - lab(b)))   # CIE76; 2.3 = just noticeable, >= 20 = clearly different
CVD = {'protan': [[.152286, 1.052583, -.204868], [.114503, .786281, .099216], [-.003882, -.048116, 1.051998]],
       'deutan': [[.367322, .860646, -.227968], [.280085, .672501, .047413], [-.011820, .042940, .968881]],
       'tritan': [[1.255528, -.076749, -.178779], [-.078411, .930809, .147602], [.004733, .691367, .303900]]}
def simulate(c, kind):
    l = _lin(c); o = np.clip(np.array(CVD[kind]) @ l, 0, 1); s = np.where(o <= .0031308, o * 12.92, 1.055 * o ** (1 / 2.4) - .055); return tuple(int(round(v * 255)) for v in s)
def worst_delta_e(a, b):
    """smallest Lab distance between two colours under normal vision and the three deficiencies"""
    return min([delta_e(a, b)] + [delta_e(simulate(a, k), simulate(b, k)) for k in CVD])
