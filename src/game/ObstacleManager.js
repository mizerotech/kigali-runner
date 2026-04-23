import * as THREE from 'three';
import { randomChoice, randomInt } from '../utils/MathUtils.js';
import { ObjectPool } from '../utils/ObjectPool.js';

const LANE_X = [-3, 0, 3];
const SPAWN_DIST_AHEAD = 55;  // units ahead of player (in -Z direction)
const DESPAWN_DIST_BEHIND = 12;

// ── Obstacle mesh builders ──────────────────────────────────────────────────
function matatu() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 1.8, 4.5),
    new THREE.MeshLambertMaterial({ color: 0xFFD600 })
  );
  body.position.y = 1.1; body.castShadow = true;
  g.add(body);
  const winMat = new THREE.MeshLambertMaterial({ color: 0x90CAF9 });
  [[0, 1.6, -1.8], [0, 1.6, 1.8]].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 0.1), winMat);
    w.position.set(x, y, z); g.add(w);
  });
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x212121 });
  [[-1.1, 0.35, -1.4],[1.1, 0.35, -1.4],[-1.1, 0.35, 1.4],[1.1, 0.35, 1.4]].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.25, 8), wheelMat);
    w.rotation.z = Math.PI / 2; w.position.set(x, y, z); g.add(w);
  });
  g.userData.type = 'matatu';
  g.userData.hitW = 2.4; g.userData.hitH = 2.0;
  // Matatu: slide under (clearance at y<0.6) or switch lane
  g.userData.needsJump = false; g.userData.needsSlide = true;
  g.userData.slideY = 0.6; // slide clears if player top < this
  return g;
}

function moto() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 1.0, 1.8),
    new THREE.MeshLambertMaterial({ color: 0xFF5722 })
  );
  body.position.y = 0.8; body.castShadow = true; g.add(body);
  const rider = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.8, 0.5),
    new THREE.MeshLambertMaterial({ color: 0x4CAF50 })
  );
  rider.position.y = 1.8; g.add(rider);
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x212121 });
  [[-0.7],[0.7]].forEach(([z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.15, 8), wheelMat);
    w.rotation.z = Math.PI / 2; w.position.set(0, 0.3, z); g.add(w);
  });
  g.userData.type = 'moto';
  g.userData.hitW = 0.9; g.userData.hitH = 2.0;
  g.userData.needsJump = false; g.userData.needsSlide = false;
  return g;
}

function trainCarriage() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 2.8, 5.5),
    new THREE.MeshLambertMaterial({ color: 0x1565C0 })
  );
  body.position.y = 1.6; body.castShadow = true; g.add(body);
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(2.82, 0.3, 5.52),
    new THREE.MeshLambertMaterial({ color: 0xFFD600 })
  );
  stripe.position.y = 2.0; g.add(stripe);
  g.userData.type = 'train';
  g.userData.hitW = 2.8; g.userData.hitH = 3.2;
  // Train: must jump over — clear zone is above y=1.8 (bottom of body + some gap)
  g.userData.needsJump = true; g.userData.needsSlide = false;
  g.userData.jumpClearY = 1.8; // player.position.y must exceed this to clear
  return g;
}

function barrier() {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.35, 0.35),
    new THREE.MeshLambertMaterial({ color: 0xFF6F00 })
  );
  bar.position.y = 0.9; g.add(bar);
  [-1.1, 1.1].forEach(x => {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 1.0, 6),
      new THREE.MeshLambertMaterial({ color: 0xBBBBBB })
    );
    post.position.set(x, 0.5, 0); g.add(post);
  });
  g.userData.type = 'barrier';
  g.userData.hitW = 2.6; g.userData.hitH = 1.1;
  g.userData.needsJump = false; g.userData.needsSlide = true;
  return g;
}

