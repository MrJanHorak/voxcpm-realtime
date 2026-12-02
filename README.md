# VoxCPM Real-Time Voice Engine

A local Windows voice engine for trained VoxCPM2 LoRA voices. It uses a pinned audio.cpp Q8 backend and can return Perth-watermarked WAV audio through a local API. The browser test page lets you load a voice, enter text and play or download the result. Voice recordings, adapters, model weights and generated audio stay on your computer and are excluded from Git.

## Quick start

The following assumes the dedicated runtime, matching base model and a private `step150` voice package are already installed. For a new installation, see [Setup](docs/SETUP.md) and [Voice packages](docs/PHASE6.md).

1. Open PowerShell in the project folder and activate `.venv`.
2. Start the local manager:

   ```powershell
   python -m voxcpm_realtime.voice_manager --mode offline
   ```

3. Open **http://127.0.0.1:8767/** on the same computer. Select `step150`, click **Load voice**, enter text, then click **Generate speech**. Use the audio controls to listen or download the WAV.

For live playback, start the manager with `python -m voxcpm_realtime.voice_manager --mode streaming`, open the same page, load a voice, enter text and click **Speak live**. **Stop** interrupts playback. **Generate speech** still creates a complete downloadable WAV in either mode. The live test requires streaming mode and a browser with Web Audio and streaming fetch support.

First playback measures the time from the click to scheduled browser playback, including generation, verification, and the browser queue, but not output-device latency. Generation time includes watermarking; real-time factor is generation time divided by audio duration (less than 1 is faster than playback). Playback duration updates when each segment finishes.

The live test also shows cumulative RMS (average) and peak levels of the received PCM in dBFS, before browser playback volume. Silence appears as −∞ dBFS and 0 dBFS is the maximum digital level. The playback volume slider can boost quiet audio up to 4×; too much boost can cause audible clipping. It affects listening in the browser, not the stream or downloadable WAV. The level readings do not measure speaker output or system volume.

Use **+ Add text box** to build a reusable queue, then click **Speak live**. Each nonempty box becomes a separate generation request; its text stays in place for another run. While audio is playing, fill a new box and click **Queue new text**. Queued text and settings are snapshots: editing an already queued box affects the next run. Stop clears pending playback, not the boxes. The initial playback buffer slider adds a deliberate delay before the first segment; increasing it can reduce gaps. The pause slider is captured when an item is queued and sets a minimum pause before that item's audio. Both sliders affect browser scheduling, not model speed or watermarking. The seed can be held fixed for comparisons.

Enter notes for each latest run and use **Download JSON** to save the current boxes and settings, plus up to 100 runs with per-item results, timing, levels, gap estimates, playback gain changes and notes. Run status distinguishes complete, stopped and failed tests; a download taken while playing is partial. **Restore saved test** reloads the boxes, settings and saved runs from a Voice Lab JSON file; it does not load a voice or start playback. Download before refreshing to retain the results. The JSON contains your text, voice ID and notes, but not the audio, voice packages or model files; review it before sharing. Per-item and timing values are diagnostic estimates, not a guarantee of audible quality.

The **Compare runs** table shows two selected runs side by side, including their queued text, settings, timings, estimated gaps and notes. It also works after restoring a saved JSON file. The voice selector lists valid packages from the configured voices folder; non-hidden folders with missing or invalid package manifests appear separately with a reason and cannot be loaded. Click **Refresh** after adding or repairing a package. A passing static check does not guarantee that the backend can load it. See [Voice packages](docs/PHASE6.md) before preparing another voice.

First model audio measures time from the server beginning the backend request to receiving its first raw chunk, before verification. Watermark time is cumulative CPU processing and verification for the latest item, including one-time initialization when shown separately. The watermarker is retained for later requests. Generation time includes model and watermark processing and time spent receiving the stream; these figures should not be added together. Gap count and duration estimate scheduling underruns beyond 30 ms, excluding the selected pause, and do not identify silence synthesized into speech. Queued playback is an estimate based on scheduled audio. The clipping warning estimates the effect of browser gain on the highest received peak; it is not a measurement of the actual speaker output.

Style prompts such as `(cheerful, relaxed tone) Hello there!` can be entered as text to experiment. Their effect on the installed backend and trained voice is not guaranteed. Compare the same sentence and seed, and listen for changes in voice identity and pacing.

Each live segment is Perth-watermarked and verified before it is sent. Verification retains a tail and may extend a segment, adding latency. A later failure stops the stream; earlier verified audio may already have played. Stop closes the browser connection and stops queued playback; an in-progress backend read or verification may finish before the voice becomes available again. Streaming is experimental and may have gaps if generation is too slow. See [Watermarked streaming](docs/PHASE6_STREAMING.md).

## For application developers

Use `POST http://127.0.0.1:8767/api/synthesize` for a complete 48 kHz mono WAV with the Perth watermark applied and checked. Start the manager and select a voice first. See [API integration](docs/API.md) for complete HTTP and Python examples, errors and streaming details.

**Important:** `/v1/audio/speech`, the underlying audio.cpp server and older native endpoints return raw audio without applying the watermark. The `step150` package explicitly requires the Perth implicit watermark. Use `/api/synthesize` or the provided watermarking clients for this voice.

## Current scope

- One active voice at a time; switching restarts the backend. Switching between distinct trained voices has not yet been tested.
- The local manager and test page have no authentication and are intended for localhost, not direct exposure to a network or the internet.
- Watermarked live streaming is experimental. Segment detection, short-excerpt detection and failure behavior have limitations described in [Watermarked streaming](docs/PHASE6_STREAMING.md).
- The tested hardware is an NVIDIA RTX 3050 Laptop with 4 GB VRAM. Loading a voice takes time, and other GPU workloads can affect availability and speed.
- The voice package validator performs static checks; it cannot prove a voice is compatible with a model or assess generated speech quality.
- The local detector check does not guarantee a watermark survives all edits or transformations. Label generated audio appropriately and use voice assets only with permission.

## Documentation

- [Dedicated Windows runtime setup](docs/SETUP.md)
- [Application API and browser test page](docs/API.md)
- [Private voice packages and buffered watermarking](docs/PHASE6.md)
- [Voice manager and switching](docs/PHASE6_MANAGER.md)
- [Experimental watermarked streaming](docs/PHASE6_STREAMING.md)
- [Earlier native and Q8 benchmarks](docs/PHASE3.md)

The separate `voiceover-automation` training repository is not modified by this project.
