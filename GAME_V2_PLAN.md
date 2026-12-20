# GAME V2 – Technical Audit and Rebuild Plan

## Scope and status

This is a preparation document based on repository inspection. It does not claim to fix any existing behavior. No runtime behavior or existing source files have been changed.

Baseline: `npm run build` succeeds (`tsc --noEmit` and Vite build). Phase 1 adds dependency-free headless Node TypeScript tests; no browser/Canvas dependency is required. The working tree already has an unrelated `package-lock.json` change; it was not modified for this audit.

## 1. Existing architecture

### Rendering
- `src/main.ts` owns the browser bootstrap, Canvas 2D context, DPR/resizing, pointer-to-world conversion, keyboard input, the animation loop, accessibility status, and save/platform object construction.
- `src/game/render.ts` is a 2957-line Canvas renderer/controller boundary. `GameRenderer.draw` dispatches to title, level, shop, scene, HUD, dock, and other screen renderers. It also registers hit regions used by `CartGame` and applies camera transform, screen shake, and UI drawing.
- Rendering reads and mutates game-facing state indirectly through public fields and calls methods on `CartGame`. It is coupled to `CartGame` and to material/sector definitions, but there is no separate scene, UI, or renderer state model.

### Physics and structural simulation
- `src/game/physics.ts` is a custom, ad hoc particle-spring and cargo-contact solver.
- Joints are particles with fixed-flag handling; members are axial springs with damping, stress/damage, buckling length sensitivity, deck bending estimates, and joint fracture checks.
- `stepBridge` combines structural integration, deck/cargo contact, cargo kinematics, wind, failure, and completion in one function.
- The fixed-step caller in `CartGame.update` uses a 1/120 accumulator, while `stepBridge` internally subdivides the supplied delta. This does not necessarily establish a reproducible fixed-step simulation contract, and substep inputs are not validated or exposed independently.

### Structural joint system
- Joints are points with `fixed`, velocity, fracture, gusset, and paid-state fields.
- Members reference joint IDs.
- Fixed bank and pier joints are initialized in `clearBridge`; optional pins can be placed at sector-defined mounts.
- Gussets modify joint fracture resistance; joints/fracture and members/damage are separate failure mechanisms.
- Decks and structural members are split into joints/segments during construction and split further to establish connections.

### Construction input
- Construction is implemented directly in `src/game/game.ts`.
- Pointer and camera handling enter from `main.ts`, while snapping, drag state, member placement, splitting, selection, undo/redo, pin/gusset tools, and delete operate in `CartGame`.
- `connectionPoint` uses nearby joints or projections onto live members; `placementPoint` falls back to grid snapping. Member placement can create endpoints or split existing members.
- Construction shares model state with test state and has substantial snapshot/undo logic.

### Vehicle physics
- Vehicle state is in `Cargo` in `physics.ts`; initialization and reset are in `CartGame`.
- Two wheel samples find a deck segment or ramp and use suspension-like vertical correction. Cargo angle is inferred from wheel contacts, and horizontal velocity is supplied as a pseudo-constant/acceleration value.
- Cargo/structural load transfer occurs by applying wheel loads to deck joints.

### Collision detection
- There is no general collision system. Deck wheel contact is a custom closest-segment/ramp lookup.
- Failure fall detection is based on cargo height and lack of wheel contact in the span.
- Terrain/ramp and bounds are sector/game fields rather than shared collision geometry.

### Materials, costs, and budget
- Material definitions, cost/weight/strength limits, and base pricing live in `src/game/sectors.ts` (although `MATERIALS` is sector/module-adjacent data).
- `CartGame` calculates strut discounts, deck segment count/cost, pins/gussets, undo/redo spend, and effective budget.
- Deck placement cost is calculated in segments; non-deck members are one priced segment.
- Sector and gauntlet effective budgets are in `CartGame`; risk can reduce the campaign budget.

### Level data
- `src/game/sectors.ts` contains 50 sector entries plus profiles, convoy manifests, materials, pins/gussets constants, and upgrades.
- Sector fields include span, terrain/profile, piers, bank heights, anchor pockets, hazards, cargo, budgets, and mechanics. Some values are assigned or interpreted in `CartGame/render.ts`; many mechanic strings are descriptive rather than executable behavior declarations.
- Profiles are assigned cyclically and manifests are added for selected indexes.

### Progression and saves
- `src/game/persistence.ts` stores a shallow-merged `PersistentData` object in browser `localStorage` under a v2 key, with migration from a v1 key.
- `SaveStore` recalculates cumulative savings and campaign unlock-ish validity on load, but schema validation is limited.
- Progress/unlocks/best costs/upgrades/gauntlets are in `PersistentData`.

### CrazyGames and scores
- `src/platform/crazygames.ts` guards/lazily loads the CrazyGames SDK, lifecycle hooks, and ads.
- `src/platform/score-adapter.ts` submits optional encrypted score payloads through the host leaderboard SDK.
- `src/main.ts` constructs platform and score ports and injects optional `window.TIMBER_BRIDGE_SCORE_CONFIG`; no secret is bundled.

### Build and testing
- Vite, strict TypeScript, and ES2020 Vite build target.
- `npm run build` is the only project script for compilation/bundle; ZIP export is the other build script.
- No automated test framework or tests; no headless/browser test; no physics harness; no CI configuration was found.

## 2. Problems discovered

The following are code findings and plausible failure mechanisms, not validated runtime diagnoses. Several require deterministic replay/harness reproduction.

### Physics and unexpected collapse
- `stepBridge` combines multiple responsibilities and has implicit units and ad hoc constants. One particle can be affected by axial, damping, gravity, cargo, gust, deck bending, bounds, and fracture rules without a clear solver contract.
- **Phase 1 correction:** the sign concern is not reproduced for simple horizontal tension/compression fixtures. For `n` from endpoint `a` to `b`, positive extension applies `+n` to `a` and `-n` to `b`, and negative compression/shortening applies `-n` to `a` and `+n` to `b`. This is the conventional tension pull-together/compression push-apart result for both endpoints. The audit's earlier description of force directions should therefore not be treated as established. It remains necessary to characterize angled members, combined external loads, damping, and equilibrium because the same sign convention must be proven across the full solver.
- Stress and damage use mixed units/rules; capacities are compared against spring force plus bending demand, and there is no documented force/buckling model.
- Fixed joints have no velocity integration or reaction-force accounting. Structural fixedness is enforced by skipping integration rather than by a constraint solver.
- Deck bending support calculation is based on structural connectivity and deck endpoints, with support propagation and support-span lookup. It can be sensitive to joint/member topology and deck segmentation.
- Compression buckling uses `compressionLimit * (maxLength/length)^2`, but global stress/damage and cable/deck special cases can make failure highly topology-dependent.

### Vehicles and vehicle behaviour
- Cargo wheels are sampled independently and the cargo vertical target is an average of segment targets, without a vehicle/chassis rigid-body or two-wheel constraint model.
- The cargo angle is inferred from wheel targets, and horizontal motion is driven independently. Deck slope, chassis, suspension, and wheel contacts are not solved as one coupled system.
- Cargo load is applied only vertically to wheel/segment joints; wheel horizontal reactions and contact friction are not modeled explicitly.
- Deck lookup chooses the closest target among segments and may switch candidates/contacts as the vehicle moves.
- The fall-failed and stopped interaction needs scrutiny: `stepBridge` sets `cargo.stopped = true` for `fell`, `CartGame.update` processes `result.fell` and sets `cargo.stopped = false`, while the physics loop's outer condition requires `!cargo.stopped`. This can cause repeated or sequence-sensitive fall handling rather than a clear terminal state.
- Vehicle spawn, ramp, wheel radius, and deck target offsets are duplicated as assumptions rather than represented in a vehicle configuration.

### Construction connections
- Snapping and connection rules are split among `nearestJoint`, `connectionPoint`, `placementPoint`, and `findOrAddJoint`, with different radii (18/24/16) and endpoint fractions (0.06/0.94). This can make the UI feel position-dependent and can create members/joints by different paths.
- `allowNewEndpoint` depends on whether `connectionPoint` finds a point. A pointer that is near a member but outside accepted projection thresholds can instead snap to the grid, while a nearby joint/member can follow a different split path.
- Camera/pointer conversion is in `main.ts`, and construction hit tests use world points. Pan/zoom interactions can amplify mismatch risk if UI and canvas transforms differ.
- Unsupported/free joints are allowed to exist and be used: placement validates build area/endpoints, not that the resulting structure is supported or sufficiently connected.
- Splitting a member creates costs/weights using an original cost fraction and remainder rather than first-principles re-pricing through the material pricer. This can make costs or undo/redo surprising.

### Unsupported pieces
- `clearBridge` automatically adds bank/pier/pocket fixed joints, and `placeMember`/split can connect free joints.
- Test start checks only continuous deck from `road` vehicle surfaces; it does not have a general structural connectivity/support validation or reject deck disconnected from the rest of the network.
- `getDeckSupportXs` derives supports through fixed-component propagation and deck endpoints. If topology changes, supports can change in non-obvious ways.

