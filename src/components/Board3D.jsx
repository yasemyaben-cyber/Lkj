import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { PAWN_LEAN, PAWN_STEP_MS, samplePawnStep } from '../lib/pawn-motion.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const COLORS = [0xd50822, 0x059b26, 0xe9a500, 0x0754eb, 0xa65bfa, 0x26d9de];
export default function Board3D({
  tokens,
  movable,
  containerRef,
  variant = 4
}) {
  const host = useRef(null),
    latest = useRef({
      tokens,
      movable
    });
  latest.current = {
    tokens,
    movable
  };
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer,
      raf,
      dead = false;
    const geometries = [],
      materials = [],
      textures = [];
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'low-power'
      });
    } catch {
      return;
    }
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0, 0);
    const root = el.closest('.reference-game') || el;
    root.appendChild(renderer.domElement);
    const screenCanvas = renderer.domElement;
    screenCanvas.className = 'board-native-canvas';
    Object.assign(screenCanvas.style, {
      position: 'absolute',
      pointerEvents: 'none',
      zIndex: '4'
    });
    const pins = [[0, 0], [100, 0], [100, 100], [0, 100]].map(([x, y]) => {
      const pin = document.createElement('i');
      Object.assign(pin.style, {
        position: 'absolute',
        left: x + '%',
        top: y + '%',
        width: '0',
        height: '0'
      });
      el.appendChild(pin);
      return pin;
    });
    const scene = new THREE.Scene(),
      camera = new THREE.Camera();
    camera.position.set(0, 0, 35);
    camera.updateMatrixWorld();
    const pmrem = new THREE.PMREMGenerator(renderer),
      studio = new THREE.Scene();
    studio.background = new THREE.Color(0x555563);
    for (const [x, y, z, w, h, color] of [[-5, 5, 6, 4, 7, 0xffffff], [6, 2, 4, 2, 5, 0xaaaaaf]]) {
      const g = new THREE.PlaneGeometry(w, h),
        m = new THREE.MeshBasicMaterial({
          color,
          side: THREE.DoubleSide
        });
      const panel = new THREE.Mesh(g, m);
      panel.position.set(x, y, z);
      panel.lookAt(0, 0, 0);
      studio.add(panel);
    }
    const env = pmrem.fromScene(studio, .08);
    scene.environment = env.texture;
    studio.traverse(o => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    scene.add(new THREE.HemisphereLight(0xd9e8ff, 0x452514, .5));
    const light = new THREE.DirectionalLight(0xffefd6, 1.8);
    light.position.set(-8, 12, 22);
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    Object.assign(light.shadow.camera, {
      left: -10,
      right: 10,
      top: 10,
      bottom: -10,
      near: .1,
      far: 55
    });
    light.shadow.normalBias = .025;
    light.shadow.bias = -.0004;
    light.shadow.radius = 3;
    scene.add(light);
    const rim = new THREE.DirectionalLight(0x99bcff, .7);
    rim.position.set(10, -2, 12);
    scene.add(rim);
    function mat(opts) {
      let m = new THREE.MeshPhysicalMaterial(opts);
      materials.push(m);
      return m;
    }
    function geom(g) {
      geometries.push(g);
      return g;
    }
    const gold = mat({
      color: 0xd5a64d,
      metalness: .78,
      roughness: .24
    });
    const base = new THREE.Mesh(geom(new RoundedBoxGeometry(15, 15, .26, 3, .12)), gold);
    base.position.z = -.16;
    scene.add(base);
    const loader = new THREE.TextureLoader();
    let dirty = true;
    const tex = loader.load(`/${variant > 4 ? "board-six-arm-" : "board-reference-"}${variant}.webp?v=play-v5`, () => {
      raiseTiles(tex);
      dirty = true;
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
    textures.push(tex);
    const board = new THREE.Mesh(geom(new THREE.PlaneGeometry(14.95, 14.95)), (() => {
      let m = new THREE.MeshBasicMaterial({
        map: tex,
        toneMapped: false
      });
      materials.push(m);
      return m;
    })());
    board.receiveShadow = true;
    board.position.z = .003;
    scene.add(board);
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0xffe6ae,
      transparent: true,
      opacity: .24
    });
    materials.push(edgeMat);
    const tileGeom = geom(new THREE.EdgesGeometry(new THREE.BoxGeometry(.95, .95, .045)));
    if (variant <= 4) for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) if ((x >= 6 && x <= 8 || y >= 6 && y <= 8) && !(x >= 6 && x <= 8 && y >= 6 && y <= 8)) {
      let edge = new THREE.LineSegments(tileGeom, edgeMat);
      edge.position.set(x - 7, 7 - y, .025);
      scene.add(edge);
    }
    function raiseTiles(texture) {
      if (variant > 4) return;
      const edge = mat({
        color: 0xe0c993,
        metalness: .3,
        roughness: .4
      });
      const geometry = geom(new RoundedBoxGeometry(.975, .975, .10, 2, .035));
      for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) if ((x >= 6 && x <= 8 || y >= 6 && y <= 8) && !(x >= 6 && x <= 8 && y >= 6 && y <= 8)) {
        const face = texture.clone();
        face.repeat.set(1 / 15, 1 / 15);
        face.offset.set(x / 15, 1 - (y + 1) / 15);
        face.needsUpdate = true;
        textures.push(face);
        const top = new THREE.MeshBasicMaterial({
          map: face,
          toneMapped: false
        });
        materials.push(top);
        const cell = new THREE.Mesh(geometry, [edge, edge, edge, edge, top, edge]);
        cell.position.set(x - 7, 7 - y, .03);
        cell.receiveShadow = true;
        scene.add(cell);
      }
      const shadowMat = new THREE.ShadowMaterial({
        opacity: .22
      });
      materials.push(shadowMat);
      const shadows = new THREE.Mesh(geom(new THREE.PlaneGeometry(14.9, 14.9)), shadowMat);
      shadows.position.z = .086;
      shadows.receiveShadow = true;
      scene.add(shadows);
    }
    const pawnProfile = [[0, 0], [.25, 0], [.33, .025], [.355, .065], [.355, .11], [.32, .145], [.32, .18], [.29, .22], [.24, .29], [.19, .39], [.145, .52], [.13, .63], [.14, .7], [0, .7]].map(([r, y]) => new THREE.Vector2(r, y));
    const pawnGeo = geom(new THREE.LatheGeometry(pawnProfile, 48));
    pawnGeo.computeVertexNormals();
    const headGeo = geom(new THREE.SphereGeometry(.27, 40, 28));
    const pieceMats = COLORS.map(color => mat({
      color,
      metalness: .1,
      roughness: .29,
      clearcoat: .75,
      clearcoatRoughness: .12,
      envMapIntensity: .65
    }));
    if (variant <= 4) {
      const mark = new THREE.Group();
      const plate = new THREE.Mesh(geom(new THREE.BoxGeometry(1.8, 1.8, .025)), gold);
      plate.rotation.z = Math.PI / 4;
      mark.add(plate);
      const inset = new THREE.Mesh(geom(new THREE.PlaneGeometry(1.7, 1.7)), new THREE.MeshBasicMaterial({
        color: 0x122248
      }));
      inset.rotation.z = Math.PI / 4;
      inset.position.z = .02;
      materials.push(inset.material);
      mark.add(inset);
      const crownTexture = loader.load('/reference/approved-crown.png', () => dirty = true);
      crownTexture.colorSpace = THREE.SRGBColorSpace;
      textures.push(crownTexture);
      const crownMat = new THREE.MeshBasicMaterial({
        map: crownTexture,
        transparent: true,
        depthWrite: false,
        toneMapped: false
      });
      materials.push(crownMat);
      const crown = new THREE.Mesh(geom(new THREE.PlaneGeometry(1.5, 1.12)), crownMat);
      crown.position.z = .05;
      mark.add(crown);
      mark.position.z = .15;
      scene.add(mark);
    }
    const meshes = new Map();
    let prior = '';
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let walkFrames = 0;
    function tick() {
      if (dead) return;
      raf = requestAnimationFrame(tick);
      let state = latest.current,
        keys = new Set();
      let sig = [],
        moving = 0;
      const now = performance.now();
      for (const t of state.tokens) {
        if (t.finished) continue;
        keys.add(t.key);
        let mesh = meshes.get(t.key);
        if (!mesh) {
          mesh = new THREE.Group();
          const body = new THREE.Mesh(pawnGeo, pieceMats[t.seat]);
          body.castShadow = true;
          body.receiveShadow = false;
          const head = new THREE.Mesh(headGeo, pieceMats[t.seat]);
          head.position.y = .89;
          head.castShadow = true;
          head.receiveShadow = false;
          mesh.add(body, head);
          mesh.rotation.x = PAWN_LEAN;
          scene.add(mesh);
          meshes.set(t.key, mesh);
          dirty = true;
        }
        let button = containerRef.current?.querySelector(`[data-token="${t.key}"]`),
          ix = button?.style.getPropertyValue('--ix'),
          iy = button?.style.getPropertyValue('--iy');
        let x = ix ? parseFloat(ix) : t.x + (t.ox || 0),
          y = iy ? parseFloat(iy) : t.y + (t.oy || 0);
        const walking = button?.dataset.walking === '1';
        let scale = t.inYard && !walking ? 1 : .88;
        const data = mesh.userData;
        if (!data.pose) data.pose = {
          x,
          y,
          hop: 0,
          rock: 0,
          landing: 0,
          done: true
        };
        if (data.targetX !== x || data.targetY !== y) {
          data.motion = {
            fromX: data.pose.x,
            fromY: data.pose.y,
            toX: x,
            toY: y,
            start: now,
            duration: reduced ? 65 : PAWN_STEP_MS,
            walk: walking
          };
          data.targetX = x;
          data.targetY = y;
        }
        data.pose = samplePawnStep(data.motion, now, reduced);
        const pose = data.pose;
        if (!pose.done) {
          moving++;
          if (walking) walkFrames++;
        }
        mesh.scale.set(scale * 1.4 * (1 + pose.landing), scale * 1.4 * (1 - pose.landing), scale * 1.4);
        mesh.rotation.set(PAWN_LEAN + pose.rock, 0, pose.rock * .65);
        mesh.position.set(pose.x - 7, 7 - pose.y + pose.hop, .12 + pose.hop * .85);
        sig.push(t.key, pose.x.toFixed(4), pose.y.toFixed(4), pose.hop.toFixed(4), pose.rock.toFixed(4), scale);
      }
      for (const [k, m] of meshes) if (!keys.has(k)) {
        scene.remove(m);
        meshes.delete(k);
        dirty = true;
      }
      el.dataset.pawns = String(meshes.size);
      el.dataset.moving = String(moving);
      el.dataset.walkFrames = String(walkFrames);
      el.dataset.lean = String(PAWN_LEAN);
      let stamp = sig.join(',');
      if (stamp !== prior) {
        dirty = true;
        prior = stamp;
      }
      if (dirty) {
        renderer.render(scene, camera);
        dirty = false;
      }
    }
    function fit() {
      const corners = pins.map(pin => {
        const r = pin.getBoundingClientRect();
        return {
          x: r.x,
          y: r.y
        };
      });
      const rr = root.getBoundingClientRect();
      const left = Math.min(...corners.map(p => p.x)) - 4,
        top = Math.min(...corners.map(p => p.y)) - 4,
        width = Math.max(...corners.map(p => p.x)) - left + 4,
        height = Math.max(...corners.map(p => p.y)) - top + 4;
      if (width < 1 || height < 1) return;
      Object.assign(screenCanvas.style, {
        left: left - rr.x + 'px',
        top: top - rr.y + 'px',
        width: width + 'px',
        height: height + 'px'
      });
      const factor = Math.min(3, 1536 / Math.max(width, height));
      renderer.setSize(Math.max(1, Math.round(width * factor)), Math.max(1, Math.round(height * factor)), false);
      el.dataset.resolution = String(renderer.domElement.width);
      const src = [[-7.5, 7.5], [7.5, 7.5], [7.5, -7.5], [-7.5, -7.5]],
        A = [];
      corners.forEach((p, i) => {
        const [x, y] = src[i],
          u = (p.x - left) / width * 2 - 1,
          v = 1 - (p.y - top) / height * 2;
        A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
      });
      for (let i = 0; i < 8; i++) {
        let j = i;
        for (let k = i + 1; k < 8; k++) if (Math.abs(A[k][i]) > Math.abs(A[j][i])) j = k;
        [A[i], A[j]] = [A[j], A[i]];
        let d = A[i][i];
        for (let k = i; k < 9; k++) A[i][k] /= d;
        for (let r = 0; r < 8; r++) if (r !== i) {
          let f = A[r][i];
          for (let k = i; k < 9; k++) A[r][k] -= f * A[i][k];
        }
      }
      const h = A.map(r => r[8]);
      camera.projectionMatrix.set(h[0], h[1], 0, h[2], h[3], h[4], 0, h[5], 0, 0, -.01, 0, h[6], h[7], 0, 1);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      dirty = true;
    }
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    ro.observe(root);
    window.addEventListener('resize', fit);
    fit();
    el.closest('.board-holder')?.classList.add('has-webgl-board');
    el.dataset.engine = 'webgl';
    tick();
    const lost = e => {
      e.preventDefault();
      screenCanvas.style.display = 'none';
      el.closest('.board-holder')?.classList.remove('has-webgl-board');
    };
    renderer.domElement.addEventListener('webglcontextlost', lost);
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', fit);
      pins.forEach(p => p.remove());
      el.closest('.board-holder')?.classList.remove('has-webgl-board');
      renderer.domElement.removeEventListener('webglcontextlost', lost);
      geometries.forEach(g => g.dispose());
      materials.forEach(m => m.dispose());
      textures.forEach(t => t.dispose());
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [variant, containerRef]);
  return <div className="board-webgl" ref={host} aria-hidden="true" />;
}
