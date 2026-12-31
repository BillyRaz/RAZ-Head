"""Local OpenCV observations. Coordinates in pixels. Seed curves require review."""
from pathlib import Path
import cv2 as cv
import numpy as np


def image(path):
    frame = cv.imdecode(np.fromfile(path, np.uint8), cv.IMREAD_COLOR)
    if frame is None:
        raise ValueError('Unreadable capture')
    return frame


def align(source, target, max_error=2.0):
    """Estimate once per view from stable, independently supplied anchors."""
    a, b = (np.asarray(x, np.float64) for x in (source, target))
    if a.shape != b.shape or len(a) < 3 or a.shape[1:] != (2,):
        raise ValueError('Need corresponding camera anchors')
    if not np.isfinite([a, b]).all() or np.linalg.matrix_rank(a-a.mean(0)) < 2:
        raise ValueError('Degenerate anchors')
    m, _ = cv.estimateAffinePartial2D(a, b, method=cv.LMEDS)
    if m is None or np.linalg.det(m[:, :2]) <= 0:
        raise ValueError('Invalid view')
    residual = np.linalg.norm(a @ m[:, :2].T + m[:, 2] - b, axis=1)
    if residual.max() > max_error:
        raise ValueError('Camera mismatch')
    return m


def camera(xyz, pixels, intrinsics, distortion=None, max_error=2.0):
    """Solve perspective with known intrinsics and fixed native 3D anchors."""
    world, uv, k = (np.asarray(x, np.float64) for x in (xyz, pixels, intrinsics))
    if len(world) < 6 or np.linalg.matrix_rank(world-world.mean(0)) < 3:
        raise ValueError('Need six noncoplanar anchors')
    if not all(np.isfinite(x).all() for x in (world, uv, k)) or min(k[0, 0], k[1, 1]) <= 0:
        raise ValueError('Invalid camera inputs')
    dist = None if distortion is None else np.array(distortion, float)
    ok, r, t = cv.solvePnP(world, uv, k, dist)
    if not ok or np.min((world @ cv.Rodrigues(r)[0].T + t.ravel())[:, 2]) <= 0:
        raise ValueError('Invalid pose')
    projected = cv.projectPoints(world, r, t, k, dist)[0].reshape(-1, 2)
    if np.linalg.norm(uv-projected, axis=1).max() > max_error:
        raise ValueError('Reprojection failed')
    return r, t


def trace(frame, seeds, radius=4):
    """Refine annotated paths along normals. Explicit manual corrections win."""
    gray = cv.GaussianBlur(cv.cvtColor(frame, cv.COLOR_BGR2GRAY), (5, 5), 1)
    gx, gy = (cv.Sobel(gray, cv.CV_32F, i, 1-i) for i in (1, 0))
    rows = []
    for curve in seeds:
        pts = np.asarray(curve['points'], float)
        if len(pts) < 2 or not np.isfinite(pts).all():
            raise ValueError('Invalid curve')
        for i, pt in enumerate(pts):
            tangent = pts[min(i+1, len(pts)-1)] - pts[max(0, i-1)]
            normal = np.array([-tangent[1], tangent[0]]) / max(np.linalg.norm(tangent), 1e-6)
            offsets = np.arange(-radius, radius+1)
            xx, yy = np.rint(pt + offsets[:, None]*normal).astype(int).T
            if min(xx.min(), yy.min()) < 0 or xx.max() >= gray.shape[1] or yy.max() >= gray.shape[0]:
                raise ValueError('Seed outside capture')
            edge = np.abs(gx[yy, xx]*normal[0]+gy[yy, xx]*normal[1])
            peak = np.argmax(edge/(1+.13*offsets**2))
            pos = pt + offsets[peak]*normal
            confidence = min(curve['confidence'], float(edge[peak])/80)
            if str(i) in curve.get('manual', {}):
                pos = np.array(curve['manual'][str(i)], float)
                confidence = curve['confidence']
            if not (0 <= pos[0] < gray.shape[1] and 0 <= pos[1] < gray.shape[0]):
                raise ValueError('Correction outside capture')
            rows.append(dict(id=curve['id']+'.'+str(i), region=curve['region'],
                             xy=pos.tolist(), confidence=confidence, holdout=i in curve['held']))
    return rows


