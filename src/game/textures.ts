import * as THREE from 'three';

export interface ProceduralTextureSet {
  // City arena
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  buildingMap: THREE.CanvasTexture;
  buildingEmissive: THREE.CanvasTexture;
  buildingNormal: THREE.CanvasTexture;
  // Doom's Empire arena
  castleStoneMap: THREE.CanvasTexture;
  castleStoneNormal: THREE.CanvasTexture;
  castleStoneRoughness: THREE.CanvasTexture;
  marbleFloorMap: THREE.CanvasTexture;
  marbleFloorRoughness: THREE.CanvasTexture;
  // Thunder Mountain arena
  rockMap: THREE.CanvasTexture;
  rockNormal: THREE.CanvasTexture;
  rockRoughness: THREE.CanvasTexture;
  // Characters
  armorPlateMap: THREE.CanvasTexture;
  armorPlateNormal: THREE.CanvasTexture;
  armorPlateRoughness: THREE.CanvasTexture;
  fabricNormal: THREE.CanvasTexture;
  // FX & grounding
  contactShadowMap: THREE.CanvasTexture;
  sigilMap: THREE.CanvasTexture;
  lightningRingMap: THREE.CanvasTexture;
  smokeMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Derive a tangent-space normal map directly from a grayscale height canvas.
 */
function heightToNormalCanvas(src: HTMLCanvasElement, strength = 2.0): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const sctx = src.getContext('2d')!;
  const srcData = sctx.getImageData(0, 0, w, h).data;
  const [out, octx] = makeCanvas(w, h);
  const outImg = octx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return srcData[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  octx.putImageData(outImg, 0, 0);
  return out;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const rand = seededRand(196208);

  // 1. Wet Cracked Asphalt (Albedo + Roughness + Normal)
  const [ac, actx] = makeCanvas(512, 512);
  const [rc, rctx] = makeCanvas(512, 512);
  const [ahc, ahctx] = makeCanvas(512, 512);
  actx.fillStyle = '#1b2028';
  actx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#b8b8b8';
  rctx.fillRect(0, 0, 512, 512);
  ahctx.fillStyle = '#808080';
  ahctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 8500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 22 + Math.floor(rand() * 28);
    actx.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
    actx.fillRect(x, y, 2, 2);
    const hv = 105 + Math.floor(rand() * 50);
    ahctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    ahctx.fillRect(x, y, 2, 2);
  }

  // Reflective storm puddles (mirror-low roughness & flatter height)
  for (let i = 0; i < 18; i++) {
    const px = rand() * 512;
    const py = rand() * 512;
    const pr = 36 + rand() * 78;
    const grad = actx.createRadialGradient(px, py, 6, px, py, pr);
    grad.addColorStop(0, 'rgba(6, 10, 16, 0.78)');
    grad.addColorStop(1, 'rgba(6, 10, 16, 0)');
    actx.fillStyle = grad;
    actx.beginPath();
    actx.arc(px, py, pr, 0, Math.PI * 2);
    actx.fill();

    const rgrad = rctx.createRadialGradient(px, py, 6, px, py, pr);
    rgrad.addColorStop(0, 'rgba(18, 18, 18, 0.96)');
    rgrad.addColorStop(0.75, 'rgba(42, 42, 42, 0.72)');
    rgrad.addColorStop(1, 'rgba(185, 185, 185, 0)');
    rctx.fillStyle = rgrad;
    rctx.beginPath();
    rctx.arc(px, py, pr, 0, Math.PI * 2);
    rctx.fill();
  }

