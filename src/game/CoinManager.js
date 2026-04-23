import * as THREE from 'three';
import { randomInt, randomRange, randomChoice } from '../utils/MathUtils.js';
import { ObjectPool } from '../utils/ObjectPool.js';

const LANE_X = [-3, 0, 3];
const SPAWN_DIST_AHEAD = 60;
const DESPAWN_DIST_BEHIND = 12;

const COIN_TYPES = {
  gold:   { color: 0xFFD700, emissive: 0xAA8800, value: 10, scale: 0.35 },
  silver: { color: 0xC0C0C0, emissive: 0x666666, value: 5,  scale: 0.28 },
  chest:  { color: 0xFF8C00, emissive: 0x884400, value: 100, scale: 0.55 },
  boost:  { color: 0x00E676, emissive: 0x007A3D, value: 0,  scale: 0.4 },
  magnet: { color: 0x2979FF, emissive: 0x0D47A1, value: 0,  scale: 0.4 },
  shield: { color: 0xFF6D00, emissive: 0x7A3300, value: 0,  scale: 0.4 },
};

function makeCoinMesh(type) {
  const cfg = COIN_TYPES[type];
  const g = new THREE.Group();

  if (type === 'chest') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.6, 0.6),
      new THREE.MeshLambertMaterial({ color: cfg.color, emissive: cfg.emissive })
    );
    box.position.y = 0.3; g.add(box);
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.25, 0.62),
      new THREE.MeshLambertMaterial({ color: 0xFFAA00, emissive: 0x553300 })
    );
    lid.position.y = 0.725; g.add(lid);
  } else if (['boost', 'magnet', 'shield'].includes(type)) {
    const cap = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.22, 0.4, 4, 8),
      new THREE.MeshLambertMaterial({ color: cfg.color, emissive: cfg.emissive })
    );
    cap.position.y = 0.5; g.add(cap);
    const icon = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 6, 4),
      new THREE.MeshBasicMaterial({ color: 0xFFFFFF })
    );
    icon.position.y = 0.5; g.add(icon);
  } else {
    // Coin disc — flat cylinder standing upright
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(cfg.scale, cfg.scale, 0.1, 12),
      new THREE.MeshLambertMaterial({ color: cfg.color, emissive: cfg.emissive })
    );
    disc.rotation.x = Math.PI / 2; // face the player
    disc.position.y = 0.7; g.add(disc);
    const emboss = new THREE.Mesh(
      new THREE.CylinderGeometry(cfg.scale * 0.5, cfg.scale * 0.5, 0.12, 8),
      new THREE.MeshLambertMaterial({ color: cfg.emissive })
    );
    emboss.rotation.x = Math.PI / 2;
    emboss.position.y = 0.7; g.add(emboss);
  }

  g.userData.coinType = type;
  g.userData.value = cfg.value;
  return g;
}

export class CoinManager {
  constructor(scene) {
    this.scene = scene;
    this.coins = [];
    this.pools = {};
    Object.keys(COIN_TYPES).forEach(type => {
      this.pools[type] = new ObjectPool(
        () => { const m = makeCoinMesh(type); scene.add(m); return m; },
        (m) => { m.visible = true; m.rotation.y = 0; },
        8
      );
    });
    this.spawnTimer = 0;
    this.spawnInterval = 1.4;
    this.magnetActive = false;
  }

  update(dt, playerZ, playerPos, speed) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawn(playerZ);
      this.spawnTimer = this.spawnInterval + Math.random() * 0.6;
    }

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      // Move coin toward player
      c.mesh.position.z += speed * dt;
      c.mesh.rotation.y += dt * 3;

      // Magnet pull — uses playerPos.z (fix: was using playerPos which is correct but
      // the Z comparison must match the world model)
      if (this.magnetActive) {
        const dx = playerPos.x - c.mesh.position.x;
        const dz = playerPos.z - c.mesh.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < 10 && dist > 0.1) {
          const pull = Math.min(1, (10 - dist) / 10) * 12 * dt;
          c.mesh.position.x += (dx / dist) * pull;
          c.mesh.position.z += (dz / dist) * pull;
        }
      }

      // Despawn behind player
      if (c.mesh.position.z > playerZ + DESPAWN_DIST_BEHIND) {
        c.mesh.visible = false;
        this.pools[c.type].release(c.mesh);
        this.coins.splice(i, 1);
      }
    }
  }

  _spawn(playerZ) {
    const roll = Math.random();
    let type;
    if      (roll < 0.55) type = 'gold';
    else if (roll < 0.75) type = 'silver';
    else if (roll < 0.82) type = 'chest';
    else if (roll < 0.88) type = 'boost';
    else if (roll < 0.93) type = 'magnet';
    else if (roll < 0.97) type = 'shield';
    else                  type = 'gold';

    const pattern = randomChoice(['single', 'single', 'line', 'arc']);
    const lane = randomInt(0, 2);
    const z = playerZ - SPAWN_DIST_AHEAD;

    if (pattern === 'line' && type === 'gold') {
      for (let i = 0; i < 5; i++) this._spawnOne(type, lane, z - i * 2.5);
    } else if (pattern === 'arc' && type === 'gold') {
      for (let i = 0; i < 3; i++) this._spawnOne(type, i, z - i * 1.5);
    } else {
      this._spawnOne(type, lane, z);
    }
  }

  _spawnOne(type, lane, z) {
    const mesh = this.pools[type].get();
    mesh.position.set(LANE_X[lane], 0, z);
    this.coins.push({ mesh, type, lane });
  }

  checkCollect(player) {
    const collected = [];
    const px = player.position.x;
    const py = player.position.y;
    const pz = player.position.z; // fix: use logical position, not mesh position

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      const dx = Math.abs(px - c.mesh.position.x);
      const dz = Math.abs(pz - c.mesh.position.z);
      const dy = Math.abs(py + 0.7 - c.mesh.position.y);
      if (dx < 1.1 && dz < 2.0 && dy < 1.2) {
        collected.push({ type: c.type, value: c.mesh.userData.value });
        c.mesh.visible = false;
        this.pools[c.type].release(c.mesh);
        this.coins.splice(i, 1);
      }
    }
    return collected;
  }

  clear() {
    this.coins.forEach(c => {
      c.mesh.visible = false;
      this.pools[c.type].release(c.mesh);
    });
    this.coins = [];
    this.spawnTimer = 0;
    this.magnetActive = false;
  }
}
