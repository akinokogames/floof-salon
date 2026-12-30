# Floof Salon

Play: https://akinokogames.github.io/floof-salon/

A dog grooming game by Akinoko Games. Every hair is drawn and simulated, so it can be soaped, rinsed, dried, brushed, shaved and dyed. No game engine: TypeScript, a small WebGL2 renderer and HTML menus.

| Command | Result |
| --- | --- |
| `npm run dev` | Play at http://localhost:5174 (add `?mute` for silence) |
| `npm run build` | `dist/`, any web host |
| `npm run build:youtube` | `dist-youtube/`, YouTube Playables |
| `npm run build:single` | `dist-single/index.html`, one file |
| `sh tools/build-android.sh` | Android test app |
| `node tools/make-art.mjs` | App icon, store pictures and screenshots (needs `npm run dev`) |

- `src/dog.ts` breeds, haircuts and fur. `src/clients.ts` customers, prices and stars. `src/game.ts` tools and flow.
- `tools/bot.js` is a robot groomer: `bot = await import('/tools/bot.js'); await bot.soak(30)` in the browser console.
