# Phase 4D coupling architecture assessment

## Selected isolated 4D approach
A one-pass fixed-step operator split is clearer than repeated diagnostic staggered subiterations:
1. determine grounded wheel contacts;
2. transfer bridge loads once for grounded wheels;
3. step structural XPBD once;
4. rebuild terrain/deck segments;
5. step vehicle once;
6. report state/events and no diagnostic subiterations.

This is not a simultaneous vehicle-bridge solve. It is the least misleading isolated architecture until contact and structural constraints share an authority. Existing repeated staggered Gauss-Seidel code remains diagnostic-only.

## Why not repeated staggered Gauss-Seidel
Repeated structure/vehicle passes change force application and state because external loads are re-applied and vehicle/structure each advance. Iteration counts currently change result; convergence residual is not a physical force balance; and subiteration time cannot simply be called one 1/120 s step.

## Why not claim simultaneous XPBD yet
A simultaneous tightly coupled solve requires:
- one coupled state/tick authority;
- wheel and chassis masses/inertia;
- terrain/deck contact constraints with normal/tangent impulses;
- bridge load/constraint reaction exchange in the same solve;
- static support reactions derived independently or from calibrated constraint impulses;
- convergence/force residuals and determinism guarantees.
The current vehicle chassis and massless kinematic wheel proxies, positional ground projection, suspension velocity edits and structural XPBD lambdas do not meet that contract.

## Trade-offs
- One-pass operator split: predictable outer fixed step and low implementation risk, but structural deformation and vehicle response are phase-lagged; contact loads may be stale.
- Iterative staggered: can reduce phase lag, but is sensitive to order/count and not physically simultaneous.
- Unified XPBD constraints: can share contacts/support/member constraints and report impulses, but requires substantial redesign and unit calibration.
- Rigid vehicle + structural constraints: best for independent reaction/contact accounting, but more complex and needs reaction/torque validation.

## Static reactions
The current structural engine's support `reaction` is accumulated XPBD lambda/dt. It is an impulse-like diagnostic, not a static reaction table. Reliable static reactions require an independent static solve or calibrated constraint-force solve, separate from dynamic/damped XPBD state.

## 4D conclusion
Do not promote the isolated model to live integration. Preserve the legacy engine and new physics switch. Next work, if reviewed, should redesign isolated vehicle/structure force and contact ownership before a controlled integration plan.
