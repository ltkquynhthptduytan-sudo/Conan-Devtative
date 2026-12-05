import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for procedural texture');
  }
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  hardwood: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  wallPlaster: THREE.CanvasTexture;
  ceilingCoffer: THREE.CanvasTexture;
  cityPanorama: THREE.CanvasTexture;
  persianRug: THREE.CanvasTexture;
  tatami: THREE.CanvasTexture;
  stoneTile: THREE.CanvasTexture;
  steelGrate: THREE.CanvasTexture;
  brushedBrass: THREE.CanvasTexture;
  bombDisplay: THREE.CanvasTexture;
  haikuNote: THREE.CanvasTexture;
  tokyoPainting: THREE.CanvasTexture;
  circuitBlueprint: THREE.CanvasTexture;
  koiPond: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  disposeAll: () => void;
}

export function createProceduralTextureSet(maxAnisotropy = 4): ProceduralTextureSet {
  const textures: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    textures.push(t);
    return t;
  };

  // 1. Dark Mahogany Hardwood Floor
  const hardwood = (() => {
    const [canvas, ctx] = createCanvas(512, 512);
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(0, 0, 512, 512);

    const plankRows = 8;
    const plankH = 512 / plankRows;
    for (let r = 0; r < plankRows; r++) {
      const offset = (r % 2) * 128;
      for (let c = -1; c < 3; c++) {
        const x = c * 256 + offset;
        const y = r * plankH;
        const shade = ((r * 7 + c * 13) & 3) * 6;
        ctx.fillStyle = `rgb(${56 + shade}, ${34 + Math.floor(shade * 0.6)}, ${21 + Math.floor(shade * 0.4)})`;
        ctx.fillRect(x + 2, y + 2, 252, plankH - 4);

        // Subtle grain streaks
        ctx.strokeStyle = 'rgba(20, 10, 5, 0.25)';
        ctx.lineWidth = 1.5;
        for (let g = 0; g < 6; g++) {
          ctx.beginPath();
          const gy = y + 8 + g * 9;
          ctx.moveTo(x + 4, gy);
          ctx.bezierCurveTo(x + 80, gy + ((g % 2) - 0.5) * 4, x + 170, gy - ((g % 2) - 0.5) * 4, x + 250, gy);
          ctx.stroke();
        }
      }
      // Seam line
      ctx.fillStyle = '#1d1009';
      ctx.fillRect(0, r * plankH, 512, 2);
    }
    return track(finalizeTexture(canvas, 4, 4, maxAnisotropy));
  })();

  // 1b. Hardwood Plank Height/Bump Map (for realistic specular micro-relief)
  const woodBump = (() => {
    const [canvas, ctx] = createCanvas(512, 512);
    ctx.fillStyle = '#999999';
    ctx.fillRect(0, 0, 512, 512);
    const plankRows = 8;
    const plankH = 512 / plankRows;
    for (let r = 0; r < plankRows; r++) {
      ctx.fillStyle = '#222222';
      ctx.fillRect(0, r * plankH, 512, 3);
      for (let g = 0; g < 6; g++) {
        ctx.strokeStyle = 'rgba(70,70,70,0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        const gy = r * plankH + 8 + g * 9;
        ctx.moveTo(0, gy);
        ctx.lineTo(512, gy);
        ctx.stroke();
      }
    }
    return track(finalizeTexture(canvas, 4, 4, maxAnisotropy, false));
  })();

  // 1c. Realistic Architectural Wall Plaster & Classic Wood Wainscoting
  const wallPlaster = (() => {
    const [canvas, ctx] = createCanvas(512, 512);
    // Upper textured plaster
    ctx.fillStyle = '#2d3442';
    ctx.fillRect(0, 0, 512, 350);
    for (let i = 0; i < 3200; i++) {
      const x = (i * 73) % 512;
      const y = (i * 137) % 350;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(x, y, 3, 2);
    }
    // Lower mahogany/walnut wainscoting molding
    ctx.fillStyle = '#2c1810';
    ctx.fillRect(0, 350, 512, 162);
    ctx.fillStyle = '#3c2116';
    ctx.fillRect(0, 344, 512, 10);
    ctx.strokeStyle = '#1e100a';
    ctx.lineWidth = 4;
    for (let px = 22; px < 500; px += 122) {
      ctx.strokeRect(px, 372, 98, 118);
    }
    return track(finalizeTexture(canvas, 3, 1, maxAnisotropy));
  })();

  // 1d. Realistic Coffered Plaster Ceiling
  const ceilingCoffer = (() => {
    const [canvas, ctx] = createCanvas(512, 512);
    ctx.fillStyle = '#262b36';
    ctx.fillRect(0, 0, 512, 512);
    const cells = 2;
    const step = 512 / cells;
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        ctx.fillStyle = '#1f242e';
        ctx.fillRect(c * step + 18, r * step + 18, step - 36, step - 36);
        ctx.strokeStyle = '#363d4d';
        ctx.lineWidth = 4;
        ctx.strokeRect(c * step + 18, r * step + 18, step - 36, step - 36);
      }
    }
    return track(finalizeTexture(canvas, 3, 3, maxAnisotropy));
  })();

  // 1e. Realistic Enclosed City Night Panorama (for Penthouse & Tower Glass Windows)
  const cityPanorama = (() => {
    const [canvas, ctx] = createCanvas(1024, 512);
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#070b17');
    grad.addColorStop(0.55, '#121b30');
    grad.addColorStop(1, '#1b2234');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Distant skyscraper blocks with warm/cool lit office windows
    for (let i = 0; i < 38; i++) {
      const bx = i * 28;
      const bw = 22 + ((i * 7) % 14);
      const bh = 110 + ((i * 53) % 240);
      const by = 512 - bh;
      ctx.fillStyle = i % 2 === 0 ? '#0d1322' : '#111829';
      ctx.fillRect(bx, by, bw, bh);

      for (let wy = by + 12; wy < 496; wy += 12) {
        for (let wx = bx + 4; wx < bx + bw - 5; wx += 7) {
          const lit = ((wx * 13 + wy * 7 + i) % 11) > 6;
          if (lit) {
            ctx.fillStyle = ((wx + wy) % 3 === 0) ? 'rgba(253, 224, 138, 0.48)' : 'rgba(147, 197, 253, 0.35)';
            ctx.fillRect(wx, wy, 4, 6);
          }
        }
      }
    }
    return track(finalizeTexture(canvas, 2, 1, maxAnisotropy));
  })();

  // 2. Ornate Persian Rug
  const persianRug = (() => {
    const [canvas, ctx] = createCanvas(512, 512);
    ctx.fillStyle = '#6f191e';
    ctx.fillRect(0, 0, 512, 512);

    // Outer gold/navy borders
    ctx.strokeStyle = '#d4a348';
    ctx.lineWidth = 18;
    ctx.strokeRect(20, 20, 472, 472);

    ctx.strokeStyle = '#18243d';
    ctx.lineWidth = 26;
    ctx.strokeRect(48, 48, 416, 416);

    ctx.strokeStyle = '#d4a348';
    ctx.lineWidth = 6;
    ctx.strokeRect(72, 72, 368, 368);

    // Corner ornaments
    const corners = [
      [105, 105],
      [407, 105],
      [105, 407],
      [407, 407],
    ];
    ctx.fillStyle = '#1d2d4a';
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e5be69';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Center medallion
    ctx.save();
    ctx.translate(256, 256);
    ctx.fillStyle = '#18243d';
    ctx.beginPath();
    ctx.moveTo(0, -110);
    ctx.lineTo(85, 0);
    ctx.lineTo(0, 110);
    ctx.lineTo(-85, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e5be69';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#992229';
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Subtle weave noise
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 0; y < 512; y += 4) {
      ctx.fillRect(0, y, 512, 1);
    }
    return track(finalizeTexture(canvas, 1, 1, maxAnisotropy));
  })();

  // 3. Japanese Tatami Mat Weave
  const tatami = (() => {
    const [canvas, ctx] = createCanvas(512, 512);
    ctx.fillStyle = '#b9ad78';
    ctx.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(130,120,74,0.35)' : 'rgba(220,210,162,0.22)';
      ctx.fillRect(0, y, 512, 2);
    }
    for (let x = 0; x < 512; x += 16) {
      ctx.fillStyle = 'rgba(95,86,48,0.12)';
      ctx.fillRect(x, 0, 1, 512);
    }

    // Dark indigo border strips (heri)
    ctx.fillStyle = '#1d2538';
    ctx.fillRect(0, 0, 512, 24);
    ctx.fillRect(0, 488, 512, 24);
    ctx.strokeStyle = '#6c7a96';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 508, 20);
    ctx.strokeRect(2, 490, 508, 20);
    return track(finalizeTexture(canvas, 2, 2, maxAnisotropy));
  })();

  // 4. Slate / Marble Stone Tile
  const stoneTile = (() => {
    const [canvas, ctx] = createCanvas(512, 512);
    ctx.fillStyle = '#333b48';
    ctx.fillRect(0, 0, 512, 512);

    const grid = 4;
    const size = 512 / grid;
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const delta = ((r * 3 + c * 5) % 4) * 5;
        ctx.fillStyle = `rgb(${54 + delta}, ${62 + delta}, ${74 + delta})`;
        ctx.fillRect(c * size + 3, r * size + 3, size - 6, size - 6);
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 2;
        ctx.strokeRect(c * size + 5, r * size + 5, size - 10, size - 10);
      }
    }
    return track(finalizeTexture(canvas, 3, 3, maxAnisotropy));
  })();

  // 5. Industrial Steel Deck Grating (Case 2 Tokyo Tower)
  const steelGrate = (() => {
    const [canvas, ctx] = createCanvas(512, 512);
    ctx.fillStyle = '#252c38';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#3b4659';
    ctx.lineWidth = 4;
    for (let i = 0; i < 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Diamond treads
    ctx.fillStyle = '#4f5d75';
    for (let y = 16; y < 512; y += 32) {
      for (let x = 16; x < 512; x += 32) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(((x + y) / 32) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
        ctx.fillRect(-5, -2, 10, 4);
        ctx.restore();
      }
    }
    return track(finalizeTexture(canvas, 4, 4, maxAnisotropy));
  })();

  // 6. Brushed Brass
  const brushedBrass = (() => {
    const [canvas, ctx] = createCanvas(256, 256);
    ctx.fillStyle = '#b98b34';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? 'rgba(255,232,165,0.14)' : 'rgba(65,42,8,0.14)';
      ctx.fillRect(0, y, 256, 1);
    }
    return track(finalizeTexture(canvas, 1, 1, maxAnisotropy));
  })();

  // 7. C4 Digital Countdown Display
  const bombDisplay = (() => {
    const [canvas, ctx] = createCanvas(512, 256);
    ctx.fillStyle = '#090d12';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 492, 236);

    ctx.fillStyle = '#380909';
    ctx.font = 'bold 110px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('88:88', 256, 134);

    ctx.fillStyle = '#ff2a2a';
    ctx.shadowColor = '#ff2a2a';
    ctx.shadowBlur = 18;
    ctx.fillText('02:59', 256, 134);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('EOD C4 DETONATOR ACTIVE', 256, 48);
    return track(finalizeTexture(canvas, 1, 1, maxAnisotropy));
  })();

  // 8. Black Rose Haiku Parchment Note
  const haikuNote = (() => {
    const [canvas, ctx] = createCanvas(512, 512);
    ctx.fillStyle = '#e7d7b3';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#785a3a';
    ctx.lineWidth = 10;
    ctx.strokeRect(16, 16, 480, 480);

    ctx.fillStyle = '#1f1612';
    ctx.font = 'bold 34px serif';
    ctx.textAlign = 'center';
    ctx.fillText('HAIKU MẬT THƯ', 256, 95);
    ctx.font = 'italic 26px serif';
    ctx.fillText('Tuyết trắng rơi thềm đá', 256, 180);
    ctx.fillText('Anh đào thắm sắc hoa', 256, 235);
    ctx.fillText('Nắng thu vàng ngõ nhỏ', 256, 290);
    ctx.fillText('Biển xanh sóng ngân nga', 256, 345);

    // Black Rose Wax Seal
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(390, 415, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 4;
    ctx.stroke();
    return track(finalizeTexture(canvas, 1, 1, maxAnisotropy));
  })();

  // 9. Tokyo Tower Night Painting (Case 1 Secret Safe Cover)
  const tokyoPainting = (() => {
    const [canvas, ctx] = createCanvas(512, 384);
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#070b1a');
    grad.addColorStop(0.65, '#191d3a');
    grad.addColorStop(1, '#0d111c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 384);

    // Moon
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(390, 82, 28, 0, Math.PI * 2);
    ctx.fill();

    // City silhouettes
    ctx.fillStyle = '#0a0f1d';
    for (let i = 0; i < 16; i++) {
      const h = 60 + ((i * 37) % 110);
      ctx.fillRect(i * 34, 384 - h, 28, h);
    }

    // Painted Tokyo Tower silhouette
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(215, 370);
    ctx.lineTo(256, 60);
    ctx.lineTo(297, 370);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(234, 175, 44, 14);
    ctx.fillRect(243, 118, 26, 10);
    return track(finalizeTexture(canvas, 1, 1, maxAnisotropy));
  })();

  // 10. Old Electrical Circuit Blueprint (1998)
  const circuitBlueprint = (() => {
    const [canvas, ctx] = createCanvas(512, 384);
    ctx.fillStyle = '#d4c397';
    ctx.fillRect(0, 0, 512, 384);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 476, 348);

    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 2.5;
    for (let y = 80; y <= 300; y += 55) {
      ctx.beginPath();
      ctx.moveTo(50, y);
      ctx.lineTo(460, y);
      ctx.stroke();
      ctx.strokeRect(180 + (y % 90), y - 14, 48, 28);
    }
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('TOKYO TOWER 1998 GRID', 72, 54);
    return track(finalizeTexture(canvas, 1, 1, maxAnisotropy));
  })();

  // 11. Koi Pond Ripples
  const koiPond = (() => {
    const [canvas, ctx] = createCanvas(512, 512);
    const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 260);
    grad.addColorStop(0, '#0f3c4c');
    grad.addColorStop(0.6, '#082532');
    grad.addColorStop(1, '#04141d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle koi silhouettes
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.ellipse(180, 210, 34, 11, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(315, 295, 28, 9, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // Water rings
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
    ctx.lineWidth = 2;
    for (let r = 36; r < 220; r += 42) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    return track(finalizeTexture(canvas, 1, 1, maxAnisotropy));
  })();

  // 12. Soft Radial Contact Shadow
  const contactShadow = (() => {
    const [canvas, ctx] = createCanvas(128, 128);
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0,0,0,0.58)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return track(finalizeTexture(canvas, 1, 1, 1));
  })();

  return {
    hardwood,
    woodBump,
    wallPlaster,
    ceilingCoffer,
    cityPanorama,
    persianRug,
    tatami,
    stoneTile,
    steelGrate,
    brushedBrass,
    bombDisplay,
    haikuNote,
    tokyoPainting,
    circuitBlueprint,
    koiPond,
    contactShadow,
    disposeAll: () => {
      textures.forEach((t) => t.dispose());
    },
  };
}
