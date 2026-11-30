"""Vision on sample clips (docs/AI_HOOKUP.md CP-4, tasks20 T163, T167, T169, T170).

The detectors really run on the clip (OpenCV, no model weights):
- line-count: background subtraction (MOG2), blobs above a minimum area, centroid tracking, and a count of the tracks that cross a
  virtual line. Used for pallets and cartons at the dock (T167) and for goods leaving through an exit (T169).
- presence: the OpenCV HOG people detector, frame by frame (T170).
Every snapshot that leaves this service has faces blurred (Haar cascade, T163); raw video is never sent, only events.
The results are counts with a confidence; the backend's rules decide what a mismatch means, and a person resolves it.
"""

from __future__ import annotations

import base64
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import cv2
import numpy as np

KINDS = ("line-count", "presence")


@dataclass
class Track:
    id: int
    centroid: tuple[float, float]
    first_y: float
    missed: int = 0
    counted: bool = False
    path: list[tuple[float, float]] = field(default_factory=list)


def clips_root() -> Path:
    return Path(os.environ.get("VISION_CLIPS_DIR", "eval/clips")).resolve()


def resolve_clip(clip_key: str) -> Path:
    """The clip key is a file name under VISION_CLIPS_DIR; anything that escapes that folder is refused."""
    root = clips_root()
    path = (root / clip_key).resolve()
    if root not in path.parents or not path.is_file():
        raise FileNotFoundError(clip_key)
    return path


def blur_faces(frame: np.ndarray) -> tuple[np.ndarray, int]:
    cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    faces = cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=4, minSize=(24, 24))
    out = frame.copy()
    for (x, y, w, h) in faces:
        roi = out[y:y + h, x:x + w]
        out[y:y + h, x:x + w] = cv2.GaussianBlur(roi, (51, 51), 30)
    return out, len(faces)


def snapshot(frame: np.ndarray) -> dict[str, Any]:
    blurred, faces = blur_faces(frame)
    small = cv2.resize(blurred, (640, int(640 * blurred.shape[0] / blurred.shape[1])))
    ok, jpg = cv2.imencode(".jpg", small, [cv2.IMWRITE_JPEG_QUALITY, 80])
    if not ok:
        return {"snapshotBase64": None, "facesBlurred": True, "facesFound": faces}
    return {"snapshotBase64": base64.b64encode(jpg.tobytes()).decode("ascii"), "facesBlurred": True, "facesFound": faces}


def count_line_crossings(path: Path, line_ratio: float = 0.5, min_area_ratio: float = 0.01, frame_step: int = 2) -> dict[str, Any]:
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        raise ValueError("The clip cannot be opened.")
    subtractor = cv2.createBackgroundSubtractorMOG2(history=300, varThreshold=32, detectShadows=True)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    tracks: list[Track] = []
    next_id = 1
    count = 0
    frames = 0
    best_frame = None
    best_blobs = -1
    blob_sizes: list[int] = []
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        frames += 1
        if frames % frame_step:
            continue
        h, w = frame.shape[:2]
        line_y = h * line_ratio
        mask = subtractor.apply(frame)
        _, mask = cv2.threshold(mask, 200, 255, cv2.THRESH_BINARY)  # drop shadows (127)
        mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)
        mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel, iterations=2)
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        blobs = [c for c in contours if cv2.contourArea(c) >= min_area_ratio * w * h]
        centroids = []
        for c in blobs:
            x, y, bw, bh = cv2.boundingRect(c)
            centroids.append((x + bw / 2, y + bh / 2))
            blob_sizes.append(bw * bh)
        if len(blobs) > best_blobs:
            best_blobs, best_frame = len(blobs), frame
        # Greedy nearest-centroid matching.
        unmatched = list(range(len(centroids)))
        max_jump = 0.15 * max(w, h)
        for t in tracks:
            if not unmatched:
                t.missed += 1
                continue
            j = min(unmatched, key=lambda k: (centroids[k][0] - t.centroid[0]) ** 2 + (centroids[k][1] - t.centroid[1]) ** 2)
            dist = ((centroids[j][0] - t.centroid[0]) ** 2 + (centroids[j][1] - t.centroid[1]) ** 2) ** 0.5
            if dist > max_jump:
                t.missed += 1
                continue
            prev_y = t.centroid[1]
            t.centroid, t.missed = centroids[j], 0
            t.path.append(centroids[j])
            unmatched.remove(j)
            if not t.counted and (prev_y - line_y) * (t.centroid[1] - line_y) < 0:
                t.counted = True
                count += 1
        for j in unmatched:
            tracks.append(Track(next_id, centroids[j], centroids[j][1], path=[centroids[j]]))
            next_id += 1
        tracks = [t for t in tracks if t.missed <= 8]
    cap.release()
    if frames == 0:
        raise ValueError("The clip has no frames.")
    # Confidence falls when many blobs appear at once (merging and splitting make the count unsure).
    confidence = 0.9 if best_blobs <= 2 else 0.75 if best_blobs <= 4 else 0.55
    result: dict[str, Any] = {"count": count, "framesRead": frames, "confidence": confidence, "detector": "mog2-line-count"}
    if best_frame is not None:
        result.update(snapshot(best_frame))
    return result


def detect_presence(path: Path, frame_step: int = 10) -> dict[str, Any]:
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        raise ValueError("The clip cannot be opened.")
    hog = cv2.HOGDescriptor()
    hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
    frames = 0
    frames_with_people = 0
    max_people = 0
    best_frame = None
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        frames += 1
        if frames % frame_step:
            continue
        scale = 640 / frame.shape[1]
        small = cv2.resize(frame, (640, int(frame.shape[0] * scale)))
        rects, weights = hog.detectMultiScale(small, winStride=(8, 8), padding=(8, 8), scale=1.05)
        people = sum(1 for wgt in np.ravel(weights) if wgt > 0.5) if len(rects) else 0
        if people:
            frames_with_people += 1
            if people > max_people:
                max_people, best_frame = people, frame
    cap.release()
    if frames == 0:
        raise ValueError("The clip has no frames.")
    sampled = max(1, frames // frame_step)
    result: dict[str, Any] = {
        "count": max_people,
        "framesRead": frames,
        "presenceRatio": round(frames_with_people / sampled, 3),
        "confidence": 0.8 if frames_with_people >= 2 else 0.5,
        "detector": "hog-people",
    }
    if best_frame is not None:
        result.update(snapshot(best_frame))
    return result


def process(kind: str, clip_key: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
    if kind not in KINDS:
        raise ValueError(f"Unknown vision kind {kind!r}.")
    path = resolve_clip(clip_key)
    params = params or {}
    if kind == "line-count":
        return count_line_crossings(path, float(params.get("lineRatio", 0.5)), float(params.get("minAreaRatio", 0.01)))
    return detect_presence(path)
