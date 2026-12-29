# Breakwater

An unofficial, single-player Three.js land for Ooga Booga Land. Walk the pier at sunset with your Ooga and pet. Press **T** to dash toward the bell or **Enter** for a guided walk. With a free left hand you'll carry a lantern. Choose **← ₿IFRÖST** to return.

This repository owns the world, its rules and its artwork references. The [OBL SDK pilot](https://github.com/w-s-bitcoin/oogaboogaland/tree/codex/three-land/experiments/player-sdk) supplies the player and controls. The chamber handles consent, the selected public look, sign-in and the return trip. The game has no backend credentials.

## Play locally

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

## Change the land

- [breakwater.js](breakwater.js) builds the coast and pier. [game.js](game.js) sets up rendering, collisions, the guided walk and the bell.
- [ooga-three.js](ooga-three.js) defines the practice mallet and hand-held lantern. [looks.js](looks.js) handles the offline fitting room.
- [land.json](land.json) names this land and its source repository. [build.mjs](build.mjs) prepares the connected files and an inventory of asset hashes.

Rebuild the package and restart the preview after a change. The [builder guide](https://github.com/w-s-bitcoin/oogaboogaland/blob/codex/three-land/experiments/player-sdk/BUILDERS.md) explains how operators review and install a particular build. Pushing a commit here never changes a live visit or automatically updates a directory entry.

## Credits

See [LICENSE](LICENSE) for project code. The generated game uses Three.js under its MIT license and [Poly Haven CC0 assets](https://polyhaven.com/en/license), including [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky), [Coast Rocks 01](https://polyhaven.com/a/coast_rocks_01), [Coastal Cliff 01](https://polyhaven.com/a/coastal_cliff_01), [Weathered Planks](https://polyhaven.com/a/weathered_planks), [Seaside Rock](https://polyhaven.com/a/seaside_rock) and [Rust Coarse 01](https://polyhaven.com/a/rust_coarse_01).
