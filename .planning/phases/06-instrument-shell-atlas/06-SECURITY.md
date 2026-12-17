---
phase: "06"
slug: "instrument-shell-atlas"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-17"
---

# Phase 06 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

Every planned mitigation was checked against the code by gsd-security-auditor (read only, on `db57fb0`). It found 62 of 63 in place. The missing one, T-06-12-02, was fixed afterwards and has a test. This audit checks the planned list; it did not look for new threats.

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Address bar to app | Anyone can write a `/explore` link | Ids, filters, sort, camera; all public |
| Contract CDN to app | Manifest, sites and embeddings | Public data, checked by sha256 for published versions |
| Contract text to page | Labels, notes, links | Text and https links only |
| App to OpenStreetMap | Map tile requests | The area being viewed, and the site origin |
| CI dispatch inputs to shell | `update_snapshots`, `before_ref` | Not inserted into commands |

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-06-SC | Tampering | npm install of nuqs | high | mitigate | blocking-human legitimacy checkpoint (Task 1) before install; exact pin 2.10.1; lockfile committed; `npm ci` in CI | closed |
| T-06-01-01 | Tampering / XSS | url-state `site` | medium | mitigate | the id is only compared against contract site ids and rendered as React text; it never builds a fetch URL or an href; an unknown id means no selection (06-03 adds replace cleanup and a truncated echo) | closed |
| T-06-01-02 | Spoofing | SiteView links | medium | mitigate | every external link goes through `safeHttpsUrl` / `doiUrl`; non-https values render as plain text; new-tab links carry `rel="noopener noreferrer"` | closed |
| T-06-01-03 | Information disclosure | `window.__exploreMap` | low | mitigate | set only when `NEXT_PUBLIC_E2E_HOOKS === '1'`, which only playwright.config.ts sets (never Vercel) | closed |
| T-06-01-04 | Information disclosure | OSM tile requests | low | accept | existing basemap (03-09); tiles reveal only the visitor's viewport to OSM, as on /sites today | closed |
| T-06-01-05 | Denial of service | overlay re-render | low | mitigate | positions written imperatively on `move`, no React state per frame | closed |
| T-06-02-01 | Tampering | embeddings decode | low | mitigate | byte length checked against count x dim x 4 before decoding; little-endian decode is explicit | closed |
| T-06-02-02 | Spoofing / integrity | mockup copy | medium | mitigate | every value computed; `--check` fails on drift, recomputation mismatch or a banned phrase | closed |
| T-06-02-03 | Information disclosure | font requests | low | accept | viewing a local mockup reveals only a font request to Google; no data leaves the machine | closed |
| T-06-02-04 | Tampering | inline scripts | low | accept | scripts are generated from committed data, draw canvases only, and are never served by the app | closed |
| T-06-03-01 | Tampering / XSS | url-state parsers | high | mitigate | literal parsers for enums; site, cluster, place, dataset and cmp allowlisted against the loaded contract and manifest; values reach the DOM only as React text; the unknown-id echo is truncated to 40 characters; no parameter builds a fetch URL or an href | closed |
| T-06-03-02 | Denial of service | list parameters | medium | mitigate | lists deduplicated and capped at the number of known values, cmp capped at 3, bounded loops only | closed |
| T-06-03-03 | Tampering | camera parameters | low | mitigate | NaN dropped, values clamped and rounded before use | closed |
| T-06-03-04 | Tampering | prototype pollution via names | low | mitigate | parsers keyed by a fixed object; unknown parameters (including cv) are never read or rewritten by this module | closed |
| T-06-03-05 | Information disclosure | URL in error reports | low | accept | keys hold public reference ids and a map centre only; features/monitoring already scrubs URLs | closed |
| T-06-03-06 | Denial of service | Safari history rate limit | low | mitigate | camera written once per moveend through nuqs throttling; never inside move | closed |
| T-06-04-01 | Tampering | derive.ts inputs | medium | mitigate | the engine only compares values against contract-derived value sets; an unknown value matches nothing and was already dropped by sanitize | closed |
| T-06-04-02 | Denial of service | faceted counts | low | mitigate | O(facets x sites) per render, memoised; at most a few hundred operations at this data scale | closed |
| T-06-04-03 | Spoofing / integrity | counts in copy | medium | mitigate | every count is computed from the contract; the brute-force test and copy-claims gate guard against typed figures | closed |
| T-06-05-01 | Denial of service | offset resolver | low | mitigate | union-find over at most a few hundred points per moveend; computed on moveend only, never per frame | closed |
| T-06-05-02 | Tampering | cluster slug | low | mitigate | only slugs from deriveClusters over the contract are selectable; unknown slugs were dropped by sanitize | closed |
| T-06-05-03 | Denial of service | tile failure | low | mitigate | non-fatal tile errors keep marks drawn and show one line; fatal errors use the no-map notice | closed |
| T-06-06-01 | Spoofing | Overview and Dataset links | medium | mitigate | `doiUrl` and `safeHttpsUrl` for every href; non-https values render as text; `rel="noopener noreferrer"` on new-tab links | closed |
| T-06-06-02 | Tampering | coverage flags | low | mitigate | flags come only from the sha256-verified manifest through useCoverage | closed |
| T-06-06-03 | Spoofing / integrity | counts | medium | mitigate | every count computed from the contract; unit test asserts against the fixture file | closed |
| T-06-07-01 | Tampering | chip text | low | mitigate | chip text is built from contract fields and rendered as React text only | closed |
| T-06-07-02 | Denial of service | cone navigation | low | mitigate | O(n) over visible marks per key press; no listeners per mark beyond the group handler | closed |
| T-06-07-03 | Repudiation / a11y | duplicate focusables | low | mitigate | one roving tab stop; the chip is aria-hidden so names are not doubled | closed |
| T-06-08-01 | Spoofing | Source block links | medium | mitigate | `doiUrl` / `safeHttpsUrl` for every href, plain text otherwise, `rel="noopener noreferrer"` | closed |
| T-06-08-02 | Tampering / XSS | contract text | low | mitigate | definitions, notes and status_basis render as React text only; no HTML injection path | closed |
| T-06-08-03 | Tampering | cmp manipulation | low | mitigate | toggleCompare enforces compareAddReason (recording required, cap 3); sanitize already dropped invalid ids | closed |
| T-06-09-01 | Spoofing / integrity | method line | medium | mitigate | numbers read only from the verified manifest; a missing value replaces the plot with an error state, never a default figure | closed |
| T-06-09-02 | Tampering | projection coordinates | low | mitigate | positions only from the Zod-validated sites artifact (location-only sites have projection null by schema) | closed |
| T-06-09-03 | Denial of service | morph | low | mitigate | one CSS transition per lens switch; no frame loop; reduced motion zeroes the token | closed |
| T-06-10-01 | Tampering | embeddings bytes | high | mitigate | sha256 checked against the verified manifest with crypto.subtle (fail closed when unavailable), byte length checked twice, typed errors, no fallback list | closed |
| T-06-10-02 | Spoofing (preflight / CORS) | fetchVerifiedBytes | medium | mitigate | the single fetch keeps `{ credentials: 'omit' }` and sets no headers; contract-no-preflight.test.ts scans it | closed |
| T-06-10-03 | Tampering | reference fixture | low | mitigate | the generator verifies the embeddings sha256 and is committed beside the JSON; regeneration must produce no diff | closed |
| T-06-10-04 | Denial of service | ranking | low | mitigate | norms cached per matrix; one O(count x dim) pass per selection (about 61k multiplies) | closed |
| T-06-11-01 | Tampering | sort key | low | mitigate | column allowlisted against SORT_COLUMNS by the parser; unknown values fall back to the default | closed |
| T-06-11-02 | Tampering / XSS | table cells | low | mitigate | every cell is React text from contract fields (DataTable has no HTML injection path, T-04-11-01) | closed |
| T-06-11-03 | Denial of service | shared component change | low | mitigate | additive optional props with unchanged defaults; existing DataTable tests and fixtures baselines guard it | closed |
| T-06-12-01 | Tampering / SSRF-like | clip loading | medium | mitigate | the URL never names a file: ids map to `excerptForSite` entries from the committed manifest, and useClipSpectrogram refuses anything but `/audio/*.wav` (isClipPath, T-04-13-02) | closed |
| T-06-12-02 | Spoofing / integrity | attribution | medium | mitigate | the attribution line is built from src/data/citations.json through formatCitation; DOI and licence are always present on the audio surface | closed (fixed 2026-12-17, d0c9c82) |
| T-06-12-03 | Denial of service | three decodes | low | mitigate | at most three clips (cmp cap), each decoded once and cached per URL by useClipSpectrogram | closed |
| T-06-13-01 | Repudiation / a11y | focus trap | medium | mitigate | the Full snap reuses the Phase 4 RAC modal (trap, aria-hidden outside, Escape, focus restore); no hand-rolled trap | closed |
| T-06-13-02 | Denial of service | drag handler | low | mitigate | pointer capture released on up and cancel; no frame loop; snap computed once on release | closed |
| T-06-13-03 | Tampering | layout state | low | accept | sheet snap and filters-open state are transient and never written to the URL | closed |
| T-06-14-01 | Spoofing | destination hrefs | low | mitigate | hrefs are constants in INSTRUMENT_HREFS, never built from data or the URL | closed |
| T-06-14-02 | Tampering | legacy baselines | high | mitigate | Navbar, Footer and legacy.css untouched (git diff check); legacy-baselines.test.ts pins the 33 files | closed |
| T-06-14-03 | Repudiation / a11y | mobile menu focus | low | mitigate | Phase 4 Sheet focus contract reused; e2e asserts trap, Escape and focus return | closed |
| T-06-15-01 | Information disclosure | fixtures section in production | medium | mitigate | the section loads only through the existing NEXT_PUBLIC_DEV_FIXTURES dynamic import; check-dev-fixtures-excluded.mjs runs on a flag-less build | closed |
| T-06-15-02 | Tampering | fixtures baseline set | medium | mitigate | the slug is excluded from fixtures-shots by a named constant; guard tests assert the expected set is unchanged and contains no explore-workspace name | closed |
| T-06-15-03 | Information disclosure | tile requests from tests | low | mitigate | ensureMocked stubs the OSM host for every fixtures spec | closed |
| T-06-16-01 | Tampering / command injection | ci.yml steps | medium | mitigate | no workflow input is interpolated into a run command; the new steps mirror the reviewed fixtures steps | closed |
| T-06-16-02 | Tampering | other baseline sets | high | mitigate | own project, spec and snapshot directory; config guard asserts isolation; legacy-baselines.test.ts pins the 33 legacy files | closed |
| T-06-16-03 | Information disclosure | test network | low | mitigate | tiles stubbed, mockApi installed, expectNoUnhandledApiCalls after each test | closed |
| T-06-17-01 | Tampering | gate weakening | medium | mitigate | defects are fixed in the owning source; caps are computed from the contract; no exemption is widened without a named reason in the spec | closed |
| T-06-17-02 | Information disclosure | network leaks from tests | low | mitigate | mockApi, stubOsmTiles and expectNoUnhandledApiCalls in every new spec | closed |
| T-06-17-03 | Spoofing / integrity | typed figures | medium | mitigate | explore-copy.test.ts scans both explore directories for typed counts, percentages and dimensions | closed |
| T-06-18-01 | Tampering | legacy baselines | high | mitigate | only fixtures-snapshots and explore-snapshots are downloaded; legacy-baselines.test.ts must pass before the commit; the commit may not contain a visual.spec.ts-snapshots path | closed |
| T-06-18-02 | Tampering | fixtures baselines | medium | mitigate | only composition-* files may change; any other change stops the checkpoint; fixtures-baselines.test.ts guards the set | closed |
| T-06-18-03 | Tampering | explore baselines | medium | mitigate | generated only in the pinned Docker dispatch; explore-baselines.test.ts pins the set; the spec fails closed in CI | closed |
| T-06-18-04 | Repudiation | owner sign-off | low | mitigate | dated decision with an option id in the review record | closed |

