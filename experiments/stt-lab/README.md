# STT lab (Pha 2A)

A throwaway kit that measures whether Vietnamese and mixed Vietnamese/English speech can be recognised inside
the browser. Nothing here is product code. Read `THRESHOLDS.md` for what counts as a pass, `FINDINGS.md` for
what is known so far, and `clips/README.md` for the recordings it needs.

## Run it

Needs Node 22 or newer, `tar`, and about 1 GB of disk. Run everything in this folder.

```bash
node fetch.mjs                    # runtimes and models, about 380 MB downloaded, 360 MB kept
node --test "lib/*.test.mjs"      # WER/CER and end-of-speech rules
node serve.mjs                    # http://localhost:8081 isolated, http://localhost:8082 not isolated
```

Open http://localhost:8081 in Chrome or Edge, type the machine name, press **Run clips**, then **Export results as
JSON**. Do the same on http://localhost:8082. Keep the tab in front and the laptop plugged in. Save the files in
`results/` and commit them.

- Runs expected to fail on port 8082: both Moonshine variants. Their error text is the result.
- `?threads=N` changes the thread count asked for by the multi-threaded variants (default: 4, or fewer if the
  machine has fewer).
- **Record from microphone** uses the real clock and shows one line per pause. It has no reference, so no WER.
- No clips yet? `node fetch.mjs --public-clips`, then open
  `http://localhost:8081/?manifest=clips/public/manifest.json`. That is a smoke run, not the benchmark.

## Second machine

Clone the branch there and run the same commands, copying the `clips/` folder over (audio is not in git).
Opening this machine's address from another one does not work: browsers only allow isolation and the microphone on
`localhost` or HTTPS, and the server listens on localhost only for that reason.

## Android phone

Turn on USB debugging, connect the cable, and forward the ports, so the phone sees them as its own `localhost`:

```bash
adb reverse tcp:8081 tcp:8081
adb reverse tcp:8082 tcp:8082
```

Then open http://localhost:8081 in Chrome on the phone. The export lands in the phone's Downloads folder.
Uncheck transformers.js on phones with little memory: it takes about 700 MB. An iPhone needs the page behind HTTPS;
this kit does not set that up.

## Server side

Python 3.10 or newer, in a virtual environment outside this folder:

```bash
pip install -r server/requirements.txt
python server/measure_server_stt.py clips --candidates whisper-medium zipformer-vi \
    --label "minipc, i3-7100T, 11 GB" --out results/server-minipc.json
```

`whisper-medium` downloads about 1.5 GB on first use and takes about 2 GB of RAM while it runs, so on the
production machine pick a quiet hour. It goes to the Hugging Face cache, wherever `HF_HUB_CACHE` or `HF_HOME` points.
`zipformer-vi` reads `models/`, so copy that folder over if the server cannot run `fetch.mjs`. Without Node on that machine the scores stay empty; copy the JSON to one that
has it and run `node lib/score.mjs results/server-minipc.json`.

`phowhisper-small` needs a one-time conversion, because VinAI only publishes the PyTorch weights and asks for a
Hugging Face login and acceptance of their terms. Do that on a PC, then copy the folder to the server:

```bash
pip install -r server/requirements-convert.txt
hf auth login
ct2-transformers-converter --model vinai/PhoWhisper-small --quantization int8 \
    --copy_files tokenizer.json preprocessor_config.json --output_dir models/phowhisper-small-ct2-int8
```

## Files

| Path | What |
|---|---|
| `app.mjs`, `worker.js`, `index.html` | the page; `worker.js` holds the three recognisers |
| `lib/wer.mjs`, `lib/vad.mjs` | scoring and end of speech, shared by everything |
| `lib/score.mjs` | fills in or refreshes the scores of a result file |
| `server/measure_server_stt.py` | server-side candidates, same JSON shape |
| `results/smoke/` | smoke runs on public clips, one machine; not the benchmark |
