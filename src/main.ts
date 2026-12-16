import {
  CommandPermissionLevel,
  CustomCommandParamType,
  CustomCommandStatus,
  GameMode,
  MolangVariableMap,
  Player,
  system,
  world,
} from "@minecraft/server";
import type { Block, Dimension, Vector3 } from "@minecraft/server";
import {
  DYE_COLORS,
  DYE_INDEX_BY_ITEM_ID,
  colorAt,
  findDyeIndex,
  parseStoredSignals,
  signalKey,
  windFor,
} from "./logic";
import type { StoredSignal } from "./logic";

const PREFIX = "§b[色付き狼煙]§r";
const PARTICLE_ID = "smoke_signal:colored_smoke";
const STATE_KEY = "smoke_signal:signals";
const CAMPFIRE_IDS = new Set(["minecraft:campfire", "minecraft:soul_campfire"]);

const SPAWN_INTERVAL_TICKS = 8;
const VALIDATE_INTERVAL_TICKS = 60;
const MAX_SIGNALS = 128;
const COLUMN_HEIGHT = 44;
const COLUMN_POINTS = 14;
/** この距離内にプレイヤーがいるときだけ粒子を出します（チャンク読み込み外での無駄な処理を避ける）。 */
const VISIBLE_PLAYER_DISTANCE = 192;

const signals = new Map<string, StoredSignal>();
let loaded = false;

function getDimension(id: string): Dimension {
  return world.getDimension(id);
}

function getBlockSafe(dimension: Dimension, location: Vector3): Block | undefined {
  try {
    return dimension.getBlock(location);
  } catch {
    return undefined;
  }
}

function keyAt(dimensionId: string, x: number, y: number, z: number): string {
  return signalKey(dimensionId, Math.floor(x), Math.floor(y), Math.floor(z));
}

function saveSignals(): void {
  try {
    world.setDynamicProperty(STATE_KEY, JSON.stringify(Array.from(signals.values())));
  } catch (error) {
    console.warn(`[smoke-signal] failed to save: ${String(error)}`);
  }
}

function loadSignals(): void {
  signals.clear();
  try {
    const raw = world.getDynamicProperty(STATE_KEY);
    for (const signal of parseStoredSignals(raw)) {
      if (signals.size >= MAX_SIGNALS) break;
      signals.set(signalKey(signal.d, signal.x, signal.y, signal.z), signal);
    }
  } catch (error) {
    console.warn(`[smoke-signal] failed to load: ${String(error)}`);
  }
  loaded = true;
  console.log(`[smoke-signal] loaded (${signals.size} signal(s))`);
}

function isExtinguished(block: Block): boolean {
  try {
    return block.permutation.getState("extinguished") === true;
  } catch {
    return false;
  }
}

function playFizz(dimension: Dimension, location: Vector3, pitch: number): void {
  try {
    dimension.playSound("random.fizz", location, { volume: 0.45, pitch });
  } catch {
    // 効果音が鳴らなくても続行します。
  }
}

function consumeDye(player: Player, slot: number, expectedItemId: string): boolean {
  if (player.getGameMode() === GameMode.Creative) return true;
  const container = player.getComponent("minecraft:inventory")?.container;
  if (!container) return false;
  const held = container.getItem(slot);
  if (!held || held.typeId !== expectedItemId) return false;
  if (held.amount <= 1) {
    container.setItem(slot, undefined);
  } else {
    held.amount -= 1;
    container.setItem(slot, held);
  }
  return true;
}

