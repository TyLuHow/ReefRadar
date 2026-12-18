# Phase 7 API coverage

The api-coverage gate fired on an artifacts row naming a TypeScript API ("TS API: AudioExcerpt.surface"), which is not a service. The phase does use a few external services and platform APIs, so the decisions are recorded here rather than declared absent.

| capability | decision | reason |
|---|---|---|
| figshare API: article file listing (article 29958062) | INTEGRATE | Existing extraction script; called once in 07-06 only after the owner's go-ahead naming files, source and size |
| figshare HTTP Range reads (central directory, one WAV entry per site) | INTEGRATE | Existing get_zip_central_directory and download_file_from_zip; listing first, then three WAV entries, owner-gated in 07-06 |
| figshare whole-archive download | OPT-OUT | Not needed: Range reads take one 60 s entry; the per-site archives are 3 to 17 GB |
| Contract CDN: sites.json through features/contract | INTEGRATE | Existing verified client; feeds the header count, confounds (country, place, coordinates) and chooser places; the landing island never waits for it |
| Contract CDN: embeddings, projection and coverage artifacts | OPT-OUT | Not needed by the Listening Bench |
| Same-origin committed audio under /audio/*.wav | INTEGRATE | Manifest paths through useClipSpectrogram (isClipPath allow-list) for every player, including the new /audio/ladder/ folder |
| ReefRadar API Gateway GET /samples | OPT-OUT | New players read bundled data only; the legacy gallery keeps its existing call, which the island never awaits (timing test runs with it hanging) |
| ReefRadar API Gateway /upload, /analyze, /status, /visualize | OPT-OUT | Explicitly out of scope: analysis results are Phase 9 and uploads Phase 10 |
| Crossref API | OPT-OUT | Not needed at execution: the two band papers' dates and licences were checked in research (RESEARCH F13) |
| Browser Web Audio API (AudioContext, biquads, OfflineAudioContext) | INTEGRATE | Platform API, not an external service; playback, band-pass filters and the offline filter gate, with a native audio fallback |
| Google Fonts through next/font (build time, self-hosted) | INTEGRATE | Existing next/font use; the landing island adds Hanken Grotesk and Spline Sans Mono with swap and no preload |
| GitHub Actions workflow dispatch (gh CLI) | INTEGRATE | One owner-approved update_snapshots dispatch in 07-20; no workflow input is interpolated into a command |
| AWS (router redeploy, S3 sample sync) | OPT-OUT | Owner-gated and not run in this phase; the router's bundled-manifest drift is recorded for the owner |
