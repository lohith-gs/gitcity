import * as THREE from "three";

// Canvas textures for the Times Square plaza screens.

export interface BoardLine {
  text: string;
  size: number; // px at 512-wide canvas
  color?: string;
}

/** Big neon screen: bordered panel with centered lines of glowing text. */
export function createScreenTexture(
  lines: BoardLine[],
  accent: string,
  width = 512,
  height = 256,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#05070f";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, width - 16, height - 16);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const totalText = lines.reduce((sum, l) => sum + l.size * 1.35, 0);
  let y = (height - totalText) / 2;
  for (const line of lines) {
    // Shrink the font until the full text fits — no ellipsis, ever.
    let size = line.size;
    ctx.font = `bold ${size}px ui-monospace, Menlo, monospace`;
    while (size > 16 && ctx.measureText(line.text).width > width - 56) {
      size -= 2;
      ctx.font = `bold ${size}px ui-monospace, Menlo, monospace`;
    }
    ctx.fillStyle = line.color ?? accent;
    ctx.fillText(line.text, width / 2, y + (line.size * 1.35) / 2);
    y += line.size * 1.35;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Endless marquee strip; scroll it by advancing texture.offset.x. */
export function createTickerTexture(text: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#05070f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = "bold 38px ui-monospace, Menlo, monospace";
  ctx.textBaseline = "middle";
  ctx.fillStyle = accent;

  // Repeat the message so the wrap-around is seamless.
  const message = `${text.toUpperCase()}  •  `;
  const unit = ctx.measureText(message).width;
  for (let x = 0; x < canvas.width + unit; x += unit) {
    ctx.fillText(message, x, 34);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}
