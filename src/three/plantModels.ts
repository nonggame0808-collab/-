import * as THREE from 'three';
import { PlantData } from '../types/farm';

const STEM_MAT = new THREE.MeshStandardMaterial({
  color: 0x3f7d3a,
  roughness: 0.78,
  metalness: 0.0,
});

const DARK_TRUNK_MAT = new THREE.MeshStandardMaterial({
  color: 0x6b4a2e,
  roughness: 0.9,
  metalness: 0.0,
});

const LEAF_BASE_MAT = new THREE.MeshStandardMaterial({
  color: 0x2f8f46,
  roughness: 0.62,
  metalness: 0.0,
});

const LEAF_BRIGHT_MAT = new THREE.MeshStandardMaterial({
  color: 0x4ca64a,
  roughness: 0.58,
  metalness: 0.0,
});

const LEAF_DEEP_MAT = new THREE.MeshStandardMaterial({
  color: 0x1e6b43,
  roughness: 0.52,
  metalness: 0.02,
});

function createPetalRing(
  count: number,
  radius: number,
  petalMat: THREE.Material,
  centerMat: THREE.Material,
  petalScale: [number, number, number],
  tilt = 0.25,
): THREE.Group {
  const head = new THREE.Group();
  const petalGeo = new THREE.SphereGeometry(0.11, 8, 8);
  petalGeo.scale(petalScale[0], petalScale[1], petalScale[2]);

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, petalMat);
    petal.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    petal.rotation.y = -angle;
    petal.rotation.z = tilt;
    petal.castShadow = true;
    head.add(petal);
  }

  const center = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.65, 10, 8), centerMat);
  center.scale.y = 0.55;
  center.position.y = 0.02;
  head.add(center);

  return head;
}

function buildFlowerPlant(variant: number): THREE.Group {
  const g = new THREE.Group();
  const palette = [
    { petal: 0xf59e0b, center: 0xb45309, height: 0.78 }, // ดาวเรือง
    { petal: 0xe11d48, center: 0x881337, height: 0.92 }, // กุหลาบ
    { petal: 0xfacc15, center: 0x451a03, height: 1.2 }, // ทานตะวันแคระ
    { petal: 0xf43f5e, center: 0xfef08a, height: 0.98 }, // ชบา
  ][variant % 4];

  const petalMat = new THREE.MeshStandardMaterial({
    color: palette.petal,
    roughness: 0.55,
    metalness: 0.0,
  });
  const centerMat = new THREE.MeshStandardMaterial({
    color: palette.center,
    roughness: 0.85,
  });

  // Ground foliage collar (5 leaves)
  const leafGeo = new THREE.SphereGeometry(0.18, 8, 6);
  leafGeo.scale(1.5, 0.25, 0.7);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const leaf = new THREE.Mesh(leafGeo, LEAF_BASE_MAT);
    leaf.position.set(Math.cos(a) * 0.2, 0.14, Math.sin(a) * 0.2);
    leaf.rotation.y = -a;
    leaf.rotation.z = -0.35;
    leaf.castShadow = true;
    g.add(leaf);
  }

  // Multi-stem cluster
  const offsets: [number, number, number][] = [
    [0, 0, palette.height],
    [0.18, 0.12, palette.height * 0.76],
    [-0.17, -0.1, palette.height * 0.82],
  ];

  offsets.forEach(([ox, oz, h], idx) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.036, h, 8), STEM_MAT);
    stem.position.set(ox, h / 2, oz);
    stem.rotation.z = -ox * 0.45;
    stem.rotation.x = oz * 0.45;
    stem.castShadow = true;
    g.add(stem);

    const head = createPetalRing(
      variant === 2 ? 10 : 7,
      idx === 0 ? 0.17 : 0.13,
      petalMat,
      centerMat,
      variant === 2 ? [1.6, 0.28, 0.65] : [1.15, 0.52, 0.92],
      0.22,
    );
    head.position.set(ox * 1.18, h + 0.03, oz * 1.18);
    head.rotation.x = idx === 0 ? 0.22 : 0.35;
    g.add(head);
  });

  return g;
}

