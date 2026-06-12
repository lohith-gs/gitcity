import * as THREE from "three";

// Procedural emissive maps: a grid of windows, some lit warm-yellow, some
// dark. Generated once per variant and shared by every building.

const cache = new Map<string, THREE.CanvasTexture>();

export function getWindowTexture(rows: number, cols: number): THREE.CanvasTexture {
  const key = `${rows}x${cols}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = cols * 8;
  canvas.height = rows * 8;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Deterministic "random" so every page load looks the same.
  let seed = rows * 73 + cols * 31;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = rand() < 0.42;
      if (!lit) continue;
      ctx.fillStyle = rand() < 0.25 ? "#ffd9a0" : "#ffeccb";
      ctx.fillRect(c * 8 + 2, r * 8 + 2, 4, 4);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, texture);
  return texture;
}
