import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Droplets,
  Eye,
  EyeOff,
  Maximize2,
  Power,
  RotateCcw,
  Tag,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { createPlantModel } from '../three/plantModels';
import {
  createGrassTexture,
  createPaverTexture,
  createPressureGaugeTexture,
  createSoilTexture,
  createWoodTexture,
} from '../three/textures';
import { FarmState, Selected3DEntity, ZoneId } from '../types/farm';
import { getMoistureMeta, getZoneAverageMoisture } from '../utils/moisture';

interface Garden3DProps {
  state: FarmState;
  compact?: boolean;
  onExpandFull?: () => void;
  onTogglePump: () => void;
  onToggleZone: (zoneId: ZoneId, durationSec?: number) => void;
  onSetPlantMoisture: (plantId: string, moisture: number) => void;
  onRefillTank: () => void;
  onSetSimSpeed: (speed: 1 | 5 | 20) => void;
}

type CameraPreset = 'iso' | 'top' | 'pump' | 'tank' | 'zone-a' | 'zone-b' | 'zone-c' | 'zone-d';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  iso: { pos: [14.5, 11.5, 16.5], target: [0, 0.5, -0.3] },
  top: { pos: [0.1, 22.5, 2.2], target: [0, 0, -0.4] },
  pump: { pos: [1.5, 3.6, -4.6], target: [-1.4, 0.85, -8.8] },
  tank: { pos: [7.6, 5.2, -4.8], target: [2.8, 2.1, -8.8] },
  'zone-a': { pos: [-9.2, 6.2, 1.5], target: [-4.6, 0.6, -3.2] },
  'zone-b': { pos: [9.2, 6.2, 1.5], target: [4.6, 0.6, -3.2] },
  'zone-c': { pos: [-9.2, 6.2, 8.2], target: [-4.6, 0.6, 3.2] },
  'zone-d': { pos: [9.2, 6.2, 8.2], target: [4.6, 0.6, 3.2] },
};

const _vec3 = new THREE.Vector3();
const _drySoilColor = new THREE.Color(0xb68b60);
const _wetSoilColor = new THREE.Color(0x4b3322);
const _soilWorkColor = new THREE.Color();

interface SprinklerRig {
  zoneId: ZoneId;
  headGroup: THREE.Group;
  valveHandle: THREE.Mesh;
  particles: THREE.Points;
  positions: Float32Array;
  velocities: Float32Array;
  ages: Float32Array;
  lifetimes: Float32Array;
  origin: THREE.Vector3;
  pipeWaterMat: THREE.MeshStandardMaterial;
  flowDots: { mesh: THREE.Mesh; t: number; curve: THREE.CatmullRomCurve3 }[];
}

