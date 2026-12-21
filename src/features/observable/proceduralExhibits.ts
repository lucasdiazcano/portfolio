import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  LineBasicMaterial,
  LineSegments,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  TorusGeometry,
  Vector3,
} from 'three';
import type { ArtifactId } from './artifacts';

export type ExhibitPart = {
  node: Object3D;
  base: Vector3;
  delta: Vector3;
};

export type ProceduralExhibit = {
  root: Group;
  parts: ExhibitPart[];
  update: (tSec: number, activity: number) => void;
  dispose: () => void;
};

/* -------------------------------------------------------------------------- */
/*  Resource Lifecycle & Shared Helpers                                       */
/* -------------------------------------------------------------------------- */

class ResourceScope {
  private readonly geometries = new Set<BufferGeometry>();
  private readonly materials = new Set<Material>();
  private readonly textures = new Set<Texture>();
  private disposed = false;

  get isDisposed(): boolean {
    return this.disposed;
  }

  geo<T extends BufferGeometry>(g: T): T {
    this.geometries.add(g);
    return g;
  }

  mat<T extends Material>(m: T): T {
    this.materials.add(m);
    return m;
  }

  tex<T extends Texture>(t: T): T {
    this.textures.add(t);
    return t;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const t of this.textures) t.dispose();
    for (const m of this.materials) m.dispose();
    for (const g of this.geometries) g.dispose();
    this.textures.clear();
    this.materials.clear();
    this.geometries.clear();
  }
}

function addPart(
  parts: ExhibitPart[],
  parent: Object3D,
  name: string,
  base: Vector3,
  delta: Vector3,
): Group {
  const node = new Group();
  node.name = name;
  node.position.copy(base);
  parent.add(node);
  parts.push({ node, base: base.clone(), delta: delta.clone() });
  return node;
}

