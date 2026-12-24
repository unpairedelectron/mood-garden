# Mood Garden — mobile game

Plant a forest from how you feel, walk through it, build a hut in it, and see it from any angle. Built for
phones: left stick to walk, drag to look, pinch to rise above the trees, twist two fingers to turn the view.

## How it plays

0. **Choose who you are.** Nine people to walk as, each with a name, and nine more once you have found the page they left behind. You see them from behind as you walk, or switch to
   their eyes in Settings. Change any time from the menu.
0. **The first evening.** You arrive at dusk with a fire between the trees and someone beside it. You sit, talk a little,
   plant one thing, sit again and say goodnight (`src/evening.ts`). Everything else in the game stays out of sight until then.
1. **Tap Plant** and kneel. Rub the earth open, choose a seed for how you feel, tell it a few words if you like, push the
   earth back, press it down and give it water (`src/ritual.ts`). "Do it for me" does the handwork for anyone who would rather watch.

   | Feeling | Tree | Through the year |
   | --- | --- | --- |
   | Joy | Golden oak | turns gold in autumn |
   | Calm | Shade tree | turns deep orange |
   | Love | Jacaranda | flowers violet in spring |
   | Hope | Fir | evergreen |
   | Courage | Tall pine | evergreen |
   | Sorrow | Old olive | keeps most of its leaves |

2. **It grows in real days**, whether you are there or not: out of the ground in a minute, taller than you in a day, full grown
   in about a week (`src/growing.ts`). Watering helps it along by six hours, once every five.
   After a night away the forest shows you round: one tree grows in front of you, with the words you left it. On the
   seventh, thirtieth and hundredth day, and after a year, it is the one you planted then. Words left with sorrow are never
   brought up; they are there if you go and look.
3. **The forest fills itself in.** Ferns, shrubs, flowers and leaf litter gather round each tree. Where you
   walk often, a path wears into the grass.
4. **Wildlife moves in** when the forest suits it. A tree counts once it is a young tree, a day and a half old:

   | Creature | Arrives when |
   | --- | --- |
   | Butterflies | two trees stand, or one that flowers |
   | Bees | a jacaranda or old olive is grown |
   | Crickets, fireflies | two and three trees are grown (after dark) |
   | Songbirds | four trees are grown; they scatter if you walk at them |
   | Dragonflies | two trees are grown near the pond |
   | A passing flock | six trees of three kinds are grown |
   | Spotted deer | eight trees are grown; stand still and they come closer |
   | A fox | ten trees are grown (dusk to dawn) |
   | The stag | fourteen trees are grown, three of them conifers |

5. **The world keeps moving.** The day drifts from your real time at an hour a minute (or follows your clock),
   weather passes through (clear, breeze, mist, rain), and spring, summer and autumn follow the calendar. There is no snow.
6. **Look at it from anywhere.** The camera button offers Eyes (walking), Behind, Side, Sky and Top, plus Circle, which
   drifts slowly round. All of them work in photo mode too.
7. **Settle in.** Nine levels, from Newcomer to Heart of the Forest, each needing some time in the forest and a few small
   deeds (`src/levels.ts`). A lantern and a blanket can be put out at once, a campfire and a tent after about four minutes, a cabin after about 25, and
   the last level takes about four hours. Forests from before levels keep everything they could already build.
   In a cabin you can sit on the sofa or the floor, lie on the rug, sleep till morning or play music. A tent or a blanket
   does for a night outside, and standing still anywhere lets you sit or lie down in the grass. By a fire at night, others
   may come and sit with you: talk (`src/talk.ts`), toast bread, add a log, warm your hands, have something hot. They also play; there are ten tunes, dealt like a shuffled deck so the next is always different.
