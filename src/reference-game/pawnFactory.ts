import * as THREE from 'three';
import { GiftTier, PLAYER_META, PawnSkinId, PlayerColor } from './types';
export interface PawnMeshBundle {
  root: THREE.Group;
  visualGroup: THREE.Group;
  shadowDisc: THREE.Mesh;
  selectRing: THREE.Mesh;
  selectBeacon: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  orbitRing?: THREE.Mesh;
  badgeSprite: THREE.Sprite;
  hitMesh: THREE.Mesh;
}
let sharedLatheGeo: THREE.LatheGeometry | null = null;
let sharedShadowTexture: THREE.CanvasTexture | null = null;
function getPawnLatheGeometry(): THREE.LatheGeometry {
  if (sharedLatheGeo) return sharedLatheGeo;
  const points: THREE.Vector2[] = [new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.32, 0.0), new THREE.Vector2(0.34, 0.05), new THREE.Vector2(0.31, 0.11), new THREE.Vector2(0.26, 0.15), new THREE.Vector2(0.24, 0.24), new THREE.Vector2(0.18, 0.36), new THREE.Vector2(0.13, 0.50), new THREE.Vector2(0.16, 0.60), new THREE.Vector2(0.21, 0.66), new THREE.Vector2(0.14, 0.72), new THREE.Vector2(0.10, 0.78), new THREE.Vector2(0.0, 0.80)];
  sharedLatheGeo = new THREE.LatheGeometry(points, 18);
  sharedLatheGeo.computeVertexNormals();
  return sharedLatheGeo;
}
function getSoftShadowTexture(): THREE.CanvasTexture {
  if (sharedShadowTexture) return sharedShadowTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(6, 10, 18, 0.62)');
  grad.addColorStop(0.55, 'rgba(6, 10, 18, 0.28)');
  grad.addColorStop(1, 'rgba(6, 10, 18, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  sharedShadowTexture = new THREE.CanvasTexture(canvas);
  return sharedShadowTexture;
}
function createNumberBadgeSprite(num: number): THREE.Sprite {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size * 0.35, size * 0.3, 8, size / 2, size / 2, size * 0.45);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(0.55, '#f59e0b');
  grad.addColorStop(1, '#b45309');
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fillStyle = '#1e1b4b';
  ctx.font = '900 62px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), size / 2, size / 2 + 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.52, 0.52, 1);
  sprite.position.set(0, 1.56, 0);
  sprite.visible = false;
  sprite.renderOrder = 20;
  return sprite;
}
export function createSculptedPawn(pawnId: string, color: PlayerColor, slotIndex: number, skin: PawnSkinId): PawnMeshBundle {
  const meta = PLAYER_META[color];
  const root = new THREE.Group();
  const visualGroup = new THREE.Group();
  root.add(visualGroup);
  const factionColor = new THREE.Color(meta.hex);
  const darkFaction = new THREE.Color(meta.darkHex);
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf7c948,
    metalness: 0.88,
    roughness: 0.2,
    emissive: 0x3b2404,
    emissiveIntensity: 0.2
  });
  let bodyMat: THREE.Material;
  let headMat: THREE.Material;
  let trimMat: THREE.Material = goldMat;
  if (skin === 'crystal_gem') {
    bodyMat = new THREE.MeshStandardMaterial({
      color: factionColor,
      emissive: factionColor,
      emissiveIntensity: 0.22,
      roughness: 0.08,
      metalness: 0.1
    });
    headMat = new THREE.MeshStandardMaterial({
      color: factionColor.clone().lerp(new THREE.Color(0xffffff), 0.3),
      emissive: factionColor,
      emissiveIntensity: 0.45,
      roughness: 0.06,
      metalness: 0.15,
      flatShading: true
    });
    trimMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.92,
      roughness: 0.12
    });
  } else if (skin === 'imperial_gold') {
    bodyMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0x5c3404,
      emissiveIntensity: 0.24,
      metalness: 0.9,
      roughness: 0.16
    });
    headMat = new THREE.MeshStandardMaterial({
      color: factionColor,
      emissive: darkFaction,
      emissiveIntensity: 0.22,
      metalness: 0.25,
      roughness: 0.14
    });
    trimMat = new THREE.MeshStandardMaterial({
      color: factionColor,
      metalness: 0.55,
      roughness: 0.22
    });
  } else if (skin === 'neon_galaxy') {
    bodyMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      emissive: darkFaction,
      emissiveIntensity: 0.35,
      metalness: 0.75,
      roughness: 0.18
    });
    headMat = new THREE.MeshStandardMaterial({
      color: factionColor.clone().lerp(new THREE.Color(0xffffff), 0.25),
      emissive: factionColor,
      emissiveIntensity: 0.85,
      roughness: 0.15,
      metalness: 0.2
    });
    trimMat = new THREE.MeshStandardMaterial({
      color: factionColor,
      emissive: factionColor,
      emissiveIntensity: 0.95,
      roughness: 0.15,
      metalness: 0.3
    });
  } else if (skin === 'ottoman_emerald') {
    bodyMat = new THREE.MeshStandardMaterial({
      color: factionColor,
      emissive: darkFaction,
      emissiveIntensity: 0.18,
      metalness: 0.22,
      roughness: 0.12
    });
    headMat = new THREE.MeshStandardMaterial({
      color: factionColor.clone().lerp(new THREE.Color(0xfef3c7), 0.16),
      emissive: darkFaction,
      emissiveIntensity: 0.2,
      metalness: 0.18,
      roughness: 0.12
    });
    trimMat = goldMat;
  } else {
    bodyMat = new THREE.MeshStandardMaterial({
      color: factionColor,
      emissive: darkFaction,
      emissiveIntensity: 0.14,
      metalness: 0.14,
      roughness: 0.16
    });
    headMat = bodyMat;
    trimMat = goldMat;
  }
  const bodyMesh = new THREE.Mesh(getPawnLatheGeometry(), bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  visualGroup.add(bodyMesh);
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 12, 28), trimMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.045;
  baseRing.castShadow = true;
  visualGroup.add(baseRing);
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.028, 12, 24), trimMat);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.y = 0.66;
  visualGroup.add(collarRing);
  if (skin === 'imperial_gold' || skin === 'ottoman_emerald') {
    const midBand = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.032, 10, 24), trimMat);
    midBand.rotation.x = Math.PI / 2;
    midBand.position.y = 0.24;
    visualGroup.add(midBand);
  }
  if (skin === 'crystal_gem') {
    const crystalHead = new THREE.Mesh(new THREE.OctahedronGeometry(0.23, 0), headMat);
    crystalHead.position.y = 0.96;
    crystalHead.scale.set(1, 1.28, 1);
    crystalHead.castShadow = true;
    visualGroup.add(crystalHead);
    const gemTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), trimMat);
    gemTip.position.y = 1.29;
    visualGroup.add(gemTip);
  } else {
    const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.205, 24, 20), headMat);
    headSphere.position.y = 0.93;
    headSphere.castShadow = true;
    visualGroup.add(headSphere);
    const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.095, 0.11, 8, 1, false), goldMat);
    crownBase.position.y = 1.15;
    crownBase.castShadow = true;
    visualGroup.add(crownBase);
    const finialGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), new THREE.MeshStandardMaterial({
      color: factionColor.clone().lerp(new THREE.Color(0xffffff), 0.35),
      emissive: factionColor,
      emissiveIntensity: 0.65,
      roughness: 0.1,
      metalness: 0.3
    }));
    finialGem.position.y = 1.26;
    visualGroup.add(finialGem);
  }
  let orbitRing: THREE.Mesh | undefined;
  if (skin === 'neon_galaxy') {
    orbitRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.02, 10, 32), new THREE.MeshStandardMaterial({
      color: factionColor,
      emissive: factionColor,
      emissiveIntensity: 1.2,
      roughness: 0.1
    }));
    orbitRing.position.y = 0.62;
    orbitRing.rotation.x = Math.PI * 0.38;
    visualGroup.add(orbitRing);
  }
  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({
    map: getSoftShadowTexture(),
    transparent: true,
    depthWrite: false
  }));
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.012;
  root.add(shadowDisc);
  const selectRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.49, 32), new THREE.MeshBasicMaterial({
    color: 0xfde047,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
    depthWrite: false
  }));
  selectRing.rotation.x = -Math.PI / 2;
  selectRing.position.y = 0.025;
  selectRing.visible = false;
  root.add(selectRing);
  const selectBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.05, 24, 1, true), new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false
  }));
  selectBeacon.position.y = 0.54;
  selectBeacon.visible = false;
  root.add(selectBeacon);
  const shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.64, 1), new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.32,
    wireframe: false,
    roughness: 0.1,
    metalness: 0.2,
    depthWrite: false
  }));
  shieldMesh.position.y = 0.62;
  shieldMesh.visible = false;
  visualGroup.add(shieldMesh);
  const badgeSprite = createNumberBadgeSprite(slotIndex + 1);
  root.add(badgeSprite);
  const hitMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.38, 12), new THREE.MeshBasicMaterial({
    visible: false
  }));
  hitMesh.position.y = 0.68;
  hitMesh.userData = {
    pawnId
  };
  root.add(hitMesh);
  return {
    root,
    visualGroup,
    shadowDisc,
    selectRing,
    selectBeacon,
    shieldMesh,
    orbitRing,
    badgeSprite,
    hitMesh
  };
}
export interface GiftBoxMeshBundle {
  root: THREE.Group;
  boxGroup: THREE.Group;
  haloRing: THREE.Mesh;
  tier: GiftTier;
}
const GIFT_TIER_STYLES: Record<GiftTier, {
  boxColor: number;
  ribbonColor: number;
  glowColor: number;
}> = {
  emerald: {
    boxColor: 0x059669,
    ribbonColor: 0xfbbf24,
    glowColor: 0x34d399
  },
  sapphire: {
    boxColor: 0x2563eb,
    ribbonColor: 0xfef08a,
    glowColor: 0x60a5fa
  },
  gold: {
    boxColor: 0xf59e0b,
    ribbonColor: 0xe11d48,
    glowColor: 0xfde047
  },
  legendary: {
    boxColor: 0x9333ea,
    ribbonColor: 0xfde047,
    glowColor: 0xf472b6
  }
};
export function createGiftBoxMesh(tier: GiftTier): GiftBoxMeshBundle {
  const style = GIFT_TIER_STYLES[tier];
  const root = new THREE.Group();
  const boxGroup = new THREE.Group();
  root.add(boxGroup);
  const boxMat = new THREE.MeshStandardMaterial({
    color: style.boxColor,
    emissive: style.boxColor,
    emissiveIntensity: 0.22,
    roughness: 0.18,
    metalness: 0.25
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: style.ribbonColor,
    emissive: style.ribbonColor,
    emissiveIntensity: 0.32,
    metalness: 0.78,
    roughness: 0.22
  });
  const baseCube = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.56), boxMat);
  baseCube.position.y = 0.24;
  baseCube.castShadow = true;
  boxGroup.add(baseCube);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.62), boxMat);
  lid.position.y = 0.49;
  lid.castShadow = true;
  boxGroup.add(lid);
  const rib1 = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.54, 0.12), ribbonMat);
  rib1.position.y = 0.3;
  boxGroup.add(rib1);
  const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.54, 0.64), ribbonMat);
  rib2.position.y = 0.3;
  boxGroup.add(rib2);
  for (let i = 0; i < 4; i++) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 10, 18), ribbonMat);
    const angle = i / 4 * Math.PI * 2 + Math.PI * 0.25;
    loop.position.set(Math.cos(angle) * 0.09, 0.62, Math.sin(angle) * 0.09);
    loop.rotation.y = -angle;
    loop.rotation.x = Math.PI * 0.22;
    boxGroup.add(loop);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), ribbonMat);
  knot.position.y = 0.6;
  boxGroup.add(knot);
  const haloRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.46, 28), new THREE.MeshBasicMaterial({
    color: style.glowColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
    depthWrite: false
  }));
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = 0.025;
  root.add(haloRing);
  return {
    root,
    boxGroup,
    haloRing,
    tier
  };
}
function createDiceFaceTexture(value: number, golden: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const bg = ctx.createRadialGradient(size * 0.32, size * 0.28, 12, size / 2, size / 2, size * 0.72);
  if (golden) {
    bg.addColorStop(0, '#fef9c3');
    bg.addColorStop(0.55, '#fbbf24');
    bg.addColorStop(1, '#b45309');
  } else {
    bg.addColorStop(0, '#fffdf7');
    bg.addColorStop(0.68, '#f5efe2');
    bg.addColorStop(1, '#dfd2b8');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = golden ? 'rgba(255, 251, 235, 0.65)' : 'rgba(180, 145, 92, 0.38)';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, size - 28, size - 28);
  const pipPositions: Record<number, [number, number][]> = {
    1: [[0.5, 0.5]],
    2: [[0.27, 0.27], [0.73, 0.73]],
    3: [[0.26, 0.26], [0.5, 0.5], [0.74, 0.74]],
    4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
    5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
    6: [[0.29, 0.24], [0.71, 0.24], [0.29, 0.5], [0.71, 0.5], [0.29, 0.76], [0.71, 0.76]]
  };
  const isRedPip = value === 1 || value === 6;
  const radius = value === 1 ? 30 : 21;
  for (const [px, py] of pipPositions[value]) {
    const cx = px * size;
    const cy = py * size;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, radius + 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
    const pipGrad = ctx.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, radius);
    if (isRedPip) {
      pipGrad.addColorStop(0, '#fb7185');
      pipGrad.addColorStop(0.45, '#be123c');
      pipGrad.addColorStop(1, '#881337');
    } else {
      pipGrad.addColorStop(0, '#475569');
      pipGrad.addColorStop(0.5, '#1e293b');
      pipGrad.addColorStop(1, '#090d16');
    }
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = pipGrad;
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export interface DiceMeshBundle {
  root: THREE.Group;
  cube: THREE.Mesh;
  auraRing: THREE.Mesh;
  standardMaterials: THREE.MeshStandardMaterial[];
  goldenMaterials: THREE.MeshStandardMaterial[];
}
const DICE_FACE_ORDER = [3, 4, 1, 6, 2, 5];
export const DICE_VALUE_EULER: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  6: [Math.PI, 0, 0],
  2: [-Math.PI / 2, 0, 0],
  5: [Math.PI / 2, 0, 0],
  3: [0, 0, Math.PI / 2],
  4: [0, 0, -Math.PI / 2]
};
export function createDiceMesh(): DiceMeshBundle {
  const root = new THREE.Group();
  const standardMaterials = DICE_FACE_ORDER.map(val => new THREE.MeshStandardMaterial({
    map: createDiceFaceTexture(val, false),
    roughness: 0.22,
    metalness: 0.05
  }));
  const goldenMaterials = DICE_FACE_ORDER.map(val => new THREE.MeshStandardMaterial({
    map: createDiceFaceTexture(val, true),
    roughness: 0.16,
    metalness: 0.55,
    emissive: 0x78350f,
    emissiveIntensity: 0.28
  }));
  const cube = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.12, 1.12), standardMaterials);
  cube.castShadow = true;
  cube.receiveShadow = true;
  cube.userData = {
    isDice: true
  };
  root.add(cube);
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.02, 32), new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.7,
    depthWrite: false
  }));
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = -0.54;
  root.add(auraRing);
  return {
    root,
    cube,
    auraRing,
    standardMaterials,
    goldenMaterials
  };
}
