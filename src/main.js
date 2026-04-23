import './style.css';
import { Game } from './game/Game.js';

// Initialize game
const canvas = document.getElementById('game-canvas');
const game = new Game(canvas);

// Expose to global scope for HTML onclick handlers
window.game = game;

// Start with splash screen
game.showSplash();