8. **Claim the land.** The forest has nine glades. Grow three trees in one, walk to its cairn and it is yours for
   good: a flag, room for ten more trees, and a keepsake hidden in the grass. The camera comes back down to you by itself.
   Nobody can take land from anyone.
   The nine keepsakes all do something: a lamp to carry, tea, a spyglass, a clock that sets the hour, a radio, a compass, a
   seed chest, a ukulele and a rocking chair (`src/finds.ts`).
9. **Visit friends.** Set your forest to Open and people viewing the same hosted page can walk in it with you and
   wave. Or swap forest codes, which work anywhere. Visitors cannot change anything.

10. **Make friends with the animals.** Creep up from behind while they graze and stop when they look up, then hold out an
    apple. Trust grows from wild to friend: at two you can name them and they eat from your hand, at three they let you stroke
    them, at four they walk with you.
11. **Take the boat out** from the jetty on the pond.
12. **Look up.** Rainbows after rain, shooting stars, and the northern lights on some clear nights.
13. **Fill the field guide.** Seventeen pages, each filled by photographing the real thing in your forest. Pictures are
    kept in an album on the device.
14. **Three small wishes a day** (tap the tree count). All three earn a sky lantern to release after dark. No streaks.

15. **Meet people.** By day someone may stroll through. Say hello, talk, walk together, or do them a small favour. They
    remember you (`src/doings.ts`).
16. **Look after things.** Water a young tree, lay a hand on an old one, stop to smell a flower.
17. **Wear what you like.** Headphones (which play anywhere), a knitted hat, a sun hat, a flower crown, glasses, a shawl or a
    scarf in four colours (`src/wearing.ts`, `src/wear.ts`). Friends see it too.
18. **Walk out of your forest.** Trails lead to eight places beyond it: Silver Falls, the Watchtower, Linden Farm, the
    Singing Stones, Lantern Camp, Warm Springs, Long Lake and Grandmother Tree (`src/places.ts` lists them, `src/beyond.ts`
    builds them). Each has something to do: climb, swing, skim a stone, feed the hens, lie in the hay, play the stones.
19. **Find out who lived here before you.** Nine people did, and each left a notebook on an old stump (`src/before.ts`). The
    keepsakes and wonders you find belonged to them. Things they never delivered can be carried to where they were meant to
    go, and what became of each person comes to light. Know all nine, and the smallest door in the forest opens.
20. **Come across hidden wonders.** Fifteen of them, with a hint each and nothing to point them out.
21. **Read the map** (menu, or the Map button when you are out). It is inked in as you go (`src/map.ts`). A place you have
    found can be walked to in one step; for any other, the needle shows the way.

### A forest that remembers, and who is in it

- **Sorrow flowers** (`src/memory.ts`). An olive comes into blossom 12 weeks after it was planted, and every year after. What
  you told it stays folded away until then, or until you ask. It asks if you are ready, once, and takes no for an answer.
- **Feelings change a place.** What grows within 24 metres sets the light, mist, wind, birds and instruments. Any two
  feelings side by side make one of 15 named places.
- **Three people, not a crowd** (`src/lives.ts`). Elin, Arthur and Noor each tell a story in ten parts over 30 days, one part a
  day at most, waiting as long as you like. They notice what kind of tree you planted, never what you wrote.
- **Kind strangers** (`src/kind.ts`). Leave a lantern, a bench or one of 16 set lines in someone's open forest. It is there when
  they wake up. Nothing can be typed, and no name goes with it. On the hosted page this uses the page's own database; the store app has no
  server, so there a gift travels as a short code. `store/ARTIST.md` is the brief for the three faces.

Nobody runs: a walk is about 1 metre a second, creeping half that.

From the menu: **Watch it grow** plays your forest from its first tree as a short film you can share where the device can
record it. By a fire, **Breathe** guides a slow minute. **Walk your story** leads you from your first tree to today, month by month, with the season each was planted in. **Photo** lets you pick the hour,
zoom and take a picture. **Your year** shows what you have felt month by month, and still counts trees you let go.

Settings has text size, reduced movement, left or right stick, look speed, vibration, a battery saver, and backups to a file.

