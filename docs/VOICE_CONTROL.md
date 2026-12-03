# Voice control

Voice is an optional setting, disabled in a fresh profile. Choose Bahasa Melayu (ms-MY) or English (en-US) under Voice Language, then tap the microphone during play. An icon-only stop control also appears during automatic travel. Normal play remains available without a microphone or an installed language pack.

NYET checks the selected language with `SpeechRecognition.available({ langs, processLocally: true })`. It starts only after an `available` result and after confirming the recognition instance has local processing enabled. A missing API, unavailable or uninstalled pack, or rejected local request gives a localized message. NYET does not request pack downloads. A browser that offers them can manage them through its own interface. [Web Speech API on-device availability](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/available_static) · [Microsoft Edge local recognition](https://learn.microsoft.com/en-us/microsoft-edge/web-platform/speech-recognition-api)

| Bahasa Melayu | English | Action |
| --- | --- | --- |
| Jalan, Maju, Lari | Go, Forward, Run | Forward for 2 seconds |
| Kiri, Jalan ke kiri | Left, Go left | Left for 1.5 seconds |
| Kanan, Jalan ke kanan | Right, Go right | Right for 1.5 seconds |
| Undur, Belakang | Back, Backward | Backward for 1.5 seconds |
| Berhenti | Stop | Stop straight away |
| Lompat | Jump | One physics jump |
| Perlahan | Slow | Walk forward for 2 seconds |
| Terus | Keep going | Repeat the last direction and gait for up to 5 seconds |
| Pusing | Turn around | Turn 180 degrees |
| Tolong | Help | Show a navigation hint |

“Nyet” is an optional prefix during a tap-initiated session. Voice uses a final transcript once, maps it to the table, then discards it and stops listening. Unrecognized phrases give local feedback. NYET keeps no recordings, command history or transcripts. Switching tabs, losing focus, changing orientation or leaving gameplay cancels speech and automatic motion. Manual keyboard or touch input interrupts voice movement. Speech and destinations both use ordinary player physics.

The [Phase 1.2 report](PHASE_1_2_REPORT.md) records the tested browser capabilities and limitations.
