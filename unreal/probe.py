"""Run inside Unreal Editor with Python enabled. No asset writes."""
import unreal
import json

api = getattr(unreal, "MetaHumanCharacterEditorSubsystem", None)
editor = unreal.get_editor_subsystem(api) if api else None
names = [
    "get_face_landmarks", "translate_face_landmarks",
    "get_face_model_coefficients", "set_face_model_coefficients",
    "commit_face_state", "track_face_landmarks_from_image",
]
report = {
    "engine": unreal.SystemLibrary.get_engine_version(),
    "subsystem": editor is not None,
    "methods": {name: callable(getattr(editor, name, None)) for name in names},
}
unreal.log("RAZ Head capability report " + json.dumps(report))
