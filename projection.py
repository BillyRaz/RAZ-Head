"""Offline warm start. Always verify the native result with independent renders."""
import numpy as np
from scipy.optimize import lsq_linear


def response(samples, project):
    """Map signed native samples onto a fixed view model, preserving cross-coupling."""
    h = samples['h']
    if not np.isfinite(h) or h <= 0:
        raise ValueError('Invalid native probe step')
    keys = list(samples['samples'])
    if not keys:
        raise ValueError('Missing samples')
    base = np.array(project(np.asarray(samples['base'], float)), float)
    if base.ndim != 1 or not base.size or not np.isfinite(base).all():
        raise ValueError('Invalid projection')
    columns = []
    for key in keys:
        plus, minus = [np.asarray(project(np.asarray(points, float)), float)
                       for points in samples['samples'][key]]
        if plus.shape != base.shape or minus.shape != base.shape:
            raise ValueError('Projection shape changed')
        columns.append((plus-minus)/(2*h))
    matrix = np.stack(columns, axis=1)
    if not np.isfinite(matrix).all():
        raise ValueError('Nonfinite response')
    return keys, matrix


def propose(keys, matrix, features, observed, groups, bounds, damping):
    """Bounded global then regional increments without fitting to withheld samples.

    Bounds must already account for native travel remaining at the current state.
    The supplied groups are disjoint lists of control IDs. Omitted IDs stay locked.
    """
    if damping <= 0 or not np.isfinite(damping) or len(set(keys)) != len(keys):
        raise ValueError('Invalid damping or controls')
    if matrix.shape != (len(features),len(keys)) or not np.isfinite(matrix).all():
        raise ValueError('Invalid response matrix')
    train = [i for i,f in enumerate(features) if f['confidence'] >= .5 and not f['holdout']]
    if not train:
        raise ValueError('Missing training data')
    training = [features[i] for i in train]
    def region(f):
        return f['view'], f['region']
    weights = {}
    for f in training:
        weights[region(f)] = weights.get(region(f),0) + f['confidence']
    scale = np.array([(f['confidence']/weights[region(f)]/
                       sum(v == f['view'] for v,_ in weights))**.5/f['tolerance'] for f in training])
    residual = np.array([f['target']-observed[f['id']] for f in training])*scale
    delta = {}
    for group in groups:
        if not group or len(set(group)) != len(group) or set(group).intersection(delta):
            raise ValueError('Empty or overlapping control groups')
        jac = matrix[train][:,[keys.index(k) for k in group]]*scale[:,None]
        limits = np.array([bounds[k] for k in group],float).T
        if not np.isfinite(limits).all() or (limits[0]>0).any() or (limits[1]<0).any():
            raise ValueError('Invalid incremental bounds')
        result = lsq_linear(np.vstack([jac,np.eye(len(group))*damping]),
                            np.r_[residual,np.zeros(len(group))],bounds=tuple(limits))
        if not result.success:
            raise RuntimeError('Bounded solve failed')
        delta.update(zip(group,map(float,result.x)))
        residual -= jac@result.x
    return delta