function addEdgeOverlay(
  scope: ResourceScope,
  parent: Object3D,
  geo: BufferGeometry,
  color: string,
  opacity: number,
  thresholdAngle = 24,
): LineSegments {
  const edges = scope.geo(new EdgesGeometry(geo, thresholdAngle));
  const mat = scope.mat(
    new LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  const lines = new LineSegments(edges, mat);
  parent.add(lines);
  return lines;
}

type Palette = {
  obsidian: MeshStandardMaterial;
  anodized: MeshStandardMaterial;
  titanium: MeshStandardMaterial;
  brass: MeshStandardMaterial;
  cyanGlow: MeshStandardMaterial;
  cyanGlass: MeshStandardMaterial;
  warmGlass: MeshStandardMaterial;
  darkGlass: MeshStandardMaterial;
};

function createPalette(scope: ResourceScope): Palette {
  return {
    obsidian: scope.mat(
      new MeshStandardMaterial({
        color: '#131b29',
        metalness: 0.56,
        roughness: 0.27,
      }),
    ),
    anodized: scope.mat(
      new MeshStandardMaterial({
        color: '#1f293b',
        metalness: 0.66,
        roughness: 0.33,
      }),
    ),
    titanium: scope.mat(
      new MeshStandardMaterial({
        color: '#8fa5c0',
        metalness: 0.78,
        roughness: 0.26,
      }),
    ),
    brass: scope.mat(
      new MeshStandardMaterial({
        color: '#e0bf86',
        metalness: 0.82,
        roughness: 0.24,
        emissive: '#35240e',
        emissiveIntensity: 0.28,
      }),
    ),
    cyanGlow: scope.mat(
      new MeshStandardMaterial({
        color: '#7cdbff',
        metalness: 0.25,
        roughness: 0.2,
        emissive: '#4cc4ff',
        emissiveIntensity: 1.05,
      }),
    ),
    cyanGlass: scope.mat(
      new MeshStandardMaterial({
        color: '#6ecbff',
        metalness: 0.2,
        roughness: 0.14,
        emissive: '#2272a8',
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.34,
        side: DoubleSide,
      }),
    ),
    warmGlass: scope.mat(
      new MeshStandardMaterial({
        color: '#f2c483',
        metalness: 0.25,
        roughness: 0.18,
        emissive: '#8d561c',
        emissiveIntensity: 0.4,
        transparent: true,
        opacity: 0.36,
        side: DoubleSide,
      }),
    ),
    darkGlass: scope.mat(
      new MeshStandardMaterial({
        color: '#102038',
        metalness: 0.35,
        roughness: 0.14,
        emissive: '#102a4a',
        emissiveIntensity: 0.32,
        transparent: true,
        opacity: 0.62,
        side: DoubleSide,
      }),
    ),
  };
}

/* -------------------------------------------------------------------------- */
/*  CanvasTexture & Image Texture Utilities                                   */
/* -------------------------------------------------------------------------- */

function makeCanvasTexture(
  scope: ResourceScope,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  draw(ctx, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return scope.tex(texture);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function createScreenFallbackTexture(
  scope: ResourceScope,
  title: string,
  subtitle: string,
  accent: string,
  bgTop = '#081220',
  bgBot = '#0f2035',
): CanvasTexture | null {
  return makeCanvasTexture(scope, 512, 288, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, bgTop);
    grad.addColorStop(1, bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 24; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 24; y < h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    ctx.fillStyle = accent;
    ctx.fillRect(28, 28, 48, 4);
    ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = accent;
    ctx.fillText(subtitle, 28, 56);

    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#edf5ff';
    ctx.fillText(title, 28, 96);

    // Subtle telemetry wave
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 28; x <= w - 28; x += 6) {
      const t = (x - 28) / (w - 56);
      const y = h * 0.68 + Math.sin(t * 14) * 16 + Math.cos(t * 5) * 10;
      if (x === 28) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Footer status bar
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    drawRoundedRect(ctx, 28, h - 42, w - 56, 18, 4);
    ctx.fill();
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, 32, h - 38, (w - 64) * 0.64, 10, 3);
    ctx.fill();
  });
}

function attachImageTexture(
  scope: ResourceScope,
  material: MeshStandardMaterial,
  url: string,
): void {
  const loader = new TextureLoader();
  loader.load(
    url,
    (loaded) => {
      if (scope.isDisposed) {
        loaded.dispose();
        return;
      }
      loaded.colorSpace = SRGBColorSpace;
      loaded.anisotropy = 4;
      scope.tex(loaded);
      material.map = loaded;
      material.emissiveMap = loaded;
      material.needsUpdate = true;
    },
    undefined,
    () => {
      // Keep graceful procedural fallback texture on load failure.
    },
  );
}

function createBbvaMobileTexture(scope: ResourceScope): CanvasTexture | null {
  return makeCanvasTexture(scope, 360, 720, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#04142c');
    bg.addColorStop(0.55, '#072146');
    bg.addColorStop(1, '#05152d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Status bar
    ctx.fillStyle = '#8ec7ff';
    ctx.font = '600 14px ui-monospace, monospace';
    ctx.fillText('09:41', 26, 36);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('BBVA · CORE', w - 122, 36);

    // Header balance
    ctx.fillStyle = 'rgba(180,215,255,0.68)';
    ctx.font = '500 15px system-ui, sans-serif';
    ctx.fillText('GLOBAL LIQUIDITY', 26, 82);
    ctx.fillStyle = '#f4f9ff';
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.fillText('$128,450.00', 26, 122);
    ctx.fillStyle = '#34d399';
    ctx.font = '600 14px ui-monospace, monospace';
    ctx.fillText('+4.82% THIS MONTH', 26, 146);

    // Virtual card
    const cardGrad = ctx.createLinearGradient(24, 170, w - 24, 330);
    cardGrad.addColorStop(0, '#0c3b7a');
    cardGrad.addColorStop(0.6, '#1458a8');
    cardGrad.addColorStop(1, '#0a2d62');
    ctx.fillStyle = cardGrad;
    drawRoundedRect(ctx, 24, 170, w - 48, 168, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125,211,252,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Card chip & label
    ctx.fillStyle = '#e5c17d';
    drawRoundedRect(ctx, 44, 200, 42, 30, 6);
    ctx.fill();
    ctx.fillStyle = '#e2f2ff';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('BBVA', w - 96, 212);
    ctx.font = '500 18px ui-monospace, monospace';
    ctx.fillText('4821  ••••  ••••  9042', 44, 276);
    ctx.fillStyle = 'rgba(226,242,255,0.75)';
    ctx.font = '500 12px ui-monospace, monospace';
    ctx.fillText('KINETIC PLATINUM', 44, 314);
    ctx.fillText('08 / 29', w - 96, 314);

    // Sparkline chart panel
    ctx.fillStyle = 'rgba(12, 42, 86, 0.72)';
    drawRoundedRect(ctx, 24, 358, w - 48, 134, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(96, 184, 255, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#8ec7ff';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.fillText('CASHFLOW TELEMETRY', 40, 384);

    const pts = [0.22, 0.34, 0.28, 0.49, 0.44, 0.68, 0.62, 0.84, 0.79, 0.92];
    ctx.beginPath();
    pts.forEach((p, i) => {
      const x = 42 + (i / (pts.length - 1)) * (w - 84);
      const y = 472 - p * 72;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Quick action pills
    const actions = ['Transfer', 'Cards', 'FX', 'Vault'];
    actions.forEach((label, i) => {
      const bx = 24 + i * 80;
      ctx.fillStyle = i === 0 ? '#1b6dd1' : 'rgba(24, 65, 122, 0.75)';
      drawRoundedRect(ctx, bx, 510, 72, 42, 10);
      ctx.fill();
      ctx.fillStyle = '#eaf5ff';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText(label, bx + 12, 535);
    });

    // Recent transactions
    const rows = [
      ['Treasury Sweep', '+$4,200', '#34d399'],
      ['Cloud Infra', '-$312.40', '#93c5fd'],
      ['FX Settlement', '+$1,840', '#34d399'],
    ] as const;
    rows.forEach(([name, amount, col], i) => {
      const ry = 574 + i * 44;
      ctx.fillStyle = 'rgba(15, 44, 88, 0.65)';
      drawRoundedRect(ctx, 24, ry, w - 48, 36, 8);
      ctx.fill();
      ctx.fillStyle = '#dceeff';
      ctx.font = '500 13px system-ui, sans-serif';
      ctx.fillText(name, 38, ry + 23);
      ctx.fillStyle = col;
      ctx.font = '600 13px ui-monospace, monospace';
      ctx.fillText(amount, w - 108, ry + 23);
    });
  });
}

function createBbvaWebTexture(scope: ResourceScope): CanvasTexture | null {
  return makeCanvasTexture(scope, 640, 384, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#041227');
    bg.addColorStop(1, '#0a254d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Left sidebar
    ctx.fillStyle = 'rgba(5, 19, 42, 0.9)';
    ctx.fillRect(0, 0, 118, h);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('BBVA WEB', 16, 36);
    ['Overview', 'Accounts', 'Payments', 'Analytics', 'Security'].forEach((item, i) => {
      const y = 74 + i * 38;
      if (i === 0) {
        ctx.fillStyle = 'rgba(56,189,248,0.2)';
        drawRoundedRect(ctx, 10, y - 16, 98, 28, 6);
        ctx.fill();
      }
      ctx.fillStyle = i === 0 ? '#7dd3fc' : 'rgba(200,224,255,0.65)';
      ctx.font = '500 13px system-ui, sans-serif';
      ctx.fillText(item, 18, y + 2);
    });

    // KPI cards
    const kpis = [
      ['ACTIVE SESSIONS', '1.42M', '#38bdf8'],
      ['AUTH LATENCY', '42ms', '#34d399'],
      ['DESIGN TOKENS', '99.8%', '#e8c48b'],
    ] as const;
    kpis.forEach(([label, val, col], i) => {
      const x = 136 + i * 164;
      ctx.fillStyle = 'rgba(13, 41, 84, 0.8)';
      drawRoundedRect(ctx, x, 24, 152, 74, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125,211,252,0.22)';
      ctx.stroke();
      ctx.fillStyle = 'rgba(186,218,255,0.7)';
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.fillText(label, x + 12, 46);
      ctx.fillStyle = col;
      ctx.font = '700 24px system-ui, sans-serif';
      ctx.fillText(val, x + 12, 78);
    });

    // Main multi-series chart
    ctx.fillStyle = 'rgba(10, 32, 66, 0.82)';
    drawRoundedRect(ctx, 136, 114, 480, 174, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(96,184,255,0.22)';
    ctx.stroke();

    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    for (let gy = 148; gy <= 264; gy += 28) {
      ctx.beginPath();
      ctx.moveTo(152, gy);
      ctx.lineTo(600, gy);
      ctx.stroke();
    }

    // Bars & curve
    for (let i = 0; i < 14; i++) {
      const bx = 158 + i * 31;
      const bh = 32 + Math.abs(Math.sin(i * 0.62 + 0.4)) * 90;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(56,189,248,0.55)' : 'rgba(56,189,248,0.25)';
      drawRoundedRect(ctx, bx, 270 - bh, 18, bh, 4);
      ctx.fill();
    }
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const px = 167 + i * 31;
      const py = 248 - (Math.sin(i * 0.5) * 35 + i * 5.2 + 25);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Bottom modules strip
    ctx.fillStyle = 'rgba(13, 41, 84, 0.78)';
    drawRoundedRect(ctx, 136, 302, 480, 58, 10);
    ctx.fill();
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.fillText('MULTI-PLATFORM SYNC  ·  CELLS / LIT / WEB COMPONENTS  ·  STATUS: NOMINAL', 154, 336);
  });
}

function createJohnsonScreenTexture(scope: ResourceScope): CanvasTexture | null {
  return makeCanvasTexture(scope, 420, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#100c1a');
    bg.addColorStop(1, '#1b142c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#ef4444';
    ctx.fillRect(24, 24, 44, 5);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('BIO-ANALYTICS PRISM', 24, 58);
    ctx.fillStyle = '#fca5a5';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.fillText('ASSAY COHORT · J&J CLINICAL OPS', 24, 80);

    // Dual assay waveform
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    drawRoundedRect(ctx, 24, 104, w - 48, 150, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(239,68,68,0.35)';
    ctx.stroke();

    ctx.beginPath();
    for (let x = 36; x <= w - 36; x += 4) {
      const t = (x - 36) / (w - 72);
      const y = 180 + Math.sin(t * 16) * 34 * Math.sin(t * Math.PI);
      if (x === 36) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    for (let x = 36; x <= w - 36; x += 4) {
      const t = (x - 36) / (w - 72);
      const y = 180 + Math.cos(t * 16) * 28 * Math.sin(t * Math.PI);
      if (x === 36) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Metrics
    const rows = [
      ['COHORT PURITY', '99.42%', '#f8fafc'],
      ['SIGNAL / NOISE', '18.6 dB', '#ef4444'],
      ['BATCH INTEGRITY', 'VERIFIED', '#38bdf8'],
      ['PIPELINE STAGE', 'PHASE III', '#e8c48b'],
    ] as const;
    rows.forEach(([k, v, col], i) => {
      const y = 278 + i * 52;
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      drawRoundedRect(ctx, 24, y, w - 48, 42, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(226,232,240,0.7)';
      ctx.font = '600 12px ui-monospace, monospace';
      ctx.fillText(k, 38, y + 26);
      ctx.fillStyle = col;
      ctx.font = '700 15px ui-monospace, monospace';
      ctx.fillText(v, w - 122, y + 26);
    });
  });
}

function createHipotecarioFacadeTexture(scope: ResourceScope, moduleTitle: string): CanvasTexture | null {
  return makeCanvasTexture(scope, 384, 256, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#16131a');
    bg.addColorStop(1, '#271b16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Architectural grid
    ctx.strokeStyle = 'rgba(255, 138, 61, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 24; x < w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 24; y < h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Header bar
    ctx.fillStyle = '#ff8a3d';
    ctx.fillRect(20, 20, w - 40, 4);
    ctx.fillStyle = '#ffbb80';
    ctx.font = '700 16px ui-monospace, monospace';
    ctx.fillText(moduleTitle, 20, 48);

    // Microfrontend tiles
    const tiles = [
      [20, 68, 164, 72, '#ff8a3d'],
      [198, 68, 166, 72, '#68d0ff'],
      [20, 152, 104, 80, '#f59e0b'],
      [136, 152, 228, 80, '#ff8a3d'],
    ] as const;
    tiles.forEach(([tx, ty, tw, th, col]) => {
      ctx.fillStyle = 'rgba(18, 22, 32, 0.85)';
      drawRoundedRect(ctx, tx, ty, tw, th, 8);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.fillRect(tx + 10, ty + 12, tw * 0.48, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(tx + 10, ty + 26, tw * 0.72, 4);
      ctx.fillRect(tx + 10, ty + 38, tw * 0.56, 4);
    });
  });
}

function createCityWindowTexture(scope: ResourceScope, seedOffset: number): CanvasTexture | null {
  return makeCanvasTexture(scope, 256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#0c1524';
    ctx.fillRect(0, 0, w, h);

    const cols = 8;
    const rows = 20;
    const padX = 6;
    const padY = 6;
    const cellW = (w - padX * (cols + 1)) / cols;
    const cellH = (h - padY * (rows + 1)) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hash = Math.sin((r * 13.7 + c * 7.3 + seedOffset * 19.1) * 1.37) * 43758.5453;
        const frac = hash - Math.floor(hash);
        const x = padX + c * (cellW + padX);
        const y = padY + r * (cellH + padY);
        if (frac > 0.62) {
          ctx.fillStyle = frac > 0.86 ? '#ffe0a3' : frac > 0.74 ? '#7dd3fc' : '#f2c178';
        } else {
          ctx.fillStyle = '#152236';
        }
        ctx.fillRect(x, y, cellW, cellH);
      }
    }
  });
}

function createCodexPageTexture(scope: ResourceScope, index: number): CanvasTexture | null {
  const headings = [
    ['01 / SPATIAL FIELDS', 'COORDINATE CHOREOGRAPHY'],
    ['02 / OPTICAL RIGS', 'FRESNEL & APERTURE'],
    ['03 / TIMELINE ENGINE', 'SYNCHRONIZED NARRATIVE'],
    ['04 / SYSTEM TOPOLOGY', 'MICROFRONTEND GRAPH'],
    ['05 / FIELD ARCHIVE', 'ARCHITECTURAL NOTES'],
  ] as const;
  const [title, subtitle] = headings[index % headings.length];

  return makeCanvasTexture(scope, 384, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0c1626');
    bg.addColorStop(1, '#142238');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Fine border
    ctx.strokeStyle = 'rgba(224, 191, 134, 0.55)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 14, 14, w - 28, h - 28, 8);
    ctx.stroke();

    // Header
    ctx.fillStyle = '#e0bf86';
    ctx.font = '700 13px ui-monospace, monospace';
    ctx.fillText(title, 30, 48);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText(subtitle, 30, 68);

    ctx.strokeStyle = 'rgba(125,211,252,0.28)';
    ctx.beginPath();
    ctx.moveTo(30, 82);
    ctx.lineTo(w - 30, 82);
    ctx.stroke();

    // Diagram box
    ctx.fillStyle = 'rgba(7, 15, 28, 0.65)';
    drawRoundedRect(ctx, 30, 98, w - 60, 180, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125,211,252,0.35)';
    ctx.stroke();

    // Distinct diagram per page
    const cx = w * 0.5;
    const cy = 188;
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    if (index % 3 === 0) {
      for (let r = 24; r <= 68; r += 22) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#e0bf86';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 78, 30, 0.45, 0, Math.PI * 2);
      ctx.stroke();
    } else if (index % 3 === 1) {
      ctx.beginPath();
      for (let x = 48; x <= w - 48; x += 6) {
        const t = (x - 48) / (w - 96);
        const y = cy + Math.sin(t * Math.PI * 4) * 44 * Math.sin(t * Math.PI);
        if (x === 48) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = '#e0bf86';
      ctx.strokeRect(cx - 50, cy - 36, 100, 72);
    } else {
      const nodes = [
        [cx - 86, cy - 34],
        [cx, cy - 52],
        [cx + 86, cy - 26],
        [cx - 56, cy + 42],
        [cx + 58, cy + 44],
      ] as const;
      ctx.strokeStyle = 'rgba(125,211,252,0.55)';
      nodes.forEach(([x1, y1], a) => {
        const [x2, y2] = nodes[(a + 1) % nodes.length];
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      });
      nodes.forEach(([nx, ny]) => {
        ctx.fillStyle = '#e0bf86';
        ctx.beginPath();
        ctx.arc(nx, ny, 7, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Typography lines
    for (let i = 0; i < 8; i++) {
      const ly = 304 + i * 22;
      const lw = i % 3 === 2 ? (w - 60) * 0.64 : (w - 60) * (0.82 + ((i * 13) % 16) / 100);
      ctx.fillStyle = i === 0 ? 'rgba(224,191,134,0.8)' : 'rgba(205,228,255,0.45)';
      ctx.fillRect(30, ly, lw, 6);
    }

    // Footer index
    ctx.fillStyle = 'rgba(224,191,134,0.75)';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText(`FOLIO 0${index + 1} · BUENOS AIRES`, 30, h - 26);
  });
}

/* -------------------------------------------------------------------------- */
/*  1. IDENTITY — Celestine Optical Observatory Instrument                    */
/* -------------------------------------------------------------------------- */

type OpticalModeId = 0 | 1 | 2 | 3 | 4 | 5 | 6;

type OpticalState = {
  mode: OpticalModeId;
  weights0: [number, number, number, number];
  weights1: [number, number, number, number];
  baseColor: Color;
  accentColor: Color;
  edgeColor: Color;
  coreColor: Color;
  opacity: number;
  iridShift: number;
  dispersion: number;
  harmonicFreq: number;
  lightDir: [Vector3, Vector3, Vector3, Vector3];
  lightCol: [Color, Color, Color, Color];
  lightSharp: [number, number, number, number];
};

function prismMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const prismEaseInOutQuint = (t: number) =>
  t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;

const prismRand = (rng: () => number, lo: number, hi: number) => lo + (hi - lo) * rng();
const prismPick = (rng: () => number, list: readonly string[]) =>
  new Color(list[Math.floor(rng() * list.length)]);

const prismRandDir = (rng: () => number): Vector3 => {
  const theta = rng() * Math.PI * 2;
  const phi = Math.acos(prismRand(rng, -0.82, 0.92));
  return new Vector3(
    Math.sin(phi) * Math.cos(theta),
    Math.cos(phi),
    Math.sin(phi) * Math.sin(theta),
  ).normalize();
};

const PRISM_DARK = ['#04080f', '#07111f', '#0a1628', '#060a12'] as const;
const PRISM_ICE = ['#87dbff', '#b6ebff', '#eef7ff', '#9be4ff'] as const;
const PRISM_COBALT = ['#3d73c9', '#5688df', '#6c7fd6'] as const;
const PRISM_VIOLET = ['#7c86d8', '#8d82c9', '#a8b4f0'] as const;
const PRISM_BRASS = ['#e8c48b', '#d9b06e', '#f0d6a8'] as const;

function createOpticalState(rng: () => number, mode: OpticalModeId): OpticalState {
  const w0: [number, number, number, number] = [0, 0, 0, 0];
  const w1: [number, number, number, number] = [0, 0, 0, 0];
  if (mode < 4) w0[mode as 0 | 1 | 2 | 3] = 1;
  else w1[(mode - 4) as 0 | 1 | 2] = 1;

  let baseColor = new Color('#081526');
  let accentColor = prismPick(rng, PRISM_ICE);
  let edgeColor = new Color('#9be4ff');
  let coreColor = new Color('#87dbff');
  let opacity = 0.84;
  let iridShift = prismRand(rng, 0.0, 1.0);
  let dispersion = prismRand(rng, 0.14, 0.24);
  let harmonicFreq = prismRand(rng, 7.0, 13.0);

  let keyCol = prismPick(rng, PRISM_ICE);
  let rimCol = prismPick(rng, PRISM_COBALT);
  let causticCol = prismPick(rng, PRISM_VIOLET);
  let kickCol = prismPick(rng, PRISM_BRASS);
  let sharp: [number, number, number, number] = [
    prismRand(rng, 28, 64),
    prismRand(rng, 10, 22),
    prismRand(rng, 18, 42),
    prismRand(rng, 14, 30),
  ];

  switch (mode) {
    case 0: // Thin-film iridescence
      baseColor = new Color('#06101e');
      accentColor = prismPick(rng, ['#87dbff', '#b6ebff', '#a8b4f0']);
      edgeColor = new Color('#b6ebff');
      coreColor = new Color('#87dbff');
      opacity = 0.78;
      iridShift = prismRand(rng, 0.15, 0.85);
      keyCol = new Color('#eef7ff');
      rimCol = new Color('#87dbff');
      causticCol = new Color('#8d82c9');
      kickCol = new Color('#e8c48b');
      break;
    case 1: // Prismatic RGB dispersion
      baseColor = new Color('#071222');
      accentColor = new Color('#b6ebff');
      edgeColor = new Color('#eef7ff');
      coreColor = new Color('#a8b4f0');
      opacity = 0.74;
      dispersion = prismRand(rng, 0.22, 0.34);
      keyCol = new Color('#eef7ff');
      rimCol = new Color('#87dbff');
      causticCol = new Color('#6c7fd6');
      kickCol = new Color('#f0d6a8');
      sharp = [72, 16, 48, 22];
      break;
    case 2: // Mirror obsidian + liquid champagne brass
      baseColor = new Color('#04080f');
      accentColor = new Color('#e8c48b');
      edgeColor = new Color('#e8c48b');
      coreColor = new Color('#d9b06e');
      opacity = 0.94;
      keyCol = new Color('#e8c48b');
      rimCol = new Color('#b6ebff');
      causticCol = new Color('#d9b06e');
      kickCol = new Color('#eef7ff');
      sharp = [96, 26, 42, 64];
      break;
    case 3: // Internal 3D aurora / plasma veins
      baseColor = new Color('#050d1a');
      accentColor = new Color('#87dbff');
      edgeColor = new Color('#87dbff');
      coreColor = new Color('#7c86d8');
      opacity = 0.84;
      keyCol = new Color('#b6ebff');
      rimCol = new Color('#5688df');
      causticCol = new Color('#8d82c9');
      kickCol = new Color('#87dbff');
      sharp = [34, 12, 24, 16];
      break;
    case 4: // Cryo diamond (per-facet sharp glints)
      baseColor = new Color('#08172b');
      accentColor = new Color('#eef7ff');
      edgeColor = new Color('#eef7ff');
      coreColor = new Color('#b6ebff');
      opacity = 0.78;
      keyCol = new Color('#eef7ff');
      rimCol = new Color('#b6ebff');
      causticCol = new Color('#87dbff');
      kickCol = new Color('#c8d8f8');
      sharp = [148, 36, 120, 88];
      break;
    case 5: // Holographic normal harmonics
      baseColor = prismPick(rng, PRISM_DARK);
      accentColor = prismPick(rng, ['#87dbff', '#a8b4f0']);
      edgeColor = new Color('#b6ebff');
      coreColor = new Color('#87dbff');
      opacity = 0.82;
      harmonicFreq = prismRand(rng, 9.0, 16.0);
      keyCol = new Color('#b6ebff');
      rimCol = new Color('#7c86d8');
      causticCol = new Color('#87dbff');
      kickCol = new Color('#e8c48b');
      sharp = [48, 18, 36, 28];
      break;
    case 6: // Solar eclipse (velvet core + directional rim flare)
      baseColor = new Color('#03050a');
      accentColor = new Color('#e8c48b');
      edgeColor = new Color('#f0d6a8');
      coreColor = new Color('#e8c48b');
      opacity = 0.94;
      keyCol = new Color('#e8c48b');
      rimCol = new Color('#d99b52');
      causticCol = new Color('#87dbff');
      kickCol = new Color('#f0d6a8');
      sharp = [62, 6.5, 28, 18];
      break;
  }

  return {
    mode,
    weights0: w0,
    weights1: w1,
    baseColor,
    accentColor,
    edgeColor,
    coreColor,
    opacity,
    iridShift,
    dispersion,
    harmonicFreq,
    lightDir: [prismRandDir(rng), prismRandDir(rng), prismRandDir(rng), prismRandDir(rng)],
    lightCol: [keyCol, rimCol, causticCol, kickCol],
    lightSharp: sharp,
  };
}

/**
 * 24-facet Hexagonal Bipyramidal Antiprism (14 vertices, 36 dihedral edges).
 * Every single face is strictly planar triangular for razor-sharp light cuts.
 */
function createAntiprismGeometries(seed: number): { faceted: BufferGeometry; indexed: BufferGeometry } {
  const r = 0.72;
  const yRing = 0.34;
  const yApex = 1.32;
  const positions: number[] = [];

  // 0: apexTop, 1..6: topRing, 7..12: botRing (offset 30deg), 13: apexBot
  positions.push(0, yApex, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    positions.push(Math.cos(a) * r, yRing, Math.sin(a) * r);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    positions.push(Math.cos(a) * r, -yRing, Math.sin(a) * r);
  }
  positions.push(0, -yApex, 0);

  const indices: number[] = [];
  for (let i = 0; i < 6; i++) {
    const next = (i + 1) % 6;
    const t0 = 1 + i;
    const t1 = 1 + next;
    const b0 = 7 + i;
    const b1 = 7 + next;
    // Upper crown
    indices.push(0, t1, t0);
    // Helical central band (12 planar triangles)
    indices.push(t0, t1, b0);
    indices.push(t1, b1, b0);
    // Lower crown
    indices.push(13, b0, b1);
  }

  const indexed = new BufferGeometry();
  indexed.setAttribute('position', new Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  indexed.computeVertexNormals();

  const faceted = indexed.toNonIndexed();
  faceted.computeVertexNormals();

  // Assign deterministic per-facet seed (3 identical values per triangle)
  const rng = prismMulberry32(seed);
  const vertCount = faceted.attributes.position.count;
  const facetSeed = new Float32Array(vertCount);
  for (let i = 0; i < vertCount; i += 3) {
    const s = rng();
    facetSeed[i] = s;
    facetSeed[i + 1] = s;
    facetSeed[i + 2] = s;
  }
  faceted.setAttribute('aFacetSeed', new Float32BufferAttribute(facetSeed, 1));

  return { faceted, indexed };
}

const PRISM_VERT = `
  attribute float aFacetSeed;

  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  varying float vFacetSeed;

  void main() {
    vLocalPos = position;
    vFacetSeed = aFacetSeed;

    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const PRISM_FRAG = `
  precision highp float;

  uniform float uTime;
  uniform float uMix;
  uniform float uActivity;

  uniform vec4 uModeA0;
  uniform vec4 uModeB0;
  uniform vec4 uModeA1;
  uniform vec4 uModeB1;

  uniform vec3 uBaseA;
  uniform vec3 uBaseB;
  uniform vec3 uAccentA;
  uniform vec3 uAccentB;
  uniform vec4 uParamsA;
  uniform vec4 uParamsB;

  uniform vec3 uLightDirA0;
  uniform vec3 uLightDirA1;
  uniform vec3 uLightDirA2;
  uniform vec3 uLightDirA3;
  uniform vec3 uLightDirB0;
  uniform vec3 uLightDirB1;
  uniform vec3 uLightDirB2;
  uniform vec3 uLightDirB3;

  uniform vec3 uLightColA0;
  uniform vec3 uLightColA1;
  uniform vec3 uLightColA2;
  uniform vec3 uLightColA3;
  uniform vec3 uLightColB0;
  uniform vec3 uLightColB1;
  uniform vec3 uLightColB2;
  uniform vec3 uLightColB3;

  uniform vec4 uLightSharpA;
  uniform vec4 uLightSharpB;

  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  varying float vFacetSeed;

  vec3 thinFilmPalette(float t) {
    vec3 a = vec3(0.46, 0.56, 0.72);
    vec3 b = vec3(0.32, 0.34, 0.30);
    vec3 c = vec3(1.0, 1.0, 1.0);
    vec3 d = vec3(0.56, 0.42, 0.22);
    return clamp(a + b * cos(6.2831853 * (c * t + d)), 0.0, 1.0);
  }

  vec3 orbitLight(vec3 baseDir, float speed, float amp, float phase) {
    float a = uTime * speed + phase;
    vec3 drift = vec3(sin(a), cos(a * 0.73), sin(a * 0.51 + 1.4)) * amp;
    return normalize(baseDir + drift);
  }

  float auroraField(vec3 p, float t) {
    float v = sin(p.x * 3.1 + t * 0.65) * cos(p.y * 2.6 - t * 0.48);
    v += 0.55 * sin(p.z * 3.7 + p.y * 2.1 + t * 0.82);
    v += 0.30 * cos((p.x - p.z) * 5.2 - t * 0.55);
    return v * 0.54 + 0.5;
  }

  float blinnSpec(vec3 N, vec3 V, vec3 L, float sharp) {
    vec3 H = normalize(L + V);
    return pow(max(dot(N, H), 0.0), max(sharp, 1.0));
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(vViewDir);
    if (!gl_FrontFacing) N = -N;

    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.8);
    float edgeCrisp = pow(1.0 - ndotv, 5.2);

    vec4 w0 = mix(uModeA0, uModeB0, uMix);
    vec4 w1 = mix(uModeA1, uModeB1, uMix);

    vec3 baseCol = mix(uBaseA, uBaseB, uMix);
    vec3 accentCol = mix(uAccentA, uAccentB, uMix);
    vec4 params = mix(uParamsA, uParamsB, uMix);
    float alphaBase = params.x;
    float iridShift = params.y;
    float dispAmt = params.z;
    float harmFreq = params.w;

    vec3 L0 = orbitLight(normalize(mix(uLightDirA0, uLightDirB0, uMix)), 0.34, 0.28, 0.0);
    vec3 L1 = orbitLight(normalize(mix(uLightDirA1, uLightDirB1, uMix)), -0.26, 0.36, 1.7);
    vec3 L2 = orbitLight(normalize(mix(uLightDirA2, uLightDirB2, uMix)), 0.58, 0.45, 3.1);
    vec3 L3 = orbitLight(normalize(mix(uLightDirA3, uLightDirB3, uMix)), -0.41, 0.24, 4.6);

    vec3 C0 = mix(uLightColA0, uLightColB0, uMix);
    vec3 C1 = mix(uLightColA1, uLightColB1, uMix);
    vec3 C2 = mix(uLightColA2, uLightColB2, uMix);
    vec3 C3 = mix(uLightColA3, uLightColB3, uMix);
    vec4 sh = mix(uLightSharpA, uLightSharpB, uMix);

    float diff0 = max(dot(N, L0), 0.0);
    float spec0 = blinnSpec(N, V, L0, sh.x);
    float rim1 = fresnel * (0.45 + 0.55 * max(dot(N, L1), 0.0));
    float sweep2 = blinnSpec(N, V, L2, sh.z) * (0.55 + 0.45 * sin(uTime * 1.15 + vLocalPos.y * 2.4));
    float kick3 = blinnSpec(N, V, L3, sh.w) * pow(1.0 - ndotv, 1.4);

    vec3 col = baseCol * (0.62 + 0.58 * diff0)
             + C0 * spec0 * 0.78
             + C1 * rim1 * 0.88
             + C2 * sweep2 * 0.62
             + C3 * kick3 * 0.44;

    if (w0.x > 0.001) {
      float filmT = ndotv * 1.35 + iridShift + vFacetSeed * 0.22 + uTime * 0.09;
      vec3 film = thinFilmPalette(filmT);
      float mask = 0.28 + 0.72 * fresnel;
      col += mix(baseCol, film, 0.85) * mask * w0.x * 0.80;
      col += film * spec0 * w0.x * 0.38;
    }

    if (w0.y > 0.001) {
      float shift = dispAmt * (0.35 + 0.65 * fresnel);
      float dR = pow(clamp(1.0 - ndotv + shift, 0.0, 1.0), 2.9);
      float dG = pow(clamp(1.0 - ndotv, 0.0, 1.0), 2.9);
      float dB = pow(clamp(1.0 - ndotv - shift, 0.0, 1.0), 2.9);
      vec3 prism = vec3(dR * 0.92 + dG * 0.08, dG * 0.86 + dB * 0.14, dB * 1.0 + dR * 0.12);
      col += prism * mix(accentCol, vec3(0.93, 0.97, 1.0), 0.45) * w0.y * 0.96;
    }

    if (w0.z > 0.001) {
      vec3 brass = vec3(0.81, 0.56, 0.25);
      float liquidBand = smoothstep(0.62, 0.96, sin(vLocalPos.y * 4.5 + dot(N, L2) * 3.8 + uTime * 0.8));
      vec3 obsidian = baseCol * 0.48 + vec3(0.08, 0.12, 0.18) * spec0;
      vec3 brassRim = brass * (edgeCrisp * 1.40 + liquidBand * fresnel * 0.85 + sweep2 * 0.55);
      col = mix(col, obsidian + brassRim, w0.z * 0.82);
    }

    if (w0.w > 0.001) {
      float a1 = auroraField(vLocalPos * 1.25 - V * 0.35, uTime);
      float a2 = auroraField(vLocalPos * 2.15 + N * 0.4, -uTime * 0.72);
      float vein = smoothstep(0.54, 0.88, a1 * 0.7 + a2 * 0.3);
      vec3 auroraCol = mix(vec3(0.18, 0.58, 0.90), vec3(0.45, 0.42, 0.82), a2);
      col += auroraCol * vein * (0.45 + 0.55 * (1.0 - ndotv)) * w0.w * 0.96;
    }

    if (w1.x > 0.001) {
      float facetPulse = 0.5 + 0.5 * sin(uTime * 2.2 + vFacetSeed * 19.3);
      float glint = pow(max(dot(reflect(-V, N), L0), 0.0), 42.0) * (0.65 + 0.65 * facetPulse);
      float glint2 = pow(max(dot(reflect(-V, N), L2), 0.0), 56.0) * (0.55 + 0.75 * (1.0 - facetPulse));
      vec3 ice = vec3(0.76, 0.91, 1.0);
      col += ice * (glint + glint2 * 0.85) * w1.x * 1.18;
      col += vec3(0.53, 0.86, 1.0) * edgeCrisp * w1.x * 0.58;
    }

    if (w1.y > 0.001) {
      float phase = (N.x * 0.7 + N.y * 1.1 + N.z * 0.5) * harmFreq + uTime * 1.05;
      float bands = 0.5 + 0.5 * sin(phase);
      float contour = pow(bands, 9.0);
      float crossHarm = pow(0.5 + 0.5 * cos(ndotv * (harmFreq * 1.45) - uTime * 0.8), 11.0);
      vec3 holo = thinFilmPalette(ndotv + iridShift + contour * 0.35);
      col += holo * (contour * 0.70 + crossHarm * 0.44) * (0.35 + 0.65 * fresnel) * w1.y;
    }

    if (w1.z > 0.001) {
      vec3 solarDir = normalize(mix(uLightDirA0, uLightDirB0, uMix));
      float corona = pow(max(dot(N, solarDir) * 0.5 + 0.5, 0.0), 2.4) * pow(1.0 - ndotv, 3.2);
      vec3 flareCol = mix(vec3(0.82, 0.54, 0.22), vec3(0.95, 0.82, 0.58), corona);
      vec3 velvetCore = vec3(0.006, 0.010, 0.018) * (0.5 + 0.5 * diff0);
      col = mix(col, velvetCore + flareCol * corona * 1.65 + C2 * edgeCrisp * 0.24, w1.z * 0.90);
    }

    col *= 1.0 + uActivity * 0.16;

    // Soft-shoulder compression prevents clipping to flat white
    col = col / (vec3(1.0) + col * 0.46);
    col = min(col, vec3(0.92));

    float alpha = clamp(alphaBase + fresnel * 0.24 + uActivity * 0.04, 0.56, 0.96);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

function buildIdentity(scope: ResourceScope, _pal: Palette): ProceduralExhibit {
  void _pal;
  const root = new Group();
  const parts: ExhibitPart[] = [];

  const DWELL_SEC = 3.8;
  const MORPH_SEC = 1.4;
  const CYCLE_SEC = DWELL_SEC + MORPH_SEC;

  const rng = prismMulberry32(0x1f3a9d7);
  let bag: OpticalModeId[] = [];
  let lastMode: OpticalModeId | -1 = -1;
  const nextMode = (): OpticalModeId => {
    if (bag.length === 0) {
      bag = [0, 1, 2, 3, 4, 5, 6];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = bag[i];
        bag[i] = bag[j];
        bag[j] = tmp;
      }
      if (bag[0] === lastMode) {
        const swap = bag[0];
        bag[0] = bag[bag.length - 1];
        bag[bag.length - 1] = swap;
      }
    }
    const m = bag.shift()!;
    lastMode = m;
    return m;
  };

  let stateA = createOpticalState(rng, nextMode());
  let stateB = createOpticalState(rng, nextMode());
  let lastCycleIdx = 0;

  // Part 0: Solitary 24-facet hexagonal bipyramidal antiprism (zero external extras)
  const shellPart = addPart(parts, root, 'prism-shell', new Vector3(0, 0, 0), new Vector3(0, 0.22, 0.14));
  const { faceted, indexed } = createAntiprismGeometries(0x41c8e2);
  scope.geo(faceted);
  scope.geo(indexed);

  const prismUniforms = {
    uTime: { value: 0 },
    uMix: { value: 0 },
    uActivity: { value: 0 },
    uModeA0: { value: new Float32Array(stateA.weights0) },
    uModeB0: { value: new Float32Array(stateB.weights0) },
    uModeA1: { value: new Float32Array(stateA.weights1) },
    uModeB1: { value: new Float32Array(stateB.weights1) },
    uBaseA: { value: stateA.baseColor.clone() },
    uBaseB: { value: stateB.baseColor.clone() },
    uAccentA: { value: stateA.accentColor.clone() },
    uAccentB: { value: stateB.accentColor.clone() },
    uParamsA: { value: new Float32Array([stateA.opacity, stateA.iridShift, stateA.dispersion, stateA.harmonicFreq]) },
    uParamsB: { value: new Float32Array([stateB.opacity, stateB.iridShift, stateB.dispersion, stateB.harmonicFreq]) },
    uLightDirA0: { value: stateA.lightDir[0].clone() },
    uLightDirA1: { value: stateA.lightDir[1].clone() },
    uLightDirA2: { value: stateA.lightDir[2].clone() },
    uLightDirA3: { value: stateA.lightDir[3].clone() },
    uLightDirB0: { value: stateB.lightDir[0].clone() },
    uLightDirB1: { value: stateB.lightDir[1].clone() },
    uLightDirB2: { value: stateB.lightDir[2].clone() },
    uLightDirB3: { value: stateB.lightDir[3].clone() },
    uLightColA0: { value: stateA.lightCol[0].clone() },
    uLightColA1: { value: stateA.lightCol[1].clone() },
    uLightColA2: { value: stateA.lightCol[2].clone() },
    uLightColA3: { value: stateA.lightCol[3].clone() },
    uLightColB0: { value: stateB.lightCol[0].clone() },
    uLightColB1: { value: stateB.lightCol[1].clone() },
    uLightColB2: { value: stateB.lightCol[2].clone() },
    uLightColB3: { value: stateB.lightCol[3].clone() },
    uLightSharpA: { value: new Float32Array(stateA.lightSharp) },
    uLightSharpB: { value: new Float32Array(stateB.lightSharp) },
  };

  const prismMat = scope.mat(
    new ShaderMaterial({
      uniforms: prismUniforms,
      vertexShader: PRISM_VERT,
      fragmentShader: PRISM_FRAG,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  const prismMesh = new Mesh(faceted, prismMat);
  prismMesh.renderOrder = 1;
  shellPart.add(prismMesh);

  // Ultra-fine dynamic dihedral edges (36 architectural lines)
  const edgeGeo = scope.geo(new EdgesGeometry(indexed, 15));
  const edgeUniforms = {
    uEdgeA: { value: stateA.edgeColor.clone() },
    uEdgeB: { value: stateB.edgeColor.clone() },
    uMix: { value: 0 },
    uTime: { value: 0 },
    uActivity: { value: 0 },
  };
  const edgeMat = scope.mat(
    new ShaderMaterial({
      uniforms: edgeUniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform vec3 uEdgeA;
        uniform vec3 uEdgeB;
        uniform float uMix;
        uniform float uTime;
        uniform float uActivity;
        varying vec3 vPos;
        void main() {
          vec3 col = mix(uEdgeA, uEdgeB, uMix);
          float sweep = 0.45 + 0.55 * sin(vPos.y * 3.1 - uTime * 1.15 + vPos.x * 1.5);
          float alpha = (0.20 + 0.34 * sweep) * (1.0 + uActivity * 0.22);
          col = col / (vec3(1.0) + col * 0.35);
          gl_FragColor = vec4(col, min(alpha, 0.72));
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  const edgeLines = new LineSegments(edgeGeo, edgeMat);
  edgeLines.renderOrder = 2;
  shellPart.add(edgeLines);

  // Part 1: Strictly contained internal optical core (axial needle + crossed caustics)
  const corePart = addPart(parts, root, 'prism-core', new Vector3(0, 0, 0), new Vector3(0, -0.18, 0.14));
  const needleGeo = scope.geo(new OctahedronGeometry(0.18, 0));
  needleGeo.scale(0.65, 4.3, 0.65);
  const needleNonIdx = scope.geo(needleGeo.toNonIndexed());
  needleNonIdx.computeVertexNormals();

  const coreUniforms = {
    uCoreA: { value: stateA.coreColor.clone() },
    uCoreB: { value: stateB.coreColor.clone() },
    uMix: { value: 0 },
    uTime: { value: 0 },
  };
  const needleMat = scope.mat(
    new ShaderMaterial({
      uniforms: coreUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform vec3 uCoreA;
        uniform vec3 uCoreB;
        uniform float uMix;
        uniform float uTime;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vec3 base = mix(uCoreA, uCoreB, uMix);
          float f = pow(1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0), 1.8);
          float pulse = 0.84 + 0.16 * sin(uTime * 1.8);
          vec3 col = mix(vec3(1.0, 0.96, 0.89), base, 0.45 + 0.45 * f) * (0.55 + 0.85 * f) * pulse;
          col = col / (vec3(1.0) + col * 0.42);
          gl_FragColor = vec4(col, 0.68 + 0.24 * f);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  const needleMesh = new Mesh(needleNonIdx, needleMat);
  needleMesh.renderOrder = 0;
  corePart.add(needleMesh);

  // Subtle crossed internal caustic planes (strictly inside r <= 0.28 < 0.62)
  const causticGeo = scope.geo(new PlaneGeometry(0.54, 1.44));
  const causticMat = scope.mat(
    new ShaderMaterial({
      uniforms: coreUniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform vec3 uCoreA;
        uniform vec3 uCoreB;
        uniform float uMix;
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float r = length(vUv * vec2(1.0, 0.92));
          float mask = exp(-r * r * 3.6) * (1.0 - smoothstep(0.68, 0.98, r));
          float bands = 0.5 + 0.5 * sin(vUv.y * 10.0 - uTime * 1.4 + abs(vUv.x) * 4.0);
          vec3 col = mix(uCoreA, uCoreB, uMix);
          float alpha = mask * (0.14 + 0.22 * pow(bands, 2.0));
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  const causticA = new Mesh(causticGeo, causticMat);
  const causticB = new Mesh(causticGeo, causticMat);
  causticB.rotation.y = Math.PI / 2;
  causticA.renderOrder = 0;
  causticB.renderOrder = 0;
  corePart.add(causticA, causticB);

  const uploadState = (slot: 'A' | 'B', st: OpticalState) => {
    if (slot === 'A') {
      prismUniforms.uModeA0.value.set(st.weights0);
      prismUniforms.uModeA1.value.set(st.weights1);
      prismUniforms.uBaseA.value.copy(st.baseColor);
      prismUniforms.uAccentA.value.copy(st.accentColor);
      prismUniforms.uParamsA.value.set([st.opacity, st.iridShift, st.dispersion, st.harmonicFreq]);
      prismUniforms.uLightDirA0.value.copy(st.lightDir[0]);
      prismUniforms.uLightDirA1.value.copy(st.lightDir[1]);
      prismUniforms.uLightDirA2.value.copy(st.lightDir[2]);
      prismUniforms.uLightDirA3.value.copy(st.lightDir[3]);
      prismUniforms.uLightColA0.value.copy(st.lightCol[0]);
      prismUniforms.uLightColA1.value.copy(st.lightCol[1]);
      prismUniforms.uLightColA2.value.copy(st.lightCol[2]);
      prismUniforms.uLightColA3.value.copy(st.lightCol[3]);
      prismUniforms.uLightSharpA.value.set(st.lightSharp);
      edgeUniforms.uEdgeA.value.copy(st.edgeColor);
      coreUniforms.uCoreA.value.copy(st.coreColor);
    } else {
      prismUniforms.uModeB0.value.set(st.weights0);
      prismUniforms.uModeB1.value.set(st.weights1);
      prismUniforms.uBaseB.value.copy(st.baseColor);
      prismUniforms.uAccentB.value.copy(st.accentColor);
      prismUniforms.uParamsB.value.set([st.opacity, st.iridShift, st.dispersion, st.harmonicFreq]);
      prismUniforms.uLightDirB0.value.copy(st.lightDir[0]);
      prismUniforms.uLightDirB1.value.copy(st.lightDir[1]);
      prismUniforms.uLightDirB2.value.copy(st.lightDir[2]);
      prismUniforms.uLightDirB3.value.copy(st.lightDir[3]);
      prismUniforms.uLightColB0.value.copy(st.lightCol[0]);
      prismUniforms.uLightColB1.value.copy(st.lightCol[1]);
      prismUniforms.uLightColB2.value.copy(st.lightCol[2]);
      prismUniforms.uLightColB3.value.copy(st.lightCol[3]);
      prismUniforms.uLightSharpB.value.set(st.lightSharp);
      edgeUniforms.uEdgeB.value.copy(st.edgeColor);
      coreUniforms.uCoreB.value.copy(st.coreColor);
    }
  };

  return {
    root,
    parts,
    update: (tSec, activity) => {
      const cycleIdx = Math.floor(tSec / CYCLE_SEC);
      if (cycleIdx !== lastCycleIdx) {
        if (cycleIdx === lastCycleIdx + 1) {
          stateA = stateB;
          stateB = createOpticalState(rng, nextMode());
        } else {
          stateA = createOpticalState(rng, nextMode());
          stateB = createOpticalState(rng, nextMode());
        }
        uploadState('A', stateA);
        uploadState('B', stateB);
        lastCycleIdx = cycleIdx;
      }

      const localT = tSec % CYCLE_SEC;
      const mixVal =
        localT < DWELL_SEC ? 0 : prismEaseInOutQuint(Math.max(0, Math.min(1, (localT - DWELL_SEC) / MORPH_SEC)));

      prismUniforms.uTime.value = tSec;
      prismUniforms.uMix.value = mixVal;
      prismUniforms.uActivity.value = activity;

      edgeUniforms.uTime.value = tSec;
      edgeUniforms.uMix.value = mixVal;
      edgeUniforms.uActivity.value = activity;

      coreUniforms.uTime.value = tSec;
      coreUniforms.uMix.value = mixVal;

      // Calm sculptural rotation with counter-rotating internal light core
      const boost = 1 + activity * 0.48;
      shellPart.rotation.y = tSec * 0.22 * boost;
      shellPart.rotation.x = Math.sin(tSec * 0.35) * 0.08;
      shellPart.rotation.z = Math.cos(tSec * 0.28) * 0.05;
      corePart.rotation.y = -tSec * 0.14 * boost;
      corePart.rotation.x = -Math.sin(tSec * 0.32) * 0.06;
    },
    dispose: () => scope.dispose(),
  };
}

/* -------------------------------------------------------------------------- */
/*  2. DOCUMENTARY — Cinema Production Console & Timeline Rig                 */
/* -------------------------------------------------------------------------- */

function buildDocumentary(scope: ResourceScope, pal: Palette): ProceduralExhibit {
  const root = new Group();
  const parts: ExhibitPart[] = [];

  // Part 0: Wide 16:9 cinema reference monitor with /demos/documentary-engine.jpg
  const monitor = addPart(parts, root, 'cinema-monitor', new Vector3(0, 0.26, -0.18), new Vector3(0, 0.34, -0.4));
  const chassisGeo = scope.geo(new BoxGeometry(2.56, 1.5, 0.16));
  const chassis = new Mesh(chassisGeo, pal.anodized);
  monitor.add(chassis);
  addEdgeOverlay(scope, monitor, chassisGeo, '#68d0ff', 0.28);

  const fallbackTex = createScreenFallbackTexture(
    scope,
    'DOCUMENTARY ENGINE',
    '01 / PRODUCTION MASTER · 24FPS',
    '#68d0ff',
  );
  const screenMat = scope.mat(
    new MeshStandardMaterial({
      color: '#ffffff',
      map: fallbackTex ?? undefined,
      emissive: '#ffffff',
      emissiveMap: fallbackTex ?? undefined,
      emissiveIntensity: 0.72,
      roughness: 0.22,
      metalness: 0.1,
    }),
  );
  attachImageTexture(scope, screenMat, '/demos/documentary-engine.jpg');

  const screen = new Mesh(scope.geo(new PlaneGeometry(2.36, 1.32)), screenMat);
  screen.position.z = 0.086;
  monitor.add(screen);

  // Illuminated top tally & bottom bezel bar
  const tally = new Mesh(scope.geo(new BoxGeometry(0.42, 0.04, 0.04)), pal.cyanGlow);
  tally.position.set(0, 0.77, 0.06);
  monitor.add(tally);
  const brassTrim = new Mesh(scope.geo(new BoxGeometry(2.58, 0.04, 0.18)), pal.brass);
  brassTrim.position.y = -0.76;
  monitor.add(brassTrim);

  // Monitor stand arm
  const neck = new Mesh(scope.geo(new BoxGeometry(0.24, 0.56, 0.14)), pal.obsidian);
  neck.position.set(0, -1.0, -0.06);
  monitor.add(neck);

  // Part 1 & 2: Dual spinning cinema reel / telemetry rings
  const reels: Group[] = [];
  const reelConfigs = [
    { name: 'reel-left', base: new Vector3(-1.52, 0.36, -0.04), delta: new Vector3(-0.62, 0.22, -0.14) },
    { name: 'reel-right', base: new Vector3(1.52, 0.36, -0.04), delta: new Vector3(0.62, 0.22, -0.14) },
  ];
  const spokeGeo = scope.geo(new BoxGeometry(0.05, 0.74, 0.04));
  reelConfigs.forEach((cfg) => {
    const p = addPart(parts, root, cfg.name, cfg.base, cfg.delta);
    const spinner = new Group();
    p.add(spinner);
    spinner.add(new Mesh(scope.geo(new TorusGeometry(0.42, 0.04, 14, 36)), pal.titanium));
    spinner.add(new Mesh(scope.geo(new TorusGeometry(0.32, 0.015, 10, 32)), pal.cyanGlow));
    const hub = new Mesh(scope.geo(new CylinderGeometry(0.11, 0.11, 0.1, 18)), pal.brass);
    hub.rotation.x = Math.PI / 2;
    spinner.add(hub);
    for (let s = 0; s < 3; s++) {
      const spoke = new Mesh(spokeGeo, pal.anodized);
      spoke.rotation.z = (s * Math.PI) / 3;
      spinner.add(spoke);
    }
    reels.push(spinner);
  });

  // Part 3: 3D multi-track timeline deck floating in front
  const timeline = addPart(parts, root, 'timeline-deck', new Vector3(0.08, -0.72, 0.52), new Vector3(0, -0.35, 0.58));
  const deckGeo = scope.geo(new BoxGeometry(2.44, 0.08, 0.78));
  const deck = new Mesh(deckGeo, pal.obsidian);
  deck.rotation.x = 0.22;
  timeline.add(deck);
  addEdgeOverlay(scope, deck, deckGeo, '#68d0ff', 0.32);

  const trackColors = ['#38bdf8', '#e8c48b', '#34d399'] as const;
  const clipMats = trackColors.map((col) =>
    scope.mat(
      new MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.45,
        metalness: 0.35,
        roughness: 0.25,
      }),
    ),
  );
  const clipNodes: { mesh: Mesh; baseX: number; speed: number }[] = [];
  const clipSpecs = [
    // [trackIdx, x, width]
    [0, -0.78, 0.56],
    [0, -0.1, 0.62],
    [0, 0.66, 0.72],
    [1, -0.86, 0.42],
    [1, -0.26, 0.58],
    [1, 0.36, 0.44],
    [1, 0.92, 0.32],
    [2, -0.62, 0.82],
    [2, 0.32, 0.68],
    [2, 0.96, 0.26],
  ] as const;

  clipSpecs.forEach(([track, x, w], idx) => {
    const z = -0.22 + track * 0.22;
    const mesh = new Mesh(scope.geo(new BoxGeometry(w, 0.09, 0.14)), clipMats[track]);
    mesh.position.set(x, 0.09, z);
    deck.add(mesh);
    clipNodes.push({ mesh, baseX: x, speed: 0.6 + (idx % 3) * 0.25 });
  });

  // Animated playhead scrubber bar
  const playhead = new Mesh(scope.geo(new BoxGeometry(0.03, 0.18, 0.74)), pal.cyanGlow);
  playhead.position.set(0, 0.12, 0);
  deck.add(playhead);

  // Part 4: Machined cinema lens assembly + soft volumetric cyan light cone
  const lensRig = addPart(parts, root, 'cinema-lens', new Vector3(-1.26, -0.62, 0.58), new Vector3(-0.56, -0.24, 0.54));
  const lensPivot = new Group();
  lensPivot.rotation.set(0.12, 0.42, 0);
  lensRig.add(lensPivot);

  const barrel1 = new Mesh(scope.geo(new CylinderGeometry(0.26, 0.28, 0.38, 24)), pal.obsidian);
  barrel1.rotation.x = Math.PI / 2;
  lensPivot.add(barrel1);
  const focusRing = new Mesh(scope.geo(new TorusGeometry(0.28, 0.032, 12, 32)), pal.brass);
  focusRing.position.z = 0.06;
  lensPivot.add(focusRing);
  const frontElement = new Mesh(scope.geo(new CylinderGeometry(0.22, 0.22, 0.05, 24)), pal.cyanGlass);
  frontElement.rotation.x = Math.PI / 2;
  frontElement.position.z = 0.2;
  lensPivot.add(frontElement);

  const coneMat = scope.mat(
    new MeshBasicMaterial({
      color: '#68d0ff',
      transparent: true,
      opacity: 0.14,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  const lightCone = new Mesh(scope.geo(new ConeGeometry(0.46, 1.05, 24, 1, true)), coneMat);
  lightCone.rotation.x = -Math.PI / 2;
  lightCone.position.z = 0.72;
  lensPivot.add(lightCone);

  // Part 5: Grading control jog console
  const consoleDeck = addPart(parts, root, 'grading-console', new Vector3(1.18, -0.78, 0.52), new Vector3(0.48, -0.34, 0.38));
  const pad = new Mesh(scope.geo(new BoxGeometry(0.68, 0.1, 0.48)), pal.anodized);
  pad.rotation.x = 0.22;
  consoleDeck.add(pad);
  for (let i = 0; i < 3; i++) {
    const wheel = new Mesh(scope.geo(new CylinderGeometry(0.085, 0.09, 0.06, 20)), i === 1 ? pal.brass : pal.titanium);
    wheel.position.set(-0.2 + i * 0.2, 0.08, 0);
    pad.add(wheel);
  }

  return {
    root,
    parts,
    update: (tSec, activity) => {
      const rate = 1 + activity * 1.1;
      reels[0].rotation.z = -tSec * 0.75 * rate;
      reels[1].rotation.z = -tSec * 0.58 * rate;
      playhead.position.x = Math.sin(tSec * 0.72) * 1.05;
      clipNodes.forEach(({ mesh, baseX, speed }, i) => {
        mesh.position.x = baseX + Math.sin(tSec * speed + i) * (0.025 + activity * 0.045);
        mesh.position.y = 0.09 + Math.max(0, Math.sin(tSec * 1.8 + i)) * activity * 0.08;
      });
      coneMat.opacity = 0.11 + Math.sin(tSec * 2.1) * 0.035 + activity * 0.06;
    },
    dispose: () => scope.dispose(),
  };
}

/* -------------------------------------------------------------------------- */
/*  3. WIEL — Voice-First Trading Terminal                                    */
/* -------------------------------------------------------------------------- */

function buildWiel(scope: ResourceScope, pal: Palette): ProceduralExhibit {
  const root = new Group();
  const parts: ExhibitPart[] = [];

  // Part 0: Stepped glass & obsidian data plinth
  const plinth = addPart(parts, root, 'data-plinth', new Vector3(0, -1.02, 0), new Vector3(0, -0.5, 0));
  const baseGeo = scope.geo(new BoxGeometry(2.75, 0.16, 1.65));
  const baseMesh = new Mesh(baseGeo, pal.obsidian);
  plinth.add(baseMesh);
  addEdgeOverlay(scope, plinth, baseGeo, '#e8c48b', 0.34);

  const glassTier = new Mesh(scope.geo(new BoxGeometry(2.42, 0.08, 1.38)), pal.darkGlass);
  glassTier.position.y = 0.12;
  plinth.add(glassTier);

  // Part 1: Angled obsidian & brass trading monolith displaying /demos/wiel.jpg
  const monolith = addPart(parts, root, 'trading-monolith', new Vector3(-0.1, 0.24, -0.18), new Vector3(0, 0.36, -0.44));
  const frameGroup = new Group();
  frameGroup.rotation.x = -0.14;
  monolith.add(frameGroup);

  const bodyGeo = scope.geo(new BoxGeometry(2.26, 1.42, 0.14));
  frameGroup.add(new Mesh(bodyGeo, pal.obsidian));
  addEdgeOverlay(scope, frameGroup, bodyGeo, '#e8c48b', 0.38);

  const brassBezelTop = new Mesh(scope.geo(new BoxGeometry(2.3, 0.045, 0.16)), pal.brass);
  brassBezelTop.position.y = 0.72;
  frameGroup.add(brassBezelTop);
  const brassBezelBot = new Mesh(scope.geo(new BoxGeometry(2.3, 0.055, 0.16)), pal.brass);
  brassBezelBot.position.y = -0.72;
  frameGroup.add(brassBezelBot);

  const fallbackTex = createScreenFallbackTexture(
    scope,
    'WIEL // DRAGONFLY',
    '02 / VOICE-FIRST EXECUTION TERMINAL',
    '#34d399',
    '#071412',
    '#0e2420',
  );
  const screenMat = scope.mat(
    new MeshStandardMaterial({
      color: '#ffffff',
      map: fallbackTex ?? undefined,
      emissive: '#ffffff',
      emissiveMap: fallbackTex ?? undefined,
      emissiveIntensity: 0.74,
      roughness: 0.2,
      metalness: 0.12,
    }),
  );
  attachImageTexture(scope, screenMat, '/demos/wiel.jpg');

  const screen = new Mesh(scope.geo(new PlaneGeometry(2.1, 1.26)), screenMat);
  screen.position.z = 0.076;
  frameGroup.add(screen);

  // Part 2: Rising 3D animated candlestick bars (emerald #34d399 & champagne-brass #e8c48b)
  const candlesGroup = addPart(parts, root, 'candlestick-cluster', new Vector3(-0.08, -0.72, 0.42), new Vector3(0, -0.12, 0.62));
  const emeraldMat = scope.mat(
    new MeshStandardMaterial({
      color: '#34d399',
      emissive: '#10b981',
      emissiveIntensity: 0.58,
      metalness: 0.35,
      roughness: 0.22,
    }),
  );
  const brassCandleMat = scope.mat(
    new MeshStandardMaterial({
      color: '#e8c48b',
      emissive: '#b8883c',
      emissiveIntensity: 0.5,
      metalness: 0.68,
      roughness: 0.24,
    }),
  );
  const candleBars: { body: Mesh; wick: Mesh; baseH: number; phase: number }[] = [];
  const candleData = [
    [0.34, true],
    [0.24, false],
    [0.46, true],
    [0.58, true],
    [0.32, false],
    [0.64, true],
    [0.42, false],
    [0.74, true],
    [0.52, true],
    [0.82, true],
  ] as const;

  candleData.forEach(([h, isUp], i) => {
    const x = -0.92 + i * 0.205;
    const z = Math.sin(i * 0.7) * 0.08;
    const mat = isUp ? emeraldMat : brassCandleMat;
    const body = new Mesh(scope.geo(new BoxGeometry(0.11, 1, 0.11)), mat);
    body.scale.y = h;
    body.position.set(x, h * 0.5, z);
    candlesGroup.add(body);

    const wick = new Mesh(scope.geo(new CylinderGeometry(0.012, 0.012, 1, 8)), pal.titanium);
    wick.scale.y = h + 0.22;
    wick.position.set(x, (h + 0.22) * 0.5, z);
    candlesGroup.add(wick);

    candleBars.push({ body, wick, baseH: h, phase: i * 0.65 });
  });

  // Part 3: Pulsing concentric voice-waveform ring floating beside the screen
  const voiceGroup = addPart(parts, root, 'voice-waveform', new Vector3(1.36, 0.42, 0.24), new Vector3(0.68, 0.32, 0.28));
  const voicePivot = new Group();
  voicePivot.rotation.y = -0.32;
  voiceGroup.add(voicePivot);

  const voiceRings: Mesh[] = [];
  [0.22, 0.36, 0.5].forEach((r, idx) => {
    const ring = new Mesh(
      scope.geo(new TorusGeometry(r, 0.018 - idx * 0.003, 12, 42)),
      idx === 1 ? emeraldMat : pal.cyanGlow,
    );
    voicePivot.add(ring);
    voiceRings.push(ring);
  });

  const voiceBars: Mesh[] = [];
  const vBarGeo = scope.geo(new BoxGeometry(0.028, 0.14, 0.028));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const bar = new Mesh(vBarGeo, i % 2 === 0 ? emeraldMat : pal.brass);
    bar.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0);
    bar.rotation.z = a + Math.PI / 2;
    voicePivot.add(bar);
    voiceBars.push(bar);
  }

  // Part 4 & 5: Two translucent side glass order-book panels
  const leftOrder = addPart(parts, root, 'orderbook-left', new Vector3(-1.46, 0.14, 0.16), new Vector3(-0.62, 0.18, 0.24));
  const leftPane = new Group();
  leftPane.rotation.y = 0.42;
  leftOrder.add(leftPane);
  const sideGeo = scope.geo(new BoxGeometry(0.64, 1.08, 0.035));
  leftPane.add(new Mesh(sideGeo, pal.darkGlass));
  addEdgeOverlay(scope, leftPane, sideGeo, '#34d399', 0.55);
  for (let i = 0; i < 6; i++) {
    const w = 0.18 + ((i * 17) % 10) * 0.03;
    const row = new Mesh(scope.geo(new BoxGeometry(w, 0.045, 0.02)), i < 3 ? emeraldMat : brassCandleMat);
    row.position.set(-0.24 + w * 0.5, 0.34 - i * 0.14, 0.025);
    leftPane.add(row);
  }

  const rightOrder = addPart(parts, root, 'orderbook-right', new Vector3(1.38, -0.34, 0.28), new Vector3(0.58, -0.22, 0.34));
  const rightPane = new Group();
  rightPane.rotation.y = -0.38;
  rightOrder.add(rightPane);
  const rightGeo = scope.geo(new BoxGeometry(0.68, 0.64, 0.035));
  rightPane.add(new Mesh(rightGeo, pal.darkGlass));
  addEdgeOverlay(scope, rightPane, rightGeo, '#e8c48b', 0.55);
  for (let i = 0; i < 4; i++) {
    const w = 0.22 + ((i * 13) % 8) * 0.035;
    const row = new Mesh(scope.geo(new BoxGeometry(w, 0.04, 0.02)), i % 2 === 0 ? pal.cyanGlow : brassCandleMat);
    row.position.set(-0.26 + w * 0.5, 0.18 - i * 0.12, 0.025);
    rightPane.add(row);
  }

  return {
    root,
    parts,
    update: (tSec, activity) => {
      candleBars.forEach(({ body, wick, baseH, phase }) => {
        const pulse = 1 + Math.sin(tSec * 2.1 + phase) * (0.14 + activity * 0.16);
        const h = Math.max(0.12, baseH * pulse);
        body.scale.y = h;
        body.position.y = h * 0.5;
        wick.scale.y = h + 0.22;
        wick.position.y = (h + 0.22) * 0.5;
      });
      voiceRings.forEach((ring, idx) => {
        const s = 1 + Math.sin(tSec * 3.2 - idx * 0.7) * (0.08 + activity * 0.08);
        ring.scale.setScalar(s);
      });
      voiceBars.forEach((bar, i) => {
        bar.scale.y = 0.65 + Math.abs(Math.sin(tSec * 4.5 + i * 0.8)) * (0.9 + activity * 0.6);
      });
      voicePivot.rotation.z = tSec * 0.24;
    },
    dispose: () => scope.dispose(),
  };
}

/* -------------------------------------------------------------------------- */
/*  4. BBVA — Kinetic Mobile & Web Banking Core                               */
/* -------------------------------------------------------------------------- */

function buildBbva(scope: ResourceScope, pal: Palette): ProceduralExhibit {
  const root = new Group();
  const parts: ExhibitPart[] = [];

  const sapphireMetal = scope.mat(
    new MeshStandardMaterial({
      color: '#0e2c59',
      metalness: 0.72,
      roughness: 0.24,
      emissive: '#081e42',
      emissiveIntensity: 0.3,
    }),
  );

  // Part 0: Wide angled glass web viewport
  const webPart = addPart(parts, root, 'web-viewport', new Vector3(-0.34, 0.16, -0.22), new Vector3(-0.38, 0.24, -0.45));
  const webGroup = new Group();
  webGroup.rotation.set(-0.08, 0.18, 0);
  webPart.add(webGroup);

  const webFrameGeo = scope.geo(new BoxGeometry(2.22, 1.38, 0.08));
  webGroup.add(new Mesh(webFrameGeo, sapphireMetal));
  addEdgeOverlay(scope, webGroup, webFrameGeo, '#6cb8ff', 0.45);

  const webTex = createBbvaWebTexture(scope);
  const webScreenMat = scope.mat(
    new MeshStandardMaterial({
      color: '#ffffff',
      map: webTex ?? undefined,
      emissive: '#ffffff',
      emissiveMap: webTex ?? undefined,
      emissiveIntensity: 0.78,
      roughness: 0.18,
      metalness: 0.1,
    }),
  );
  const webScreen = new Mesh(scope.geo(new PlaneGeometry(2.08, 1.24)), webScreenMat);
  webScreen.position.z = 0.046;
  webGroup.add(webScreen);

  // Part 1: Floating dark-sapphire smartphone frame in foreground
  const phonePart = addPart(parts, root, 'mobile-core', new Vector3(0.68, -0.14, 0.44), new Vector3(0.56, -0.14, 0.56));
  const phoneGroup = new Group();
  phoneGroup.rotation.set(-0.06, -0.28, 0.04);
  phonePart.add(phoneGroup);

  const phoneGeo = scope.geo(new BoxGeometry(0.84, 1.62, 0.095));
  phoneGroup.add(new Mesh(phoneGeo, sapphireMetal));
  addEdgeOverlay(scope, phoneGroup, phoneGeo, '#7cdbff', 0.55);

  // Titanium side rails
  const railGeo = scope.geo(new BoxGeometry(0.025, 1.54, 0.075));
  const leftRail = new Mesh(railGeo, pal.titanium);
  leftRail.position.x = -0.425;
  phoneGroup.add(leftRail);
  const rightRail = new Mesh(railGeo, pal.titanium);
  rightRail.position.x = 0.425;
  phoneGroup.add(rightRail);

  const mobileTex = createBbvaMobileTexture(scope);
  const mobileScreenMat = scope.mat(
    new MeshStandardMaterial({
      color: '#ffffff',
      map: mobileTex ?? undefined,
      emissive: '#ffffff',
      emissiveMap: mobileTex ?? undefined,
      emissiveIntensity: 0.82,
      roughness: 0.16,
      metalness: 0.1,
    }),
  );
  const phoneScreen = new Mesh(scope.geo(new PlaneGeometry(0.75, 1.5)), mobileScreenMat);
  phoneScreen.position.z = 0.052;
  phoneGroup.add(phoneScreen);

  // Part 2: Outer tilted brushed-titanium security ring
  const ringOuterPart = addPart(parts, root, 'security-ring-outer', new Vector3(0, 0.02, 0), new Vector3(-0.44, 0.36, 0.2));
  const ringOuter = new Group();
  ringOuter.rotation.set(1.18, 0.32, 0.24);
  ringOuterPart.add(ringOuter);
  ringOuter.add(new Mesh(scope.geo(new TorusGeometry(1.52, 0.036, 14, 64)), pal.titanium));

  // Part 3: Inner counter-tilted electric-cyan security ring
  const ringInnerPart = addPart(parts, root, 'security-ring-inner', new Vector3(0, 0.02, 0), new Vector3(0.44, -0.36, -0.2));
  const ringInner = new Group();
  ringInner.rotation.set(-0.95, 0.45, -0.22);
  ringInnerPart.add(ringInner);
  ringInner.add(new Mesh(scope.geo(new TorusGeometry(1.28, 0.024, 12, 56)), pal.cyanGlow));

  // Part 4: Glowing transaction beacon nodes
  const beaconsPart = addPart(parts, root, 'transaction-beacons', new Vector3(0, 0.02, 0), new Vector3(0, 0.48, 0.34));
  const beaconOrbit = new Group();
  beaconsPart.add(beaconOrbit);
  const beaconNodes: Mesh[] = [];
  const beaconGeo = scope.geo(new OctahedronGeometry(0.1, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const node = new Mesh(beaconGeo, i % 2 === 0 ? pal.cyanGlow : pal.brass);
    node.position.set(Math.cos(a) * 1.44, Math.sin(a) * 0.56, Math.sin(a) * 1.12);
    beaconOrbit.add(node);
    beaconNodes.push(node);
  }

  return {
    root,
    parts,
    update: (tSec, activity) => {
      const rate = 1 + activity * 0.9;
      ringOuter.rotation.z = tSec * 0.28 * rate;
      ringInner.rotation.z = -tSec * 0.38 * rate;
      beaconOrbit.rotation.y = tSec * 0.45 * rate;
      phoneGroup.position.y = Math.sin(tSec * 1.5) * 0.045;
      beaconNodes.forEach((n, i) => {
        n.rotation.y = tSec * 1.4 + i;
        const s = 0.88 + Math.sin(tSec * 2.8 + i) * 0.18;
        n.scale.setScalar(s);
      });
    },
    dispose: () => scope.dispose(),
  };
}

/* -------------------------------------------------------------------------- */
/*  5. JOHNSON — Bio-Analytics Molecular & Data Prism                         */
/* -------------------------------------------------------------------------- */

function buildJohnson(scope: ResourceScope, pal: Palette): ProceduralExhibit {
  const root = new Group();
  const parts: ExhibitPart[] = [];

  const crimsonMat = scope.mat(
    new MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#b91c1c',
      emissiveIntensity: 0.65,
      metalness: 0.35,
      roughness: 0.2,
    }),
  );
  const pearlMat = scope.mat(
    new MeshStandardMaterial({
      color: '#f1f5f9',
      emissive: '#94a3b8',
      emissiveIntensity: 0.24,
      metalness: 0.32,
      roughness: 0.18,
    }),
  );

  // Part 0: Precision clinical optical cylinder chamber
  const chamber = addPart(parts, root, 'optical-chamber', new Vector3(0, 0, 0), new Vector3(0, -0.46, 0));
  const bottomCap = new Mesh(scope.geo(new CylinderGeometry(0.84, 0.94, 0.18, 32)), pal.obsidian);
  bottomCap.position.y = -1.16;
  chamber.add(bottomCap);
  const bottomTrim = new Mesh(scope.geo(new TorusGeometry(0.86, 0.025, 12, 48)), crimsonMat);
  bottomTrim.rotation.x = Math.PI / 2;
  bottomTrim.position.y = -1.07;
  chamber.add(bottomTrim);

  const topCap = new Mesh(scope.geo(new CylinderGeometry(0.76, 0.84, 0.14, 32)), pal.titanium);
  topCap.position.y = 1.16;
  chamber.add(topCap);

  const glassWall = new Mesh(
    scope.geo(new CylinderGeometry(0.76, 0.76, 2.18, 32, 1, true)),
    scope.mat(
      new MeshStandardMaterial({
        color: '#dbeafe',
        emissive: '#3b2b66',
        emissiveIntensity: 0.22,
        metalness: 0.15,
        roughness: 0.1,
        transparent: true,
        opacity: 0.22,
        side: DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  chamber.add(glassWall);

  // Part 1: Rotating 3D double-helix molecular lattice
  const helixPart = addPart(parts, root, 'double-helix', new Vector3(0, 0, 0), new Vector3(0, 0.22, 0.32));
  const helixSpin = new Group();
  helixPart.add(helixSpin);

  const atomGeo = scope.geo(new SphereGeometry(0.085, 16, 16));
  const rungGeo = scope.geo(new CylinderGeometry(0.022, 0.022, 0.88, 10));
  const steps = 12;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const y = -0.92 + t * 1.84;
    const angle = t * Math.PI * 3.1;
    const r = 0.44;

    const a1 = new Mesh(atomGeo, crimsonMat);
    a1.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    helixSpin.add(a1);

    const a2 = new Mesh(atomGeo, pearlMat);
    a2.position.set(Math.cos(angle + Math.PI) * r, y, Math.sin(angle + Math.PI) * r);
    helixSpin.add(a2);

    const rung = new Mesh(rungGeo, pal.cyanGlass);
    rung.position.set(0, y, 0);
    rung.rotation.z = Math.PI / 2;
    rung.rotation.y = -angle;
    helixSpin.add(rung);
  }

  // Part 2: Floating 3D analytical bar-chart columns (left)
  const barsPart = addPart(parts, root, 'analytics-bars', new Vector3(-1.26, -0.22, 0.24), new Vector3(-0.62, -0.1, 0.3));
  const barDeck = new Mesh(scope.geo(new BoxGeometry(0.76, 0.06, 0.42)), pal.obsidian);
  barDeck.position.y = -0.58;
  barsPart.add(barDeck);
  const bars: { mesh: Mesh; baseH: number; phase: number }[] = [];
  const barHeights = [0.46, 0.82, 0.62, 1.05, 0.74];
  barHeights.forEach((h, i) => {
    const mesh = new Mesh(scope.geo(new BoxGeometry(0.095, 1, 0.14)), i % 2 === 0 ? crimsonMat : pearlMat);
    mesh.scale.y = h;
    mesh.position.set(-0.26 + i * 0.13, -0.55 + h * 0.5, 0);
    barsPart.add(mesh);
    bars.push({ mesh, baseH: h, phase: i * 0.8 });
  });

  // Part 3: Clinical bio-analytics HUD screen (right)
  const hudPart = addPart(parts, root, 'clinical-hud', new Vector3(1.26, 0.08, 0.22), new Vector3(0.62, 0.14, 0.3));
  const hudGroup = new Group();
  hudGroup.rotation.y = -0.36;
  hudPart.add(hudGroup);
  const hudGeo = scope.geo(new BoxGeometry(0.88, 1.1, 0.05));
  hudGroup.add(new Mesh(hudGeo, pal.obsidian));
  addEdgeOverlay(scope, hudGroup, hudGeo, '#ef4444', 0.45);
  const jnjTex = createJohnsonScreenTexture(scope);
  const hudScreen = new Mesh(
    scope.geo(new PlaneGeometry(0.8, 1.0)),
    scope.mat(
      new MeshStandardMaterial({
        color: '#ffffff',
        map: jnjTex ?? undefined,
        emissive: '#ffffff',
        emissiveMap: jnjTex ?? undefined,
        emissiveIntensity: 0.78,
        roughness: 0.2,
      }),
    ),
  );
  hudScreen.position.z = 0.03;
  hudGroup.add(hudScreen);

  // Part 4: Orbiting diagnostic telemetry rings
  const ringsPart = addPart(parts, root, 'diagnostic-rings', new Vector3(0, 0.06, 0), new Vector3(0, 0.48, -0.28));
  const ringA = new Group();
  ringA.rotation.set(0.92, 0.28, 0);
  ringsPart.add(ringA);
  ringA.add(new Mesh(scope.geo(new TorusGeometry(1.16, 0.022, 12, 52)), crimsonMat));

  const ringB = new Group();
  ringB.rotation.set(-0.84, -0.36, 0.2);
  ringsPart.add(ringB);
  ringB.add(new Mesh(scope.geo(new TorusGeometry(1.32, 0.02, 12, 52)), pal.cyanGlow));

  return {
    root,
    parts,
    update: (tSec, activity) => {
      const rate = 1 + activity * 1.0;
      helixSpin.rotation.y = tSec * 0.65 * rate;
      ringA.rotation.z = tSec * 0.42 * rate;
      ringB.rotation.z = -tSec * 0.34 * rate;
      bars.forEach(({ mesh, baseH, phase }) => {
        const h = baseH * (1 + Math.sin(tSec * 2.0 + phase) * (0.12 + activity * 0.14));
        mesh.scale.y = h;
        mesh.position.y = -0.55 + h * 0.5;
      });
    },
    dispose: () => scope.dispose(),
  };
}

/* -------------------------------------------------------------------------- */
/*  6. HIPOTECARIO — Modular Microfrontend Architecture Tower                 */
/* -------------------------------------------------------------------------- */

function buildHipotecario(scope: ResourceScope, pal: Palette): ProceduralExhibit {
  const root = new Group();
  const parts: ExhibitPart[] = [];

  const amberGlow = scope.mat(
    new MeshStandardMaterial({
      color: '#ff8a3d',
      emissive: '#ff6a14',
      emissiveIntensity: 0.92,
      metalness: 0.3,
      roughness: 0.22,
    }),
  );
  const amberGlass = scope.mat(
    new MeshStandardMaterial({
      color: '#ff9b54',
      emissive: '#c2520e',
      emissiveIntensity: 0.48,
      metalness: 0.25,
      roughness: 0.16,
      transparent: true,
      opacity: 0.42,
    }),
  );

  // Part 0: Foundation slab + floor-plan wireframe
  const basePart = addPart(parts, root, 'foundation-deck', new Vector3(0, -1.12, 0), new Vector3(0, -0.52, 0));
  const slabGeo = scope.geo(new BoxGeometry(2.36, 0.18, 1.96));
  basePart.add(new Mesh(slabGeo, pal.obsidian));
  addEdgeOverlay(scope, basePart, slabGeo, '#ff8a3d', 0.55);

  const floorGrid = new Mesh(scope.geo(new BoxGeometry(2.12, 0.03, 1.72)), amberGlass);
  floorGrid.position.y = 0.11;
  basePart.add(floorGrid);

  // Helper to build an interlocking architectural microfrontend block
  const makeModule = (
    part: Group,
    w: number,
    h: number,
    d: number,
    title: string,
  ): Group => {
    const inner = new Group();
    part.add(inner);
    const geo = scope.geo(new BoxGeometry(w, h, d));
    inner.add(new Mesh(geo, pal.obsidian));
    addEdgeOverlay(scope, inner, geo, '#ff8a3d', 0.48);

    const tex = createHipotecarioFacadeTexture(scope, title);
    const screen = new Mesh(
      scope.geo(new PlaneGeometry(w * 0.86, h * 0.78)),
      scope.mat(
        new MeshStandardMaterial({
          color: '#ffffff',
          map: tex ?? undefined,
          emissive: '#ffffff',
          emissiveMap: tex ?? undefined,
          emissiveIntensity: 0.72,
          roughness: 0.22,
        }),
      ),
    );
    screen.position.z = d * 0.5 + 0.008;
    inner.add(screen);

    const accentStrip = new Mesh(scope.geo(new BoxGeometry(w * 0.94, 0.04, d + 0.03)), amberGlow);
    accentStrip.position.y = h * 0.5 + 0.02;
    inner.add(accentStrip);
    return inner;
  };

  // Part 1: Lower core shell module
  const modShell = addPart(parts, root, 'mfe-shell', new Vector3(-0.18, -0.62, 0.14), new Vector3(-0.36, -0.18, 0.34));
  makeModule(modShell, 1.56, 0.56, 1.12, '01 // HOST SHELL');

  // Part 2: Mid-left interlocking module
  const modAuth = addPart(parts, root, 'mfe-auth', new Vector3(-0.46, 0.02, -0.18), new Vector3(-0.58, 0.16, -0.28));
  const hoverA = makeModule(modAuth, 1.18, 0.52, 0.96, '02 // ACCOUNTS MFE');

  // Part 3: Mid-right cantilevered module
  const modPay = addPart(parts, root, 'mfe-payments', new Vector3(0.52, 0.28, 0.22), new Vector3(0.58, 0.22, 0.28));
  const hoverB = makeModule(modPay, 1.14, 0.48, 0.88, '03 // CREDITS MFE');

  // Part 4: Upper floating orchestrator penthouse module
  const modTop = addPart(parts, root, 'mfe-orchestrator', new Vector3(0.06, 0.96, -0.02), new Vector3(0, 0.62, 0));
  const hoverTop = makeModule(modTop, 1.24, 0.46, 0.86, '04 // DESIGN SYSTEM');
  const wireHaloGeo = scope.geo(new BoxGeometry(1.48, 0.64, 1.08));
  addEdgeOverlay(scope, hoverTop, wireHaloGeo, '#7cdbff', 0.35);

  // Part 5: Vertical glowing data-bus conduits + rising pulse beads
  const busPart = addPart(parts, root, 'data-bus-conduits', new Vector3(0, 0, 0), new Vector3(0.36, -0.08, -0.48));
  const conduitCoords = [
    [-0.78, -0.44],
    [0.78, -0.44],
    [-0.78, 0.48],
    [0.78, 0.48],
  ] as const;
  const conduitGeo = scope.geo(new CylinderGeometry(0.028, 0.028, 2.24, 10));
  const pulseGeo = scope.geo(new SphereGeometry(0.065, 12, 12));
  const pulses: { mesh: Mesh; phase: number }[] = [];

  conduitCoords.forEach(([x, z], i) => {
    const rod = new Mesh(conduitGeo, i % 2 === 0 ? amberGlow : pal.cyanGlow);
    rod.position.set(x, 0.04, z);
    busPart.add(rod);

    const bead = new Mesh(pulseGeo, i % 2 === 0 ? pal.cyanGlow : amberGlow);
    bead.position.set(x, -0.9, z);
    busPart.add(bead);
    pulses.push({ mesh: bead, phase: i * 1.4 });
  });

  return {
    root,
    parts,
    update: (tSec, activity) => {
      const amp = 1 + activity * 0.7;
      hoverA.position.y = Math.sin(tSec * 1.2 + 0.5) * 0.032 * amp;
      hoverB.position.y = Math.sin(tSec * 1.4 + 1.8) * 0.038 * amp;
      hoverTop.position.y = Math.sin(tSec * 1.1) * 0.055 * amp;
      pulses.forEach(({ mesh, phase }) => {
        const cycle = ((tSec * 0.55 + phase) % 2) / 2;
        mesh.position.y = -0.95 + cycle * 2.02;
      });
    },
    dispose: () => scope.dispose(),
  };
}

/* -------------------------------------------------------------------------- */
/*  7. CITY — Miniature Porteño 3D Diorama (Buenos Aires Obelisco)            */
/* -------------------------------------------------------------------------- */

function buildCity(scope: ResourceScope, pal: Palette): ProceduralExhibit {
  const root = new Group();
  const parts: ExhibitPart[] = [];

  // Part 0: Beveled obsidian diorama plinth with glowing avenue grid
  const plinth = addPart(parts, root, 'diorama-plinth', new Vector3(0, -0.98, 0), new Vector3(0, -0.5, 0));
  const baseGeo = scope.geo(new BoxGeometry(3.04, 0.22, 3.04));
  plinth.add(new Mesh(baseGeo, pal.obsidian));
  addEdgeOverlay(scope, plinth, baseGeo, '#7fd8ff', 0.35);

  const brassBorder = new Mesh(scope.geo(new BoxGeometry(3.12, 0.06, 3.12)), pal.brass);
  brassBorder.position.y = -0.09;
  plinth.add(brassBorder);

  // Glowing avenue cross (9 de Julio & Corrientes)
  const aveMat = scope.mat(
    new MeshStandardMaterial({
      color: '#5ec9ff',
      emissive: '#38bdf8',
      emissiveIntensity: 0.75,
      roughness: 0.25,
    }),
  );
  const aveNS = new Mesh(scope.geo(new BoxGeometry(0.46, 0.02, 2.94)), aveMat);
  aveNS.position.y = 0.115;
  plinth.add(aveNS);
  const aveEW = new Mesh(scope.geo(new BoxGeometry(2.94, 0.02, 0.32)), aveMat);
  aveEW.position.y = 0.116;
  plinth.add(aveEW);

  // Plaza de la República roundabout ring
  const plazaRing = new Mesh(scope.geo(new TorusGeometry(0.36, 0.02, 10, 32)), pal.brass);
  plazaRing.rotation.x = Math.PI / 2;
  plazaRing.position.y = 0.13;
  plinth.add(plazaRing);

  // Part 1: Iconic Buenos Aires Obelisco at the center
  const obelisco = addPart(parts, root, 'obelisco', new Vector3(0, -0.84, 0), new Vector3(0, 0.58, 0));
  const obeliskStone = scope.mat(
    new MeshStandardMaterial({
      color: '#dce6f2',
      emissive: '#4b6688',
      emissiveIntensity: 0.24,
      metalness: 0.28,
      roughness: 0.35,
    }),
  );
  const obeliskBase = new Mesh(scope.geo(new BoxGeometry(0.34, 0.14, 0.34)), pal.titanium);
  obeliskBase.position.y = 0.07;
  obelisco.add(obeliskBase);

  // Tapered 4-sided shaft (4-segment cylinder rotated 45 deg)
  const shaftGeo = scope.geo(new CylinderGeometry(0.11, 0.21, 1.98, 4));
  const shaft = new Mesh(shaftGeo, obeliskStone);
  shaft.rotation.y = Math.PI / 4;
  shaft.position.y = 1.12;
  obelisco.add(shaft);
  addEdgeOverlay(scope, shaft, shaftGeo, '#7fd8ff', 0.35);

  // Pyramid apex
  const apex = new Mesh(scope.geo(new ConeGeometry(0.11, 0.26, 4)), obeliskStone);
  apex.rotation.y = Math.PI / 4;
  apex.position.y = 2.24;
  obelisco.add(apex);

  // Pulsing aviation beacon at tip
  const beaconMat = scope.mat(
    new MeshStandardMaterial({
      color: '#ff8a5b',
      emissive: '#ff4d2e',
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  );
  const beacon = new Mesh(scope.geo(new SphereGeometry(0.045, 12, 12)), beaconMat);
  beacon.position.y = 2.4;
  obelisco.add(beacon);

  // Parts 2 & 3: ~18 varied illuminated glass skyscrapers with procedural lit-window CanvasTexture
  const winTexA = createCityWindowTexture(scope, 1);
  const winTexB = createCityWindowTexture(scope, 2);
  const towerMats = [winTexA, winTexB].map((tex, i) =>
    scope.mat(
      new MeshStandardMaterial({
        color: i === 0 ? '#a8c6e8' : '#c6d8f0',
        map: tex ?? undefined,
        emissive: i === 0 ? '#ffd89a' : '#7fd8ff',
        emissiveMap: tex ?? undefined,
        emissiveIntensity: 0.72,
        metalness: 0.55,
        roughness: 0.24,
      }),
    ),
  );

  const nwDistrict = addPart(parts, root, 'skyline-nw', new Vector3(0, -0.86, 0), new Vector3(-0.48, 0.14, -0.44));
  const seDistrict = addPart(parts, root, 'skyline-se', new Vector3(0, -0.86, 0), new Vector3(0.48, 0.14, 0.44));

  // [x, z, w, h, d, district(0=NW,1=SE), matIdx]
  const buildings: readonly [number, number, number, number, number, number, number][] = [
    [-1.08, -1.04, 0.36, 1.24, 0.34, 0, 0],
    [-0.64, -1.12, 0.28, 0.88, 0.32, 0, 1],
    [-1.12, -0.58, 0.32, 0.96, 0.28, 0, 1],
    [-0.68, -0.62, 0.26, 0.68, 0.26, 0, 0],
    [0.64, -1.06, 0.32, 1.08, 0.32, 0, 1],
    [1.08, -1.02, 0.38, 1.38, 0.36, 0, 0],
    [0.72, -0.58, 0.28, 0.74, 0.28, 0, 0],
    [1.14, -0.56, 0.26, 0.92, 0.3, 0, 1],
    [-1.14, -0.18, 0.24, 0.56, 0.24, 0, 0],

    [-1.08, 0.62, 0.34, 1.12, 0.32, 1, 1],
    [-0.68, 0.62, 0.26, 0.72, 0.28, 1, 0],
    [-1.06, 1.08, 0.38, 1.34, 0.34, 1, 0],
    [-0.62, 1.1, 0.28, 0.84, 0.28, 1, 1],
    [0.64, 0.62, 0.3, 0.86, 0.28, 1, 1],
    [1.08, 0.58, 0.34, 1.18, 0.32, 1, 0],
    [0.68, 1.08, 0.32, 0.96, 0.32, 1, 0],
    [1.12, 1.08, 0.36, 1.44, 0.36, 1, 1],
    [1.14, 0.16, 0.24, 0.62, 0.22, 1, 0],
  ];

  buildings.forEach(([x, z, w, h, d, district, matIdx], idx) => {
    const parent = district === 0 ? nwDistrict : seDistrict;
    const bGeo = scope.geo(new BoxGeometry(w, h, d));
    const mesh = new Mesh(bGeo, towerMats[matIdx]);
    mesh.position.set(x, h * 0.5, z);
    parent.add(mesh);

    // Occasional rooftop setback / spire
    if (idx % 3 === 0) {
      const cap = new Mesh(scope.geo(new BoxGeometry(w * 0.62, 0.14, d * 0.62)), pal.anodized);
      cap.position.set(x, h + 0.07, z);
      parent.add(cap);
    }
  });

  // Part 4: Warm streetlamp glow pools
  const lampsPart = addPart(parts, root, 'streetlamps', new Vector3(0, -0.84, 0), new Vector3(0, -0.18, 0.38));
  const lampPoolMat = scope.mat(
    new MeshBasicMaterial({
      color: '#ffd28a',
      transparent: true,
      opacity: 0.48,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  const poolGeo = scope.geo(new RingGeometry(0.02, 0.14, 16));
  const lampCoords = [
    [-0.32, -0.92],
    [0.32, -0.92],
    [-0.32, 0.92],
    [0.32, 0.92],
    [-0.92, -0.26],
    [0.92, -0.26],
    [-0.92, 0.26],
    [0.92, 0.26],
  ] as const;
  lampCoords.forEach(([x, z]) => {
    const pool = new Mesh(poolGeo, lampPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.01, z);
    lampsPart.add(pool);
  });

  // Part 5: Orbiting aerial light-trail motes
  const motesPart = addPart(parts, root, 'aerial-motes', new Vector3(0, 0.32, 0), new Vector3(0, 0.46, -0.35));
  const moteOrbit = new Group();
  motesPart.add(moteOrbit);
  const moteNodes: { mesh: Mesh; r: number; y: number; speed: number; phase: number }[] = [];
  const moteGeo = scope.geo(new BoxGeometry(0.18, 0.026, 0.026));
  for (let i = 0; i < 8; i++) {
    const r = 0.85 + (i % 3) * 0.32;
    const y = -0.25 + (i % 4) * 0.34;
    const mesh = new Mesh(moteGeo, i % 2 === 0 ? pal.cyanGlow : pal.brass);
    moteOrbit.add(mesh);
    moteNodes.push({ mesh, r, y, speed: 0.55 + (i % 3) * 0.22, phase: (i / 8) * Math.PI * 2 });
  }

  return {
    root,
    parts,
    update: (tSec, activity) => {
      beaconMat.emissiveIntensity = 0.8 + Math.max(0, Math.sin(tSec * 3.4)) * 1.4;
      const rate = 1 + activity * 0.95;
      moteNodes.forEach(({ mesh, r, y, speed, phase }) => {
        const a = tSec * speed * rate + phase;
        mesh.position.set(Math.cos(a) * r, y + Math.sin(tSec * 1.4 + phase) * 0.06, Math.sin(a) * r);
        mesh.rotation.y = -a + Math.PI / 2;
      });
    },
    dispose: () => scope.dispose(),
  };
}

/* -------------------------------------------------------------------------- */
/*  8. PIP-BOY — Retro-Futuristic Wrist Computer                              */
/* -------------------------------------------------------------------------- */

function buildPipboy(scope: ResourceScope, pal: Palette): ProceduralExhibit {
  const root = new Group();
  const parts: ExhibitPart[] = [];

  const oliveMetal = scope.mat(
    new MeshStandardMaterial({
      color: '#465242',
      metalness: 0.58,
      roughness: 0.38,
    }),
  );
  const weatheredBrass = scope.mat(
    new MeshStandardMaterial({
      color: '#b89454',
      metalness: 0.78,
      roughness: 0.34,
      emissive: '#2c1e0a',
      emissiveIntensity: 0.25,
    }),
  );
  const phosphorGreen = scope.mat(
    new MeshStandardMaterial({
      color: '#4cff88',
      emissive: '#22e568',
      emissiveIntensity: 1.15,
      metalness: 0.2,
      roughness: 0.2,
    }),
  );

  // Part 0: Curved wrist cuff & underside strap ribs
  const cuff = addPart(parts, root, 'wrist-cuff', new Vector3(0, -0.34, -0.06), new Vector3(0, -0.5, -0.22));
  const cuffCyl = new Mesh(
    scope.geo(new CylinderGeometry(0.84, 0.88, 1.88, 28, 1, true, 0, Math.PI * 1.42)),
    oliveMetal,
  );
  cuffCyl.rotation.z = Math.PI / 2;
  cuffCyl.rotation.x = Math.PI * 0.78;
  cuff.add(cuffCyl);

  const strapGeo = scope.geo(new TorusGeometry(0.86, 0.048, 10, 32, Math.PI * 1.4));
  [-0.64, 0, 0.64].forEach((x) => {
    const rib = new Mesh(strapGeo, weatheredBrass);
    rib.rotation.y = Math.PI / 2;
    rib.rotation.z = Math.PI * 0.78;
    rib.position.x = x;
    cuff.add(rib);
  });

  // Part 1: Armored upper chassis
  const chassis = addPart(parts, root, 'upper-chassis', new Vector3(0, 0.14, 0.18), new Vector3(0, 0.18, -0.26));
  const shellGeo = scope.geo(new BoxGeometry(2.14, 1.24, 0.72));
  chassis.add(new Mesh(shellGeo, oliveMetal));
  addEdgeOverlay(scope, chassis, shellGeo, '#b89454', 0.42);

  // Brass corner rivets
  const rivetGeo = scope.geo(new CylinderGeometry(0.04, 0.04, 0.05, 10));
  [
    [-0.96, 0.52],
    [0.96, 0.52],
    [-0.96, -0.52],
    [0.96, -0.52],
  ].forEach(([x, y]) => {
    const rivet = new Mesh(rivetGeo, weatheredBrass);
    rivet.rotation.x = Math.PI / 2;
    rivet.position.set(x, y, 0.37);
    chassis.add(rivet);
  });

  // Part 2: Recessed glowing green CRT screen mapped with /texture-pipboy.png
  const crtPart = addPart(parts, root, 'crt-screen', new Vector3(0.08, 0.14, 0.54), new Vector3(0.08, 0.16, 0.58));
  const bezelGeo = scope.geo(new BoxGeometry(1.42, 0.98, 0.14));
  crtPart.add(new Mesh(bezelGeo, pal.obsidian));
  addEdgeOverlay(scope, crtPart, bezelGeo, '#4cff88', 0.42);

  const fallbackTex = createScreenFallbackTexture(
    scope,
    'PIP-BOY 3000 MK IV',
    'STAT · INV · DATA · MAP · RADIO',
    '#4cff88',
    '#04180b',
    '#082c14',
  );
  const crtMat = scope.mat(
    new MeshStandardMaterial({
      color: '#a8ffbf',
      map: fallbackTex ?? undefined,
      emissive: '#34e870',
      emissiveMap: fallbackTex ?? undefined,
      emissiveIntensity: 0.85,
      roughness: 0.16,
      metalness: 0.1,
    }),
  );
  attachImageTexture(scope, crtMat, '/texture-pipboy.png');

  const crtScreen = new Mesh(scope.geo(new PlaneGeometry(1.24, 0.82)), crtMat);
  crtScreen.position.z = 0.076;
  crtPart.add(crtScreen);

  // Part 3: 3 rotary knurled dials on the left flank
  const dialsPart = addPart(parts, root, 'rotary-dials', new Vector3(-0.88, 0.14, 0.54), new Vector3(-0.62, 0.08, 0.22));
  const dials: Mesh[] = [];
  [-0.32, 0, 0.32].forEach((y, i) => {
    const dial = new Mesh(scope.geo(new CylinderGeometry(0.115, 0.125, 0.14, 16)), i === 1 ? weatheredBrass : pal.anodized);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, y, 0.04);
    dialsPart.add(dial);
    const pointer = new Mesh(scope.geo(new BoxGeometry(0.025, 0.09, 0.03)), phosphorGreen);
    pointer.position.set(0, 0.05, 0.07);
    dial.add(pointer);
    dials.push(dial);
  });

  // Part 4: 2 glowing vacuum-tube indicator bulbs on the right
  const tubesPart = addPart(parts, root, 'vacuum-tubes', new Vector3(1.14, 0.26, 0.22), new Vector3(0.64, 0.24, 0.14));
  const tubeMats: MeshStandardMaterial[] = [];
  [-0.22, 0.22].forEach((y, idx) => {
    const socket = new Mesh(scope.geo(new CylinderGeometry(0.12, 0.13, 0.12, 16)), weatheredBrass);
    socket.rotation.z = -Math.PI / 2;
    socket.position.set(-0.04, y, 0);
    tubesPart.add(socket);

    const bulbMat = scope.mat(
      new MeshStandardMaterial({
        color: idx === 0 ? '#5cff96' : '#ffb84d',
        emissive: idx === 0 ? '#24e56a' : '#ff8c24',
        emissiveIntensity: 1.0,
        roughness: 0.15,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const bulb = new Mesh(scope.geo(new CylinderGeometry(0.085, 0.095, 0.24, 16)), bulbMat);
    bulb.rotation.z = -Math.PI / 2;
    bulb.position.set(0.12, y, 0);
    tubesPart.add(bulb);
    tubeMats.push(bulbMat);
  });

  // Part 5: Top telescoping telemetry antenna
  const antennaPart = addPart(parts, root, 'telemetry-antenna', new Vector3(0.68, 0.78, -0.02), new Vector3(0.28, 0.62, -0.22));
  const antBase = new Mesh(scope.geo(new CylinderGeometry(0.09, 0.12, 0.16, 14)), weatheredBrass);
  antennaPart.add(antBase);
  const antRod = new Mesh(scope.geo(new CylinderGeometry(0.018, 0.032, 0.88, 10)), pal.titanium);
  antRod.position.y = 0.48;
  antennaPart.add(antRod);
  const antTip = new Mesh(scope.geo(new SphereGeometry(0.055, 12, 12)), phosphorGreen);
  antTip.position.y = 0.94;
  antennaPart.add(antTip);

  return {
    root,
    parts,
    update: (tSec, activity) => {
      crtMat.emissiveIntensity = 0.78 + Math.sin(tSec * 6.5) * 0.06 + activity * 0.25;
      dials.forEach((d, i) => {
        d.rotation.y = Math.sin(tSec * (0.8 + i * 0.35)) * 0.55;
      });
      tubeMats[0].emissiveIntensity = 0.85 + Math.sin(tSec * 2.4) * 0.35;
      tubeMats[1].emissiveIntensity = 0.85 + Math.cos(tSec * 3.1) * 0.35;
    },
    dispose: () => scope.dispose(),
  };
}

/* -------------------------------------------------------------------------- */
/*  9. ARCHIVE — Field Notes / Cuaderno (Levitating Holographic Codex)        */
/* -------------------------------------------------------------------------- */

function buildArchive(scope: ResourceScope, pal: Palette): ProceduralExhibit {
  const root = new Group();
  const parts: ExhibitPart[] = [];

  const leatherMat = scope.mat(
    new MeshStandardMaterial({
      color: '#1b1d29',
      metalness: 0.28,
      roughness: 0.56,
    }),
  );

  // Part 0: Angled dark-leather & brass-bound folio covers
  const covers = addPart(parts, root, 'folio-covers', new Vector3(0, -0.46, -0.06), new Vector3(0, -0.46, -0.22));
  const coverGeo = scope.geo(new BoxGeometry(1.36, 0.075, 1.72));

  const leftBoard = new Mesh(coverGeo, leatherMat);
  leftBoard.position.set(-0.68, 0.08, 0);
  leftBoard.rotation.z = -0.24;
  covers.add(leftBoard);
  addEdgeOverlay(scope, leftBoard, coverGeo, '#e0bf86', 0.45);

  const rightBoard = new Mesh(coverGeo, leatherMat);
  rightBoard.position.set(0.68, 0.08, 0);
  rightBoard.rotation.z = 0.24;
  covers.add(rightBoard);
  addEdgeOverlay(scope, rightBoard, coverGeo, '#e0bf86', 0.45);

  // Brass corner clasps
  const claspGeo = scope.geo(new BoxGeometry(0.18, 0.095, 0.18));
  [
    [-0.58, -0.78],
    [-0.58, 0.78],
  ].forEach(([x, z]) => {
    const cL = new Mesh(claspGeo, pal.brass);
    cL.position.set(x, 0, z);
    leftBoard.add(cL);
    const cR = new Mesh(claspGeo, pal.brass);
    cR.position.set(-x, 0, z);
    rightBoard.add(cR);
  });

  // Part 1: Glowing brass bookmark spine
  const spinePart = addPart(parts, root, 'bookmark-spine', new Vector3(0, -0.52, -0.06), new Vector3(0, -0.2, -0.52));
  const spineCore = new Mesh(scope.geo(new CylinderGeometry(0.09, 0.09, 1.76, 16)), pal.brass);
  spineCore.rotation.x = Math.PI / 2;
  spinePart.add(spineCore);
  const spineGlow = new Mesh(scope.geo(new BoxGeometry(0.05, 0.08, 1.84)), pal.cyanGlow);
  spineGlow.position.y = 0.08;
  spinePart.add(spineGlow);

  // Helper for translucent illuminated manuscript glass pages
  const makePage = (parent: Object3D, pageIdx: number, angleZ: number, liftY: number): Group => {
    const pivot = new Group();
    pivot.position.set(0, liftY, 0);
    pivot.rotation.z = angleZ;
    parent.add(pivot);

    const tex = createCodexPageTexture(scope, pageIdx);
    const pageMat = scope.mat(
      new MeshStandardMaterial({
        color: '#e6f4ff',
        map: tex ?? undefined,
        emissive: '#8fd2ff',
        emissiveMap: tex ?? undefined,
        emissiveIntensity: 0.72,
        roughness: 0.18,
        metalness: 0.15,
        transparent: true,
        opacity: 0.88,
        side: DoubleSide,
      }),
    );
    const pageGeo = scope.geo(new BoxGeometry(1.16, 0.022, 1.54));
    const pageMesh = new Mesh(pageGeo, pageMat);
    pageMesh.position.x = angleZ >= 0 ? 0.62 : -0.62;
    if (Math.abs(angleZ) < 0.05) {
      pageMesh.position.set(0, 0.62, 0);
      pageMesh.rotation.z = Math.PI / 2;
    }
    pivot.add(pageMesh);
    addEdgeOverlay(scope, pageMesh, pageGeo, '#b2c8ff', 0.45);
    return pivot;
  };

  // Part 2: Left fanned manuscript pages (2 pages)
  const leftPages = addPart(parts, root, 'pages-left', new Vector3(0, -0.36, -0.06), new Vector3(-0.56, 0.24, 0.26));
  const p0 = makePage(leftPages, 0, -0.44, 0.04);
  const p1 = makePage(leftPages, 1, -0.84, 0.08);

  // Part 3: Center levitating hero manuscript page
  const centerPage = addPart(parts, root, 'page-center', new Vector3(0, -0.26, -0.06), new Vector3(0, 0.5, 0.38));
  const p2 = makePage(centerPage, 2, 0, 0.12);

  // Part 4: Right fanned manuscript pages (2 pages)
  const rightPages = addPart(parts, root, 'pages-right', new Vector3(0, -0.36, -0.06), new Vector3(0.56, 0.24, 0.26));
  const p3 = makePage(rightPages, 3, 0.84, 0.08);
  const p4 = makePage(rightPages, 4, 0.44, 0.04);

  const fannedPages = [
    { node: p0, baseZ: -0.44, phase: 0 },
    { node: p1, baseZ: -0.84, phase: 0.8 },
    { node: p2, baseZ: 0, phase: 1.6 },
    { node: p3, baseZ: 0.84, phase: 2.4 },
    { node: p4, baseZ: 0.44, phase: 3.2 },
  ];

  // Part 5: Rising cyan data particles & holographic index ring
  const dataPart = addPart(parts, root, 'codex-particles', new Vector3(0, 0.42, 0), new Vector3(0, 0.58, -0.14));
  const indexRing = new Mesh(scope.geo(new TorusGeometry(1.06, 0.018, 10, 52)), pal.cyanGlow);
  indexRing.rotation.x = Math.PI / 2;
  indexRing.position.y = 0.58;
  dataPart.add(indexRing);

  const particles: { mesh: Mesh; x: number; z: number; phase: number }[] = [];
  const pGeo = scope.geo(new IcosahedronGeometry(0.045, 0));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = 0.35 + (i % 3) * 0.32;
    const mesh = new Mesh(pGeo, i % 3 === 0 ? pal.brass : pal.cyanGlow);
    dataPart.add(mesh);
    particles.push({ mesh, x: Math.cos(a) * r, z: Math.sin(a) * r, phase: i * 0.55 });
  }

  return {
    root,
    parts,
    update: (tSec, activity) => {
      fannedPages.forEach(({ node, baseZ, phase }) => {
        node.rotation.z = baseZ + Math.sin(tSec * 1.15 + phase) * (0.045 + activity * 0.05);
      });
      indexRing.rotation.z = tSec * 0.35;
      particles.forEach(({ mesh, x, z, phase }) => {
        const cycle = ((tSec * 0.42 + phase) % 1.6) / 1.6;
        mesh.position.set(x, -0.35 + cycle * 1.25, z);
        mesh.rotation.y = tSec * 1.4 + phase;
        const fadeScale = Math.sin(cycle * Math.PI);
        mesh.scale.setScalar(0.35 + fadeScale * 0.85);
      });
    },
    dispose: () => scope.dispose(),
  };
}

/* -------------------------------------------------------------------------- */
/*  Public Factory                                                            */
/* -------------------------------------------------------------------------- */

export function buildProceduralExhibit(id: ArtifactId): ProceduralExhibit {
  const scope = new ResourceScope();
  const pal = createPalette(scope);

  switch (id) {
    case 'identity':
      return buildIdentity(scope, pal);
    case 'documentary':
      return buildDocumentary(scope, pal);
    case 'wiel':
      return buildWiel(scope, pal);
    case 'bbva':
      return buildBbva(scope, pal);
    case 'johnson':
      return buildJohnson(scope, pal);
    case 'hipotecario':
      return buildHipotecario(scope, pal);
    case 'city':
      return buildCity(scope, pal);
    case 'pipboy':
      return buildPipboy(scope, pal);
    case 'archive':
      return buildArchive(scope, pal);
  }
}
