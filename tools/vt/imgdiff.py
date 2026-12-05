"""Tolerance-aware image comparison for goldens.
 exact      : pixel buffers on the pinned browser are bit-identical when clock and seed are fixed
 perceptual : full-page screenshots (text anti-aliasing can differ by a level or two between runs/platforms):
              a pixel counts as changed if any channel differs by more than `tau` AFTER a 3x3 box blur of both
              images (so 1-px anti-aliasing shifts do not count); the verdict uses the changed area, the largest
              changed blob and the number of 16x16 blocks with more than 12 % of their pixels changed."""
import numpy as np
from scipy import ndimage
from PIL import Image

def load(p): return np.asarray(Image.open(p).convert('RGB'))

def compare(a, b, tau=10, blur=True):
    if a.shape != b.shape: return {'same_size': False, 'changed': -1, 'verdict': 'size'}
    A, B = a.astype(np.float32), b.astype(np.float32)
    if blur: A = ndimage.uniform_filter(A, size=(3, 3, 1)); B = ndimage.uniform_filter(B, size=(3, 3, 1))
    X = np.max(np.abs(A - B), axis=2) > tau
    n = int(X.sum()); lab, k = ndimage.label(X, structure=np.ones((3, 3)))
    sizes = ndimage.sum(X, lab, range(1, k + 1)) if k else np.array([0])
    H, W = X.shape; bh, bw = H // 16, W // 16
    blocks = X[:bh * 16, :bw * 16].reshape(bh, 16, bw, 16).mean(axis=(1, 3)) if bh and bw else np.zeros((1, 1))
    return {'same_size': True, 'changed': n, 'frac': n / X.size, 'largest_blob': int(sizes.max()), 'blobs': int(k), 'blocks': int((blocks > .12).sum()), 'mask': X,
            'exact': bool(np.array_equal(a, b))}

def verdict(r, kind):
    """kind 'buffer': the game's pixel buffer (must be exact); 'page': a browser screenshot (perceptual)"""
    if not r.get('same_size'): return 'fail'
    if kind == 'buffer': return 'pass' if r['exact'] else 'fail'
    return 'pass' if r['blocks'] <= 1 and r['largest_blob'] <= 60 else 'fail'

def triptych(a, b, mask, path, scale=1):
    """before | after | after dimmed with the changed pixels in red"""
    hi = (b * .35).astype(np.uint8); hi[mask] = [255, 40, 40]
    im = np.hstack([a, b, hi]); img = Image.fromarray(im)
    if scale != 1: img = img.resize((im.shape[1] * scale, im.shape[0] * scale), Image.NEAREST)
    img.save(path)
