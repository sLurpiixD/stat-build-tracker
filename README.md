# Torn Stat Build Tracker

**Developed and maintained by [sLurpiixD](https://github.com/sLurpiixD).** This fork adds training recommendations, automatic quantity selection, specialist gym checks, optional Torn API integration and regression tests.

The [original tracker](https://github.com/kernel-panic-torn/stat-build-tracker) was created by kernel_panic [3572165]. This modified version was updated on 2026-12-17 and retains the [GNU GPL v3 license](LICENSE). It is distributed without warranty.

### Dependencies
- [TamperMonkey](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo?hl=en-US)

### Latest version
[Install v0.0.15 for Tampermonkey](https://raw.githubusercontent.com/sLurpiixD/stat-build-tracker/main/stat-build-tracker.user.js)

### Screenshots

#### What to expect
![Gym _ TORN - Brave 2_1_2025 10_30_36 PM](https://github.com/user-attachments/assets/ace5c3eb-2a89-4949-96af-b96f9fb20952)


#### Creating a new build
![Gym _ TORN - Brave 2_1_2025 10_35_57 PM](https://github.com/user-attachments/assets/4324cb45-40ca-42ef-b6a6-3e99ca525bea)


### Features

#### Plan and train

Choose your build. Press **Plan training** to select the stat and fill its quantity. Review the label and press **Train [stat] ×[quantity]** on that same button. Each batch requires your own confirmation. The next plan uses your current energy, including refills. There is no session to start or reset.

The planner combines percentage shortfalls with estimated gains. For builds targeting both specialist ratios, including 30/38/27/5, it checks each currently satisfied cutoff and tries a smaller batch or another eligible stat if needed. Estimates use the [Torn Wiki gym model and gym ratings](https://wiki.torn.com/wiki/Gym), happiness and base stats. The script adjusts for observed gains within the page. Bonuses, randomness, happy jumps and very high stats can affect accuracy. A safety margin reduces cutoff risk but cannot guarantee eligibility.

#### Optional Torn API

For automatic gym, energy and happiness detection, use **Connect Torn API** once with a dedicated [Minimal Access key](https://www.torn.com/preferences.php#tab=api). Review the disclosure table and choose **Enter API key**. Existing keys are reused. Each plan requests your own bars and gym together from Torn API v2. There is no polling. Check that the detected gym is correct. With no API key, the planner uses visible gym data and conservative fallback estimates, which can limit the batch.

The key stays in Tampermonkey storage and goes only to api.torn.com. No data is shared with third parties or sold. Disconnect to remove the stored key. Revoke it in Torn to disable it everywhere. Live readings expire after 15 seconds. Stale plans, changed limits and tab switches require a fresh review. If an attempt cannot be confirmed within 15 seconds, check the result in Torn before planning again. The tracker never retries a train by itself.

#### Happy-jump reminder
The recommended stat gets a regular-training reminder at 400,000 base points by default. Choose 800,000 for eDVD jumps with the 10-star Adult Novelties perk, or turn the reminder off. These are approximate community guidelines. Your browser remembers the setting.

#### Guided training

The optional lock blocks other stat buttons while a recommendation is active. While awaiting a result, the tracker blocks additional recognized training actions.

#### Stats display
- Provides current stats right on the gym page.
- Provides relative percent contribution per stat.
- Provides target stat percentage based on your selected build.
- Provides common builds from the Torn forums as defaults.
- Allows you to create your own custom stat builds to track against.
 
#### Storage
Local storage remembers build choices, custom builds, the lock and reminder preference. Estimates, observed modifiers and pending actions stay in memory until the page reloads. Prepared clicks are never restored.

#### Tests

Run `node tests/tracker.cjs` for planner checks, simulated gym interactions and mocked API responses. No dependencies or game account are required.
 
#### Support
Only tested on Chrome, Edge, and Brave thus far (desktop variants) on a 4k monitor.
For Edge users, make sure that you have [enabled Developer Mode](https://www.tampermonkey.net/faq.php#Q209).
 

### Bugs
Report issues [here](https://github.com/sLurpiixD/stat-build-tracker/issues).