### Simulation inconsistency
- The frame accumulator can retain and consume variable frame delta, and `stepBridge` additionally derives substeps from dt. Fixed-step behavior is not isolated in a pure, seedable harness.
- Damage/fracture state mutates in place during stepped simulation; rerunning/reset/repair may depend on snapshot and manifest state.
- Randomness is used in particles/debris and renderer screen shake. Core simulation appears mostly deterministic, but particles and effects are not replay-separated and random render shake may produce nondeterministic visual output.
- Trial snapshot, manifest index, and reset paths contain related but separate state. A vehicle manifest or partial convoy reset can diverge from a construction snapshot.

### Material cost confusion
- Cost is a combination of material unit rate, deck segmentation, strut upgrade discounts, pins/gussets, and risk budget; these rules are not represented in a single pricing API/domain model.
- Split pieces inherit cost fractions and original remainder, and segments are priced differently from arbitrary split lengths.
- UI “scrap / 100u” is an approximation (`ceil`/deck segmentation and per-piece rounding make exact spend differ), so advertised rate and final spend can diverge.
- Risk budget is 85% for campaign but normal for gauntlet; UI and spend logic should have an explicit budget policy rather than implicit getters.

### Levels and meaningful variation
- There are 50 sector entries. Profiles are assigned cyclically and many mechanic fields are descriptive strings. The audit did not find a uniform executable mechanic model for all declared mechanics.
- Many hazards and fields are sector-dependent, but the physics code recognizes a subset (`wind`, `shear`, `heat`, `rot`, `quarry`) plus mechanics matching wind. Variation can be partly visual/profile/pier/terrain rather than gameplay rules.
- Sector profile values and level names do not appear to be sufficient to prove meaningful, distinct, tested challenges.

### Saves
- Shallow merge accepts arbitrary/corrupt nested fields and weak numeric types; malformed `bestCosts`, `medals`, or arrays can reach calculations.
- Migration and recalculation are coupled to read and local storage; save failures are caught but no versioned repair/export contract exists.
- Local-only save is appropriate for anonymous play, but the current key/version and data model are not naturally an account/cloud synchronization contract.

### CrazyGames and platform
- SDK detection and availability are guarded, and ad lifecycle pauses are handled.
- Leaderboard adapter is a frontend pass-through and does not provide server trust or replay/score validation.
- Platform interfaces are game-coupled (`requestMidgame(game: CartGame)`), making platform behavior hard to test independently.

## 3. Subsystem classification

| Subsystem | Classification | Rationale |
|---|---|---|
| Vite/TypeScript/build/export shell | KEEP with minor improvement | Build succeeds; packaging is usable, needs test/CI integration. |
| Canvas rendering | IMPROVE, potentially split; renderer should not remain monolithic | Large and coupled, but visuals/features work as a base. Extract scene/UI layers and commands rather than immediately replacing Canvas. |
| Main bootstrap/input bridge | IMPROVE | Useful but mixes input, loop, and platform setup. Separate host loop from input and app controller. |
| Custom bridge/vehicle physics | REBUILD as modular deterministic core | Tightly coupled monolithic solver, force-sign concern, ad hoc units/contact model, and limited testability. |
| Structural joint/member model | REBUILD/normalize | Keep concepts, but separate topology, constraints, forces, support/failure, and serializable state. |
| Construction tools | REBUILD/major improve | Usable but snapping/splitting/undo/state are hard to reason about and embedded in `CartGame`. |
| Materials/pricing | IMPROVE and centralize | Definitions useful; combine with pricing/budget policy and exact deterministic cost rules. |
| Level definitions | IMPROVE, add schema/validation | Useful data volume, but mechanic/profile semantics need formal executable data and validation. |
| Progression/save | IMPROVE | Local save usable, needs schema/versioning/conflict policy and sync adapter. |
| Audio | KEEP with minor improvement | Separate and mostly guarded. |
| CrazyGames platform adapter | IMPROVE | Guarding useful; decouple from `CartGame`, define platform-neutral lifecycle/ads/scores. |
| Leaderboard adapter | REPLACE for secure online deployment | Frontend host pass-through cannot be a server trust boundary. |

## 4. Files to retain

These files should not be deleted. They are candidates for reuse or ports, subject to cleanup:

- `index.html`, `vite.config.ts`, `tsconfig.json`, `package.json`: retain build shell; add test scripts/dependencies and CI later.
- `scripts/make-zip.mjs`: retain/export improve for runtime-only static packaging.
- `src/game/audio.ts`: retain mostly as-is behind an audio port.
- `src/game/model.ts`: retain concepts, but split/refactor types to domain modules rather than one shared file.
- `src/game/sectors.ts`: retain as seed data source initially, but split level/schema/material data and validate.
- `src/game/persistence.ts`: retain local-save concepts; rewrite internals for versioned schema and sync adapters.
- `src/platform/crazygames.ts`: retain SDK integration with improved decoupling and testability.
- `src/platform/score-adapter.ts`: retain only as a client/platform adapter; not as score security/trust.
- `src/styles.css`: retain for shell styling; reduce dependency if UI moves away from Canvas.

## 5. Files to rewrite or split

- `src/game/game.ts`: should become an application/session controller or be replaced. Construction, test lifecycle, campaign, UI state, physics orchestration, progression, and effects are too concentrated. Split to controllers/store/services.
- `src/game/physics.ts`: rebuild as deterministic physics/structural and vehicle modules. Do not merely repair in place; establish contracts and fixtures first.
- `src/game/render.ts`: split scene rendering, UI/hit regions, effects, camera, and possibly screen presenters. Keep/replace Canvas 2D based on a focused audit.
- `src/main.ts`: simplify to host/bootstrap composition and platform/input adapters.
- `src/game/sectors.ts`: split materials/pricing, level definitions, and executable level rules/schema. Large static data can remain but should be validated.
- `README.md`: update for V2 architecture/test/deployment only after stabilization.

## 6. Proposed new architecture

### Runtime modules

- `core/physics`: fixed-step integrator/constraint solver; no DOM, Canvas, or input dependencies; injectable material/forces.
- `core/structure`: topology, supports/constraints, member definitions, force/stress/failure, support/connectivity checks.
- `core/vehicle`: chassis/wheels/suspension/contact state, level vehicles, deterministic fixed-step vehicle integration.
- `core/construction`: construction command model, snapping policy, split/merge/join rules, validation, undo/redo.
- `core/materials`: materials, exact pricing, segment/cost policy, budget policy.
- `core/levels`: typed definitions, terrain/collision/support setup, constraints/hazards, objectives, validation.
- `app/session`: campaign/gauntlet state, trial lifecycle, manifests, completion/failure.
- `app/save`: versioned local repository and cloud sync adapter.
- `render/canvas`: scene and UI drawing, camera, effects, hit geometry (consume state/commands, not mutate authority). 
- `input`: pointer/keyboard/gamepad adapters producing commands.
- `platform`: normalized host adapter for CrazyGames and own website.
- `online`: optional account/cloud API client, leaderboards, replay upload/download.

Use one authoritative simulation state and command/event flow. The renderer and input adapters should not own or mutate physics state. Fixed update rate, seed, serialization, and snapshot/restore are first-class.

### Physics recommendation

Recommendation: **replace/encapsulate the current structural solver**, not necessarily use a large general-purpose rigid-body engine unmodified.

A bridge-building structural core needs supports, axial constraints, bending/buckling/failure, deterministic serialization, and often topology changes. A general 2D rigid-body engine can provide vehicle/collision primitives but may not express all structural materials/constraints cleanly. A purpose-built XPBD/determinant constraint solver or established structural/rigid solver behind a narrow interface is preferable to another monolithic custom spring loop.

Candidate approach:
1. Separate structural constraints/forces from vehicle rigid bodies and collision.
2. Define the narrow physics API and fixed state/step contracts.
3. Prototype two fixed-anchor tension/compression fixtures and a wheel-contact fixture before choosing library versus purpose-built solver.
4. Run deterministic golden tests before migrating the UI.

Integrating a mature 2D engine directly for the whole bridge may simplify collision/vehicle dynamics but risks unbounded constraints and tunneling. A mature engine can be used only for vehicle/collision if the structural solver proves unsuitable; do not couple engine internals to rendering or construction.

### Online architecture

A shared web frontend may deploy on own site and CrazyGames static iframe:
- Anonymous play remains fully functional.
- Optional account UI calls a Cloudflare Worker API; browser uses HttpOnly Secure/SameSite session cookies or provider-issued secure session exchange, never embedded D1/R2 credentials or long-lived provider secrets.
- Cloudflare Worker handles authentication, authorization, CSRF/origin policy, account linking, cloud save merges, score submission, replay metadata, signed upload/download, and replay validation.
- D1 stores accounts/users, external identity mappings, save revisions/conflicts, scores/ranks, replay metadata/status, and anti-abuse fields.
- R2 stores replay payloads. Generate constrained uploads/downloads through Workers; do not expose R2 admin credentials to frontend.
- Own OAuth/passkey/account provider setup should be chosen based on deployment/security requirements. Provider secrets stay in Worker secrets/environment bindings.
- CrazyGames iframe deployment can use platform guest identity and/or optional account linking. It must not assume first-party cookies work in every iframe; use the Worker as a cross-platform API and platform constraints as explicit fallbacks.
- Cloud progress is revisioned and conflict-resolved; a merge policy must avoid silent overwrites.
- Leaderboards are server-authoritative: accept level/rule/build/replay version, validate or boundedly verify score, rate-limit, and reject stale/replayed/invalid submissions. The CrazyGames client adapter submits through the platform SDK only when applicable, and the own-site backend is the trust boundary.
- Replay validation: include deterministic seed/config/version/checksum/input events. Store metadata in D1 and payload in R2. Server re-simulation or trusted witness/replay verification should be used for ranked submissions; exact full anti-cheat cannot be guaranteed client-side. Enforce limits and content checks.

