#!/usr/bin/env python3
"""Generate crisp red shield PNG icons (16, 48, 128) using Python stdlib only."""

import math
import struct
import zlib
from pathlib import Path

ICONS_DIR = Path(__file__).resolve().parent.parent / "icons"
ICONS_DIR.mkdir(parents=True, exist_ok=True)


def write_png(path: Path, width: int, height: int, rgba_rows: list[bytes]) -> None:
    def chunk(chunk_type: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", crc)

    raw = b"".join(b"\x00" + row for row in rgba_rows)
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )
    path.write_bytes(png)


def render_icon(size: int) -> list[bytes]:
    rows: list[bytes] = []
    for y in range(size):
        row = bytearray()
        ny = (y + 0.5) / size * 2.0 - 1.0  # -1..1
        for x in range(size):
            nx = (x + 0.5) / size * 2.0 - 1.0  # -1..1

            # Shield silhouette in normalized coordinates
            ax = abs(nx)
            in_shield = False
            if -0.86 <= ny <= 0.88:
                if ny < 0.05:
                    max_x = 0.78 - 0.06 * max(0.0, (-0.55 - ny) * 2.0)
                    top_curve = -0.86 + 0.14 * (ax / 0.78) ** 2
                    in_shield = ax <= max_x and ny >= top_curve
                else:
                    t = (ny - 0.05) / 0.83
                    max_x = 0.78 * (1.0 - t ** 1.45)
                    in_shield = ax <= max_x

            if not in_shield:
                row.extend((0, 0, 0, 0))
                continue

            # Subtle gradient red shield
            grad = max(0.0, min(1.0, (ny + 0.9) / 1.8))
            r = int(239 - 65 * grad)
            g = int(68 - 40 * grad)
            b = int(68 - 35 * grad)

            # White "0" / shield slash emblem in center
            dist = math.hypot(nx / 0.34, (ny + 0.04) / 0.44)
            in_ring = 0.58 <= dist <= 1.0
            in_slash = abs((nx * 1.1) + (ny + 0.04)) < 0.14 and dist <= 0.96

            if in_ring or in_slash:
                row.extend((248, 250, 252, 255))
            else:
                row.extend((r, g, b, 255))

        rows.append(bytes(row))
    return rows


def main() -> None:
    for size in (16, 48, 128):
        out = ICONS_DIR / f"icon{size}.png"
        write_png(out, size, size, render_icon(size))
        print(f"[icon] generated {out.name} ({size}x{size})")


if __name__ == "__main__":
    main()
