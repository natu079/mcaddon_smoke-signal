import {
  BlockVolume,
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
/** 色を消した後に続く、無色の高い煙の色。 */
const UNCOLORED_TALL_RGB: readonly [number, number, number] = [0.88, 0.9, 0.92];
const PARTICLE_ID = "smoke_signal:colored_smoke";
const NORMAL_SMOKE_ID = "smoke_signal:normal_smoke";
const NORMAL_SMOKE_TALL_ID = "smoke_signal:normal_smoke_tall";
const STATE_KEY = "smoke_signal:signals";
const CAMPFIRE_ID_LIST = ["minecraft:campfire", "minecraft:soul_campfire"];
const CAMPFIRE_IDS = new Set(CAMPFIRE_ID_LIST);

const SPAWN_INTERVAL_TICKS = 8;
const VALIDATE_INTERVAL_TICKS = 60;
const MAX_SIGNALS = 128;
const COLUMN_HEIGHT = 44;
const COLUMN_SPAWN_TOP = COLUMN_HEIGHT - 4;
const COLUMN_POINTS = 14;
/** この距離内にプレイヤーがいるときだけ粒子を出します（チャンク読み込み外での無駄な処理を避ける）。 */
const VISIBLE_PLAYER_DISTANCE = 192;

/** バニラの焚き火煙はリソースパック側で透明化しているため、通常の焚き火の煙はスクリプトから出し直します。 */
const NORMAL_SMOKE_INTERVAL_TICKS = 4;
const SCAN_INTERVAL_TICKS = 40;
const SCAN_RADIUS_HORIZONTAL = 48;
const SCAN_RADIUS_VERTICAL = 28;
const CAMPFIRE_STALE_TICKS = 600;

interface CampfireSpot {
  d: string;
  x: number;
  y: number;
  z: number;
  lastSeen: number;
}

const signals = new Map<string, StoredSignal>();
const campfires = new Map<string, CampfireSpot>();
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

function rememberCampfire(dimensionId: string, x: number, y: number, z: number): void {
  const bx = Math.floor(x);
  const by = Math.floor(y);
  const bz = Math.floor(z);
  const key = keyAt(dimensionId, bx, by, bz);
  const existing = campfires.get(key);
  if (existing) {
    existing.lastSeen = system.currentTick;
    return;
  }
  campfires.set(key, {
    d: dimensionId,
    x: bx,
    y: by,
    z: bz,
    lastSeen: system.currentTick,
  });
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
  rememberCampfire(dimension.id, bx, by, bz);

  playFizz(dimension, { x: bx + 0.5, y: by + 0.6, z: bz + 0.5 }, 1.35);
  const extinguished = isExtinguished(block);
  player.onScreenDisplay.setActionBar(
    `${PREFIX} ${color.code}■§r ${color.label}の狼煙を${extinguished ? "セットしました（消火中）" : "立てました"}`
  );
}

/**
 * シャベルで叩いたときの処理。
 * 1 回目: 着色狼煙 → 無色の高い煙（c = -1）
 * 2 回目: 無色の高い煙 → 通常の焚き火の煙へ戻す
 */
function handleShovelClear(
  player: Player,
  dimensionId: string,
  x: number,
  y: number,
  z: number
): void {
  const bx = Math.floor(x);
  const by = Math.floor(y);
  const bz = Math.floor(z);
  const key = keyAt(dimensionId, bx, by, bz);
  const signal = signals.get(key);
  if (!signal) return;

  let pitch: number;
  if (signal.c >= 0) {
    signals.set(key, { ...signal, c: -1 });
    pitch = 0.8;
  } else {
    signals.delete(key);
    pitch = 0.65;
  }
  saveSignals();
  rememberCampfire(dimensionId, bx, by, bz);

  try {
    const dimension = getDimension(dimensionId);
    playFizz(dimension, { x: bx + 0.5, y: by + 0.6, z: bz + 0.5 }, pitch);
  } catch {
    // 効果音の失敗は無視します。
  }
  player.onScreenDisplay.setActionBar(
    signal.c >= 0
      ? `${PREFIX} 色を落としました。無色の高い煙が続きます（もう一度シャベルで通常の煙）`
      : `${PREFIX} 通常の焚き火の煙に戻しました`
  );
}

function removeSignalRecord(dimensionId: string, location: Vector3): void {
  const key = keyAt(dimensionId, location.x, location.y, location.z);
  campfires.delete(key);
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
  // c = -1 は「色を消した後も続く無色の高い煙」
  const rgb = signal.c === -1 ? UNCOLORED_TALL_RGB : colorAt(signal.c)?.rgb;
  if (!rgb) return;

  const tick = system.currentTick;
  const baseY = signal.y + 0.55;

  try {
    for (let i = 0; i < COLUMN_POINTS; i += 1) {
      const frac = i / (COLUMN_POINTS - 1);
      const height = 1.0 + frac * (COLUMN_SPAWN_TOP - 1.0);
      const spread = 0.10 + frac * 0.42;
      const swayPhase = tick * 0.025 + height * 0.21 + signal.x * 0.17 + signal.z * 0.11;
      const sway = Math.sin(swayPhase) * (0.08 + frac * 0.45);
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.sqrt(Math.random()) * spread;
      const jitterX = Math.cos(angle) * radius;
      const jitterZ = Math.sin(angle) * radius;

      const x =
        signal.x +
        0.5 +
        wind.x * height +
        wind.z * sway * 6 +
        jitterX;
      const y = baseY + height + (Math.random() - 0.5) * (0.5 + frac * 0.8);
      const z =
        signal.z +
        0.5 +
        wind.z * height -
        wind.x * sway * 6 +
        jitterZ;

      const size = (0.62 + frac * 1.45) * (0.9 + Math.random() * 0.25);
      const alpha = 0.95 - frac * 0.12;

      const molang = new MolangVariableMap();
      molang.setColorRGBA("variable.color", {
        red: rgb[0],
        green: rgb[1],
        blue: rgb[2],
        alpha,
      });
      molang.setFloat("variable.size", size);
      molang.setFloat("variable.wind_x", wind.x * 1.1);
      molang.setFloat("variable.wind_z", wind.z * 1.1);

      dimension.spawnParticle(PARTICLE_ID, { x, y, z }, molang);
    }
  } catch {
    // パーティクル密度の上限や未読み込みチャンクなどで失敗しても、次の周期で再試行します。
  }
}

function spawnNormalSmokePuff(
  dimension: Dimension,
  spot: CampfireSpot,
  tall: boolean
): void {
  const jitterX = (Math.random() - 0.5) * 0.22;
  const jitterZ = (Math.random() - 0.5) * 0.22;
  const x = spot.x + 0.5 + jitterX;
  const y = spot.y + 0.58 + Math.random() * 0.22;
  const z = spot.z + 0.5 + jitterZ;

  const gray = 0.84 + Math.random() * 0.09;
  const molang = new MolangVariableMap();
  molang.setColorRGBA("variable.color", {
    red: gray,
    green: gray,
    blue: gray + 0.01,
    alpha: 0.8 + Math.random() * 0.14,
  });
  molang.setFloat("variable.size", (tall ? 0.62 : 0.55) + Math.random() * 0.22);

  try {
    dimension.spawnParticle(
      tall ? NORMAL_SMOKE_TALL_ID : NORMAL_SMOKE_ID,
      { x, y, z },
      molang
    );
  } catch {
    // パーティクル密度の上限などで失敗しても次周期で再試行します。
  }
}

/** プレイヤー周辺の読み込み済みチャンクを走査して、焚き火の位置を拾い直します。 */
function scanCampfiresAround(viewers: readonly ViewerPosition[]): void {
  if (viewers.length === 0) return;

  for (const viewer of viewers) {
    let dimension: Dimension;
    try {
      dimension = getDimension(viewer.dimensionId);
    } catch {
      continue;
    }

    const min = {
      x: Math.floor(viewer.x) - SCAN_RADIUS_HORIZONTAL,
      y: Math.max(-64, Math.floor(viewer.y) - SCAN_RADIUS_VERTICAL),
      z: Math.floor(viewer.z) - SCAN_RADIUS_HORIZONTAL,
    };
    const max = {
      x: Math.floor(viewer.x) + SCAN_RADIUS_HORIZONTAL,
      y: Math.min(319, Math.floor(viewer.y) + SCAN_RADIUS_VERTICAL),
      z: Math.floor(viewer.z) + SCAN_RADIUS_HORIZONTAL,
    };

    let found;
    try {
      found = dimension.getBlocks(
        new BlockVolume(min, max),
        { includeTypes: CAMPFIRE_ID_LIST },
        true
      );
    } catch {
      continue;
    }

    for (const location of found.getBlockLocationIterator()) {
      rememberCampfire(viewer.dimensionId, location.x, location.y, location.z);
    }
  }
}

function runCampfireScan(): void {
  if (!loaded) return;
  const viewers = collectViewers();
  if (viewers.length === 0) return;
  const tick = system.currentTick;
  scanCampfiresAround(viewers);
  for (const [key, spot] of Array.from(campfires.entries())) {
    if (tick - spot.lastSeen > CAMPFIRE_STALE_TICKS) {
      campfires.delete(key);
    }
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
      handleShovelClear(player, dimensionId, bx, by, bz);
    });
  }
});

