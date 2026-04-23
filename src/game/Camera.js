import * as THREE from 'three';
import { lerp } from '../utils/MathUtils.js';

// The player mesh sits at a fixed visual Z (~-2).
// Camera follows player.position.x/y but uses a fixed Z offset from the mesh.
const VISUAL_PLAYER_Z = -2;
const CAM_OFFSET_Y = 5;
const CAM_OFFSET_Z = 10; // behind the player (positive Z = behind in our -Z-forward world)

export class Camera {
  constructor(camera) {
    this.cam = camera;
    this.shakeIntensity = 0;
    this.shakeDuration = 0;
    this.swayTime = 0;
  }

  shake(intensity = 0.4, duration = 0.3) {
    this.shakeIntensity = intensity;
    this.shakeDuration = duration;
  }

  update(dt, playerPos) {
    this.swayTime += dt;

    const targetX = playerPos.x * 0.6;
    const targetY = playerPos.y + CAM_OFFSET_Y;
    const targetZ = VISUAL_PLAYER_Z + CAM_OFFSET_Z;

    // Subtle running sway
    const swayX = Math.sin(this.swayTime * 1.8) * 0.08;
    const swayY = Math.abs(Math.sin(this.swayTime * 3.5)) * 0.04;

    // Shake
    let shakeX = 0, shakeY = 0;
    if (this.shakeDuration > 0) {
      this.shakeDuration -= dt;
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
    }

    this.cam.position.x = lerp(this.cam.position.x, targetX + swayX + shakeX, 8 * dt);
    this.cam.position.y = lerp(this.cam.position.y, targetY + swayY + shakeY, 8 * dt);
    this.cam.position.z = lerp(this.cam.position.z, targetZ, 8 * dt);

    // Look at a point slightly ahead of (in front of) the player mesh
    this.cam.lookAt(playerPos.x, playerPos.y + 1.5, VISUAL_PLAYER_Z - 8);
  }

  reset(playerPos) {
    this.cam.position.set(
      playerPos.x,
      playerPos.y + CAM_OFFSET_Y,
      VISUAL_PLAYER_Z + CAM_OFFSET_Z
    );
    this.cam.lookAt(playerPos.x, playerPos.y + 1.5, VISUAL_PLAYER_Z - 8);
  }
}
