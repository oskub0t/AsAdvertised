<h1 align="center">As Advertised*</h1>

<p align="center"><b>The mobile ad game that's actually real.</b><br>
Shoot a mob through multiplier gates, read the fine print, and beat the horde.<br>
Free, no ads, nothing to download. It runs in your phone's browser.</p>

<p align="center"><a href="https://oskub0t.github.io/AsAdvertised/"><b>▶ PLAY NOW</b></a></p>

<p align="center"><img src="img/gameplay.gif" width="280" alt="As Advertised gameplay: a megaphone fires a crowd of blue characters through multiplier gates into a red horde while a goose charges up the road"></p>

You know the ads. A cannon fires a tiny crowd, the crowd runs through a ×100 gate, and a giant boss goes down. Then you install the game and it's something else entirely.

As Advertised is that game, for real. It's a free crowd multiplier strategy game for the browser, with one twist the ads never mention.

## The twist: every gate has fine print

| Fine print | What it really means |
|---|---|
| `NO CATCH` | An honest gate. Rare. |
| `*TRAVEL SIZE` | A big number of tiny mobs. Great against parcels, useless against Captchas |
| `*BIG BONED` | Triple strength, but slow |
| `*LIMITED STOCK` | Sells out after a set number of mobs |
| `*SLEEPY` | Everyone takes a nap first |
| `*FLAMMABLE` | They explode on contact and seem fine with it |
| `*LOCATION VARIES` | The gate wanders off |
| `*FREE TRIAL` | They leave after two seconds |
| `*OPEN TO ALL` | The enemy gets multiplied too |
| `*RESULTS VARY` | The number keeps changing |
| `*1 IN 6 IS A SPY` | Some of your mob is a Grumble in a wig |

Gates often come in pairs. Commit to one and the other slams shut, so the bigger number is not always the right answer and you have a few seconds to work out which is.

## Features

- **16 stages in 4 worlds**, from a gentle start to stages that take a few tries
- **4 bosses**: Big Kevin, Cookie Consent, The Unskippable and Terms McConditions
- **Counters that matter**: each enemy type is weak to a different kind of mob
- **Energy powers**: an Ad Blocker wall, Buffering (everyone freezes) and Gerald, who is a goose
- **Upgrades** paid for with coins you earn by playing
- **The Infinite Scroll**, an endless mode
- **One thumb controls**, sound made in code, and offline play after the first visit
- **No ads, no purchases, no tracking, no account**

## Screenshots

<p align="center">
<img src="img/stage-2-gates.jpg" width="200" alt="Choosing between two multiplier gates in Scrolling Meadows">
<img src="img/stage-6-beach.jpg" width="200" alt="A mob running through a sleepy ×9 gate at Banner Beach">
<img src="img/boss-the-unskippable.jpg" width="200" alt="Boss fight against The Unskippable, a television with a skip ad countdown">
<img src="img/boss-terms-mcconditions.jpg" width="200" alt="Final boss Terms McConditions halving the player's gates">
</p>

## How to play

- **Drag** anywhere to aim. The megaphone fires by itself.
- **Read** both gates before they reach the white line, where they open.
- **Smash parcels** for extra megaphones and other rewards.
- **Tap a power** when you have the energy for it.
- Every enemy that gets past you drains your battery. At 0% the stage is over.

On a computer, use the mouse or the arrow keys, `1` `2` `3` for powers and `Esc` to pause.

To install it on your phone, open the game and choose *Add to Home Screen*.

## FAQ

**Is this the real game from those fake mobile game ads?**
It isn't connected to any of them. It's an original game built around the gameplay those ads show.

**Is it really free?**
Yes. There is no way to pay, even if you wanted to.

**Does it work on iPhone and Android?**
Yes, in any modern browser with WebGL.

**Does it run at 120 fps?**
On a 120 Hz screen, if the browser allows it. *Settings* has a frame rate choice of Auto, 30, 60 or 120. Safari limits pages to 60 unless you turn off *Prefer Page Rendering Updates near 60fps* under Settings > Apps > Safari > Advanced > Feature Flags.

## Development

Plain JavaScript modules and [three.js](https://threejs.org). There is no build step.

```bash
npm start   # serves the game on http://localhost:8000
npm test    # bots play every stage and full campaigns to check the balance
```

| File | Purpose |
|---|---|
| `js/sim.js` | Game rules, with no graphics code |
| `js/levels.js` | Stages, endless mode and economy |
| `js/models.js` | Characters and scenery, built from simple shapes |
| `js/render.js` | three.js view |
| `js/pace.js` | Frame rate and resolution control |
| `js/main.js` | Menus, input and saving |
| `js/audio.js` | Synthesised sound and music |

To host your own copy, fork the repo and turn on GitHub Pages for the root folder.

## Licence

Code and art are [MIT](LICENSE). three.js is MIT. The Lilita One and Fredoka fonts are under the SIL Open Font License.
