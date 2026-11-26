import type { BoardSnapshot, Direction, GameStatus, Tile } from './types';

export const GRID_SIZE = 4;
export const WIN_VALUE = 2048;
const MAX_HISTORY = 20;
const BEST_SCORE_KEY = 'powers-of-two:best-score';

const VECTORS: Record<Direction, { row: number; col: number }> = {
  up: { row: -1, col: 0 },
  down: { row: 1, col: 0 },
  left: { row: 0, col: -1 },
  right: { row: 0, col: 1 },
};

export class PowersOfTwoGame {
  private grid: (Tile | null)[][] = [];
  private nextTileId = 1;
  private history: BoardSnapshot[] = [];

  public score = 0;
  public bestScore = 0;
  public hasWon = false;
  public keepPlaying = false;
  public status: GameStatus = 'playing';

  constructor() {
    this.bestScore = this.loadBestScore();
    this.reset();
  }

  public reset(): void {
    this.grid = this.createEmptyGrid();
    this.history = [];
    this.score = 0;
    this.hasWon = false;
    this.keepPlaying = false;
    this.status = 'playing';

    this.spawnRandomTile();
    this.spawnRandomTile();
  }

  public getTiles(): Tile[] {
    const tiles: Tile[] = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const tile = this.grid[r][c];
        if (tile) {
          tiles.push(tile);
        }
      }
    }
    return tiles;
  }

  public canUndo(): boolean {
    return this.history.length > 0;
  }

  public undo(): boolean {
    const snapshot = this.history.pop();
    if (!snapshot) {
      return false;
    }

    this.grid = this.createEmptyGrid();
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const value = snapshot.grid[r][c];
        if (value > 0) {
          this.grid[r][c] = this.createTile(r, c, value, false);
        }
      }
    }

    this.score = snapshot.score;
    this.hasWon = snapshot.hasWon;
    this.keepPlaying = snapshot.keepPlaying;
    this.updateStatus();
    return true;
  }

  public continueAfterWin(): void {
    if (this.status === 'won') {
      this.keepPlaying = true;
      this.updateStatus();
    }
  }

  public move(direction: Direction): boolean {
    if (this.status !== 'playing') {
      return false;
    }

    const snapshot = this.createSnapshot();
    this.prepareTilesForMove();

    const vector = VECTORS[direction];
    const rowOrder = this.buildTraversalOrder(vector.row);
    const colOrder = this.buildTraversalOrder(vector.col);
    let moved = false;

    for (const r of rowOrder) {
      for (const c of colOrder) {
        const tile = this.grid[r][c];
        if (!tile) continue;

        const { farthest, next } = this.findFarthestPosition(r, c, vector);
        const nextTile = next ? this.grid[next.row][next.col] : null;

        if (next && nextTile && nextTile.value === tile.value && !nextTile.mergedFrom) {
          const mergedValue = tile.value * 2;
          const mergedTile: Tile = {
            id: this.nextTileId++,
            value: mergedValue,
            row: next.row,
            col: next.col,
            prevRow: next.row,
            prevCol: next.col,
            isNew: false,
            mergedFrom: [nextTile, tile],
          };

          this.grid[r][c] = null;
          this.grid[next.row][next.col] = mergedTile;

          // 移動元の最終位置を記録（アニメーション用）
          tile.row = next.row;
          tile.col = next.col;

          this.score += mergedValue;
          if (this.score > this.bestScore) {
            this.bestScore = this.score;
            this.saveBestScore(this.bestScore);
          }

          if (mergedValue === WIN_VALUE && !this.hasWon) {
            this.hasWon = true;
          }

          moved = true;
        } else if (farthest.row !== r || farthest.col !== c) {
          this.grid[r][c] = null;
          this.grid[farthest.row][farthest.col] = tile;
          tile.row = farthest.row;
          tile.col = farthest.col;
          moved = true;
        }
      }
    }

    if (!moved) {
      return false;
    }

    this.history.push(snapshot);
    if (this.history.length > MAX_HISTORY) {
      this.history.shift();
    }

    this.spawnRandomTile();
    this.updateStatus();
    return true;
  }

  private createEmptyGrid(): (Tile | null)[][] {
    return Array.from({ length: GRID_SIZE }, () =>
      Array.from({ length: GRID_SIZE }, () => null),
    );
  }

  private createTile(row: number, col: number, value: number, isNew: boolean): Tile {
    return {
      id: this.nextTileId++,
      value,
      row,
      col,
      prevRow: row,
      prevCol: col,
      isNew,
    };
  }

  private createSnapshot(): BoardSnapshot {
    const grid = this.grid.map((row) => row.map((tile) => (tile ? tile.value : 0)));
    return {
      grid,
      score: this.score,
      hasWon: this.hasWon,
      keepPlaying: this.keepPlaying,
    };
  }

  private prepareTilesForMove(): void {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const tile = this.grid[r][c];
        if (tile) {
          tile.prevRow = tile.row;
          tile.prevCol = tile.col;
          tile.isNew = false;
          tile.mergedFrom = undefined;
        }
      }
    }
  }

  private buildTraversalOrder(delta: number): number[] {
    const order = Array.from({ length: GRID_SIZE }, (_, i) => i);
    return delta === 1 ? order.reverse() : order;
  }

  private findFarthestPosition(
    row: number,
    col: number,
    vector: { row: number; col: number },
  ): {
    farthest: { row: number; col: number };
    next: { row: number; col: number } | null;
  } {
    let prevRow = row;
    let prevCol = col;
    let nextRow = row + vector.row;
    let nextCol = col + vector.col;

    while (this.isWithinBounds(nextRow, nextCol) && this.grid[nextRow][nextCol] === null) {
      prevRow = nextRow;
      prevCol = nextCol;
      nextRow += vector.row;
      nextCol += vector.col;
    }

    return {
      farthest: { row: prevRow, col: prevCol },
      next: this.isWithinBounds(nextRow, nextCol) ? { row: nextRow, col: nextCol } : null,
    };
  }

  private isWithinBounds(row: number, col: number): boolean {
    return row >= 0 && row < GRID_SIZE && col >= 0 && col < GRID_SIZE;
  }

  private spawnRandomTile(): boolean {
    const emptyCells: { row: number; col: number }[] = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (this.grid[r][c] === null) {
          emptyCells.push({ row: r, col: c });
        }
      }
    }

    if (emptyCells.length === 0) {
      return false;
    }

    const { row, col } = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    const value = Math.random() < 0.9 ? 2 : 4;
    this.grid[row][col] = this.createTile(row, col, value, true);
    return true;
  }

  private canMove(): boolean {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const tile = this.grid[r][c];
        if (!tile) {
          return true;
        }
        if (r + 1 < GRID_SIZE && this.grid[r + 1][c]?.value === tile.value) {
          return true;
        }
        if (c + 1 < GRID_SIZE && this.grid[r][c + 1]?.value === tile.value) {
          return true;
        }
      }
    }
    return false;
  }

  private updateStatus(): void {
    if (this.hasWon && !this.keepPlaying) {
      this.status = 'won';
    } else if (!this.canMove()) {
      this.status = 'over';
    } else {
      this.status = 'playing';
    }
  }

  private loadBestScore(): number {
    try {
      const saved = window.localStorage.getItem(BEST_SCORE_KEY);
      const parsed = saved ? Number.parseInt(saved, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  private saveBestScore(value: number): void {
    try {
      window.localStorage.setItem(BEST_SCORE_KEY, String(value));
    } catch {
      // localStorage が使えない環境では無視
    }
  }
}
