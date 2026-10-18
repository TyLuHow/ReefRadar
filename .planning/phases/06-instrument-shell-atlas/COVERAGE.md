# Phase 6 API coverage

No external API integration: Phase 6 builds the /explore workspace on ReefRadar's own data contract (read through the existing Phase 2 contract client) and the existing OpenStreetMap raster basemap; the api-coverage gate fired on one threat-table line naming the browser Clipboard API, which is a platform API, not a service. The services and surfaces the phase touches are listed so the decision is on record.

| capability | decision | reason |
|---|---|---|
| Contract CDN: manifest, sites and coverage reads through features/contract | INTEGRATE | Existing Phase 2 client (sha256 and Zod checked); unchanged except that the bytes half of fetchVerified is factored out |
| Contract CDN: embeddings artifact (v1/embeddings.f32) through the new useEmbeddings hook | INTEGRATE | Same verified fetch path (sha256 plus byte-length checks, little-endian decode) inside features/contract; the contract fence keeps CDN reads there (06-10) |
| Contract CDN: projection.json | OPT-OUT | Not fetched: positions are `site.projection` in sites.json and the explained variance is in the manifest (identical values, 77 KB saved) |
| OpenStreetMap raster tiles (tile.openstreetmap.org) | INTEGRATE | Existing WORLD_MAP_STYLE basemap with visible attribution (Phase 3); stubbed with a transparent PNG in every e2e and screenshot spec |
| Audio excerpts under /audio/*.wav | INTEGRATE | Same-origin committed files from the audio manifest through useClipSpectrogram (isClipPath guard), for the Bench and the compare dialog |
| ReefRadar API Gateway (/sites, /upload, /analyze, /status, /visualize) | OPT-OUT | /explore makes no API call; e2e asserts it with mockApi and expectNoUnhandledApiCalls |
| Browser Clipboard API (Copy link) | OPT-OUT | Platform API, not an external service; writeText of location.href with a failure message |
| Web fonts for the D-04 mockups (fonts.googleapis.com) | OPT-OUT | Planning artefacts only, opened locally by the owner; nothing in the app requests them (the app uses next/font) |
