import * as THREE from 'three';
import { randomRange, randomChoice } from '../utils/MathUtils.js';

const ROAD_HALF = 4.8;
const SPAWN_AHEAD = 90;
const DESPAWN_BEHIND = 25;

function makeTree(theme) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.25, 2.5, 5),
    new THREE.MeshLambertMaterial({ color: 0x8B5E3C })
  );
  trunk.position.y = 1.25; g.add(trunk);
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(1.2, 6, 5),
    new THREE.MeshLambertMaterial({ color: theme === 'summit' ? 0x2E7D32 : 0x4CAF50 })
  );
  canopy.position.y = 3.2; g.add(canopy);
  return g;
}

function makeStreetLight() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 5, 5),
    new THREE.MeshLambertMaterial({ color: 0x888888 })
  );
  pole.position.y = 2.5; g.add(pole);
  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.1, 0.1),
    new THREE.MeshLambertMaterial({ color: 0x888888 })
  );
  arm.position.set(0.6, 5.1, 0); g.add(arm);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xFFFF99 })
  );
  bulb.position.set(1.1, 5.0, 0); g.add(bulb);
  const light = new THREE.PointLight(0xFFFF88, 0.8, 14);
  light.position.set(1.1, 5.0, 0); g.add(light);
  return g;
}

function makeBuilding(theme) {
  const h = randomRange(4, 14);
  const w = randomRange(3, 7);
  const d = randomRange(2, 4);
  let color;
  if      (theme === 'cbd')    color = randomChoice([0x90CAF9, 0xB0BEC5, 0xCFD8DC, 0x78909C]);
  else if (theme === 'market') color = randomChoice([0xFF8A65, 0xFFB74D, 0xAED581, 0xF06292]);
  else if (theme === 'rail')   color = randomChoice([0xA1887F, 0x8D6E63, 0xBCAAA4]);
  else                         color = randomChoice([0xE57373, 0xFFB74D, 0xAED581, 0x90CAF9]);
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color })
  );
  mesh.position.y = h / 2;
  mesh.castShadow = true;
  return mesh;
}

function makeHill() {
  const g = new THREE.Mesh(
    new THREE.SphereGeometry(randomRange(15, 30), 8, 5),
    new THREE.MeshLambertMaterial({ color: 0x388E3C })
  );
  g.scale.y = 0.35;
  return g;
}

function makeMarketStall() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(3, 1.5, 2),
    new THREE.MeshLambertMaterial({ color: randomChoice([0xFF8A65, 0xFFB74D, 0xAED581]) })
  );
  base.position.y = 0.75; g.add(base);
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(2.2, 0.8, 4),
    new THREE.MeshLambertMaterial({ color: randomChoice([0xE53935, 0x1E88E5, 0x43A047]) })
  );
  roof.position.y = 1.9; g.add(roof);
  return g;
}

export class Environment {
  constructor(scene) {
    this.scene = scene;
    this.props = [];
    this.theme = 'bus_park';
    // fix: track frontier explicitly instead of Math.min(...array.map())
    this._spawnFrontierZ = 0;
  }

  setTheme(theme) { this.theme = theme; }

  spawnProps(playerZ) {
    const targetFrontZ = playerZ - SPAWN_AHEAD;

    // Spawn new props up to the target frontier
    while (this._spawnFrontierZ > targetFrontZ) {
      this._spawnFrontierZ -= randomRange(8, 18);
      this._spawnAtZ(this._spawnFrontierZ);
    }

    // Despawn props that have passed behind the player
    for (let i = this.props.length - 1; i >= 0; i--) {
      if (this.props[i].z > playerZ + DESPAWN_BEHIND) {
        this.scene.remove(this.props[i].mesh);
        this.props.splice(i, 1);
      }
    }
  }

  _spawnAtZ(z) {
    const side = Math.random() > 0.5 ? 1 : -1;
    const xBase = side * (ROAD_HALF + randomRange(1.5, 5));

    if (Math.random() < 0.55) {
      const tree = makeTree(this.theme);
      tree.position.set(xBase, 0, z);
      this.scene.add(tree);
      this.props.push({ mesh: tree, z });
    }

    if (Math.random() < 0.2) {
      const lamp = makeStreetLight();
      lamp.position.set(side * (ROAD_HALF + 1.2), 0, z);
      this.scene.add(lamp);
      this.props.push({ mesh: lamp, z });
    }

    if (Math.random() < 0.35) {
      const bld = makeBuilding(this.theme);
      bld.position.set(xBase + side * 3, 0, z);
      this.scene.add(bld);
      this.props.push({ mesh: bld, z });
    }

    if (this.theme === 'market' && Math.random() < 0.45) {
      const stall = makeMarketStall();
      stall.position.set(side * (ROAD_HALF + 1.5), 0, z);
      this.scene.add(stall);
      this.props.push({ mesh: stall, z });
    }

    if (Math.random() < 0.12) {
      const hill = makeHill();
      hill.position.set(side * randomRange(30, 60), -2, z + randomRange(-20, 20));
      this.scene.add(hill);
      this.props.push({ mesh: hill, z });
    }
  }

  clear() {
    this.props.forEach(p => this.scene.remove(p.mesh));
    this.props = [];
    this._spawnFrontierZ = 0; // will be corrected on first spawnProps call
  }

  resetFrontier(playerZ) {
    this._spawnFrontierZ = playerZ;
  }
}