export const Garden3D: React.FC<Garden3DProps> = ({
  state,
  compact = false,
  onExpandFull,
  onTogglePump,
  onToggleZone,
  onSetPlantMoisture,
  onRefillTank,
  onSetSimSpeed,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelLayerRef = useRef<HTMLDivElement | null>(null);
  const plantLabelEls = useRef<Map<string, HTMLDivElement>>(new Map());
  const zoneLabelEls = useRef<Map<string, HTMLDivElement>>(new Map());
  const stateRef = useRef<FarmState>(state);
  const showLabelsRef = useRef<boolean>(!compact);
  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const [selected, setSelected] = useState<Selected3DEntity>(null);
  const [showLabels, setShowLabels] = useState<boolean>(!compact);
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [activePreset, setActivePreset] = useState<CameraPreset>('iso');
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    showLabelsRef.current = showLabels;
  }, [showLabels]);

  const moveCameraToPreset = (preset: CameraPreset) => {
    const cfg = CAMERA_PRESETS[preset];
    setActivePreset(preset);
    cameraGoalRef.current = {
      pos: new THREE.Vector3(...cfg.pos),
      target: new THREE.Vector3(...cfg.target),
    };
  };

  const handleZoom = (factor: number) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const offset = camera.position.clone().sub(controls.target);
    const nextLen = THREE.MathUtils.clamp(offset.length() * factor, 5, 34);
    offset.setLength(nextLen);
    cameraGoalRef.current = {
      pos: controls.target.clone().add(offset),
      target: controls.target.clone(),
    };
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL (SwiftShader/llvmpipe) to pace rendering costs safely
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('เบราว์เซอร์นี้ไม่รองรับการแสดงผล 3D WebGL กรุณาใช้งานผ่านแท็บแดชบอร์ดหรือควบคุมการรดน้ำ');
      return;
    }

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color('#DCEFF6');
    scene.background = skyColor;
    scene.fog = new THREE.Fog('#DCEFF6', 28, 68);

    // Environment reflection map (zero external asset dependency)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 120);
    camera.position.set(...CAMERA_PRESETS.iso.pos);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.iso.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.5;
    controls.maxDistance = 36;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.update();
    controlsRef.current = controls;

    // Cancel camera animation when user manually drags/zooms
    const onControlStart = () => {
      cameraGoalRef.current = null;
    };
    controls.addEventListener('start', onControlStart);

    // Studio warm/cool balanced outdoor lighting
    const hemiLight = new THREE.HemisphereLight(0xdff3ff, 0x6f8b55, 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4d9, 2.0);
    sunLight.position.set(16, 22, 14);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.left = -16;
    sunLight.shadow.camera.right = 16;
    sunLight.shadow.camera.top = 16;
    sunLight.shadow.camera.bottom = -16;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 55;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xbce3f5, 0.55);
    rimLight.position.set(-14, 9, -15);
    scene.add(rimLight);

    // Procedural PBR textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const grassTex = createGrassTexture(maxAniso);
    const soilTex = createSoilTexture(maxAniso);
    const woodTex = createWoodTexture(maxAniso);
    const paverTex = createPaverTexture(maxAniso);
    const gaugeTex = createPressureGaugeTexture(maxAniso);

    // === Natural Outdoor Terrain ===
    const groundGeo = new THREE.CircleGeometry(48, 64);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.92,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    scene.add(ground);

    // Subtle rolling outer hills so scene never looks like a floating box
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x6c9c59, roughness: 0.95 });
    const hillPositions: [number, number, number, number][] = [
      [-26, -1.6, -24, 16],
      [24, -1.8, -26, 18],
      [-28, -2.2, 22, 14],
      [28, -2.0, 20, 15],
      [0, -2.6, -34, 22],
    ];
    hillPositions.forEach(([x, y, z, r]) => {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), hillMat);
      hill.scale.set(1.4, 0.24, 1.1);
      hill.position.set(x, y, z);
      hill.receiveShadow = true;
      scene.add(hill);
    });

    // Central garden stone patio walkway
    const patioMat = new THREE.MeshStandardMaterial({
      map: paverTex,
      roughness: 0.85,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const patioCrossH = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.08, 1.9), patioMat);
    patioCrossH.position.set(0, 0.04, 0);
    patioCrossH.receiveShadow = true;
    scene.add(patioCrossH);

    const patioCrossV = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 14.5), patioMat);
    patioCrossV.position.set(0, 0.04, -0.6);
    patioCrossV.receiveShadow = true;
    scene.add(patioCrossV);

    // Equipment concrete pad at north edge
    const padMat = new THREE.MeshStandardMaterial({ color: 0xd1d8d4, roughness: 0.86 });
    const equipPad = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.14, 3.6), padMat);
    equipPad.position.set(0.6, 0.07, -8.8);
    equipPad.receiveShadow = true;
    scene.add(equipPad);

    // Wooden farm perimeter fence along north/west/east
    const fenceWoodMat = new THREE.MeshStandardMaterial({ color: 0xb08a62, roughness: 0.85 });
    const buildFenceRun = (x1: number, z1: number, x2: number, z2: number, posts: number) => {
      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        const px = THREE.MathUtils.lerp(x1, x2, t);
        const pz = THREE.MathUtils.lerp(z1, z2, t);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.18), fenceWoodMat);
        post.position.set(px, 0.525, pz);
        post.castShadow = true;
        scene.add(post);
      }
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const angle = Math.atan2(dx, dz);
      [0.38, 0.78].forEach((ry) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, len), fenceWoodMat);
        rail.position.set((x1 + x2) / 2, ry, (z1 + z2) / 2);
        rail.rotation.y = angle;
        rail.castShadow = true;
        scene.add(rail);
      });
    };
    buildFenceRun(-10.5, -12.0, 10.5, -12.0, 7);
    buildFenceRun(-10.5, -12.0, -10.5, 8.2, 6);
    buildFenceRun(10.5, -12.0, 10.5, 8.2, 6);

    // Background perimeter decorative shade trees (Instanced foliage puffs)
    const bgTreeCoords: [number, number, number][] = [
      [-14.5, -12.8, 1.15],
      [-13.5, -5.2, 0.92],
      [14.2, -11.5, 1.25],
      [14.5, -2.5, 0.96],
      [-14.0, 5.5, 1.05],
      [13.8, 7.0, 1.0],
    ];
    bgTreeCoords.forEach(([tx, tz, sc]) => {
      const tGroup = new THREE.Group();
      const tr = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22 * sc, 0.34 * sc, 2.2 * sc, 8),
        new THREE.MeshStandardMaterial({ color: 0x69492f, roughness: 0.9 }),
      );
      tr.position.y = 1.1 * sc;
      tr.castShadow = true;
      tGroup.add(tr);
      const crownMat = new THREE.MeshStandardMaterial({ color: 0x3b7a41, roughness: 0.78 });
      [
        [0, 2.75, 0, 1.25],
        [-0.7, 2.45, 0.4, 0.85],
        [0.65, 2.5, -0.3, 0.9],
      ].forEach(([cx, cy, cz, cr]) => {
        const c = new THREE.Mesh(new THREE.DodecahedronGeometry(cr * sc, 0), crownMat);
        c.position.set(cx * sc, cy * sc, cz * sc);
        c.castShadow = true;
        tGroup.add(c);
      });
      tGroup.position.set(tx, 0, tz);
      scene.add(tGroup);
    });

    // Clickable object registry
    const clickables: THREE.Object3D[] = [];

    // === Water Storage Tank (Elevated Steel Stand + Translucent Level Window) ===
    const tankGroup = new THREE.Group();
    tankGroup.position.set(2.9, 0.14, -8.8);
    tankGroup.userData = { selectType: 'tank' };

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.72,
      roughness: 0.32,
    });
    // 4 steel legs + platform
    [
      [-0.85, -0.85],
      [0.85, -0.85],
      [-0.85, 0.85],
      [0.85, 0.85],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.14), steelMat);
      leg.position.set(lx, 0.575, lz);
      leg.castShadow = true;
      tankGroup.add(leg);
    });
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.48, 0.12, 24), steelMat);
    platform.position.y = 1.18;
    platform.castShadow = true;
    tankGroup.add(platform);

    // Outer translucent tank shell
    const tankShellMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: isSoftwareGl ? 0.34 : 0.32,
      roughness: 0.18,
      metalness: 0.05,
      clearcoat: 0.8,
      depthWrite: false,
    });
    const tankShell = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.28, 2.7, 28), tankShellMat);
    tankShell.position.y = 2.58;
    tankShell.renderOrder = 3;
    tankGroup.add(tankShell);

    // Structural metallic ribs around tank
    [1.45, 2.55, 3.65].forEach((ry) => {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.045, 8, 28), steelMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = ry;
      tankGroup.add(rib);
    });

    // Top cap & hatch
    const tankRoofMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.38, metalness: 0.25 });
    const tankRoof = new THREE.Mesh(new THREE.CylinderGeometry(1.31, 1.32, 0.18, 28), tankRoofMat);
    tankRoof.position.y = 4.02;
    tankRoof.castShadow = true;
    tankGroup.add(tankRoof);

    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.18, 16), steelMat);
    hatch.position.set(0.35, 4.18, 0.1);
    tankGroup.add(hatch);

    // Inner dynamic water cylinder
    const waterMeshMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.16,
      metalness: 0.08,
      transparent: true,
      opacity: 0.86,
      emissive: 0x0369a1,
      emissiveIntensity: 0.18,
    });
    const tankWaterMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.52, 24), waterMeshMat);
    tankWaterMesh.position.y = 1.26 + 1.26;
    tankWaterMesh.renderOrder = 2;
    tankGroup.add(tankWaterMesh);

    tankGroup.traverse((obj) => {
      obj.userData.selectType = 'tank';
    });
    scene.add(tankGroup);
    clickables.push(tankGroup);

    // === Motorized Water Pump Station & Smart Control Cabinet ===
    const pumpGroup = new THREE.Group();
    pumpGroup.position.set(-1.7, 0.14, -8.8);

    const pumpBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.4), steelMat);
    pumpBase.position.y = 0.08;
    pumpBase.castShadow = true;
    pumpGroup.add(pumpBase);

    const motorBodyMat = new THREE.MeshStandardMaterial({
      color: 0x0f766e,
      metalness: 0.55,
      roughness: 0.34,
    });
    const motorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.92, 18), motorBodyMat);
    motorBody.rotation.z = Math.PI / 2;
    motorBody.position.set(-0.25, 0.56, 0);
    motorBody.castShadow = true;
    pumpGroup.add(motorBody);

    // Cooling fins around motor
    for (let i = -3; i <= 3; i++) {
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.035, 18), motorBodyMat);
      fin.rotation.z = Math.PI / 2;
      fin.position.set(-0.25 + i * 0.11, 0.56, 0);
      pumpGroup.add(fin);
    }

    // Pump volute casing (front discharge housing)
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb48a3a,
      metalness: 0.78,
      roughness: 0.28,
    });
    const volute = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.34, 18), brassMat);
    volute.rotation.z = Math.PI / 2;
    volute.position.set(0.42, 0.56, 0);
    volute.castShadow = true;
    pumpGroup.add(volute);

    // Pressure gauge on top of discharge
    const gaugeNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.36, 8), brassMat);
    gaugeNeck.position.set(0.42, 1.12, 0);
    pumpGroup.add(gaugeNeck);

    const gaugeFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.06, 20),
      new THREE.MeshStandardMaterial({ map: gaugeTex, roughness: 0.25 }),
    );
    gaugeFace.rotation.x = Math.PI / 2;
    gaugeFace.position.set(0.42, 1.38, 0.02);
    pumpGroup.add(gaugeFace);

    // Spinning rotor/fan indicator at rear of motor
    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(-0.76, 0.56, 0);
    const bladeGeo = new THREE.BoxGeometry(0.05, 0.54, 0.08);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.25 });
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(bladeGeo, bladeMat);
      b.rotation.x = (i / 3) * Math.PI;
      rotorGroup.add(b);
    }
    pumpGroup.add(rotorGroup);

    // Control Cabinet Box (ESP32 + Relay) mounted beside pump
    const cabinetMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38, metalness: 0.15 });
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.15, 0.36), cabinetMat);
    cabinet.position.set(-1.55, 1.05, -0.15);
    cabinet.castShadow = true;
    pumpGroup.add(cabinet);

    const cabinetStand = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.65, 10), steelMat);
    cabinetStand.position.set(-1.55, 0.32, -0.15);
    pumpGroup.add(cabinetStand);

    const pumpLedMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      emissive: 0x64748b,
      emissiveIntensity: 0.2,
    });
    const pumpLed = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), pumpLedMat);
    pumpLed.position.set(-1.55, 1.38, 0.05);
    pumpGroup.add(pumpLed);

    pumpGroup.traverse((obj) => {
      obj.userData.selectType = 'pump';
    });
    scene.add(pumpGroup);
    clickables.push(pumpGroup);

    // Main supply PVC pipe from Tank -> Pump -> Central Manifold
    const pvcMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.38,
      metalness: 0.12,
    });
    const supplyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.65, 1.45, -8.8),
      new THREE.Vector3(0.4, 0.85, -8.8),
      new THREE.Vector3(-0.7, 0.68, -8.8),
    ]);
    const supplyPipe = new THREE.Mesh(new THREE.TubeGeometry(supplyCurve, 16, 0.1, 10, false), pvcMat);
    supplyPipe.castShadow = true;
    scene.add(supplyPipe);

    // Main header pipe heading south along central walkway
    const headerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.25, 0.68, -8.2),
      new THREE.Vector3(-1.25, 0.22, -7.2),
      new THREE.Vector3(0, 0.22, -6.5),
      new THREE.Vector3(0, 0.22, 3.2),
    ]);
    const headerPipe = new THREE.Mesh(new THREE.TubeGeometry(headerCurve, 24, 0.095, 10, false), pvcMat);
    headerPipe.castShadow = true;
    scene.add(headerPipe);

    // === Build 4 Raised Garden Zones, Plants, Sensors, Pipes & Sprinklers ===
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.82, metalness: 0.0 });
    const soilMats = new Map<ZoneId, THREE.MeshStandardMaterial>();
    const sensorLedMats = new Map<string, THREE.MeshStandardMaterial>();
    const plantGroups = new Map<string, THREE.Group>();
    const sprinklerRigs: SprinklerRig[] = [];
    const zoneAnchorWorld = new Map<ZoneId, THREE.Vector3>();
    const plantAnchorWorld = new Map<string, THREE.Vector3>();

    stateRef.current.zones.forEach((zone) => {
      const [bx, bz] = zone.bedCenter;
      const [bw, bd] = zone.bedSize;

      const bedGroup = new THREE.Group();
      bedGroup.position.set(bx, 0, bz);
      bedGroup.userData = { selectType: 'zone', zoneId: zone.id };

      // 4 Timber walls forming raised bed
      const wallThick = 0.24;
      const wallHeight = 0.44;
      const wallN = new THREE.Mesh(new THREE.BoxGeometry(bw + wallThick * 2, wallHeight, wallThick), woodMat);
      wallN.position.set(0, wallHeight / 2, -bd / 2 - wallThick / 2);
      wallN.castShadow = true;
      wallN.receiveShadow = true;
      bedGroup.add(wallN);

      const wallS = wallN.clone();
      wallS.position.z = bd / 2 + wallThick / 2;
      bedGroup.add(wallS);

      const wallW = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallHeight, bd), woodMat);
      wallW.position.set(-bw / 2 - wallThick / 2, wallHeight / 2, 0);
      wallW.castShadow = true;
      wallW.receiveShadow = true;
      bedGroup.add(wallW);

      const wallE = wallW.clone();
      wallE.position.x = bw / 2 + wallThick / 2;
      bedGroup.add(wallE);

      // Dynamic soil surface (darkens when moist!)
      const soilMat = new THREE.MeshStandardMaterial({
        map: soilTex,
        color: _drySoilColor.clone(),
        roughness: 0.94,
        metalness: 0.0,
      });
      soilMats.set(zone.id, soilMat);

      const soilPlane = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.34, bd), soilMat);
      soilPlane.position.y = 0.17;
      soilPlane.receiveShadow = true;
      soilPlane.userData = { selectType: 'zone', zoneId: zone.id };
      bedGroup.add(soilPlane);

      // Subtle painted corner strip showing zone color
      const cornerMat = new THREE.MeshStandardMaterial({ color: zone.color, roughness: 0.45 });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.06), cornerMat);
      strip.position.set(0, wallHeight - 0.12, bd / 2 + wallThick + 0.02);
      bedGroup.add(strip);

      scene.add(bedGroup);
      clickables.push(bedGroup);
      zoneAnchorWorld.set(zone.id, new THREE.Vector3(bx, 1.85, bz));

      // Plants inside this bed
      const zonePlants = stateRef.current.plants.filter((p) => p.zoneId === zone.id);
      zonePlants.forEach((plant) => {
        const model = createPlantModel(plant);
        model.position.set(bx + plant.position[0], 0.34, bz + plant.position[1]);
        model.traverse((obj) => {
          obj.userData.selectType = 'plant';
          obj.userData.plantId = plant.id;
          obj.userData.zoneId = zone.id;
        });
        scene.add(model);
        clickables.push(model);
        plantGroups.set(plant.id, model);
        plantAnchorWorld.set(
          plant.id,
          new THREE.Vector3(
            bx + plant.position[0],
            plant.category === 'fruit' ? 2.15 : 1.5,
            bz + plant.position[1],
          ),
        );

        // Soil moisture sensor probe next to each plant
        const sensorGroup = new THREE.Group();
        sensorGroup.position.set(bx + plant.position[0] + 0.48, 0.34, bz + plant.position[1] + 0.25);

        const pcb = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.38, 0.16),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.35 }),
        );
        pcb.position.y = 0.12;
        sensorGroup.add(pcb);

        const capLedMat = new THREE.MeshStandardMaterial({
          color: 0x15803d,
          emissive: 0x15803d,
          emissiveIntensity: 0.55,
        });
        sensorLedMats.set(plant.id, capLedMat);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.18), capLedMat);
        cap.position.y = 0.34;
        sensorGroup.add(cap);

        sensorGroup.traverse((obj) => {
          obj.userData.selectType = 'sensor';
          obj.userData.zoneId = zone.id;
        });
        scene.add(sensorGroup);
        clickables.push(sensorGroup);
      });

      // PVC branch pipe from central header to zone sprinkler riser
      const branchWaterMat = new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        emissive: 0x0284c7,
        emissiveIntensity: 0.0,
        roughness: 0.32,
        metalness: 0.1,
      });
      const branchCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.22, bz),
        new THREE.Vector3(bx * 0.45, 0.22, bz),
        new THREE.Vector3(bx * 0.92, 0.48, bz),
        new THREE.Vector3(bx, 0.54, bz),
      ]);
      const branchPipe = new THREE.Mesh(
        new THREE.TubeGeometry(branchCurve, 18, 0.07, 8, false),
        branchWaterMat,
      );
      branchPipe.castShadow = true;
      scene.add(branchPipe);

      // Solenoid Valve handle near bed entrance
      const valveHandle = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.08, 0.09),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 }),
      );
      const entryX = bx > 0 ? bx - bw / 2 - 0.55 : bx + bw / 2 + 0.55;
      valveHandle.position.set(entryX, 0.46, bz);
      valveHandle.userData = { selectType: 'sprinkler', zoneId: zone.id };
      scene.add(valveHandle);
      clickables.push(valveHandle);

      // Flow pulse beads inside PVC pipe
      const flowDots: { mesh: THREE.Mesh; t: number; curve: THREE.CatmullRomCurve3 }[] = [];
      const dotGeo = new THREE.SphereGeometry(0.088, 8, 8);
      const dotMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      for (let i = 0; i < 4; i++) {
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.visible = false;
        scene.add(dot);
        flowDots.push({ mesh: dot, t: i / 4, curve: branchCurve });
      }

      // Central Rotary Sprinkler Head
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.85, 10), steelMat);
      riser.position.set(bx, 0.72, bz);
      riser.castShadow = true;
      riser.userData = { selectType: 'sprinkler', zoneId: zone.id };
      scene.add(riser);
      clickables.push(riser);

      const headGroup = new THREE.Group();
      headGroup.position.set(bx, 1.16, bz);
      const headHub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.14, 12), brassMat);
      headGroup.add(headHub);
      [-1, 1].forEach((dir) => {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.34, 8), brassMat);
        arm.rotation.z = dir * Math.PI * 0.42;
        arm.position.set(dir * 0.17, 0.04, 0);
        headGroup.add(arm);
      });
      headGroup.traverse((obj) => {
        obj.userData.selectType = 'sprinkler';
        obj.userData.zoneId = zone.id;
      });
      scene.add(headGroup);
      clickables.push(headGroup);

      // Parabolic Water Droplet Particle System
      const count = 140;
      const positions = new Float32Array(count * 3);
      const velocities = new Float32Array(count * 3);
      const ages = new Float32Array(count);
      const lifetimes = new Float32Array(count);
      const origin = new THREE.Vector3(bx, 1.24, bz);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = origin.x;
        positions[i * 3 + 1] = origin.y;
        positions[i * 3 + 2] = origin.z;
        ages[i] = Math.random() * 1.1;
        lifetimes[i] = 0.65 + Math.random() * 0.55;
      }

      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const pMat = new THREE.PointsMaterial({
        color: 0x38bdf8,
        size: 0.13,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const particles = new THREE.Points(pGeo, pMat);
      particles.visible = false;
      particles.frustumCulled = false;
      scene.add(particles);

      sprinklerRigs.push({
        zoneId: zone.id,
        headGroup,
        valveHandle,
        particles,
        positions,
        velocities,
        ages,
        lifetimes,
        origin,
        pipeWaterMat: branchWaterMat,
        flowDots,
      });
    });

    // Pre-compile shaders for GPU users
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // === Raycasting (Click + Throttled Hover) ===
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 70) return;
      lastHoverCheck = now;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, true);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    const onPointerUp = (ev: PointerEvent) => {
      const moved = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (moved > 6) return; // Ignore drags
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, true);
      if (hits.length === 0) {
        setSelected(null);
        return;
      }
      let curr: THREE.Object3D | null = hits[0].object;
      while (curr && !curr.userData.selectType) {
        curr = curr.parent;
      }
      if (!curr) return;
      const st = curr.userData.selectType;
      if (st === 'plant' && curr.userData.plantId) {
        setSelected({ kind: 'plant', id: curr.userData.plantId });
      } else if (st === 'sprinkler' && curr.userData.zoneId) {
        setSelected({ kind: 'sprinkler', zoneId: curr.userData.zoneId });
      } else if (st === 'sensor' && curr.userData.zoneId) {
        setSelected({ kind: 'sensor', zoneId: curr.userData.zoneId });
      } else if (st === 'zone' && curr.userData.zoneId) {
        setSelected({ kind: 'zone', id: curr.userData.zoneId });
      } else if (st === 'pump') {
        setSelected({ kind: 'pump' });
      } else if (st === 'tank') {
        setSelected({ kind: 'tank' });
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize observer for responsive layout
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // Context lost handler
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('การแสดงผล 3D ถูกหยุดชั่วคราว กรุณารีเฟรชหน้าเว็บ');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // === Animation Loop (Software WebGL paced safely via afterDraw) ===
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const updateProjectedLabels = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      const live = stateRef.current;

      zoneLabelEls.current.forEach((el, zid) => {
        if (!showLabelsRef.current) {
          el.style.opacity = '0';
          return;
        }
        const worldPos = zoneAnchorWorld.get(zid as ZoneId);
        if (!worldPos) return;
        _vec3.copy(worldPos).project(camera);
        if (_vec3.z > 1) {
          el.style.opacity = '0';
          return;
        }
        const x = ((_vec3.x + 1) / 2) * w;
        const y = ((-_vec3.y + 1) / 2) * h;
        el.style.opacity = '1';
        el.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });

      plantLabelEls.current.forEach((el, pid) => {
        if (!showLabelsRef.current) {
          el.style.opacity = '0';
          return;
        }
        const worldPos = plantAnchorWorld.get(pid);
        if (!worldPos) return;
        _vec3.copy(worldPos).project(camera);
        if (_vec3.z > 1) {
          el.style.opacity = '0';
          return;
        }
        const x = ((_vec3.x + 1) / 2) * w;
        const y = ((-_vec3.y + 1) / 2) * h;
        el.style.opacity = '1';
        el.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        const pData = live.plants.find((p) => p.id === pid);
        if (pData) {
          const valSpan = el.querySelector('[data-moisture-val]');
          if (valSpan) valSpan.textContent = `${Math.round(pData.moisture)}%`;
          const meta = getMoistureMeta(pData.moisture);
          el.style.borderColor = meta.color;
        }
      });
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.06, Math.max(0.008, (now - lastTime) / 1000));
      lastTime = now;

      const live = stateRef.current;

      // Smooth damped camera preset transitions
      if (cameraGoalRef.current) {
        const g = cameraGoalRef.current;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, g.pos.x, 6.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, g.pos.y, 6.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, g.pos.z, 6.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, g.target.x, 6.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, g.target.y, 6.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, g.target.z, 6.5, dt);
        if (camera.position.distanceTo(g.pos) < 0.08 && controls.target.distanceTo(g.target) < 0.05) {
          cameraGoalRef.current = null;
        }
      }
      controls.update();

      // Update Water Tank visual level
      const fillRatio = THREE.MathUtils.clamp(live.tankLevelPct / 100, 0.02, 1);
      const targetScaleY = fillRatio;
      tankWaterMesh.scale.y = THREE.MathUtils.damp(tankWaterMesh.scale.y, targetScaleY, 4, dt);
      tankWaterMesh.position.y = 1.24 + 1.26 * tankWaterMesh.scale.y;

      // Update Pump rotor & indicator LED
      if (live.pumpOn && !live.emergencyStop) {
        rotorGroup.rotation.x += dt * 16;
        pumpLedMat.color.setHex(0x16a34a);
        pumpLedMat.emissive.setHex(0x16a34a);
        pumpLedMat.emissiveIntensity = 1.1;
      } else if (live.emergencyStop) {
        pumpLedMat.color.setHex(0xdc2626);
        pumpLedMat.emissive.setHex(0xdc2626);
        pumpLedMat.emissiveIntensity = 1.0;
      } else {
        pumpLedMat.color.setHex(0x64748b);
        pumpLedMat.emissive.setHex(0x64748b);
        pumpLedMat.emissiveIntensity = 0.15;
      }

      // Update Zones soil tint, sensor LEDs, pipe water flow & sprinkler particles
      live.zones.forEach((zone) => {
        const avgM = getZoneAverageMoisture(live, zone.id);
        const sMat = soilMats.get(zone.id);
        if (sMat) {
          const wetFactor = THREE.MathUtils.clamp(avgM / 100, 0, 1);
          _soilWorkColor.lerpColors(_drySoilColor, _wetSoilColor, wetFactor);
          sMat.color.copy(_soilWorkColor);
          sMat.roughness = THREE.MathUtils.lerp(0.96, 0.62, wetFactor);
        }
      });

      live.plants.forEach((plant) => {
        const ledMat = sensorLedMats.get(plant.id);
        if (ledMat) {
          const meta = getMoistureMeta(plant.moisture);
          ledMat.color.set(meta.color);
          ledMat.emissive.set(meta.color);
        }
      });

      sprinklerRigs.forEach((rig) => {
        const z = live.zones.find((item) => item.id === rig.zoneId);
        const isFlowing = Boolean(live.pumpOn && !live.emergencyStop && z?.sprinklerOn);

        // Rotate valve handle visually (0 rad = open, PI/2 = closed)
        const targetValveRot = isFlowing ? 0 : Math.PI / 2;
        rig.valveHandle.rotation.y = THREE.MathUtils.damp(
          rig.valveHandle.rotation.y,
          targetValveRot,
          8,
          dt,
        );

        // Glow PVC pipe softly when water flows
        rig.pipeWaterMat.color.setHex(isFlowing ? 0x38bdf8 : 0xdbeafe);
        rig.pipeWaterMat.emissiveIntensity = isFlowing ? 0.28 : 0.0;

        // Animated water flow pulses inside PVC branch
        rig.flowDots.forEach((fd) => {
          fd.mesh.visible = isFlowing;
          if (isFlowing) {
            fd.t = (fd.t + dt * 0.65) % 1;
            fd.curve.getPoint(fd.t, _vec3);
            fd.mesh.position.copy(_vec3);
          }
        });

        rig.particles.visible = isFlowing;
        if (isFlowing) {
          rig.headGroup.rotation.y += dt * 4.5;
          const posArr = rig.positions;
          const velArr = rig.velocities;
          const sprayAngle = rig.headGroup.rotation.y;

          for (let i = 0; i < rig.ages.length; i++) {
            rig.ages[i] += dt;
            if (rig.ages[i] >= rig.lifetimes[i]) {
              rig.ages[i] = 0;
              // Emit from one of the two spinning arms
              const side = i % 2 === 0 ? 1 : -1;
              const angle = sprayAngle + side * (Math.PI * 0.5) + (Math.random() - 0.5) * 0.38;
              const speed = 2.6 + Math.random() * 1.9;
              posArr[i * 3] = rig.origin.x + Math.cos(angle) * 0.16;
              posArr[i * 3 + 1] = rig.origin.y;
              posArr[i * 3 + 2] = rig.origin.z + Math.sin(angle) * 0.16;
              velArr[i * 3] = Math.cos(angle) * speed;
              velArr[i * 3 + 1] = 2.1 + Math.random() * 1.25;
              velArr[i * 3 + 2] = Math.sin(angle) * speed;
            } else {
              velArr[i * 3 + 1] -= 7.6 * dt; // Gravity
              posArr[i * 3] += velArr[i * 3] * dt;
              posArr[i * 3 + 1] = Math.max(0.35, posArr[i * 3 + 1] + velArr[i * 3 + 1] * dt);
              posArr[i * 3 + 2] += velArr[i * 3 + 2] * dt;
            }
          }
          (rig.particles.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        }
      });

      renderer.render(scene, camera);
      updateProjectedLabels();

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      grassTex.dispose();
      soilTex.dispose();
      woodTex.dispose();
      paverTex.dispose();
      gaugeTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Derive selected entity details for crisp inspector drawer
  const selectedPlant =
    selected?.kind === 'plant' ? state.plants.find((p) => p.id === selected.id) : null;
  const selectedZone =
    selected?.kind === 'zone'
      ? state.zones.find((z) => z.id === selected.id)
      : selected?.kind === 'sprinkler' || selected?.kind === 'sensor'
        ? state.zones.find((z) => z.id === selected.zoneId)
        : selectedPlant
          ? state.zones.find((z) => z.id === selectedPlant.zoneId)
          : null;

  if (webglError) {
    return (
      <div className="flex h-full min-h-[340px] w-full flex-col items-center justify-center rounded-2xl border border-[#0F1F17]/10 bg-[#EAF2EC] p-6 text-center">
        <Droplets className="mb-3 h-10 w-10 text-[#15803D]" />
        <p className="text-sm font-semibold text-[#0F1F17]">{webglError}</p>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#DCEFF6] ${
        compact ? 'h-[360px] rounded-2xl border border-[#0F1F17]/10' : 'h-[calc(100vh-5rem)] min-h-[540px] rounded-2xl border border-[#0F1F17]/10'
      }`}
    >
      {/* Dedicated WebGL Mount */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Projected 2D Moisture & Zone Labels (Direct DOM updates, zero frame re-renders) */}
      <div ref={labelLayerRef} className="pointer-events-none absolute inset-0 overflow-hidden">
        {state.zones.map((z) => (
          <div
            key={z.id}
            ref={(el) => {
              if (el) zoneLabelEls.current.set(z.id, el);
              else zoneLabelEls.current.delete(z.id);
            }}
            className="absolute left-0 top-0 rounded-md bg-white/92 px-2 py-0.5 text-[11px] font-semibold text-[#0F1F17] shadow-sm transition-opacity duration-150"
            style={{ opacity: 0, borderBottom: `2px solid ${z.color}` }}
          >
            {z.code} · {z.name}
          </div>
        ))}
        {state.plants.map((p) => {
          const meta = getMoistureMeta(p.moisture);
          return (
            <div
              key={p.id}
              ref={(el) => {
                if (el) plantLabelEls.current.set(p.id, el);
                else plantLabelEls.current.delete(p.id);
              }}
              className="absolute left-0 top-0 rounded-md border bg-white/95 px-1.5 py-0.5 text-[10px] font-semibold text-[#0F1F17] shadow-sm tabular-nums transition-opacity duration-150"
              style={{ opacity: 0, borderColor: meta.color }}
            >
              <span data-moisture-val>{Math.round(p.moisture)}%</span>
            </div>
          );
        })}
      </div>

      {/* Minimal Top-Left Corner Info (No pulsing dots, clean unboxed metadata) */}
      <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-1">
        <div className="hud-surface pointer-events-auto flex items-center gap-3 rounded-xl px-3.5 py-2">
          <div>
            <p className="font-display text-sm font-semibold leading-tight text-[#0F1F17]">
              สวนจำลองอัจฉริยะ 3 มิติ
            </p>
            <p className="text-[11px] text-[#4A6054]">
              คลิกต้นไม้หรืออุปกรณ์เพื่อตรวจสอบ · ลากเพื่อหมุน 360°
            </p>
          </div>
          {compact && onExpandFull && (
            <button
              type="button"
              onClick={onExpandFull}
              className="ml-2 flex items-center gap-1.5 rounded-lg bg-[#15803D] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#166534] whitespace-nowrap shrink-0"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              ขยายเต็มจอ
            </button>
          )}
        </div>
      </div>

      {/* Click Inspector Card (Bottom-Left or Top-Right, only visible when an object is clicked) */}
      {selected && (
        <div className="hud-surface absolute right-4 top-4 z-20 w-[280px] max-w-[calc(100%-2rem)] rounded-2xl p-4">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-[#4A6054]">
                {selected.kind === 'plant' && selectedZone
                  ? `${selectedZone.code} · ${selectedZone.name}`
                  : selected.kind === 'pump'
                    ? 'อุปกรณ์ควบคุมหลัก'
                    : selected.kind === 'tank'
                      ? 'ระบบจ่ายน้ำ'
                      : selected.kind === 'sprinkler'
                        ? 'หัวจ่ายน้ำอัตโนมัติ'
                        : selected.kind === 'sensor'
                          ? 'เซนเซอร์วัดความชื้นในดิน'
                          : 'พื้นที่ปลูก'}
              </p>
              <h4 className="font-display text-base font-semibold text-[#0F1F17]">
                {selectedPlant
                  ? selectedPlant.name
                  : selected.kind === 'pump'
                    ? 'ปั๊มน้ำและตู้ควบคุม ESP32'
                    : selected.kind === 'tank'
                      ? 'ถังเก็บน้ำหลัก'
                      : selected.kind === 'sprinkler' && selectedZone
                        ? `สปริงเกอร์ ${selectedZone.code}`
                        : selected.kind === 'sensor' && selectedZone
                          ? `เซนเซอร์ดิน ${selectedZone.code}`
                          : selectedZone
                            ? `${selectedZone.code}: ${selectedZone.name}`
                            : ''}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="ปิดรายละเอียด"
              className="rounded-lg p-1 text-[#4A6054] hover:bg-[#EAF2EC] hover:text-[#0F1F17]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {selectedPlant && (() => {
            const meta = getMoistureMeta(selectedPlant.moisture);
            return (
              <div className="space-y-3 text-xs">
                <p className="text-[#4A6054]">
                  {selectedPlant.species} · {selectedPlant.description}
                </p>
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-medium">
                    <span>ความชื้นในดิน</span>
                    <span className="font-mono tabular-nums" style={{ color: meta.color }}>
                      {selectedPlant.moisture.toFixed(1)}% · {meta.shortLabel}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5EDE7]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${selectedPlant.moisture}%`, backgroundColor: meta.color }}
                    />
                  </div>
                  <p className="text-[11px] text-[#4A6054]">
                    ช่วงเหมาะสม {selectedPlant.idealMin}–{selectedPlant.idealMax}% · สุขภาพ {Math.round(selectedPlant.health)}%
                  </p>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#4A6054]">
                    ทดลองปรับความชื้นจำลอง
                  </label>
                  <input
                    type="range"
                    min={5}
                    max={98}
                    value={Math.round(selectedPlant.moisture)}
                    onChange={(e) => onSetPlantMoisture(selectedPlant.id, Number(e.target.value))}
                    className="farm-slider hydro-slider w-full"
                  />
                </div>
                {selectedZone && (
                  <button
                    type="button"
                    onClick={() => onToggleZone(selectedZone.id)}
                    className={`w-full rounded-xl px-3 py-2 text-xs font-semibold text-white transition-colors ${
                      selectedZone.sprinklerOn
                        ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                        : 'bg-[#0284C7] hover:bg-[#0369A1]'
                    }`}
                  >
                    {selectedZone.sprinklerOn
                      ? `ปิดสปริงเกอร์ ${selectedZone.code}`
                      : `รดน้ำ ${selectedZone.code} ทันที`}
                  </button>
                )}
              </div>
            );
          })()}

          {!selectedPlant && selectedZone && (selected.kind === 'zone' || selected.kind === 'sprinkler' || selected.kind === 'sensor') && (() => {
            const avg = getZoneAverageMoisture(state, selectedZone.id);
            const meta = getMoistureMeta(avg);
            return (
              <div className="space-y-3 text-xs">
                <p className="text-[#4A6054]">{selectedZone.description}</p>
                <div className="flex items-center justify-between border-y border-[#0F1F17]/10 py-2 tabular-nums">
                  <span className="text-[#4A6054]">ความชื้นเฉลี่ย</span>
                  <span className="font-mono font-semibold" style={{ color: meta.color }}>
                    {avg.toFixed(1)}% · {meta.shortLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between tabular-nums">
                  <span className="text-[#4A6054]">เป้าหมาย / อัตราไหล</span>
                  <span className="font-mono text-[#0F1F17]">
                    {selectedZone.targetMoisture}% · {selectedZone.flowRateLpm} L/m
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleZone(selectedZone.id)}
                  className={`w-full rounded-xl px-3 py-2 text-xs font-semibold text-white transition-colors ${
                    selectedZone.sprinklerOn
                      ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                      : 'bg-[#0284C7] hover:bg-[#0369A1]'
                  }`}
                >
                  {selectedZone.sprinklerOn
                    ? `ปิดสปริงเกอร์ ${selectedZone.code}`
                    : `เปิดสปริงเกอร์ ${selectedZone.code}`}
                </button>
              </div>
            );
          })()}

          {selected.kind === 'pump' && (
            <div className="space-y-3 text-xs">
              <p className="text-[#4A6054]">
                จำลองปั๊มน้ำ DC 12V พร้อมกล่องรีเลย์และบอร์ด ESP32 (โหมดจำลอง ไม่ได้ต่อฮาร์ดแวร์จริง)
              </p>
              <div className="flex items-center justify-between border-y border-[#0F1F17]/10 py-2 tabular-nums">
                <span className="text-[#4A6054]">สถานะปั๊มน้ำ</span>
                <span className={`font-semibold ${state.pumpOn ? 'text-[#15803D]' : 'text-[#4A6054]'}`}>
                  {state.emergencyStop ? 'หยุดฉุกเฉิน' : state.pumpOn ? 'กำลังทำงาน' : 'ปิดอยู่'}
                </span>
              </div>
              <button
                type="button"
                onClick={onTogglePump}
                disabled={state.emergencyStop}
                className={`w-full rounded-xl px-3 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50 ${
                  state.pumpOn
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                    : 'bg-[#15803D] hover:bg-[#166534]'
                }`}
              >
                {state.pumpOn ? 'ปิดปั๊มน้ำหลัก' : 'เปิดปั๊มน้ำหลัก'}
              </button>
            </div>
          )}

          {selected.kind === 'tank' && (
            <div className="space-y-3 text-xs">
              <p className="text-[#4A6054]">
                ถังเก็บน้ำความจุ {state.tankCapacityL.toLocaleString()} ลิตร พร้อมระบบตัดปั๊มเมื่อน้ำต่ำกว่า{' '}
                {state.minTankLevelPct}%
              </p>
              <div className="space-y-1">
                <div className="flex items-center justify-between tabular-nums">
                  <span className="text-[#4A6054]">ปริมาณน้ำคงเหลือ</span>
                  <span className="font-mono font-semibold text-[#0284C7]">
                    {state.tankLevelPct.toFixed(1)}% ({Math.round((state.tankLevelPct / 100) * state.tankCapacityL)} ลิตร)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E5EDE7]">
                  <div
                    className="h-full rounded-full bg-[#0284C7] transition-all duration-300"
                    style={{ width: `${state.tankLevelPct}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={onRefillTank}
                className="w-full rounded-xl bg-[#0284C7] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1]"
              >
                เติมน้ำจำลองให้เต็ม 100%
              </button>
            </div>
          )}
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      {!compact && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 flex w-[min(940px,95vw)] -translate-x-1/2 flex-col items-center">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="hud-surface pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-t-xl rounded-b-md px-3 py-1 text-[11px] font-medium text-[#0F1F17] hover:bg-white whitespace-nowrap shrink-0"
          >
            {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            {dockOpen ? 'ซ่อนแถบควบคุม' : 'แสดงแถบควบคุม'}
          </button>

          {dockOpen && (
            <div className="hud-surface pointer-events-auto flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
              {/* Camera Views */}
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    ['iso', 'Isometric'],
                    ['top', 'Top View'],
                    ['pump', 'ปั๊มน้ำ'],
                    ['tank', 'ถังน้ำ'],
                  ] as [CameraPreset, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => moveCameraToPreset(key)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activePreset === key
                        ? 'bg-[#0F1F17] text-white'
                        : 'bg-[#F0F5F1] text-[#334B3E] hover:bg-[#E1EBE3]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleZoom(0.8)}
                  aria-label="ซูมเข้า"
                  title="ซูมเข้า"
                  className="rounded-lg bg-[#F0F5F1] p-1.5 text-[#334B3E] hover:bg-[#E1EBE3]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleZoom(1.25)}
                  aria-label="ซูมออก"
                  title="ซูมออก"
                  className="rounded-lg bg-[#F0F5F1] p-1.5 text-[#334B3E] hover:bg-[#E1EBE3]"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveCameraToPreset('iso')}
                  aria-label="รีเซ็ตมุมกล้อง"
                  title="รีเซ็ตมุมกล้อง"
                  className="rounded-lg bg-[#F0F5F1] p-1.5 text-[#334B3E] hover:bg-[#E1EBE3]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Zone & Pump Quick Actions */}
              <div className="flex flex-wrap items-center gap-1.5">
                {state.zones.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => onToggleZone(z.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      z.sprinklerOn && state.pumpOn
                        ? 'bg-[#0284C7] text-white'
                        : 'bg-[#F0F5F1] text-[#334B3E] hover:bg-[#E1EBE3]'
                    }`}
                  >
                    {z.code.replace('Zone ', 'Z')}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={onTogglePump}
                  disabled={state.emergencyStop}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 ${
                    state.pumpOn ? 'bg-[#DC2626] hover:bg-[#B91C1C]' : 'bg-[#15803D] hover:bg-[#166534]'
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  {state.pumpOn ? 'ปิดปั๊ม' : 'เปิดปั๊ม'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowLabels((v) => !v)}
                  className="flex items-center gap-1 rounded-lg bg-[#F0F5F1] px-2.5 py-1.5 text-xs font-medium text-[#334B3E] hover:bg-[#E1EBE3] whitespace-nowrap shrink-0"
                  title="แสดง/ซ่อนป้ายความชื้น"
                >
                  {showLabels ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  <Tag className="h-3 w-3" />
                </button>

                <div className="flex items-center rounded-lg bg-[#F0F5F1] p-0.5 text-[11px] font-mono tabular-nums">
                  {([1, 5, 20] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onSetSimSpeed(spd)}
                      className={`rounded-md px-2 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                        state.simSpeed === spd ? 'bg-white text-[#0F1F17] shadow-xs' : 'text-[#4A6054]'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