function buildOrnamentalPlant(variant: number): THREE.Group {
  const g = new THREE.Group();

  // Base terracotta saucer ring to frame ornamental specimens cleanly
  const potMat = new THREE.MeshStandardMaterial({
    color: variant % 2 === 0 ? 0xc27a52 : 0xd6d3d1,
    roughness: 0.78,
  });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.26, 12), potMat);
  pot.position.y = 0.13;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.035, 8, 16), potMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.26;
  g.add(rim);

  const soilCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.04, 12),
    new THREE.MeshStandardMaterial({ color: 0x4b3322, roughness: 0.95 }),
  );
  soilCap.position.y = 0.24;
  g.add(soilCap);

  if (variant === 0) {
    // มอนสเตอร่า (broad fanned heart-like leaves on slender stalks)
    const leafGeo = new THREE.SphereGeometry(0.24, 10, 6);
    leafGeo.scale(1.15, 0.16, 1.35);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.62, 6), STEM_MAT);
      stalk.position.set(Math.cos(a) * 0.14, 0.5, Math.sin(a) * 0.14);
      stalk.rotation.z = -Math.cos(a) * 0.4;
      stalk.rotation.x = Math.sin(a) * 0.4;
      g.add(stalk);

      const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? LEAF_DEEP_MAT : LEAF_BASE_MAT);
      leaf.position.set(Math.cos(a) * 0.34, 0.72 + (i % 2) * 0.14, Math.sin(a) * 0.34);
      leaf.rotation.y = -a + Math.PI / 2;
      leaf.rotation.x = 0.35;
      leaf.castShadow = true;
      g.add(leaf);
    }
  } else if (variant === 1) {
    // เฟิร์นข้าหลวง (rosette of arching sword fronds)
    const frondGeo = new THREE.ConeGeometry(0.11, 0.72, 5);
    frondGeo.scale(1.2, 1, 0.22);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const frond = new THREE.Mesh(frondGeo, i % 2 === 0 ? LEAF_BRIGHT_MAT : LEAF_BASE_MAT);
      frond.position.set(Math.cos(a) * 0.22, 0.54, Math.sin(a) * 0.22);
      frond.rotation.y = -a + Math.PI / 2;
      frond.rotation.x = 0.68;
      frond.castShadow = true;
      g.add(frond);
    }
  } else if (variant === 2) {
    // ลิ้นมังกร (vertical sharp variegated blades)
    const bladeGeo = new THREE.ConeGeometry(0.085, 0.92, 4);
    bladeGeo.scale(1.1, 1, 0.26);
    const snakeMat = new THREE.MeshStandardMaterial({
      color: 0x3b7a4a,
      roughness: 0.42,
      metalness: 0.05,
    });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.14;
      const blade = new THREE.Mesh(bladeGeo, snakeMat);
      blade.position.set(Math.cos(a) * r, 0.66 - (i % 2) * 0.08, Math.sin(a) * r);
      blade.rotation.y = a;
      blade.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
      blade.castShadow = true;
      g.add(blade);
    }
  } else {
    // ไทรใบสักแคระ (miniature indoor tree)
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.85, 8), DARK_TRUNK_MAT);
    trunk.position.y = 0.65;
    trunk.castShadow = true;
    g.add(trunk);

    const canopyOffsets: [number, number, number, number][] = [
      [0, 1.12, 0, 0.34],
      [0.2, 0.98, 0.14, 0.24],
      [-0.22, 1.02, -0.1, 0.25],
      [0.05, 1.28, -0.12, 0.22],
    ];
    canopyOffsets.forEach(([x, y, z, rad], i) => {
      const leaf = new THREE.Mesh(
        new THREE.DodecahedronGeometry(rad, 0),
        i % 2 === 0 ? LEAF_DEEP_MAT : LEAF_BASE_MAT,
      );
      leaf.scale.set(1.1, 0.85, 1.1);
      leaf.position.set(x, y, z);
      leaf.castShadow = true;
      g.add(leaf);
    });
  }

  return g;
}

function buildVegetablePlant(variant: number): THREE.Group {
  const g = new THREE.Group();

  if (variant === 0) {
    // ผักกาดหอม (layered crispy rosette)
    const leafGeo = new THREE.SphereGeometry(0.19, 8, 6);
    leafGeo.scale(1.1, 0.55, 1.25);
    const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.62 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const leaf = new THREE.Mesh(leafGeo, lettuceMat);
      leaf.position.set(Math.cos(a) * 0.19, 0.16, Math.sin(a) * 0.19);
      leaf.rotation.y = -a;
      leaf.rotation.z = -0.35;
      leaf.castShadow = true;
      g.add(leaf);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), LEAF_BRIGHT_MAT);
    core.scale.y = 0.85;
    core.position.y = 0.22;
    g.add(core);
  } else if (variant === 1) {
    // มะเขือเทศราชินี (bamboo stake + leafy vine + bright red cherry tomatoes)
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.28, 6), DARK_TRUNK_MAT);
    stake.position.y = 0.64;
    stake.castShadow = true;
    g.add(stake);

    const clusterPositions: [number, number, number][] = [
      [0.14, 0.42, 0.12],
      [-0.15, 0.65, 0.08],
      [0.12, 0.88, -0.1],
      [-0.08, 1.08, 0.06],
    ];
    const tomatoMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.26,
      metalness: 0.05,
    });
    clusterPositions.forEach(([x, y, z]) => {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), LEAF_BASE_MAT);
      bush.position.set(x, y, z);
      bush.castShadow = true;
      g.add(bush);

      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), tomatoMat);
      fruit.position.set(x * 1.45, y - 0.06, z * 1.45 + 0.08);
      g.add(fruit);
    });
  } else if (variant === 2) {
    // โหระพา (fragrant bushy herb)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.48, 6), STEM_MAT);
      stem.position.set(Math.cos(a) * 0.12, 0.24, Math.sin(a) * 0.12);
      g.add(stem);

      const tuft = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.18, 0),
        i % 2 === 0 ? LEAF_BASE_MAT : LEAF_BRIGHT_MAT,
      );
      tuft.scale.set(1.0, 0.8, 1.0);
      tuft.position.set(Math.cos(a) * 0.18, 0.46 + (i % 2) * 0.08, Math.sin(a) * 0.18);
      tuft.castShadow = true;
      g.add(tuft);
    }
  } else {
    // พริกขี้หนูสวน (bushy stem with tiny red/green peppers)
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.52, 6), STEM_MAT);
    stem.position.y = 0.26;
    g.add(stem);

    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), LEAF_BASE_MAT);
    canopy.scale.set(1.1, 0.85, 1.1);
    canopy.position.y = 0.58;
    canopy.castShadow = true;
    g.add(canopy);

    const chiliMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const pod = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 6), chiliMat);
      pod.position.set(Math.cos(a) * 0.28, 0.48 + (i % 2) * 0.12, Math.sin(a) * 0.28);
      pod.rotation.x = Math.PI;
      g.add(pod);
    }
  }

  return g;
}

