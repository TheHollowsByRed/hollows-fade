"""Classify opaque Phantom fixtures using a source-only border reference."""
from collections import Counter


def verify_opaque_boundary(source, export):
    width, height = source.size
    original = source.tobytes()
    output = export.tobytes()
    rows = [None] * height
    columns = [None] * width
    # Highlighted perimeter pixels bound the logo independently of the
    # engine's 22-level colour tolerance, fill and core geometry.
    for y in range(height):
        for x in range(width):
            offset = (y * width + x) * 4
            if max(original[offset:offset + 3]) <= 65:
                continue
            rows[y] = (rows[y][0] if rows[y] else x, x)
            columns[x] = (columns[x][0] if columns[x] else y, y)

    counts = Counter()
    for y, row in enumerate(rows):
        for x, column in enumerate(columns):
            offset = (y * width + x) * 4
            inward = max(
                min(x - row[0], row[1] - x) if row else -max(width, height),
                min(y - column[0], column[1] - y) if column else -max(width, height),
            )
            rgba = output[offset:offset + 4]
            alpha = rgba[3]
            before = original[offset:offset + 4]
            if inward >= 0:
                assert rgba == before, ('changed border or interior', x, y)
                counts['border' if inward == 0 else 'interior'] += 1
                if before[:3] == b'\0\0\0':
                    counts['pure black'] += 1
            elif inward < -8:
                assert alpha == 0, ('visible exterior', x, y)
                counts['exterior'] += 1
            else:
                counts['transition'] += 1
                if alpha == 255:
                    assert rgba == before, ('changed solid transition', x, y)
                if 0 < alpha < 255:
                    counts['fractional edge'] += 1
                    for channel in range(3):
                        assert round(rgba[channel] * alpha / 255) <= before[channel] + 1, (
                            'edge brightened over black', x, y,
                        )
    assert counts['fractional edge'] and counts['pure black'] and counts['border'] and counts['exterior']
    return dict(counts)
