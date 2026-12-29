#!/usr/bin/env python3
"""色付き狼煙のパックアイコンをドット絵で生成する。"""

from __future__ import annotations

from pathlib import Path
from PIL import Image
from natunoa_brand import apply_brand_file

ROOT = Path(__file__).resolve().parent.parent
BP = ROOT / "packs" / "BP"
RP = ROOT / "packs" / "RP"
ART = ROOT / "art"

BG = (27, 34, 48, 255)

IRON_HI = (234, 238, 242, 255)
IRON = (205, 211, 219, 255)
IRON_MID = (182, 190, 201, 255)
IRON_SEAM = (139, 148, 163, 255)
IRON_DARK = (103, 112, 126, 255)

WOOD_OUT = (42, 27, 18, 255)
WOOD = (122, 74, 38, 255)
WOOD_LIGHT = (166, 103, 55, 255)

FIRE_OUT = (232, 90, 42, 255)
FIRE_MID = (255, 158, 46, 255)
FIRE_IN = (255, 225, 90, 255)
FIRE_CORE = (255, 246, 196, 255)

TRAILS = {
    "r": (232, 93, 93),
    "y": (242, 201, 76),
    "g": (94, 207, 103),
    "c": (65, 196, 220),
    "m": (210, 91, 208),
}


def shade(color: tuple[int, int, int], factor: float) -> tuple[int, int, int, int]:
    return tuple(max(0, min(255, round(c * factor))) for c in color) + (255,)


def draw_puff(px, x0: int, y0: int, size: int, base: tuple[int, int, int]) -> None:
    color = base + (255,)
    light = shade(base, 1.28)
    dark = shade(base, 0.72)

    if size == 4:
        shape = [
            ".XX.",
            "XXXX",
            "XXXX",
            ".XX.",
        ]
    elif size == 3:
        shape = [
            ".XX",
            "XXX",
            "XX.",
        ]
    else:
        shape = [
            "XX",
            "XX",
        ]

    for dy, row in enumerate(shape):
        for dx, ch in enumerate(row):
            if ch == "X":
                px[x0 + dx, y0 + dy] = color

    # 左上を明るく、右下を暗くしてドット絵らしい立体感を出す
    if size == 4:
        px[x0 + 1, y0] = light
        px[x0, y0 + 1] = light
        px[x0 + 1, y0 + 1] = light
        px[x0 + 2, y0 + 1] = dark
        px[x0 + 3, y0 + 2] = dark
        px[x0 + 2, y0 + 3] = dark
        px[x0 + 1, y0 + 3] = light
    elif size == 3:
        px[x0 + 1, y0] = light
        px[x0, y0 + 1] = light
        px[x0 + 1, y0 + 1] = light
        px[x0 + 2, y0 + 1] = dark
        px[x0 + 1, y0 + 2] = dark
    else:
        px[x0 + 1, y0] = light
        px[x0 + 1, y0 + 1] = dark


def smoke_icon() -> Image.Image:
    img = Image.new("RGBA", (32, 32), BG)
    px = img.load()

    # 鉄ブロックの床
    for y in range(28, 32):
        for x in range(32):
            if y == 28:
                color = IRON_HI
            elif y == 31:
                color = IRON_DARK
            elif x % 8 == 0 or (x % 8 == 7 and y >= 30):
                color = IRON_SEAM
            elif (x + y) % 7 == 0 and y == 30:
                color = IRON_MID
            else:
                color = IRON
            px[x, y] = color

    # 上段の煙の塊（4x4）
    for key, (x, y) in {
        "r": (2, 3),
        "y": (8, 2),
        "g": (14, 2),
        "c": (20, 2),
        "m": (26, 3),
    }.items():
        draw_puff(px, x, y, 4, TRAILS[key])

    # 中段の煙の塊（4x4）
    for key, (x, y) in {
        "r": (3, 8),
        "y": (8, 7),
        "g": (14, 7),
        "c": (20, 7),
        "m": (25, 8),
    }.items():
        draw_puff(px, x, y, 4, TRAILS[key])

    # 下段の煙の塊（3x3）
    for key, (x, y) in {
        "r": (5, 13),
        "y": (10, 12),
        "g": (15, 11),
        "c": (19, 12),
        "m": (23, 13),
    }.items():
        draw_puff(px, x, y, 3, TRAILS[key])

    # 火元近くの小さな煙（2x2）
    for key, (x, y) in {
        "r": (8, 17),
        "y": (11, 16),
        "g": (14, 16),
        "c": (17, 16),
        "m": (20, 17),
    }.items():
        draw_puff(px, x, y, 2, TRAILS[key])

    # 薪（X 字に組んだ太い対角線）
    log_cells: set[tuple[int, int]] = set()
    for t in range(9):
        x1 = 9 + t
        x2 = 22 - t
        y = 23 + t // 2
        for dx in (0, 1):
            log_cells.add((x1 + dx, y))
            log_cells.add((x2 - dx, y))
    for x, y in log_cells:
        if 0 <= x < 32 and 0 <= y < 28:
            if (x, y) in ((9, 23), (10, 23), (21, 23), (22, 23), (9, 27), (10, 27), (21, 27), (22, 27)):
                px[x, y] = WOOD_LIGHT
            else:
                px[x, y] = WOOD
    for x, y in list(log_cells):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < 32 and 0 <= ny < 28 and (nx, ny) not in log_cells and ny >= 22:
                px[nx, ny] = WOOD_OUT

    # 炎
    flame = [
        "..AA..",
        ".RAAR.",
        ".RAAR.",
        "RAAYAR",
        "RAYWYR",
        "RAYYAR",
        "RAAYAR",
        "RRAAAR",
    ]
    palette = {
        "R": FIRE_OUT,
        "A": FIRE_MID,
        "Y": FIRE_IN,
        "W": FIRE_CORE,
    }
    for row_index, row in enumerate(flame):
        for col_index, ch in enumerate(row):
            if ch == ".":
                continue
            px[13 + col_index, 16 + row_index] = palette[ch]

    # 小さな火の粉
    px[22, 19] = FIRE_MID
    px[9, 20] = FIRE_IN

    return img


def main() -> None:
    ART.mkdir(parents=True, exist_ok=True)
    icon = smoke_icon()
    icon.resize((1024, 1024), Image.NEAREST).save(ART / "pack_icon_1024.png")
    icon.resize((512, 512), Image.NEAREST).save(ART / "pack_icon_512.png")
    icon.resize((128, 128), Image.NEAREST).save(BP / "pack_icon.png")
    icon.resize((128, 128), Image.NEAREST).save(RP / "pack_icon.png")
    print("smoke-signal art generated")


if __name__ == "__main__":
    main()
    apply_brand_file(ART / "pack_icon_1024.png")
    apply_brand_file(ART / "pack_icon_512.png")
    apply_brand_file(BP / "pack_icon.png")
    apply_brand_file(RP / "pack_icon.png")