Do not place database credentials, R2 keys, Worker signing secrets, OAuth secrets, or privileged CrazyGames credentials in frontend code or static bundles.

## 7. Testing strategy

Add a pure Node/headless physics harness independent of Canvas, DOM, and `CartGame`.

Required tests:
- Structural forces: sign/direction, equilibrium, tension/compression fixtures.
- Fixed anchors: reactions, no anchor drift, overconstraint detection.
- Joint connections: endpoint reuse, split topology, duplicate joints/members, gusset behavior.
- Bridge deformation: member deformation and deck bending under known loads.
- Vehicle wheel contact: both wheels, slopes, gaps, unsupported deck, ramps.
- Collision detection: crossing, boundary, tunneling, closest segment, and terrain contacts.
- Vehicle crossing: known bridge/vehicle/seed reaches finish or fails predictably.
- Bridge failure: snapped member, joint fracture, fall and terminal sequence.
- Budget calculations: exact material segmentation/pricing, pin/gusset, refund/undo/redo, risk policy.
- Level completion: objectives, manifests, gauntlet, and unlock state.
- Save/load: defaults, v1 migration, corrupt/partial data, save failure, cloud revision merge.
- Replay consistency: fixed seed/config replays bit-for-bit or within a documented numeric tolerance.

Harness contract:
- Serialize/deserialize full initial state.
- Fixed 120 Hz or chosen step with no wall-clock input.
- Seeded randomness in effects or no core randomness.
- Injected level/material/vehicle data.
- Golden snapshots for selected states and invariant assertions (finite values, mass/bounds, no NaN).
- Optional headless browser smoke tests for input/camera/render; browser visuals should not determine physics correctness.

## 8. Migration strategy

1. **Characterize**: add harness around current bridge/vehicle interfaces and golden traces for known fixtures. Do not claim expected “correct” values until independently derived fixtures establish them.
2. **Split data and pure domains**: extract typed materials/pricing and level schema while keeping adapter compatibility.
3. **Introduce new physics behind an interface**: run old and new solvers in a shadow/offline mode and compare invariants/traces.
4. **Refactor construction**: move snapping/splitting/cost/undo to command+state modules; keep legacy UI temporarily through adapters.
5. **Replace `CartGame` orchestration**: session/controller modules call construction/simulation/application services.
6. **Split renderer**: scene, UI, hit regions and camera; remove rendering mutation and platform coupling.
7. **Migrate saves**: versioned local schema, migration tests, and a local repository interface.
8. **Add online adapters**: own site/CrazyGames platform-neutral client and Worker APIs, optional accounts and cloud sync.
9. **Cut over**: switch V2 levels and one sector at a time, retain legacy export snapshot until rollback is no longer required.
10. **Do not delete legacy files** until parity tests and release criteria pass.

Avoid a big-bang rewrite: preserve static assets/build/export and release legacy first while V2 core and new adapters mature.

## 9. Development phases

1. Audit fixtures and reproducible bug reports; deterministic harness and CI.
2. Data/schema/pricing extraction and save migration foundation.
3. Structural/physics prototype and vehicle/contact prototype.
4. Construction command/state refactor.
5. Session/controller and state split.
6. Renderer/input modularization.
7. Integration of selected sectors and golden replay tests.
8. Local save/cloud sync and platform adapters.
9. Worker/D1/R2/accounts/score/replay MVP.
10. Stability/performance pass and staged CrazyGames/site release.

## 10. Risks and potential compatibility issues

- Physics behavior will change substantially and invalidates any implicit player knowledge/previous solutions.
- Existing bridges, budgets, and sector solutions may no longer work after force/constraint corrections; provide migration/replay assumptions or reset messaging.
- localStorage key/schema and campaign unlock rules may need migration; no silent destructive migration.
- Canvas coordinates and DPR/camera transforms interact with pointer construction; input refactor can regress touch/iframe use.
- CrazyGames SDK availability and iframe cookie behavior vary; platform identity cannot be assumed.
- Frontend score encryption/leaderboard host features are not a security boundary; backend validation is required.
- Replay validation exact determinism across browsers/engines is difficult; pin numeric/config/runtime versions and document tolerances.
- R2 object egress, replay abuse/storage cost, D1 limits, and Worker cold starts need limits/quotas/cleanup.
- A general-purpose physics library may add nondeterminism or unsuitable structural behavior; license/binary-size/platform support must be checked.
- Large static level data can hide invalid fields; generated schemas and data tests should run before bundles.
- Random particle and render effects can break visual replay checks unless isolated from core state.

## 11. Clear recommendation

**Do not retain the current bridge/vehicle physics core unchanged. Refactor the surrounding project and replace individual subsystems, starting with structural/vehicle physics, construction state, and `CartGame` orchestration.**

Keep the build/export shell, audio, and useful data/assets. The primary concern is not that the entire project should be discarded, but that the current custom solver is sufficiently coupled and currently suspect as a force/constraint model that repairing isolated symptoms is unlikely to yield stable V2 behavior. Choose a narrow replacement architecture and prove it with fixed-anchor, force, joint, wheel-contact, and crossing fixtures before broad UI migration.

## 12. Phase 1 implementation status

### Implemented
- Added `npm test` using Node 24 built-in TypeScript stripping and `node:test`; no DOM or Canvas is required.
- Added headless fixtures in `tests/physics.characterisation.test.ts` for: two fixed anchors; horizontal tension; horizontal compression; a simple supported deck under cargo load; flat deck wheel travel; sloped deck wheel travel; gap fall; and failure-limit damage/snap.
- Added initial physics-boundary interfaces and fixed timestep constants in `src/core/physics/interfaces.ts`. These separate structural, vehicle, collision, construction, and session contracts in principle; they do not yet implement or replace the runtime physics.
- Made the existing physics-to-sector/model import edges explicit (`.ts`) for Node ESM compatibility; Vite/build compatibility was verified.
- No current runtime system or visual behavior was replaced.

### Characterisation result
- `npm test`: 8 tests pass.
- `npm run build`: passes.
- The fixed-anchor fixture leaves fixed anchors unchanged and all fixture state finite.
- Horizontal tension fixtures produce endpoint motion toward the anchor; horizontal compression fixtures push the free endpoint away.
- Flat and sloped wheel fixtures remain finite and advance cargo position; the gap fixture reports `fell`/stopped.
- A high-load road member accumulates damage and can snap in the fixture.
- These tests characterize the current implementation. They do not establish that it is globally correct, stable, or suitable for replacement parity.

### Existing problems exposed or left unresolved
- The code's vehicle/contact/structural concerns remain; passing fixtures do not validate the coupled full solver.
- The existing `stepBridge` still mixes structural integration, cargo/contact handling, failure, and completion and depends on mutable in-place state.
- Fixed anchors are enforced by integration exclusion, not constraints/reactions.
- Gap detection, flat/sloped wheel travel, and full bridge load should be expanded beyond smoke fixtures, including wheel contact across segment boundaries and terminal-state assertions.
- Force direction is not globally disproved or proved by only horizontal fixtures; angled equilibrium, tension/compression sign, damping, and multiple external loads need fixtures.
- Failure test assertions should become stronger (exact snap and final state) before replacement work.

### Phase 1 boundary
Phase 1 stops here. The next phase should begin with characterization coverage and solver-contract work, not replacement implementation: agree the state/step API, add multi-anchor and angled equilibrium fixtures, isolate vehicle/contact, and establish golden traces/failure thresholds. The replacement physics engine is intentionally not implemented.

## 13. Phase 1.5 advanced characterisation

### Tests added
- `tests/physics.advanced-characterisation.test.ts` adds 11 advanced fixtures (19 total tests across Phase 1 and 1.5).
- Angled fixtures cover diagonal tension, diagonal compression, several angles, axis/perpendicular velocity after gravity compensation, and reversed endpoint/member order.
- Equilibrium/support fixtures cover one and multiple load state, fixed support positions, settling, finite-state checks, and retained oscillation possibility.
- Contact fixtures cover deck-end approach, gap crossing/fall, flat-to-slope transitions, and positions near joint/endpoints.
- A fixed 120 Hz trace records cargo position/velocity, a free joint position/velocity, and selected member stress/damage. It is deterministic and includes tolerant fixed checkpoints.

### What each test proves
- Horizontal and diagonal fixtures are consistent with conventional axial sign: tension acquires inward motion and compression acquires outward motion for the tested orientations.
- Endpoint reversal does not produce a grossly inconsistent anchor-distance result in the fixture.
- Axial force remains the same along the member axis after subtracting a zero-extension gravity baseline; perpendicular velocity cannot be assumed to be zero because gravity is also applied.
- Small fixtures remain finite under one/multiple load state and fixed supports stay fixed.
- Flat/sloped/gap/joint-boundary contact smoke fixtures remain finite and exercise terminal or position behavior.
- Re-running the golden trace gives deterministic selected values within tolerances; fixed checkpoints guard selected old-solver behavior.

