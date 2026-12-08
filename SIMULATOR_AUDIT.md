# Simulator audit — December 8, 2026

## Verdict

The tested model calculations and main UI workflows pass, but the application is not bug-free. Three reproducible UI defects should be fixed before sharing this version. Two historical browser scripts also need maintenance. This audit did not change application code or model behavior, commit, or push anything.

Scope: local `codex/comparison-building-inspector` working copy, including existing uncommitted changes. Jae's branch and main were not modified. Reviewed the five runtime JavaScript files, their model documentation, HTML wiring, CSS layout rules, and existing test scripts. Browser checks used Chrome through Playwright against localhost:8770.

## Confirmed application defects

### 1. Building inspector can show the wrong scenario — priority: fix before presentation

- Location: `geometry-view.js:259`, plus the baseline toggle at line 239.
- Reproduce: activate a subsidy, move to year 10, view baseline, select a building, then switch back to the scenario without dismissing the inspector.
- Actual: the map returns to the scenario but the inspector retains `data-side="baseline"` and baseline household counts.
- Cause: in single view, `renderGhost()` falls back to the side saved when the building was selected. Changing the displayed map does not update that saved side.
- Recommended fix: in single view derive the inspector side exclusively from the current baseline/scenario switch. Use the saved clicked side only in comparison view. Test both directions and policy edits while a baseline parcel remains selected.

### 2. Graph view can lose its expanded Policies panel — priority: medium

- Locations: `geometry-view.js:63`, `script.js:32`, `script.js:40`, `script.js:61`.
- Reproduce: collapse the Policies disclosure, open Graphs, then resize the window.
- Actual: Graphs initially opens Policies, but resizing closes it again.
- Cause: the graph controller changes `details.open` directly, while the animated disclosure keeps a separate private `expanded` state. Its resize handler restores that stale value. The disclosure's `aria-expanded` can also disagree with its visual state.
- Recommended fix: give the disclosure one state owner/setter, used by both the graph controller and user interaction. Verify graph open/back, manual collapse, resize, and reduced-motion changes.

### 3. Live building inspection loses keyboard focus — priority: medium

- Location: `geometry-view.js:264`.
- Reproduce: start playback and click a building. The inspector initially focuses its Close button. Let the next animation frame render.
- Actual: the focused Close button is removed and recreated, so focus is lost.
- Cause: `ghost.innerHTML` rebuilds the entire inspector on every redraw, including updates unrelated to selection.
- Recommended fix: retain the inspector shell/Close button and update only changing data and geometry. Test keyboard dismissal while playing, zooming, and rotating. This also avoids unnecessary DOM allocation.

## Coverage and results

| Check | Coverage | Result |
|---|---|---|
| JavaScript parsing | All 5 runtime JS files | Pass |
| Spatial parameter combinations | All 56,840 discrete combinations of height, coverage, lot merging and FAR | Pass |
| Economic scenarios | 412 unique single-value and inactive/minimum/default/maximum matrix scenarios | Pass |
| Monthly economic records | 99,292 records across those scenarios | Pass |
| Tenant assignment | 90 combinations of economic scenario, year and merge size | Pass |
| Policy activation combinations | All 256 on/off subsets through DOM controls, at default values and year 10 | Pass |
| Individual UI slider settings | All 244 legal values across the 8 sliders, each tested independently | Pass |
| Graph data | 9 graph choices at years 0, 3, 5.5, 10 and 20 | Pass against fresh model results |
| Responsive graphs | 1536×960, 1024×768, 1280×600, 390×844 | Main workflows pass |
| Pointer and keyboard interactions | Real policy drag/drop, Escape cancellation, reset, replay, Home/End timeline navigation | Pass |
| Scene controls | Rotation through >360° in each of 3 color modes, zoom/reset, comparison, AMI cohort filters | Pass |
| Selection | Building selection, paired ghosts, unassigned-building note, close/back restoration | Main workflows pass; defects above remain |
| Runtime errors / duplicate IDs | Expanded UI audit | None detected |
| Whitespace errors | `git diff --check` | Pass; only Git line-ending notices |

The spatial checks assert land conservation, positive geometry, parcel counts, floor/height limits, lot coverage and parcel-level FAR limits. Economic checks assert finite/nonnegative outputs, occupancy and percentage bounds, cohort accounting, declining original counts, construction delay and permitted capacity. Tenant checks assert count conservation, positions inside the assigned buildings, and reproducibility independent of draw order.

This is not every full cross-product or every interaction sequence. The eight active slider ranges alone contain 139,709,593,800 combinations, before adding inactive states, years, view modes or interaction sequences. The economic and spatial layers are deliberately uncoupled, allowing their invariants to be tested separately. Browser checks do not prove every pixel is visually correct at every camera angle. No empirical validation, cross-browser certification or formal accessibility/security certification is implied.

