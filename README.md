# Torn Stat Build Tracker

### Introduction
This UI is designed to help keep track of real-time battle stats and target percentages while you are grinding in the gym.

### Dependencies
- [TamperMonkey](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo?hl=en-US)

### Latest version
[Install v0.0.12 for Tampermonkey](https://raw.githubusercontent.com/sLurpiixD/stat-build-tracker/main/stat-build-tracker.user.js)

### Screenshots

#### What to expect
![Gym _ TORN - Brave 2_1_2025 10_30_36 PM](https://github.com/user-attachments/assets/ace5c3eb-2a89-4949-96af-b96f9fb20952)


#### Creating a new build
![Gym _ TORN - Brave 2_1_2025 10_35_57 PM](https://github.com/user-attachments/assets/4324cb45-40ca-42ef-b6a6-3e99ca525bea)


### Features

#### Plan and train

Choose a build and press **Plan training** to fill a quantity. Review the stat and amount, then press the same button again to submit that batch. Rapid double-clicks are ignored. Changed stats, settings, limits or gym details require a fresh review. Leaving the tab cancels the prepared click. There is no automatic next train.

Open **Training settings & session energy** to check the gym, energy and cost. The script uses visible live values where recognized. Enter missing values manually and verify them after switching gyms. Basic mode plans up to ten trains and can use the quantity field maximum when energy or cost is missing.

The **30/38/27/5** build always protects the Isoyama and Frontline ratios you already meet. Other builds can opt in. Enter estimated points per train for each available target stat when prompted. The planner uses unrounded stats, limits batches and tries other eligible stats. Actual gains vary, so check estimates near a cutoff. Protection does not unlock gyms or enforce progression prerequisites.

#### Session energy planner

Enable **Use session budget** for 100E, 150E or 400E. Choose a strategy.

- **Balanced** uses your build and shortfalls with a modest preference for higher gains.
- **Build Priority** uses build weights and shortfalls alone for allocation.
- **Gain Priority** favors the highest estimated gain while spreading trains where possible.

The split is an estimate. Review each new batch after stats change. A gain in the selected stat confirms a submitted batch. When live energy and cost are available, the energy drop must also match. If confirmation is ambiguous or the page reloads mid-attempt, check Torn's result before choosing **Confirmed successful** or **Did not train**. Only guided batches count toward the session. Use **New session** to reset usage.

#### Happy-jump reminder
The recommended stat gets a regular-training reminder at 400,000 base points by default. Choose 800,000 for eDVD jumps with the 10-star Adult Novelties perk, or turn the reminder off. These are approximate community guidelines. Your browser remembers the setting.

#### Guided training

The training lock starts enabled after planning and stays active across stat updates. It blocks other stat buttons and mismatched quantities. Turn it off to train manually. While awaiting a result, the tracker blocks additional recognized training actions.

#### Stats display
- Provides current stats right on the gym page.
- Provides relative percent contribution per stat.
- Provides target stat percentage based on your selected build.
- Provides common builds from the Torn forums as defaults.
- Allows you to create your own custom stat builds to track against.
 
#### Storage
Local storage remembers build choices, custom builds, the lock and reminder preference. Session storage keeps planner inputs, confirmed usage and unresolved attempts across reloads in this tab. Prepared clicks are never restored.

#### Tests

Run `node tests/tracker.cjs` for planner checks and simulated gym interactions. No dependencies or game account are required.
 
#### Support
Only tested on Chrome, Edge, and Brave thus far (desktop variants) on a 4k monitor.
For Edge users, make sure that you have [enabled Developer Mode](https://www.tampermonkey.net/faq.php#Q209).
 

### Bugs:
Report issues [here](https://github.com/sLurpiixD/stat-build-tracker/issues).
