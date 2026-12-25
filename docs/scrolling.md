# How scrolling and swiping feel, and why

A study of every way to move the site by hand. It covers what was wrong, what was measured, and what was chosen.

## How it was measured

A script sent real touch and wheel input to the site in Chromium, at the size of a phone (390 by 844) and of a laptop (1280 by 720). It then read how far the planet or the rider had moved. The same script ran before and after the change.

Safari on an iPhone was not part of this. It has to be tried by hand.

## What was wrong

### On the whole planet

| Input                               | Before                                   | After                                 |
| ----------------------------------- | ---------------------------------------- | ------------------------------------- |
| Swipe sideways, 150 pixels          | Spins 54° like a wheel, never rolls      | Rolls 53° in the direction of a swipe |
| Swipe up, 150 pixels                | Nothing, and it could count as a tap     | Rolls 53°                             |
| Swipe down in the sky beside it     | Nothing                                  | Turns 43° like a dial                 |
| One full circle in the sky round it | 5°, because left and right cancelled out | About one full turn                   |
| Wheel or trackpad                   | Nothing                                  | Rolls the way the fingers go          |

Only sideways movement was ever read. An upright swipe was also mistaken for a tap, so it could send the visitor down to a landmark they never chose.

### On the ride

| Input                            | Before                                                                    | After                                |
| -------------------------------- | ------------------------------------------------------------------------- | ------------------------------------ |
| Drag sideways                    | The scene went almost twice as far                                        | The scene stays with the finger      |
| Drag up or down                  | Nothing                                                                   | The same distance as sideways        |
| Swipe that starts on the card    | Nothing, on more than a quarter of the screen                             | The same as on the scene             |
| Two fingers resting on the glass | He was thrown back half a stretch                                         | Nothing moves                        |
| One swipe back with autopilot on | He turned round after about two seconds and rode over the same road again | He stays where the visitor left him  |
| One notch of a mouse wheel       | 0.6 units, arriving late                                                  | 1.8 units, the way a page would move |
| Long trackpad swipe, 1500 pixels | Cut off at 8.5 units                                                      | 27 units, the full distance          |
| Trackpad swipe sideways          | The land went against the fingers                                         | The land goes with the fingers       |

One stretch of road, from one place to the next, is 9 units.

The doubled distance came from adding speed on top of the finger's own movement. The trackpad had a similar problem. It already sends events that slow down by themselves, and the ride added its own slowing down on top.

## What was chosen

