# Breakwater

An unofficial Three.js land for Ooga Booga Land. Bring your Ooga and pet to a sunset pier, swim out to sea and light the two headlands. Choose **← ₿IFRÖST** to leave.

This repository owns the world, its rules and its artwork references. The [OBL SDK pilot](https://github.com/w-s-bitcoin/oogaboogaland/tree/codex/three-land/experiments/player-sdk) supplies the player and controls. The chamber handles consent, the selected public look, sign-in and the return trip. The game has no backend credentials.

## Play locally

The multiplayer prerelease was built with [SDK checkpoint 541c03b2a](https://github.com/w-s-bitcoin/oogaboogaland/tree/541c03b2a8053528a8082bf71481ad04b3ab941d) and Three.js 0.188.0. The staging proposal covers the shared room only. Voice, duels and broadcasting below are optional local examples. The package contains no visitor files.

With Node 22, npm, tar, curl and Git, start in this checkout. Use a sibling checkout of the SDK branch. Skip the clone if you already have one.

```sh
git clone --branch codex/three-land --single-branch https://github.com/w-s-bitcoin/oogaboogaland.git ../oogaboogaland
cd ../oogaboogaland
npm run build
node experiments/land-host/build.mjs
cd ../breakwater
node build.mjs ../oogaboogaland ../breakwater-build --standalone
cd ../oogaboogaland
node experiments/land-host/build.mjs --travel --land=../breakwater-build/ooga/connected
```

Open [Breakwater](http://127.0.0.1:8160/x/breakwater) or the [directory](http://127.0.0.1:8160/x/). Keep both loopback ports 8160 and 8161 free or pass `--port=8162` to the last command to use 8162 and 8163. Use a browser that resolves `*.localhost` to loopback. Stop with Ctrl+C.

The first build verifies a pinned Three.js archive and the [coast downloads](coast-assets.json). The optional standalone fitting room at `../breakwater-build/breakwater.html` can contain the local preview character and profile. Keep it outside the connected package and out of Git. Omit `--standalone` to produce only the game package.

## Try a shared room

For two players, use the room-enabled SDK with Deno 2 on PATH and add `--rooms=breakwater` to the final host command. Open [player one](http://127.0.0.1:8160/x/breakwater) and [Tidewalker](http://127.0.0.1:8160/second/x/breakwater) in two tabs. Choose **Join the shared room** and **Visit as my Ooga** in both. Expand the player count below the title to see who is present. The list updates on join and departure. Guest and standalone visits are solo.

The `multiplayer` field in [land.json](land.json) requests the capability. The operator approves it for the installed build. [game.js](game.js) passes `roomChanged` to the SDK to display roster changes. It uses the first assigned slot to space visitors along the pier. The SDK draws everyone else as part of the same Three.js group and handles their movement, appearance, gear, pet control and departure. Tidewalker uses the same generated body as OBL.

Ring the pier bell and the other player hears the strike through `roomPulse`. Only the player who made contact sends a pulse. Fly west to light the lighthouse and east to start the windmill. The room shares the switches with both players, including anyone joining later. Open the player count to see which landmarks are active. When everyone leaves, the switches reset. Pickups remain local.

For nearby voice, add `--voice=breakwater` alongside `--rooms=breakwater`. Choose **Join voice** to listen and **Turn mic on** to speak. Move 12 metres apart to go out of earshot. **Mute mic** keeps you listening and **Leave voice** disconnects audio. The chamber handles voice using the `proximityVoice` request in [land.json](land.json). For two local test tones instead of microphones, also include `--voice-test` with `--travel`.

For friendly duels, add `--duels=breakwater` alongside `--rooms=breakwater`. Meet on the open deck where both visitors spawn. Choose **Duel** and challenge the other player. Once they accept, wait for the countdown and release **V** in melee range or aim and fire the rifle. **Yield** ends the match. Leaving the pier for ten seconds forfeits it. The SDK handles controls, health, ammunition and results. The only arena configuration in this repo is `duelArena` in [land.json](land.json).

## Try the OBL menu and linked conversations

With the matching SDK checkout and the package above, run this in the OBL checkout.

```sh
node experiments/land-host/build.mjs --travel --rooms=breakwater --shell=breakwater --voice=breakwater --duels=breakwater --voice-test --land=../breakwater-build/ooga/connected
```

Use the two visitor links above. Select **Start linked voice test** on each screen before entering. Open **Menu → Contributing Oogas**, then use the headphones button to try nearby voice. Return one visitor with the back arrow. The panel and linked test tones persist while the nearby room disconnects. The test uses silent synthetic audio. Omit `--voice-test` for normal nearby voice. Real OBL voice links require signed-in accounts.

OBL owns the menu, panel contents, consent and audio connections. Breakwater uses `shellChanged` in [game.js](game.js) to fit the title beside the controls and follow OBL's volume and mute for the bell. Only gameplay and its own HUD live in the frame.

## Broadcast the pier

This version uses OBL SDK 1.3 or later in the 1.x series. The connected build declares `gameplayBroadcast`. After each public render, [game.js](game.js) passes the WebGL canvas to the SDK. The shell can receive a picture only during an approved publication. The gate withdraws the view. The bell effects have a separate audio bus before local speaker volume. Nearby voice and Ooga Chat stay on the parent page.

For the [two-player Go Live walkthrough](https://github.com/w-s-bitcoin/oogaboogaland/blob/codex/three-land/experiments/land-host/README.md#test-go-live-in-breakwater), add `--stream=breakwater --live-test` to the local shared shell command. Keep both players visible in separate windows of one browser profile.

## Explore Breakwater

At the pier, press **T** to dash or **Enter** for a guided walk. With a free left hand you'll carry a lantern.

Walk up to the bell or press **Enter** for a guided walk. Hold the bell prompt or **Enter** nearby, then release to strike. Cancelling the hold leaves the bell silent. With the AK-47 equipped, aim at the brass or clapper and shoot. Each round rings the bell only if it makes contact. Audio starts automatically when the browser allows it, with normal controls unlocking it otherwise.

Follow the sloping boards behind the starting point into the bay. Your Ooga wades, swims in deep water and can climb the ramp again. Press **J** to equip the jetpack. Hold **Space** to climb, steer with **WASD** and release to land. On touch, equip the jetpack and hold the jump button.

- Fly left from the pier toward the striped lighthouse. Stand on its headland and choose **Light the lighthouse**.
- Fly to the outer islands northwest, southwest and southeast of the pier. Each holds 100,000 practice bananas. With the AK equipped, press **Space** at the edge of any mound to refill. All three levels stay fixed. The shared OBL pile is unaffected.
- Cross to the windmill on the opposite cliff. Choose **Start the windmill** to light its lantern and speed up the sails. You can visit in either order. Both signals reset when you leave.
- Explore the outlying rocks or keep swimming past the islands. **Return to pier** brings you home without leaving the land. At an unlit station, operate the signal or step away to see the return action.

## Build on this example

This version needs an SDK build that supports `waterAt`, `onSplash` and `bananaPile`. Build both projects together when testing local changes.

| To change | Start here |
| --- | --- |
| Walkable cliffs and swimming depth | [coast.js](coast.js) samples the solid triangles once. Use the bed height for `groundAt` and supply a separate surface via `waterAt`. Add an island to `skerries` with its centre, two radii and height. |
| Infinite-looking ocean | [ocean.js](ocean.js) follows the camera with a single reflective plane. World coordinates keep the waves and shoreline in place. The SDK's splash event starts a ripple and its swimming state drives the wake. |
| Trees, grass and rocks | [grove.js](grove.js) places seeded groups of instances on the same ground. The trees and small stones are scenery. |
| Wildlife | [gulls.js](gulls.js) builds a feathered bird once. A flock shares the geometry, with separate shoulder and wrist angles per bird. |
| Switches and local objectives | [landmarks.js](landmarks.js) checks horizontal range and height, switches lights and animates the sails. [game.js](game.js) binds the nearby action, jetpack, melee and projectile contacts, and practice reload policy to the SDK. |
| Props and materials | [breakwater.js](breakwater.js) prepares the lighting, water, pier and bell. [ooga-three.js](ooga-three.js) defines the mallet and lantern. [looks.js](looks.js) handles the offline fitting room. |
| Packaging | [land.json](land.json) identifies this land. [build.mjs](build.mjs) bundles it with the verified assets in [coast-assets.json](coast-assets.json). |

To put supplies on an empty island, set the sixth value in its `skerries` entry in [coast.js](coast.js) to `true`. Choose a rock with room for the flat summit and its sloping edge. The landing, shadows and reload radius follow the pile. Each `sdk.bananaPile(100_000)` uses OBL's mound and layered fruit with a warm tint for Breakwater's sky. The land samples each mound for landing, calls `update(camera)` to choose its level of detail and releases the piles on exit.

Rebuild the package and restart the preview after a change. The [builder guide](https://github.com/w-s-bitcoin/oogaboogaland/blob/codex/three-land/experiments/player-sdk/BUILDERS.md) explains how operators review and install a particular build. Pushing a commit here never changes a live visit or automatically updates a directory entry.

## Credits

The headlands use Poly Haven's [Fir Sapling Medium](https://polyhaven.com/a/fir_sapling_medium) branch textures, [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) and [Rough Plaster Broken](https://polyhaven.com/a/rough_plaster_broken).

See [LICENSE](LICENSE) for project code. The generated game uses Three.js under its MIT license and [Poly Haven CC0 assets](https://polyhaven.com/en/license), including [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky), [Coast Rocks 01](https://polyhaven.com/a/coast_rocks_01), [Coastal Cliff 01](https://polyhaven.com/a/coastal_cliff_01), [Weathered Planks](https://polyhaven.com/a/weathered_planks), [Seaside Rock](https://polyhaven.com/a/seaside_rock) and [Rust Coarse 01](https://polyhaven.com/a/rust_coarse_01).
