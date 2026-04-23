// Screen management — wired through Game.js
// This file is kept for reference; all screen logic is in Game.js and index.html

export class Screens {
  constructor(game) {
    this.game = game;
  }

  showSplash() {
    this.game.showSplash();
  }

  showCharSelect() {
    this.game.showCharSelect();
  }

  showGameOver() {
    // Handled in Game._gameOver()
  }

  showLevelComplete() {
    // Handled in Game._levelComplete()
  }

  showPause() {
    // Handled in Game.togglePause()
  }
}
