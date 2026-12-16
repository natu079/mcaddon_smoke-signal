# Smoke Signal

A Minecraft Bedrock Edition add-on that turns a vanilla campfire into a colored smoke signal.

## Installation

1. Download `smoke-signal_vX.Y.Z.mcaddon` from Releases and open it.
2. Or import both the BP and RP `.mcpack` files and enable both in the world settings.

No new blocks, items, or recipes are added. Everything works with the vanilla campfire and the 16 vanilla dyes.

## Features

- Use any of the 16 dyes on a campfire or soul campfire to raise a tall colored smoke signal (uses one dye; creative mode does not consume it)
- Use another dye to change the color
- Tap the campfire with a shovel to clear the color and return to normal campfire smoke
- Extinguishing the campfire pauses the smoke; relighting it resumes the same color
- While colored, the vanilla white campfire smoke is stopped so only the colored smoke rises
- Uncolored campfires keep normal smoke (re-emitted by the add-on), including taller smoke above a hay bale
- Smoke drifts downwind, rising to about 44 blocks, expanding and fading as it climbs
- Color settings are saved per world and restored after restart

## Dyes

All 16 vanilla dyes: white, light_gray, gray, black, brown, red, orange, yellow, lime, green, cyan, light_blue, blue, purple, magenta, pink.

## Test command

Places or colors a campfire at a location (cheats enabled / GameDirectors permission or higher):

```mcfunction
/smoke_signal:test <x> <y> <z> [color]
```

- `color` is optional (defaults to red): `white`, `light_gray`, `gray`, `black`, `brown`, `red`, `orange`, `yellow`, `lime`, `green`, `cyan`, `light_blue`, `blue`, `purple`, `magenta`, `pink`
- The target chunk must be loaded (a player nearby or a ticking area)

## Notes

- Particles only render in loaded chunks; visible distance depends on simulation/render distance.
- Maximum 128 colored signals per world.
- Requires Minecraft Bedrock 1.26.70 or newer. No experimental toggles required.
- From the console, the test command targets the overworld unless run by a player or block in another dimension.

## Build

```sh
npm install
npm run build
```

The `.mcaddon` / `.mcpack` files are created in `dist/`.

## License

MIT
