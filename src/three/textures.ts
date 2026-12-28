import * as THREE from 'three';

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = '#6B9957';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle organic turf patches
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 4 + Math.random() * 14;
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(92, 138, 69, 0.28)' : 'rgba(130, 174, 96, 0.24)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine blade strokes
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const len = 3 + Math.random() * 5;
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(69, 108, 49, 0.35)' : 'rgba(148, 192, 108, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 3, y - len);
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, 14, 14, maxAnisotropy);
}

export function createSoilTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = '#6C4B32';
  ctx.fillRect(0, 0, 256, 256);

  // Granular loam clods
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 4.5;
    const pick = Math.random();
    ctx.fillStyle =
      pick < 0.35
        ? 'rgba(72, 48, 30, 0.55)'
        : pick < 0.72
          ? 'rgba(128, 92, 62, 0.38)'
          : 'rgba(165, 130, 96, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeColorTexture(canvas, 2, 2, maxAnisotropy);
}

export function createWoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = '#9C7046';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal cedar planks grain
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(145, 100, 60, 0.35)' : 'rgba(175, 128, 82, 0.25)';
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = 'rgba(70, 44, 22, 0.45)';
    ctx.fillRect(0, y + 30, 256, 2);
  }
  for (let i = 0; i < 240; i++) {
    const y = Math.random() * 256;
    ctx.strokeStyle =
      Math.random() > 0.5 ? 'rgba(104, 70, 38, 0.25)' : 'rgba(196, 152, 102, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(80, y + (Math.random() - 0.5) * 4, 170, y + (Math.random() - 0.5) * 4, 256, y);
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, 2, 1, maxAnisotropy);
}

export function createPaverTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = '#CFD6D2';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle aggregate speckles
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle =
      Math.random() > 0.5 ? 'rgba(120, 134, 128, 0.22)' : 'rgba(245, 248, 246, 0.26)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  // Flagstone grid lines
  ctx.strokeStyle = 'rgba(84, 98, 92, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.strokeRect(132, 4, 120, 120);
  ctx.strokeRect(4, 132, 120, 120);
  ctx.strokeRect(132, 132, 120, 120);

  return finalizeColorTexture(canvas, 4, 4, maxAnisotropy);
}

export function createPressureGaugeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128);
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Arc ticks
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const x1 = 64 + Math.cos(a) * 40;
    const y1 = 64 + Math.sin(a) * 40;
    const x2 = 64 + Math.cos(a) * 50;
    const y2 = 64 + Math.sin(a) * 50;
    ctx.strokeStyle = i >= 8 ? '#DC2626' : '#334155';
    ctx.lineWidth = i % 2 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Needle
  const na = Math.PI * 1.15;
  ctx.strokeStyle = '#0284C7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(64 + Math.cos(na) * 38, 64 + Math.sin(na) * 38);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(64, 64, 6, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
