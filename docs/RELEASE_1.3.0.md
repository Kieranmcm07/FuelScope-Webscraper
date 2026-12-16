# FuelScope 1.3.0 · release draft

Android code 6 · proposed tag `android-v6` · local preparation only

## Suggested public notes

> I’ve tidied up FuelScope so the tools I use most are easier to find. Spending and Personal Insights are now in My Garage, price history and comparisons are in Fuel Market Centre, and the guide, quiz and data sources are in Help & About. I’ve also replaced the sound effects. You can try each one in Settings without turning sounds on. This is the last major feature release I have planned. I’ll be focusing on fixes, security updates and keeping FuelScope running.

## Finding your way around

| Previously in More | In 1.3.0 |
| --- | --- |
| Vehicle shortcut, My Garage, Fuel spending & savings | Personal → My Garage → Fuel spending & savings, including Personal Insights |
| Journey Planner, Driving Mode, Fuel calculator | Driving tools, all three still one tap away |
| Fuel Market Centre, Price history, Compare stations | Explore → Fuel Market Centre, with shortcuts to history and comparison |
| Station filters | Find fuel → Filters beside the results |
| Notifications | Explore → Notifications |
| Settings | FuelScope → Settings |
| About FuelScope, Quick start, Data & sources, Fuel Price Quiz | FuelScope → Help & About, including Software updates on Android |

### More on a phone

| Before | After |
| --- | --- |
| ![Old 390 px AMOLED menu](screenshots/more-before-390.png) | ![New 390 px AMOLED menu](screenshots/more-after-390.png) |

### More on desktop

![Previous menu in Pearl at 1366 px](screenshots/more-before-1366.png)

![Revised menu in Pearl at 1366 px](screenshots/more-after-1366.png)

These are cropped headless Brave captures with a demo vehicle, not physical phone screenshots.

## Before updating

On the existing release, choose **More → Settings → Personal data → Prepare backup**. Check that you saved the JSON somewhere private outside the app. Never uninstall or clear storage to update. The debug app is separate. Stop if Android offers a fresh installation instead of updating the production app or reports a security problem.

Use the [owner verification steps](ANDROID.md#130-handover) before approving a release. Only the signed APK, matching checksum and signed manifest belong on GitHub. Never publish a debug or unsigned APK. The website and PWA use the [existing Cloudflare Pages process](DEPLOYMENT.md).
