# MediaPipe models

Google's unchanged files, used by `src/components/interview/telemetry/use-mediapipe-models.ts`. Licence: Apache-2.0
(`LICENSE`), as stated in the model cards (BlazeFace short range, Face Mesh V2, Blendshape V2, BlazePose GHUM 3D).

| File | Source |
|---|---|
| `face_landmarker.task` | <https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task> |
| `pose_landmarker_lite.task` | <https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task> |

The build fails when a file does not match its SHA-256 in `FE/pinned-models.ts`. To update a model, replace the file
and its hash together.
