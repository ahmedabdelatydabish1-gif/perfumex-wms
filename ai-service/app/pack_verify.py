"""Pack verification spike (tasks20 T217, T186): which reference product is in the photo?

ORB features of the photo are matched against one reference image per product version (e.g. EDP 100 ml, EDP 50 ml, tester). The
reference with the most good matches wins when it is clearly ahead of the second; otherwise the answer is "unsure" and a person
looks. OpenCV only (Apache-2.0), no trained model. Bottles of the same design in two sizes look alike: the spike measures this.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import cv2

MIN_GOOD = 15
MARGIN = 1.3


def _features(image):
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    scale = 800 / max(gray.shape)
    if scale < 1:
        gray = cv2.resize(gray, None, fx=scale, fy=scale)
    orb = cv2.ORB_create(nfeatures=1500)
    return orb.detectAndCompute(gray, None)


def _good_matches(d1, d2) -> int:
    if d1 is None or d2 is None or len(d1) < 2 or len(d2) < 2:
        return 0
    matcher = cv2.BFMatcher(cv2.NORM_HAMMING)
    pairs = matcher.knnMatch(d1, d2, k=2)
    return sum(1 for p in pairs if len(p) == 2 and p[0].distance < 0.75 * p[1].distance)


def identify(photo: Path, references: dict[str, Path]) -> dict[str, Any]:
    image = cv2.imread(str(photo))
    if image is None:
        raise ValueError("The photo cannot be read.")
    _, desc = _features(image)
    scores = {}
    for ref_id, ref_path in references.items():
        ref = cv2.imread(str(ref_path))
        if ref is None:
            continue
        scores[ref_id] = _good_matches(desc, _features(ref)[1])
    ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
    if not ranked or ranked[0][1] < MIN_GOOD:
        return {"match": None, "status": "unsure", "scores": scores}
    best, best_score = ranked[0]
    second = ranked[1][1] if len(ranked) > 1 else 0
    if second and best_score < MARGIN * second:
        return {"match": None, "status": "unsure", "scores": scores}
    return {"match": best, "status": "matched", "scores": scores}


def verify(photo: Path, expected_ref: str, references: dict[str, Path]) -> dict[str, Any]:
    """For the pack station: pass only when the photo matches the expected version; a different version is a fail, unsure goes to a person."""
    result = identify(photo, references)
    if result["status"] == "unsure":
        result["verdict"] = "person-check"
    else:
        result["verdict"] = "pass" if result["match"] == expected_ref else "wrong-version"
    return result
