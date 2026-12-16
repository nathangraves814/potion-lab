# Potion Lab: handoff

Written 2026-10-30 at v1.0.2, when the audio-after-sleep fix went in. This app had no HANDOFF.md before; `README.md` is the longer description (what it does, how it works, versioning). This file is the short version for the next agent.

## What it is

A three-ingredient potion brewer: drag three things into the flask and hear what it makes. Nathan's daughter Eisley (five, a pre-reader) uses it on her iPad, saved to the home screen as an offline web app. Every tappable thing speaks with pre-recorded clips played through Web Audio, so a silent app is broken for her.

- Live: https://nathangraves814.github.io/potion-lab/ (GitHub Pages, branch `main`)
- Code: `~/Documents/AI Projects/potion-lab/`, repo https://github.com/nathangraves814/potion-lab
- Local server: `.venv/bin/python tools/serve.py` from `../potion-lab` (see `.claude/launch.json` in the AI Projects folder)

## Releasing

Bump `VERSION` in both `app.js` (what the stamp shows) and `sw.js` (what names the cache), commit, and `git push origin main`; GitHub Pages deploys from the push. The shell is network-first, so a device picks the new build up on its next online load, and the stamp bottom-right shows which build it is running.

## Audio after the iPad sleeps (v1.0.2, 2026-10-30)

After a sleep (or Siri, a call, an app switch) iOS leaves the Web Audio context `interrupted` or `suspended`, and `resume()` often never comes back, so the app stayed silent until relaunched. Nathan reported it in Pixel Lab; the fix was ported from there. In `app.js`, `resumeAudio()` runs from document-level `pointerdown`/`touchend`/`click` capture listeners: inside a real tap it replaces any context that is not `running` with a new one and closes the old one, and the gain node is rebuilt. Decoded clips are kept, since an AudioBuffer plays on any context. `nudgeAudio()` runs on `visibilitychange` and `say()` and only asks nicely. A clip whose decode fails because its context was replaced is retried rather than cached as missing. Tested in the pane by suspending the context and tapping; a real sleep on the iPad is not yet confirmed, only Nathan can do that.

## No reload on update (v1.0.3, 2026-12-16)

Color Lab bounced back to its splash a second after "Let's mix!" (Nathan, 2026-12-16), and Potion Lab had the same code. On the first launch after a deploy, the new service worker finishes installing (shell plus the whole voice pack) a few seconds in and claims the page, and the `controllerchange` handler in `app.js` then called `location.reload()`, which brings the splash back. The reload is gone; the shell is network-first, so the page is already running the new code when the worker takes over. Creature Lab and Color Lab (v1.7.2) carry the same fix.
