"""Where the patient's joints are in every frame, for drawing them over the session video.

The analysis already knows which joints deviate too far and when (the error segments of the
report). This track only says where those joints are on screen, so the player can draw the
skeleton and paint the joints of an active error red. It is stored with the session, apart from
the report, because it is far larger than the report itself.
"""

import numpy as np

from app.services.comparison.pose import PoseSequence

TRACK_VERSION = 1
# Nose, shoulders, elbows, wrists, hips, knees and ankles: every point of the analysed joints
# and enough of the body around them to read the pose.
TRACK_LANDMARKS = (0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28)
# Same threshold as the analysis: a point it would not trust is not drawn either.
MIN_VISIBILITY = 0.4
# Three decimals of the frame size is about a pixel on a 1080p video.
DECIMALS = 3


def build_pose_track(seq: PoseSequence) -> dict:
    """Landmark positions per frame, as fractions of the frame (0..1).

    `frames[i]` is None when no person was found in frame i; otherwise it is a flat list
    `[x, y, x, y, ...]` in the order of `landmarks`, with None for a point that was not
    clearly visible.
    """
    width, height = seq.width, seq.height
    frames: list[list[float | None] | None] = []
    for points, visibility, detected in zip(seq.points, seq.visibility, seq.detected, strict=True):
        if not detected or width <= 0 or height <= 0:
            frames.append(None)
            continue
        flat: list[float | None] = []
        for index in TRACK_LANDMARKS:
            x, y = points[index]
            if visibility[index] < MIN_VISIBILITY or not (np.isfinite(x) and np.isfinite(y)):
                flat.extend((None, None))
            else:
                flat.extend((round(float(x) / width, DECIMALS), round(float(y) / height, DECIMALS)))
        frames.append(flat)

    return {
        "version": TRACK_VERSION,
        "fps": round(float(seq.fps), 3),
        "width": int(width),
        "height": int(height),
        "landmarks": list(TRACK_LANDMARKS),
        "frames": frames,
    }