### Current limitations and newly characterised behaviour
- The trace for the one-load inclined/deck fixture has a pronounced vertical jump in cargo vertical velocity and free-joint motion around steps 11-12. This is characterized, not classified as correct or hidden. Golden checkpoints intentionally preserve it for replacement comparison.
- The settling fixture only checks finite state and records that oscillation may remain; it does not prove convergence or equilibrium quality.
- Multiple-load characterization mutates legacy sector manifest state in one fixture and only one effective cargo value is exercised. It is not a convoy-equivalence test.
- Contact tests are smoke boundaries, not continuous segment/joint sweeps or collision-time penetration/tunneling tests.
- Fixed anchors are consistently unchanged in the fixtures but fixed reaction forces and overconstraint behavior are not measured.
- Angled axis tests compensate gravity with a rest-length baseline. They do not independently solve equilibrium or prove three-dimensional/full-solver correctness.
- The two-failed initial advanced assertions were test-design errors (wrong inward sign basis, and gravity included in perpendicular velocity), not solver changes. They were corrected; no existing solver code was rewritten for these phases.

### What remains untested
- Full coupled bridge equilibrium and reaction forces.
- Three-anchor/multi-member statically determinate and indeterminate structures.
- Angled endpoint reversal under identical external forces and multi-member force balance.
- Continuous wheel contact sweeps, tunneling, penetration, and segment endpoint selection hysteresis.
- Sudden contact/velocity jumps, with thresholds derived from known desirable behavior rather than arbitrary tolerances.
- Convoy manifests, failure terminal sequencing, reset/replay consistency, and repair behavior.
- Structural/collision/vehicle isolation and numerical tolerance across browsers/runtimes.

### Proposed replacement API assessment
The proposed declarations in `src/core/physics/interfaces.ts` define `create(config)`, exactly-one-fixed-step `step(state,input)`, immutable-style updated state, and structural/vehicle/collision event reporting. Rendering, DOM and UI are absent.

The API is sufficient for a Phase 2 contract discussion if Phase 2 defines:
- exact state ownership and immutability/frozen semantics;
- fixed timestep validation (120 Hz default) and rejection of variable dt;
- which entity owns vehicle/structure coupling and load transfer;
- complete event payloads and terminal state;
- deterministic seed/randomness policy;
- serialization/snapshot format;
- construction-state translation and session orchestration boundaries.

It is deliberately not an adapter around `stepBridge`, and no replacement solver was implemented. Before Phase 2 implementation, review these types and replace the generic placeholders if they are not appropriate rather than forcing legacy code into them.

### Phase 1.5 boundary
Phase 1.5 stops here. The replacement engine should not begin until the proposed API and golden/bug findings are reviewed.

## 14. Phase 2A architecture and prototype

### Authoritative-state ownership
A future core should use one authoritative state object, with each subsystem owning a defined partition:
- **Structural physics:** joint positions/velocities/mass, support constraints, member topology/rest lengths, and structural failure state.
- **Material data:** immutable material properties, stiffness/damping/limits/buckling policy. Member instances reference material IDs rather than duplicating properties.
- **Applied environment:** gravity and external load records. Load transfer to structures/vehicles is orchestration-owned and contact/vehicle modules report resulting forces.
- **Vehicle physics:** chassis transforms/velocities/masses and wheel/suspension state. No Canvas or DOM state may enter this partition.
- **Collision/contact:** discovered contacts and impulses for the current step. Contacts are derived state, not replay input or a second authority.
- **Simulation orchestration:** tick/time/fixed dt/seed/terminal status; it advances subsystems and merges events.
- **Construction translation:** converts construction topology and placed pieces into a new simulation-state description; construction state itself is not the physics authority.

The proposed declarations in `src/core/physics/interfaces.ts` describe these partitions. `tick`, `timeSeconds`, `fixedTimestepSeconds`, `seed`, and `terminal` belong to orchestration. Structural damage/stress belongs to structural state. Vehicle/chassis/wheel state belongs to vehicle state. Contacts belong to the derived collision partition for a step.

### Subsystem boundaries
- Structural physics consumes structural state, supports, materials, gravity/load forces, and contact forces; it returns structural state/events.
- Vehicle physics consumes vehicle state and wheel/control/contact inputs; it returns vehicle state/events.
- Collision/contact consumes only structural/vehicle/level boundary geometry and returns contacts/impulses.
- Construction translation is a pure adapter from construction state to initial physics definition and must not mutate live construction state.
- Session orchestration validates configuration, advances the fixed step, reports events, and represents completion/failure. Rendering, Canvas, DOM, menus and UI are outside these boundaries.

### Simulation API and determinism
A future core should:
1. Validate level/construction/material/support references and reject an invalid fixed timestep.
2. Create immutable or replacement-state simulation state from construction translation plus config.
3. Advance exactly one 1/120 s step (or a different explicitly validated configured 120-Hz-compatible dt) and reject variable or mismatched dt.
4. Detect collision contacts, resolve/couple vehicle and structural forces, step structure and vehicle, and merge reported events.
5. Return a new state and events for snapped members, fractured joints, completion/failure, and terminal vehicle states.
6. Serialize all authoritative and derived state needed for exact replay, and restore plus validate it. Rendering/effects state must not be in the physics snapshot.
7. Seed deterministic core randomness, if any; Phase 2A currently has no core randomness. Seeds must not depend on wall-clock or browser randomness.

The proposed API declarations are sufficient for this boundary review, but implementation should not adapt legacy `stepBridge` into them. State should be revised if ownership or mutability proves unsuitable during prototype hardening.

### Legacy golden-trace jump investigation
The existing 12-step trace is repeatable under the same fixture. Diagnostic before/after values show the center structural joint moves continuously (approximately 380 to 372.9 y during the 12 steps), while cargo vertical velocity jumps from about 0.82 at step 10 to 8.399 at step 11 and 15.981 at step 12.

The jump is in legacy vehicle suspension/control, not evidence of an isolated structural discontinuity:
- `cargo.suspension` reaches about 13.17–13.24 before the jump.
- The suspension acceleration is computed as `clamp(150 * suspension - 22 * cargo.vy, -900, 900)` and reaches the positive 900 clamp.
- The code then adds gravity plus that acceleration before normal target-cargo handling.
- Fixed-step reruns are repeatable, and the center joint movement is continuous rather than a one-step structural teleport.

Likely status: an existing suspension-controller limitation, potentially a genuine undesirable bug, not yet proven to be the root cause of all bridge collapse complaints. It should be corrected/characterized by a replacement vehicle model or focused legacy work, with a threshold-based regression test. It should not be hidden by golden tolerance.

### Isolated prototype
`src/core/physics/prototype.ts` is a headless, separate structural prototype. It creates two fixed supports and a center joint with two diagonal members, applies gravity and a known upward load, advances exactly 1/120 s, reports snapped-member events, and supports JSON serialization/restoration.

The prototype uses explicit spring/damping integration and is intentionally not tied to live game state or rendering. 600-step runs remain finite and deterministic in the fixture. This demonstrates the architecture boundary, not full bridge or vehicle behavior.

### Phase 2A tests
`tests/physics.prototype.test.ts` covers state creation/validation, invalid timestep rejection, deterministic repeated runs, bounded basic structure equilibrium, diagonal members, and serialization/restoration. Existing Phase 1/1.5 tests remain in the suite.

### Remaining risks
- The prototype is not a complete structural solver and has no constraints/reaction-force solve, buckling, bending, material catalog, or vehicle/contact subsystem.
- Explicit spring integration can hide or introduce instability depending on stiffness, mass, damping and rest lengths.
- Basic equilibrium is fixture-dependent and has not proven reaction equilibrium or multi-member indeterminacy.
- Contact and vehicle coupling remain the largest unknown and must not be added to the structural prototype casually.
- JSON serialization needs schema/version/checksum policies for future replay/cloud use.
- Browser floating-point and runtime parity has not been tested.

### Recommended next stage
Before Phase 2B replacement implementation, review and tighten the proposed state types and prototype; then define a small constrained structural solver contract with reaction/constraint fixtures and a separately designed vehicle/contact contract. Do not integrate the prototype or proceed to live-game replacement until that review is complete.

### Phase 2A boundary
Phase 2A stops here. The live physics engine remains unchanged and the prototype is isolated.

## 15. Phase 2B structural solver design

### Prototype review
The Phase 2A explicit spring prototype was mathematically recognizable but oversimplified:
- It integrated acceleration with semi-implicit Euler and applied spring/damping forces directly.
- It had no constraint/reaction solve; fixed supports were enforced only outside the force equations.
- High stiffness and weak damping could require very small steps and could become unstable for longer bridges or larger member counts.
- Damping, stiffness, force, length and damage quantities lacked a complete unit policy.
- Member topology and constraints would not scale cleanly without an iterative constraint architecture and bounded solves.
- It did not model deck bending, buckling, compression-only members, constraint reactions, or fracture rates.
- It was suitable as a Phase 2A boundary proof, but not as a long-term structural solver.

The isolated prototype has now been changed to XPBD-style distance constraints for validation. The live legacy solver and game are unchanged.

