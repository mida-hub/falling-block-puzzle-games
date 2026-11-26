export type Direction = 'up' | 'down' | 'left' | 'right';

export type GameStatus = 'playing' | 'won' | 'over';

export interface Tile {
  id: number;
  value: number;
  row: number;
  col: number;
  prevRow: number;
  prevCol: number;
  isNew: boolean;
  mergedFrom?: [Tile, Tile];
}

export interface BoardSnapshot {
  grid: number[][];
  score: number;
  hasWon: boolean;
  keepPlaying: boolean;
}
