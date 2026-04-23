import * as THREE from 'three';
import { ObjectPool } from '../utils/ObjectPool.js';

const TILE_LENGTH = 20;
const ROAD_WIDTH = 9;
const TILES_AHEAD = 8;
const TILES_BEHIND = 2;

function createTileMesh() {
  const g = new THREE.Group();

  // Road surface
  const road = new THREE.Mesh(
    new THREE.BoxGeometry(ROAD_WIDTH, 0.3, TILE_LENGTH),
    new THREE.MeshLambertMaterial({ color: 0xC1440E })
  );
  road.receiveShadow = true;
  road.position.y = -0.15;
  g.add(road);
  g.userData.roadMesh = road;

  // Lane markings — dashed white lines at lane boundaries
  for (let lane = -1; lane <= 1; lane += 2) {
    for (let d = -8; d <= 8; d += 4) {
      const dash = new THREE.Mesh(
        new THREE.PlaneGeometry(0.12, 1.8),
        new THREE.MeshBasicMaterial({ color: 0xFFFFFF })
      );
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(lane * 3, 0.01, d);
      g.add(dash);
    }
  }

  // Kerb strips
  [-1, 1].forEach(side => {
    const kerb = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.35, TILE_LENGTH),
      new THREE.MeshLambertMaterial({ color: 0xEEEEEE })
    );
    kerb.position.set(side * (ROAD_WIDTH / 2 + 0.15), -0.025, 0);
    g.add(kerb);
  });

  return g;
}

export class Road {
  constructor(scene) {
    this.scene = scene;
    this.roadColor = 0xC1440E;
    this.pool = new ObjectPool(
      () => { const t = createTileMesh(); scene.add(t); return t; },
      (t) => { t.visible = true; },
      TILES_AHEAD + TILES_BEHIND + 2
    );
    this.activeTiles = []; // { mesh, tileZ }  — tileZ is the world-Z of this tile's center
    this._frontZ = 0;      // Z of the furthest-ahead tile center (most negative)
  }

  setRoadColor(hex) {
    this.roadColor = hex;
    this.activeTiles.forEach(t => {
      t.mesh.userData.roadMesh.material.color.setHex(hex);
    });
  }

  init(playerZ) {
    this.clear();
    this._frontZ = playerZ;
    // Spawn tiles from behind the player forward
    for (let i = -TILES_BEHIND; i < TILES_AHEAD; i++) {
      const tileZ = playerZ - i * TILE_LENGTH;
      this._placeTile(tileZ);
      if (tileZ < this._frontZ) this._frontZ = tileZ;
    }
  }

  _placeTile(tileZ) {
    const tile = this.pool.get();
    tile.position.set(0, 0, tileZ);
    tile.userData.roadMesh.material.color.setHex(this.roadColor);
    this.activeTiles.push({ mesh: tile, tileZ });
  }

  update(playerZ) {
    // Spawn new tiles ahead (lower Z = further ahead since player moves in -Z)
    while (this._frontZ > playerZ - TILES_AHEAD * TILE_LENGTH) {
      this._frontZ -= TILE_LENGTH;
      this._placeTile(this._frontZ);
    }

    // Despawn tiles that have passed behind the player
    for (let i = this.activeTiles.length - 1; i >= 0; i--) {
      const t = this.activeTiles[i];
      // fix: use tileZ (the actual world position) not a stale copy
      if (t.tileZ > playerZ + TILES_BEHIND * TILE_LENGTH) {
        t.mesh.visible = false;
        this.pool.release(t.mesh);
        this.activeTiles.splice(i, 1);
      }
    }
  }

  clear() {
    this.activeTiles.forEach(t => {
      t.mesh.visible = false;
      this.pool.release(t.mesh);
    });
    this.activeTiles = [];
    this._frontZ = 0;
  }
}
