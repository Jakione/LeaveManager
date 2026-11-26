import re

DEFAULT_PALETTE = ["#9b4d96", "#2e7d32", "#1565c0", "#d84315", "#6a1b9a", "#00838f"]
FALLBACK_COLOR = "#9b4d96"
HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def get_default_color(user_id):
    """Return a deterministic default hex color from DEFAULT_PALETTE for a given user_id."""
    if user_id is None or not DEFAULT_PALETTE:
        return FALLBACK_COLOR

    if isinstance(user_id, bool):
        numeric_id = int(user_id)
    elif isinstance(user_id, int):
        numeric_id = abs(user_id)
    else:
        numeric_id = sum((idx + 1) * ord(char) for idx, char in enumerate(str(user_id)))

    color_index = numeric_id % len(DEFAULT_PALETTE)
    return DEFAULT_PALETTE[color_index]