## Existing scripts rerun

| Script | Outcome |
|---|---|
| `check.cjs` | Pass |
| `model-check.cjs` | Pass |
| `tmp/check-ghost.cjs` | Pass |
| `tmp/ui-verify.cjs` | Pass |
| `tmp/check-central-graphs.cjs` | Pass |
| `tmp/check-tenant-ui.cjs` | Outdated assertion fails; process required a 45-second timeout |
| `tmp/ui-audit.cjs` | Outdated mobile interaction times out |

`check-tenant-ui.cjs:37` compares the updated graph against a canvas dataset that intentionally stops updating while the canvas is hidden. The new audit instead compares each graph value with its live model snapshot and passes. The old test also assumes a modal-sized graph on phones; graph view now uses a stacked layout. Its failure handler does not close the browser, causing the process to hang.

`ui-audit.cjs` attempts to open Credits on mobile without first revealing the Results panel. Mobile panels deliberately start hidden. The maintained `ui-verify.cjs` handles that state and passes.

## Lower-priority numerical and API concerns

- `HousingModel.at()` interpolates already-derived ratios as well as their underlying counts. These are not exactly equivalent between monthly records. A tested density/interest scenario showed a maximum occupancy mismatch of about 0.000296 percentage points at sampled half-months. Negligible at current displayed precision, but ratios should ideally be recalculated from interpolated counts.
- `HousingModel.at(history, 25)` clamps the data to year 20 but labels the result year 25. The present slider prevents this, but the API should clamp the returned year too, or reject invalid input before external neighborhood/data integrations are added.
- Input validation is limited because present controls constrain their inputs. Imported configuration, empty histories, invalid numeric values and zero-unit scenarios would need explicit validation before reuse outside this UI.

## Code and documentation cleanup

1. Move maintained regression tests out of `tmp/`, add one repeatable test command, and use `try/finally` to close browsers even on failure. Include the three defect reproductions as regression assertions after fixes.
2. Split the dense `geometry-view.js` into smaller scene, inspection and graph modules; avoid long single-line HTML/function bodies. Do not combine this refactor with model-rule changes.
3. Consolidate repeated, overriding CSS rules across `style.css`, `geometry.css` and `ui-polish.css`, preserving screenshots before and after. Legacy modal graph styles remain underneath full-area graph overrides.
4. Remove dead work: the computed `point` hit at `geometry-view.js:250` is unused, and the old `.model-inspector` is still populated before being hidden by the main draw path. Household points above footprints are not currently an independent inspection target, despite README wording.
5. Consolidate neighborhood dimensions. `SpatialModel.layout` exposes block/lot/street dimensions, but several model loops, position calculations, canvas extents and camera centers still use hardcoded numbers. Changing the layout object alone will not support an imported neighborhood.
6. Correct stale documentation: README still mentions tenant points in default building view, Escape revealing panels, and development directly in `Branch_Jae`. Credits still say spatial visualization is pending. The integration note says there is no construction schedule although the household model includes a three-year construction lag; distinguish that from absent spatial construction timing.
7. Keep versioned asset references aligned when updating dependent scripts/styles. This reduces stale-browser mixed versions but is not a substitute for a build or cache policy.

No external data ingestion, credentials or network API layer exists in the runtime inspected. Current dynamic HTML uses controlled labels and numeric outputs; no immediate user-input injection path was identified. Any future imported names/descriptions should be rendered with text nodes or escaped, not inserted raw into the current HTML templates.

## Model interpretation: not bugs, but important limitations

- Height, coverage, merging and FAR change illustrative geometry, not housing-unit supply or rents. Density changes economic capacity but does not rebuild buildings. This matches the current documented separation.
- Affordable units are modeled as an average blended rent for all households, not allocated protected apartments. The affordable-density coloring is a uniform policy share applied to geometry.
- Tenant locations are synthetic assignments, not observed addresses or occupancy measurements. Grey outlines mean no assigned households, not demonstrated vacancy.
- AMI layer heights remain fixed because incomes and the reference AMI grow at the same rate. Policy effects change layer populations; subsidy changes budgets, not AMI income.
- The policy coefficients, initial conditions and local data proxies are illustrative. Passing tests confirms internal consistency in the tested cases, not real-world causal accuracy.

## Audit artifacts

New audit-only scripts: `tmp/audit-model.cjs`, `tmp/audit-ui.cjs`, `tmp/audit-interactions.cjs`, `tmp/audit-existing.cjs`.

Machine-readable logs: `tmp/audit-model-results.json`, `tmp/audit-ui-results.json`, `tmp/audit-existing-results.json`.

Recommended next step: fix the three confirmed UI defects, refresh the two historical tests and stale documentation, then rerun the audit. Keep the economic assumptions and behavior unchanged unless the team separately approves model revisions.
