import numpy as np

from app.services.comparison.pose import PoseSequence
from app.services.comparison.pose_track import TRACK_LANDMARKS, build_pose_track


def _sequence(frames: int = 2) -> PoseSequence:
    points = np.zeros((frames, 33, 2))
    points[:, :, 0] = 320.0  # middle of a 640 px wide frame
    points[:, :, 1] = 120.0  # quarter of a 480 px high frame
    return PoseSequence(
        points=points,
        visibility=np.ones((frames, 33)),
        detected=np.ones(frames, dtype=bool),
        fps=30.0,
        width=640,
        height=480,
    )


def test_positions_are_fractions_of_the_frame():
    track = build_pose_track(_sequence())

    assert track["fps"] == 30.0
    assert (track["width"], track["height"]) == (640, 480)
    assert track["landmarks"] == list(TRACK_LANDMARKS)
    assert len(track["frames"]) == 2
    assert track["frames"][0] == [0.5, 0.25] * len(TRACK_LANDMARKS)


def test_frames_without_a_person_are_empty():
    seq = _sequence()
    seq.detected[1] = False
    seq.points[1] = np.nan

    track = build_pose_track(seq)

    assert track["frames"][1] is None
    assert track["frames"][0] is not None


def test_points_that_are_not_clearly_visible_are_left_out():
    seq = _sequence(1)
    seq.visibility[0, TRACK_LANDMARKS[1]] = 0.1

    flat = build_pose_track(seq)["frames"][0]

    assert flat[2:4] == [None, None]
    assert flat[0:2] == [0.5, 0.25]


def test_track_is_plain_json():
    import json

    track = build_pose_track(_sequence())

    assert json.loads(json.dumps(track)) == track