Saves live on the device. Nothing is sent anywhere until you set your forest to Open or copy its code. What is
shared is tree kinds and places, buildings, glades, forest name and nickname, and on a live visit who you walk as, never the notes on your trees.
In the app, Breathe together uses a small server (`server/`) that passes on seats, breaths and feelings, without names, and stores nothing.

## The iOS and Android apps

`ios/` and `android/` wrap the same build with Capacitor. `npm run app` (Node 24 or newer) builds the game into both.
Everything for the stores is in `store/`: `RELEASE.md` (steps, and what only the owner can do), `listing.md`, the privacy
and support pages, and screenshots. `node tools/icons.mjs` makes every icon and launch image from `tools/art`.

## Tests

`npm test` checks saves, backups, forest codes and daily wishes. `npm run test:flow` plays the game in a phone-sized
browser with real touches: camera, choosing a person, every trail, place, neighbour and hidden wonder, levels and keepsakes, the fireside, building, claiming, friends, boat, animals, pictures, film
and backups.
`npm run build && npm run test:app` runs the built app through Capacitor's own bridge with a pretend phone behind it.
`npm run test:lake` seats two phones in one circle through the real server, after `npm install` in `server/`.

## Run it

```bash
npm install
npm run dev
```

Open the network address it prints on a phone on the same Wi-Fi. `npm run build` writes a static site to
`dist/`; served over HTTPS it can be added to the home screen and played offline.

`npm run build:hosted` writes `dist-hosted/`, the same game for hosts that only serve common web file types
(models are packed as JSON, install files left out).

URL switches for testing: `?hour=17.5`, `?season=autumn`, `?weather=rain` (clear, breeze, mist, rain),
`?quality=low` (low, medium, high), `?fixedres`.

## How it is drawn

- **Trees** are Poly Haven scans of 1 to 5 million triangles. `tools/` turns each into two things. Far away, one
  quad showing the nearest two of eight photographs. Within about 20 m, the real scanned trunk (4,200
  triangles) carrying 196 leaf clusters, each photographed from the scan and hung where it grew, so you can
  walk under the branches. Both are lit from baked normals and sky exposure by the current sun and sky.
- **Ferns, flowers, shrubs, stones and logs** are the scanned meshes, simplified and instanced. **Grass** is
  tufts photographed from scanned blades.
- **Sky** blends five photographs. Sun direction, haze and ambient light are measured from them.
- **Animals** start from CC0 models by Quaternius and are welded, subdivided, smoothed and repainted at load.
- **People** are Microsoft Rocketbox avatars. `tools/people.mjs` slims them to about 1 MB each, gives each a calm resting
  expression and keeps their recorded walks. At run time they blink, breathe, look about and bend knees and elbows to
  reach seats, oars and strings; skin has its own soft shading (`src/people.ts`).
- **Sound**: recorded fire, night, birds, stream and wind (`tools/sound.py`), sampled instruments, and tunes composed as
  they play (`src/tunes.ts`). Rain, footsteps and the ukulele are synthesised.
- **Finish**: HDR, light shafts, bloom, film grade. Three quality levels; Auto lowers resolution first, then
  detail, if the frame rate drops.

### Limits

- Frame rate has only been measured in a software renderer, never on a phone. One frame costs roughly 0.5 to
  0.9 million triangles and 250 to 370 draw calls at eye level, and up to 1.3 million and 560 from the sky.
- Live visits need the hosted copy (Claude artifact), whose page provides the shared room. Elsewhere, only forest
  codes work. They have been tested with two browser pages and a stand-in room, not with real players.
- Leaves very close to your face dissolve rather than turning blurry.
- The people are good game characters, not film doubles: no strand hair, no cloth movement, and clothes are part of the body.
- The sound balance was set by measurement, not by ear.
- The animals are good at a few metres and simple up close. Small birds and insects are procedural.

## Source

