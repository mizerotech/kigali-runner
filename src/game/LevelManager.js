export const LEVELS = [
  {
    id: 0,
    name: 'Nyabugogo Rush',
    subtitle: 'Dawn — Chaotic Bus Park',
    coinsToUnlock: 0,
    speedMultiplier: 1.0,
    fogColor: 0xFF8C42,
    fogNear: 30, fogFar: 80,
    skyTop: 0xFF6B35, skyBot: 0xFFB347,
    roadColor: 0xC1440E,
    ambientColor: 0xFF9966, ambientIntensity: 0.6,
    sunColor: 0xFFCC88, sunIntensity: 1.2,
    obstacleTypes: ['matatu', 'moto', 'barrier', 'puddle'],
    envTheme: 'bus_park',
  },
  {
    id: 1,
    name: 'Kimironko Market',
    subtitle: 'Morning — Colorful Market Stalls',
    coinsToUnlock: 100,
    speedMultiplier: 1.15,
    fogColor: 0x87CEEB,
    fogNear: 35, fogFar: 90,
    skyTop: 0x4FC3F7, skyBot: 0xB3E5FC,
    roadColor: 0xA0522D,
    ambientColor: 0xCCEEFF, ambientIntensity: 0.7,
    sunColor: 0xFFFFCC, sunIntensity: 1.4,
    obstacleTypes: ['matatu', 'moto', 'barrier', 'police', 'puddle'],
    envTheme: 'market',
  },
  {
    id: 2,
    name: 'CBD Skyline',
    subtitle: 'Midday — Glass Towers',
    coinsToUnlock: 300,
    speedMultiplier: 1.3,
    fogColor: 0xE0F0FF,
    fogNear: 40, fogFar: 100,
    skyTop: 0x1E90FF, skyBot: 0xADD8E6,
    roadColor: 0x555555,
    ambientColor: 0xFFFFFF, ambientIntensity: 0.8,
    sunColor: 0xFFFFFF, sunIntensity: 1.6,
    obstacleTypes: ['matatu', 'moto', 'barrier', 'police', 'train'],
    envTheme: 'cbd',
  },
  {
    id: 3,
    name: 'Kigali Express Rail',
    subtitle: 'Afternoon — Moving Train',
    coinsToUnlock: 600,
    speedMultiplier: 1.5,
    fogColor: 0xFFD580,
    fogNear: 35, fogFar: 85,
    skyTop: 0xF4A460, skyBot: 0xFFD700,
    roadColor: 0x8B7355,
    ambientColor: 0xFFEECC, ambientIntensity: 0.7,
    sunColor: 0xFFAA44, sunIntensity: 1.3,
    obstacleTypes: ['train', 'matatu', 'moto', 'barrier', 'police'],
    envTheme: 'rail',
  },
  {
    id: 4,
    name: 'Mount Kigali Summit',
    subtitle: 'Sunset — Winding Hill Road',
    coinsToUnlock: 1000,
    speedMultiplier: 1.7,
    fogColor: 0x4B0082,
    fogNear: 25, fogFar: 70,
    skyTop: 0x8B0000, skyBot: 0xFF4500,
    roadColor: 0x6B3A2A,
    ambientColor: 0xFF6633, ambientIntensity: 0.5,
    sunColor: 0xFF3300, sunIntensity: 1.0,
    obstacleTypes: ['train', 'matatu', 'moto', 'barrier', 'police', 'puddle'],
    envTheme: 'summit',
  },
];

export class LevelManager {
  constructor() {
    this.currentLevel = 0;
    this.totalCoins = parseInt(localStorage.getItem('kr_totalCoins') || '0');
    this.unlockedLevels = JSON.parse(localStorage.getItem('kr_unlockedLevels') || '[0]');
  }

  get level() { return LEVELS[this.currentLevel]; }

  isUnlocked(id) { return this.unlockedLevels.includes(id); }

  checkUnlocks() {
    LEVELS.forEach(l => {
      if (!this.isUnlocked(l.id) && this.totalCoins >= l.coinsToUnlock) {
        this.unlockedLevels.push(l.id);
      }
    });
    localStorage.setItem('kr_unlockedLevels', JSON.stringify(this.unlockedLevels));
  }

  addCoins(n) {
    this.totalCoins += n;
    localStorage.setItem('kr_totalCoins', this.totalCoins);
    this.checkUnlocks();
  }

  spendCoins(n) {
    this.totalCoins = Math.max(0, this.totalCoins - n);
    localStorage.setItem('kr_totalCoins', this.totalCoins);
  }

  setLevel(id) { this.currentLevel = Math.max(0, Math.min(id, LEVELS.length - 1)); }

  nextLevel() {
    if (this.currentLevel < LEVELS.length - 1) {
      this.currentLevel++;
      return true;
    }
    return false;
  }

  getSpeedMultiplier() { return this.level.speedMultiplier; }

  getAllLevels() { return LEVELS; }

  // Coins needed to reach next level
  coinsToNextLevel() {
    const next = LEVELS[this.currentLevel + 1];
    return next ? next.coinsToUnlock : null;
  }
}