  // Deep fractured cracks
  actx.strokeStyle = 'rgba(4, 7, 11, 0.92)';
  ahctx.strokeStyle = '#181818';
  actx.lineWidth = 2.2;
  ahctx.lineWidth = 3;
  for (let i = 0; i < 22; i++) {
    let cx = rand() * 512;
    let cy = rand() * 512;
    actx.beginPath();
    ahctx.beginPath();
    actx.moveTo(cx, cy);
    ahctx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rand() - 0.5) * 68;
      cy += (rand() - 0.5) * 68;
      actx.lineTo(cx, cy);
      ahctx.lineTo(cx, cy);
    }
    actx.stroke();
    ahctx.stroke();
  }

  // Weathered painted road stripes
  actx.fillStyle = 'rgba(202, 158, 62, 0.48)';
  for (let x = 18; x < 512; x += 96) {
    actx.fillRect(x, 246, 52, 16);
  }
  actx.fillStyle = 'rgba(148, 163, 184, 0.24)';
  actx.fillRect(0, 14, 512, 8);
  actx.fillRect(0, 490, 512, 8);

  const asphaltMap = configureTexture(new THREE.CanvasTexture(ac), true, maxAnisotropy, 6, 2);
  const asphaltRoughness = configureTexture(new THREE.CanvasTexture(rc), false, maxAnisotropy, 6, 2);
  const asphaltNormal = configureTexture(
    new THREE.CanvasTexture(heightToNormalCanvas(ahc, 2.2)),
    false,
    maxAnisotropy,
    6,
    2
  );

  // 2. Detailed Damaged Skyscraper Facade (Albedo + Emissive + Normal)
  const [bc, bctx] = makeCanvas(256, 512);
  const [ec, ectx] = makeCanvas(256, 512);
  const [bhc, bhctx] = makeCanvas(256, 512);
  bctx.fillStyle = '#1b222c';
  bctx.fillRect(0, 0, 256, 512);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 256, 512);
  bhctx.fillStyle = '#a0a0a0';
  bhctx.fillRect(0, 0, 256, 512);

  for (let row = 0; row < 20; row++) {
    const y = row * 25 + 6;
    // Horizontal concrete spandrel ledge
    bctx.fillStyle = '#121821';
    bctx.fillRect(0, y - 4, 256, 5);
    bhctx.fillStyle = '#d4d4d4';
    bhctx.fillRect(0, y - 4, 256, 4);

    for (let col = 0; col < 8; col++) {
      const x = col * 32 + 5;
      // Recessed window bay
      bhctx.fillStyle = '#404040';
      bhctx.fillRect(x, y, 22, 16);
      const r = rand();
      if (r < 0.28) {
        // Broken dark shattered window
        bctx.fillStyle = '#05080d';
        bctx.fillRect(x, y, 22, 16);
        // Jagged remaining glass shard
        bctx.fillStyle = '#334155';
        bctx.beginPath();
        bctx.moveTo(x, y);
        bctx.lineTo(x + 9, y);
        bctx.lineTo(x + 2, y + 10);
        bctx.closePath();
        bctx.fill();
      } else if (r < 0.42) {
        // Subtle warm interior emergency light
        bctx.fillStyle = '#3b4a5e';
        bctx.fillRect(x, y, 22, 16);
        ectx.fillStyle = r < 0.36 ? '#f59e0b' : '#93c5fd';
        ectx.fillRect(x + 2, y + 2, 18, 12);
      } else {
        // Reflective dusty storm-blue curtain glass
        const g = bctx.createLinearGradient(x, y, x, y + 16);
        g.addColorStop(0, '#2c3d52');
        g.addColorStop(1, '#192432');
        bctx.fillStyle = g;
        bctx.fillRect(x, y, 22, 16);
      }
    }
  }
  const buildingMap = configureTexture(new THREE.CanvasTexture(bc), true, maxAnisotropy, 1, 1);
  const buildingEmissive = configureTexture(new THREE.CanvasTexture(ec), true, maxAnisotropy, 1, 1);
  const buildingNormal = configureTexture(
    new THREE.CanvasTexture(heightToNormalCanvas(bhc, 2.8)),
    false,
    maxAnisotropy,
    1,
    1
  );

  // 3. Gothic Latverian Castle Stone Ashlar (Albedo + Normal + Roughness)
  const [cc, cctx] = makeCanvas(512, 512);
  const [chc, chctx] = makeCanvas(512, 512);
  const [crc, crctx] = makeCanvas(512, 512);
  cctx.fillStyle = '#181e1c';
  cctx.fillRect(0, 0, 512, 512);
  chctx.fillStyle = '#202020';
  chctx.fillRect(0, 0, 512, 512);
  crctx.fillStyle = '#d4d4d4';
  crctx.fillRect(0, 0, 512, 512);

  const brickRows = 8;
  const brickCols = 4;
  const bh = 512 / brickRows;
  const bw = 512 / brickCols;
  for (let row = 0; row < brickRows; row++) {
    const offset = row % 2 === 0 ? 0 : bw / 2;
    for (let col = -1; col <= brickCols; col++) {
      const bx = col * bw + offset;
      const by = row * bh;
      const shade = 38 + Math.floor(rand() * 20);
      cctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 3})`;
      cctx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
      const hv = 140 + Math.floor(rand() * 55);
      chctx.fillStyle = `rgb(${hv},${hv},${hv})`;
      chctx.fillRect(bx + 4, by + 4, bw - 8, bh - 8);
      const rv = 155 + Math.floor(rand() * 65);
      crctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      crctx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
    }
  }
  // Subtle weathering grime speckle
  for (let i = 0; i < 4000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const a = rand() * 0.14;
    cctx.fillStyle = `rgba(10, 22, 16, ${a})`;
    cctx.fillRect(x, y, 3, 3);
  }
  const castleStoneMap = configureTexture(new THREE.CanvasTexture(cc), true, maxAnisotropy, 3, 2);
  const castleStoneNormal = configureTexture(
    new THREE.CanvasTexture(heightToNormalCanvas(chc, 3.1)),
    false,
    maxAnisotropy,
    3,
    2
  );
  const castleStoneRoughness = configureTexture(new THREE.CanvasTexture(crc), false, maxAnisotropy, 3, 2);

  // 4. Polished Dark Castle Marble Floor
  const [mc, mctx] = makeCanvas(512, 512);
  const [mrc, mrctx] = makeCanvas(512, 512);
  mctx.fillStyle = '#141a18';
  mctx.fillRect(0, 0, 512, 512);
  mrctx.fillStyle = '#484848';
  mrctx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const shade = 20 + Math.floor(rand() * 14);
      mctx.fillStyle = `rgb(${shade},${shade + 5},${shade + 4})`;
      mctx.fillRect(c * 128 + 2, r * 128 + 2, 124, 124);
      // Faint emerald/silver marble veining
      mctx.strokeStyle = 'rgba(130, 155, 145, 0.12)';
      mctx.lineWidth = 1.5;
      mctx.beginPath();
      let vx = c * 128 + rand() * 120;
      let vy = r * 128;
      mctx.moveTo(vx, vy);
      for (let s = 0; s < 4; s++) {
        vx += (rand() - 0.5) * 44;
        vy += 32;
        mctx.lineTo(vx, vy);
      }
      mctx.stroke();
      const rv = 48 + Math.floor(rand() * 38);
      mrctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      mrctx.fillRect(c * 128 + 2, r * 128 + 2, 124, 124);
    }
  }
  const marbleFloorMap = configureTexture(new THREE.CanvasTexture(mc), true, maxAnisotropy, 5, 3);
  const marbleFloorRoughness = configureTexture(new THREE.CanvasTexture(mrc), false, maxAnisotropy, 5, 3);

  // 5. Alpine Basalt Rock Terrain (Thunder Mountain) — seamless striated stone, zero circular outlines
  const [rkc, rkctx] = makeCanvas(512, 512);
  const [rkhc, rkhctx] = makeCanvas(512, 512);
  const [rkrc, rkrctx] = makeCanvas(512, 512);
  rkctx.fillStyle = '#2a323e';
  rkctx.fillRect(0, 0, 512, 512);
  rkhctx.fillStyle = '#808080';
  rkhctx.fillRect(0, 0, 512, 512);
  rkrctx.fillStyle = '#c8c8c8';
  rkrctx.fillRect(0, 0, 512, 512);

  // Layered tileable sedimentary strata bands (wrap seamlessly across edges)
  for (let i = 0; i < 160; i++) {
    const cx = rand() * 512;
    const cy = rand() * 512;
    const rx = 44 + rand() * 110;
    const ry = 8 + rand() * 20;
    const shade = 28 + Math.floor(rand() * 34);
    const hv = 96 + Math.floor(rand() * 68);
    const drawWrapped = (ctx: CanvasRenderingContext2D, color: string) => {
      ctx.fillStyle = color;
      for (const ox of [-512, 0, 512]) {
        for (const oy of [-512, 0, 512]) {
          if (cx + ox + rx < 0 || cx + ox - rx > 512 || cy + oy + ry < 0 || cy + oy - ry > 512) continue;
          ctx.beginPath();
          ctx.ellipse(cx + ox, cy + oy, rx, ry, (rand() - 0.5) * 0.14, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };
    drawWrapped(rkctx, `rgba(${shade},${shade + 6},${shade + 13},0.16)`);
    drawWrapped(rkhctx, `rgba(${hv},${hv},${hv},0.14)`);
  }
  // Fine mineral basalt grain
  for (let i = 0; i < 3600; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const s = 1 + Math.floor(rand() * 2);
    const v = 30 + Math.floor(rand() * 38);
    rkctx.fillStyle = `rgba(${v},${v + 5},${v + 12},0.32)`;
    rkctx.fillRect(x, y, s, s);
    const hv = 104 + Math.floor(rand() * 48);
    rkhctx.fillStyle = `rgba(${hv},${hv},${hv},0.28)`;
    rkhctx.fillRect(x, y, s, s);
  }
  // Damp rock frost / sheen streaks (wrapped)
  for (let i = 0; i < 70; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 22 + rand() * 54;
    rkrctx.fillStyle = 'rgba(84, 84, 84, 0.24)';
    rkrctx.fillRect(x, y, w, 5);
    if (x + w > 512) rkrctx.fillRect(x - 512, y, w, 5);
  }
  // Natural thin hairline cracks
  rkctx.strokeStyle = 'rgba(14, 19, 27, 0.42)';
  rkhctx.strokeStyle = 'rgba(55, 55, 55, 0.38)';
  rkctx.lineWidth = 1.2;
  rkhctx.lineWidth = 1.5;
  for (let i = 0; i < 18; i++) {
    let lx = rand() * 512;
    let ly = rand() * 512;
    rkctx.beginPath();
    rkhctx.beginPath();
    rkctx.moveTo(lx, ly);
    rkhctx.moveTo(lx, ly);
    for (let seg = 0; seg < 6; seg++) {
      lx += (rand() - 0.5) * 42;
      ly += (rand() - 0.5) * 18;
      rkctx.lineTo(lx, ly);
      rkhctx.lineTo(lx, ly);
    }
    rkctx.stroke();
    rkhctx.stroke();
  }
  const rockMap = configureTexture(new THREE.CanvasTexture(rkc), true, maxAnisotropy, 4, 3);
  const rockNormal = configureTexture(
    new THREE.CanvasTexture(heightToNormalCanvas(rkhc, 3.0)),
    false,
    maxAnisotropy,
    4,
    3
  );
  const rockRoughness = configureTexture(new THREE.CanvasTexture(rkrc), false, maxAnisotropy, 4, 3);

  // 6. Brushed Battle-Damaged Forged Armor Plate (Albedo + Normal + Roughness)
  const [pc, pctx] = makeCanvas(256, 256);
  const [phc, phctx] = makeCanvas(256, 256);
  const [prc, prctx] = makeCanvas(256, 256);
  pctx.fillStyle = '#a0aab6';
  pctx.fillRect(0, 0, 256, 256);
  phctx.fillStyle = '#808080';
  phctx.fillRect(0, 0, 256, 256);
  prctx.fillStyle = '#585858';
  prctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const s = 148 + Math.floor((rand() - 0.5) * 28);
    pctx.fillStyle = `rgb(${s},${s + 3},${s + 6})`;
    pctx.fillRect(0, y, 256, 1);
    const rs = 68 + Math.floor(rand() * 34);
    prctx.fillStyle = `rgb(${rs},${rs},${rs})`;
    prctx.fillRect(0, y, 256, 1);
  }
  // Panel bevel seams & battle scratches
  pctx.strokeStyle = 'rgba(28, 34, 42, 0.55)';
  phctx.strokeStyle = '#202020';
  pctx.lineWidth = 2;
  phctx.lineWidth = 3;
  pctx.strokeRect(10, 10, 236, 236);
  phctx.strokeRect(10, 10, 236, 236);
  pctx.strokeRect(36, 36, 184, 184);
  phctx.strokeRect(36, 36, 184, 184);

  // Diagonal micro-scratches from combat
  for (let i = 0; i < 28; i++) {
    const sx = rand() * 240;
    const sy = rand() * 240;
    const ex = sx + (rand() - 0.5) * 44;
    const ey = sy + (rand() - 0.5) * 18;
    pctx.strokeStyle = 'rgba(235, 242, 250, 0.35)';
    pctx.lineWidth = 1;
    pctx.beginPath();
    pctx.moveTo(sx, sy);
    pctx.lineTo(ex, ey);
    pctx.stroke();

    phctx.strokeStyle = '#3c3c3c';
    phctx.lineWidth = 1.2;
    phctx.beginPath();
    phctx.moveTo(sx, sy);
    phctx.lineTo(ex, ey);
    phctx.stroke();

    prctx.strokeStyle = '#c8c8c8';
    prctx.lineWidth = 1.5;
    prctx.beginPath();
    prctx.moveTo(sx, sy);
    prctx.lineTo(ex, ey);
    prctx.stroke();
  }
  const armorPlateMap = configureTexture(new THREE.CanvasTexture(pc), true, maxAnisotropy);
  const armorPlateNormal = configureTexture(
    new THREE.CanvasTexture(heightToNormalCanvas(phc, 2.2)),
    false,
    maxAnisotropy
  );
  const armorPlateRoughness = configureTexture(new THREE.CanvasTexture(prc), false, maxAnisotropy);

  // 7. Heavy Woven Cape Fabric Normal Map
  const [fhc, fhctx] = makeCanvas(128, 128);
  fhctx.fillStyle = '#808080';
  fhctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const weave = ((x + y) % 4 === 0 ? 158 : 102) + Math.floor((rand() - 0.5) * 16);
      fhctx.fillStyle = `rgb(${weave},${weave},${weave})`;
      fhctx.fillRect(x, y, 2, 2);
    }
  }
  const fabricNormal = configureTexture(
    new THREE.CanvasTexture(heightToNormalCanvas(fhc, 1.4)),
    false,
    maxAnisotropy,
    4,
    6
  );

  // 8. Soft Radial Contact Shadow
  const [sc, sctx] = makeCanvas(128, 128);
  const sg = sctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  sg.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  sg.addColorStop(0.5, 'rgba(0, 0, 0, 0.36)');
  sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadowMap = configureTexture(new THREE.CanvasTexture(sc), true, 1);

  // 9. Arcane Emerald Sigil Telegraph Decal
  const [gc, gctx] = makeCanvas(256, 256);
  gctx.clearRect(0, 0, 256, 256);
  gctx.translate(128, 128);
  gctx.strokeStyle = '#34d399';
  gctx.lineWidth = 6;
  gctx.beginPath();
  gctx.arc(0, 0, 114, 0, Math.PI * 2);
  gctx.stroke();
  gctx.lineWidth = 3;
  gctx.beginPath();
  gctx.arc(0, 0, 88, 0, Math.PI * 2);
  gctx.stroke();
  for (let pass = 0; pass < 2; pass++) {
    gctx.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = (i * Math.PI * 2) / 3 + (pass * Math.PI) / 3;
      const px = Math.cos(a) * 86;
      const py = Math.sin(a) * 86;
      if (i === 0) gctx.moveTo(px, py);
      else gctx.lineTo(px, py);
    }
    gctx.stroke();
  }
  const innerG = gctx.createRadialGradient(0, 0, 0, 0, 0, 110);
  innerG.addColorStop(0, 'rgba(16, 185, 129, 0.45)');
  innerG.addColorStop(0.7, 'rgba(16, 185, 129, 0.14)');
  innerG.addColorStop(1, 'rgba(16, 185, 129, 0)');
  gctx.fillStyle = innerG;
  gctx.beginPath();
  gctx.arc(0, 0, 110, 0, Math.PI * 2);
  gctx.fill();
  const sigilMap = configureTexture(new THREE.CanvasTexture(gc), true, maxAnisotropy);

  // 10. Electric Lightning Strike Reticle
  const [lc, lctx] = makeCanvas(256, 256);
  lctx.clearRect(0, 0, 256, 256);
  lctx.translate(128, 128);
  lctx.strokeStyle = '#7dd3fc';
  lctx.lineWidth = 7;
  lctx.beginPath();
  lctx.arc(0, 0, 112, 0, Math.PI * 2);
  lctx.stroke();
  lctx.lineWidth = 4;
  lctx.setLineDash([18, 12]);
  lctx.beginPath();
  lctx.arc(0, 0, 76, 0, Math.PI * 2);
  lctx.stroke();
  lctx.setLineDash([]);
  const lgrad = lctx.createRadialGradient(0, 0, 0, 0, 0, 110);
  lgrad.addColorStop(0, 'rgba(224, 242, 254, 0.55)');
  lgrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.22)');
  lgrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  lctx.fillStyle = lgrad;
  lctx.beginPath();
  lctx.arc(0, 0, 110, 0, Math.PI * 2);
  lctx.fill();
  const lightningRingMap = configureTexture(new THREE.CanvasTexture(lc), true, maxAnisotropy);

  // 11. Volumetric Soft Smoke / Mist Sprite
  const [smc, smctx] = makeCanvas(128, 128);
  const smg = smctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  smg.addColorStop(0, 'rgba(226, 232, 240, 0.65)');
  smg.addColorStop(0.45, 'rgba(148, 163, 184, 0.28)');
  smg.addColorStop(1, 'rgba(100, 116, 139, 0)');
  smctx.fillStyle = smg;
  smctx.fillRect(0, 0, 128, 128);
  const smokeMap = configureTexture(new THREE.CanvasTexture(smc), true, 1);

  return {
    asphaltMap,
    asphaltRoughness,
    asphaltNormal,
    buildingMap,
    buildingEmissive,
    buildingNormal,
    castleStoneMap,
    castleStoneNormal,
    castleStoneRoughness,
    marbleFloorMap,
    marbleFloorRoughness,
    rockMap,
    rockNormal,
    rockRoughness,
    armorPlateMap,
    armorPlateNormal,
    armorPlateRoughness,
    fabricNormal,
    contactShadowMap,
    sigilMap,
    lightningRingMap,
    smokeMap,
    dispose() {
      asphaltMap.dispose();
      asphaltRoughness.dispose();
      asphaltNormal.dispose();
      buildingMap.dispose();
      buildingEmissive.dispose();
      buildingNormal.dispose();
      castleStoneMap.dispose();
      castleStoneNormal.dispose();
      castleStoneRoughness.dispose();
      marbleFloorMap.dispose();
      marbleFloorRoughness.dispose();
      rockMap.dispose();
      rockNormal.dispose();
      rockRoughness.dispose();
      armorPlateMap.dispose();
      armorPlateNormal.dispose();
      armorPlateRoughness.dispose();
      fabricNormal.dispose();
      contactShadowMap.dispose();
      sigilMap.dispose();
      lightningRingMap.dispose();
      smokeMap.dispose();
    },
  };
}
