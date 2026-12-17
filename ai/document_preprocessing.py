from __future__ import annotations

import cv2
import numpy as np


def preprocess(image: np.ndarray) -> tuple[np.ndarray, list[str]]:
    """Photometric normalization only; never resample/warp evidence geometry."""
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image.copy()
    ops = []
    # Mild illumination flattening, avoiding aggressive local warping.
    background = cv2.GaussianBlur(gray, (0, 0), max(15, min(gray.shape) / 18))
    corrected = cv2.divide(gray, np.maximum(background, 1), scale=180)
    if float(np.std(corrected)) > 2:
        gray = corrected
        ops.append("illumination normalization")
    denoised = cv2.fastNlMeansDenoising(gray, None, h=5, templateWindowSize=7, searchWindowSize=21)
    if float(np.mean(np.abs(denoised.astype(float) - gray.astype(float)))) > .3:
        gray = denoised
        ops.append("mild noise reduction")
    # CLAHE is local contrast only and keeps pixel locations unchanged.
    enhanced = cv2.createCLAHE(clipLimit=1.5, tileGridSize=(8, 8)).apply(gray)
    if float(np.mean(np.abs(enhanced.astype(float) - gray.astype(float)))) > 1:
        gray = enhanced
        ops.append("local contrast enhancement")
    return gray, ops
