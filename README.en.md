# Gary vs. Gravity

Gary is an intern. He is also a bullfrog. He was told to climb a mountain and bring back AGI, and he can only use his tongue.

**[▶ Play it in your browser](https://uestc-nad.github.io/gary-vs-gravity/)**

![Gary falling into the canyon](screenshot.jpg)
![Gary holding on to a pigeon](pigeon.jpg)

The mountain is 116 m tall. There are no checkpoints.

## Controls

Hold on a rock to lick it. Drag to haul Gary up. Let go to fly.

- The tongue cramps if you hold on too long, and slips off ice much sooner.
- If you miss while standing, Gary hops.
- Do not lick the pigeons.

Works with a mouse. Touch uses the same control but has not been tested on a real phone.

## Play offline

Download `index.html` and open it.

## Develop

```
npm install
npm run build   # bundles src/ and tex/ into index.html
```

| File | Role |
|---|---|
| `src/main.js` | Game loop, tongue physics, camera, sound, result card |
| `src/world.js` | Mountain shape, rock material, signs, sky |
| `src/gary.js` | Gary: body, face, limbs, tie |

## Credits

Built by Claude Opus 5.6 in [AIHubMix Cloud](https://aihubmix.com/cloud).

Rock textures: [Rock Face 03](https://polyhaven.com/a/rock_face_03) and [Cliff Side](https://polyhaven.com/a/cliff_side) from Poly Haven (CC0). Uses [three.js](https://threejs.org) (MIT). Code is MIT licensed.