function applyDye(
  player: Player,
  dimensionId: string,
  x: number,
  y: number,
  z: number,
  slot: number,
  dyeIndex: number,
  dyeItemId: string
): void {
  let dimension: Dimension;
  try {
    dimension = getDimension(dimensionId);
  } catch {
    return;
  }

  const bx = Math.floor(x);
  const by = Math.floor(y);
  const bz = Math.floor(z);
  const block = getBlockSafe(dimension, { x: bx, y: by, z: bz });
  if (!block || !CAMPFIRE_IDS.has(block.typeId)) {
    player.sendMessage(`${PREFIX} 焚き火が見つかりませんでした。`);
    return;
  }

  const color = colorAt(dyeIndex);
  if (!color) return;

  const key = keyAt(dimension.id, bx, by, bz);
  if (!signals.has(key) && signals.size >= MAX_SIGNALS) {
    player.sendMessage(`${PREFIX} 狼煙の数が上限（${MAX_SIGNALS}）に達しています。`);
    return;
  }

  if (!consumeDye(player, slot, dyeItemId)) return;

  signals.set(key, { d: dimension.id, x: bx, y: by, z: bz, c: dyeIndex });
  saveSignals();

  playFizz(dimension, { x: bx + 0.5, y: by + 0.6, z: bz + 0.5 }, 1.35);
  const extinguished = isExtinguished(block);
  player.onScreenDisplay.setActionBar(
    `${PREFIX} ${color.code}■§r ${color.label}の狼煙を${extinguished ? "セットしました（消火中）" : "立てました"}`
  );
}

function removeSignal(player: Player, dimensionId: string, x: number, y: number, z: number): void {
  const bx = Math.floor(x);
  const by = Math.floor(y);
  const bz = Math.floor(z);
  const key = keyAt(dimensionId, bx, by, bz);
  if (!signals.delete(key)) return;
  saveSignals();

  try {
    const dimension = getDimension(dimensionId);
    playFizz(dimension, { x: bx + 0.5, y: by + 0.6, z: bz + 0.5 }, 0.8);
  } catch {
    // 効果音の失敗は無視します。
  }
  player.onScreenDisplay.setActionBar(`${PREFIX} 焚き火の色を落としました`);
}

function removeSignalRecord(dimensionId: string, location: Vector3): void {
  const key = keyAt(dimensionId, location.x, location.y, location.z);
  if (!signals.delete(key)) return;
  saveSignals();
}

function isLitCampfire(block: Block | undefined): block is Block {
  return Boolean(block && CAMPFIRE_IDS.has(block.typeId) && !isExtinguished(block));
}

interface ViewerPosition {
  dimensionId: string;
  x: number;
  y: number;
  z: number;
}

function collectViewers(): ViewerPosition[] {
  return world.getPlayers().map((player) => {
    const loc = player.location;
    return {
      dimensionId: player.dimension.id,
      x: loc.x,
      y: loc.y,
      z: loc.z,
    };
  });
}

function nearViewer(
  viewers: readonly ViewerPosition[],
  dimensionId: string,
  x: number,
  y: number,
  z: number
): boolean {
  const limit = VISIBLE_PLAYER_DISTANCE * VISIBLE_PLAYER_DISTANCE;
  for (const viewer of viewers) {
    if (viewer.dimensionId !== dimensionId) continue;
    const dx = viewer.x - (x + 0.5);
    const dz = viewer.z - (z + 0.5);
    if (dx * dx + dz * dz <= limit && Math.abs(viewer.y - y) <= VISIBLE_PLAYER_DISTANCE) {
      return true;
    }
  }
  return false;
}

