import './style.css';
import { PowersOfTwoGame } from './game';
import { BoardRenderer } from './renderer';
import type { Direction } from './types';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const scoreEl = document.getElementById('score') as HTMLElement;
const bestScoreEl = document.getElementById('best-score') as HTMLElement;
const undoBtn = document.getElementById('undo-btn') as HTMLButtonElement;
const newGameBtn = document.getElementById('new-game-btn') as HTMLButtonElement;
const overlayEl = document.getElementById('overlay') as HTMLElement;
const overlayTitleEl = document.getElementById('overlay-title') as HTMLElement;
const overlayMessageEl = document.getElementById('overlay-message') as HTMLElement;
const continueBtn = document.getElementById('continue-btn') as HTMLButtonElement;
const retryBtn = document.getElementById('retry-btn') as HTMLButtonElement;

const game = new PowersOfTwoGame();
const renderer = new BoardRenderer(canvas);

function syncUI(animate: boolean): void {
  scoreEl.textContent = String(game.score);
  bestScoreEl.textContent = String(game.bestScore);
  undoBtn.disabled = !game.canUndo();

  if (game.status === 'won') {
    overlayTitleEl.textContent = 'You Win!';
    overlayMessageEl.textContent = '2048 を達成しました！続けてさらに高いスコアを目指せます。';
    continueBtn.classList.remove('hidden');
    overlayEl.classList.remove('hidden');
  } else if (game.status === 'over') {
    overlayTitleEl.textContent = 'Game Over';
    overlayMessageEl.textContent = `最終スコア: ${game.score}`;
    continueBtn.classList.add('hidden');
    overlayEl.classList.remove('hidden');
  } else {
    overlayEl.classList.add('hidden');
  }

  renderer.render(game.getTiles(), animate);
}

function handleMove(direction: Direction): void {
  if (game.move(direction)) {
    syncUI(true);
  }
}

function handleUndo(): void {
  if (game.undo()) {
    syncUI(false);
  }
}

function handleNewGame(): void {
  game.reset();
  syncUI(true);
}

// ボタン操作
undoBtn.addEventListener('click', handleUndo);
newGameBtn.addEventListener('click', handleNewGame);
retryBtn.addEventListener('click', handleNewGame);
continueBtn.addEventListener('click', () => {
  game.continueAfterWin();
  syncUI(false);
});

// キーボード操作
const KEY_TO_DIRECTION: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  W: 'up',
  s: 'down',
  S: 'down',
  a: 'left',
  A: 'left',
  d: 'right',
  D: 'right',
};

window.addEventListener('keydown', (event) => {
  const direction = KEY_TO_DIRECTION[event.key];
  if (direction) {
    event.preventDefault();
    handleMove(direction);
    return;
  }

  if ((event.key === 'z' || event.key === 'Z') && !event.metaKey) {
    event.preventDefault();
    handleUndo();
  } else if ((event.key === 'r' || event.key === 'R') && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    handleNewGame();
  }
});

// タッチ・ポインタースワイプ操作
let pointerStart: { x: number; y: number } | null = null;
const SWIPE_THRESHOLD = 24;

canvas.addEventListener('pointerdown', (event) => {
  pointerStart = { x: event.clientX, y: event.clientY };
});

window.addEventListener('pointerup', (event) => {
  if (!pointerStart) return;

  const dx = event.clientX - pointerStart.x;
  const dy = event.clientY - pointerStart.y;
  pointerStart = null;

  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD) {
    return;
  }

  if (Math.abs(dx) > Math.abs(dy)) {
    handleMove(dx > 0 ? 'right' : 'left');
  } else {
    handleMove(dy > 0 ? 'down' : 'up');
  }
});

window.addEventListener('resize', () => {
  renderer.resize();
});

// 初回描画
syncUI(true);