world.afterEvents.playerPlaceBlock.subscribe((event) => {
  if (CAMPFIRE_IDS.has(event.block.typeId)) {
    rememberCampfire(event.block.dimension.id, event.block.location.x, event.block.location.y, event.block.location.z);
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

system.runInterval(runCampfireScan, SCAN_INTERVAL_TICKS);

// 色を付けていない通常の焚き火には、バニラの煙の代わりにスクリプトから煙を出します。
system.runInterval(() => {
  if (!loaded || campfires.size === 0) return;
  const viewers = collectViewers();
  if (viewers.length === 0) return;

  for (const [key, spot] of campfires) {
    if (signals.has(key)) continue;
    if (!nearViewer(viewers, spot.d, spot.x, spot.y, spot.z)) continue;

    let dimension: Dimension;
    try {
      dimension = getDimension(spot.d);
    } catch {
      continue;
    }

    const block = getBlockSafe(dimension, { x: spot.x, y: spot.y, z: spot.z });
    if (!isLitCampfire(block)) continue;

    const below = getBlockSafe(dimension, { x: spot.x, y: spot.y - 1, z: spot.z });
    spawnNormalSmokePuff(dimension, spot, below?.typeId === "minecraft:hay_block");
  }
}, NORMAL_SMOKE_INTERVAL_TICKS);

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
  system.run(runCampfireScan);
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
          rememberCampfire(dimension.id, bx, by, bz);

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
