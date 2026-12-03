# Nitro UI Playground

A small app for poking at how [Nitro UI](https://nitro-ui.com/) 0.3.0 works. Each tab checks one idea, from synchronous layout to a Breakout game that re-renders hundreds of views through React every frame.

<p>
  <img src="docs/breakout-react-500.gif" width="280" alt="500 balls re-rendered through React every frame at 60fps">
  <img src="docs/breakout-game.gif" width="280" alt="Game mode with items that split balls and widen the paddle">
</p>

| Tab | What it shows | File |
|---|---|---|
| Layout | Layout finishes inside the React commit. After a tap, `useLayoutEffect` already reads the new width from the UIView frame | `src/demos/SyncLayout.tsx` |
| Animation | The JS closure passed to `view.animate()` runs synchronously inside `UIViewPropertyAnimator`. Dragging calls `setTranslation` directly and never re-renders React | `src/demos/NativeAnimation.tsx` |
| List | A 10,000-row `List` (`UICollectionView` on iOS, `RecyclerView` on Android). React renders each recycled cell, so the `bind #` badge keeps growing | `src/demos/NativeList.tsx` |
| Bench | Time to mount 341 / 5,461 views and to change a single leaf (from setState to `useLayoutEffect`) | `src/demos/LayoutBench.tsx` |
| Breakout | Benchmark: up to 500 balls that never leave the field, moved either directly (`setTranslation`) or through React state every frame, with live FPS, dropped frames and commit time. Game: a playable version where items split balls (×3) or widen the paddle | `src/demos/Breakout.tsx` |

`__tests__/native.harness.tsx` uses `nitro-ui-harness` to test real UIViews from the app's own Hermes runtime, without mocks.

## Results on iPhone 15 Pro

Release build on a physical iPhone 15 Pro (iOS 27.2.1). The app runs at 60Hz, so headroom at 120Hz was not measured.

| Breakout | Balls | FPS | Dropped frames / 0.5s | Commit |
|---|---:|---:|---:|---:|
| Direct | 20 / 100 / 500 | 60 | 0 | – |
| React | 100 | 60 | 0 | 3.2–6.1 ms |
| React | 500 | 60 | 0 | 5.8–6.2 ms |

| Bench | Time |
|---|---:|
| Mount 341 views | 32.9 ms (first run) |
| Change one leaf in 341 views | 2.3–2.9 ms |
| Mount 5,461 views | 142.6 ms |
| Change one leaf in 5,461 views | 8.9–9.1 ms |

On the iOS Simulator, React mode with 500 balls drops to about 46 FPS, and Direct mode also dips into the 50s, so the simulator's rendering is the bottleneck there.

## Run

```sh
bun install
bun run typecheck
bun run ios --device <simulator-UDID> --release
bun run nitro-ui test --platform ios --device <simulator-UDID>
```

`bun run ios` targets simulators. For a physical iPhone, build with Xcode or `xcodebuild` using your own team and bundle identifier:

```sh
xcodebuild -project ios/NitroUI.xcodeproj -scheme NitroUI -configuration Release \
  -destination "platform=iOS,id=<device-UDID>" -allowProvisioningUpdates \
  DEVELOPMENT_TEAM=<team-id> PRODUCT_BUNDLE_IDENTIFIER=<your.bundle.id> build
```

## Switch the layout engine

To compare the Bench numbers with Yoga, install `nitro-ui-layout-yoga@0.3.0`, add `"layoutEngine": "nitro-ui-layout-yoga"` to `app.json`, then rebuild with `bun run nitro-ui prepare`.