### Solver approach comparison

| Approach | Strengths | Weaknesses for this game | Assessment |
|---|---|---|---|
| PBD | Simple, stable distance constraints, fixed supports easy, 120 Hz friendly | Compliance and force interpretation need care; tension/compression/buckling/failure are added policies; iteration count affects stiffness | Useful foundation, insufficient alone for force/reaction reporting |
| XPBD | PBD positions plus compliance/lambda and timestep-aware stiffness; more controllable forces/reactions | More implementation care; iteration/compliance tuning; forces from constraints need a documented convention | **Selected** as structural core |
| Spring particle | Flexible and easy to prototype | Explicit high stiffness can be unstable; support reactions/constraints and scaling require custom work | Retain as lower-level/material-force reference, not primary topology solver |
| Constraint structural solver | Strong equilibrium/reactions and linear-system techniques | More complex implementation; fracture/topology changes and nonlinear buckling require careful updates | Consider for reaction verification or a hybrid complement, not first implementation |
| Hybrid XPBD/structural | XPBD for general constraints/deformation plus a structural solve/verification for reactions/failure | Higher complexity and two model interpretations | Recommended second stage after XPBD fixtures stabilize |

**Recommendation:** use **XPBD distance constraints** for the replacement structural core, with a bounded-iteration Gauss-Seidel-style solve and explicit fixed-support inverse-mass constraints. A later hybrid may add a structural reaction/equilibrium verification or constraint solve for hinges/deck/buckling, but Phase 2C should not introduce a third-party rigid/physics engine without a measured need.

Reasons:
- Position constraints directly enforce fixed support/member length behavior.
- Compliance can represent finite stiffness and remain comparatively stable at 120 Hz.
- Iteration count is controllable and testable.
- It can represent distance, fixed-position, angle/bending, and later vehicle coupling as constraints.
- Pure spring-particle explicit integration is too sensitive for the intended bridge topology.
- PBD alone lacks a clear timestep/compliance force model for reactions and material limits.
- XPBD is deterministic if iteration order, floating-point, and state ownership are fixed.

No third-party library is justified at this stage. The isolated XPBD implementation has not yet established enough data for a library migration.

### XPBD mathematical contract
Let joint i have position $p_i$, velocity $v_i$, mass $m_i$, inverse mass $w_i=1/m_i$, and fixed support $w_i=0$.

For member i-j with rest length $L$ and stiffness $k$, define compliance $\alpha=1/k$ and current constraint
$$C=\|p_j-p_i\|-L.$$
The gradient direction used for constraint projection is $n=(p_i-p_j)/\|p_i-p_j\|$ at endpoint i and $-n$ at j.
For inverse masses $w_i+w_j$ and timestep $h$, the prototype uses
$$\lambda=-C/(w_i+w_j+\alpha/h^2),$$
then applies $\lambda w_i n$ to i and $\lambda w_j(-n)$ to j. Fixed joints receive no correction.

This convention gives extension $C>0$ correction toward the other endpoint and compression $C<0$ correction apart. XPBD compliance and iteration count determine effective stiffness; it is not intended to be identical to the legacy spring force scale.

For one step:
1. Validate exactly $h=1/120$.
2. Copy serialized state.
3. Preserve previous positions and predict free-joint positions using $p^*=p+hv+h^2(a_g+a_load/m)$.
4. Project live distance constraints for configured iterations in stable member-ID order.
5. Project fixed-support constraints and restore fixed positions/zero fixed velocity.
6. Derive velocity $(p-p_{previous})/h$, with the prototype damping policy fixed and documented.
7. Calculate member stress/damage/failure from final or accumulated constraint state; emit member failure events.
8. Advance tick/time and validate finite state.

Stored versus calculated quantities:
- **Stored:** joint id/position/velocity/mass/fixed/support, member topology/rest length/stiffness/damping/material limits/damage/stress/snapped, loads/gravity, tick/time/seed/solver iterations/failure.
- **Calculated:** inverse mass, constraint violation, lambda, corrected positions, derived velocity, current length/extension, axial stress and reaction/impulse estimates.
- **Not stored in structural core:** Canvas, DOM, camera, UI, and rendering effects.
- **Reaction forces:** not yet fully reported. Phase 2C should accumulate or derive constraint impulses $\lambda/h$ for fixed supports and document sign/unit. The prototype's `reaction` field is a placeholder and must not be interpreted as a solved reaction until accumulation exists.

### Structural contracts for later hardening
- Fixed support: inverse mass zero and position projection every step; reactions accumulated from constraint lambda/iterations are not assumed to equal a static exact solve.
- Structural constraint: a named typed constraint with compliance, rest value, gradients and inverse masses; broken/snapped constraints must deactivate consistently.
- Loads/gravity: external accelerations/forces resolved before prediction. Load units must be declared and remain consistent through the member-to-force model.
- Deck bending: represent as angle/bending constraints or beam members only after axial fixtures pass. Do not approximate it by extra untyped springs without tests.
- Buckling: compression-only/tension-only and slenderness/buckling policy should be material/member properties. XPBD distance constraints alone do not prevent all buckling modes; add angle/bending or beam constraints and failure policy.
- Stress/damage/fracture: stress is derived from member constraint/section force policy. Damage threshold/rate and fracture state need separate, documented values. Legacy mixed force/damage units are not the target contract.
- Solver iterations/convergence: report residual and/or maximum constraint violation for diagnostic/diagnosed state; do not silently accept unconverged structures. For stability tests, 8 vs 32 iterations should remain finite and bounded, not be assumed identical.

### Stability requirements and tolerances
The isolated XPBD fixtures use:
- Finite-value assertions for positions, velocities and stress.
- Symmetry x-drift under 0.5 units and member-stress difference under 1 stress unit over 240 steps.
- Fixed supports exactly equal initial position and velocity within 1e-12 in JSON-exact fixtures.
- 8 vs 32 iterations: bounded center position and separation under 20 units over 240 steps; no assertion that iteration counts produce identical trajectories.
- Rest/no-load/no-gravity state: position and velocity within 1e-6.
- Determinism: deep equality for identical seeded/no-random fixture runs.
- Energy/movement: no applied cause fixture must remain at rest within 1e-6; applied-load fixtures must remain finite and not exhibit unbounded growth over the chosen 600-step window.

These tolerances are prototype-specific, not claims about the legacy game's world units. Phase 2C needs longer horizons and scale-normalized tolerances.

### Prototype changes
- `src/core/physics/prototype.ts` now uses XPBD-style distance constraints instead of direct explicit spring forces.
- Fixed supports are inverse-mass constrained and reset/velocity-cleared.
- External gravity/load is applied at prediction.
- Constraint projections run for configurable 1-64 iterations.
- Velocity is derived from corrected position and previous position.
- Member stress is derived from final length deviation and stiffness; failure remains a simple threshold policy.
- State includes solver iterations and joint reaction placeholders. Reaction placeholders are not solved reactions.
- `tests/physics.prototype.test.ts` now covers symmetric behavior, iteration stability, no-cause rest, fixed supports, existing state/determinism/serialization/timestep checks.

### Prototype test result
- 29 tests pass after the XPBD prototype change.
- XPBD prototype fixtures remain finite and deterministic in their chosen windows.
- 8 vs 32 iterations remains bounded.
- Fixed supports remain fixed and a no-load/no-gravity rest-length fixture remains at rest.

### Remaining limitations
- XPBD compliance alone does not model bending or buckling and can remain too soft/lock too hard depending on alpha/stiffness units.
- Iteration residual/convergence is not yet exposed; max constraint violation should be returned for diagnostics before relying on a convergence decision.
- Reaction impulses are not accumulated, so supports' reactions are not validated.
- Compression currently follows the same distance constraint and does not model member-specific buckling/slenderness modes.
- Damage/fracture is threshold-only; legacy damage accumulation policies need separate comparison/definition.
- No deck angle constraints or vehicle/contact coupling.
- The 600-step stability claim is fixture-specific and should not be generalized to arbitrary large bridges.

### Phase 2C requirements
Phase 2C should begin with a narrowly specified structural core contract, not live integration:
1. Add constraint residual/convergence diagnostics and support reaction accumulation.
2. Add a stable angle/bending constraint and a compression/buckling policy.
3. Add 2-support and 3-member equilibrium fixtures with analytic/reaction checks.
4. Compare XPBD state to an independent static constraint solve or analytical fixture, not only to itself.
5. Define damage/fracture and material units independently of legacy values.
6. Add scale/iteration/stiffness sweeps and longer-horizon energy/movement checks.
7. Only then isolate vehicle/contact and orchestrator integration in later phases.

### Phase 2B boundary
Phase 2B stops here. The selected approach is XPBD structural constraints. The live physics remains unchanged and no replacement has been integrated.

## 16. Phase 2C standalone structural engine

