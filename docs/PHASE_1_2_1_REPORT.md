# Phase 1.2.1 local multilingual voice report

## Native recognition and fallback

Phase 1.2 returned the same unavailable message when the recognition constructor, its on-device options or the selected installed pack was missing. An HTTPS page can expose browser recognition with no installed local pack. Microphone permission is separate. NYET now probes `SpeechRecognition.available({langs: [locale], processLocally: true})` and confirms that the instance can force `processLocally`. Browser Local offers an explicit install action only for a pack in a downloadable state. Auto offers the local Whisper download when native speech cannot start.

| Probe | English (`en-US`) | Bahasa Melayu (`ms-MY`) |
| --- | --- | --- |
| Windows Edge 158.0.4370.45, local availability | `unavailable` in the tested profile | `unavailable` in the tested profile |
| Playwright Chromium 159.0.8154.6 on Windows | The isolated harness renderer closed during `available()` | Same result with a separate probe |
| Playwright WebKit 27.2 on Windows | On-device API unavailable | On-device API unavailable |
| API test doubles | Exercises ready and downloadable packs, explicit success/failure of install, permission errors and forcing `processLocally` | Exercises language-specific unavailable and missing API paths |

Edge documents English as one of its supported on-device languages. Its list omits Malay. The tested Edge profile offered neither pack for installation, so the smoke tests used the fallback and the test suite simulated native install and recognition events. On deployment, the static response permits `microphone=(self)` and `on-device-speech-recognition=(self)`. Voice needs a secure origin or localhost. [Edge local speech API](https://learn.microsoft.com/en-us/microsoft-edge/web-platform/speech-recognition-api)

## Runtime and hosting

- Transformers.js 4.3.2 uses the multilingual `onnx-community/whisper-tiny` model pinned at `ff4177021cc41f7db950912b73ea4fdf7d01d8e7`. Both graphs use q8 weights. The Worker requests `english` or `malay` with the transcription task, using the selected language throughout the session. Automatic detection is disabled because it has no short-command accuracy evidence here. [Transformers.js runtime configuration](https://huggingface.co/docs/transformers.js/custom_usage) · [Pinned ONNX files](https://huggingface.co/onnx-community/whisper-tiny/tree/ff4177021cc41f7db950912b73ea4fdf7d01d8e7/onnx) · [Whisper Apache 2.0 license](https://huggingface.co/openai/whisper-tiny)
- The encoder is 10,124,990 bytes and the merged decoder is 30,719,241 bytes. The model and its configuration total 43,613,734 bytes. Including the same-origin WASM runtime and its loader, the optional pack is 57,902,953 bytes (57.9 MB), plus around 0.51 MB of lazy worker code and the audio capture module. The decoder exceeds the 25 MiB Cloudflare Static Assets file limit. The explicit download uses immutable Hugging Face revision URLs for the model and same-origin, versioned URLs for the runtime. The two graphs are checked against their pinned SHA-256 digests. The game precache excludes optional voice assets. [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- The measured path uses single-threaded CPU WebAssembly in a dedicated worker. Its uncompressed binary is about 14.3 MB. The pinned ONNX Runtime’s general WebGPU JSEP binary is about 28.4 MB and the Asyncify variant about 26.9 MB. Both exceed the static-file limit. The smaller JSPI WebGPU variant depends on newer browser support. GPU operator coverage, GPU contention with Three.js and net latency gains remain unverified for this model. This release uses WASM on both a GPU-exposing Chromium profile and a no-WebGPU WebKit profile. There is no WebGPU execution attempt in this release. [ONNX Runtime imports and builds](https://github.com/microsoft/onnxruntime-inference-examples/tree/main/js/importing_onnxruntime-web)
- Cache Storage retains the verified assets by origin and version. The worker reuses the initialized pipeline for consecutive commands. Cold reloads initialize once from disk. Remove Voice Model clears the pack and lazy code caches. The UI surfaces download progress, initialization, cancellation, download retry, insufficient storage and required redownload after eviction.

## Privacy and command handling

Voice is disabled by default. The opt-in UI explains microphone access to parents. A microphone tap captures up to three seconds of mono audio in memory and resamples it to 16 kHz. The game stops the microphone tracks before transcription. It cancels active speech on manual movement, pause or leaving the foreground. Silence and low-variance noise are discarded before inference. The Worker clears its audio array and returns transient text to the command dictionary. The dictionary removes punctuation and an optional Nyet prefix and compares complete approved phrases. Transcripts stay out of UI text, logging, permanent storage and network requests.

The browser network trace showed zero optional voice requests on a fresh profile, then static GETs after consent. Inference used the same app with the browser offline, with zero network events in the sample matrix. The production build uses no speech endpoint. Native recognition starts only after the browser confirms local processing, so its underlying pack management remains with the browser.

## Measurements

Playwright on a Windows host. Chromium used a 390 × 844 phone viewport and WebKit used a 1024 × 768 tablet viewport. The 3D scene was running during inference. These emulations exercise browser code and layout. Hardware Android, Safari on iOS/iPadOS, device memory pressure, battery and thermal behavior need measurement on physical devices.

| Check | Result |
| --- | --- |
| Fresh opt-in in Chromium | About 16.9 seconds from download click to ready in one run |
| Larger matrix setup | 21.4 seconds in Chromium and 10.3 seconds in WebKit, including asset download and initialization |
| English speech | 10 of 12 recorded one-word command clips produced the intended action in both engines. All 3 unrelated “yes” clips were rejected. One synthetic “go left” was recognized. |
| English recognition latency | 2.11–2.87 seconds in Chromium and 1.78–2.54 seconds in WebKit, excluding capture |
| Bahasa Melayu speech | Both human clips (“jalan” and “berhenti”) matched the intended command. Three of four natural synthetic command clips matched after accounting for “jalan kekiri,” and the unrelated “selamat pagi” was rejected. The synthetic “Nyet, lompat” missed. Four additional eSpeak command fixtures all missed. |
| Bahasa Melayu recognition latency | 2.4–3.4 seconds for the natural synthetic clips. The two human clips took 10.6 and 19.0 seconds in the heavily contended run. A separate trial of “jalan” took 3.9 seconds. These are single-worker inference times, excluding capture. |
| Rendering during matrix | Sampled about 29 fps in Chromium and 42 fps in WebKit with the 3D scene running. These are emulated browser observations on the Windows host. |

The English recordings are from the [TensorFlow Speech Commands corpus](https://www.tensorflow.org/tutorials/audio/simple_audio). “Go” and “left” each had one error. Those clips decoded as unrelated phrases and caused no action. The human Malay clips are Creative Commons Malaysian Malay pronunciations. The natural synthetic phrases used a Microsoft Malay voice in the QA harness. No synthesized voice service is used by the game. Ages were unavailable in the English subset and no adult live-speaker panel was run. These small samples give no estimate for children’s voices. [“Jalan” recording](https://commons.wikimedia.org/wiki/File:Ms-MY-jalan.ogg) · [“Berhenti” recording](https://commons.wikimedia.org/wiki/File:Ms-MY-berhenti.ogg)

The Windows host has an Intel Core Ultra X7 358H with 16 logical processors. Under concurrent browser test load, inference sometimes exceeded the game’s 16-second guard and the game cancelled that command. The 57.9 MB is storage, and the browser needs extra working memory for decoded weights and ONNX tensors. Peak memory and power were not measured. Real phone or tablet performance may differ. Voice stays optional on resource-constrained devices. A smaller bilingual keyword classifier is a candidate for a later low-end device trial.

## Release validation

- Production build, TypeScript, ESLint and 21 unit tests passed.
- The existing Playwright suite passed 18 tests with 12 configured browser-specific skips. It exercised the full adventure and save progression, water/fence/railing/outer boundaries, touch controls, offline playback and the rig’s animations. All 4 additional fallback browser cases passed, including optional consent, unsupported capability and download retry.
- The Chromium microphone harness captured a human “right” recording through a MediaStream after taking the game offline. It entered Running, moved right, and produced no network requests. Capture and transitions took approximately 4.4 seconds and post-capture recognition about 3.4 seconds in that run. The same browser verified denial feedback, silence rejection and removal of voice cache data while offline. A capture-module bug found by this test was corrected by loading the downloaded worklet from Cache Storage.
- With the cached pack and a cold offline reload, Chromium reinitialized Whisper and moved the monkey in response to a synthetic Malaysian Malay “jalan ke kanan” routed through the microphone. A recorded one-word “jalan” passed direct inference and missed when replayed through this capture path.
- Wrangler authenticated to the existing nyet account and the assets passed a dry run. Microsoft’s ONNX Runtime 1.31.0 license and third-party notices are shipped with the runtime. [Upstream distribution](https://www.nuget.org/packages/Microsoft.ML.OnnxRuntime.Managed/1.31.0)

## Live verification

Worker version `834d388f-e15f-4de0-bb4e-7da44109d0d7` serves release commit `bdb3aa4` and PWA cache `nyet-f3cc8e584a11f753`. HTTPS returned the microphone and local recognition headers, service worker, character rig, voice worker, audio capture module and WASM runtime. [Play NYET](https://nyet.nagakeciks.workers.dev)

Two fresh Chromium phone-sized profiles each downloaded the optional pack explicitly. After a reload with networking disabled, the deployed game captured a human English “right” recording and a synthetic Malay “jalan ke kanan”. Each moved the monkey right with the Running animation. Recognition feedback followed the processing state in about three seconds in both runs. The request records contained only the same-origin cached worker and an in-memory blob during speech. The browser also exercised permission-denial feedback, silence rejection and optional cache removal while offline.
