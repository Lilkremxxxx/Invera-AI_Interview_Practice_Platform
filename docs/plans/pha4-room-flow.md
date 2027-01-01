# Plan Pha 4, step 5: flow of the interview room

Only the frontend changes. What the backend accepts was read from `BE/app/api/endpoints/sessions.py`:

- `POST /answers` answers 400 from 5 minutes after `question_started_at`; `/stt` and `/answer-video` have no time limit.
- All three answer 400 once the session is `COMPLETED`. `/complete` can be called twice.
- Only recordings create a follow-up, and only after they are scored in the queue.

1. **Slow models.** After 10 s without the models the camera opens and recording works with "analysis unavailable". The
   5-minute clock is already running, and 18 MB in 10 s needs about 15 Mbit/s, so a normal line still gets the analysis.
   Models that arrive later are used from the next recording. An answer recorded without any analysed frame goes to
   `/stt`, without camera numbers: today it would claim 100% eye contact and posture.
2. **Time up.** The empty answer is sent after the limit, so the backend refuses it. It is no longer sent. A question
   without an answer has no row, which is what happens today as well. A running recording is still stopped and sent.
3. **Ending while recording.** Stop the recorder, wait for its upload, then complete. The user leaves the room at once;
   the browser asks before the tab is closed while an answer is still on its way.
4. **Follow-up.** Its only source was the reply to the empty answer, so the phase cannot be reached: it goes, with the
   written answer, the polling and the follow-up countdown. The review page calls an unanswered follow-up a suggestion.
5. **Question audio.** `use-question-audio.ts`: the clip, or else a voice of the browser that runs on the device and
   speaks the session language, or else a short message. Only local voices, because questions made from a CV have no clip
   and a remote voice would send their text to the browser vendor. It stops on Record, on a new question and on leaving.
6. **Analysis rate.** 8 times a second by the clock instead of every third screen frame, and never more than half of the
   main thread: on a slow phone one analysis can take longer than 125 ms.

`fidgetRatio` is a sum over frames, so it depends on the rate and on the length of the answer. Its formula stays; the
effect is reported. All other ratios and averages are per frame.

Order: as numbered, one commit each, test first. Then a browser walk at 390 and 1440 px in both modes against a stub
with the backend's rules, the strict CSP of `main.py`, and a new measurement of frame rate and main-thread load.

Out of scope: backend, `LiveInterviewRoom` (it also sends made-up camera numbers without analysis), the shared toast.
