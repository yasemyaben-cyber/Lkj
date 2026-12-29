import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BOARD_TOP_Y, HOME_COLUMN_COORDS, PLAYER_CORNER_GRID, SAFE_TRACK_INDICES, STAR_ONLY_INDICES, TRACK_COORDS, YARD_SLOT_GRID, getPawnRestTransform, getProgressWorldCenter, getTrackIndex, gridToWorld } from './boardData';
import { VfxManager } from './particles';
import { DICE_VALUE_EULER, DiceMeshBundle, GiftBoxMeshBundle, PawnMeshBundle, createDiceMesh, createSculptedPawn } from './pawnFactory';
import { sound } from './sound';
import { loadProfile, recordHighScore, saveProfile } from './storage';
import { BoardGiftState, BotDifficulty, COLOR_ORDER, CameraPreset, FloatingScorePopup, GamePhase, GiftBannerEvent, GiftPowerUpId, MarkId, HudSnapshot, LegalMoveOption, PLAYER_META, POWER_UP_CATALOG, PawnSkinId, PawnState, PersistentProfile, PlayerColor, PlayerHudState, THROW_GIFTS, ThrowGiftId, TurnSubPhase } from './types';
interface HopStep {
  from: THREE.Vector3;
  to: THREE.Vector3;
  targetProgress: number;
}
interface ActivePawnAnimation {
  pawnId: string;
  steps: HopStep[];
  stepIndex: number;
  stepElapsed: number;
  stepDuration: number;
  isTurbo: boolean;
  onComplete: () => void;
}
interface EjectAnimation {
  pawnId: string;
  start: THREE.Vector3;
  end: THREE.Vector3;
  t: number;
  duration: number;
}
interface DiceRollAnim {
  elapsed: number;
  duration: number;
  targetValue: number;
  finalYaw: number;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  onLand: () => void;
}
const BOT_CAPTURE_LINES = ['Yakalandın.', 'Eve dönüş zamanı.', 'Güzel hamleydi.', 'Sıra bende.'];
const BOT_CAPTURED_LINES = ['İntikamım acı olacak.', 'Tam da yaklaşıyordum.', 'Şanslısın bu sefer.', 'Bekle beni, geliyorum.'];
const BOT_GIFT_LINES = ['Hediye bende.', 'Süper ödül.', 'Şansım açıldı.'];
const BOT_HOME_LINES = ['Biri daha evde.', 'Zafere bir adım daha.', 'Durdurulamıyorum.'];
export class LudoEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: HudSnapshot) => void;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private vfx: VfxManager;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private rafId: number | null = null;
  public ready: Promise<void> = Promise.resolve();
  private disposed = false;
  private sceneReady = false;
  private viewportWidth = 0;
  private viewportHeight = 0;
  private lastDrawTime = 0;
  private performanceTime = 0;
  private performanceFrames = 0;
  private cameraSnap = false;
  private lastFrameTime = 0;
  private elapsed = 0;
  private hitStopTimer = 0;
  private cameraTrauma = 0;
  private fireworksTimer = 0;
  private centerCrystal: THREE.Mesh | null = null;
  private turnGlowRing: THREE.Mesh | null = null;
  private diceBundle: DiceMeshBundle;
  private pawnMeshes = new Map<string, PawnMeshBundle>();
  private giftMeshes = new Map<string, GiftBoxMeshBundle>();
  private previewGroup = new THREE.Group();
  private previewTargetRing: THREE.Mesh;
  private activeMoveAnim: ActivePawnAnimation | null = null;
  private ejectAnims: EjectAnimation[] = [];
  private diceAnim: DiceRollAnim | null = null;
  private botTimer: number | null = null;
  private autoMoveTimer: number | null = null;
  private giftBannerTimer: number | null = null;
  private speechTimers = new Map<PlayerColor, number>();
  private cameraPreset: CameraPreset = 'royal';
  private camPosCurrent = new THREE.Vector3(0, 14, 15);
  private camLookCurrent = new THREE.Vector3(0, 0, 0);
  private camDesired = new THREE.Vector3();
  private camDesiredLook = new THREE.Vector3();
  private scratch = new THREE.Vector3();
  private turnTint = new THREE.Color(0xe11d48);
  private phase: GamePhase = 'menu';
  private subPhase: TurnSubPhase = 'waiting_roll';
  private botCount = 3;
  private difficulty: BotDifficulty = 'normal';
  private autoMoveSingle = false;
  private activeColors: PlayerColor[] = ['red', 'blue', 'yellow', 'green'];
  private currentTurnColor: PlayerColor = 'red';
  private diceValue = 6;
  private effectiveDiceSteps = 6;
  private bonusRollPending = false;
  private pendingTurnAdvance = false;
  private consecutiveSixes = 0;
  private turnsWithoutSix: Record<PlayerColor, number> = {
    red: 0,
    blue: 0,
    yellow: 0,
    green: 0
  };
  private pawns: PawnState[] = [];
  private boardGifts: BoardGiftState[] = [];
  private legalMoves: LegalMoveOption[] = [];
  private selectedMoveIndex = 0;
  private hoveredPawnId: string | null = null;
  private playersHud = new Map<PlayerColor, PlayerHudState>();
  private comboCount = 0;
  private inventory: Record<GiftPowerUpId, number> = {
    golden_dice: 1,
    shield: 1,
    turbo: 0,
    freeze: 0
  };
  private armedGoldenDice = false;
  private armedTurbo = false;
  private giftBanner: GiftBannerEvent | null = null;
  private floatingPopups: FloatingScorePopup[] = [];
  private nextEventId = 1;
  private profile: PersistentProfile;
  private matchTurns = 0;
  private humanRank: number | null = null;
  private isNewHighScore = false;
  private earnedCoins = 0;
  private orbitAzimuth = 0;
  private orbitPolar = 0.67;
  private orbitZoom = 1;
  private goalAzimuth = 0;
  private goalPolar = 0.67;
  private goalZoom = 1;
  private orbitIdle = 0;
  private diceVisualScale = 1;
  private pinchStartDistance = 0;
  private pinchStartZoom = 1;
  private dragMoved = 0;
  private activePointers = new Map<number, {
    x: number;
    y: number;
  }>();
  private dragLast = {
    x: 0,
    y: 0
  };
  private resizeObserver: ResizeObserver;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundWheel: (e: WheelEvent) => void;
  constructor(container: HTMLElement, onSnapshot: (snap: HudSnapshot) => void, networkOptions?: {
    actions: any;
    state: any;
  }) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.profile = loadProfile();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b161d);
    this.scene.fog = new THREE.FogExp2(0x0b161d, 0.008);
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    this.camera.position.set(0, 14, 15);
    this.camera.lookAt(0, 0, 0);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    const dprCap = width < 900 ? 1.15 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.domElement.style.cursor = 'grab';
    container.appendChild(this.renderer.domElement);
    this.setupLighting();
    this.buildBoard();
    this.vfx = new VfxManager(this.scene);
    this.diceBundle = createDiceMesh();
    this.diceBundle.root.position.set(0, BOARD_TOP_Y + 0.92, 0);
    this.scene.add(this.diceBundle.root);
    this.scene.add(this.previewGroup);
    this.previewTargetRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.48, 32), new THREE.MeshBasicMaterial({
      color: 0xfde047,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    }));
    this.previewTargetRing.rotation.x = -Math.PI / 2;
    this.previewTargetRing.visible = false;
    this.scene.add(this.previewTargetRing);
    if (!networkOptions) this.initMatchState(false);
    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundPointerUp = this.handlePointerUp.bind(this);
    this.boundWheel = this.handleWheel.bind(this);
    this.renderer.domElement.addEventListener('pointerdown', this.boundPointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    window.addEventListener('pointercancel', this.boundPointerUp);
    this.renderer.domElement.addEventListener('wheel', this.boundWheel, {
      passive: false
    });
    this.renderer.domElement.addEventListener('contextmenu', event => event.preventDefault());
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.handleResize();
    if (networkOptions) {
      this.connectNetwork(networkOptions.actions);
      this.receiveNetwork(networkOptions.state);
      this.cameraSnap = true;
      this.updateCamera(1);
      this.renderer.domElement.style.visibility = 'hidden';
      this.ready = this.renderer.compileAsync(this.scene, this.camera).catch(() => {}).then(() => {
        if (this.disposed) return;
        this.cameraSnap = true;
        this.updateCamera(1);
        this.renderer.render(this.scene, this.camera);
        this.sceneReady = true;
        this.renderer.domElement.style.visibility = 'visible';
        this.lastFrameTime = performance.now();
        this.lastDrawTime = 0;
        this.loop(this.lastFrameTime);
      });
    } else {
      this.lastFrameTime = performance.now();
      this.loop(this.lastFrameTime);
      this.emitSnapshot();
    }
  }
  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0xfff6e5, 0x162936, 1.15);
    this.scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff3dc, 1.35);
    keyLight.position.set(9.5, 19, 10.5);
    keyLight.castShadow = false;
    this.scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.55);
    rimLight.position.set(-12, 10, -11);
    this.scene.add(rimLight);
  }
  private buildBoard(): void {
    const boardGroup = new THREE.Group();
    this.scene.add(boardGroup);
    const tableMat = new THREE.MeshStandardMaterial({
      color: 0x0f1f26,
      roughness: 0.72,
      metalness: 0.15
    });
    const tablePlane = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 0.4, 48), tableMat);
    tablePlane.position.y = -0.46;
    tablePlane.receiveShadow = true;
    boardGroup.add(tablePlane);
    const tableRing = new THREE.Mesh(new THREE.RingGeometry(11.6, 11.78, 64), new THREE.MeshStandardMaterial({
      color: 0xd4a348,
      metalness: 0.8,
      roughness: 0.3,
      side: THREE.DoubleSide
    }));
    tableRing.rotation.x = -Math.PI / 2;
    tableRing.position.y = -0.255;
    boardGroup.add(tableRing);
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d')!;
    const sgrad = sctx.createRadialGradient(64, 64, 12, 64, 64, 62);
    sgrad.addColorStop(0, 'rgba(0,0,0,0.55)');
    sgrad.addColorStop(0.7, 'rgba(0,0,0,0.22)');
    sgrad.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = sgrad;
    sctx.fillRect(0, 0, 128, 128);
    const boardShadow = new THREE.Mesh(new THREE.PlaneGeometry(21, 21), new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(shadowCanvas),
      transparent: true,
      depthWrite: false
    }));
    boardShadow.rotation.x = -Math.PI / 2;
    boardShadow.position.y = -0.27;
    boardGroup.add(boardShadow);
    const walnutMat = new THREE.MeshStandardMaterial({
      color: 0x2c1b12,
      roughness: 0.38,
      metalness: 0.08
    });
    const frameBase = new THREE.Mesh(new THREE.BoxGeometry(16.25, 0.48, 16.25), walnutMat);
    frameBase.position.y = -0.02;
    frameBase.castShadow = true;
    frameBase.receiveShadow = true;
    boardGroup.add(frameBase);
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe6b84c,
      metalness: 0.85,
      roughness: 0.22
    });
    const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(15.32, 0.08, 15.32), brassMat);
    brassTrim.position.y = 0.2;
    boardGroup.add(brassTrim);
    const bracketOffsets = [[-7.92, -7.92], [7.92, -7.92], [-7.92, 7.92], [7.92, 7.92]];
    for (const [bx, bz] of bracketOffsets) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.54, 0.65), brassMat);
      cap.position.set(bx, 0.0, bz);
      cap.castShadow = true;
      boardGroup.add(cap);
    }
    const bedMesh = new THREE.Mesh(new THREE.BoxGeometry(15.05, 0.08, 15.05), new THREE.MeshStandardMaterial({
      color: 0x1e130d,
      roughness: 0.5
    }));
    bedMesh.position.y = 0.205;
    bedMesh.receiveShadow = true;
    boardGroup.add(bedMesh);
    const yardConfigs: {
      color: PlayerColor;
      cx: number;
      cz: number;
    }[] = [{
      color: 'red',
      cx: 2.5,
      cz: 11.5
    }, {
      color: 'blue',
      cx: 2.5,
      cz: 2.5
    }, {
      color: 'yellow',
      cx: 11.5,
      cz: 2.5
    }, {
      color: 'green',
      cx: 11.5,
      cz: 11.5
    }];
    for (const y of yardConfigs) {
      const meta = PLAYER_META[y.color];
      const world = gridToWorld(y.cx, y.cz);
      const yardBlock = new THREE.Mesh(new THREE.BoxGeometry(5.86, 0.14, 5.86), new THREE.MeshStandardMaterial({
        color: meta.hex,
        roughness: 0.26,
        metalness: 0.12
      }));
      yardBlock.position.set(world.x, 0.24, world.z);
      yardBlock.receiveShadow = true;
      boardGroup.add(yardBlock);
      const innerPad = new THREE.Mesh(new THREE.BoxGeometry(4.26, 0.06, 4.26), new THREE.MeshStandardMaterial({
        color: 0xfbf5e8,
        roughness: 0.42,
        metalness: 0.05
      }));
      innerPad.position.set(world.x, 0.305, world.z);
      innerPad.receiveShadow = true;
      boardGroup.add(innerPad);
      const innerGold = new THREE.Mesh(new THREE.BoxGeometry(4.42, 0.04, 4.42), brassMat);
      innerGold.position.set(world.x, 0.295, world.z);
      boardGroup.add(innerGold);
      for (const [sgx, sgz] of YARD_SLOT_GRID[y.color]) {
        const sp = gridToWorld(sgx, sgz);
        const padRing = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.5, 0.05, 24), brassMat);
        padRing.position.set(sp.x, 0.32, sp.z);
        boardGroup.add(padRing);
        const padCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.4, 0.06, 24), new THREE.MeshStandardMaterial({
          color: meta.hex,
          roughness: 0.25,
          metalness: 0.15
        }));
        padCenter.position.set(sp.x, 0.325, sp.z);
        padCenter.receiveShadow = true;
        boardGroup.add(padCenter);
      }
    }
    const createStarMesh = (colorHex: number, radius = 0.28): THREE.Mesh => {
      const shape = new THREE.Shape();
      const spikes = 5;
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? radius : radius * 0.44;
        const a = i / (spikes * 2) * Math.PI * 2 - Math.PI / 2;
        if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.03,
        bevelEnabled: false
      });
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        metalness: 0.72,
        roughness: 0.22,
        emissive: colorHex,
        emissiveIntensity: 0.2
      });
      return new THREE.Mesh(geo, mat);
    };
    const ivoryTileMat = new THREE.MeshStandardMaterial({
      color: 0xf7efe0,
      roughness: 0.38,
      metalness: 0.04
    });
    const safeIvoryMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.32,
      metalness: 0.08
    });
    const tileGeo = new THREE.BoxGeometry(0.92, 0.09, 0.92);
    const startColorByIndex: Record<number, PlayerColor> = {
      0: 'red',
      13: 'blue',
      26: 'yellow',
      39: 'green'
    };
    TRACK_COORDS.forEach(([gx, gz], idx) => {
      const wp = gridToWorld(gx, gz);
      const startColor = startColorByIndex[idx];
      let mat: THREE.Material = ivoryTileMat;
      if (startColor) {
        mat = new THREE.MeshStandardMaterial({
          color: PLAYER_META[startColor].hex,
          roughness: 0.24,
          metalness: 0.1
        });
      } else if (STAR_ONLY_INDICES.has(idx)) {
        mat = safeIvoryMat;
      }
      const tile = new THREE.Mesh(tileGeo, mat);
      tile.position.set(wp.x, 0.21, wp.z);
      tile.receiveShadow = true;
      tile.userData = {
        trackIndex: idx
      };
      boardGroup.add(tile);
      if (startColor) {
        const star = createStarMesh(0xfffbeb, 0.24);
        star.position.set(wp.x, 0.252, wp.z);
        boardGroup.add(star);
      } else if (STAR_ONLY_INDICES.has(idx)) {
        const star = createStarMesh(0xf59e0b, 0.29);
        star.position.set(wp.x, 0.252, wp.z);
        boardGroup.add(star);
      }
    });
    for (const color of COLOR_ORDER) {
      const colMat = new THREE.MeshStandardMaterial({
        color: PLAYER_META[color].hex,
        roughness: 0.24,
        metalness: 0.14
      });
      HOME_COLUMN_COORDS[color].forEach(([gx, gz], stepIdx) => {
        const wp = gridToWorld(gx, gz);
        const tile = new THREE.Mesh(tileGeo, colMat);
        tile.position.set(wp.x, 0.225, wp.z);
        tile.receiveShadow = true;
        tile.userData = {
          homeColumnColor: color,
          homeStep: 51 + stepIdx
        };
        boardGroup.add(tile);
        const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16), brassMat);
        dot.position.set(wp.x, 0.272, wp.z);
        boardGroup.add(dot);
      });
    }
    const shrineBase = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.16, 2.96), brassMat);
    shrineBase.position.set(0, 0.22, 0);
    shrineBase.receiveShadow = true;
    boardGroup.add(shrineBase);
    const triDefs: {
      color: PlayerColor;
      pts: [number, number][];
    }[] = [{
      color: 'red',
      pts: [[-1.42, 1.42], [1.42, 1.42], [0, 0]]
    }, {
      color: 'blue',
      pts: [[-1.42, -1.42], [-1.42, 1.42], [0, 0]]
    }, {
      color: 'yellow',
      pts: [[1.42, -1.42], [-1.42, -1.42], [0, 0]]
    }, {
      color: 'green',
      pts: [[1.42, 1.42], [1.42, -1.42], [0, 0]]
    }];
    for (const td of triDefs) {
      const shape = new THREE.Shape();
      shape.moveTo(td.pts[0][0], -td.pts[0][1]);
      shape.lineTo(td.pts[1][0], -td.pts[1][1]);
      shape.lineTo(td.pts[2][0], -td.pts[2][1]);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.08,
        bevelEnabled: false
      });
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: PLAYER_META[td.color].hex,
        roughness: 0.2,
        metalness: 0.18
      }));
      mesh.position.y = 0.28;
      mesh.receiveShadow = true;
      boardGroup.add(mesh);
    }
    const entryArrows: {
      gx: number;
      gz: number;
      color: PlayerColor;
      rotY: number;
    }[] = [{
      gx: 7,
      gz: 14,
      color: 'red',
      rotY: 0
    }, {
      gx: 0,
      gz: 7,
      color: 'blue',
      rotY: -Math.PI / 2
    }, {
      gx: 7,
      gz: 0,
      color: 'yellow',
      rotY: Math.PI
    }, {
      gx: 14,
      gz: 7,
      color: 'green',
      rotY: Math.PI / 2
    }];
    for (const ea of entryArrows) {
      const wp = gridToWorld(ea.gx, ea.gz);
      const triShape = new THREE.Shape();
      triShape.moveTo(0, 0.24);
      triShape.lineTo(-0.2, -0.16);
      triShape.lineTo(0.2, -0.16);
      triShape.closePath();
      const arrowGeo = new THREE.ExtrudeGeometry(triShape, {
        depth: 0.025,
        bevelEnabled: false
      });
      arrowGeo.rotateX(-Math.PI / 2);
      const arrowMesh = new THREE.Mesh(arrowGeo, new THREE.MeshStandardMaterial({
        color: PLAYER_META[ea.color].hex,
        emissive: PLAYER_META[ea.color].hex,
        emissiveIntensity: 0.35,
        roughness: 0.25
      }));
      arrowMesh.position.set(wp.x, 0.258, wp.z);
      arrowMesh.rotation.y = ea.rotY;
      boardGroup.add(arrowMesh);
    }
    const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.12, 32), brassMat);
    medallion.position.set(0, 0.36, 0);
    medallion.receiveShadow = true;
    boardGroup.add(medallion);
    const turnRing = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.04, 36), new THREE.MeshBasicMaterial({
      color: PLAYER_META.red.hex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    }));
    turnRing.rotation.x = -Math.PI / 2;
    turnRing.position.set(0, 0.37, 0);
    boardGroup.add(turnRing);
    this.turnGlowRing = turnRing;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      roughness: 0.08,
      metalness: 0.25
    }));
    crystal.position.set(0, 0.84, 0);
    crystal.scale.set(0.9, 1.35, 0.9);
    boardGroup.add(crystal);
    this.centerCrystal = crystal;
    this.batchStaticBoard(boardGroup, new Set<THREE.Object3D>([crystal, turnRing]));
  }
  private batchStaticBoard(group: THREE.Group, keep: Set<THREE.Object3D>): void {
    group.updateMatrixWorld(true);
    const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const originals: THREE.Mesh[] = [];
    for (const child of [...group.children]) {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || keep.has(mesh)) continue;
      if (Array.isArray(mesh.material)) continue;
      if (!mesh.material || (mesh.material as THREE.Material).transparent) continue;
      let geo = mesh.geometry.clone();
      geo.applyMatrix4(mesh.matrixWorld);
      geo = geo.index ? geo.toNonIndexed() : geo;
      const list = buckets.get(mesh.material as THREE.Material) ?? [];
      list.push(geo);
      buckets.set(mesh.material as THREE.Material, list);
      originals.push(mesh);
    }
    if (originals.length === 0) return;
    for (const mesh of originals) {
      group.remove(mesh);
      mesh.geometry.dispose();
    }
    for (const [material, geometries] of buckets) {
      if (geometries.length === 0) continue;
      const merged = mergeGeometries(geometries, false);
      geometries.forEach(geo => geo.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, material);
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
  }
  public setMatchOptions(botCount: number, difficulty: BotDifficulty): void {
    this.botCount = Math.max(1, Math.min(3, botCount));
    this.difficulty = difficulty;
    if (this.phase === 'menu') {
      this.initMatchState(false);
    }
    this.emitSnapshot();
  }
  private network: any = null;
  private networkPending: any = null;
  private networkState: any = null;
  private networkColors: PlayerColor[] = ['blue', 'yellow', 'green', 'red'];
  private networkRoll = -1;
  public connectNetwork(actions: any): void {
    this.clearTimers();
    this.network = actions;
    this.phase = 'playing';
    this.profile.selectedSkin = 'royal_marble';
    this.activeMoveAnim = null;
    this.ejectAnims = [];
    this.diceAnim = null;
    this.clearPreview();
    this.cameraTrauma = 0;
    this.hitStopTimer = 0;
    this.cameraSnap = true;
    this.pawns = [];
    this.rebuildAllPawnMeshes();
    this.spawnInitialGifts();
    this.applyCameraPreset();
  }
  private networkPosition(color: PlayerColor, progress: number, slot: number): THREE.Vector3 {
    if (progress < 0 || progress >= 57) {
      const p = getProgressWorldCenter(color, progress < 0 ? -1 : 56, slot);
      return new THREE.Vector3(p.x, p.y, p.z);
    }
    const coords = progress < 52 ? TRACK_COORDS[({
      red: 0,
      blue: 13,
      yellow: 26,
      green: 39
    }[color] + progress) % 52] : HOME_COLUMN_COORDS[color][progress - 52];
    const p = gridToWorld(coords[0], coords[1]);
    return new THREE.Vector3(p.x, BOARD_TOP_Y + .02, p.z);
  }
  public receiveNetwork(input: any): void {
    if (!this.network) return;
    if (this.activeMoveAnim || this.diceAnim) {
      this.networkPending = input;
      return;
    }
    this.applyNetwork(input);
  }
  private applyNetwork(input: any): void {
    const {
      game,
      movable,
      rollSeq,
      canRoll,
      canMove
    } = input;
    this.networkState = input;
    this.networkPending = null;
    this.currentTurnColor = this.networkColors[game.turn];
    this.phase = 'playing';
    this.subPhase = game.phase === 'move' ? 'selecting_pawn' : 'waiting_roll';
    this.legalMoves = [];
    const changed: any[] = [];
    const present = new Set<string>();
    for (const player of game.players) {
      if (player.out) continue;
      const color = this.networkColors[player.seat];
      player.tokens.forEach((progress: number, slot: number) => {
        const id = `${color}-${slot}`;
        present.add(id);
        let pawn = this.pawns.find(p => p.id === id);
        const old = pawn?.progress;
        if (!pawn) {
          pawn = {
            id,
            color,
            slotIndex: slot,
            progress,
            shieldTurns: 0
          };
          this.pawns.push(pawn);
          const b = createSculptedPawn(id, color, slot, 'royal_marble');
          b.root.position.copy(this.networkPosition(color, progress, slot));
          this.scene.add(b.root);
          this.pawnMeshes.set(id, b);
        } else if (old !== progress) {
          changed.push({
            pawn,
            old,
            progress
          });
          pawn.progress = progress;
        }
        if (canMove && movable.includes(`${player.seat}:${slot}`)) this.legalMoves.push({
          pawnId: id,
          slotIndex: slot,
          fromProgress: progress,
          toProgress: progress + (game.dice || 0),
          willCapture: false
        } as any);
      });
    }
    this.pawns = this.pawns.filter(p => {
      if (present.has(p.id)) return true;
      const b = this.pawnMeshes.get(p.id);
      if (b) this.scene.remove(b.root);
      this.pawnMeshes.delete(p.id);
      return false;
    });
    for (const change of changed) {
      const {
        pawn,
        old,
        progress
      } = change;
      const b = this.pawnMeshes.get(pawn.id)!;
      if (progress < 0 && old >= 0) {
        this.ejectAnims.push({
          pawnId: pawn.id,
          start: b.root.position.clone(),
          end: this.networkPosition(pawn.color, -1, pawn.slotIndex),
          t: 0,
          duration: .65
        });
        this.vfx.burstSparkles(b.root.position.x, BOARD_TOP_Y + .5, b.root.position.z, 0xffcc55, 16);
        continue;
      }
      if (progress > old) {
        const steps: HopStep[] = [];
        let from = b.root.position.clone();
        for (let i = Math.max(0, old + 1); i <= progress; i++) {
          const to = this.networkPosition(pawn.color, i, pawn.slotIndex);
          steps.push({
            from: from.clone(),
            to: to.clone(),
            targetProgress: i
          });
          from = to;
        }
        if (steps.length) this.activeMoveAnim = {
          pawnId: pawn.id,
          steps,
          stepIndex: 0,
          stepElapsed: 0,
          stepDuration: .14,
          isTurbo: false,
          onComplete: () => {
            this.settleNetwork();
            if (progress >= 57) this.vfx.burstFireworks(from.x, from.y, from.z);
          }
        };
      } else b.root.position.copy(this.networkPosition(pawn.color, progress, pawn.slotIndex));
    }
    this.settleNetwork();
    if (this.networkRoll < 0) this.networkRoll = rollSeq;
    if (rollSeq !== this.networkRoll) {
      this.networkRoll = rollSeq;
      const corner = gridToWorld(...PLAYER_CORNER_GRID[this.currentTurnColor]);
      this.diceValue = game.dice || input.dice || 6;
      this.diceAnim = {
        elapsed: 0,
        duration: .62,
        targetValue: this.diceValue,
        finalYaw: 0,
        startPos: new THREE.Vector3(corner.x * .42, BOARD_TOP_Y + 2.4, corner.z * .42),
        endPos: new THREE.Vector3(0, BOARD_TOP_Y + .96, 0),
        onLand: () => {
          sound.playDiceLand(this.diceValue);
          this.vfx.spawnShockwave(0, BOARD_TOP_Y + .15, 0, 0xfbbf24, 1.7);
        }
      };
    } else if (!this.diceAnim) {
      const [x, y, z] = DICE_VALUE_EULER[input.dice || game.dice || 6];
      this.diceBundle.cube.rotation.set(x, y, z);
    }
  }
  private settleNetwork(): void {
    for (const pawn of this.pawns) {
      if (this.activeMoveAnim?.pawnId === pawn.id || this.ejectAnims.some(e => e.pawnId === pawn.id)) continue;
      const b = this.pawnMeshes.get(pawn.id)!;
      const pos = this.networkPosition(pawn.color, pawn.progress, pawn.slotIndex);
      const peers = this.pawns.filter(p => p.progress >= 0 && p.progress < 57 && this.networkPosition(p.color, p.progress, p.slotIndex).distanceToSquared(pos) < .01);
      const index = peers.indexOf(pawn);
      if (peers.length > 1) {
        const a = index / peers.length * Math.PI * 2;
        pos.x += Math.cos(a) * .22;
        pos.z += Math.sin(a) * .22;
      }
      b.root.position.copy(pos);
      b.visualGroup.scale.setScalar(pawn.progress >= 57 ? .78 : peers.length > 1 ? .8 : 1);
    }
  }
  private networkTap(e: PointerEvent): void {
    if (!this.networkState || this.activeMoveAnim || this.diceAnim) return;
    this.updatePointerCoords(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    if (this.networkState.canRoll && this.raycaster.intersectObject(this.diceBundle.cube, false).length) {
      this.network.roll();
      return;
    }
    if (!this.networkState.canMove) return;
    const hits = this.raycaster.intersectObjects(this.legalMoves.map(m => this.pawnMeshes.get(m.pawnId)!.hitMesh), false);
    if (hits.length) {
      const id = hits[0].object.userData.pawnId;
      const p = this.pawns.find(p => p.id === id);
      if (p) this.network.move(p.slotIndex);
    }
  }
  public startNewGame(): void {
    sound.playClick();
    this.clearTimers();
    this.phase = 'playing';
    this.applyCameraPreset();
    this.initMatchState(true);
    this.cameraTrauma = 0.18;
    this.emitSnapshot();
  }
  public returnToMenu(): void {
    sound.playClick();
    this.clearTimers();
    this.phase = 'menu';
    this.initMatchState(false);
    this.emitSnapshot();
  }
  public togglePause(): void {
    if (this.phase === 'playing') {
      sound.playClick();
      this.phase = 'paused';
      if (this.botTimer !== null) {
        window.clearTimeout(this.botTimer);
        this.botTimer = null;
      }
      if (this.autoMoveTimer !== null) {
        window.clearTimeout(this.autoMoveTimer);
        this.autoMoveTimer = null;
      }
      this.emitSnapshot();
    } else if (this.phase === 'paused') {
      sound.playClick();
      this.phase = 'playing';
      this.resumePendingFlow();
      this.emitSnapshot();
    }
  }
  private resumePendingFlow(): void {
    if (this.diceAnim || this.activeMoveAnim) return;
    if (this.pendingTurnAdvance) {
      this.scheduleNextTurn(320);
      return;
    }
    if (this.currentTurnColor !== 'red' && this.subPhase === 'bot_thinking') {
      if (this.legalMoves.length > 0) {
        const chosen = this.chooseBotMove(this.currentTurnColor, this.legalMoves);
        this.botTimer = window.setTimeout(() => {
          if (this.phase === 'playing') this.executeMove(chosen);
        }, 380);
      } else {
        this.botTimer = window.setTimeout(() => {
          if (this.phase === 'playing') this.rollDiceForCurrentPlayer();
        }, 380);
      }
    }
  }
  public cycleCamera(): void {
    sound.playClick();
    const order: CameraPreset[] = ['royal', 'action', 'top'];
    const idx = (order.indexOf(this.cameraPreset) + 1) % order.length;
    this.cameraPreset = order[idx];
    this.applyCameraPreset();
    this.emitSnapshot();
  }
  public setBoardZoom(factor: number): number {
    this.goalZoom = THREE.MathUtils.clamp(factor, .7, 1.55);
    this.orbitIdle = 0;
    return Math.round(100 / this.goalZoom);
  }
  public getBoardZoom(): number {
    return Math.round(100 / this.goalZoom);
  }
  public zoomBoard(direction: 1 | -1): number {
    return this.setBoardZoom(this.goalZoom * Math.pow(1.12, -direction));
  }
  public setBoardView(top: boolean): void {
    this.cameraPreset = top ? 'top' : 'royal';
    this.applyCameraPreset();
  }
  public resetCamera(): void {
    sound.playClick();
    this.applyCameraPreset();
    this.emitSnapshot();
  }
  public rotateView(direction: 1 | -1): void {
    sound.playClick();
    this.orbitIdle = 0;
    this.goalAzimuth += direction * (Math.PI / 6);
  }
  private applyCameraPreset(): void {
    this.orbitIdle = 0;
    if (this.cameraPreset === 'top') {
      this.goalAzimuth = 0;
      this.goalPolar = 0.12;
      this.goalZoom = 1.02;
    } else if (this.cameraPreset === 'action') {
      this.goalAzimuth = 0;
      this.goalPolar = 0.9;
      this.goalZoom = 0.86;
    } else {
      this.goalAzimuth = 0;
      this.goalPolar = 0.67;
      this.goalZoom = 1;
    }
  }
  public toggleMute(): void {
    sound.toggleMute();
    if (!sound.isMuted()) sound.playClick();
    this.emitSnapshot();
  }
  public toggleAutoMoveSingle(): void {
    sound.playClick();
    this.autoMoveSingle = !this.autoMoveSingle;
    this.emitSnapshot();
  }
  public equipSkin(skinId: PawnSkinId): void {
    if (!this.profile.unlockedSkins.includes(skinId)) return;
    sound.playClick();
    this.profile = {
      ...this.profile,
      selectedSkin: skinId
    };
    saveProfile(this.profile);
    this.rebuildAllPawnMeshes();
    const redPawns = this.pawns.filter(p => p.color === 'red');
    for (const p of redPawns) {
      const pos = getPawnRestTransform(p, this.pawns);
      this.vfx.burstSparkles(pos.x, pos.y + 0.3, pos.z, 0xfbbf24, 10);
    }
    this.emitSnapshot();
  }
  public purchaseSkin(skinId: PawnSkinId, price: number): boolean {
    if (this.profile.unlockedSkins.includes(skinId)) {
      this.equipSkin(skinId);
      return true;
    }
    if (this.profile.coins < price) return false;
    sound.playChestUnlock();
    this.profile = {
      ...this.profile,
      coins: this.profile.coins - price,
      unlockedSkins: [...this.profile.unlockedSkins, skinId],
      selectedSkin: skinId
    };
    saveProfile(this.profile);
    this.rebuildAllPawnMeshes();
    this.vfx.burstFireworks(0, 0.5, 0);
    this.emitSnapshot();
    return true;
  }
  public claimRoyalChestReward(): {
    type: 'skin' | 'coins_powerup';
    title: string;
    subtitle: string;
    mark: MarkId;
    skinId?: PawnSkinId;
    coinsAwarded: number;
    powerUpAwarded?: GiftPowerUpId;
  } | null {
    if (this.profile.pendingChests <= 0) return null;
    const lockedSkins: PawnSkinId[] = (['crystal_gem', 'imperial_gold', 'ottoman_emerald', 'neon_galaxy'] as PawnSkinId[]).filter(id => !this.profile.unlockedSkins.includes(id));
    const nextPending = this.profile.pendingChests - 1;
    const isWelcome = !this.profile.welcomeGiftClaimed;
    if (lockedSkins.length > 0 && (isWelcome || Math.random() < 0.68)) {
      const unlocked = lockedSkins[0];
      const bonusCoins = isWelcome ? 120 : 100;
      const skinNames: Record<PawnSkinId, string> = {
        royal_marble: 'Kraliyet Mermeri',
        crystal_gem: 'Kristal Elmas',
        imperial_gold: 'Altın İmparator',
        ottoman_emerald: 'Saray Zümrüdü',
        neon_galaxy: 'Kozmik Galaksi'
      };
      this.profile = {
        ...this.profile,
        coins: this.profile.coins + bonusCoins,
        unlockedSkins: [...this.profile.unlockedSkins, unlocked],
        selectedSkin: unlocked,
        pendingChests: nextPending,
        welcomeGiftClaimed: true,
        totalGiftsOpened: this.profile.totalGiftsOpened + 1
      };
      saveProfile(this.profile);
      this.rebuildAllPawnMeshes();
      this.vfx.burstFireworks(0, 0.5, 0);
      sound.playChestUnlock();
      this.emitSnapshot();
      return {
        type: 'skin',
        title: `YENİ 3D PİYON: ${skinNames[unlocked]}!`,
        subtitle: `Anında kuşandın + ${bonusCoins} altın kazandın.`,
        mark: 'gem',
        skinId: unlocked,
        coinsAwarded: bonusCoins
      };
    }
    const powerUps: GiftPowerUpId[] = ['golden_dice', 'shield', 'turbo', 'freeze'];
    const pUp = powerUps[Math.floor(Math.random() * powerUps.length)];
    const coinsAwarded = 180 + Math.floor(Math.random() * 140);
    this.inventory[pUp] += 1;
    this.profile = {
      ...this.profile,
      coins: this.profile.coins + coinsAwarded,
      pendingChests: nextPending,
      welcomeGiftClaimed: true,
      totalGiftsOpened: this.profile.totalGiftsOpened + 1
    };
    saveProfile(this.profile);
    this.vfx.burstGiftUnboxing(0, 0.5, 0);
    sound.playChestUnlock();
    this.emitSnapshot();
    return {
      type: 'coins_powerup',
      title: `${POWER_UP_CATALOG[pUp].name} + ${coinsAwarded} Altın!`,
      subtitle: 'Kraliyet sandığından güçlendirme çıktı.',
      mark: POWER_UP_CATALOG[pUp].mark,
      coinsAwarded,
      powerUpAwarded: pUp
    };
  }
  public activatePowerUp(powerUpId: GiftPowerUpId): boolean {
    if (this.phase !== 'playing') return false;
    if (this.currentTurnColor !== 'red') return false;
    if (this.inventory[powerUpId] <= 0) return false;
    if (powerUpId === 'golden_dice') {
      if (this.subPhase !== 'waiting_roll' || this.armedGoldenDice) return false;
      this.inventory.golden_dice -= 1;
      this.armedGoldenDice = true;
      this.diceBundle.cube.material = this.diceBundle.goldenMaterials;
      sound.playSafeStar();
      this.vfx.burstSparkles(0, BOARD_TOP_Y + 0.9, 0, 0xfbbf24, 12);
      this.spawnPopupAtWorld(0, 1.5, 0, 'Altın 6 hazır', 'gold', 'dice');
      this.emitSnapshot();
      return true;
    }
    if (powerUpId === 'turbo') {
      if (this.subPhase !== 'waiting_roll' || this.armedTurbo) return false;
      this.inventory.turbo -= 1;
      this.armedTurbo = true;
      sound.playTurbo();
      this.vfx.burstSparkles(0, BOARD_TOP_Y + 0.9, 0, 0xf97316, 12);
      this.spawnPopupAtWorld(0, 1.5, 0, 'Turbo +3 aktif', 'crimson', 'rocket');
      this.emitSnapshot();
      return true;
    }
    if (powerUpId === 'shield') {
      const candidates = this.pawns.filter(p => p.color === 'red' && p.progress >= 0 && p.progress <= 50 && p.shieldTurns === 0).sort((a, b) => b.progress - a.progress);
      if (candidates.length === 0) return false;
      this.inventory.shield -= 1;
      const target = candidates[0];
      target.shieldTurns = 2;
      const pos = getPawnRestTransform(target, this.pawns);
      sound.playShield();
      this.vfx.burstSparkles(pos.x, pos.y + 0.5, pos.z, 0x38bdf8, 12);
      this.spawnPopupAtWorld(pos.x, pos.y + 1.4, pos.z, 'Kalkan aktif', 'cyan', 'shield');
      this.emitSnapshot();
      return true;
    }
    if (powerUpId === 'freeze') {
      const bots = this.activeColors.filter(c => c !== 'red').map(c => ({
        color: c,
        hud: this.playersHud.get(c)!
      })).filter(b => b.hud.frozenTurns === 0 && b.hud.finishRank === null).sort((a, b) => b.hud.score - a.hud.score);
      if (bots.length === 0) return false;
      this.inventory.freeze -= 1;
      const victimColor = bots[0].color;
      bots[0].hud.frozenTurns = 1;
      const [gx, gz] = PLAYER_CORNER_GRID[victimColor];
      const wp = gridToWorld(gx, gz);
      sound.playFreeze();
      this.vfx.burstFrost(wp.x, BOARD_TOP_Y + 0.4, wp.z);
      this.setSpeechBubble(victimColor, 'Dondum.');
      this.spawnPopupAtWorld(wp.x, 1.4, wp.z, 'Bot donduruldu', 'cyan', 'frost');
      this.addHumanScore(120);
      this.emitSnapshot();
      return true;
    }
    return false;
  }
  public throwGiftAtPlayer(targetColor: PlayerColor, giftId: ThrowGiftId): boolean {
    if (this.phase !== 'playing') return false;
    const gift = THROW_GIFTS.find(g => g.id === giftId);
    if (!gift) return false;
    if (this.profile.coins < gift.cost) return false;
    this.profile = {
      ...this.profile,
      coins: this.profile.coins - gift.cost
    };
    saveProfile(this.profile);
    const [fgx, fgz] = PLAYER_CORNER_GRID.red;
    const [tgx, tgz] = PLAYER_CORNER_GRID[targetColor];
    const fromW = gridToWorld(fgx, fgz);
    const toW = gridToWorld(tgx, tgz);
    sound.playThrowGift();
    this.vfx.spawnThrownGift({
      x: fromW.x,
      y: BOARD_TOP_Y,
      z: fromW.z
    }, {
      x: toW.x,
      y: BOARD_TOP_Y,
      z: toW.z
    }, gift.id, gift.colorHex, () => {
      sound.playGiftOpen();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.22);
      const line = gift.botReactions[Math.floor(Math.random() * gift.botReactions.length)];
      this.setSpeechBubble(targetColor, line);
      this.addHumanScore(gift.bonusScore);
      this.advanceGiftMeter(12);
      this.spawnPopupAtWorld(toW.x, 1.6, toW.z, `+${gift.bonusScore}`, 'gold', gift.mark);
      this.emitSnapshot();
    });
    this.emitSnapshot();
    return true;
  }
  public triggerHumanRoll(): void {
    if (this.phase !== 'playing') return;
    if (this.currentTurnColor !== 'red') return;
    if (this.subPhase === 'waiting_roll') {
      this.rollDiceForCurrentPlayer();
    } else if (this.subPhase === 'selecting_pawn' && this.legalMoves.length > 0) {
      const move = this.legalMoves[this.selectedMoveIndex] || this.legalMoves[0];
      this.executeMove(move);
    }
  }
  public selectMoveBySlot(slotIndex: number): void {
    if (this.phase !== 'playing' || this.currentTurnColor !== 'red' || this.subPhase !== 'selecting_pawn') {
      return;
    }
    const move = this.legalMoves.find(m => m.slotIndex === slotIndex);
    if (move) {
      this.executeMove(move);
    }
  }
  public cycleMoveSelection(delta: number): void {
    if (this.phase !== 'playing' || this.currentTurnColor !== 'red' || this.subPhase !== 'selecting_pawn') {
      return;
    }
    if (this.legalMoves.length <= 1) return;
    sound.playClick();
    this.selectedMoveIndex = (this.selectedMoveIndex + delta + this.legalMoves.length) % this.legalMoves.length;
    this.updateMovePreview();
    this.emitSnapshot();
  }
  public hoverMoveBySlot(slotIndex: number | null): void {
    if (this.subPhase !== 'selecting_pawn' || this.currentTurnColor !== 'red') return;
    if (slotIndex === null) {
      this.updateMovePreview();
      return;
    }
    const idx = this.legalMoves.findIndex(m => m.slotIndex === slotIndex);
    if (idx >= 0) {
      this.selectedMoveIndex = idx;
      this.updateMovePreview();
      this.emitSnapshot();
    }
  }
  private initMatchState(isLiveGame: boolean): void {
    this.clearTimers();
    this.activeMoveAnim = null;
    this.ejectAnims = [];
    this.diceAnim = null;
    this.clearPreview();
    if (this.botCount === 1) {
      this.activeColors = ['red', 'yellow'];
    } else if (this.botCount === 2) {
      this.activeColors = ['red', 'blue', 'yellow'];
    } else {
      this.activeColors = ['red', 'blue', 'yellow', 'green'];
    }
    this.currentTurnColor = 'red';
    this.subPhase = 'waiting_roll';
    this.diceValue = 6;
    this.effectiveDiceSteps = 6;
    this.bonusRollPending = false;
    this.pendingTurnAdvance = false;
    this.consecutiveSixes = 0;
    this.turnsWithoutSix = {
      red: 0,
      blue: 0,
      yellow: 0,
      green: 0
    };
    this.legalMoves = [];
    this.selectedMoveIndex = 0;
    this.comboCount = 0;
    this.armedGoldenDice = false;
    this.armedTurbo = false;
    this.giftBanner = null;
    this.floatingPopups = [];
    this.matchTurns = 0;
    this.humanRank = null;
    this.isNewHighScore = false;
    this.earnedCoins = 0;
    if (isLiveGame) {
      this.inventory = {
        golden_dice: 1,
        shield: 1,
        turbo: 0,
        freeze: 0
      };
    }
    this.playersHud.clear();
    for (const color of COLOR_ORDER) {
      const meta = PLAYER_META[color];
      const active = this.activeColors.includes(color);
      this.playersHud.set(color, {
        color,
        name: meta.name,
        avatar: meta.avatar,
        isBot: color !== 'red',
        active,
        finishedCount: 0,
        captures: 0,
        giftsCollected: 0,
        score: 0,
        frozenTurns: 0,
        finishRank: null,
        speechBubble: null
      });
    }
    this.pawns = [];
    for (const color of this.activeColors) {
      for (let slot = 0; slot < 4; slot++) {
        this.pawns.push({
          id: `${color}-${slot}`,
          color,
          slotIndex: slot,
          progress: !isLiveGame && slot === 1 ? 8 : slot === 0 ? 0 : -1,
          shieldTurns: 0
        });
      }
    }
    this.rebuildAllPawnMeshes();
    this.spawnInitialGifts();
    this.diceBundle.cube.material = this.diceBundle.standardMaterials;
    this.diceBundle.root.position.set(0, BOARD_TOP_Y + 0.92, 0);
    const [rx, ry, rz] = DICE_VALUE_EULER[6];
    this.diceBundle.cube.rotation.set(rx, ry, rz);
  }
  private rebuildAllPawnMeshes(): void {
    for (const bundle of this.pawnMeshes.values()) {
      this.scene.remove(bundle.root);
    }
    this.pawnMeshes.clear();
    for (const pawn of this.pawns) {
      const skin: PawnSkinId = pawn.color === 'red' ? this.profile.selectedSkin : 'royal_marble';
      const bundle = createSculptedPawn(pawn.id, pawn.color, pawn.slotIndex, skin);
      const tf = getPawnRestTransform(pawn, this.pawns);
      bundle.root.position.set(tf.x, tf.y, tf.z);
      bundle.visualGroup.scale.setScalar(tf.scale);
      this.scene.add(bundle.root);
      this.pawnMeshes.set(pawn.id, bundle);
    }
    this.syncPawnRestingTransforms();
  }
  private spawnInitialGifts(): void {
    for (const g of this.giftMeshes.values()) {
      this.scene.remove(g.root);
    }
    this.giftMeshes.clear();
    this.boardGifts = [];
  }
  private ensureBoardGiftsCount(): void {}
  private rollDiceForCurrentPlayer(): void {
    if (this.subPhase !== 'waiting_roll' && this.subPhase !== 'bot_thinking') return;
    const color = this.currentTurnColor;
    this.subPhase = 'rolling_dice';
    this.legalMoves = [];
    this.clearPreview();
    let rolled: number;
    if (color === 'red' && this.armedGoldenDice) {
      rolled = 6;
      this.armedGoldenDice = false;
    } else {
      const hasActivePawn = this.pawns.some(p => p.color === color && p.progress >= 0 && p.progress < 56);
      if (!hasActivePawn && this.turnsWithoutSix[color] >= 2 && Math.random() < 0.65) {
        rolled = 6;
      } else {
        rolled = 1 + Math.floor(Math.random() * 6);
      }
    }
    if (rolled === 6) {
      this.turnsWithoutSix[color] = 0;
    } else {
      this.turnsWithoutSix[color] += 1;
    }
    const turboBonus = color === 'red' && this.armedTurbo ? 3 : 0;
    this.diceValue = rolled;
    this.effectiveDiceSteps = rolled + turboBonus;
    sound.playDiceRoll();
    const [cgx, cgz] = PLAYER_CORNER_GRID[color];
    const cornerW = gridToWorld(cgx, cgz);
    const startPos = new THREE.Vector3(cornerW.x * 0.42, BOARD_TOP_Y + 2.4, cornerW.z * 0.42);
    const endPos = new THREE.Vector3((Math.random() - 0.5) * 0.55, BOARD_TOP_Y + 0.96, (Math.random() - 0.5) * 0.55);
    this.diceAnim = {
      elapsed: 0,
      duration: 0.62,
      targetValue: rolled,
      finalYaw: (Math.random() - 0.5) * 0.45,
      startPos,
      endPos,
      onLand: () => this.onDiceLanded(rolled, turboBonus > 0)
    };
    this.emitSnapshot();
  }
  private onDiceLanded(rolled: number, usedTurbo: boolean): void {
    const color = this.currentTurnColor;
    sound.playDiceLand(rolled);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + (rolled === 6 ? 0.25 : 0.11));
    const dp = this.diceBundle.root.position;
    this.vfx.spawnShockwave(dp.x, BOARD_TOP_Y + 0.15, dp.z, rolled === 6 ? 0xfbbf24 : 0xfef3c7, rolled === 6 ? 3.0 : 1.7);
    if (rolled === 6) {
      this.vfx.burstSparkles(dp.x, dp.y, dp.z, 0xfbbf24, 16);
      this.spawnPopupAtWorld(dp.x, dp.y + 0.9, dp.z, '6 · ekstra tur', 'gold', 'dice');
    }
    this.diceBundle.cube.material = this.diceBundle.standardMaterials;
    if (rolled === 6) {
      this.consecutiveSixes += 1;
    } else {
      this.consecutiveSixes = 0;
    }
    const moves = this.computeLegalMoves(color, rolled, usedTurbo ? this.effectiveDiceSteps : rolled);
    if (moves.length === 0) {
      if (color === 'red') {
        this.armedTurbo = false;
        this.spawnPopupAtWorld(0, 1.5, 0, 'Hamle Yok', 'crimson');
      }
      this.bonusRollPending = false;
      this.consecutiveSixes = 0;
      this.scheduleNextTurn(680);
      return;
    }
    this.legalMoves = moves;
    this.selectedMoveIndex = 0;
    this.bonusRollPending = rolled === 6 && this.consecutiveSixes < 3;
    if (color === 'red') {
      this.subPhase = 'selecting_pawn';
      this.updateMovePreview();
      this.emitSnapshot();
      if (moves.length === 1 && this.autoMoveSingle) {
        this.autoMoveTimer = window.setTimeout(() => {
          if (this.phase === 'playing' && this.subPhase === 'selecting_pawn' && this.currentTurnColor === 'red') {
            this.executeMove(moves[0]);
          }
        }, 360);
      }
    } else {
      this.subPhase = 'bot_thinking';
      this.emitSnapshot();
      const chosen = this.chooseBotMove(color, moves);
      const thinkDelay = this.difficulty === 'master' ? 420 : 520;
      this.botTimer = window.setTimeout(() => {
        if (this.phase === 'playing') {
          this.executeMove(chosen);
        }
      }, thinkDelay);
    }
  }
  private computeLegalMoves(color: PlayerColor, rawDice: number, totalSteps: number): LegalMoveOption[] {
    const myPawns = this.pawns.filter(p => p.color === color);
    const options: LegalMoveOption[] = [];
    for (const pawn of myPawns) {
      if (pawn.progress >= 56) continue;
      if (pawn.progress < 0) {
        if (rawDice === 6) {
          options.push({
            pawnId: pawn.id,
            slotIndex: pawn.slotIndex,
            fromProgress: -1,
            toProgress: 0,
            willCapture: false,
            willCollectGift: false,
            willReachHome: false,
            willEnterSafe: true,
            isDeploy: true
          });
        }
        continue;
      }
      const targetProgress = pawn.progress + totalSteps;
      if (targetProgress > 56) continue;
      const destTrackIdx = getTrackIndex(color, targetProgress);
      const isSafe = destTrackIdx !== null && SAFE_TRACK_INDICES.has(destTrackIdx);
      const willCapture = destTrackIdx !== null && !isSafe && this.pawns.some(other => other.color !== color && other.shieldTurns === 0 && getTrackIndex(other.color, other.progress) === destTrackIdx);
      const willCollectGift = destTrackIdx !== null && this.boardGifts.some(g => g.trackIndex === destTrackIdx);
      options.push({
        pawnId: pawn.id,
        slotIndex: pawn.slotIndex,
        fromProgress: pawn.progress,
        toProgress: targetProgress,
        willCapture,
        willCollectGift,
        willReachHome: targetProgress === 56,
        willEnterSafe: isSafe,
        isDeploy: false
      });
    }
    return options;
  }
  private chooseBotMove(color: PlayerColor, moves: LegalMoveOption[]): LegalMoveOption {
    if (moves.length === 1) return moves[0];
    if (this.difficulty === 'easy' && Math.random() < 0.35) {
      return moves[Math.floor(Math.random() * moves.length)];
    }
    let bestMove = moves[0];
    let bestScore = -Infinity;
    for (const m of moves) {
      let score = 0;
      if (m.willReachHome) score += 260;
      if (m.willCapture) score += 210;
      if (m.willCollectGift) score += 165;
      if (m.isDeploy) score += 95;
      if (m.willEnterSafe) score += 70;
      if (m.toProgress >= 51) score += 110;
      if (this.difficulty !== 'easy') {
        const currentTrack = getTrackIndex(color, m.fromProgress);
        const destTrack = getTrackIndex(color, m.toProgress);
        if (currentTrack !== null && !SAFE_TRACK_INDICES.has(currentTrack)) {
          const inDangerNow = this.isTrackUnderThreat(color, currentTrack);
          if (inDangerNow) score += 85;
        }
        if (destTrack !== null && !SAFE_TRACK_INDICES.has(destTrack)) {
          const dangerAfter = this.isTrackUnderThreat(color, destTrack);
          if (dangerAfter) score -= this.difficulty === 'master' ? 75 : 35;
        }
      }
      score += m.toProgress * 1.4 + Math.random() * 8;
      if (score > bestScore) {
        bestScore = score;
        bestMove = m;
      }
    }
    return bestMove;
  }
  private isTrackUnderThreat(myColor: PlayerColor, trackIdx: number): boolean {
    return this.pawns.some(other => {
      if (other.color === myColor || other.progress < 0 || other.progress > 50) return false;
      const enemyTrack = getTrackIndex(other.color, other.progress);
      if (enemyTrack === null) return false;
      const dist = (trackIdx - enemyTrack + 52) % 52;
      return dist >= 1 && dist <= 6;
    });
  }
  private executeMove(move: LegalMoveOption): void {
    const pawn = this.pawns.find(p => p.id === move.pawnId);
    if (!pawn) return;
    if (this.autoMoveTimer !== null) {
      window.clearTimeout(this.autoMoveTimer);
      this.autoMoveTimer = null;
    }
    const usedTurbo = pawn.color === 'red' && this.armedTurbo;
    if (usedTurbo) {
      this.armedTurbo = false;
      sound.playTurbo();
    }
    this.subPhase = 'animating_move';
    this.legalMoves = [];
    this.clearPreview();
    this.emitSnapshot();
    const steps: HopStep[] = [];
    const currentMesh = this.pawnMeshes.get(pawn.id);
    const startVec = currentMesh ? currentMesh.root.position.clone() : new THREE.Vector3(0, BOARD_TOP_Y, 0);
    if (move.isDeploy) {
      const dest = getProgressWorldCenter(pawn.color, 0, pawn.slotIndex);
      steps.push({
        from: startVec,
        to: new THREE.Vector3(dest.x, dest.y, dest.z),
        targetProgress: 0
      });
    } else {
      let prev = startVec;
      for (let prog = move.fromProgress + 1; prog <= move.toProgress; prog++) {
        const wp = getProgressWorldCenter(pawn.color, prog, pawn.slotIndex);
        const nextVec = new THREE.Vector3(wp.x, wp.y, wp.z);
        steps.push({
          from: prev.clone(),
          to: nextVec,
          targetProgress: prog
        });
        prev = nextVec;
      }
    }
    this.activeMoveAnim = {
      pawnId: pawn.id,
      steps,
      stepIndex: 0,
      stepElapsed: 0,
      stepDuration: move.isDeploy ? 0.28 : usedTurbo ? 0.13 : 0.165,
      isTurbo: usedTurbo,
      onComplete: () => this.resolveMoveLanding(pawn, move)
    };
  }
  private resolveMoveLanding(pawn: PawnState, move: LegalMoveOption): void {
    pawn.progress = move.toProgress;
    const hud = this.playersHud.get(pawn.color)!;
    const isHuman = pawn.color === 'red';
    const destCenter = getProgressWorldCenter(pawn.color, pawn.progress, pawn.slotIndex);
    const stepPoints = move.isDeploy ? 35 : (move.toProgress - move.fromProgress) * 12;
    hud.score += stepPoints;
    if (isHuman) {
      this.advanceGiftMeter(4);
    }
    const destTrackIdx = getTrackIndex(pawn.color, pawn.progress);
    if (destTrackIdx !== null && STAR_ONLY_INDICES.has(destTrackIdx)) {
      sound.playSafeStar();
      this.vfx.burstSparkles(destCenter.x, destCenter.y + 0.3, destCenter.z, 0xfbbf24, 14);
      if (isHuman) {
        this.addHumanScore(45);
        this.spawnPopupAtWorld(destCenter.x, 1.3, destCenter.z, 'Güvenli +45', 'gold', 'spark');
      }
    }
    if (destTrackIdx !== null && !SAFE_TRACK_INDICES.has(destTrackIdx)) {
      const shieldedEnemies = this.pawns.filter(other => other.color !== pawn.color && other.shieldTurns > 0 && getTrackIndex(other.color, other.progress) === destTrackIdx);
      if (shieldedEnemies.length > 0) {
        sound.playShield();
        this.vfx.burstSparkles(destCenter.x, destCenter.y + 0.5, destCenter.z, 0x38bdf8, 16);
        this.spawnPopupAtWorld(destCenter.x, 1.7, destCenter.z, 'Kalkan korudu', 'cyan', 'shield');
      }
      const victims = this.pawns.filter(other => other.color !== pawn.color && other.shieldTurns === 0 && getTrackIndex(other.color, other.progress) === destTrackIdx);
      if (victims.length > 0) {
        this.hitStopTimer = 0.075;
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.48);
        sound.playCapture();
        for (const victim of victims) {
          const victimMesh = this.pawnMeshes.get(victim.id);
          const vStart = victimMesh ? victimMesh.root.position.clone() : new THREE.Vector3(destCenter.x, destCenter.y, destCenter.z);
          victim.progress = -1;
          const vHome = getProgressWorldCenter(victim.color, -1, victim.slotIndex);
          this.vfx.burstCaptureImpact(destCenter.x, destCenter.y, destCenter.z, PLAYER_META[pawn.color].hex, PLAYER_META[victim.color].hex);
          this.ejectAnims.push({
            pawnId: victim.id,
            start: vStart,
            end: new THREE.Vector3(vHome.x, vHome.y, vHome.z),
            t: 0,
            duration: 0.72
          });
          hud.captures += 1;
          this.bonusRollPending = true;
          if (isHuman) {
            this.comboCount += 1;
            const bonus = 250 * this.comboCount;
            this.addHumanScore(bonus);
            this.addCoins(30);
            this.advanceGiftMeter(22);
            this.profile.totalCaptures += 1;
            saveProfile(this.profile);
            const label = this.comboCount > 1 ? `${this.comboCount}x yakalama +${bonus}` : `Yakalama +${bonus}`;
            this.spawnPopupAtWorld(destCenter.x, 1.75, destCenter.z, label, 'crimson', 'swords');
            const reaction = BOT_CAPTURED_LINES[Math.floor(Math.random() * BOT_CAPTURED_LINES.length)];
            this.setSpeechBubble(victim.color, reaction);
          } else {
            hud.score += 220;
            const brag = BOT_CAPTURE_LINES[Math.floor(Math.random() * BOT_CAPTURE_LINES.length)];
            this.setSpeechBubble(pawn.color, brag);
            if (victim.color === 'red') {
              this.comboCount = 0;
              this.spawnPopupAtWorld(destCenter.x, 1.7, destCenter.z, 'Yakalandın', 'crimson', 'swords');
            }
          }
        }
      }
    }
    if (destTrackIdx !== null) {
      const giftIdx = this.boardGifts.findIndex(g => g.trackIndex === destTrackIdx);
      if (giftIdx >= 0) {
        const gift = this.boardGifts[giftIdx];
        this.boardGifts.splice(giftIdx, 1);
        const gMesh = this.giftMeshes.get(gift.id);
        if (gMesh) {
          this.scene.remove(gMesh.root);
          this.giftMeshes.delete(gift.id);
        }
        this.handleGiftCollected(pawn, gift, destCenter);
      }
    }
    if (pawn.progress === 56) {
      hud.finishedCount += 1;
      sound.playHomeEntry();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
      this.vfx.burstFireworks(0, BOARD_TOP_Y + 0.5, 0);
      this.bonusRollPending = true;
      if (isHuman) {
        this.addHumanScore(500);
        this.addCoins(50);
        this.advanceGiftMeter(30);
        this.spawnPopupAtWorld(0, 2.0, 0, 'Evde +500', 'gold', 'home');
      } else {
        hud.score += 450;
        const line = BOT_HOME_LINES[Math.floor(Math.random() * BOT_HOME_LINES.length)];
        this.setSpeechBubble(pawn.color, line);
      }
      if (hud.finishedCount >= 4) {
        this.syncPawnRestingTransforms();
        this.finishMatch(pawn.color);
        return;
      }
    }
    this.syncPawnRestingTransforms();
    this.ensureBoardGiftsCount();
    if (!this.bonusRollPending) {
      for (const p of this.pawns) {
        if (p.color === pawn.color && p.shieldTurns > 0) {
          p.shieldTurns -= 1;
        }
      }
      this.scheduleNextTurn(460);
    } else {
      this.bonusRollPending = false;
      if (isHuman) {
        this.subPhase = 'waiting_roll';
        this.emitSnapshot();
      } else {
        this.subPhase = 'bot_thinking';
        this.emitSnapshot();
        this.botTimer = window.setTimeout(() => {
          if (this.phase === 'playing') {
            this.rollDiceForCurrentPlayer();
          }
        }, 620);
      }
    }
  }
  private handleGiftCollected(pawn: PawnState, gift: BoardGiftState, pos: {
    x: number;
    y: number;
    z: number;
  }): void {
    const hud = this.playersHud.get(pawn.color)!;
    hud.giftsCollected += 1;
    sound.playGiftOpen();
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.3);
    this.vfx.burstGiftUnboxing(pos.x, pos.y, pos.z);
    const isHuman = pawn.color === 'red';
    const tierMultiplier = gift.tier === 'legendary' ? 2.2 : gift.tier === 'gold' ? 1.5 : gift.tier === 'sapphire' ? 1.2 : 1;
    if (isHuman) {
      this.profile.totalGiftsOpened += 1;
      this.advanceGiftMeter(gift.tier === 'legendary' ? 42 : 28);
      const roll = Math.random();
      let title = '';
      let subtitle = '';
      let mark: MarkId = 'gift';
      if (roll < 0.24) {
        this.inventory.golden_dice += 1;
        this.addHumanScore(Math.round(180 * tierMultiplier));
        title = 'Altın zar kazandın';
        subtitle = 'Garantili 6 için güçlendirme çubuğunu kullan.';
        mark = 'dice';
      } else if (roll < 0.46) {
        this.inventory.turbo += 1;
        this.addHumanScore(Math.round(180 * tierMultiplier));
        title = 'Roket itici +3';
        subtitle = 'Zarına 3 ekstra adım ekler.';
        mark = 'rocket';
      } else if (roll < 0.66) {
        pawn.shieldTurns = 2;
        this.addHumanScore(Math.round(170 * tierMultiplier));
        sound.playShield();
        title = 'Kalkan aktif';
        subtitle = 'Bu piyon 2 tur dokunulmaz.';
        mark = 'shield';
      } else if (roll < 0.82) {
        this.inventory.freeze += 1;
        this.addHumanScore(Math.round(190 * tierMultiplier));
        title = 'Buz fırtınası';
        subtitle = 'Öndeki botu bir tur dondurabilirsin.';
        mark = 'frost';
      } else {
        const jackpotPts = Math.round(320 * tierMultiplier);
        const jackpotCoins = Math.round(65 * tierMultiplier);
        this.addHumanScore(jackpotPts);
        this.addCoins(jackpotCoins);
        title = `Hazine +${jackpotCoins} altın`;
        subtitle = `+${jackpotPts} bonus puan eklendi.`;
        mark = 'coin';
      }
      this.spawnPopupAtWorld(pos.x, 1.9, pos.z, 'Hediye', 'emerald', 'gift');
      this.showGiftBanner({
        id: ++this.nextEventId,
        collectorName: 'Sen',
        isHuman: true,
        title,
        subtitle,
        mark,
        tier: gift.tier
      });
      saveProfile(this.profile);
    } else {
      const botPts = Math.round(180 * tierMultiplier);
      hud.score += botPts;
      if (Math.random() < 0.45) {
        pawn.shieldTurns = 2;
      }
      const line = BOT_GIFT_LINES[Math.floor(Math.random() * BOT_GIFT_LINES.length)];
      this.setSpeechBubble(pawn.color, line);
      this.showGiftBanner({
        id: ++this.nextEventId,
        collectorName: hud.name,
        isHuman: false,
        title: `${hud.name} Hediye Açtı!`,
        subtitle: `+${botPts} puan ve kalkan kazandı`,
        mark: 'gift',
        tier: gift.tier
      });
    }
  }
  private scheduleNextTurn(delayMs: number): void {
    this.pendingTurnAdvance = true;
    this.emitSnapshot();
    this.botTimer = window.setTimeout(() => {
      if (this.phase !== 'playing') return;
      this.advanceTurn();
    }, delayMs);
  }
  private advanceTurn(): void {
    this.pendingTurnAdvance = false;
    const curIdx = this.activeColors.indexOf(this.currentTurnColor);
    const nextColor = this.activeColors[(curIdx + 1) % this.activeColors.length];
    this.currentTurnColor = nextColor;
    this.consecutiveSixes = 0;
    this.bonusRollPending = false;
    this.legalMoves = [];
    this.clearPreview();
    if (nextColor === 'red') {
      this.matchTurns += 1;
    }
    const nextHud = this.playersHud.get(nextColor)!;
    if (nextHud.frozenTurns > 0) {
      nextHud.frozenTurns -= 1;
      const [gx, gz] = PLAYER_CORNER_GRID[nextColor];
      const wp = gridToWorld(gx, gz);
      sound.playFreeze();
      this.vfx.burstFrost(wp.x, BOARD_TOP_Y + 0.3, wp.z);
      this.setSpeechBubble(nextColor, 'Buz çözülüyor.');
      this.spawnPopupAtWorld(wp.x, 1.5, wp.z, 'Tur atlandı', 'cyan', 'frost');
      this.scheduleNextTurn(720);
      return;
    }
    if (nextColor === 'red') {
      this.subPhase = 'waiting_roll';
      this.emitSnapshot();
    } else {
      this.subPhase = 'bot_thinking';
      this.emitSnapshot();
      this.botTimer = window.setTimeout(() => {
        if (this.phase === 'playing') {
          this.rollDiceForCurrentPlayer();
        }
      }, 480);
    }
  }
  private finishMatch(winnerColor: PlayerColor): void {
    this.clearTimers();
    this.phase = 'gameover';
    const ranked = [...this.activeColors].sort((a, b) => {
      if (a === winnerColor) return -1;
      if (b === winnerColor) return 1;
      const ha = this.playersHud.get(a)!;
      const hb = this.playersHud.get(b)!;
      if (hb.finishedCount !== ha.finishedCount) return hb.finishedCount - ha.finishedCount;
      const progA = this.pawns.filter(p => p.color === a).reduce((sum, p) => sum + Math.max(0, p.progress), 0);
      const progB = this.pawns.filter(p => p.color === b).reduce((sum, p) => sum + Math.max(0, p.progress), 0);
      if (progB !== progA) return progB - progA;
      return hb.score - ha.score;
    });
    ranked.forEach((col, idx) => {
      this.playersHud.get(col)!.finishRank = idx + 1;
    });
    const humanHud = this.playersHud.get('red')!;
    const hRank = humanHud.finishRank || 4;
    this.humanRank = hRank;
    const rankBonus = hRank === 1 ? 1500 : hRank === 2 ? 650 : hRank === 3 ? 280 : 120;
    const diffMult = this.difficulty === 'master' ? 1.3 : this.difficulty === 'normal' ? 1.1 : 1.0;
    const totalBonus = Math.round(rankBonus * diffMult);
    humanHud.score += totalBonus;
    const coinReward = hRank === 1 ? 180 : hRank === 2 ? 95 : 50;
    this.earnedCoins += coinReward;
    this.profile.coins += coinReward;
    if (hRank === 1) {
      sound.playVictory();
      this.profile.totalWins += 1;
      this.profile.pendingChests += 1;
      this.vfx.burstFireworks(0, 0.8, 0);
    } else {
      sound.playDefeat();
      this.advanceGiftMeter(40);
    }
    const {
      nextProfile,
      isNewRecord
    } = recordHighScore(this.profile, {
      score: humanHud.score,
      rank: hRank,
      captures: humanHud.captures,
      gifts: humanHud.giftsCollected,
      difficulty: this.difficulty,
      botCount: this.botCount
    });
    this.profile = nextProfile;
    this.isNewHighScore = isNewRecord;
    this.emitSnapshot();
  }
  private addHumanScore(pts: number): void {
    const hud = this.playersHud.get('red');
    if (hud) hud.score += pts;
  }
  private addCoins(amount: number): void {
    this.earnedCoins += amount;
    this.profile = {
      ...this.profile,
      coins: this.profile.coins + amount
    };
    saveProfile(this.profile);
  }
  private advanceGiftMeter(amount: number): void {
    let meter = this.profile.giftMeter + amount;
    let chests = this.profile.pendingChests;
    while (meter >= 100) {
      meter -= 100;
      chests += 1;
      sound.playSafeStar();
    }
    this.profile = {
      ...this.profile,
      giftMeter: meter,
      pendingChests: chests
    };
    saveProfile(this.profile);
  }
  private showGiftBanner(event: GiftBannerEvent): void {
    if (this.giftBannerTimer !== null) {
      window.clearTimeout(this.giftBannerTimer);
    }
    this.giftBanner = event;
    this.emitSnapshot();
    this.giftBannerTimer = window.setTimeout(() => {
      this.giftBanner = null;
      this.emitSnapshot();
    }, 2900);
  }
  private setSpeechBubble(color: PlayerColor, text: string): void {
    const hud = this.playersHud.get(color);
    if (!hud) return;
    hud.speechBubble = text;
    const prev = this.speechTimers.get(color);
    if (prev !== undefined) window.clearTimeout(prev);
    const tid = window.setTimeout(() => {
      const h = this.playersHud.get(color);
      if (h) h.speechBubble = null;
      this.emitSnapshot();
    }, 2700);
    this.speechTimers.set(color, tid);
    this.emitSnapshot();
  }
  private spawnPopupAtWorld(wx: number, wy: number, wz: number, text: string, accent: FloatingScorePopup['accent'], mark?: MarkId): void {
    const projected = this.scratch.set(wx, wy, wz).project(this.camera);
    const sx = Math.max(14, Math.min(86, (projected.x * 0.5 + 0.5) * 100));
    const sy = Math.max(16, Math.min(78, (-projected.y * 0.5 + 0.5) * 100));
    const id = ++this.nextEventId;
    this.floatingPopups = [...this.floatingPopups.slice(-5), {
      id,
      screenX: sx,
      screenY: sy,
      text,
      accent,
      mark
    }];
    this.emitSnapshot();
    window.setTimeout(() => {
      this.floatingPopups = this.floatingPopups.filter(p => p.id !== id);
      this.emitSnapshot();
    }, 1350);
  }
  private syncPawnRestingTransforms(): void {
    for (const pawn of this.pawns) {
      if (this.activeMoveAnim?.pawnId === pawn.id) continue;
      if (this.ejectAnims.some(e => e.pawnId === pawn.id)) continue;
      const bundle = this.pawnMeshes.get(pawn.id);
      if (!bundle) continue;
      const tf = getPawnRestTransform(pawn, this.pawns);
      bundle.root.position.set(tf.x, tf.y, tf.z);
      bundle.visualGroup.position.set(0, 0, 0);
      bundle.visualGroup.rotation.set(0, 0, 0);
      bundle.visualGroup.scale.setScalar(tf.scale);
      bundle.shieldMesh.visible = pawn.shieldTurns > 0;
    }
  }
  private clearPreview(): void {
    while (this.previewGroup.children.length > 0) {
      const child = this.previewGroup.children[0] as THREE.Mesh;
      this.previewGroup.remove(child);
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }
    this.previewTargetRing.visible = false;
  }
  private updateMovePreview(): void {
    this.clearPreview();
    if (this.subPhase !== 'selecting_pawn' || this.currentTurnColor !== 'red') return;
    const move = this.legalMoves[this.selectedMoveIndex];
    if (!move) return;
    const pawn = this.pawns.find(p => p.id === move.pawnId);
    if (!pawn) return;
    const dotGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const dotMat = new THREE.MeshBasicMaterial({
      color: move.willCapture ? 0xfb7185 : move.willCollectGift ? 0x34d399 : 0xfde047
    });
    if (!move.isDeploy) {
      for (let p = move.fromProgress + 1; p <= move.toProgress; p++) {
        const wp = getProgressWorldCenter(pawn.color, p, pawn.slotIndex);
        const dot = new THREE.Mesh(dotGeo.clone(), dotMat.clone());
        dot.position.set(wp.x, wp.y + 0.16, wp.z);
        this.previewGroup.add(dot);
      }
    }
    const dest = getProgressWorldCenter(pawn.color, move.toProgress, pawn.slotIndex);
    this.previewTargetRing.position.set(dest.x, dest.y + 0.04, dest.z);
    this.previewTargetRing.visible = true;
    const ringMat = this.previewTargetRing.material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(move.willCapture ? 0xf43f5e : move.willCollectGift ? 0x34d399 : move.willReachHome ? 0xfbbf24 : 0xfde047);
    dotGeo.dispose();
    dotMat.dispose();
  }
  private updatePointerCoords(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = (e.clientX - rect.left) / rect.width * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }
  private handlePointerMove(e: PointerEvent): void {
    if (this.activePointers.has(e.pointerId)) this.activePointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY
    });
    const downCount = this.activePointers.size;
    if (downCount >= 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.pinchStartDistance > 0 && dist > 0) {
        this.setBoardZoom(this.pinchStartZoom * (this.pinchStartDistance / dist));
        this.orbitIdle = 0;
      }
      return;
    }
    if (downCount === 1) {
      const dx = e.clientX - this.dragLast.x;
      const dy = e.clientY - this.dragLast.y;
      this.dragLast.x = e.clientX;
      this.dragLast.y = e.clientY;
      this.dragMoved += Math.abs(dx) + Math.abs(dy);
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, {
          x: e.clientX,
          y: e.clientY
        });
      }
      if (this.dragMoved > 5) {
        this.goalAzimuth -= dx * 0.0075;
        this.goalPolar = Math.min(1.32, Math.max(0.1, this.goalPolar - dy * 0.0055));
        this.orbitIdle = 0;
        this.renderer.domElement.style.cursor = 'grabbing';
      }
      return;
    }
    if (this.phase !== 'playing' || this.currentTurnColor !== 'red') {
      this.renderer.domElement.style.cursor = 'grab';
      return;
    }
    this.updatePointerCoords(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    if (this.subPhase === 'waiting_roll') {
      const hitDice = this.raycaster.intersectObject(this.diceBundle.cube, false);
      this.renderer.domElement.style.cursor = hitDice.length > 0 ? 'pointer' : 'default';
      return;
    }
    if (this.subPhase === 'selecting_pawn') {
      const hitTargets = this.legalMoves.map(m => this.pawnMeshes.get(m.pawnId)?.hitMesh).filter((h): h is THREE.Mesh => Boolean(h));
      const hits = this.raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0) {
        const pawnId = hits[0].object.userData.pawnId as string;
        this.renderer.domElement.style.cursor = 'pointer';
        if (this.hoveredPawnId !== pawnId) {
          this.hoveredPawnId = pawnId;
          const idx = this.legalMoves.findIndex(m => m.pawnId === pawnId);
          if (idx >= 0) {
            this.selectedMoveIndex = idx;
            this.updateMovePreview();
            this.emitSnapshot();
          }
        }
        return;
      }
      this.hoveredPawnId = null;
      this.renderer.domElement.style.cursor = 'default';
    }
  }
  private handlePointerDown(e: PointerEvent): void {
    this.activePointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY
    });
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {}
    this.dragLast = {
      x: e.clientX,
      y: e.clientY
    };
    if (this.activePointers.size === 1) {
      this.dragMoved = 0;
      this.renderer.domElement.style.cursor = 'grabbing';
    }
    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      this.pinchStartDistance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      this.pinchStartZoom = this.goalZoom;
      this.dragMoved = 999;
    }
  }
  private handleWheel(e: WheelEvent): void {
    e.preventDefault();
    this.orbitIdle = 0;
    this.setBoardZoom(this.goalZoom * Math.exp(THREE.MathUtils.clamp(e.deltaY, -120, 120) * .0011));
  }
  private handlePointerUp(e: PointerEvent): void {
    const wasDragging = this.dragMoved > 8 || this.activePointers.size > 1;
    const hadPointer = this.activePointers.delete(e.pointerId);
    if (this.activePointers.size === 0) this.pinchStartDistance = 0;
    if (this.activePointers.size === 1) {
      const remaining = Array.from(this.activePointers.values())[0];
      this.dragLast = {
        ...remaining
      };
    }
    if (e.type === 'pointercancel') return;
    this.renderer.domElement.style.cursor = 'grab';
    if (!hadPointer || wasDragging) return;
    this.handleTap(e);
  }
  private handleTap(e: PointerEvent): void {
    if (this.network) {
      this.networkTap(e);
      return;
    }
    if (this.phase !== 'playing' || this.currentTurnColor !== 'red') return;
    this.updatePointerCoords(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    if (this.subPhase === 'waiting_roll') {
      const hitDice = this.raycaster.intersectObject(this.diceBundle.cube, false);
      if (hitDice.length > 0) {
        this.rollDiceForCurrentPlayer();
        return;
      }
    }
    if (this.subPhase === 'selecting_pawn') {
      const hitTargets = this.legalMoves.map(m => this.pawnMeshes.get(m.pawnId)?.hitMesh).filter((h): h is THREE.Mesh => Boolean(h));
      const hits = this.raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0) {
        const pawnId = hits[0].object.userData.pawnId as string;
        const move = this.legalMoves.find(m => m.pawnId === pawnId);
        if (move) {
          this.executeMove(move);
          return;
        }
      }
      const boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BOARD_TOP_Y);
      const hitPt = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(boardPlane, hitPt)) {
        for (const move of this.legalMoves) {
          const dest = getProgressWorldCenter('red', move.toProgress, move.slotIndex);
          const dist = Math.hypot(hitPt.x - dest.x, hitPt.z - dest.z);
          if (dist < 0.65) {
            this.executeMove(move);
            return;
          }
        }
      }
    }
  }
  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = window.requestAnimationFrame(this.loop);
    if (document.hidden) {
      this.lastFrameTime = now;
      this.lastDrawTime = 0;
      return;
    }
    const active = !!this.diceAnim || !!this.activeMoveAnim || this.ejectAnims.length > 0 || !!this.networkPending || this.activePointers.size > 0 || Math.abs(this.goalAzimuth - this.orbitAzimuth) > .001 || Math.abs(this.goalPolar - this.orbitPolar) > .001 || Math.abs(this.goalZoom - this.orbitZoom) > .001 || this.camPosCurrent.distanceToSquared(this.camDesired) > .0001;
    if (this.network && !active && now - this.lastDrawTime < 32) return;
    const frameMs = this.lastDrawTime ? now - this.lastDrawTime : 0;
    this.lastDrawTime = now;
    if (this.network && frameMs > 0 && frameMs < 180) {
      this.performanceTime += frameMs;
      this.performanceFrames++;
      if (this.performanceTime > 2200) {
        const avg = this.performanceTime / this.performanceFrames,
          dpr = this.renderer.getPixelRatio();
        if (avg > 43 && dpr > .86) {
          this.renderer.setPixelRatio(Math.max(.85, dpr - .15));
          this.renderer.setSize(this.viewportWidth, this.viewportHeight, false);
        }
        this.performanceTime = 0;
        this.performanceFrames = 0;
      }
    }
    const rawDt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    if (this.phase === 'paused') {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= rawDt;
      this.updateCamera(rawDt);
      this.renderer.render(this.scene, this.camera);
      return;
    }
    if (this.networkPending && !this.activeMoveAnim && !this.diceAnim) this.applyNetwork(this.networkPending);
    const dt = rawDt;
    this.elapsed += dt;
    this.updateDiceAnimation(dt);
    this.updateActivePawnMove(dt);
    this.updateEjectAnimations(dt);
    this.updateIdleAndHighlights(dt);
    this.updateGiftBoxes(dt);
    this.vfx.update(dt, this.elapsed);
    if (this.phase === 'gameover' && this.humanRank === 1) {
      this.fireworksTimer += dt;
      if (this.fireworksTimer >= 1.15) {
        this.fireworksTimer = 0;
        const rx = (Math.random() - 0.5) * 9;
        const rz = (Math.random() - 0.5) * 9;
        this.vfx.burstFireworks(rx, BOARD_TOP_Y + 0.5, rz);
      }
    }
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  };
  private updateDiceAnimation(dt: number): void {
    if (this.diceAnim) {
      const a = this.diceAnim;
      a.elapsed += dt;
      const t = Math.min(1, a.elapsed / a.duration);
      const pos = this.scratch.lerpVectors(a.startPos, a.endPos, Math.min(1, t * 1.18));
      let bounceY = 0;
      if (t < 0.72) {
        const u = t / 0.72;
        bounceY = Math.sin(u * Math.PI) * 3.1;
      } else {
        const u = (t - 0.72) / 0.28;
        bounceY = Math.abs(Math.sin(u * Math.PI)) * 0.65 * (1 - u);
      }
      pos.y = a.endPos.y + bounceY;
      this.diceBundle.root.position.copy(pos);
      const [tx, ty, tz] = DICE_VALUE_EULER[a.targetValue];
      if (t < 0.78) {
        this.diceBundle.cube.rotation.x += dt * 19;
        this.diceBundle.cube.rotation.y += dt * 15;
        this.diceBundle.cube.rotation.z += dt * 13;
      } else {
        const ease = (t - 0.78) / 0.22;
        const smooth = ease * ease * (3 - 2 * ease);
        this.diceBundle.cube.rotation.x = THREE.MathUtils.lerp(this.diceBundle.cube.rotation.x, tx, smooth);
        this.diceBundle.cube.rotation.y = THREE.MathUtils.lerp(this.diceBundle.cube.rotation.y, ty, smooth);
        this.diceBundle.cube.rotation.z = THREE.MathUtils.lerp(this.diceBundle.cube.rotation.z, tz, smooth);
      }
      this.diceBundle.root.rotation.y = a.finalYaw;
      this.diceBundle.auraRing.visible = false;
      if (t >= 1) {
        this.diceBundle.root.position.copy(a.endPos);
        this.diceBundle.cube.rotation.set(tx, ty, tz);
        const cb = a.onLand;
        this.diceAnim = null;
        cb();
      }
      return;
    }
    const isHumanWaiting = this.phase === 'playing' && this.currentTurnColor === 'red' && this.subPhase === 'waiting_roll';
    if (isHumanWaiting) {
      this.diceBundle.root.position.y = BOARD_TOP_Y + 1.05 + Math.sin(this.elapsed * 4.5) * 0.14;
      this.diceBundle.root.rotation.y += dt * 0.85;
      this.diceBundle.root.scale.setScalar(this.diceVisualScale * (1.0 + Math.sin(this.elapsed * 5) * 0.04));
      this.diceBundle.auraRing.visible = true;
      (this.diceBundle.auraRing.material as THREE.MeshBasicMaterial).color.setHex(this.armedGoldenDice ? 0xfde047 : 0xfbbf24);
      this.diceBundle.auraRing.scale.setScalar(1.0 + Math.sin(this.elapsed * 6) * 0.15);
    } else {
      const restScale = (this.phase === 'menu' ? 1.05 : 0.86) * this.diceVisualScale;
      const nextScale = THREE.MathUtils.lerp(this.diceBundle.root.scale.x, restScale, Math.min(1, dt * 8));
      this.diceBundle.root.scale.setScalar(nextScale);
      this.diceBundle.root.position.y = THREE.MathUtils.lerp(this.diceBundle.root.position.y, BOARD_TOP_Y + 0.86, Math.min(1, dt * 8));
      this.diceBundle.auraRing.visible = false;
    }
  }
  private updateActivePawnMove(dt: number): void {
    const anim = this.activeMoveAnim;
    if (!anim) return;
    const bundle = this.pawnMeshes.get(anim.pawnId);
    if (!bundle) {
      this.activeMoveAnim = null;
      return;
    }
    const step = anim.steps[anim.stepIndex];
    anim.stepElapsed += dt;
    const t = Math.min(1, anim.stepElapsed / anim.stepDuration);
    const pos = this.scratch.lerpVectors(step.from, step.to, t);
    const arcHeight = anim.isTurbo ? 1.15 : 0.82;
    const yOffset = Math.sin(t * Math.PI) * arcHeight;
    bundle.root.position.set(pos.x, pos.y, pos.z);
    bundle.visualGroup.position.y = yOffset;
    let sy = 1.0;
    let sxz = 1.0;
    if (t < 0.18) {
      const u = t / 0.18;
      sy = THREE.MathUtils.lerp(0.76, 1.18, u);
      sxz = THREE.MathUtils.lerp(1.18, 0.9, u);
    } else if (t > 0.82) {
      const u = (t - 0.82) / 0.18;
      sy = THREE.MathUtils.lerp(1.08, 0.78, u);
      sxz = THREE.MathUtils.lerp(0.95, 1.16, u);
    } else {
      sy = 1.1;
      sxz = 0.94;
    }
    bundle.visualGroup.scale.set(sxz, sy, sxz);
    const shadowScale = 1.0 - yOffset * 0.25;
    bundle.shadowDisc.scale.setScalar(Math.max(0.45, shadowScale));
    if (anim.isTurbo && Math.random() < 0.45) {
      this.vfx.burstDust(pos.x, pos.y + yOffset * 0.5, pos.z, 0xf97316);
    }
    if (t >= 1) {
      bundle.visualGroup.position.y = 0;
      bundle.visualGroup.scale.setScalar(1);
      bundle.shadowDisc.scale.setScalar(1);
      sound.playPawnHop(anim.stepIndex);
      this.vfx.burstDust(step.to.x, step.to.y, step.to.z, anim.isTurbo ? 0xfb923c : 0xfef3c7);
      anim.stepIndex += 1;
      anim.stepElapsed = 0;
      if (anim.stepIndex >= anim.steps.length) {
        const done = anim.onComplete;
        this.activeMoveAnim = null;
        done();
      }
    }
  }
  private updateEjectAnimations(dt: number): void {
    for (let i = this.ejectAnims.length - 1; i >= 0; i--) {
      const ej = this.ejectAnims[i];
      const bundle = this.pawnMeshes.get(ej.pawnId);
      ej.t += dt / ej.duration;
      if (!bundle || ej.t >= 1) {
        if (bundle) {
          bundle.root.position.copy(ej.end);
          bundle.visualGroup.position.set(0, 0, 0);
          bundle.visualGroup.rotation.set(0, 0, 0);
          bundle.visualGroup.scale.setScalar(1);
          this.vfx.burstDust(ej.end.x, ej.end.y, ej.end.z, 0xfda4af);
        }
        this.ejectAnims.splice(i, 1);
        continue;
      }
      const pos = this.scratch.lerpVectors(ej.start, ej.end, ej.t);
      const highArc = Math.sin(ej.t * Math.PI) * 4.4;
      bundle.root.position.set(pos.x, pos.y, pos.z);
      bundle.visualGroup.position.y = highArc;
      bundle.visualGroup.rotation.x += dt * 16;
      bundle.visualGroup.rotation.z += dt * 12;
    }
  }
  private updateIdleAndHighlights(dt: number): void {
    if (this.centerCrystal) {
      this.centerCrystal.rotation.y += dt * 1.1;
      this.centerCrystal.position.y = 0.84 + Math.sin(this.elapsed * 2.4) * 0.08;
    }
    if (this.turnGlowRing) {
      const mat = this.turnGlowRing.material as THREE.MeshBasicMaterial;
      this.turnTint.setHex(PLAYER_META[this.currentTurnColor].hex);
      mat.color.lerp(this.turnTint, Math.min(1, dt * 8));
      const pulse = 1.0 + Math.sin(this.elapsed * 4.5) * 0.08;
      this.turnGlowRing.scale.setScalar(pulse);
    }
    if (this.previewTargetRing.visible) {
      const s = 1.0 + Math.sin(this.elapsed * 8) * 0.16;
      this.previewTargetRing.scale.setScalar(s);
    }
    const selecting = this.phase === 'playing' && (this.network ? this.networkState?.canMove : this.currentTurnColor === 'red') && this.subPhase === 'selecting_pawn';
    const activeSelectedId = selecting ? this.legalMoves[this.selectedMoveIndex]?.pawnId : null;
    for (const pawn of this.pawns) {
      const bundle = this.pawnMeshes.get(pawn.id);
      if (!bundle) continue;
      if (bundle.orbitRing) {
        bundle.orbitRing.rotation.z += dt * 2.4;
      }
      if (bundle.shieldMesh.visible) {
        bundle.shieldMesh.rotation.y += dt * 1.6;
        bundle.shieldMesh.rotation.x = Math.sin(this.elapsed * 2.2) * 0.25;
      }
      let isMovable = false;
      if (selecting) {
        for (let i = 0; i < this.legalMoves.length; i++) {
          if (this.legalMoves[i].pawnId === pawn.id) {
            isMovable = true;
            break;
          }
        }
      }
      const isFocused = pawn.id === activeSelectedId;
      bundle.selectRing.visible = isMovable;
      bundle.selectBeacon.visible = isFocused;
      bundle.badgeSprite.visible = isMovable && this.legalMoves.length > 0;
      if (isMovable && this.activeMoveAnim?.pawnId !== pawn.id) {
        const bounce = Math.abs(Math.sin(this.elapsed * 6.5 + pawn.slotIndex)) * (isFocused ? 0.28 : 0.14);
        bundle.visualGroup.position.y = bounce;
        bundle.selectRing.scale.setScalar(isFocused ? 1.16 + Math.sin(this.elapsed * 8) * 0.12 : 0.96);
        (bundle.selectRing.material as THREE.MeshBasicMaterial).color.setHex(isFocused ? 0xffffff : 0xfde047);
        bundle.badgeSprite.position.y = 1.56 + bounce;
      } else if (this.activeMoveAnim?.pawnId !== pawn.id && !this.ejectAnims.some(e => e.pawnId === pawn.id)) {
        bundle.visualGroup.position.y = Math.sin(this.elapsed * 2.2 + pawn.slotIndex * 1.3) * 0.018;
      }
    }
  }
  private updateGiftBoxes(dt: number): void {
    for (const g of this.giftMeshes.values()) {
      if (g.root.scale.x < 1) {
        const next = Math.min(1, g.root.scale.x + dt * 4.5);
        g.root.scale.setScalar(next);
      }
      g.boxGroup.rotation.y += dt * 1.35;
      g.boxGroup.position.y = 0.08 + Math.sin(this.elapsed * 3.4 + g.root.position.x) * 0.08;
      g.haloRing.scale.setScalar(1.0 + Math.sin(this.elapsed * 5.0) * 0.15);
    }
  }
  private updateCamera(dt: number): void {
    const aspect = this.camera.aspect || 1;
    const shortLandscape = this.container.clientHeight < 520 && aspect > 1.2;
    let fit = aspect < 1.2 ? Math.max(1.0, 1.24 / Math.max(0.3, aspect)) : 1.12;
    if (shortLandscape) fit *= 1.28;
    if (this.phase === 'menu') fit *= 0.86;
    if (this.phase === 'menu' && this.orbitIdle > 2.2) {
      this.goalAzimuth += dt * 0.16;
    }
    this.orbitIdle += dt;
    const ease = this.cameraSnap ? 1 : Math.min(1, dt * 8);
    this.orbitAzimuth += (this.goalAzimuth - this.orbitAzimuth) * ease;
    this.orbitPolar += (this.goalPolar - this.orbitPolar) * ease;
    this.orbitZoom += (this.goalZoom - this.orbitZoom) * ease;
    let radius = 19.8 * fit * this.orbitZoom;
    if (this.network) {
      const az = this.orbitAzimuth,
        po = this.orbitPolar,
        sa = Math.sin(az),
        ca = Math.cos(az),
        sp = Math.sin(po),
        cp = Math.cos(po),
        tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
      let distance = 0;
      for (const x of [-8.15, 8.15]) for (const z of [-8.15, 8.15]) for (const y of [-.4, 1.6]) {
        const cy = y - .1,
          depth = x * sa * sp + cy * cp + z * ca * sp,
          right = x * ca - z * sa,
          up = -x * sa * cp + cy * sp - z * ca * cp;
        distance = Math.max(distance, depth + Math.abs(right) / (tan * aspect * .955), depth + Math.abs(up) / (tan * .88));
      }
      radius = distance * this.orbitZoom;
    }
    const sinPolar = Math.sin(this.orbitPolar);
    const targetPos = this.camDesired.set(Math.sin(this.orbitAzimuth) * sinPolar * radius, Math.cos(this.orbitPolar) * radius, Math.cos(this.orbitAzimuth) * sinPolar * radius);
    const targetLook = this.camDesiredLook.set(0, 0.1, 0);
    const lerpSpeed = this.cameraSnap ? 1 : Math.min(1, dt * 6);
    this.camPosCurrent.lerp(targetPos, lerpSpeed);
    this.camLookCurrent.lerp(targetLook, lerpSpeed);
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
    const shake = this.network ? 0 : this.cameraTrauma * this.cameraTrauma * 0.62;
    const shakeX = (Math.random() - 0.5) * 2 * shake;
    const shakeY = (Math.random() - 0.5) * 2 * shake;
    this.camera.position.set(this.camPosCurrent.x + shakeX, this.camPosCurrent.y + shakeY, this.camPosCurrent.z);
    this.camera.lookAt(this.camLookCurrent);
    this.cameraSnap = false;
  }
  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w === this.viewportWidth && h === this.viewportHeight) return;
    this.viewportWidth = w;
    this.viewportHeight = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.network) {
      this.cameraSnap = true;
      if (this.sceneReady && !this.disposed) {
        this.updateCamera(0);
        this.renderer.render(this.scene, this.camera);
      }
    }
    this.diceVisualScale = w < 640 ? 1.5 : w < 960 ? 1.2 : 1;
  }
  private clearTimers(): void {
    if (this.botTimer !== null) {
      window.clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    if (this.autoMoveTimer !== null) {
      window.clearTimeout(this.autoMoveTimer);
      this.autoMoveTimer = null;
    }
    if (this.giftBannerTimer !== null) {
      window.clearTimeout(this.giftBannerTimer);
      this.giftBannerTimer = null;
    }
    for (const t of this.speechTimers.values()) {
      window.clearTimeout(t);
    }
    this.speechTimers.clear();
  }
  private emitSnapshot(): void {
    const players = COLOR_ORDER.map(c => ({
      ...this.playersHud.get(c)!
    }));
    const humanScore = this.playersHud.get('red')?.score ?? 0;
    this.onSnapshot({
      phase: this.phase,
      subPhase: this.subPhase,
      currentTurnColor: this.currentTurnColor,
      diceValue: this.diceValue,
      effectiveDiceSteps: this.effectiveDiceSteps,
      bonusRollPending: this.bonusRollPending,
      consecutiveSixes: this.consecutiveSixes,
      players,
      legalMoves: [...this.legalMoves],
      selectedMoveIndex: this.selectedMoveIndex,
      humanScore,
      comboCount: this.comboCount,
      inventory: {
        ...this.inventory
      },
      armedGoldenDice: this.armedGoldenDice,
      armedTurbo: this.armedTurbo,
      cameraPreset: this.cameraPreset,
      muted: sound.isMuted(),
      autoMoveSingle: this.autoMoveSingle,
      botCount: this.botCount,
      difficulty: this.difficulty,
      giftBanner: this.giftBanner,
      floatingPopups: [...this.floatingPopups],
      profile: {
        ...this.profile,
        unlockedSkins: [...this.profile.unlockedSkins],
        highScores: [...this.profile.highScores]
      },
      matchStats: {
        turns: this.matchTurns,
        humanRank: this.humanRank,
        isNewHighScore: this.isNewHighScore,
        earnedCoins: this.earnedCoins
      }
    });
  }
  public dispose(): void {
    this.disposed = true;
    this.clearTimers();
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.boundPointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    window.removeEventListener('pointercancel', this.boundPointerUp);
    this.renderer.domElement.removeEventListener('wheel', this.boundWheel);
    this.vfx.dispose();
    const geometries = new Set<any>(),
      materials = new Set<any>(),
      textures = new Set<any>();
    this.scene.traverse((object: any) => {
      if (object.geometry) geometries.add(object.geometry);
      for (const mat of object.material ? Array.isArray(object.material) ? object.material : [object.material] : []) {
        materials.add(mat);
        for (const value of Object.values(mat)) if ((value as any)?.isTexture) textures.add(value);
      }
    });
    geometries.forEach(g => g.dispose());
    textures.forEach(t => t.dispose());
    materials.forEach(m => m.dispose());
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
