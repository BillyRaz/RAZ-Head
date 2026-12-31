"""Run in Unreal on an unrigged, registered study duplicate only."""
import unreal
import math


class Study:
    def __init__(self, character):
        if not character.get_path_name().startswith('/Game/RAZPrivate/Study_'):
            raise ValueError('Expected a private study duplicate')
        self.ch = character
        self.api = unreal.get_editor_subsystem(unreal.MetaHumanCharacterEditorSubsystem)
        if not self.api.is_object_added_for_editing(character):
            raise ValueError('Open the duplicate first')
        self.base = self.read()

    def read(self):
        return dict(coeff=list(self.api.get_face_model_coefficients(self.ch)),
                    points=[[v.x, v.y, v.z] for v in self.api.get_face_landmarks(self.ch)])

    def restore(self):
        self.api.set_face_model_coefficients(self.ch, self.base['coeff'])
        current = self.read()
        for key in current:
            if len(current[key]) != len(self.base[key]):
                raise RuntimeError('Face dimensions changed')
        error = max(math.dist(a, b) for a, b in zip(current['points'], self.base['points']))
        if error > 1e-4 or math.dist(current['coeff'], self.base['coeff']) > 1e-4:
            raise RuntimeError(f'Restore failed, landmark drift {error}')

    def move(self, edits):
        if not edits or any(i < 0 or i >= len(self.base['points']) or
                            len(v) != 3 or not math.hypot(*v) <= .25 for i, v in edits.items()):
            raise ValueError('Invalid or excessive landmark displacement')
        self.api.translate_face_landmarks(self.ch, list(edits),
                                          [unreal.Vector(*v) for v in edits.values()])
        return self.read()

    def sample(self, fields, h=.05):
        samples = {}
        for name, field in fields.items():
            samples[name] = []
            for step in (h, -h):
                try:
                    edits = {i: [step*x for x in v] for i, v in field.items()}
                    samples[name].append(self.move(edits)['points'])
                finally:
                    self.restore()
        return dict(base=self.base['points'], samples=samples, h=h)

    def commit(self):
        self.api.commit_face_state(self.ch)
        if not unreal.EditorAssetLibrary.save_loaded_asset(self.ch, False):
            raise RuntimeError('Could not save duplicate')