def track(base, current, rows, threshold=1.0):
    """Forward/backward tracking against the frozen baseline. Fail closed on lost points."""
    if base.shape != current.shape:
        raise ValueError('Frame dimensions changed')
    a, b = [cv.cvtColor(x, cv.COLOR_BGR2GRAY) for x in (base, current)]
    p = np.float32([row['xy'] for row in rows])
    q, good, _ = cv.calcOpticalFlowPyrLK(a, b, p, None, winSize=(17, 17), maxLevel=2)
    back, valid, _ = cv.calcOpticalFlowPyrLK(b, a, q, None, winSize=(17, 17), maxLevel=2)
    err = np.linalg.norm(back-p, axis=1)
    if not (good.all() and valid.all() and np.isfinite(q).all() and
            (err <= threshold).all() and (q >= 0).all() and (q < a.shape[::-1]).all()):
        raise ValueError('Landmark tracking unreliable')
    return [dict(r, xy=v.tolist()) for r, v in zip(rows, q)]


def features(view, reference, baseline, matrix, tolerance=3):
    """Freeze confidence, point identities and split before any trials."""
    result = []
    if len(reference) != len(baseline):
        raise ValueError('Missing correspondence')
    for ref, base in zip(reference, baseline):
        if any(ref[k] != base[k] for k in ('id', 'region', 'holdout')):
            raise ValueError('Changed correspondence')
        for axis, target in zip('xy', ref['xy']):
            result.append(dict(id=view+'.'+ref['id']+'.'+axis, metric=axis+' px', view=view,
                               region=ref['region'], target=target, tolerance=tolerance,
                               confidence=min(ref['confidence'], base['confidence']), holdout=ref['holdout']))
    return result, values(view, baseline, matrix)


def values(view, rows, matrix):
    return {view+'.'+r['id']+'.'+axis: float(v) for r in rows
            for axis, v in zip('xy', np.asarray(matrix) @ np.r_[r['xy'], 1])}


def overlay(frame, rows, path):
    # Store review annotations separately from the source pixels.
    marks = []
    for r in rows:
        x, y = r['xy']
        color = '#ff6858' if r['confidence'] < .5 else '#ffc44a' if r['holdout'] else '#1de6dd'
        marks.append(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="2.4" fill="{color}" stroke="black" stroke-width=".5"/>')
    h, w = frame.shape[:2]
    import base64
    data = base64.b64encode(cv.imencode('.png', frame)[1]).decode()
    Path(path).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 {w} {h}">'
                          f'<image width="{w}" height="{h}" xlink:href="data:image/png;base64,{data}"/>'
                          + ''.join(marks)+'</svg>', encoding='utf8')


def verify_registration(baseline, candidate, anchors, max_pixels=1.):
    """Reject drift on independent static, textured anchors. Do not re-fit the crop."""
    pts = np.asarray(anchors, np.float32)
    if len(pts)<3 or np.linalg.matrix_rank(pts-pts.mean(0)) < 2:
        raise ValueError('Need distributed anchors')
    rows = track(baseline, candidate, [dict(xy=p) for p in pts], max_pixels)
    error = np.linalg.norm(np.array([r['xy'] for r in rows])-pts, axis=1)
    if not np.isfinite(error).all() or error.max() > max_pixels:
        raise ValueError('Camera drift')
    return error.tolist()


def appearance(frame, mask):
    """Robust sRGB-derived Lab and contrast. Supply a reviewed region excluding occlusions."""
    if mask.shape != frame.shape[:2] or np.count_nonzero(mask)<24:
        raise ValueError('Insufficient visible samples')
    lab = cv.cvtColor(frame.astype(np.float32)/255, cv.COLOR_BGR2LAB)
    pixels = lab[mask.astype(bool)]
    lo, hi = np.percentile(pixels[:, 0], [15,85])
    middle = pixels[(pixels[:,0]>=lo)&(pixels[:,0]<=hi)]
    if len(middle)<12 or lo<1 or hi>99:
        raise ValueError('Unusable lighting')
    return dict(zip(('L','a','b','contrast'),map(float,[*np.median(middle,axis=0),hi-lo])))


def silhouette(frame, side, scans):
    """Detect an external profile along preselected rows with a clean background."""
    if side not in ('left','right'):
        raise ValueError('Specify nose direction')
    lab = cv.cvtColor(frame.astype(np.float32)/255, cv.COLOR_BGR2LAB)
    rows=[]
    for y in scans:
        if not 0<=y<len(frame):
            raise ValueError('Invalid scanline')
        line=lab[y] if side=='left' else lab[y,::-1]
        dist=np.linalg.norm(line-np.median(line[:8],axis=0),axis=1)
        hits=np.flatnonzero(np.convolve((dist>12).astype(int),np.ones(4),'valid')==4)
        if not hits.size:
            rows.append(None)
            continue
        x=int(hits[0])
        rows.append([x if side=='left' else len(line)-1-x,int(y)])
    return rows
