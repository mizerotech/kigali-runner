import * as THREE from 'three';
import { lerp } from '../utils/MathUtils.js';

export const LANE_X = [-3, 0, 3];
const JUMP_VELOCITY = 12;
const GRAVITY = -28;
const SLIDE_DURATION = 0.7;
const LANE_SWITCH_SPEED = 10;

const OUTFITS = [
  { name: 'School Uniform', colors: [0x1565C0, 0x263238, 0x212121], cost: 0 },
  { name: 'Kigali FC Kit',  colors: [0xD32F2F, 0xFFFFFF, 0x212121], cost: 200 },
  { name: 'Safari Gear',    colors: [0x8D6E63, 0x4E342E, 0x3E2723], cost: 400 },
];

function buildMugisha(outfitIdx) {
  const outfit = OUTFITS[outfitIdx] || OUTFITS[0];
  const [bodyCol, shortsCol, shoeCol] = outfit.colors;
  const g = new THREE.Group();
  const mat = c => new THREE.MeshLambertMaterial({ color: c });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.4), mat(bodyCol));
  torso.position.y = 1.45; torso.castShadow = true; g.add(torso);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), mat(0xD2956A));
  head.position.y = 2.2; head.castShadow = true; g.add(head);

  // Eyes
  [-0.12, 0.12].forEach(x => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.06), mat(0x111111));
    eye.position.set(x, 2.22, 0.26); g.add(eye);
  });

  // Arms
  [-0.5, 0.5].forEach(side => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.2), mat(bodyCol));
    arm.position.set(side * 0.55, 1.4, 0); arm.castShadow = true;
    arm.userData.isArm = true; arm.userData.side = side;
    g.add(arm);
  });

  // Shorts
  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.45, 0.42), mat(shortsCol));
  shorts.position.y = 0.9; g.add(shorts);

  // Legs + shoes
  [-0.18, 0.18].forEach(x => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.7, 0.28), mat(0xD2956A));
    leg.position.set(x, 0.35, 0); leg.castShadow = true;
    leg.userData.isLeg = true; leg.userData.side = x;
    g.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.38), mat(shoeCol));
    shoe.position.set(x, 0.0, 0.05); g.add(shoe);
  });

  g.userData.arms = g.children.filter(c => c.userData.isArm);
  g.userData.legs = g.children.filter(c => c.userData.isLeg);
  return g;
}

export class Player {
  constructor(scene) {
    this.scene = scene;
    this.lane = 1;
    this.targetLaneX = LANE_X[1];

    // position.x/y = visual position; position.z = world cursor (advances in -Z)
    this.position = new THREE.Vector3(0, 0, 0);
    this.velocityY = 0;
    this.isJumping = false;
    this.isSliding = false;
    this.slideTimer = 0;
    this.isDead = false;
    this.isInvincible = false;
    this.invincibleTimer = 0;
    this.shieldHits = 0;
    this.runTime = 0;
    this._celebrating = false;
    this.outfitIdx = parseInt(localStorage.getItem('kr_outfit') || '0');

    this.mesh = buildMugisha(this.outfitIdx);
    // Mesh stays at a fixed visual Z (near camera); world moves around it
    this.mesh.position.set(0, 0, -2);
    scene.add(this.mesh);
  }

  get hitboxHeight() { return this.isSliding ? 1.0 : 2.5; }

  jump() {
    if (this.isJumping || this.isDead) return;
    this.velocityY = JUMP_VELOCITY;
    this.isJumping = true;
    if (this.isSliding) this._endSlide();
  }

  slide() {
    if (this.isDead) return;
    if (this.isJumping) { this.velocityY = Math.min(this.velocityY, -6); return; }
    if (this.isSliding) return;
    this.isSliding = true;
    this.slideTimer = SLIDE_DURATION;
    this.mesh.scale.y = 0.5;
    this.mesh.position.y = -0.5; // crouch down
  }

  _endSlide() {
    this.isSliding = false;
    this.mesh.scale.y = 1;
    this.mesh.position.y = this.position.y;
  }

  moveLeft()  { if (!this.isDead && this.lane > 0) { this.lane--; this.targetLaneX = LANE_X[this.lane]; } }
  moveRight() { if (!this.isDead && this.lane < 2) { this.lane++; this.targetLaneX = LANE_X[this.lane]; } }

  setInvincible(duration) { this.isInvincible = true; this.invincibleTimer = duration; }
  setShield(hits) { this.shieldHits = hits; }

  hit() {
    if (this.isInvincible) return false;
    if (this.shieldHits > 0) { this.shieldHits--; return false; }
    return true;
  }

  die() {
    this.isDead = true;
    this.mesh.rotation.z = Math.PI / 2;
  }

  celebrate() { this._celebrating = true; }

  setOutfit(idx) {
    this.outfitIdx = idx;
    localStorage.setItem('kr_outfit', idx);
    const oldPos = this.mesh.position.clone();
    const oldRot = this.mesh.rotation.clone();
    this.scene.remove(this.mesh);
    this.mesh = buildMugisha(idx);
    this.mesh.position.copy(oldPos);
    this.mesh.rotation.copy(oldRot);
    this.scene.add(this.mesh);
  }

  update(dt) {
    if (this.isDead) return;
    this.runTime += dt;

    // Slide timer
    if (this.isSliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) this._endSlide();
    }

    // Gravity / jump
    if (this.isJumping) {
      this.velocityY += GRAVITY * dt;
      this.position.y += this.velocityY * dt;
      if (this.position.y <= 0) {
        this.position.y = 0;
        this.velocityY = 0;
        this.isJumping = false;
      }
    }

    // Lane lerp
    this.position.x = lerp(this.position.x, this.targetLaneX, LANE_SWITCH_SPEED * dt);

    // Invincibility blink
    if (this.isInvincible) {
      this.invincibleTimer -= dt;
      if (this.invincibleTimer <= 0) { this.isInvincible = false; this.mesh.visible = true; }
      else this.mesh.visible = Math.floor(this.runTime * 10) % 2 === 0;
    } else {
      this.mesh.visible = true;
    }

    // Apply X/Y to mesh (Z stays fixed visually)
    this.mesh.position.x = this.position.x;
    if (!this.isSliding) this.mesh.position.y = this.position.y;

    // Run animation
    if (!this.isSliding && !this.isJumping && !this._celebrating) {
      const swing = Math.sin(this.runTime * 10) * 0.4;
      this.mesh.userData.arms.forEach(a => { a.rotation.x = swing * a.userData.side * -1; });
      this.mesh.userData.legs.forEach(l => { l.rotation.x = swing * (l.userData.side > 0 ? 1 : -1); });
    }

    // Celebrate bounce
    if (this._celebrating) {
      this.mesh.position.y = Math.abs(Math.sin(this.runTime * 8)) * 0.8;
    }
  }

  reset() {
    this.lane = 1;
    this.targetLaneX = LANE_X[1];
    this.position.set(0, 0, 0);
    this.velocityY = 0;
    this.isJumping = false;
    this.isSliding = false;
    this.isDead = false;
    this.isInvincible = false;
    this.invincibleTimer = 0;
    this.shieldHits = 0;
    this._celebrating = false;
    this.runTime = 0;
    this.mesh.rotation.set(0, 0, 0);
    this.mesh.scale.set(1, 1, 1);
    this.mesh.position.set(0, 0, -2);
    this.mesh.visible = true;
  }

  static getOutfits() { return OUTFITS; }
}
