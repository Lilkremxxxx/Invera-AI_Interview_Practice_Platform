# TinyASR

Speech recognition in the browser, used by `src/lib/speech/`. By Telegram, <https://github.com/dkaraush/tinyasr>,
Apache-2.0 (`LICENSE`). The models were trained mainly on [YODAS v3](https://huggingface.co/datasets/espnet/yodas3)
(CC BY 3.0). Voice detection: [Silero VAD](https://github.com/snakers4/silero-vad) (MIT).

`tinyasr.wasm` and `tinyasr-relaxed.wasm` are built from `wasm/`, which adds only memory functions to the unchanged
library. The relaxed one takes about half the time and needs a newer browser. To build them, with Rust and
`rustup target add wasm32-unknown-unknown`, run in `wasm/`:

```sh
FEATURES=+simd128,+bulk-memory,+nontrapping-fptoint
RUSTFLAGS="-C target-feature=$FEATURES" cargo build --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/tinyasr_web.wasm ../tinyasr.wasm
RUSTFLAGS="-C target-feature=$FEATURES,+relaxed-simd" cargo build --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/tinyasr_web.wasm ../tinyasr-relaxed.wasm
```

The models (35 MB for Vietnamese, 32 MB for English) are not in Git. `npm run build` downloads them once into
`public/assets/speech/` and fails when one does not match its SHA-256 in `src/lib/speech/models.json`. Without them, as in
`npm run dev` before the first build, recordings go to the server.

Wrong words on the first FLEURS dev clips: 5.6% in Vietnamese (60 clips), 6.0% in English (30 clips).