function police() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.9, 0.4),
    new THREE.MeshLambertMaterial({ color: 0x1A237E })
  );
  body.position.y = 1.2; g.add(body);
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.45, 0.45),
    new THREE.MeshLambertMaterial({ color: 0xD2956A })
  );
  head.position.y = 1.9; g.add(head);
  const hat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.25, 8),
    new THREE.MeshLambertMaterial({ color: 0x0D47A1 })
  );
  hat.position.y = 2.25; g.add(hat);
  g.userData.type = 'police';
  g.userData.hitW = 0.8; g.userData.hitH = 2.2;
  g.userData.needsJump = false; g.userData.needsSlide = false;
  return g;
}

function puddle() {
  const g = new THREE.Group();
  const p = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.2, 0.05, 10),
    new THREE.MeshLambertMaterial({ color: 0x1565C0, transparent: true, opacity: 0.7 })
  );
  p.position.y = 0.03; g.add(p);
  g.userData.type = 'puddle';
  g.userData.hitW = 2.4; g.userData.hitH = 0.3;
  g.userData.needsJump = false; g.userData.needsSlide = false;
  g.userData.isPuddle = true;
  return g;
}

const BUILDERS = { matatu, moto, train: trainCarriage, barrier, police, puddle };

export class ObstacleManager {
  constructor(scene) {
    this.scene = scene;
    this.obstacles = [];
    this.pools = {};
    Object.keys(BUILDERS).forEach(type => {
      this.pools[type] = new ObjectPool(
        () => { const m = BUILDERS[type](); scene.add(m); return m; },
        (m) => { m.visible = true; },
        5
      );
    });
    this.spawnTimer = 0;
    this.spawnInterval = 2.2;
    this.allowedTypes = Object.keys(BUILDERS);
  }

  setAllowedTypes(types) {
    this.allowedTypes = types.filter(t => BUILDERS[t]);
  }

  update(dt, playerZ, speed) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawn(playerZ);
      // Interval scales with speed so gaps stay consistent in screen-time
      this.spawnTimer = (this.spawnInterval * 14) / speed + Math.random() * 0.8;
    }

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      // Move obstacle toward player (+Z direction, since player moves in -Z)
      o.mesh.position.z += speed * dt;

      // Despawn when it passes behind the player
      if (o.mesh.position.z > playerZ + DESPAWN_DIST_BEHIND) {
        o.mesh.visible = false;
        this.pools[o.type].release(o.mesh);
        this.obstacles.splice(i, 1);
      }
    }
  }

  _spawn(playerZ) {
    const type = randomChoice(this.allowedTypes);
    const lane = randomInt(0, 2);
    const mesh = this.pools[type].get();
    // Spawn ahead of player in -Z direction
    mesh.position.set(LANE_X[lane], 0, playerZ - SPAWN_DIST_AHEAD);
    this.obstacles.push({ mesh, type, lane });
  }

  checkCollision(player) {
    const px = player.position.x;
    const py = player.position.y;
    const pz = player.position.z;
    const ph = player.hitboxHeight; // 1.0 when sliding, 2.5 standing

    for (const o of this.obstacles) {
      const dx = Math.abs(px - o.mesh.position.x);
      const dz = Math.abs(pz - o.mesh.position.z);
      if (dz > 3.5) continue;

      const hw = o.mesh.userData.hitW / 2 + 0.15;
      if (dx > hw) continue;

      const ud = o.mesh.userData;

      // Puddle — jumping clears it; otherwise slow
      if (ud.isPuddle) {
        if (py > 0.3) continue; // jumped over
        return { type: 'puddle', obstacle: o };
      }

      // Slide clears obstacles with needsSlide (matatu, barrier)
      // Player top when sliding = py + 1.0 (hitboxHeight)
      if (ud.needsSlide && player.isSliding) continue;

      // Jump clears train — player feet must be above jumpClearY
      if (ud.needsJump && py > (ud.jumpClearY || 1.5)) continue;

      // Height overlap check
      const oTop = ud.hitH;
      const pTop = py + ph;
      if (pTop > 0.1 && py < oTop) {
        return { type: 'hit', obstacle: o };
      }
    }
    return null;
  }

  clear() {
    this.obstacles.forEach(o => {
      o.mesh.visible = false;
      this.pools[o.type].release(o.mesh);
    });
    this.obstacles = [];
    this.spawnTimer = 0;
  }
}
