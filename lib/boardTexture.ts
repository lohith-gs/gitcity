import * as THREE from "three";

/**
 * Neon signboard texture: the file's name in glowing text with a border,
 * tinted to the building's color. One per billboard, disposed with it.
 */
export function createBoardTexture(text: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#070910";
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.strokeRect(6, 6, 244, 84);

  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Shrink the font until the full name fits — no ellipsis.
  let size = 30;
  ctx.font = `bold ${size}px ui-monospace, Menlo, monospace`;
  while (size > 12 && ctx.measureText(text).width > 224) {
    size -= 2;
    ctx.font = `bold ${size}px ui-monospace, Menlo, monospace`;
  }
  ctx.fillText(text, 128, 50);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
