"""tasks20 T163, T167: the detectors really run on a clip. The clip here is synthetic (boxes moving down over a plain background),
made in the test; it checks the counting logic, not accuracy on real dock footage."""

import base64

import cv2
import numpy as np
import pytest

from app import vision


def make_clip(path, boxes=3, frames_per_box=40, size=(320, 240)):
    w, h = size
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"MJPG"), 20, (w, h))
    background = np.full((h, w, 3), 90, np.uint8)
    for _ in range(30):  # background only, so the subtractor learns it
        writer.write(background.copy())
    for _b in range(boxes):
        for f in range(frames_per_box):
            frame = background.copy()
            y = int(-60 + f * (h + 120) / frames_per_box)
            cv2.rectangle(frame, (120, y), (200, y + 60), (20, 200, 240), -1)
            writer.write(frame)
        for _ in range(10):
            writer.write(background.copy())
    writer.release()


@pytest.fixture()
def clips(tmp_path, monkeypatch):
    monkeypatch.setenv("VISION_CLIPS_DIR", str(tmp_path))
    return tmp_path


def test_line_count_counts_each_box_crossing_once(clips):
    make_clip(clips / "dock.avi", boxes=3)
    result = vision.process("line-count", "dock.avi")
    assert result["count"] == 3
    assert result["detector"] == "mog2-line-count"
    assert result["facesBlurred"] is True
    assert base64.b64decode(result["snapshotBase64"])[:2] == b"\xff\xd8"


def test_a_clip_outside_the_folder_is_refused(clips):
    with pytest.raises(FileNotFoundError):
        vision.process("line-count", "../secret.avi")


def test_presence_on_an_empty_scene_finds_nobody(clips):
    make_clip(clips / "empty.avi", boxes=0)
    result = vision.process("presence", "empty.avi")
    assert result["count"] == 0


def test_blur_faces_returns_the_same_size():
    frame = np.zeros((120, 160, 3), np.uint8)
    out, faces = vision.blur_faces(frame)
    assert out.shape == frame.shape
    assert faces == 0