function spawnSmokeColumn(
  dimension: Dimension,
  signal: StoredSignal,
  wind: { x: number; z: number }
): void {
  const color = colorAt(signal.c);
  if (!color) return;

  const tick = system.currentTick;
  const baseY = signal.y + 0.55;

  try {
    for (let i = 0; i < COLUMN_POINTS; i += 1) {
      const frac = i / (COLUMN_POINTS - 1);
      const height = 1.0 + frac * (COLUMN_HEIGHT - 1.0);
      const spread = 0.10 + frac * 0.42;
      const swayPhase = tick * 0.025 + height * 0.21 + signal.x * 0.17 + signal.z * 0.11;
      const sway = Math.sin(swayPhase) * (0.08 + frac * 0.45);

      const x =
        signal.x +
        0.5 +
        wind.x * height +
        wind.z * sway * 6 +
        (Math.random() - 0.5) * spread * 2;
      const y = baseY + height + (Math.random() - 0.5) * (0.5 + frac * 0.8);
      const z =
        signal.z +
        0.5 +
        wind.z * height -
        wind.x * sway * 6 +
        (Math.random() - 0.5) * spread * 2;

      const size = (0.78 + frac * 1.95) * (0.88 + Math.random() * 0.26);
      const alpha = 0.92 - frac * 0.18;

      const molang = new MolangVariableMap();
      molang.setColorRGBA("variable.color", {
        red: color.rgb[0],
        green: color.rgb[1],
        blue: color.rgb[2],
        alpha,
      });
      molang.setFloat("variable.size", size);

      dimension.spawnParticle(PARTICLE_ID, { x, y, z }, molang);
    }
  } catch {
    // パーティクル密度の上限や未読み込みチャンクなどで失敗しても、次の周期で再試行します。
  }
}

// 染料・シャベルによる焚き火への操作。
world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
  const item = event.itemStack;
  if (!item) return;
  if (!CAMPFIRE_IDS.has(event.block.typeId)) return;

  const itemId = item.typeId;
  const dyeIndex = DYE_INDEX_BY_ITEM_ID.get(itemId);
  const isShovel = itemId.endsWith("_shovel");

  if (dyeIndex !== undefined) {
    event.cancel = true;
    if (!event.isFirstEvent) return;

    const player = event.player;
    const slot = player.selectedSlotIndex;
    const { x, y, z } = event.block.location;
    const dimensionId = event.block.dimension.id;
    system.run(() => {
      applyDye(player, dimensionId, x, y, z, slot, dyeIndex, itemId);
    });
    return;
  }

  if (isShovel && event.isFirstEvent) {
    const { x, y, z } = event.block.location;
    const key = keyAt(event.block.dimension.id, x, y, z);
    if (!signals.has(key)) return;

    event.cancel = true;
    const player = event.player;
    const dimensionId = event.block.dimension.id;
    system.run(() => {
      const bx = Math.floor(x);
      const by = Math.floor(y);
      const bz = Math.floor(z);
      let dimension: Dimension | undefined;
      try {
        dimension = getDimension(dimensionId);
      } catch {
        return;
      }
      const block = getBlockSafe(dimension, { x: bx, y: by, z: bz });
      if (!block || !CAMPFIRE_IDS.has(block.typeId)) return;
      removeSignal(player, dimensionId, bx, by, bz);
    });
  }
});

world.afterEvents.playerBreakBlock.subscribe((event) => {
  removeSignalRecord(event.block.dimension.id, event.block.location);
});

world.afterEvents.blockExplode.subscribe((event) => {
  const id = event.explodedBlockPermutation.type.id;
  if (!CAMPFIRE_IDS.has(id)) return;
  removeSignalRecord(event.block.dimension.id, event.block.location);
});

world.afterEvents.worldLoad.subscribe(() => {
  loadSignals();
});

system.runInterval(() => {
  if (!loaded || signals.size === 0) return;
  const day = world.getDay();
  const viewers = collectViewers();
  const windCache = new Map<string, { x: number; z: number }>();

  for (const signal of signals.values()) {
    if (!nearViewer(viewers, signal.d, signal.x, signal.y, signal.z)) continue;

    let dimension: Dimension;
    try {
      dimension = getDimension(signal.d);
    } catch {
      continue;
    }

    const block = getBlockSafe(dimension, { x: signal.x, y: signal.y, z: signal.z });
    if (!isLitCampfire(block)) continue;

    let wind = windCache.get(signal.d);
    if (!wind) {
      wind = windFor(day, signal.d);
      windCache.set(signal.d, wind);
    }
    spawnSmokeColumn(dimension, signal, wind);
  }
}, SPAWN_INTERVAL_TICKS);