```
src/
├── main.ts      # HUD, sheets, joystick, photo, year view, boot
├── world.ts     # renderer, ground, walking, paths, memory walk, frame loop
├── env.ts       # time, weather, seasons, sky, shared lighting for every material
├── forest.ts    # trees near and far, undergrowth, grass
├── people.ts    # bodies, faces, poses, hands; cast.ts lists who they are; company.ts seats them by the fire
├── places.ts    # what lies beyond your forest; beyond.ts builds it, farm.ts its animals, map.ts draws the map
├── levels.ts, finds.ts, tunes.ts
├── animals.ts   # deer, stag, fox, songbirds
├── wonders.ts   # rainbows, northern lights, shooting stars, sky lanterns
├── boat.ts, guide.ts, album.ts, wishes.ts
├── native.ts    # what changes inside the iOS and Android apps
├── life.ts      # who lives here and why; insects and the flock
├── pond.ts, weather.ts, post.ts, terrain.ts, state.ts, moods.ts, audio.ts
server/          # the lake: lets phone app players share a circle (see server/README.md)
tools/           # offline asset pipeline (not shipped)
```

### Rebuilding the assets

Needs Python with numpy and scipy, Playwright with Chromium, and Poly Haven glTF folders in
`tools/raw/<asset>/` with their separate alpha maps in `textures/`. With a dev server on port 5197:

```bash
python3 tools/prep.py island_tree_02 0 joy   # slim the scan, cluster its canopy
node tools/bake.mjs joy                      # photograph the far views and leaf clusters
node tools/trunk.mjs joy                     # simplify the trunk
node tools/plants.mjs                        # undergrowth, animals, ground
node tools/sky.mjs <folder of .hdr and .jpg>
```

Sources: joy `island_tree_02`, calm `tree_small_02`, love `jacaranda_tree`, hope `fir_tree_01` (variant 1),
courage `pine_tree_01` (variant 1), sorrow `island_tree_01`.

## Credits

Poly Haven, CC0: the trees above; fern_02, shrub_02, shrub_03, shrub_04, searsia_lucida, flower_gazania,
dandelion_01, celandine_01, periwinkle_plant, rock_07, rock_moss_set_01, tree_stump_01, dead_tree_trunk,
grass_medium_01, grass_medium_02, food_apple_01 and the camp furniture; textures forrest_ground_01, forest_leaves_03, leaves_forest_ground,
forest_ground_04; skies kloofendal_misty_morning, kloofendal_48d_partly_cloudy, kloofendal_overcast,
belfast_sunset, qwantani_moon_noon (pure sky versions).

Sofa, cushions, hats and tools, Poly Haven, CC0: painted_wooden_sofa, throw_pillows_01, fishermans_hat, watering_can_metal_01,
pot_enamel_01, hatchet; cloth knitted_fleece, rough_linen, wool_boucle.

Out beyond, Poly Haven, CC0: namaqualand_cliff_02, namaqualand_boulder_05, chess_set, korean_public_payphone_01,
vintage_grandfather_clock_01, garden_gnome, rubber_duck_toy, concrete_cat_statue, Television_01, dutch_ship_medium,
wooden_bucket_02, wooden_ladder, wooden_picnic_table, wooden_crate_01, carrot_cake, horse_statue_01, spinning_wheel_01,
wooden_axe_03. The horse, donkey, sheep, hens, ducks and beagle are from the Microsoft Rocketbox library too.

Keepsakes, Poly Haven, CC0. People: Microsoft Rocketbox Avatar Library, © 2020 Microsoft, MIT License (full text in the
game under Settings, Credits). Instruments: VSCO 2 Community Edition, Versilian Studios, CC0. Fire (ezwa) and summer night
(Lisa Redfern), public domain; birds (kvgarlic), stream (gluckose) and wind (felix.blume), CC0.

Quaternius, CC0: deer, stag and fox, taken from the npm package `@netforge/asset-library-files`.
