# Self-hosted camera models and font (plan item 3.4, first half)

After this change the page loads nothing from `cdn.jsdelivr.net`, `storage.googleapis.com`, `fonts.googleapis.com` or
`fonts.gstatic.com`. COOP and COEP are not part of it: they wait for a measurement.

## Where each asset comes from

| Asset | Source in the build | Why |
|---|---|---|
| MediaPipe wasm and its loader (SIMD and no-SIMD pairs) | `?url` imports from `node_modules/@mediapipe/tasks-vision/wasm` | same npm package as the JS, so one version; no plugin; also works in `vite dev` |
| `face_landmarker.task` (3.6 MB), `pose_landmarker_lite.task` (5.5 MB) | committed in `FE/src/assets/mediapipe/`, SHA-256 checked when a build starts | the files have not changed since 2023; CI and the server can build offline and never wait for Google. Cost: 9.5 MB once in the repository |
| Inter (latin, latin-ext, vietnamese) | npm `@fontsource-variable/inter`, pinned to 5.3.2 | its three files are byte-identical to the ones Google Fonts serves us today; 6.x cuts the subsets differently |

Vite emits all of them under `/assets/` with a content hash in the name. Licences: MediaPipe package and models
Apache-2.0, Inter OFL-1.1.

## CSP and deploy order

The new frontend runs under the old CSP (everything is `'self'`). The old frontend does not run under the new CSP, and
backend and frontend are deployed in separate steps. So the backend decides per page load: an `index.html` that carries
`<meta name="invera-assets" content="self-hosted">` gets the tight policy, one without it keeps today's policy. Any
deploy order works, and so does rolling the frontend back. Once the new frontend is live for good, the old policy and
the check are deleted.

The marker is on the new build, not a search for CDN names in the old one: builds before 1 January 2027 imported the
font from the stylesheet, so their `index.html` names no CDN.

## Serving

- `.wasm` already has the right type. `.woff2` and `.task` fall back to `text/plain`: register both.
- `FileResponse` ignores `If-None-Match`, so without `Cache-Control` a browser downloads about 18 MB again. Files under
  `/assets/` have a hash in their name: send `public, max-age=31536000, immutable` for those only.
- A missing file with an extension already gives 404. Pin it with a test.

## Steps, each tested first and committed on its own

1. Models in the repository and the hash check.
2. The hook loads wasm and models from our origin.
3. Inter from npm.
4. Backend: types, caching, CSP, tests that read the frontend sources.
5. Browser proof against the real backend (`uvicorn --lifespan off`), fake camera, both deploy orders.
