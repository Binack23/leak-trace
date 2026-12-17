from __future__ import annotations

import cv2
import numpy as np


def assess_image(image: np.ndarray) -> dict:
    """Return reproducible image metrics without changing the evidence image."""
    if image is None or image.size == 0:
        raise ValueError("image is empty")
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    h, w = gray.shape[:2]
    blur = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    brightness = float(np.mean(gray))
    contrast = float(np.std(gray))
    edges = cv2.Canny(gray, 60, 160)
    edge_density = float(np.count_nonzero(edges) / edges.size)
    issues = []
    if min(w, h) < 700 or w * h < 500_000:
        issues.append("low resolution")
    if blur < 45:
        issues.append("possible blur")
    if brightness < 65:
        issues.append("poor lighting: image is dark")
    elif brightness > 225:
        issues.append("poor lighting: image is overexposed")
    if contrast < 35:
        issues.append("low contrast")
    if edge_density < 0.008:
        issues.append("insufficient visible document content")
    # A quadrilateral is informational only; decoder performs its own registration.
    contours, _ = cv2.findContours(edges, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    quads = []
    for c in sorted(contours, key=cv2.contourArea, reverse=True)[:40]:
        peri = cv2.arcLength(c, True)
        approx = cv2.approxPolyDP(c, .02 * peri, True)
        if len(approx) == 4 and cv2.contourArea(approx) > .12 * w * h:
            quads.append(approx.reshape(4, 2))
            break
    perspective = False
    if quads:
        pts = quads[0].astype(float)
        sides = [np.linalg.norm(pts[i] - pts[(i + 1) % 4]) for i in range(4)]
        perspective = max(sides) / max(min(sides), 1) > 1.35
        if perspective:
            issues.append("possible perspective distortion")
    # Estimate dominant text/edge angle from Hough lines; do not rotate before decoding.
    lines = cv2.HoughLinesP(edges, 1, np.pi / 180, threshold=80,
                             minLineLength=max(40, w // 8), maxLineGap=12)
    angles = []
    if lines is not None:
        for x1, y1, x2, y2 in np.asarray(lines).reshape(-1, 4):
            a = float(np.degrees(np.arctan2(y2 - y1, x2 - x1)))
            if abs(a) < 15:
                angles.append(a)
    skew = float(np.median(angles)) if angles else 0.0
    if abs(skew) > 2:
        issues.append("possible rotation or skew")
    if edge_density > .20:
        issues.append("possible image noise or dense background")
    score = 100
    score -= min(25, max(0, (60 - min(w, h)) / 10))
    score -= min(25, max(0, (80 - blur) / 3))
    score -= min(20, max(0, (45 - contrast) / 2))
    score -= min(20, abs(brightness - 145) / 5)
    score -= min(15, max(0, (.012 - edge_density) * 1000))
    score = round(float(np.clip(score, 0, 100)), 1)
    suitable = min(w, h) >= 400 and edge_density >= .004 and brightness >= 25
    return {"overall_quality": score, "dimensions": {"width": w, "height": h},
            "measurements": {"blur_laplacian_variance": round(blur, 2), "brightness_mean": round(brightness, 2),
                             "contrast_stddev": round(contrast, 2), "edge_density": round(edge_density, 4),
                             "estimated_skew_degrees": round(skew, 2), "perspective_suspected": perspective},
            "issues": issues, "preprocessing_recommended": bool(issues),
            "suitable_for_fingerprint_decoding": bool(suitable)}
