# Torn Stat Build Tracker

### Introduction
This UI is designed to help keep track of real-time battle stats and target percentages while you are grinding in the gym.

### Dependencies
- [TamperMonkey](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo?hl=en-US)

### Latest version
[Install v0.0.11 for Tampermonkey](https://raw.githubusercontent.com/sLurpiixD/stat-build-tracker/main/stat-build-tracker.user.js)

### Screenshots

#### What to expect
![Gym _ TORN - Brave 2_1_2025 10_30_36 PM](https://github.com/user-attachments/assets/ace5c3eb-2a89-4949-96af-b96f9fb20952)


#### Creating a new build
![Gym _ TORN - Brave 2_1_2025 10_35_57 PM](https://github.com/user-attachments/assets/4324cb45-40ca-42ef-b6a6-3e99ca525bea)


### Features

#### Session energy planner
Open the optional planner to split a 100E, 150E or 400E budget. Enter your available energy, current gym cost and estimated points gained per single train for each available target stat. The highest-gain stat gets priority, and build shortfalls guide the batch order. Click **Plan training** to fill the recommended quantity, press the same button again to train, then record the actual successful batch. Session counters reset on page reload. The Isoyama + Frontline preset also checks projected batches against both specialist stat thresholds.

#### Happy-jump reminder
The recommended stat gets a regular-training reminder at 400,000 base points by default. Choose 800,000 for eDVD jumps with the 10-star Adult Novelties perk, or turn the reminder off. These are approximate community guidelines. Your browser remembers the setting.

#### Plan training
Choose a build and click **Plan training**. The tracker picks the stat, fills its gym quantity and relabels the same button with the stat and count. Press it again to train that batch. If the recommendation or quantity changed, the click prepares the current batch for your review. Basic batches use a ten-train window, capped by the field maximum when available. Enable the session planner to use your energy budget and gain estimates.

#### Guided training
The panel highlights the available stat furthest below its target in percentage points. The training lock starts enabled and blocks the other stat buttons. Uncheck **Lock other Train buttons** to train freely. Your choice is saved in this browser.

#### Stats display
- Provides current stats right on the gym page.
- Provides relative percent contribution per stat.
- Provides target stat percentage based on your selected build.
- Provides common builds from the Torn forums as defaults.
- Allows you to create your own custom stat builds to track against.
 
#### Storage
The only data that is stored (via local storage) is your current build selection as well as your custom builds.
 
#### Support
Only tested on Chrome, Edge, and Brave thus far (desktop variants) on a 4k monitor.
For Edge users, make sure that you have [enabled Developer Mode](https://www.tampermonkey.net/faq.php#Q209).
 

### Bugs:
None reported, but feel free to submit any you observe [here](https://github.com/kernel-panic-torn/stat-build-tracker/issues).
