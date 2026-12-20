# Planck preview manual checklist

Open `planck-preview.html` through Vite (for example `/planck-preview.html`).

1. Confirm the bridge blocks, joints/supports, chassis and both wheels render.
2. Select Timber, Reinforced and Steel; reset and confirm the prototype rebuilds.
3. Select Short 8 and Medium 16; reset and confirm different bridge lengths.
4. Press and hold Drive: the vehicle should accelerate toward and onto the bridge.
5. Confirm bridge blocks visibly move/deform under wheel load.
6. Release Drive and hold Brake: speed should reduce.
7. Reset and select Timber; repeat Drive and observe weak-joint failure or a threshold-policy break if reached.
8. Reset and select Reinforced/Steel; repeat with the same control sequence and confirm stronger materials do not fail in the tested run.
9. Record browser name/version, viewport, port, console errors, and any unexpected fall/flip/off-span behavior.

Browser launch is not browser verification unless the page is actually inspected and results are recorded here.