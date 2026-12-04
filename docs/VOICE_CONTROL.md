# Voice control from Phase 1.2.1

These instructions document the earlier optional voice release at commit `bdb3aa4`. The current stabilization release omits voice controls.

Voice is off in a fresh profile. Use **Settings → Voice Control** to enable it after reading the microphone privacy note. Choose **Bahasa Melayu** or **English**, then choose a voice engine. The game works with touch, keyboard or tap-to-move while voice is disabled or unavailable.

| Voice engine | What NYET uses |
| --- | --- |
| Auto (default) | The installed on-device browser pack for the selected language when available. Otherwise, it offers the optional Whisper download. |
| Browser Local | The browser’s on-device recognizer. **Install Browser Language Pack** appears when the browser reports that the selected pack can be installed. The browser manages that pack. |
| Local AI (Whisper) | An optional 57.9 MB English and Malay download. Download it while online, wait for **Local voice is ready**, then use it offline. |

The model’s download progress reflects transferred bytes. Initialization has its own status while the browser loads the model into memory. Cancel an ongoing setup or select **Retry Voice Setup** after an error. Use **Remove Voice Model** to clear the game’s local AI data. Browser storage eviction or clearing site data may require downloading it again. The game’s offline-ready badge covers the adventure separately from voice.

During play, tap the microphone above Jump and speak one short command. Allow microphone access if prompted. Whisper listens for up to three seconds and releases the microphone before transcribing. Brief feedback appears beside the controls. If a one-word command is missed, try the longer phrase from the table.

| Bahasa Melayu | English | Action |
| --- | --- | --- |
| Jalan, Maju, Jalan ke depan | Go, Forward, Go forward | Run forward for 2 seconds |
| Lari | Run | Run forward for 2 seconds |
| Kiri, Jalan ke kiri | Left, Go left | Move left for 1.5 seconds |
| Kanan, Jalan ke kanan | Right, Go right | Move right for 1.5 seconds |
| Undur, Belakang | Back, Backward, Move backward | Move backward for 1.5 seconds |
| Berhenti | Stop | Cancel movement |
| Lompat | Jump | One jump, if grounded |
| Perlahan | Slow | Walk forward for 2 seconds |
| Terus | Keep going | Repeat the last direction and pace for up to 5 seconds |
| Pusing | Turn around | Turn 180 degrees |
| Tolong | Help | Show a navigation hint |

“Nyet” is an optional prefix, as in “Nyet, lompat.” The game normalizes lower/uppercase, punctuation and spacing, then matches the complete phrase. Use the Stop icon for an immediate stop while the character is travelling. Keyboard and touch movement interrupt speech or voice-controlled motion immediately. Pausing, switching tabs or losing window focus cancels listening and discards pending recognition. Voice uses the same physics and collisions as the other controls.

For parents, microphone audio and transcripts stay in memory on the device for the command and are then discarded. NYET sends requests to distribute static model files only when the optional model is downloaded. No voice data is sent, saved or tracked. Use an HTTPS origin (or localhost in development), allow microphone access and keep the game foregrounded. Native recognition depends on the browser’s installed language packs. Whisper also needs Cache Storage, WebAssembly, Web Workers and browser microphone support.

The [Phase 1.2.1 report](PHASE_1_2_1_REPORT.md) covers browser support, measurements and rollout.
