export interface DyeColor {
  itemId: string;
  key: string;
  label: string;
  code: string;
  rgb: readonly [number, number, number];
}

/**
 * 染料 16 色。rgb は煙用に少し見えやすい値へ寄せています
 * （特に黒・灰色は空気中で消えないよう明るめ）。
 */
export const DYE_COLORS: readonly DyeColor[] = [
  { itemId: "minecraft:white_dye", key: "white", label: "白", code: "§f", rgb: [0.96, 0.98, 0.98] },
  { itemId: "minecraft:light_gray_dye", key: "light_gray", label: "薄灰", code: "§7", rgb: [0.68, 0.69, 0.68] },
  { itemId: "minecraft:gray_dye", key: "gray", label: "灰", code: "§8", rgb: [0.44, 0.46, 0.47] },
  { itemId: "minecraft:black_dye", key: "black", label: "黒", code: "§0", rgb: [0.18, 0.18, 0.21] },
  { itemId: "minecraft:brown_dye", key: "brown", label: "茶", code: "§6", rgb: [0.50, 0.35, 0.16] },
  { itemId: "minecraft:red_dye", key: "red", label: "赤", code: "§c", rgb: [0.90, 0.22, 0.20] },
  { itemId: "minecraft:orange_dye", key: "orange", label: "橙", code: "§6", rgb: [0.96, 0.50, 0.13] },
  { itemId: "minecraft:yellow_dye", key: "yellow", label: "黄", code: "§e", rgb: [0.96, 0.86, 0.20] },
  { itemId: "minecraft:lime_dye", key: "lime", label: "黄緑", code: "§a", rgb: [0.50, 0.85, 0.15] },
  { itemId: "minecraft:green_dye", key: "green", label: "緑", code: "§2", rgb: [0.28, 0.58, 0.24] },
  { itemId: "minecraft:cyan_dye", key: "cyan", label: "青緑", code: "§3", rgb: [0.14, 0.62, 0.64] },
  { itemId: "minecraft:light_blue_dye", key: "light_blue", label: "空色", code: "§b", rgb: [0.35, 0.75, 0.92] },
  { itemId: "minecraft:blue_dye", key: "blue", label: "青", code: "§9", rgb: [0.22, 0.35, 0.85] },
  { itemId: "minecraft:purple_dye", key: "purple", label: "紫", code: "§5", rgb: [0.53, 0.24, 0.72] },
  { itemId: "minecraft:magenta_dye", key: "magenta", label: "赤紫", code: "§d", rgb: [0.82, 0.28, 0.80] },
  { itemId: "minecraft:pink_dye", key: "pink", label: "桃", code: "§d", rgb: [0.95, 0.52, 0.68] },
];

export const DYE_INDEX_BY_ITEM_ID = new Map<string, number>(
  DYE_COLORS.map((color, index) => [color.itemId, index])
);

const DYE_INDEX_BY_KEY = new Map<string, number>(
  DYE_COLORS.map((color, index) => [color.key, index])
);

export function findDyeIndex(input: string): number | undefined {
  const normalized = input.trim().toLowerCase().replace(/^minecraft:/, "");
  const byKey = DYE_INDEX_BY_KEY.get(normalized) ?? DYE_INDEX_BY_KEY.get(normalized.replace(/-/g, "_"));
  if (byKey !== undefined) return byKey;

  const byItemId = DYE_INDEX_BY_ITEM_ID.get(`minecraft:${normalized}_dye`);
  if (byItemId !== undefined) return byItemId;

  if (/^\d+$/.test(normalized)) {
    const index = Number(normalized);
    if (Number.isInteger(index) && index >= 0 && index < DYE_COLORS.length) {
      return index;
    }
  }
  return undefined;
}

export function colorAt(index: number): DyeColor | undefined {
  return DYE_COLORS[index];
}

export interface StoredSignal {
  d: string;
  x: number;
  y: number;
  z: number;
  c: number;
}

export function signalKey(dimensionId: string, x: number, y: number, z: number): string {
  return `${dimensionId}|${x},${y},${z}`;
}

export function parseStoredSignals(raw: unknown): StoredSignal[] {
  if (typeof raw !== "string" || raw.length === 0) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const result: StoredSignal[] = [];
  const seen = new Set<string>();
  for (const entry of parsed) {
    if (typeof entry !== "object" || entry === null) continue;
    const value = entry as Record<string, unknown>;
    const d = value.d;
    const x = value.x;
    const y = value.y;
    const z = value.z;
    const c = value.c;
    if (
      typeof d !== "string" ||
      d.length === 0 ||
      typeof x !== "number" ||
      !Number.isFinite(x) ||
      typeof y !== "number" ||
      !Number.isFinite(y) ||
      typeof z !== "number" ||
      !Number.isFinite(z) ||
      typeof c !== "number" ||
      !Number.isInteger(c) ||
      c < -1 ||
      c >= DYE_COLORS.length
    ) {
      continue;
    }

    const signal: StoredSignal = {
      d,
      x: Math.floor(x),
      y: Math.floor(y),
      z: Math.floor(z),
      c,
    };
    const key = signalKey(signal.d, signal.x, signal.y, signal.z);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(signal);
  }
  return result;
}

/** 同じ日の同じディメンションでは、すべての狼煙が同じ方向へなびくようにします。 */
export function windFor(day: number, dimensionId: string): { x: number; z: number } {
  let hash = 0;
  for (let i = 0; i < dimensionId.length; i += 1) {
    hash = (hash * 31 + dimensionId.charCodeAt(i)) % 360;
  }
  const angle = day * 0.52 + (hash * Math.PI) / 180;
  const strength = 0.05 + 0.015 * Math.sin(day * 0.9 + hash * 0.1);
  return {
    x: Math.cos(angle) * strength,
    z: Math.sin(angle) * strength,
  };
}
