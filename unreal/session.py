"""Editor thread only. Import next to native.py on a private duplicate."""
import math
import struct
import unreal
from native import Study


def detect_front(rgb, width, height):
    """Local MetaHuman contour tracker. No network, no inferred profile points."""
    if width <= 0 or height <= 0 or len(rgb) != width*height*3:
        raise ValueError('Invalid raw RGB frame')
    api = unreal.get_editor_subsystem(unreal.MetaHumanCharacterEditorSubsystem)
    pixels = [unreal.Color(r, g, b, 255) for r, g, b in struct.iter_unpack('BBB', rgb)]
    curves = api.track_face_landmarks_from_image(pixels, width, height)
    if not curves:
        raise RuntimeError('No facial contours detected')
    return {str(key): [[v.x, v.y] for v in curve.tracking_points]
            for key, curve in curves.items()}


class LandmarkSession:
    def __init__(self, character, regions, native_guard):
        self.study = Study(character)
        self.guard = native_guard
        self.asset = character.get_path_name()
        self.count = len(self.study.base['points'])
        self.state = {f'{i}.{axis}': 0 for i in range(self.count) for axis in range(3)}
        self.regions = regions
        self.expected = self.study.base
        self.initial = self.protection()
        if self.initial['rig'] != 'unrigged':
            raise RuntimeError('Requires an unrigged study')

    def protection(self):
        ch = self.study.ch
        native = self.guard(ch)
        if not native.get('rig') or not native.get('topology'):
            raise RuntimeError('Verify native rig and topology before use')
        return dict(asset=ch.get_path_name(), rig=native['rig'], topology=native['topology'],
                    body=[c.export_text() for c in self.study.api.get_body_constraints(ch)],
                    materials=[x.export_text() for x in
                               (ch.skin_settings, ch.eyes_settings, ch.makeup_settings)])

    def catalog(self):
        # Solver coordinates are integer thousandths of a native length unit.
        # Bounds are conservative study limits, not claimed editor limits.
        return [dict(id=k, stage='geometry', region=self.regions.get(int(k.split('.')[0]), 'unassigned'),
                     min=-120, max=120, step=1, probe=40, limit=50) for k in self.state]

    def read(self):
        actual = self.study.read()
        if (math.dist(actual['coeff'], self.expected['coeff']) > 1e-4 or
                len(actual['points']) != self.count or
                any(math.dist(a,b) > 1e-4 for a,b in zip(actual['points'], self.expected['points']))):
            raise RuntimeError('External edit or unstable evaluation')
        return self.state.copy()

    def write(self, state):
        self.read()
        if state.keys() != self.state.keys() or any(type(v) is not int or abs(v)>120 for v in state.values()):
            raise ValueError('Invalid offsets')
        if self.protection() != self.initial:
            raise RuntimeError('Protected asset changed')
        edits = {i: [state[f'{i}.{j}']/1000 for j in range(3)] for i in range(self.count)}
        edits = {i:v for i,v in edits.items() if any(v)}
        self.study.restore()
        try:
            result = self.study.move(edits) if edits else self.study.read()
            if edits and math.dist(result['coeff'], self.study.base['coeff']) < 1e-8:
                raise RuntimeError('Unresponsive landmark')
            if self.protection() != self.initial:
                raise RuntimeError('Protected state changed')
            self.expected, self.state = result, state.copy()
            self.read()
        except Exception:
            self.study.restore()
            self.expected = self.study.base
            self.state = dict.fromkeys(self.state, 0)
            raise

    def probe_axes(self, indices, step=.04):
        fields = {f'{i}.{axis}': {i: [int(j == axis) for j in range(3)]}
                  for i in indices for axis in range(3)}
        if any(self.read().values()):
            raise RuntimeError('Probe only at baseline')
        try:
            return self.study.sample(fields, step)
        finally:
            self.read()
            if self.protection() != self.initial:
                raise RuntimeError('Probe changed protected state')
