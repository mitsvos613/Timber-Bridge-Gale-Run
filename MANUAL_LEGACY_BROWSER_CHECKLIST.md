# Legacy browser regression checklist

Run against the current legacy-default build. The standalone/experimental engine must remain disabled.

1. Start `npm run dev`, open the local URL, and confirm the title/menu renders without console/page errors.
2. Enter campaign/level selection and load a known first sector.
3. Confirm fixed banks/pier anchors render and construction tools select correctly.
4. Draft a simple continuous deck and at least one structural member; confirm undo and redo.
5. Delete one member and confirm spend refunds; clear and redraw.
6. Select road/deck/strut/cable tools and confirm material selection and budget display remain unchanged.
7. Start test and verify legacy vehicle motion, failure or completion.
8. Reset/restart and confirm construction snapshot, vehicle, debris and mode reset.
9. Open the shop (if reachable) and verify save/mute/progression behavior.
10. Return to menu/title and reload; verify local save load does not corrupt or crash.
11. Repeat on a narrow/touch-sized viewport for construction and reset controls.
12. Record browser/version, viewport, sector, console errors, and pass/fail. This is a manual checklist; no browser verification is claimed until completed.
