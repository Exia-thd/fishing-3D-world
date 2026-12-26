# Core fishing loop: cast, lure, bite, fight, landing

Conventions used in this file:
- **Cited Findings** = facts or opinions from an external source. Each is tagged by type: `(dev)` developer statement, `(manual)`, `(guide)`, `(wiki)`, `(critic)`, `(player)`, `(academic)`.
- **[S]** = only the search-result excerpt was seen, because the page blocked fetching (403/402) or was not opened. Treat as lower confidence and do not present as a direct quotation. Where a search returned several pages at once (the Steam threads, Game8, GameSkinny and the near-miss papers), the link is the most likely match and was not confirmed. Untagged = page fetched, but mostly read through an extraction tool, so check wording before quoting verbatim. The DiGRA paper and the Sega manual were read as raw text.
- **[CODE]** = read directly in the project source on 2026-12-26 (read-only).
- **Inferences** = my own reasoning. All numbers there are starting points for playtesting, not sourced values.

## 1. How do the reference games handle lure, visible fish, bite and fight, and what is loved or called boring?

### Takeaway
The best-regarded designs let the player see a fish, move the lure to provoke it, then fight something that changes state. The most common complaint is a fight in which rod position does not matter or which never changes over hours of play.

### Cited Findings

**Sega Bass Fishing (Dreamcast)**
- Before casting, the player moves a landing indicator. "You can often see the shadows of the bass swimming beneath the surface, so use this movement to help you decide where to cast." (manual) — [Sega manual](https://archive.org/download/SEGADreamcastManuals_201812/Sega%20Bass%20Fishing%20%28USA%29_text.pdf)
- The lure is worked with two simultaneous inputs: reel with a trigger, move the rod with the stick. A dedicated Lure Action screen appears after the cast. (manual) — [Sega manual](https://archive.org/download/SEGADreamcastManuals_201812/Sega%20Bass%20Fishing%20%28USA%29_text.pdf)
- Lures have water depth and a difficulty rating. Harder lures are "more difficult" to control, "but your chances of catching a big fish are greater." This is an explicit skill-for-reward trade. (manual) — [Sega manual](https://archive.org/download/SEGADreamcastManuals_201812/Sega%20Bass%20Fishing%20%28USA%29_text.pdf)
- Fight: stop reeling when the tension gauge turns red, and move the rod "in the opposite direction from which the bass is pulling." Excess tension makes the rod uncontrollable and shows a "!" command; ignoring it breaks the line. (manual) — [Sega manual](https://archive.org/download/SEGADreamcastManuals_201812/Sega%20Bass%20Fishing%20%28USA%29_text.pdf)
- Arcade mode is a race against a timer: a hook gives a "Hit Bonus" of time and a landed fish adds time according to weight. (manual) — [Sega manual](https://archive.org/download/SEGADreamcastManuals_201812/Sega%20Bass%20Fishing%20%28USA%29_text.pdf)

**Zelda: Ocarina of Time and Twilight Princess**
- OoT's fishing is classed as a "Visible Threshold Fight" in which bait must be moved carefully to lure the fish; the taxonomy author calls the implementation "magnificent". (critic/designer opinion) — [Game Developer](https://www.gamedeveloper.com/disciplines/taxonomy-of-fishing-mini-games)
- Its designer hand-placed the piles and floating weeds, reused the sword swing for casting, and put the enemy-battle music into the fight to create tension. (dev) — [Iwata Asks](https://www.nintendo.com/en-gb/Iwata-Asks/Iwata-Asks-The-Legend-of-Zelda-Ocarina-of-Time-3D/Vol-3-Original-Development-Staff-Part-2/4-Making-the-Fishing-Game/4-Making-the-Fishing-Game-216424.html)
- In the OoT version covered by a current guide (apparently the Switch 2 remake), left/right moves the lure to attract nearby fish. In the fight you hold the *same* direction the fish swims; it tires, rests a few seconds, then struggles again, usually in its previous direction. (guide) — [Nintendo Everything](https://nintendoeverything.com/zelda-ocarina-of-time-fishing-guide/)
- Twilight Princess: wiggle a few times, pause, wiggle again; "constant wiggling spooks fish." Give slack while the fish leaps. (guide) — [Zelda Central](https://zeldacentral.com/games/twilight-princess/fishing-guide/)
- Twilight Princess lures have distinct jobs: the popper floats and splashes, the spinner flashes from a distance, and the frog lure suits pike and loach. For the Hylian Loach you must let it take the lure before setting the hook. It shows itself by a large ripple near the lily pads, in summer only. Fog and rain make fish harder to see. (guide) — [Zelda Central](https://zeldacentral.com/games/twilight-princess/fishing-guide/)
- The Sinking Lure catches almost everything, but the owner forbids it, confiscates it and ends the trip if she sees it. This is a risk/reward rule built into the fiction. (guide) — [Zelda Central](https://zeldacentral.com/games/twilight-princess/fishing-guide/)

**Final Fantasy XV**
- Fish show as dots on the minimap (blue = rare). Cast just behind the fish and not into the middle of the shoal. Vary reel speed with jolts and taps, and pause to check whether the fish is interested and moving toward you. (guide) — [PSU](https://www.psu.com/news/how-to-fish-in-final-fantasy-xv/)
- Line durability works as the health bar of the attempt: examples are 1,000, 1,500 and 2,000 by line type. Lure type should match the spot: poppers for surface fish, crankbaits near underwater obstructions, minnows in clear water. The author calls the fishing "an absolute blast." (guide/critic) — [Inverse](https://www.inverse.com/article/25236-final-fantasy-xv-fishing-tips-and-tricks-guide)
- Push the stick the *same* way the fish swims, otherwise tension drains durability. A jump has its own prompt, which cancels line damage and also costs the fish stamina. At zero durability you lose both line and lure. [S] (guide) — [GameSkinny](https://www.gameskinny.com/tips/final-fantasy-xv-guide-how-to-fish/); [FFXV Wiki](https://finalfantasyxv.fandom.com/wiki/Fishing)

**Monster Hunter Wilds (Whopper = boss fish)**
- Wiggle the lure to attract it. Once hooked, move the line the way the fish swims. When it stops, reel, and "stop as soon as it starts moving again." On a jump, push toward the jump and pull the trigger to restrain it. (guide) — [Shacknews](https://www.shacknews.com/article/143494/catch-a-whopper-monster-hunter-wilds)
- The jump can go left, up or right, so the leap itself carries the information. [S] (guide) — [Game8](https://game8.co/games/Monster-Hunter-Wilds/archives/503100)
- Rod gestures map to distinct lure actions: quick reel, slow reel and jig. [S] (guide) — [Mobalytics](https://mobalytics.gg/mhw/guides/fishing-guide)

**Red Dead Redemption 2**
- Lures are reeled slowly by hand. Bait is passive, but it can be flicked to attract fish, and flicking too often spooks them. (guide) — [TechRadar](https://www.techradar.com/how-to/red-dead-redemption-2-fishing-guide-from-small-fry-to-deadliest-catch)
- Two-state fight: while the fish struggles, pull the rod in the *opposite* direction; when it tires, raise the rod and reel in short bursts. Controller vibration shows the fish testing the line. (guide) — [TechRadar](https://www.techradar.com/how-to/red-dead-redemption-2-fishing-guide-from-small-fry-to-deadliest-catch)

**Fishing Planet**
- Named retrieves come from mouse rhythm. Stop & Go uses reel and pause. Lift & Drop raises the rod, releases it, then takes up slack. Twitching uses rapid alternating taps. A row of dots shows how accurately the retrieve is performed. (player) — [Steam thread](https://steamcommunity.com/app/380600/discussions/0/1457328846183130272)
- Opinions are split. Some vary retrieves by depth, fish and current, and one mixes them to avoid boredom. Others call twitching and Lift & Drop hard to perform and "pretty useless", and after an update some could barely light two dots. (player, 2017) — [Steam thread](https://steamcommunity.com/app/380600/discussions/0/1457328846183130272)

**Russian Fishing 4**
- An overheating friction brake is shown by a flame icon on the reel and wears faster, so letting the fish run is the cheaper choice. Locking the drag near maximum snaps line or rod on the first hard run. [S] (unofficial guide) — [EarlyGuides tips](https://earlyguides.com/russian-fishing-4/tips); [EarlyGuides beginner](https://earlyguides.com/russian-fishing-4/beginners-guide)

**Call of the Wild: The Angler (the best cautionary case)**
- "The position of the rod makes no difference to the fight"; fighting is "like winding in a bag of wet sand" and "unforgivably dull." The same review praises the cast and the reel animation. (critic) — [TheXboxHub](https://www.thexboxhub.com/?p=144692)
- Difficulty is bimodal: fish are "either impossible to reel in without the best gear, or the fight to land them is so easy it's a non-factor." (critic) — [Shacknews](https://shacknews.com/article/132077/cotw-the-angler-review)
- Landing cuts away when the fish nears the boat, "a lackluster conclusion to any good fight." (critic) — [Shacknews](https://shacknews.com/article/132077/cotw-the-angler-review)
- With correct bait a bite is close to guaranteed, and underwater fish animation looks clunky. (critic) — [Shacknews](https://shacknews.com/article/132077/cotw-the-angler-review)

**Dredge**
- Every minigame is one timed button in a different geometry: Radial (a circling needle), Pendulum, Diamond (growing shapes line up), Ball Catcher (balls reach a bar), Spiral, and Dredging (switch lanes to dodge gaps). (wiki) — [Dredge Wiki](https://dredge.wiki.gg/wiki/Minigames)
- "Fishing should not be frustrating": the fish comes in even with no input, and playing well mainly speeds it up. Time is the scarce resource. (dev) — [Game Developer](https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i-)
- Praise goes to what surrounds the catch: the inventory puzzle, and night-only fish that pull a nervous player out after dark. One monster with no clear counter is called a likely "roadblock." (critic) — [PC Gamer](https://www.pcgamer.com/dredge-review/)
- Criticism: fishing is more or less the same after ten minutes or ten hours. [S] (critic) — [NME](https://www.nme.com/reviews/dredge-review-3418763)

**Dave the Diver**
- The harpoon grew out of an earlier boss gimmick: harpoon an anglerfish and drag it into spikes. The weapon fires quickly but "required a certain level of precision." Side activities exist "to offset a certain level of inevitable repetition of the core gameplay loop." (dev) — [Game Developer](https://gamedeveloper.com/design/dave-the-diver)

**Cast n Chill**
- The player lifts and drops the lure and feels "push and pull." After a while fish can be recognised by sight before they are caught. A dog barks when something good is nearby. Stop reeling on a hard pull and let the fish tire. The verdict was "Best In Its Class." (critic) — [Vice](https://www.vice.com/en/article/cast-n-chill-is-an-idle-and-active-fishing-game-that-has-become-my-new-go-to-when-i-want-to-relax-review/)

**Webfishing**
- The catch is holding the mouse and clicking rapidly. The appeal is described as a social hangout with a fishing veneer. [S] (critic) — [PC Gamer](https://pcgamer.com/games/i-played-a-popular-new-social-fishing-game-on-steam-and-ended-up-blowing-all-my-fish-earnings-on-scratch-off-lotto-tickets)

### Inferences
- Rod direction conventions conflict: Sega and RDR2 use *opposite* (side pressure); FFXV, MH Wilds and the OoT version above use *same* (follow to relieve tension). The game already uses opposite, which matches real side pressure, so keep it. The two could coexist as a choice: opposite = tire it faster at higher tension; same = protect the line but lose ground.
- Webfishing's success is weak evidence for a solo offline game, because its praise is social. Dredge's simplicity is likewise carried by inventory, night and exploration.
- The closest models for this project are OoT/TP (visible fish and lure rhythm), Sega Bass (two-hand lure control and lure difficulty) and MH Wilds (readable boss fish).

### Gaps
- No usable critic text for Sega Bass Fishing was retrieved (GamesRadar truncated), so the notes cover its mechanics, not verified praise.
- Russian Fishing 4 evidence is thin and unofficial. RF4 lure-retrieve names were found only in a thread for a different app, so they are omitted.
- Exact bite windows in milliseconds were not published for any of these games.
- FFXV sources disagree on whether the rod or the reel protects durability. This does not affect the recommendations.

## 2. What turns waiting for a bite into active play?

### Takeaway
Waiting becomes play when the player can see a fish's interest change in response to their own input. Four levers recur: readable fish, lure rhythm with a penalty for overdoing it, casting to a chosen target, and environmental clues.

### Cited Findings
- Fishing has three phases tied to three emotions: approach/serenity, bite/surprise, catch/excitement. Showing the fish lowers surprise but makes it possible to move bait to attract a *specific* fish. (designer) — [Game Developer](https://www.gamedeveloper.com/disciplines/taxonomy-of-fishing-mini-games)
- Size-graded shadows are a "middle-ground": the player makes a partly informed choice and some surprise survives. (academic) — [DiGRA 2023](https://dl.digra.org/index.php/dl/article/download/1911/1910)
- Waiting is "particularly monolithic": nearly all eight games studied reduce it to one reaction test, which is also an accessibility problem. (academic) — [DiGRA 2023](https://dl.digra.org/index.php/dl/article/download/1911/1910)
- Hidden fish plus a click on a wobble (Minecraft) is called "Straightforwardly boring." (designer opinion) — [Game Developer](https://www.gamedeveloper.com/disciplines/taxonomy-of-fishing-mini-games)
- Rhythm with a limit: wiggle, pause, wiggle, and constant wiggling spooks (Twilight Princess) — [Zelda Central](https://zeldacentral.com/games/twilight-princess/fishing-guide/); over-flicking bait spooks fish (RDR2) — [TechRadar](https://www.techradar.com/how-to/red-dead-redemption-2-fishing-guide-from-small-fry-to-deadliest-catch)
- The pause doubles as a *reading* moment: stop and see whether the fish is turning toward the lure (FFXV) — [PSU](https://www.psu.com/news/how-to-fish-in-final-fantasy-xv/)
- An underwater bait camera a few inches from the lure is defended as unrealistic but "just cool and fun"; the harder difficulty disables it (Ultimate Fishing Simulator). (critic) — [PC Gamer](https://pcgamer.com/realism-be-damned-ultimate-fishing-simulators-underwater-camera-is-great)
- Rapala Pro Bass Fishing switches to an underwater view where control becomes a kind of minigame. The reviewer praised that phase but found the game fell flat overall. [S] (critic) — [Push Square](https://www.pushsquare.com/reviews/2010/11/rapala_pro_bass_fishing_ps3)
- World clues replace markers: a large ripple marks the Loach — [Zelda Central](https://zeldacentral.com/games/twilight-princess/fishing-guide/); a dog barks near good fish — [Vice](https://www.vice.com/en/article/cast-n-chill-is-an-idle-and-active-fishing-game-that-has-become-my-new-go-to-when-i-want-to-relax-review/)
- Counter-example: after an Angler update, players complained that fish were too sluggish to go after lures. Visible fish that ignore the lure are worse than no fish. [S] (player) — [Steam thread](https://steamcommunity.com/app/1408610/discussions/0/3463857594049631799)

### Inferences

**What the code shows today [CODE]** (`desktop-playable/src/ecosystem/ecosystem.ts`, `desktop-playable/src/physics/fishingPhysics.ts`)
- The project is closer to the good design than the survey suggests. Fish are real individuals with positions, and once one is chosen it already swims to the lure (`Approach`), nibbles 0–3 times (`Nibble`) and strikes. The game simply never lets the player see or influence this.
- `presentationScore01` cannot reward rhythm. Each twitch adds a flat +0.25, reeling always adds +0.15/s, and pausing up to 4.5 s adds +0.1/s. Spamming right click pins it at 1, so there is no wrong way to work a lure.
- After `Approach` begins, lure handling no longer matters. The fish loses interest only through footsteps, an early strike or a 14 s timeout.

**Proposed "follower" state machine (replaces the hidden dice roll)**

| State | Visible tell | What the player does | Exit |
|---|---|---|---|
| Notice | Fish turns its head, stops cruising | Keep the current action | Wrong lure or depth: turns away |
| Follow | Dark shape trails 1–2 m behind; wake if shallow | Match the species' liked rhythm | Interest rises or decays |
| Inspect | Closes to under 0.5 m, fins flare | Usually pause, or one twitch | Commit, or refuse with a tail flick |
| Commit | Accelerates, mouth opens | Set the hook | Hooked, early or late |
| Refuse | Turns off but stays close for ~10 s | Change rhythm, re-cast past it | Second chance, then wary |

- Interest should be 0..1 *per fish*, driven by the last 3–4 s of lure motion compared with a species preference. Four profiles are enough to start: steady, stop-and-go, bottom hop, surface pop. Repeating the same twitch faster than about 2 per second should lower interest.
- Show interest on the fish's body, not a bar. An optional assist can add a small cue.
- Keep a floor so that a passive player still gets bites, only slower and smaller. This protects the relaxed audience.
- **Refusals are the honest near miss**: the player saw the fish, saw what they did, and gets a second attempt.
- **Casting**: add a landing marker plus 3–5 fish-holding structures per map (weed edge, piles, rock, current seam, shade). Landing past the fish and retrieving through its view is good; landing on its head spooks it. The snag list used in fights can supply some of these spots.
- **Reading water**: `tickSurface` already emits rises near real fish [CODE]. Extend it with birds, fleeing baitfish and bubbles, each pointing to a different species group.
- **Camera**: a small optional lure-cam inset or a held key is safer than a forced cut, because guards must still be watched. That conflict is itself good tension: looking underwater means not watching the shore.

### Gaps
- No controlled study was found comparing visible with hidden fish for player enjoyment. The evidence is expert opinion and reviews.
- Rendering cost of a lure-cam was not measured. A second scene render would strain the budget in the survey, so a full camera switch or a cropped view may be needed.

## 3. How can fights be distinct per species or boss without telling the player which button to press?

### Takeaway
Give each fish family a goal in the world and a visible tell before each move, and let two or more responses work with different costs. Prompts should be a first-time teaching aid that fades out.

### Cited Findings
- Alternating struggle and rest is the shared backbone: RDR2 — [TechRadar](https://www.techradar.com/how-to/red-dead-redemption-2-fishing-guide-from-small-fry-to-deadliest-catch); MH Wilds — [Shacknews](https://www.shacknews.com/article/143494/catch-a-whopper-monster-hunter-wilds); OoT — [Nintendo Everything](https://nintendoeverything.com/zelda-ocarina-of-time-fishing-guide/)
- Boss fish add one extra verb to that backbone: a directional leap that must be matched and restrained — [Shacknews](https://www.shacknews.com/article/143494/catch-a-whopper-monster-hunter-wilds)
- Terrain can be part of the attack: Dave the Diver's harpoon idea came from pulling a boss into spikes. (dev) — [Game Developer](https://gamedeveloper.com/design/dave-the-diver)
- Threats lose power once fully seen: "the longer we could keep things unknown or unpredictable, the better." (dev, Dredge) — [Game Developer](https://www.gamedeveloper.com/production/leveraging-the-unseen-to-turn-players-worst-fears-against-them-in-dredge)
- A threat with no clear counter reads as unfair (the Gale Cliffs monster in Dredge). (critic) — [PC Gamer](https://www.pcgamer.com/dredge-review/)
- Battle music in the fight was a deliberate way to create tension (OoT). (dev) — [Iwata Asks](https://www.nintendo.com/en-gb/Iwata-Asks/Iwata-Asks-The-Legend-of-Zelda-Ocarina-of-Time-3D/Vol-3-Original-Development-Staff-Part-2/4-Making-the-Fishing-Game/4-Making-the-Fishing-Game-216424.html)
- Non-text feedback works: vibration for line stress (RDR2) — [TechRadar](https://www.techradar.com/how-to/red-dead-redemption-2-fishing-guide-from-small-fry-to-deadliest-catch)
- Explicit on-screen commands are not new and not fatal: Sega Bass Fishing used them for tension emergencies — [Sega manual](https://archive.org/download/SEGADreamcastManuals_201812/Sega%20Bass%20Fishing%20%28USA%29_text.pdf)

### Inferences

**What the code shows today [CODE]** (`desktop-playable/src/physics/fightSim.ts`)
- The base is sound: tension, slack, drag, snags with line abrasion, headshakes and jumps already exist.
- Fights feel alike because `nextStage()` picks Run/Struggle/Tired by dice. Archetype changes only run length for `PelagicSprinter`, plus some thrust, depth and headshake values. State changes have no wind-up, so text is the only way to know what is happening.
- Side lean has one right answer, and a missed headshake is a hidden dice roll. Neither offers a decision.

**Design rule: tell → choice → consequence.** Every special move gets a 0.5–0.9 s tell in at least two channels (line angle, rod bend, water surface, sound), then at least two valid answers.

| Archetype | Goal in the world | Tell | Signature move | Valid answers (cost) |
|---|---|---|---|---|
| PelagicSprinter | Empty the spool | Line hums and rises, wake straightens | Two or three long runs, then a sudden turn *toward* the player | Let it run (loses line); raise drag late (line risk); reel fast on the turn or the hook goes slack |
| BottomRoller | Sit and wrap the line | Line goes still and vertical, mud cloud | "Sulks" on the bottom and recovers stamina | Pump steadily (tension); change angle by walking (exposes you to guards) |
| HeadshakeJumper | Throw the hook | Line angle climbs quickly, surface bulges | Leap with headshake | Drop the rod to give slack; or side pressure early to stop the leap |
| Tailwalker | Repeated leaps | Same, with a longer run-up | Chain of 2–4 leaps in changing directions | Rhythm of bow and recover; greedy reeling between leaps gains ground |
| ReefDiver | Reach a hole | Heads for a *visible* rock | Dives in and locks up | Turn it early; if locked, relax the line and wait for it to come out |
| CoverSnagger | Wrap weeds or piles | Zigzags toward cover | Circles a pile, line rubs | Steer around the pile; or force it and take abrasion |

- **Mid-fight arc for large fish**: (1) first run, (2) signature contest, (3) false surrender near the bank, then a last burst when it sees the angler or net. Small fish skip to a 5–10 s fight, so effort scales with value.
- **Boss fish**: 3 phases, 1 signature move, 1 arena feature. Show clues first (snapped line on a pile, a huge wake at dusk, a scar from an earlier lure), and remember failed attempts, e.g. your old lure still in its jaw.
- **Replace commands with coaching**: show a text hint the first 2–3 times a move is met, then only if the player fails it twice. Keep a permanent-hints setting for accessibility.
- **Make the fish visible**: raise the camera slightly and frame angler and fish together, with roll or a push-in on runs. The survey notes the camera never changes and the fish is not seen during fights, which hides every tell above. This is a prerequisite, not polish.
- **Stealth tie-in (this game's unique angle)**: splashes and drag scream make noise. Loose drag is safe for the line but loud and slow; tight drag is quiet and quick but risks a break. A guard approaching mid-fight then becomes a real decision: cut, hide low with a tight line, or gamble.
- **Landing**: keep it in-engine with no cut, with a short manual finish (lift or net timed to the fish's roll).

### Gaps
- No developer source was found explaining how MH Wilds or RDR2 authored per-species fight behaviour. The table is my design, not a documented practice.

## 4. What do design articles, taxonomies and talks say about tension, risk/reward, near misses and skill expression?

### Takeaway
There is one useful practitioner taxonomy, one academic framework and good Dredge interviews, but I found no GDC talk on fishing mechanics. Risk works best when it surrounds the catch, and near misses motivate mainly when the player feels in control.

### Cited Findings
- Catch types are automatic, button mashing or "threshold fight" (managing line tension). A minigame can target one or two of the three emotions; a full fishing game should deliver all three. (designer) — [Game Developer](https://www.gamedeveloper.com/disciplines/taxonomy-of-fishing-mini-games)
- The DiGRA framework covers access, casting, waiting, reeling and motivation. It finds reeling "repetitive in all cases observed", judges that most players would find a fishing minigame repetitive after "a few dozen times", and suggests making reeling skippable after repeated success. It explicitly excludes dedicated fishing games from its sample. (academic opinion; no player testing) — [DiGRA 2023](https://dl.digra.org/index.php/dl/article/download/1911/1910)
- Extrinsic rewards bring players in, but the author expects many to stop once the reward is earned. This is stated as a hypothesis needing research. (academic) — [DiGRA 2023](https://dl.digra.org/index.php/dl/article/download/1911/1910)
- Dredge moved the risk out of the minigame and into time: longer trips use more daylight and raise the chance of being caught out at night. (dev) — [Game Developer](https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i-)
- Contrast is the tool: calm days lower the player's guard, so they stay out "a little bit longer than expected." (dev) — [Game Developer](https://www.gamedeveloper.com/production/leveraging-the-unseen-to-turn-players-worst-fears-against-them-in-dredge)
- Skill-for-reward by equipment: harder lures give better odds of big fish (Sega) — [Sega manual](https://archive.org/download/SEGADreamcastManuals_201812/Sega%20Bass%20Fishing%20%28USA%29_text.pdf)
- Near misses, slot-machine setting: rated unpleasant but motivating when the participant had personal control over the wager (Clark et al. 2009, as reported by a later paper). [S] (academic) — [J. Gambling Studies](https://link.springer.com/article/10.1007/s10899-016-9633-7)
- Near misses in Candy Crush were the most frustrating outcome and also produced the strongest urge to continue. [S] (academic) — [J. Gambling Studies](https://link.springer.com/article/10.1007/s10899-016-9633-7)
- Near misses in a cycling video game gave a less positive picture: players were more bored and less excited than after a clear win. [S] (academic) — [Finserås et al. 2019](https://link.springer.com/article/10.1007/s11469-019-00070-9)

### Inferences
- Use near misses as *information*, not manipulation: show what escaped (silhouette, size estimate), say why in one line ("line rubbed on the pile"), and leave the fish in the area. Do not fake close calls.
- The strongest risk/reward for this game is staying longer. Unsold fish at risk + rising guard attention + better fish at dusk or in restricted spots gives a push-your-luck loop without changing the fight at all.
- Skill should show in at least three places: cast placement, rhythm, and fight tactics. Rewards for skill can be size, condition (price) or stealth, so that beginners still catch something.
- Offer a separate setting to relax timing, following Dredge's precedent.

### Gaps
- No GDC talk on fishing mechanics was found. The Vlambeer talk on Ridiculous Fishing is about cloning, not design. A dedicated GDC Vault search was not done.
- A Kotaku feature with developer comments on fishing minigames and an AV Club critique were blocked (403), and a critical PC Gamer opinion piece was truncated. They may hold useful quotes: [Kotaku](https://kotaku.com/stardew-valley-destiny-2-fishing-minigames-2000723185), [AV Club](https://www.avclub.com/why-are-all-the-fishing-mini-games-trying-to-kill), [PC Gamer](https://pcgamer.com/games/life-sim/fishing-minigames-are-the-worst-and-im-not-afraid-to-say-it).

## 5. What failure patterns make fishing tedious, and which ones does this game have?

### Takeaway
The survey shows the game has most of the documented failure patterns, but its simulation already holds much of what is needed to fix them. The main gap is visibility and player influence, not physics.

### Cited Findings
- Passive wait plus a single reaction test — [DiGRA 2023](https://dl.digra.org/index.php/dl/article/download/1911/1910); [Game Developer](https://www.gamedeveloper.com/disciplines/taxonomy-of-fishing-mini-games)
- Rod input that does not matter (The Angler) — [TheXboxHub](https://www.thexboxhub.com/?p=144692)
- Gear decides the result, so fights are impossible or trivial (The Angler) — [Shacknews](https://shacknews.com/article/132077/cotw-the-angler-review)
- The same interaction from hour one to hour ten (Dredge) [S] — [NME](https://www.nme.com/reviews/dredge-review-3418763)
- An abrupt landing that wastes the climax (The Angler) — [Shacknews](https://shacknews.com/article/132077/cotw-the-angler-review)
- Opaque or unreliable technique detection (Fishing Planet) (player) — [Steam thread](https://steamcommunity.com/app/380600/discussions/0/1457328846183130272)
- One mistake wiping most progress, as players said of Dredge's dredging minigame; others found it easy [S] (player) — [Steam thread](https://steamcommunity.com/app/1562430/discussions/0/5440953210428359132)
- Early difficulty that is only fun after upgrades (Stardew Valley: "not very fun until you get better tools") (designer opinion) — [Game Developer](https://www.gamedeveloper.com/disciplines/taxonomy-of-fishing-mini-games)

### Inferences

**Mapping to the survey** (effort is a rough relative estimate: S/M/L)

| Weakness in the survey | Proven reference | Change | Effort | Priority |
|---|---|---|---|---|
| Fish not seen during lure work | OoT, FFXV, Cast n Chill | Show followers near the lure; turn, follow, refuse animations | M | 1 |
| `presentationScore01` hidden and spammable | Twilight Princess, RDR2, Fishing Planet | Per-fish interest from rhythm; overworking spooks | M | 1 |
| Camera static, fish unseen in the fight | Sega, MH Wilds | Two-subject fight camera | M | 1 |
| UI says which key to press | RDR2 non-text cues | Tells in line, rod, water and sound; hints fade out | S–M | 1 |
| Three states picked at random, archetypes alike | MH Wilds, RDR2 | Goal, tell and signature move per archetype | M–L | 2 |
| No aiming, no reward for accuracy | Sega indicator, FFXV | Landing marker, structure spots, spook radius | S–M | 2 |
| No boss fish | MH Wilds, TP Loach | 1 pilot boss, then one per region if it works | L | 3 |
| Nothing at stake in staying | Dredge, TP Sinking Lure | Dusk and restricted-area fish, risk grows with the unsold bag | M | 2 |
| Landing is a menu choice | The Angler as counter-example | Manual last lift, no cut | S | 3 |
| 262 species, few behaviours | Dredge repetition | Author 6–7 archetypes × 4 lure rhythms well, not 262 variants | – | rule |

**Suggested order**
1. *Vertical slice on one map, 3 species*: visible followers + rhythm + fight camera + tells. Test this before touching the other maps.
2. *Archetype signatures* and cast targeting.
3. *Stakes*: dusk and restricted fish, noise in the fight, one boss.

**Cheap playtest checks**
- With all text hidden, can a new player say what the fish is about to do?
- Can they explain why a fish refused or escaped?
- Does spamming right click now do *worse* than a deliberate rhythm?
- Can they tell two archetypes apart by feel alone?

**What not to copy**
- Webfishing's click mashing and Minecraft-style waiting: weak without social play or another core loop.
- A full RF4/Fishing Planet tackle simulation: deep, but its cost in learning and grind does not suit a stealth-fishing game by a small team.
- Dredge's abstract dials: they would discard the 3D line physics that already exists.

### Gaps
- Effort sizes come from reading parts of three source files, not a full technical estimate.
- Whether existing fish animations can show turn, flare and refuse clearly was not checked.
- Water clarity and daytime haze (see the survey) may hide followers. This depends on the visuals work and should be tested in the slice first.
