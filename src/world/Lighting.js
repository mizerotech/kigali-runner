import * as THREE from 'three';

export class Lighting {
  constructor(scene) {
    this.scene = scene;
    this.ambient = new THREE.AmbientLight(0xFF9966, 0.6);
    scene.add(this.ambient);

    this.sun = new THREE.DirectionalLight(0xFFCC88, 1.2);
    this.sun.position.set(10, 30, -20);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 0.5;
    this.sun.shadow.camera.far = 120;
    this.sun.shadow.camera.left = -30;
    this.sun.shadow.camera.right = 30;
    this.sun.shadow.camera.top = 30;
    this.sun.shadow.camera.bottom = -30;
    scene.add(this.sun);
  }

  setLevel(levelData) {
    this.ambient.color.setHex(levelData.ambientColor);
    this.ambient.intensity = levelData.ambientIntensity;
    this.sun.color.setHex(levelData.sunColor);
    this.sun.intensity = levelData.sunIntensity;
  }

  // Follow player mesh visual position so shadows stay correct
  update(playerPos) {
    // Sun follows the visual mesh position (fixed Z), not the world cursor
    this.sun.position.set(playerPos.x + 10, 30, -2 - 20);
    this.sun.target.position.set(playerPos.x, playerPos.y, -2);
    this.sun.target.updateMatrixWorld();
  }
}