### Implemented mechanics
- Added `src/core/physics/materials.ts`, with a central catalog derived from legacy `MATERIALS` values. These values are game-balancing values, not realistic engineering data.
- Added `src/core/physics/structural-engine.ts`, a standalone XPBD structural engine independent of DOM/Canvas/rendering/live game code.
- XPBD distance constraints, fixed supports, gravity and multiple joint loads, 1-64 configurable iterations, 120 Hz timestep validation, and numerical bounds.
- Three-point angle constraints as a bending approximation, distinct from axial distance constraints.
- Compression capacity based on member length and legacy-style maximum length; compression-only cable behavior is slack under compression.
- Member stress, damage accumulation, tension/compression thresholds, snapped-member disabling and fracture events.
- Fixed-support reaction accumulation from distance and bending constraint lambdas, reset per step. This is an approximate constraint-impulse reaction model, not an independently solved static reaction table.
- Convergence residual diagnostics for distance and angle constraints, serialization/restoration and finite-state validation.

### Assumptions and approximations
- XPBD compliance is converted with $\alpha/h^2$ and is not calibrated to SI engineering stiffness. State units remain game units.
- Deck bending is a 3-point angle constraint, not Euler-Bernoulli beam/plate bending. It resists angle change but may not transfer distributed bending load accurately.
- Buckling is a length-sensitive compression capacity/ratio policy, not Euler buckling, imperfection growth or lateral modal analysis.
- Damage/fracture is a simplified threshold/damage-rate policy. It is deterministic and testable, but not a calibrated fatigue/fracture model.
- Reactions are accumulated constraint impulses and can include solver iteration/order effects; equilibrium residual should be validated against an independent solve before vehicle coupling.
- Cable compression behavior is disabled as slack in the standalone engine; cable tension-only behavior is an approximation pending a dedicated cable constraint policy.
- Long-horizon stability and performance beyond the focused fixtures are unknown.

### Test coverage
- `tests/structural-engine.test.ts` covers state/serialization, timestep validation, fixed supports, symmetry, multiple loads, iteration bounds, residual diagnostics, non-finite/extreme-state rejection, tension fracture and compression fracture.
- Existing Phase 1/1.5/2A/2B tests remain in `npm test`.
- Compression fracture has a fixed-anchor, rest-length 150/span 50 fixture with an actual compression fracture event.

### Known limitations
- No independent analytic static reaction solve/equilibrium oracle has been established.
- Angle constraint gradients and fixed reaction accumulation need independent verification.
- No distributed loads, contacts, plastic hinges, joint fracture, or deck bending load tests on large grids.
- No systematic stiffness/iteration/size sweeps or browser-runtime parity.
- No live-game material cost/upgrade integration.
- Performance observations are limited to headless Node fixtures; no bridge-size benchmark or memory profile was collected.

### Readiness for vehicle physics
The standalone structural engine is ready for a separate vehicle/contact design study, but not yet ready to be trusted as a production structural replacement:
- suitable: isolated state, fixed dt, constraints, fracture, materials and diagnostics;
- required first: independent equilibrium/reaction oracle, angle-gradient verification, larger-grid stress tests, calibrated units/compliance and buckling/bending convergence review.

### Phase 2C boundary
Phase 2C stops here. The standalone engine is isolated and the live game physics is unchanged. Vehicle physics and live integration are not started.

## 17. Phase 3 structural validation and vehicle physics

### Structural validation
- `src/core/physics/angle.ts` provides angle calculation and gradients. Central finite-difference tests in `tests/angle-validation.test.ts` cover horizontal, diagonal/asymmetric and reversed-endpoint configurations. The tested gradients match finite differences for each coordinate.
- The standalone structural engine now uses those validated gradients rather than a separate angle-gradient implementation.
- `tests/structural-validation.test.ts` covers 5/11/21-joint chains, residual finiteness, symmetric reaction impulses, asymmetric/multiple loads and bounded 60-step/120-step runs. 5/11/21-joint fixtures remain finite in the tested 60-step windows.
- Reactions are reset per step and accumulated from distance/bending constraint lambdas. The implementation reports impulse-like values/directions, but no independent static reaction oracle, moment balance or force-unit calibration has been established. It is not claimed to be static equilibrium-accurate.
- No genuine bending-gradient defect was found in the independently checked formulas. The structural engine was unified onto the finite-difference-tested module.

### Vehicle subsystem
- `src/core/physics/vehicle.ts` is separate, headless and serializable. It models a chassis transform/velocity/angular velocity/mass/inertia and two independent wheel particles.
- Suspension is spring/damper force applied between wheel and chassis anchors; chassis receives equal/opposite force and torque.
- Gravity, throttle/brake input, wheel friction and terrain contact are modeled. Horizontal movement emerges from applied traction/friction rather than scripted position increments.
- Terrain segments provide flat/sloped heights and gaps. Joined segments are resolved by interval/height lookup; no continuous collision solver or segment transition hysteresis policy is implemented.
- `tests/vehicle.test.ts` covers deterministic rest, throttle, braking, flat/slope/gap terrain, suspension boundedness and NaN safety.
- The vehicle model is a particle-wheel plus chassis approximation; it is not a full rigid-body/chassis constraint solver, and wheel/chassis coupling can still produce simplified or unstable behavior in extreme inputs.

### Isolated coupling
- `src/core/physics/coupling.ts` derives deck segments and distributes each wheel load to the two deck-member endpoints by longitudinal fraction.
- `tests/coupling.test.ts` checks deck-segment derivation, once-per-wheel load transfer and stationary/moving isolated harnesses.
- Coupling currently supplies structural joint loads and separately steps vehicle/structure. It does not solve a simultaneous wheel/structure constraint or prevent all possible double-counting in a broader integration. The harness is a load-transfer demonstration, not a coupled solver.

### Fully implemented in isolation
- Angle-gradient finite-difference validation.
- Standalone 2-wheel particle vehicle model with chassis state, suspension, terrain contact and traction/friction.
- Gap/loss event detection and finite-state safeguards.
- Deck-segment load transfer and isolated stationary/moving harnesses.
- Structural size diagnostics and deterministic golden/characterisation traces.

### Approximations/incomplete work
- Vehicle chassis/wheels are not solved as a full rigid/constraint system; wheel positions and suspension anchors may drift or decouple in harder cases.
- Suspension has spring/damping tuning rather than calibrated wheel/suspension parameters. The legacy golden jump is avoided in the isolated model, but not proven absent in all inputs.
- Ground contact is positional vertical projection and friction impulses, not a robust continuous collision solver. Endpoint/joined-section transitions can still be discontinuous.
- Structural reactions are impulse-like XPBD accumulations and not static reaction forces.
- Coupling is explicit/sequential load transfer; no simultaneous force solve, wheel/structure constraint, or complete double-count audit exists.
- No independent static equilibrium oracle, reaction moment balance, full 3D/2D rigid vehicle dynamics, continuous collision, wheel sinking/impact, or large bridge benchmark is complete.
- Performance observations are limited to 5/11/21-joint Node fixtures and short vehicle/coupling runs.

### Phase 3 boundary
Phase 3 stops here. Live physics and gameplay remain unchanged. The isolated vehicle and coupling harness are not integrated into the playable game.

## 18. Phase 4 controlled integration audit

### Existing/new model mismatches
- Legacy joints are mutable 2D particles with fixed flags, velocities, fracture/gusset/paid fields; standalone joints use separate structural positions, velocities, mass, fixed support and reaction fields. Construction-only fields must not enter the physics authority.
- Legacy members are kind/rest/cost/weight/stress/damage/snapped records; standalone members reference material ids and have rest length, damage, stress, compression capacity and snapped state. Cost/paid fields remain construction/session data and are not physics state.
- Legacy cargo is a custom kinematic state (x/y/vx/vy, two wheel offsets, suspension and stopped/active fields); standalone vehicle state uses chassis and two wheel particles plus terrain segments. Direct authority-sharing was avoided.
- Legacy deck contact and ramps are computed inside `stepBridge`; standalone vehicle uses terrain segments and positional ground projection. Coordinates are compatible in principle, but timing, wheel anchors and deck deformation/contact ownership are not yet equivalent.
- Legacy `CartGame` owns trial snapshots, reset, undo, manifest and completion; standalone orchestration is not connected. The live renderer may only consume adapter-produced snapshots, not a second physics authority.

### Integration adapters
- `src/core/physics/integration.ts` centralizes legacy-to-standalone structure conversion, standalone-to-renderer snapshots and legacy-cargo-to-standalone-vehicle conversion.
- Conversion preserves joint ids/positions/fixed state/endpoints/material identities and reports unsupported/missing references. Cost, construction, undo and gusset fields remain legacy/session concerns.
- It does not claim a complete campaign or live vehicle conversion.

### Engine switch
- `src/core/physics/engine-switch.ts` plus `CartGame.selectPhysicsEngine` provide a dev-only switch. Legacy is default and standalone live use is blocked until `couplingValidated` is true.
- `?physics=standalone` or stored standalone selection resolves to legacy in development until coupling is validated; production/non-development standalone requests always resolve to legacy.
- Engine changes call the existing trial reset path; no two engines are run as live authorities.
- Because live coupling is not currently reliable enough, no unfinished standalone control is exposed in normal UI.

### Phase 4 live integration status
The standalone structure/vehicle/coupling code was not enabled in `CartGame.update`. The live game continues to call legacy `stepBridge` exclusively. This is an intentional safety boundary: standalone coupling is sequential load transfer, vehicle and structural coordinates/control ownership are not fully reconciled, and static reactions are not verified. A live playable standalone scenario would be misleading until those blockers are resolved.

