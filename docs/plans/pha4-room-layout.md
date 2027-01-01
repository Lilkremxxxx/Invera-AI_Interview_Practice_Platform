# Plan Pha 4, step 4: interview room layout

Reference: `experiments/prototype/` (`#room`), the landing hero and the review page. Only the frontend changes.

## Layout

One navy stage (`bg-sidebar`, as in the landing hero) under a slim top bar.

| Width | Microphone session | Camera session |
|---|---|---|
| phone, tablet | question, orb, status, action | question, orb next to the preview, status, action |
| from 1024 px | same, centred column | question, orb, status, action on the left; preview on the right |

On a phone the action sticks to the bottom edge, so a long question never pushes it off the screen.

## Components

| File in `pages/interview-room/` | Change |
|---|---|
| `room-state.ts` | new: pure function from hook values to phase and orb state |
| `RoomStage.tsx` | new: question, orb, preview slot, status line, action |
| `RoomMessage.tsx` | new: loading, network error and not found, one frame for the three |
| `mic-level.ts` | new: reads loudness from the open stream when the orb asks for it |
| `RoomTopBar.tsx` | kept: time left now also on phones, End has a label |
| `EndSessionDialog.tsx` | kept: says so when a recording is running |
| `CaptureControls`, `InterviewerCard`, `RoomNotices`, `TimeLimitBar`, `SessionNotFound` | removed, their content moves into the files above |
| `use-interview-session.ts` | tells "not found" from "did not load", and can load again |
| `use-speech-capture.ts` | keeps the state of each upload and of the microphone, exposes the stream |

`WebcamTelemetry` keeps its hooks and its default look, which `LiveInterviewRoom` uses. A `compact` prop shows only the
preview, one framing hint and the camera switch, and `onStatusChange` tells the room whether the camera is usable.

## States

| State | Comes from |
|---|---|
| loading, not found, network error | `useInterviewSession` |
| preparing the camera, camera off, camera or microphone blocked | `onStatusChange`, or the refused `getUserMedia` |
| camera analysis unavailable | `WebcamTelemetry` |
| ready, last question | session |
| recording, last minute, last seconds of the recording | `useSpeechCapture`, `useQuestionTimer` |
| time up | `hasTimedOut` |
| follow-up question | `currentAnswer.follow_up_question_text` |
| sending, sending again, answer lost | `UploadFeedback`, kept per question until the upload ends |
| completing | `isCompleting` and no upload running |
| leave confirmation | `endDialogOpen` |

The orb listens while recording, thinks while something is awaited, and is idle otherwise. It never speaks: nothing in
this room has a voice.

## Facts about the code that shape the design

- The transcript is empty in this room, so the live pace is always "—" and the live confidence has no basis. The compact
  preview leaves the indicator bar out; the measurements are still recorded and sent.
- Only the microphone track is recorded and uploaded. The room must not say that it records video.
- When time runs out with nothing recorded, the client posts an empty answer. It must not say that an answer was saved.
- The client never transcribes. While finishing it waits for the upload, then for the completion call.
- There is no way to answer a follow-up by voice as such: a recording is stored as the answer to the main question.
  The screen says exactly that.
- After the last failed attempt the recording is gone. There is no "send again" button to offer.
- Toasts stay for upload problems: they are the only channel left once the user has ended the session and left the room.

## Motion and 3D

A new question fades in through the Web Animations API with values from `lib/motion.ts`, behind `shouldAnimate()`.
Camera sessions use the CSS orb. Measured while recording with MediaPipe (i7-12700KF, RTX 5060 Ti, 120 Hz, headless Chrome,
dev build, fake camera without a face, three runs of 10 s, medians):

| CPU throttle | No moving orb | CSS orb | WebGL orb |
|---|---|---|---|
| none | 72.5 fps, main thread 72% busy | 64.7 fps, 72% | 68 fps, 74% |
| 4x | 27.8 fps, 90% | 36.7 fps, 87% | 20.4 fps, 95% |
| 6x | 19 fps, 94% | 34.3 fps, 88% | 24.7 fps, 93% |

MediaPipe alone takes most of the main thread, and runs of one variant differ more than the variants do, so these numbers
do not prove a cost for WebGL on this graphics card. CSS stays because a weak or integrated GPU could not be measured, and
because it saves the 3D download while the MediaPipe models are loading.

## Tests

`room-state` table test; session load errors and reload; microphone refusal; upload states; focus and announcements; time up
and follow-up; compact camera preview. Then a real browser with a fake API at 390x844, 768x1024 and 1440x900.

## Out of scope

Backend, CSP, `use-mediapipe-models.ts`, `LanguageContext.tsx`, the look of `LiveInterviewRoom`, the shared toast.
