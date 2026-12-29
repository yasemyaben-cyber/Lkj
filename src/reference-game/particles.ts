import * as THREE from 'three';
import type { ThrowGiftId } from './types';
interface ParticleItem {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  life: number;
  maxLife: number;
  gravity: number;
  baseScale: number;
  active: boolean;
}
interface RingItem {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
  active: boolean;
}
interface BeamItem {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  active: boolean;
}
interface ThrownGiftProjectile {
  group: THREE.Group;
  start: THREE.Vector3;
  end: THREE.Vector3;
  scratch: THREE.Vector3;
  t: number;
  duration: number;
  colorHex: number;
  trailTimer: number;
  onArrive?: () => void;
}
const POOL = 56;
export class VfxManager {
  private scene: THREE.Scene;
  private particles: ParticleItem[] = [];
  private rings: RingItem[] = [];
  private beams: BeamItem[] = [];
  private projectiles: ThrownGiftProjectile[] = [];
  private particleCursor = 0;
  private ringCursor = 0;
  private beamCursor = 0;
  private ambientMotes: THREE.Points;
  private boxGeo = new THREE.BoxGeometry(0.12, 0.12, 0.035);
  private octGeo = new THREE.OctahedronGeometry(0.09, 0);
  private sphereGeo = new THREE.SphereGeometry(0.07, 6, 5);
  private ringGeo = new THREE.RingGeometry(0.32, 0.46, 20);
  private beamGeo = new THREE.CylinderGeometry(0.34, 0.48, 3.6, 12, 1, true);
  private tokenGeo = new THREE.SphereGeometry(0.22, 10, 8);
  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.ambientMotes = this.createAmbientMotes();
    this.scene.add(this.ambientMotes);
    for (let i = 0; i < POOL; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(i % 3 === 0 ? this.octGeo : i % 3 === 1 ? this.boxGeo : this.sphereGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        rot: 0,
        life: 0,
        maxLife: 1,
        gravity: 0,
        baseScale: 1,
        active: false
      });
    }
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({
        color: 0xfde047,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false
      }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.rings.push({
        mesh,
        life: 0,
        maxLife: 0.45,
        maxScale: 1,
        active: false
      });
    }
    for (let i = 0; i < 3; i++) {
      const mesh = new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false
      }));
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.beams.push({
        mesh,
        life: 0,
        maxLife: 0.55,
        active: false
      });
    }
  }
  private createAmbientMotes(): THREE.Points {
    const count = 36;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 24;
      positions[i * 3 + 1] = 0.8 + Math.random() * 8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xfde68a,
      size: 0.09,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    }));
  }
  private acquireParticle(): ParticleItem {
    const item = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    item.active = true;
    item.mesh.visible = true;
    return item;
  }
  private spawn(x: number, y: number, z: number, colorHex: number, vx: number, vy: number, vz: number, maxLife: number, gravity: number, scale: number): void {
    const p = this.acquireParticle();
    const mat = p.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorHex);
    mat.opacity = 1;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(scale);
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.rot = (Math.random() - 0.5) * 10;
    p.life = 0;
    p.maxLife = maxLife;
    p.gravity = gravity;
    p.baseScale = scale;
  }
  public spawnShockwave(x: number, y: number, z: number, colorHex: number, maxScale = 2.2): void {
    const ring = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % this.rings.length;
    ring.active = true;
    ring.life = 0;
    ring.maxLife = 0.42;
    ring.maxScale = maxScale;
    ring.mesh.visible = true;
    ring.mesh.position.set(x, y + 0.04, z);
    ring.mesh.scale.setScalar(0.3);
    (ring.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    (ring.mesh.material as THREE.MeshBasicMaterial).opacity = 0.8;
  }
  public burstDust(x: number, y: number, z: number, colorHex = 0xfef3c7): void {
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2;
      this.spawn(x, y + 0.08, z, colorHex, Math.cos(a) * 0.9, 0.7, Math.sin(a) * 0.9, 0.28, 3, 0.6);
    }
  }
  public burstSparkles(x: number, y: number, z: number, colorHex = 0xfbbf24, count = 10): void {
    const n = Math.min(count, 12);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      const spd = 1.2 + i % 3 * 0.5;
      this.spawn(x, y + 0.3, z, i % 3 === 0 ? 0xffffff : colorHex, Math.cos(a) * spd, 2.2, Math.sin(a) * spd, 0.55, 7, 0.7);
    }
    this.spawnShockwave(x, y, z, colorHex, 1.8);
  }
  public burstCaptureImpact(x: number, y: number, z: number, attackerHex: number, victimHex: number): void {
    this.spawnShockwave(x, y, z, 0xfef08a, 2.6);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      const col = i % 3 === 0 ? 0xfbbf24 : i % 2 === 0 ? attackerHex : victimHex;
      this.spawn(x, y + 0.35, z, col, Math.cos(a) * 2.4, 2.8, Math.sin(a) * 2.4, 0.62, 8, 0.85);
    }
  }
  public burstGiftUnboxing(x: number, y: number, z: number): void {
    const palette = [0xfbbf24, 0xf43f5e, 0x34d399, 0x38bdf8, 0xffffff];
    this.spawnShockwave(x, y, z, 0xfde047, 2.4);
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      this.spawn(x, y + 0.45, z, palette[i % palette.length], Math.cos(a) * 2.2, 3.4, Math.sin(a) * 2.2, 0.7, 7, 0.8);
    }
    const beam = this.beams[this.beamCursor];
    this.beamCursor = (this.beamCursor + 1) % this.beams.length;
    beam.active = true;
    beam.life = 0;
    beam.mesh.visible = true;
    beam.mesh.position.set(x, y + 1.8, z);
    beam.mesh.scale.set(0.4, 0.2, 0.4);
    (beam.mesh.material as THREE.MeshBasicMaterial).opacity = 0.45;
  }
  public burstFireworks(x: number, y: number, z: number): void {
    const palette = [0xfbbf24, 0xe11d48, 0x38bdf8, 0x10b981];
    this.spawnShockwave(x, y, z, 0xfbbf24, 2.8);
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      this.spawn(x, y + 0.7, z, palette[i % palette.length], Math.cos(a) * 2.6, 3.6, Math.sin(a) * 2.6, 0.75, 6.5, 0.8);
    }
  }
  public burstFrost(x: number, y: number, z: number): void {
    this.spawnShockwave(x, y, z, 0x38bdf8, 2.2);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2;
      this.spawn(x, y + 0.4, z, i % 2 === 0 ? 0x7dd3fc : 0xe0f2fe, Math.cos(a) * 1.6, 2.2, Math.sin(a) * 1.6, 0.6, 5, 0.75);
    }
  }
  public spawnThrownGift(from: {
    x: number;
    y: number;
    z: number;
  }, to: {
    x: number;
    y: number;
    z: number;
  }, _giftId: ThrowGiftId, colorHex: number, onArrive?: () => void): void {
    const group = new THREE.Group();
    const core = new THREE.Mesh(this.tokenGeo, new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9
    }));
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
      depthWrite: false
    }));
    ring.rotation.x = Math.PI / 2.4;
    ring.scale.setScalar(0.55);
    group.add(core, ring);
    group.position.set(from.x, from.y + 1, from.z);
    this.scene.add(group);
    this.projectiles.push({
      group,
      start: new THREE.Vector3(from.x, from.y + 1, from.z),
      end: new THREE.Vector3(to.x, to.y + 0.9, to.z),
      scratch: new THREE.Vector3(),
      t: 0,
      duration: 0.7,
      colorHex,
      trailTimer: 0,
      onArrive
    });
  }
  public update(dt: number, elapsed: number): void {
    this.ambientMotes.rotation.y = elapsed * 0.03;
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const progress = p.life / p.maxLife;
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.y += p.rot * dt;
      if (p.mesh.position.y < 0.28) {
        p.mesh.position.y = 0.28;
        p.vy *= -0.3;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      p.mesh.scale.setScalar(Math.max(0.01, p.baseScale * (1 - progress * 0.7)));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - progress;
    }
    for (const ring of this.rings) {
      if (!ring.active) continue;
      ring.life += dt;
      if (ring.life >= ring.maxLife) {
        ring.active = false;
        ring.mesh.visible = false;
        continue;
      }
      const t = ring.life / ring.maxLife;
      ring.mesh.scale.setScalar(0.3 + t * ring.maxScale);
      (ring.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.75;
    }
    for (const beam of this.beams) {
      if (!beam.active) continue;
      beam.life += dt;
      if (beam.life >= beam.maxLife) {
        beam.active = false;
        beam.mesh.visible = false;
        continue;
      }
      const t = beam.life / beam.maxLife;
      const s = 0.4 + t * 1.1;
      beam.mesh.scale.set(s, 0.25 + t, s);
      (beam.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.45;
    }
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.t += dt / pr.duration;
      pr.trailTimer += dt;
      if (pr.t >= 1) {
        this.burstGiftUnboxing(pr.end.x, 0.3, pr.end.z);
        this.scene.remove(pr.group);
        pr.group.traverse(obj => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh || !mesh.material) return;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach(mat => mat.dispose());
        });
        pr.onArrive?.();
        this.projectiles.splice(i, 1);
        continue;
      }
      pr.scratch.lerpVectors(pr.start, pr.end, pr.t);
      pr.scratch.y += Math.sin(pr.t * Math.PI) * 3.6;
      pr.group.position.copy(pr.scratch);
      pr.group.rotation.y += dt * 6;
      if (pr.trailTimer > 0.05) {
        pr.trailTimer = 0;
        this.spawn(pr.scratch.x, pr.scratch.y, pr.scratch.z, pr.colorHex, 0, 0.3, 0, 0.28, 1, 0.45);
      }
    }
  }
  public dispose(): void {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    for (const ring of this.rings) {
      this.scene.remove(ring.mesh);
      (ring.mesh.material as THREE.Material).dispose();
    }
    for (const beam of this.beams) {
      this.scene.remove(beam.mesh);
      (beam.mesh.material as THREE.Material).dispose();
    }
    for (const pr of this.projectiles) this.scene.remove(pr.group);
    this.scene.remove(this.ambientMotes);
    this.ambientMotes.geometry.dispose();
    (this.ambientMotes.material as THREE.Material).dispose();
    this.boxGeo.dispose();
    this.octGeo.dispose();
    this.sphereGeo.dispose();
    this.ringGeo.dispose();
    this.beamGeo.dispose();
    this.tokenGeo.dispose();
  }
}