// 爆発やピストンなどで焚き火が消えた場所の記録を掃除します。
system.runInterval(() => {
  if (!loaded || signals.size === 0) return;
  let changed = false;

  for (const [key, signal] of Array.from(signals.entries())) {
    let dimension: Dimension;
    try {
      dimension = getDimension(signal.d);
    } catch {
      signals.delete(key);
      changed = true;
      continue;
    }

    const block = getBlockSafe(dimension, { x: signal.x, y: signal.y, z: signal.z });
    // 未読み込みチャンクでは判定できないので、読み込めるときまで残します。
    if (!block) continue;
    if (!CAMPFIRE_IDS.has(block.typeId)) {
      signals.delete(key);
      changed = true;
    }
  }

  if (changed) saveSignals();
}, VALIDATE_INTERVAL_TICKS);

world.afterEvents.playerSpawn.subscribe((event) => {
  if (!event.initialSpawn) return;
  event.player.sendMessage(
    `${PREFIX} 焚き火に染料を使うと、その色の煙が立ち上ります。シャベルで色を消せます。`
  );
});

system.beforeEvents.startup.subscribe((event) => {
  event.customCommandRegistry.registerCommand(
    {
      name: "smoke_signal:test",
      description: "テスト用の色付き狼煙を指定位置に立てます",
      permissionLevel: CommandPermissionLevel.GameDirectors,
      cheatsRequired: true,
      mandatoryParameters: [
        {
          name: "location",
          type: CustomCommandParamType.Location,
        },
      ],
      optionalParameters: [
        {
          name: "color",
          type: CustomCommandParamType.String,
        },
      ],
    },
    (origin, location, colorInput) => {
      const point = location as Vector3;
      const colorIndex =
        colorInput === undefined ? 5 : findDyeIndex(String(colorInput));
      if (colorIndex === undefined) {
        return {
          status: CustomCommandStatus.Failure,
          message:
            "色名が不正です。white, light_gray, red, blue などの色名を指定してください。",
        };
      }

      const bx = Math.floor(point.x);
      const by = Math.floor(point.y);
      const bz = Math.floor(point.z);
      const dimensionId =
        origin.sourceEntity?.dimension.id ??
        origin.sourceBlock?.dimension.id ??
        world.getDimension("overworld").id;

      system.run(() => {
        try {
          const dimension = getDimension(dimensionId);
          let block = getBlockSafe(dimension, { x: bx, y: by, z: bz });
          if (!block || !CAMPFIRE_IDS.has(block.typeId)) {
            dimension.setBlockType({ x: bx, y: by, z: bz }, "minecraft:campfire");
            block = getBlockSafe(dimension, { x: bx, y: by, z: bz });
          }
          if (!block || !CAMPFIRE_IDS.has(block.typeId)) {
            warnTest(`焚き火を設置できませんでした: ${bx}, ${by}, ${bz}`);
            return;
          }

          const key = keyAt(dimension.id, bx, by, bz);
          if (!signals.has(key) && signals.size >= MAX_SIGNALS) {
            warnTest(`狼煙の数が上限（${MAX_SIGNALS}）に達しています`);
            return;
          }

          signals.set(key, { d: dimension.id, x: bx, y: by, z: bz, c: colorIndex });
          saveSignals();

          const color = DYE_COLORS[colorIndex];
          const description = `${bx}, ${by}, ${bz}${color ? ` (${color.key})` : ""}`;
          console.log(`[smoke-signal] test signal set at ${description}`);
          const player = origin.sourceEntity;
          if (player instanceof Player) {
            player.sendMessage(`${PREFIX} テスト用の狼煙を立てました: ${description}`);
          }
        } catch (error) {
          warnTest(`テスト狼煙の設置に失敗しました: ${String(error)}`);
        }
      });

      return { status: CustomCommandStatus.Success };
    }
  );
});

function warnTest(message: string): void {
  console.warn(`[smoke-signal] ${message}`);
}