function buildFruitTree(variant: number): THREE.Group {
  const g = new THREE.Group();
  const fruitPalette = [
    { color: 0xfbbf24, radius: 0.085, scaleY: 1.35 }, // มะม่วง
    { color: 0xf97316, radius: 0.075, scaleY: 1.0 }, // ส้มจี๊ด
    { color: 0x84cc16, radius: 0.085, scaleY: 0.95 }, // ฝรั่ง
    { color: 0x4d7c0f, radius: 0.068, scaleY: 1.05 }, // มะนาว
  ][variant % 4];

  // Sturdy trunk with gentle natural bend
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.115, 0.98, 9), DARK_TRUNK_MAT);
  trunk.position.y = 0.49;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // 2 secondary branches
  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.06, 0.48, 7), DARK_TRUNK_MAT);
  b1.position.set(0.16, 0.88, 0.05);
  b1.rotation.z = -0.62;
  g.add(b1);

  const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.06, 0.45, 7), DARK_TRUNK_MAT);
  b2.position.set(-0.14, 0.92, -0.06);
  b2.rotation.z = 0.56;
  g.add(b2);

  // Layered canopy clusters
  const lobes: [number, number, number, number][] = [
    [0, 1.34, 0, 0.48],
    [0.32, 1.18, 0.16, 0.34],
    [-0.3, 1.22, -0.14, 0.36],
    [0.08, 1.56, -0.12, 0.3],
    [-0.14, 1.14, 0.28, 0.3],
  ];
  lobes.forEach(([x, y, z, rad], idx) => {
    const lobe = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rad, 0),
      idx % 2 === 0 ? LEAF_DEEP_MAT : LEAF_BASE_MAT,
    );
    lobe.scale.set(1.06, 0.88, 1.06);
    lobe.position.set(x, y, z);
    lobe.castShadow = true;
    lobe.receiveShadow = true;
    g.add(lobe);
  });

  // Visible hanging fruits
  const fruitMat = new THREE.MeshStandardMaterial({
    color: fruitPalette.color,
    roughness: 0.32,
    metalness: 0.04,
  });
  const fruitPos: [number, number, number][] = [
    [0.38, 1.06, 0.24],
    [-0.34, 1.1, 0.14],
    [0.12, 1.16, -0.34],
    [-0.16, 1.44, 0.26],
    [0.24, 1.42, -0.22],
  ];
  fruitPos.forEach(([x, y, z]) => {
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(fruitPalette.radius, 10, 8), fruitMat);
    fruit.scale.y = fruitPalette.scaleY;
    fruit.position.set(x, y, z);
    fruit.castShadow = true;
    g.add(fruit);
  });

  return g;
}

export function createPlantModel(plant: PlantData): THREE.Group {
  let model: THREE.Group;
  switch (plant.category) {
    case 'flower':
      model = buildFlowerPlant(plant.variant);
      break;
    case 'ornamental':
      model = buildOrnamentalPlant(plant.variant);
      break;
    case 'vegetable':
      model = buildVegetablePlant(plant.variant);
      break;
    case 'fruit':
      model = buildFruitTree(plant.variant);
      break;
  }

  model.scale.setScalar(plant.scale);
  model.userData = {
    selectType: 'plant',
    plantId: plant.id,
    zoneId: plant.zoneId,
  };
  return model;
}
