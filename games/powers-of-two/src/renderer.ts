import { GRID_SIZE } from './game';
import type { Tile } from './types';

interface TileStyle {
  bg: string;
  text: string;
  glow?: string;
}

const TILE_STYLES: Record<number, TileStyle> = {
  2: { bg: '#e2e8f0', text: '#1e293b' },
  4: { bg: '#cbd5e1', text: '#0f172a' },
  8: { bg: '#fdba74', text: '#431407' },
  16: { bg: '#fb923c', text: '#ffffff' },
  32: { bg: '#f97316', text: '#ffffff' },
  64: { bg: '#ef4444', text: '#ffffff' },
  128: { bg: '#facc15', text: '#422006', glow: 'rgba(250, 204, 21, 0.35)' },
  256: { bg: '#eab308', text: '#ffffff', glow: 'rgba(234, 179, 8, 0.4)' },
  512: { bg: '#10b981', text: '#ffffff', glow: 'rgba(16, 185, 129, 0.4)' },
  1024: { bg: '#06b6d4', text: '#ffffff', glow: 'rgba(6, 182, 212, 0.45)' },
  2048: { bg: '#6366f1', text: '#ffffff', glow: 'rgba(99, 102, 241, 0.55)' },
};

const SUPER_TILE_STYLE: TileStyle = {
  bg: '#a855f7',
  text: '#ffffff',
  glow: 'rgba(168, 85, 247, 0.6)',
};

const BOARD_BG = '#1e293b';
const CELL_BG = '#334155';

const SLIDE_DURATION_MS = 110;
const POP_DURATION_MS = 130;
const TOTAL_ANIM_MS = SLIDE_DURATION_MS + POP_DURATION_MS;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export class BoardRenderer {
  private ctx: CanvasRenderingContext2D;
  private boardSize = 440;
  private animStart = 0;
  private animFrameId: number | null = null;
  private currentTiles: Tile[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas 2D context could not be initialized.');
    }
    this.ctx = context;
    this.resize();
  }

  public resize(): void {
    const parentWidth = this.canvas.parentElement?.clientWidth ?? 440;
    const size = Math.max(260, Math.min(460, Math.floor(parentWidth)));
    const dpr = window.devicePixelRatio || 1;

    this.boardSize = size;
    this.canvas.width = Math.floor(size * dpr);
    this.canvas.height = Math.floor(size * dpr);
    this.canvas.style.width = `${size}px`;
    this.canvas.style.height = `${size}px`;

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawFrame(this.currentTiles, 1, 1);
  }

  public render(tiles: Tile[], animate: boolean): void {
    this.currentTiles = tiles;
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    if (!animate) {
      this.drawFrame(tiles, 1, 1);
      return;
    }

    this.animStart = performance.now();
    const step = (now: number) => {
      const elapsed = now - this.animStart;
      const slideProgress = Math.min(1, elapsed / SLIDE_DURATION_MS);
      const popProgress = Math.max(0, Math.min(1, (elapsed - SLIDE_DURATION_MS * 0.65) / POP_DURATION_MS));

      this.drawFrame(this.currentTiles, slideProgress, popProgress);

      if (elapsed < TOTAL_ANIM_MS) {
        this.animFrameId = requestAnimationFrame(step);
      } else {
        this.animFrameId = null;
      }
    };

    this.animFrameId = requestAnimationFrame(step);
  }

  private drawFrame(tiles: Tile[], slideProgress: number, popProgress: number): void {
    const ctx = this.ctx;
    const size = this.boardSize;
    const gap = Math.round(size * 0.032);
    const cellSize = (size - gap * (GRID_SIZE + 1)) / GRID_SIZE;
    const boardRadius = Math.round(size * 0.035);
    const cellRadius = Math.round(cellSize * 0.14);

    ctx.clearRect(0, 0, size, size);

    // ボード背景
    this.drawRoundedRect(0, 0, size, size, boardRadius, BOARD_BG);

    // 空のグリッドセル
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const x = gap + c * (cellSize + gap);
        const y = gap + r * (cellSize + gap);
        this.drawRoundedRect(x, y, cellSize, cellSize, cellRadius, CELL_BG);
      }
    }

    const easedSlide = easeOutCubic(slideProgress);

    // 1. 通常タイル＆合体前タイルのスライド描画
    for (const tile of tiles) {
      if (tile.isNew) {
        continue;
      }

      if (tile.mergedFrom) {
        if (slideProgress < 1) {
          for (const source of tile.mergedFrom) {
            const drawRow = source.prevRow + (source.row - source.prevRow) * easedSlide;
            const drawCol = source.prevCol + (source.col - source.prevCol) * easedSlide;
            this.drawTile(drawRow, drawCol, source.value, 1, gap, cellSize, cellRadius);
          }
        }
      } else {
        const drawRow = tile.prevRow + (tile.row - tile.prevRow) * easedSlide;
        const drawCol = tile.prevCol + (tile.col - tile.prevCol) * easedSlide;
        this.drawTile(drawRow, drawCol, tile.value, 1, gap, cellSize, cellRadius);
      }
    }

    // 2. 合体後タイルのバウンス描画 & 新規タイルのポップイン描画
    for (const tile of tiles) {
      if (tile.mergedFrom && popProgress > 0) {
        const scale = 1 + Math.sin(popProgress * Math.PI) * 0.14;
        this.drawTile(tile.row, tile.col, tile.value, scale, gap, cellSize, cellRadius);
      } else if (tile.isNew && popProgress > 0) {
        const scale = easeOutCubic(popProgress);
        this.drawTile(tile.row, tile.col, tile.value, scale, gap, cellSize, cellRadius);
      }
    }
  }

  private drawTile(
    row: number,
    col: number,
    value: number,
    scale: number,
    gap: number,
    cellSize: number,
    radius: number,
  ): void {
    const ctx = this.ctx;
    const style = TILE_STYLES[value] ?? SUPER_TILE_STYLE;
    const centerX = gap + col * (cellSize + gap) + cellSize / 2;
    const centerY = gap + row * (cellSize + gap) + cellSize / 2;
    const drawSize = cellSize * scale;
    const x = centerX - drawSize / 2;
    const y = centerY - drawSize / 2;

    ctx.save();
    if (style.glow) {
      ctx.shadowColor = style.glow;
      ctx.shadowBlur = 16;
    }
    this.drawRoundedRect(x, y, drawSize, drawSize, radius * scale, style.bg);
    ctx.restore();

    const text = String(value);
    const digits = text.length;
    const fontScale = digits <= 2 ? 0.44 : digits === 3 ? 0.36 : digits === 4 ? 0.29 : 0.24;
    const fontSize = Math.max(12, Math.floor(cellSize * fontScale * scale));

    ctx.fillStyle = style.text;
    ctx.font = `700 ${fontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, centerX, centerY + fontSize * 0.04);
  }

  private drawRoundedRect(
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    fillStyle: string,
  ): void {
    const ctx = this.ctx;
    const r = Math.min(radius, width / 2, height / 2);

    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();

    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
}
