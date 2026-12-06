import cv2
import numpy as np


def pixelize_image(stream, max_size=30):
    encoded = np.frombuffer(stream.read(), dtype=np.uint8)
    if not encoded.size:
        raise ValueError("画像が空です")
    image = cv2.imdecode(encoded, cv2.IMREAD_UNCHANGED)
    if image is None:
        raise ValueError("画像を読み込めませんでした")
    if image.ndim == 2:
        image = cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
    if image.shape[0] * image.shape[1] > 16_000_000:
        raise ValueError("画像のサイズが大きすぎます")
    if image.shape[2] == 4:
        image[image[:, :, 3] == 0] = [255, 255, 255, 255]
    elif image.shape[2] != 3:
        raise ValueError("この画像形式には対応していません")

    height, width = image.shape[:2]
    image = cv2.resize(image, (max(1, int(width * 0.2)), max(1, int(height * 0.2))))
    image = cv2.resize(image, (width, height), interpolation=cv2.INTER_NEAREST)
    pixels = image.reshape(-1, image.shape[2]).astype(np.float32)
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 10, 1.0)
    _, labels, centers = cv2.kmeans(
        pixels, min(8, len(pixels)), None, criteria, 10, cv2.KMEANS_RANDOM_CENTERS
    )
    image = np.uint8(centers)[labels.flatten()].reshape(image.shape)
    scale = min(max_size / width, max_size / height)
    image = cv2.resize(
        image, (max(1, round(width * scale)), max(1, round(height * scale))),
        interpolation=cv2.INTER_NEAREST,
    )
    return cv2.cvtColor(image, cv2.COLOR_BGR2RGB).tolist()
