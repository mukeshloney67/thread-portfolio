# Totality — motion spec

Companion to the Figma file **"Mukesh Kumar — Portfolio (Totality)"**: https://www.figma.com/design/EK6cqFv1cZWG03kJ124i0G

The whole site is one solar eclipse. Every animation is a part of an eclipse, so none of them is a stock effect.

| # | Name | Frame | Trigger | What moves | Timing |
|---|---|---|---|---|---|
| M1 | First contact | 01 Hero | Page load | 0.0 s: black sky with stars. 0.4 s: a blazing white sun fades up behind the name, and the name is unreadable in the glare. 0.6–2.0 s: the moon slides in from the right and covers the sun; the glare drops and the letters of "Mukesh Kumar" come out lit from behind. 2.0 s: totality, the corona blooms outward and its streamers start a slow 120 s rotation. 2.3 s: the diamond-ring flash fires once at the upper right. 2.6 s: the nav, intro and observation log fade up. | 2.8 s total. Moon on `cubic-bezier(.7,0,.2,1)`; bloom on `cubic-bezier(.2,.8,.2,1)` |
| M2 | Cursor moon | All | Pointer | The cursor is a 52 px moon with a thin corona. Over a screenshot, the screenshot dims to 45% everywhere except a ring of light around the cursor; click opens it full size. Over text, the nearest letters get a warm rim light, as if back-lit. | Follows with a spring (stiffness 180, damping 22) |
| M3 | Eclipse wipe | Between sections | Scroll | Between project sections a moon disc crosses the viewport. At totality, under the disc, the ground and corona swap to the next project's colours: amber for the hero, lime and blue for CurryAF, silver for FORM, cyan for Retinopathy. | 900 ms, scrubbed by scroll |
| M4 | Phase scrub | 02 Path | Scroll, pinned | The section pins. Scroll pushes one moon along the ecliptic across all five suns, and each milestone's text lights up as its sun is covered. The last sun reaches totality and its corona opens. | Pinned for 1.5 screens |
| M5 | Porthole | 03 CurryAF | Enters view | The moon over CurryAF turns from black to glass: the landing-page screenshot develops inside it from the centre out, and the phone drifts up 40 px. | 1.2 s |
| M6 | Orbit | 04 CurryAF | Scroll, pinned | The nine phone screens turn around the moon. Depth sets size (0.6–1.1×) and brightness, and the phone at the front has the lime rim. When the turn stops, the front phone opens full size. | One turn over two screens of scroll, snapping to each screen |
| M7 | Anatomy | 05 CurryAF | Enters view | The six numbered markers pop in one after another, and each legend row lights as its marker lands. Hovering a legend row pulses its marker. | 120 ms stagger |
| M8 | Iris | 08 Retinopathy | Pointer distance | The pupil (the moon) dilates as the cursor comes closer and contracts as it moves away. The reticle ring rotates slowly. "84%" counts up from 0 when the section enters view. | Pupil 0.36–0.5 of the iris, spring |
| M9 | Constellations | 09 Stack | Hover a star | Every line that is not connected to that star dims to 10%, and the lines through the star draw themselves out from it. The stars twinkle all the time at random. | Line draw 400 ms; twinkle 2–6 s |
| M10 | Planet spin | 10 Archive | Scroll | Each screenshot planet scrolls its own page slowly sideways under a fixed terminator shadow, so it reads as a turning globe. | Tied to scroll speed |
| M11 | Diamond-ring CTA | 11 Contact | Hover the moon | The diamond ring slides round the rim to the pointer and flashes. The corona brightens by 20%. | 500 ms |

Reduced motion: no pinning, wipes or orbit. The page shows each frame's final state and keeps only opacity fades.