### Phase 4 tests
- `tests/physics-integration.test.ts` covers structure conversion, missing endpoints, renderer snapshots, cargo/vehicle conversion and switch fallback/reset behavior.
- Existing 58 isolated core/legacy characterisation tests remain passing alongside the integration tests.

### Remaining Phase 4 blockers
- Reconcile standalone wheel/chassis coordinates and suspension anchors with legacy cargo/deck coordinates.
- Replace sequential load transfer with a defined simultaneous or well-ordered coupling contract and double-count audit.
- Establish independent static reactions/equilibrium and deck deformation load-transfer behavior.
- Define renderer synchronization and snapped-member removal for live `CartGame` state.
- Only then enable a dev-only one-level live harness.

### Phase 4 boundary
Phase 4 stops here at adapters and a safe switch. Live gameplay remains legacy/default and unchanged.

## 19. Phase 4B coupled physics validation

### Coordinate convention
- Legacy and standalone world coordinates share x-right/y-down positive directions. Gravity and downward loads are positive y. Legacy renderer screen coordinates remain separate: screen y is canvas-pixel down and world-to-screen/camera uses `screenToWorld` in `src/main.ts`/`CartGame.screenToWorld`; no standalone core converts screen coordinates.
- Structural joints, deck endpoints and wheel/chassis positions are in the same legacy world-unit coordinate convention. Units are game units, not calibrated SI units.
- Chassis position is chassis centre. Wheel offsets are in the chassis local frame and converted to world with x-right/y-down clockwise rotation. Wheel radius is measured from wheel centre to contact point; positive normal down is `(0,1)` for the isolated convention.
- Structural, vehicle and deck positions are authoritative in their respective standalone state partitions. Adapter conversion copies legacy values; it does not run a second live authority.
- `src/core/physics/coordinates.ts` centralizes identity world conversions and local-to-world rotation tests. `src/main.ts` screen scaling/pointer conversion remains unchanged.

### Coupling update order
The isolated implementation is explicitly staggered Gauss-Seidel, not simultaneous:
1. copy/validate outer structural and vehicle states;
2. transfer current wheel loads to structure once per wheel;
3. step structure one fixed step;
4. rebuild terrain/deck segments from deformed structure;
5. step vehicle with those segments;
6. repeat diagnostic subiterations bounded 1-32 and report residual/non-convergence.

Convergence is a maximum structural-joint/vehicle-chassis position change below `1e-3` in one diagnostic pass. Non-convergence is reported; no automatic increase or silent claim of simultaneous convergence. The outer fixed step is restored on tick/time after subiterations.

### Double-counting
The load-transfer function copies structural state and appends one endpoint-distributed pair per wheel. Tests verify each wheel contributes once and total endpoint load does not exceed one wheel-load pair twice. This rules out the current transfer function's duplicate pair count, but it does not constitute a complete simultaneous-contact force audit; gravity/chassis/terrain forces can still represent separate vehicle dynamics and should not be summed blindly in a live integrator.

### Independent reactions
`src/core/physics/equilibrium.ts` provides analytical simply-supported beam reactions for central, off-centre, multiple, symmetric/asymmetric and sloped-span oracles. XPBD reaction fields are impulse-like per-step constraint accumulations, not static reactions. No test claims static agreement and no independent static support-reaction magnitude/direction match is established. Required redesign: independently solve static constraints/reactions or accumulate calibrated constraint impulses and compare against an analytical/static oracle.

### Coupled tests
- Staggered 8-iteration flat deterministic replay and bounded iterations/non-convergence reporting.
- Flat, slope/gap finite-state and weak-section fracture harnesses.
- Stationary/moving isolated harnesses and deck deformation segments.
- Current suite: 80 tests pass. These are isolated correctness tests, not browser/live-game proof.

### Performance
A representative 21-joint, 20-member 600-step isolated structural run measured 88.389 ms total (0.147 ms/step, Node/this environment). Coupled 30-step replay is materially heavier and is not a browser benchmark. No memory profile or browser/frame timing was completed.

### Legacy browser regression
No browser automation dependency is present and adding one was not justified in this phase. [MANUAL_LEGACY_BROWSER_CHECKLIST.md](MANUAL_LEGACY_BROWSER_CHECKLIST.md) provides the manual legacy smoke checklist. No manual browser verification has been performed and must not be claimed.

### Remaining blockers
- No independent static reaction/equilibrium match.
- Staggered coupling is not simultaneous and has no complete contact-force or double-count audit in a live integrator.
- Wheel/chassis/terrain authority and bridge deformation contact remain simplified.
- Live legacy cargo/deck coordinate reconciliation is partial; renderer synchronization and live reset/undo/manifest authority are not implemented.
- No browser/manual legacy run has occurred.

### Phase 4B decision
**CONDITIONAL.** Some coordinate, analytical, and staggered-coupling pieces are deterministic and testable, but static reactions, simultaneous force accounting and live coordinate/control reconciliation remain blockers. Keep experimental/new physics disabled. Phase 4B is complete; do not start live integration.

## 20. Phase 4C final isolated validation

### Force-accounting audit
[FORCE_ACCOUNTING_4C.md](FORCE_ACCOUNTING_4C.md) inventories gravity, chassis/wheel gravity, suspension, terrain contact, traction/braking/friction, structural constraints, external loads, reactions and coupling loads. Important findings:
- The standalone vehicle model applies chassis gravity and independent wheel gravity, but wheel mass is absent from vehicle state.
- Suspension combines stiffness and damping in mixed/undocumented units and applies wheel and chassis changes with unclear force/impulse ownership.
- Structural XPBD distance/bending lambdas are positional corrections; reaction fields derived as lambda/dt are diagnostic impulse-like values, not static reactions.
- Vehicle bridge-load transfer historically accumulated in staggered subiterations. The isolated implementation now resets to base structural loads per subiteration and regression-tests one final load set. This fixes the identified load-record accumulation.
- Transfer does not require wheel grounded state and remains unsafe for live contact ownership.
- Iteration count changes the staggered state and cannot be treated as equivalent force accounting.

### Static equilibrium
Independent analytical beam reactions for central, off-centre, multiple, symmetric/asymmetric and sloped span cases pass their own equilibrium identities. The standalone structural solver's XPBD reactions are not compared or claimed as static reactions. Suitable structural equilibrium comparison cannot be established as static reaction validation until a statically determinate structural/load/contact oracle is coupled to actual support constraints with calibrated units.

### Coupled convergence and long-run evidence
- 85 tests pass in the current suite.
- Staggered 1-32 diagnostic subiterations are bounded and deterministic, but iteration count changes force application/state and 8-subiteration flat fixture currently reports non-convergence in the isolated diagnostic.
- Slope/gap/weak-section fixtures remain finite in tested short windows.
- No browser or long horizon beyond focused tests establishes production stability. Extreme-valid and invalid-state handling is finite where tested, but no randomized/stress-fuzz campaign is claimed.

### Node performance observations
Not browser performance:
- 21-joint/20-member structural 600-step run: 97.135 ms (0.1619 ms/step).
- vehicle 600-step run: 13.511 ms (0.0225 ms/step).
- coupled 30-step run: 56.877 ms (1.896 ms/step) in the measured isolated environment.

### Browser status
UNVERIFIED. [MANUAL_LEGACY_BROWSER_CHECKLIST.md](MANUAL_LEGACY_BROWSER_CHECKLIST.md) remains manual and no browser test run is claimed.

### Phase 4C decision
**CONDITIONAL, not PASS.** The isolated suite is useful and a genuine load accumulation defect was found/fixed, but wheel mass/contact ownership, calibrated force units, static reaction validation, simultaneous coupling and browser/live authority remain insufficient. Experimental physics remains disabled. No live gameplay files, legacy physics or renderer were modified in Phase 4C.

## 21. Phase 4D remaining blocker resolution

### Force ownership
- `WheelState.mass` is now explicitly `0`; wheels are kinematic massless proxies and vehicle chassis mass owns modeled chassis gravity. Wheel gravity is removed. This avoids duplicate gravity, but means wheel normal/support force ownership is not a complete rigid-wheel model.
- Bridge load transfer is gated by `wheel.grounded` and uses the existing chassis-mass/gravity game-unit convention. Ungrounded wheels receive no bridge load.
- Contact events now compare prior and new grounded state instead of overwriting it before event logic.
- Staggered/one-pass prototypes still use separate suspension and positional ground corrections. Force, impulse and positional-correction units remain mixed and require redesign for a production model.

### Static reactions
`equilibrium.ts` includes independent simply-supported central/off-centre/multiple/symmetric/asymmetric/sloped and cantilever analytical oracles. These validate analytical equilibrium identities, not XPBD support reactions. The standalone solver's support `reaction` remains lambda/dt impulse-like diagnostics and is not compatible with verified static reaction results. Architecture required: a static constraint/reaction solve or calibrated dynamic constraint-force solve, separate from XPBD position corrections.

### Coupling architecture
- Existing repeated staggered Gauss-Seidel remains diagnostic-only; iteration count changes result/state and is not a simultaneous solve.
- `stepCoupledFixed` provides one structural pass and one vehicle pass per outer 1/120 s step. It is an operator-split, with phase lag, not simultaneous coupling.
- Recommended future architecture: unified wheel/chassis/terrain/member constraints with explicit masses, contact normals/tangents, calibrated forces/impulses and support reactions, or a rigid chassis/constraint vehicle tightly coupled to structural constraints. This is a major redesign, not a parameter/tuning change.

