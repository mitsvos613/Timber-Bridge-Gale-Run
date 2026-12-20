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
