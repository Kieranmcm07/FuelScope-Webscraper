# Samsung animation diagnosis

> Historical notes. For the 1.3.0 controls use **More → Settings → Sounds → Advanced · Feedback diagnostics**. The old animation panel has been retired. See [current Android and PWA guidance](ANDROID.md).

This release instruments the existing touch implementation rather than claiming
another unverified phone fix. No physical phone or Chromium browser was available
in the development environment. Unit tests validate event handling and diagnostic
cleanup; they do not prove visible animation playback.

## On the phone, after deploying this frontend

1. Open `https://fuelscope-webscraper.pages.dev/?debug=motion` in the browser where
   movement is missing. Settings opens automatically. Expand **Animation diagnostics**
   if necessary. It is also available at the bottom of normal Settings.
2. Select **Check deployed version**. Record the running build and whether it
   matches. If different, finish any unsaved forms, reload, then check again.
   The check fetches only same-origin public release metadata, never diagnostics.
3. Confirm FuelScope animations are On, System reduced motion is Off, Touch
   listeners are Installed and Web Animations API is Available. Do not turn off
   an accessibility preference just for normal use.
4. Tap **Test button movement**, then **Test icon movement**. Each should move
   sideways and rotate over 0.8 seconds. These independent tests use `transform`,
   bypass ordinary delegated feedback and respect both motion preferences.
5. Keep tracing enabled, close Settings, tap Saved, Find Fuel and a map control,
   then return. Compare `pointerdown/up`, `handler-down/up`, `start`, `frame`,
   `finish`, `cancel-request` and `cancel` entries. The latest 80 events remain
   in memory for this tab. No button labels, input values or location are logged.
6. Stop tracing afterwards. Tracing is optional and starts disabled unless this
   debug URL or the tab's session preference enables it. Reload clears the log.

What the evidence means:

- Raw pointer events but no handler events suggest the target is outside the
  delegated root. No pointer events suggests this document did not receive them.
- `suppressed` identifies reduced-motion/preferences, excluded or disabled controls.
- `pointercancel` or movement cancellation can indicate a browser scrolling gesture.
- `connected=false` means the animated element left the document, for example
  because navigation removed it. A destination button must be tested separately.
- Frame entries show animation time, computed transform/scale and element size.
  Changing values support actual rendering progress; they are not an FPS benchmark.
- `cancel-request` after `state=finished`, or `released` after finish, is ordinary
  cleanup. Cancellation while running is different and needs its event context.
- Standalone tests moving while ordinary buttons do not narrows investigation to
  delegated handling, independent `scale`, replacement or conflicting styles.

Send the running build, browser/version, whether the two standalone tests visibly
moved, and the relevant trace entries. Avoid screenshots containing private form
values. No diagnostic information is uploaded automatically.

## Optional Chrome USB inspection

Use a trusted computer. On Android enable Developer options and USB debugging,
connect USB and approve that computer on the phone. In desktop Chrome open
`chrome://inspect/#devices`, enable Discover USB devices, open FuelScope in Chrome
on the phone, then choose Inspect. Observe the actual phone while testing; DevTools
screencasting can change animation performance. Disable USB debugging afterwards
if no longer needed. This procedure targets Android Chrome; Samsung Internet may
behave differently and should be compared separately.

Official instructions: [Chrome remote debugging Android devices](https://developer.chrome.com/docs/devtools/remote-debugging/).

## Release and caching

Every Vite build embeds an identifier and emits matching `release.json`. Cloudflare
builds include the public commit prefix; local builds use `local` plus a UTC build
timestamp. No secrets are used. `release.json` is served with `no-store`; the
pre-paint theme script revalidates. The existing service worker caches only its
offline page, not JavaScript or API responses. Version checking is explicit, not
another polling loop, and never forces a reload or resets preferences.

Deploy through the existing reviewed frontend GitHub/Cloudflare workflow. This
patch needs no Oracle update. Nothing is deployed automatically by development.