1. **What you touch stays under your finger.** This one rule replaces all the old numbers. On the planet the spot being held follows the finger like a ball in the hand. Near the edge, and in the sky beside it, the same movement becomes a dial, so a swipe in a circle turns it round.
2. **Two directions, one road.** Swiping up and swiping right both go forward. Down and left go back. Up is forward because that is how pages scroll. Right is forward because he rides to the left and the land follows the finger. A swipe that drifts a little keeps its direction, and one that turns a corner changes it.
3. **A swipe may start anywhere.** The card sits right under the thumb. Taps on buttons and links still work, and a swipe that ends on a button does not press it. A card that is too tall for the screen keeps upright swipes for its own text, and sideways ones still ride.
4. **The wheel asks for a distance and not for speed.** The jumps of a mouse wheel are evened out over a moment, and nothing is added at the end.
5. **A push rolls on.** Letting go while moving keeps it going, and it slows down like a list on a phone. A finger that rested first does not push. Touching the scene stops it, and on the planet that touch is not a tap as well.
6. **The visitor takes over from the autopilot.** Any swipe or scroll pauses it, and the button says **Ride** to bring it back. **Keep riding** on the opening view starts it too.
7. **Nothing covers the planet.** The name sits above it and the buttons below it, and on a phone held sideways they sit beside it. The styles leave an empty box, and the camera fits the planet into that box.
8. **The planet says what it can do.** A small note comes up for a few seconds, and the planet sways to show that it can be turned. The next note is about tapping, and a landmark in view shows what a tap does. Each note goes away by itself, or as soon as the visitor has done it. Nobody is told about something they already found.
9. **Less motion means less motion.** For visitors who asked for that, nothing rolls on after they let go.
10. **Two fingers zoom the planet.** It grows around the spot between them, and turns when they twist. A trackpad does the same around the pointer. It stretches a little past each end and springs back. On the road two fingers still enlarge the words, and on an enlarged page one finger moves the page. Only a swipe on the scene itself still rides then.
11. **Closer means lower.** The camera leans back as it comes down, so landmarks stand up the way they do on the ride, and the sun moves round to light their fronts. From straight above there would only be roofs.
12. **There is a button for everything.** Nobody has to pinch. Plus and minus appear once the planet is larger than its box, and for whoever arrives with the Tab key. Plus heads for the nearest landmark, because the middle of the planet is often only water.
13. **Two views, two sets of buttons.** The whole planet has the big name above it and the large buttons below it. Close by they all leave. On the road the name is gone from the top, because the first card already says it.
14. **The timeline is a slider.** A finger or the mouse slides along it, and he rushes after them. The knob stays under the finger, the name of the closest stop comes up above it, and the card gets out of the way. Letting go takes him to that stop, because the dots are what a visitor aims for. It pauses the autopilot, like any other swipe. Taps on the dots and the keyboard work as before, so nobody has to drag.
15. **The globe starts over.** The small globe at the top does one thing. It brings back the view the page opens with, with the whole planet upright and him waiting at the first stop. It shows as soon as a visitor has changed anything about that view, and it is gone while that view is there. It leaves the page the moment it is pressed, without a fade, because an iPhone went on showing it after one. One press is always enough. It counts as soon as the finger lifts, even if the finger slipped a little or the planet was still rolling, and a wheel that is still gliding does not undo it. **Map** is something else. It shows the whole planet halfway through a ride, and **Keep riding** goes on from there.

## What was not chosen

- **Snapping to the nearest stop after a swipe on the scene.** The card already belongs to the nearest stop, so there is nothing to line up, and snapping would break the first rule.
- **Turning the planet around one axis at a time.** It is simpler, but it cannot follow a swipe in a circle.
- **Zooming with a plain wheel or two fingers sliding on a trackpad.** Those already turn the planet, and a browser cannot tell a wheel from a trackpad. Holding Ctrl makes the wheel zoom.
- **Autopilot that comes back after a pause.** It was tried here at about a second and a half, and it took visitors away from what they had just scrolled to. Baymard's advice for carousels is the same, and so is the W3C's.

## Where it lives

- `src/site/use-hands.ts` listens to fingers, the mouse and the wheel.
- `src/site/use-slider.ts` listens to slides along the timeline.
- `src/scene/hands.ts` reads direction and speed from a swipe.
- `src/scene/globe.ts` is the planet in the hand.
- `src/scene/ride.ts` moves the camera, and `src/site/ZoomButtons.tsx` holds the two buttons.
- `tests/unit/hands.test.ts`, `tests/e2e/hands.spec.ts` and `tests/e2e/zoom.spec.ts` check the rules above.

## Read more

- [Virtual Trackballs Revisited](https://core.ac.uk/download/269088256.pdf), on ways to turn a ball with a flat pointer
- [Baymard on homepage carousels](https://baymard.com/blog/homepage-carousel), on stopping rotation once someone takes part
- [W3C drafts on carousel animations](https://www.w3.org/WAI/EO/Drafts/tutorials/carousels/animations/)
- [MDN on touch-action](https://developer.mozilla.org/Web/CSS/touch-action)
- [Chromium on momentum in wheel events](https://groups.google.com/a/chromium.org/d/msgid/blink-dev/6a3169e4.9a65a9ce.314fea.0299.GAE%40google.com)
