"""Generate seamless leather normal and roughness maps for the glove display."""

from pathlib import Path

import numpy as np
from PIL import Image

SIZE = 1024
rng = np.random.default_rng(7)


def blur_periodic(field: np.ndarray, sigma: float) -> np.ndarray:
    fy = np.fft.fftfreq(field.shape[0])[:, None]
    fx = np.fft.fftfreq(field.shape[1])[None, :]
    filt = np.exp(-2.0 * (np.pi**2) * (sigma**2) * (fx**2 + fy**2))
    return np.real(np.fft.ifft2(np.fft.fft2(field) * filt))


def seamless_noise(sigma: float) -> np.ndarray:
    white = rng.normal(size=(SIZE, SIZE))
    smoothed = blur_periodic(white, sigma)
    smoothed -= smoothed.mean()
    smoothed /= max(smoothed.std(), 1e-7)
    return smoothed


# Broad, soft hide undulation + tight pebbled grain.
height = (
    seamless_noise(26.0) * 0.55
    + seamless_noise(9.0) * 0.55
    + seamless_noise(3.4) * 0.5
    + seamless_noise(1.35) * 0.38
)

# Add shallow pores: sparse dimples softened to a few pixels.
pores = np.zeros((SIZE, SIZE), dtype=np.float32)
count = 1800
ys = rng.integers(0, SIZE, count)
xs = rng.integers(0, SIZE, count)
pores[ys, xs] = -rng.uniform(0.6, 1.3, count)
height += blur_periodic(pores, 1.2) * 0.55

# Normalize to a comfortable range.
height -= height.min()
height /= height.max()

# Convert height to tangent-space normals (OpenGL +Y).
strength = 2.9
gy, gx = np.gradient(height)
nx = -gx * strength
ny = gy * strength
nz = np.ones_like(height)
length = np.sqrt(nx * nx + ny * ny + nz * nz)
nx /= length
ny /= length
nz /= length

normal = np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, nz * 0.5 + 0.5], axis=-1)
normal_u8 = np.clip(normal * 255.0, 0, 255).astype(np.uint8)

out = Path("public/textures")
out.mkdir(parents=True, exist_ok=True)
Image.fromarray(normal_u8, "RGB").save(out / "leather-normal.png", optimize=True)

# Roughness variation: slightly glossier in the valleys, matte on the raised grain.
rough = 0.78 + (height - 0.5) * 0.22
rough += rng.normal(scale=0.012, size=(SIZE, SIZE))
rough_u8 = np.clip(rough * 255.0, 0, 255).astype(np.uint8)
Image.fromarray(rough_u8, "L").save(out / "leather-roughness.png", optimize=True)

print("wrote public/textures/leather-normal.png and leather-roughness.png")
