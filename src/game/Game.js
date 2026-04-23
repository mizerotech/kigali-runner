import * as THREE from 'three';
import { Player } from './Player.js';
import { Road } from './Road.js';
import { ObstacleManager } from './ObstacleManager.js';
import { CoinManager } from './CoinManager.js';
import { LevelManager } from './LevelManager.js';
import { Camera } from './Camera.js';
import { Sky } from '../world/Sky.js';
import { Environment } from '../world/Environment.js';
import { Lighting } from '../world/Lighting.js';
import { HUD } from '../ui/HUD.js';
import { AudioManager } from '../audio/AudioManager.js';
import { InputHandler } from '../utils/InputHandler.js';

const BASE_SPEED = 14;
const LIVES = 3;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.state = 'splash';
    this.lives = LIVES;
    this.score = 0;
    this.bestScore = parseInt(localStorage.getItem('kr_bestScore') || '0');
    this.distance = 0;
    this.coinsCollected = 0;
    this.speed = BASE_SPEED;
    this.slowTimer = 0;
    this.slowAmount = 0;
    this.powerupActive = null;
    this.powerupTimer = 0;
    // Hit cooldown — 1.5s grace after taking damage
    this._hitCooldown = 0;

    // Three.js setup
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; // fix: was PCFShadowShadowMap

    // Fog
    this.fog = new THREE.Fog(0xFF8C42, 30, 80);
    this.scene.fog = this.fog;

    // Game systems
    this.player = new Player(this.scene);
    this.road = new Road(this.scene);
    this.obstacles = new ObstacleManager(this.scene);
    this.coins = new CoinManager(this.scene);
    this.levelMgr = new LevelManager();
    this.camera3d = new Camera(this.camera);
    this.sky = new Sky(this.scene);
    this.env = new Environment(this.scene);
    this.lighting = new Lighting(this.scene);
    this.hud = new HUD();
    this.audio = new AudioManager();
    this.input = new InputHandler();

    // Input bindings — guard against non-playing states
    this.input.on('left',  () => {
      if (this.state === 'playing') {
        this.player.moveLeft();
        this._swipeMagnetBurst();
      }
    });
    this.input.on('right', () => {
      if (this.state === 'playing') {
        this.player.moveRight();
        this._swipeMagnetBurst();
      }
    });
    this.input.on('jump',  () => {
      if (this.state === 'playing') {
        this.player.jump();
        this.audio.playJump(); // fix: jump SFX was never called
      }
    });
    this.input.on('slide', () => {
      if (this.state === 'playing') {
        this.player.slide();
        this.audio.playSlide();
      }
    });
    this.input.on('pause', () => this.togglePause());

    window.addEventListener('resize', () => this._onResize());

    this.lastTime = performance.now();
    this.animationId = null;
    this._loop = this._loop.bind(this);
  }

  _onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // ── Screen helpers ──────────────────────────────────────────────────────
  _hideAllScreens() {
    ['screen-splash','screen-char','screen-levels','screen-pause','screen-gameover','screen-levelcomplete']
      .forEach(id => document.getElementById(id).classList.add('hidden'));
  }

  showSplash() {
    this.state = 'splash';
    this._hideAllScreens();
    document.getElementById('screen-splash').classList.remove('hidden');
    this.hud.hide();
    this.audio.stopBGM();
  }

  showCharSelect() {
    this.state = 'charselect';
    this._hideAllScreens();
    document.getElementById('screen-char').classList.remove('hidden');
    this.hud.hide();
    this._populateCharCarousel();
  }

  showLevelSelect() {
    this.state = 'levelselect';
    this._hideAllScreens();
    document.getElementById('screen-levels').classList.remove('hidden');
    this.hud.hide();
    this._populateLevelGrid();
  }

  _populateLevelGrid() {
    const grid = document.getElementById('level-grid');
    grid.innerHTML = '';
    const allLevels = this.levelMgr.getAllLevels();
    allLevels.forEach((lvl, idx) => {
      const isUnlocked = this.levelMgr.isUnlocked(idx);
      const isCurrent = idx === this.levelMgr.currentLevel;
      const card = document.createElement('div');
      card.className = 'level-card' + (isCurrent ? ' selected' : '') + (!isUnlocked ? ' locked' : '');
      card.innerHTML = `
        <div class="level-card-info">
          <div class="level-card-name">${idx + 1}. ${lvl.name}</div>
          <div class="level-card-sub">${lvl.subtitle}</div>
        </div>
        <div class="level-card-badge">${isUnlocked ? (isCurrent ? '▶ SELECTED' : 'UNLOCKED') : lvl.coinsToUnlock + ' coins'}</div>
      `;
      if (isUnlocked) {
        card.onclick = () => {
          this.levelMgr.setLevel(idx);
          this._populateLevelGrid();
        };
      }
      grid.appendChild(card);
    });
  }

  _populateCharCarousel() {
    const carousel = document.getElementById('char-carousel');
    carousel.innerHTML = '';
    const outfits = Player.getOutfits();
    // fix: unlock check was comparing level IDs to outfit indices
    const unlockedOutfits = JSON.parse(localStorage.getItem('kr_unlockedOutfits') || '[0]');

    outfits.forEach((outfit, idx) => {
      const isUnlocked = unlockedOutfits.includes(idx);
      const card = document.createElement('div');
      card.className = 'char-card' + (idx === this.player.outfitIdx ? ' selected' : '') + (!isUnlocked ? ' locked' : '');

      const avatarColors = ['🔵','🔴','🟤'];
      card.innerHTML = `
        <div class="char-avatar">${avatarColors[idx] || '👤'}</div>
        <div class="char-name">${outfit.name}</div>
        <div class="char-cost">${outfit.cost === 0 ? 'FREE' : isUnlocked ? 'OWNED' : outfit.cost + ' coins'}</div>
      `;
      card.onclick = () => {
        if (!isUnlocked) {
          // Try to purchase
          if (this.levelMgr.totalCoins >= outfit.cost) {
            this.levelMgr.spendCoins(outfit.cost);
            unlockedOutfits.push(idx);
            localStorage.setItem('kr_unlockedOutfits', JSON.stringify(unlockedOutfits));
            this._populateCharCarousel(); // refresh
          }
          return;
        }
        this.player.setOutfit(idx);
        document.querySelectorAll('.char-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
      };
      carousel.appendChild(card);
    });
    document.getElementById('total-coins-display').textContent = this.levelMgr.totalCoins;
  }

  // ── Game lifecycle ──────────────────────────────────────────────────────
  startGame() {
    cancelAnimationFrame(this.animationId);

    this.state = 'playing';
    this.lives = LIVES;
    this.score = 0;
    this.distance = 0;
    this.coinsCollected = 0;
    this.speed = BASE_SPEED;
    this.slowTimer = 0;
    this.slowAmount = 0;
    this.powerupActive = null;
    this.powerupTimer = 0;
    this._hitCooldown = 0;

    // Reset all systems
    this.player.reset();
    this.road.clear();
    this.obstacles.clear();
    this.coins.clear();
    this.env.clear();
    this.env.resetFrontier(0);

    // Apply level settings
    const level = this.levelMgr.level;
    this.road.setRoadColor(level.roadColor);
    this.road.init(0);
    this.obstacles.setAllowedTypes(level.obstacleTypes);
    this.env.setTheme(level.envTheme);
    this.sky.setLevel(level);
    this.lighting.setLevel(level);
    this.fog.color.setHex(level.fogColor);
    this.fog.near = level.fogNear;
    this.fog.far = level.fogFar;

    // Reset camera to player position
    this.camera3d.reset(this.player.position);

    // Show HUD
    this._hideAllScreens();
    this.hud.show();
    this.hud.setLives(this.lives);
    this.hud.setCoins(0);
    this.hud.setDistance(0);
    this.hud.clearPowerup();
    this.hud.flashLevel(level.name, level.subtitle);

    this.audio.startBGM();

    this.lastTime = performance.now();
    this.animationId = requestAnimationFrame(this._loop);
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      document.getElementById('screen-pause').classList.remove('hidden');
      this.audio.stopBGM();
      cancelAnimationFrame(this.animationId);
    } else if (this.state === 'paused') {
      this.resume();
    }
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    document.getElementById('screen-pause').classList.add('hidden');
    this.audio.startBGM();
    this.lastTime = performance.now();
    this.animationId = requestAnimationFrame(this._loop);
  }

  restart() {
    this.levelMgr.setLevel(this.levelMgr.currentLevel);
    this.startGame();
  }

  nextLevel() {
    if (this.levelMgr.nextLevel()) {
      this.startGame();
    } else {
      this.showSplash();
    }
  }

  shareScore() {
    const text = `I ran ${Math.floor(this.distance)}m and scored ${this.score} pts in Kigali Runner! 🏃 Can you beat it?`;
    if (navigator.share) {
      navigator.share({ title: 'Kigali Runner', text }).catch(() => {});
    } else {
      prompt('Copy and share your score:', text);
    }
  }

  // ── Swipe magnet burst — brief pull on lane-switch swipe ───────────────
  _swipeMagnetBurst() {
    // Only trigger if no permanent magnet powerup is active
    if (this.powerupActive === 'magnet') return;
    this.coins.magnetActive = true;
    clearTimeout(this._swipeMagnetTimer);
    this._swipeMagnetTimer = setTimeout(() => {
      if (this.powerupActive !== 'magnet') this.coins.magnetActive = false;
    }, 400); // 400ms burst
  }

  // ── Main loop ───────────────────────────────────────────────────────────
  _loop(now) {
    if (this.state !== 'playing') return;

    const dt = Math.min((now - this.lastTime) / 1000, 0.05); // cap at 50ms
    this.lastTime = now;

    // ── Speed & slow ──
    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) {
        this.slowTimer = 0;
        this.slowAmount = 0; // fix: slow was never cleared
      }
    }
    const effectiveSpeed = this.speed * (1 - this.slowAmount) * this.levelMgr.getSpeedMultiplier();

    // ── Advance player Z (world scrolls toward player; player Z tracks progress) ──
    // The player mesh stays near z=0 visually; we move the world.
    // player.position.z is the "world cursor" used by all managers.
    this.player.position.z -= effectiveSpeed * dt;

    // ── Update systems ──
    this.player.update(dt, effectiveSpeed);
    this.road.update(this.player.position.z);
    this.obstacles.update(dt, this.player.position.z, effectiveSpeed);
    this.coins.update(dt, this.player.position.z, this.player.position, effectiveSpeed);
    this.env.spawnProps(this.player.position.z);
    this.camera3d.update(dt, this.player.position);
    this.sky.update(this.player.position.z);
    this.lighting.update(this.player.position);

    // ── Distance ──
    this.distance += effectiveSpeed * dt;

    // ── Hit cooldown ──
    if (this._hitCooldown > 0) this._hitCooldown -= dt;

    // ── Obstacle collision ──
    if (this._hitCooldown <= 0) {
      const collision = this.obstacles.checkCollision(this.player);
      if (collision) {
        if (collision.type === 'puddle') {
          if (this.slowTimer <= 0) { // don't stack
            this.slowTimer = 2.0;
            this.slowAmount = 0.45;
          }
        } else if (collision.type === 'hit') {
          if (this.player.hit()) {
            this.lives--;
            this.hud.setLives(this.lives);
            this.audio.playHit();
            this.camera3d.shake(0.5, 0.35);
            this._hitCooldown = 1.5;
            if (this.lives <= 0) {
              this._gameOver();
              return;
            }
          } else {
            // Shield absorbed — still give brief cooldown
            this._hitCooldown = 0.8;
            this.camera3d.shake(0.2, 0.2);
          }
        }
      }
    }

    // ── Coin collection ──
    const collected = this.coins.checkCollect(this.player);
    for (const c of collected) {
      switch (c.type) {
        case 'gold':
        case 'silver':
          this.score += c.value;
          this.audio.playCoin();
          break;
        case 'chest':
          this.score += c.value;
          this.player.setInvincible(3);
          this.audio.playChest();
          break;
        case 'boost':
          this.powerupActive = 'boost';
          this.powerupTimer = 5;
          this.speed = BASE_SPEED * 1.5;
          this.hud.showPowerup('boost', 5);
          this.audio.playPowerup();
          break;
        case 'magnet':
          this.powerupActive = 'magnet';
          this.powerupTimer = 8;
          this.coins.magnetActive = true;
          this.hud.showPowerup('magnet', 8);
          this.audio.playPowerup();
          break;
        case 'shield':
          this.player.setShield(3);
          this.powerupActive = 'shield';
          this.powerupTimer = 15; // display duration
          this.hud.showPowerup('shield', 15);
          this.audio.playPowerup();
          break;
      }
    }

    // ── Powerup countdown ──
    if (this.powerupActive) {
      this.powerupTimer -= dt;
      this.hud.updatePowerup(this.powerupTimer);
      if (this.powerupTimer <= 0) {
        if (this.powerupActive === 'boost') this.speed = BASE_SPEED;
        if (this.powerupActive === 'magnet') this.coins.magnetActive = false;
        this.powerupActive = null;
        this.hud.clearPowerup();
      }
    }

    // ── HUD ──
    this.hud.setCoins(this.score);
    this.hud.setDistance(this.distance);

    // ── Level complete at 500m ──
    if (this.distance >= 500) {
      this._levelComplete();
      return;
    }

    // ── Render ──
    this.renderer.render(this.scene, this.camera);
    this.animationId = requestAnimationFrame(this._loop);
  }

  // ── End states ──────────────────────────────────────────────────────────
  _gameOver() {
    this.state = 'gameover';
    cancelAnimationFrame(this.animationId);
    this.audio.stopBGM();
    this.player.die();

    // Render one final frame to show death pose
    this.renderer.render(this.scene, this.camera);

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem('kr_bestScore', this.bestScore);
    }

    const coinsEarned = Math.floor(this.score / 10);
    this.levelMgr.addCoins(coinsEarned);

    document.getElementById('go-score').textContent = this.score;
    document.getElementById('go-best').textContent = this.bestScore;
    document.getElementById('go-coins').textContent = coinsEarned;
    document.getElementById('go-dist').textContent = Math.floor(this.distance);
    document.getElementById('screen-gameover').classList.remove('hidden');
  }

  _levelComplete() {
    this.state = 'levelcomplete';
    cancelAnimationFrame(this.animationId);
    this.audio.stopBGM();
    this.audio.playLevelUp();
    this.player.celebrate();

    this.renderer.render(this.scene, this.camera);

    const coinsEarned = Math.floor(this.score / 10);
    this.levelMgr.addCoins(coinsEarned);

    const level = this.levelMgr.level;
    document.getElementById('lc-name').textContent = level.name + ' — ' + level.subtitle;
    document.getElementById('lc-coins').textContent = coinsEarned;
    document.getElementById('lc-dist').textContent = Math.floor(this.distance);
    document.getElementById('screen-levelcomplete').classList.remove('hidden');
  }

  dispose() {
    cancelAnimationFrame(this.animationId);
    this.input.destroy();
    this.audio.stopBGM();
    this.renderer.dispose();
  }
}