## Found during the audit

| What | Severity | Result |
|---|---|---|
| T-06-12-02: the compare window played recordings without showing the DOI or licence | medium | Fixed: the window carries the Bench's attribution line; asserted in `explore-bench.spec.ts` |
| Compare ids from a link were shown as chips before the contract loaded; a crafted id could make the window throw | low | Fixed: only ids with a recording are shown; `explore-fixes.test.tsx` |
| A long link could add one notice for every bad compare id | low | Fixed: one notice; `explore-url.test.ts` |
| `?cv=N` for a contract version newer than the build loads a manifest with no hash check, and `/explore` does not say so | low | Open. A Phase 2 decision (WR-02). It matters if contract v3 is published before the app is redeployed |
| Vercel Speed Insights may receive the full `/explore` address | low | Open, not confirmed. The address holds no private data |
| axe `target-size` gives no result on the Explore fixtures page | low | Open. `fixtures-targets.spec.ts` checks sizes there instead |

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| R-06-01 | T-06-01-04 | Same public basemap as /sites; the referrer policy sends only the origin. | Phase 6 plan; reason rechecked by the auditor. Not separately signed by the owner | 2026-12-17 |
| R-06-02 | T-06-02-03 | Local mockup pages ask Google Fonts for a font and send nothing else. | Phase 6 plan; reason rechecked by the auditor. Not separately signed by the owner | 2026-12-17 |
| R-06-03 | T-06-02-04 | One shared script that only draws canvases; the app never serves it. | Phase 6 plan; reason rechecked by the auditor. Not separately signed by the owner | 2026-12-17 |
| R-06-04 | T-06-03-05 | URL keys hold public reference ids and a map centre; error reports are scrubbed. Vercel Speed Insights may receive the page URL (not confirmed). | Phase 6 plan; reason rechecked by the auditor. Not separately signed by the owner | 2026-12-17 |
| R-06-05 | T-06-13-03 | Sheet position is held in memory only and never written to the URL. | Phase 6 plan; reason rechecked by the auditor. Not separately signed by the owner | 2026-12-17 |

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-17 | 63 | 62 | 1 (medium, non-blocking) | gsd-security-auditor |
| 2026-12-17 | 63 | 63 | 0 | Claude, after the fix |

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-17 (automated check, no owner sign-off)
