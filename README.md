# Torn Stat Build Tracker

A Tampermonkey userscript by [sLurpiixD](https://github.com/sLurpiixD) that compares your battle stats with your target build and fills the recommended training quantity in [Torn’s gym](https://www.torn.com/gym.php).

**[Install or update the userscript](https://raw.githubusercontent.com/sLurpiixD/stat-build-tracker/main/stat-build-tracker.user.js)** · [View source](stat-build-tracker.user.js) · [Report a bug](https://github.com/sLurpiixD/stat-build-tracker/issues)

## Get started

1. Install [Tampermonkey](https://www.tampermonkey.net/), open the install link above and confirm the installation.
2. Open or reload the gym. Choose a preset or create a custom build using percentages that add up to 100.
3. Press **Plan training**. Check the recommended stat, quantity and energy cost.
4. If **Swap to …** appears, press it once to activate the named gym. Wait for the new stat, quantity and energy cost. Otherwise go straight to Train.
5. Press **Train** to submit only the displayed batch. Repeat after each batch or refill.

### Gym switching (0.0.24)

Keep Torn’s gym list visible while planning. The tracker compares gym dots for the recommended stat among affordable gyms with a visible, uniquely identified **Activate** button. It keeps the current gym on ties. Activate alone does not establish membership. The tracker also needs an ownership marker or a gym it has seen active on this page. If membership is unclear, switch manually once with the tracker open. Reloading or changing the key clears this visit history. Locked gyms and purchase prompts are excluded. It can also suggest a gym for a larger shortfall that the active gym cannot train. Unlocking or buying memberships stays manual. A hidden gym or an unrecognized control cannot be compared. Without verified energy and an identified active gym, planning stays in the current gym.

If the current gym is too expensive, the tracker checks cheaper gyms even at your exact target. Build safeguards still apply. Conflicting active gym indicators block the plan.

Swap forwards one click to Torn. Once the new gym appears, the tracker recalculates the quantity, using a new energy and gym API reading if connected. When only the API identifies the gym, the tracker makes one verification read after a short delay. The training lock covers this check. If activation cannot be verified, check the gym and plan again. No automatic retries or training.

Each batch needs your confirmation. The tracker never queues or retries training. If the result is uncertain, check your stats in Torn before planning again.

## Reading the planner

The comparison table shows current and target shares. **Gap (pp)** is the current share minus the target in percentage points. A negative gap means the stat is below target. On wider screens, the green bar shows current share and the white marker indicates the target.

Open **Specialist gyms** to compare your current and target ratios across six gyms. Each shortfall assumes the other stats stay fixed. Training can affect several ratios at once. A passing ratio still requires the listed unlock and membership. The panel is informational and leaves planning and confirmation unchanged.

Open **Settings** for the training lock, skip preference, happy-jump reminder and API connection. **Job points** opens the separate company gain preview.

## Training simulator (0.0.22)

Expand **Training simulator** in the gym. Select a trainable stat, enter a session budget and compare normal and elevated starting happiness. The model uses the detected gym, Steadfast or observed bonus, whole trains, increasing stats and an average 0.5 happiness loss per E. It assumes all energy goes to that stat before a happy reset. Inputs never submit a train or modify your plan. Each estimate shows the multiplier and bonus source. The simulator retains the last successful Steadfast reading in memory for the current page session, even after the energy check expires. Cached bonuses show their age and may be stale; press Plan training to refresh them. A successful read without recognized bonuses, changing or disconnecting the key, disabling or enabling Read Steadfast, or reloading clears that cached bonus. Manual bonuses are used when API bonuses are unavailable. The simulator may also use the last detected API gym when the page gym identity still matches. Training confirmation still requires the original fresh energy check.

For an unlock estimate, use your highest unlocked standard gym and enter current progress, average gym E per day and any extra gym XP percentage. The [Gym wiki](https://wiki.torn.com/wiki/Gym) lists approximate requirements. The estimate excludes membership fees.

Under **Prices per item**, enter dollar prices or press **Fill from Torn market values** to replace them with public item values from Torn. These are reference values, not current listings. Prices remain editable. Set your [can bonus](https://wiki.torn.com/wiki/Energy_Drink) explicitly (default 0%). Ranking uses cost per E and marginal gain per million dollars, accounting for all energy and all spending. Daily totals assume twelve cans or four full 150E coupons. No special events, books or job cooldown changes are modeled.

Add the matching [stat enhancer](https://wiki.torn.com/wiki/Stat_Enhancer) price to estimate when 1% of that stat costs less via the enhancer than via the cheapest entered booster. This compares marginal gains at normal happiness, ignores cooldown tradeoffs, and extrapolates the approximate post-50M curve. It is not a purchase recommendation.

## Custom builds

Select **Add build** and use a unique name and percentages from 0 to 100 with up to two decimal places. Select a saved build and press **Delete custom build** beside **Add build** to remove it. Confirming cancels any prepared batch and selects Balanced. Presets cannot be deleted. Version 0.0.17 corrects the 24.68% component of the four Baldr presets to 24.70% so each totals 100%.

## How recommendations work

Version 0.0.20 estimates the energy each stat needs to reach your chosen proportions. It projects a common total large enough to retain the leading stat, divides each remaining gap by the current gain per energy, and balances the next batch against energy already verified today. The split changes as gains, gym, happiness, company rewards and available energy change. There is no fixed daily budget to enter.

The **Current plan** line previews the available energy in STR / DEF / SPD / DEX order. Only the displayed batch is submitted on confirmation. **Today (TCT)** counts tracker batches with one matching stat increase and an exact visible energy drop in the same gym. It survives reloads and resets at midnight UTC. Unverified results, direct clicks on the gym’s native Train buttons and job rewards do not add to the counter. Actual stat changes still inform the next plan. This browser-local counter is shared across builds. Use one gym tab for accurate tracking.

### Steadfast

Under **Settings**, enable **Read Steadfast** to include perks in the next normal API request. Existing connections keep their previous scope until enabled. Alternatively enter four manual bonuses such as `5/15/10/0` in STR / DEF / SPD / DEX order. Recognized API faction bonuses take precedence. Verify the displayed values and disable automatic detection to override them.

During catch-up, the planner selects an under-target stat first whenever one can be trained safely. Higher Steadfast gives a stat earlier priority among eligible choices. During elevated happiness the planner also favors stats that gain more proportionally from the jump. These preferences are bounded so they cannot continually outrank a large energy deficit. A stronger bonus can mean fewer total trains to reach the same target. Verified gain estimates already include bonuses and are never multiplied by Steadfast twice.

The tracker uses [gym ratings and the gain formula](https://wiki.torn.com/wiki/Gym), then adjusts its estimates only when the observed stat gain coincides with the expected energy drop. Conflicting API and page readings block a plan. A gym change invalidates a pending request.

The planner projects gains one train at a time. During catch-up it stops adding trains when a stat reaches its target. When every share is within 0.10 percentage points, the planner allows that same tolerance inside a batch to avoid repeated single trains. A single train can still overshoot. Above 50M it uses an approximate curve fitted to the wiki’s monthly growth examples. For stat value `s`, the model uses `50M + 0.26 × (s − 50M) / ln(s)` as the effective stat. This is a community-data estimate. Bonuses and variation in actual gains can affect recommendations.

- **Specialist gyms** — For targets that satisfy both Isoyama and Frontline ratios, such as 30% STR, 38% DEF, 27% SPD and 5% DEX, the planner checks each ratio you currently meet. It can reduce a batch or suggest another stat. Estimates cannot guarantee continued access.
- **Training lock** — Blocks other stat buttons while a recommendation is active. Turn it off to train manually.
- **Happy-jump reminder** — Uses a per-stat guideline of 400,000 by default. Choose 800,000 for eDVD jumps with the 10-star Adult Novelties perk, or turn it off.

## Job points

Open **Job points · preview stat gains** under your stats. Select a company special and enter your available JP. The planner uses your selected build and current base stats. The 29/37/27/7 preset is available alongside 30/38/27/5.

- Mining Corporation, Furniture Store, Fitness Center and Logistics Management use the [wiki's approximate 4.5 E per point](https://wiki.torn.com/wiki/Battle_Stats). The fallback is a gym-model estimate at 5,000 happiness without bonuses, not a verified company formula. Unknown gyms, unsupported stats, current or projected values above 50M and custom rewards need an observed rate. Divide the actual stat increase by JP spent. Recheck after small batches or changing gyms.
- Auto guards both ratios for builds that meet both [specialist thresholds](https://wiki.torn.com/wiki/Gym). You can force both checks or choose target only. The ratio limit preserves passing checks and avoids widening an existing shortfall. The suggestion also stops at the target share, accounts for the new total and reserves 10% of the limiting gain by default. The reserve is adjustable. Check company stars and gym unlocks in Torn.
- The [Television Network Press Pass](https://wiki.torn.com/wiki/Press_Pass) preview shows each possible stat outcome for one pass. A stat reward is not guaranteed.
- Previews never spend points, change a training batch or request API data. Changing source or stat clears the balance and rate. After redeeming manually, refresh the gym and update your balance.
- Enable **Skip stats above target when planning** to exclude currently overweight stats from the next gym plan. This preference persists across builds. Turn it off to allow those stats again.

## Optional Torn API

For automatic energy, happiness and gym detection, open **Settings** and select **Connect Torn API**, review the disclosure and choose **Enter API key**. Use a dedicated [Minimal Access key](https://www.torn.com/preferences.php#tab=api). Without a key, the tracker relies on visible gym data and may suggest smaller batches.

| Topic | What the tracker does |
| --- | --- |
| Access and purpose | Requests your own `bars` and `gym` and, only when enabled, `perks` for faction gym bonuses from Torn API v2 when connecting, planning or verifying a requested swap. The optional price button requests public item values from Torn v2 `torn/items`. No background polling. |
| Key storage | Saves the key in Tampermonkey and sends it only to `api.torn.com`. Disconnect to delete the saved key. Revoke it in Torn to disable it everywhere. |
| Data sharing | No data goes to the developer or third parties. |
| Local storage | Remembers builds, the selected build, the training lock, reminder and Steadfast preferences, optional manual bonuses and one day of verified energy totals. |
| Temporary data | Training readings expire after 15 seconds. The simulator keeps the last verified gym identity and Steadfast values in memory as labeled estimates until reload or clearing the API connection or perk setting. Price inputs last until the panel is removed. Estimates and pending actions stay in memory until reload. |

## Troubleshooting

- **The button returns to Plan training.** Review the new plan if the reading expired, the gym changed or you switched tabs.
- **An old interface still appears.** Keep one copy of **Torn Battle Stat Builds** enabled in Tampermonkey. Use the install link above and reload the gym.
- **Reporting an issue.** Include the userscript version, browser, gym and steps to reproduce. Remove API keys and private account details from screenshots.

## Development

The installable script is the source. No build step or package installation is required. Run these checks from the repository root with Node.js.

```sh
node --check stat-build-tracker.user.js
node tests/tracker.cjs
```

The [tests](tests/tracker.cjs) simulate the gym and API without a Torn account. Keep the userscript filename and its update URLs stable for existing installations.

### Refresh gym data

The script bundles gym data from `torn-knowledge/data/gyms.json` based on the [Gym wiki](https://wiki.torn.com/wiki/Gym). There is no runtime download. Jail Gym remains a local fallback. To compare against a local copy of the shared file run `node tools/sync-gyms.cjs ../torn-knowledge/data/gyms.json`. Append `--write` to refresh, review the diff and run both checks above. Review changes to specialist rules manually before release.

## Credits and license

[sLurpiixD](https://github.com/sLurpiixD) develops and maintains this fork, including training recommendations, quantity selection, specialist gym checks, API integration and tests. [kernel_panic (3572165)](https://github.com/kernel-panic-torn/stat-build-tracker) created the original tracker.

The [original v0.0.0 and v0.0.1 snapshots](https://github.com/sLurpiixD/stat-build-tracker/tree/f36ff37ce3669038c81e805288f49d2348b6af4e/versions) remain available in Git history. This modified version is distributed under the [GNU GPL v3](LICENSE) without warranty.
