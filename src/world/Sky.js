import * as THREE from 'three';

export class Sky {
  constructor(scene) {
    this.scene = scene;
    // Large sphere with gradient via vertex colors
    const geo = new THREE.SphereGeometry(400, 16, 8);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true });
    this._applyGradient(geo, 0xFF6B35, 0xFFB347);
    this.mesh = new THREE.Mesh(geo, mat);
    scene.add(this.mesh);
  }

  _applyGradient(geo, topHex, botHex) {
    const top = new THREE.Color(topHex);
    const bot = new THREE.Color(botHex);
    const pos = geo.attributes.position;
    const colors = [];
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = THREE.MathUtils.clamp((y + 400) / 800, 0, 1);
      const c = bot.clone().lerp(top, t);
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }

  setLevel(levelData) {
    const geo = this.mesh.geometry;
    this._applyGradient(geo, levelData.skyTop, levelData.skyBot);
    geo.attributes.color.needsUpdate = true;
  }

  update(playerZ) {
    // Sky sphere follows the camera/mesh visual position, not the world cursor
    this.mesh.position.z = -2;
  }
}