### 4D tests and performance
- 87 tests pass after 4D isolated changes.
- Fixed-step operator split and cantilever equilibrium tests are included.
- No browser or production runtime performance claims were made.

### Phase 4D decision
**FAIL for controlled live integration readiness.** Not because isolated tests all pass, but because static support reactions are not produced/validated as static reactions, force/contact units and wheel authority remain incomplete, and coupling is still phase-lagged or diagnostic staggered rather than simultaneous. Experimental physics remains disabled and live gameplay is unchanged.

A redesign should address unified mass/contact/constraint ownership and static/dynamic reaction separation before another integration decision.

## 22. Phase 5A unified engine design

### Selected isolated architecture
Unified XPBD particle constraints are selected for the small prototype. Structural joints, chassis and wheels share one state and one 120 Hz constraint iteration routine. Structural distance constraints, suspension constraints and wheel/deck contact corrections participate in the same loop.

This is a unified particle-XPBD prototype, not a full rigid-body impulse solve. Chassis inertia is represented, but chassis orientation/torque is approximated rather than solved as a full rigid body.

### Prototype
`src/core/physics/unified-prototype.ts` demonstrates a supported beam, 2-wheel vehicle, gravity, suspension, wheel/deck contact, bridge endpoint deformation correction, gap loss and fracture events. Tests in `tests/unified-prototype.test.ts` cover shared authority, stationarity/determinism, throttle, deformation, gaps, serialization, fixed dt and failure.

### Alternatives
- Unified XPBD: shared state/topology and moderate redesign; current choice.
- Sequential impulses: potentially clearer contact forces, but requires a coupled impulse exchange and robust ordering.
- Iterative staggered constraints: existing 4D diagnostic approach; iteration-count-sensitive and not simultaneous.
- Unified rigid-body/finite-element or rigid chassis/constraints: potentially strongest, but substantial implementation/calibration and not justified before this prototype is independently validated.

### Static/dynamic separation
Analytical support reactions remain in `equilibrium.ts`. XPBD projections and support fields are positional/impulse-like diagnostics, not verified static reactions or dynamic contact forces. The unified wheel/deck correction is a positional constraint and not an independently solved normal force.

## 25. Phase 6A Planck foundation evaluation

Planck 1.5.1 is installed and TypeScript imports/declarations were verified. The isolated prototype uses native rigid bodies, `WheelJoint`, `RevoluteJoint`, contacts and reaction-force/torque APIs. 126 tests pass in the combined suite.

The prototype showed a native vehicle driving across the eight-section bridge/open span, but it fell/off-span after the bridge and weak-joint force-threshold gameplay was not established. Threshold 1 broke under initial/static load; threshold 900 did not break in the tested crossing. This is not calibrated structural failure.

Decision: **CONDITIONAL**: Planck is the strongest candidate and native vehicle/contact/suspension is more credible than the custom hybrid, but reliable complete crossing/landing and believable load-dependent failure are not yet demonstrated. Browser preview was not tested.

### 5A limitations
- Chassis rigid-body dynamics are approximated.
- Wheel/deck endpoint load correction is hand-weighted.
- Suspension/contact units are game-tuned.
- No calibrated static/dynamic reaction oracle for the unified prototype.
- No browser benchmark or production-sized sweep.

### Phase 5A decision
The unified prototype is more coherent than the separated 4D architecture, but is not sufficient for controlled live integration. Static reaction, rigid chassis, calibrated contact impulse and force/momentum validation remain blockers. Experimental physics remains disabled. No live integration or live gameplay changes are authorised.

## 23. Phase 5B unified accuracy and validation

### Rigid chassis improvements
`src/core/physics/unified-rigid.ts` adds a chassis center, velocity, angle, angular velocity, mass and inertia and rotates local wheel offsets to world coordinates. Suspension constraints include chassis inverse mass and an inertia/lever-arm term. This is more explicit than the particle-only prototype, but remains XPBD positional correction and does not provide an independently validated rigid-body impulse solve.

### Wheel/suspension/contact
Wheels have explicit mass/inertia, radius, suspension rest/stiffness/damping and grounded state. Uneven deck and gap cases are finite in tests. Contact normal/tangent forces, wheel spin inertia and calibrated damping/traction remain incomplete.

### Accounting
`src/core/physics/rigid-accounting.ts` tracks chassis/wheel/joint linear momentum, chassis orbital/angular terms, kinetic energy and gravitational potential. It does not claim conservation and does not convert XPBD positional corrections into physical impulses. Constraint/damping/friction work is not completely separated.

### 5B test result
The current suite: 108 passing tests. Rigid unified tests cover local wheel conversion, symmetric/unequal/off-centre contact, flat/sloped/uneven deck, serialization, gap/fracture and accounting. Finite-state checks are not claimed as physical proof.

### 5B performance
Node-only rigid-unified benchmark setup did not scale bodies/constraints across named cases and therefore cannot support small/medium/large claims. A 600-step 32-iteration sample ranged 45.597-63.456 ms (approximately 0.076-0.106 ms/step). Browser performance is unknown.

### Phase 5B decision
**FAIL for controlled live-integration readiness.** Rigid unified tests improve state/model explicitness, but deck contact remains positional/hand-weighted, normal/tangent contact forces and static/dynamic reactions are not independently solved, and the rigid chassis is not a complete force/impulse rigid-body solve. Experimental physics remains disabled and no live gameplay or browser changes are authorised.

## 24. Phase 5C contact impulse and hybrid validation

### Position vs velocity phases
- Structural/suspension/deck penetration corrections remain position-level XPBD or positional operations.
- `src/core/physics/impulse-contacts.ts` provides a separate velocity-level normal/tangent impulse module using inverse mass/inertia and contact arms.
- Positional corrections are not reported as physical impulses.
- Traction/braking/friction remain incomplete vehicle control policies and are not fully integrated with the structural contact solve.

### Normal/friction impulse module
The generic module calculates normal relative velocity, effective inverse mass including angular terms, restitution impulse and Coulomb tangent impulse clamped by normal impulse. Static bodies use zero inverse mass/inertia. Repeated impulses are not accumulated in solver state; tests cover falling/static, central impact, off-centre torque and friction bounds.

### Hybrid limitations
`src/core/physics/hybrid-rigid.ts` combines XPBD structural/deck position work with a proxy deck body for generic impulse calls. It is not a simultaneous structural-contact rigid solver and deck impulse endpoint distribution is incomplete. The generic impulse module is independently useful, but vehicle/deck force and momentum closure is not proven.

### 5C test result
- 121 tests pass.
- Generic impulse tests cover static surface, falling/separation, central equal-mass impact, off-centre torque and friction bounds.
- Hybrid tests cover finite state, replay, gap and fracture.
- Browser/manual status remains UNVERIFIED.

### Scaled benchmark status
A 10/50/200-joint hybrid benchmark was run in Node, but results were not browser measurements and 200-joint contact/body/constraint counts need to be treated cautiously:
- 10 joints/9 members/2 wheels: 26.397 ms for 120 steps (0.220 ms/step).
- 50 joints/49 members/2 wheels: 49.544 ms (0.413 ms/step).
- 200 joints/199 members/2 wheels: 125.161 ms (1.043 ms/step).
These are Node-only small samples, not browser or production benchmarks.

### Phase 5C decision
**FAIL for controlled live-integration readiness.** Normal/friction impulse primitives are improved and analytical fixtures pass, but the hybrid vehicle/deformable-deck solver lacks complete simultaneous force/momentum closure, independent deformable-contact reaction validation and robust endpoint impulse distribution. Experimental physics remains disabled. No live integration or gameplay change is authorised.

## 26. Phase 6A/6B Planck evaluation

- Planck 1.5.1 is installed (`planck-js` not used). Native world, vehicle, wheel joint, revolute joint, fixture/contact and reaction APIs compile and run in TypeScript.
- Isolated Planck prototype is at [src/prototype/planck-bridge.ts](src/prototype/planck-bridge.ts), with isolated preview files and tests.
- 130 tests pass in the combined suite.
- Automated reinforced crossing trace reached x > 30 and remained finite in the test; browser landing/contact rendering was not visually verified.
- Timber weak threshold 800 broke in a throttle trace around step 149/x=-6.66. Reinforced 1100 and steel 1500 did not break in 900-step throttle samples.
- Materials are game-tuned density/threshold/cost mappings, not real engineering properties.
- Additional pier/truss layouts and accumulated damage are not implemented; 8/16/32 section finite-size tests exist, not full truss/pier variants.
- Browser preview page was launched/served but visual browser verification remains UNVERIFIED.
- Node 120-step samples: 8 sections 45.157 ms/0.376 ms-step, 50 sections 168.236 ms/1.402 ms-step, 200 sections 442.671 ms/3.689 ms-step. Browser performance unknown.

### 6B decision
**CONDITIONAL.** Planck/native vehicle and bridge contact is the strongest candidate and the calibrated timber/reinforced/steel baseline is improved, but complete landing/contact telemetry, all layouts, moving-load failure, accumulated damage and browser visual verification are incomplete. Controlled integration planning should remain paused until those exit criteria are demonstrated.
