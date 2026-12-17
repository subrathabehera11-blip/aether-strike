import * as THREE from '../vendor/three.module.js';

export const SHIPS = {
    valkyrie: {
        id: 'valkyrie',
        name: 'XF-29 VALKYRIE',
        role: 'Multirole Stealth Interceptor',
        thumb: '/static/assets/jets/jet_valkyrie.png',
        description:
            'Chined 6th-gen stealth airframe with variable-geometry swept wings that tuck past Mach 1.2 & twin 3D thrust-vectoring nozzles.',
        stats: { speed: 86, firepower: 84, hull: 82, agility: 90 },
        tuning: {
            maxHp: 120,
            speedMult: 1.0,
            fireRate: 0.105,
            damage: 25,
            boostRegen: 1.05,
            maneuver: 1.12,
            gunCount: 2,
        },
        muzzles: [
            new THREE.Vector3(-1.35, -0.1, -1.8),
            new THREE.Vector3(1.35, -0.1, -1.8),
        ],
        wingtips: [
            new THREE.Vector3(-3.65, 0.02, 1.05),
            new THREE.Vector3(3.65, 0.02, 1.05),
        ],
    },
    phantom: {
        id: 'phantom',
        name: 'X-09 PHANTOM',
        role: 'Forward-Swept Hyper-Agility Jet',
        thumb: '/static/assets/jets/jet_phantom.png',
        description:
            'Cranked forward-swept wings, agile steering canards, and overclocked vectoring thrusters built for tight canyon hairpins.',
        stats: { speed: 98, firepower: 78, hull: 70, agility: 98 },
        tuning: {
            maxHp: 100,
            speedMult: 1.16,
            fireRate: 0.082,
            damage: 21,
            boostRegen: 1.48,
            maneuver: 1.28,
            gunCount: 2,
        },
        muzzles: [
            new THREE.Vector3(-1.1, -0.08, -2.1),
            new THREE.Vector3(1.1, -0.08, -2.1),
        ],
        wingtips: [
            new THREE.Vector3(-3.7, 0.04, -0.65),
            new THREE.Vector3(3.7, 0.04, -0.65),
        ],
    },
    titan: {
        id: 'titan',
        name: 'ADF-88 AEGIS',
        role: 'Heavy Twin-Boom Gunship',
        thumb: '/static/assets/jets/jet_titan.png',
        description:
            'Armored twin-boom prototype carrying wingtip plasma railgun pods, dorsal quad missile bays, and triple afterburner cores.',
        stats: { speed: 74, firepower: 98, hull: 100, agility: 76 },
        tuning: {
            maxHp: 160,
            speedMult: 0.93,
            fireRate: 0.14,
            damage: 20,
            boostRegen: 0.9,
            maneuver: 0.92,
            gunCount: 3,
        },
        muzzles: [
            new THREE.Vector3(-2.35, -0.06, -1.55),
            new THREE.Vector3(0, -0.22, -2.75),
            new THREE.Vector3(2.35, -0.06, -1.55),
        ],
        wingtips: [
            new THREE.Vector3(-4.0, 0.06, 0.85),
            new THREE.Vector3(4.0, 0.06, 0.85),
        ],
    },
};

// Tints designed to multiply cleanly with jet_hull_albedo.png without crushing panel detail
export const PAINT_LIVERIES = [
    { id: 'carbon', name: 'Stealth Carbon', primary: 0xb4c0cf, accent: 0x00e5ff, trim: 0x454f62 },
    { id: 'arctic', name: 'Arctic Ghost', primary: 0xf0f5fc, accent: 0x18b4ff, trim: 0x62738c },
    { id: 'cobalt', name: 'Midnight Cobalt', primary: 0x6a9cff, accent: 0x29f0ff, trim: 0x2d4880 },
    { id: 'crimson', name: 'Crimson Ace', primary: 0xf0566b, accent: 0xffb338, trim: 0x5c2230 },
    { id: 'desert', name: 'Desert Titanium', primary: 0xe3c89c, accent: 0xffcf40, trim: 0x665640 },
    { id: 'cybergold', name: 'Cyber Gold', primary: 0xf7cf65, accent: 0xff52d9, trim: 0x5c4424 },
];

export const THRUSTER_COLORS = [
    { id: 'cyan', name: 'Mach Ion Blue', core: 0xf2ffff, glow: 0x29b6ff, diamond: 0xa48bff, css: '#29b6ff' },
    { id: 'gold', name: 'Solar Afterburner', core: 0xfffbe6, glow: 0xffaa1d, diamond: 0xffe082, css: '#ffaa1d' },
    { id: 'crimson', name: 'Crimson Plasma', core: 0xffe8ee, glow: 0xff3366, diamond: 0xff80a8, css: '#ff3366' },
    { id: 'emerald', name: 'Aether Emerald', core: 0xe8fff5, glow: 0x16ff98, diamond: 0x8cffd0, css: '#16ff98' },
];

function createWingMesh(points, depth, material) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
        shape.lineTo(points[i][0], points[i][1]);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.032,
        bevelSize: 0.035,
        bevelSegments: 2,
    });
    geo.rotateX(-Math.PI * 0.5);
    geo.translate(0, -depth * 0.5, 0);

    // Scale UVs cleanly so jet_hull_albedo panel seams fit wing chords crisply
    const uv = geo.attributes.uv;
    if (uv) {
        for (let i = 0; i < uv.count; i++) {
            uv.setXY(i, uv.getX(i) * 0.34, uv.getY(i) * 0.34);
        }
        uv.needsUpdate = true;
    }
    return new THREE.Mesh(geo, material);
}

function makeMaterials(livery, thruster, hullTextures) {
    const texOpts = hullTextures || {};
    const hullMat = new THREE.MeshPhysicalMaterial({
        color: livery.primary,
        map: texOpts.map || null,
        bumpMap: texOpts.bumpMap || null,
        bumpScale: 0.04,
        roughnessMap: texOpts.roughnessMap || null,
        metalness: 0.86,
        roughness: texOpts.roughnessMap ? 0.55 : 0.25,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 2.2,
    });
    const trimMat = new THREE.MeshPhysicalMaterial({
        color: livery.trim,
        map: texOpts.map || null,
        bumpMap: texOpts.bumpMap || null,
        bumpScale: 0.03,
        metalness: 0.84,
        roughness: 0.34,
        clearcoat: 0.8,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.8,
    });
    const accentMat = new THREE.MeshBasicMaterial({
        color: livery.accent,
        toneMapped: false,
    });
    const canopyMat = new THREE.MeshPhysicalMaterial({
        color: 0x0d2138,
        emissive: 0x10446c,
        emissiveIntensity: 0.72,
        metalness: 0.3,
        roughness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        transparent: true,
        opacity: 0.88,
        envMapIntensity: 2.4,
    });
    const hudGlowMat = new THREE.MeshBasicMaterial({
        color: 0x24f0ff,
        toneMapped: false,
    });
    const engineOuterMat = new THREE.MeshBasicMaterial({
        color: thruster.glow,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
    });
    const engineDiamondMat = new THREE.MeshBasicMaterial({
        color: thruster.diamond,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
    });
    const engineCoreMat = new THREE.MeshBasicMaterial({
        color: thruster.core,
        toneMapped: false,
    });
    return {
        hullMat,
        trimMat,
        accentMat,
        canopyMat,
        hudGlowMat,
        engineOuterMat,
        engineDiamondMat,
        engineCoreMat,
    };
}

function addVectoringThruster(parent, x, y, z, radius, mats, thrusterList, vectorNozzles, isRectangular = false) {
    const nozzlePivot = new THREE.Group();
    nozzlePivot.position.set(x, y, z);
    parent.add(nozzlePivot);

    const nozzleMesh = isRectangular
        ? new THREE.Mesh(new THREE.BoxGeometry(radius * 2.1, radius * 1.3, 0.62), mats.trimMat)
        : new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.92, radius * 1.18, 0.64, 12), mats.trimMat);
    if (!isRectangular) nozzleMesh.rotation.x = Math.PI * 0.5;
    nozzlePivot.add(nozzleMesh);

    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.86, 0.045, 8, 16),
        mats.engineOuterMat
    );
    ring.position.set(0, 0, 0.28);
    nozzlePivot.add(ring);

    const flameGroup = new THREE.Group();
    flameGroup.position.set(0, 0, 0.3);

    const outerGeo = new THREE.ConeGeometry(radius * 0.9, 2.7, 12);
    outerGeo.rotateX(Math.PI * 0.5);
    outerGeo.translate(0, 0, 1.35);
    const outerCone = new THREE.Mesh(outerGeo, mats.engineOuterMat);

    const coreGeo = new THREE.ConeGeometry(radius * 0.44, 1.55, 10);
    coreGeo.rotateX(Math.PI * 0.5);
    coreGeo.translate(0, 0, 0.78);
    const coreCone = new THREE.Mesh(coreGeo, mats.engineCoreMat);

    // 3 Mach Shock Diamonds inside exhaust stream
    const diamonds = [];
    for (let d = 0; d < 3; d++) {
        const dMesh = new THREE.Mesh(
            new THREE.OctahedronGeometry(radius * (0.48 - d * 0.08), 0),
            mats.engineDiamondMat
        );
        dMesh.scale.set(0.85, 0.85, 1.65);
        dMesh.position.set(0, 0, 0.68 + d * 0.62);
        flameGroup.add(dMesh);
        diamonds.push(dMesh);
    }

    flameGroup.add(outerCone, coreCone);
    nozzlePivot.add(flameGroup);
    thrusterList.push({ flameGroup, diamonds });
    vectorNozzles.push(nozzlePivot);
}

export function buildStarfighter(shipId, liveryIdx = 0, thrusterIdx = 0, hullTextures = null) {
    const spec = SHIPS[shipId] || SHIPS.valkyrie;
    const livery = PAINT_LIVERIES[liveryIdx % PAINT_LIVERIES.length];
    const thruster = THRUSTER_COLORS[thrusterIdx % THRUSTER_COLORS.length];
    const mats = makeMaterials(livery, thruster, hullTextures);

    const root = new THREE.Group();
    const model = new THREE.Group();
    root.add(model);

    const thrusters = [];
    const vectorNozzles = [];
    const sweepWings = { left: null, right: null };
    const canards = { left: null, right: null };
    const ailerons = { left: null, right: null };

    if (spec.id === 'valkyrie') {
        // Chined diamond stealth nose cone + blended strake fuselage
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.46, 3.0, 4), mats.hullMat);
        nose.rotation.x = -Math.PI * 0.5;
        nose.rotation.z = Math.PI * 0.25;
        nose.scale.set(1.45, 0.65, 1.0);
        nose.position.set(0, -0.02, -2.75);
        model.add(nose);

        const body = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.52, 3.45), mats.hullMat);
        body.position.set(0, 0, 0.08);
        model.add(body);

        const strakeL = createWingMesh([[0.48, -1.65], [1.18, -0.4], [1.15, 0.55], [0.48, 0.55]], 0.14, mats.hullMat);
        strakeL.scale.x = -1;
        const strakeR = createWingMesh([[0.48, -1.65], [1.18, -0.4], [1.15, 0.55], [0.48, 0.55]], 0.14, mats.hullMat);
        model.add(strakeL, strakeR);

        // COFFIN-style futuristic canopy + glowing HUD visor
        const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), mats.canopyMat);
        canopy.scale.set(0.88, 0.62, 2.2);
        canopy.position.set(0, 0.34, -0.82);
        const cockpitHud = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.04), mats.hudGlowMat);
        cockpitHud.position.set(0, 0.34, -1.35);
        model.add(canopy, cockpitHud);

        // Variable-geometry swept wings pivoted at wing roots
        const pivotL = new THREE.Group();
        pivotL.position.set(-0.95, 0, -0.25);
        const wingL = createWingMesh([[0, -0.55], [2.75, 0.95], [2.55, 1.45], [0, 0.95]], 0.08, mats.hullMat);
        wingL.scale.x = -1;
        const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.85), mats.accentMat);
        stripL.position.set(-2.55, 0.05, 1.15);
        pivotL.add(wingL, stripL);

        const pivotR = new THREE.Group();
        pivotR.position.set(0.95, 0, -0.25);
        const wingR = createWingMesh([[0, -0.55], [2.75, 0.95], [2.55, 1.45], [0, 0.95]], 0.08, mats.hullMat);
        const stripR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.85), mats.accentMat);
        stripR.position.set(2.55, 0.05, 1.15);
        pivotR.add(wingR, stripR);

        model.add(pivotL, pivotR);
        sweepWings.left = pivotL;
        sweepWings.right = pivotR;

        // Horizontal tailerons + animated control flaps
        ailerons.left = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.65), mats.trimMat);
        ailerons.left.position.set(-1.35, 0.0, 1.52);
        ailerons.left.rotation.y = 0.25;
        ailerons.right = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.65), mats.trimMat);
        ailerons.right.position.set(1.35, 0.0, 1.52);
        ailerons.right.rotation.y = -0.25;
        model.add(ailerons.left, ailerons.right);

        for (const side of [-1, 1]) {
            // Twin outward-canted vertical stabilizers
            const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 1.18), mats.hullMat);
            fin.position.set(side * 0.78, 0.48, 1.28);
            fin.rotation.z = side * -0.38;
            model.add(fin);

            // Cheek air intakes
            const intake = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 1.6), mats.trimMat);
            intake.position.set(side * 0.74, -0.1, -0.65);
            const intakeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), mats.accentMat);
            intakeGlow.position.set(side * 0.74, -0.1, -1.46);
            model.add(intake, intakeGlow);

            addVectoringThruster(model, side * 0.52, -0.02, 1.88, 0.24, mats, thrusters, vectorNozzles, false);
        }
    } else if (spec.id === 'phantom') {
        // Needle pitot + angular stealth nose
        const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 0.9, 6), mats.trimMat);
        pitot.rotation.x = -Math.PI * 0.5;
        pitot.position.set(0, -0.02, -4.3);
        model.add(pitot);

        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3.3, 4), mats.hullMat);
        nose.rotation.x = -Math.PI * 0.5;
        nose.rotation.z = Math.PI * 0.25;
        nose.scale.set(1.35, 0.58, 1.0);
        nose.position.set(0, 0, -2.55);
        model.add(nose);

        const core = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.44, 3.4), mats.hullMat);
        core.position.set(0, 0, 0.15);
        model.add(core);

        const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 10), mats.canopyMat);
        canopy.scale.set(0.86, 0.56, 2.25);
        canopy.position.set(0, 0.28, -0.78);
        const cockpitHud = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.04), mats.hudGlowMat);
        cockpitHud.position.set(0, 0.29, -1.28);
        model.add(canopy, cockpitHud);

        // Cranked forward-swept stealth wings
        const fwdL = createWingMesh([[0.55, 0.05], [3.75, -0.9], [3.4, -0.25], [0.55, 1.05]], 0.07, mats.hullMat);
        fwdL.scale.x = -1;
        const fwdR = createWingMesh([[0.55, 0.05], [3.75, -0.9], [3.4, -0.25], [0.55, 1.05]], 0.07, mats.hullMat);
        model.add(fwdL, fwdR);

        // Forward steering canards
        const canL = createWingMesh([[0.48, -1.55], [1.65, -1.15], [1.45, -0.82], [0.48, -0.95]], 0.06, mats.trimMat);
        canL.scale.x = -1;
        const canR = createWingMesh([[0.48, -1.55], [1.65, -1.15], [1.45, -0.82], [0.48, -0.95]], 0.06, mats.trimMat);
        model.add(canL, canR);
        canards.left = canL;
        canards.right = canR;

        ailerons.left = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 0.3), mats.trimMat);
        ailerons.left.position.set(-2.0, 0, 0.55);
        ailerons.right = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 0.3), mats.trimMat);
        ailerons.right.position.set(2.0, 0, 0.55);
        model.add(ailerons.left, ailerons.right);

        for (const side of [-1, 1]) {
            const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.78, 1.28), mats.trimMat);
            vTail.position.set(side * 0.94, 0.4, 1.32);
            vTail.rotation.z = side * -0.52;
            model.add(vTail);

            const edgeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 2.5), mats.accentMat);
            edgeStrip.position.set(side * 2.1, 0.04, -0.45);
            edgeStrip.rotation.y = side * 1.24;
            model.add(edgeStrip);

            addVectoringThruster(model, side * 0.48, -0.02, 1.88, 0.23, mats, thrusters, vectorNozzles, true);
        }
    } else {
        // ADF-88 AEGIS: Heavy Twin-Boom Prototype Gunship
        const centerNose = new THREE.Mesh(new THREE.ConeGeometry(0.58, 2.6, 6), mats.hullMat);
        centerNose.rotation.x = -Math.PI * 0.5;
        centerNose.scale.set(1.28, 0.72, 1.0);
        centerNose.position.set(0, 0, -2.65);
        model.add(centerNose);

        const hull = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.7, 3.25), mats.hullMat);
        hull.position.set(0, 0, 0.05);
        model.add(hull);

        const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.38, 1.55), mats.canopyMat);
        canopy.position.set(0, 0.44, -0.68);
        const cockpitHud = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.04), mats.hudGlowMat);
        cockpitHud.position.set(0, 0.42, -1.22);
        model.add(canopy, cockpitHud);

        const heavyWingL = createWingMesh([[0.7, -0.75], [3.95, 0.3], [3.75, 1.25], [0.7, 1.2]], 0.12, mats.hullMat);
        heavyWingL.scale.x = -1;
        const heavyWingR = createWingMesh([[0.7, -0.75], [3.95, 0.3], [3.75, 1.25], [0.7, 1.2]], 0.12, mats.hullMat);
        model.add(heavyWingL, heavyWingR);

        ailerons.left = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.07, 0.32), mats.trimMat);
        ailerons.left.position.set(-2.6, 0, 1.08);
        ailerons.right = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.07, 0.32), mats.trimMat);
        ailerons.right.position.set(2.6, 0, 1.08);
        model.add(ailerons.left, ailerons.right);

        // Quad-pack dorsal missile bays
        for (const side of [-1, 1]) {
            const bay = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 1.2), mats.trimMat);
            bay.position.set(side * 0.72, 0.38, 0.35);
            model.add(bay);
        }

        // Triple afterburner vectoring cores
        addVectoringThruster(model, 0, 0.02, 1.78, 0.31, mats, thrusters, vectorNozzles, false);

        for (const side of [-1, 1]) {
            const boom = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.56, 3.35), mats.hullMat);
            boom.position.set(side * 1.48, 0.02, 0.38);
            model.add(boom);

            const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 1.12), mats.trimMat);
            fin.position.set(side * 1.52, 0.58, 1.38);
            fin.rotation.z = side * -0.18;
            model.add(fin);

            // Wingtip railgun / plasma pods
            const railPod = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 2.25), mats.trimMat);
            railPod.position.set(side * 3.85, -0.02, 0.25);
            const railCore = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 1.85), mats.accentMat);
            railCore.position.set(side * 3.85, 0.16, 0.15);
            model.add(railPod, railCore);

            addVectoringThruster(model, side * 1.48, 0.02, 2.08, 0.25, mats, thrusters, vectorNozzles, false);
        }
    }

    // Energy Shield bubble
    const shieldMat = new THREE.MeshBasicMaterial({
        color: 0x38e8ff,
        transparent: true,
        opacity: 0.0,
        wireframe: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
    });
    const shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(3.3, 1), shieldMat);
    shieldMesh.scale.set(1.22, 0.68, 1.38);
    root.add(shieldMesh);

    // Prandtl-Glauert Mach 1.0 Sonic Boom Condensation Cone
    const machConeGeo = new THREE.ConeGeometry(3.4, 5.2, 24, 1, true);
    machConeGeo.rotateX(-Math.PI * 0.5);
    const machConeMat = new THREE.MeshBasicMaterial({
        color: 0xe6f8ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
    });
    const machCone = new THREE.Mesh(machConeGeo, machConeMat);
    machCone.position.set(0, 0, 0.2);
    machCone.visible = false;
    root.add(machCone);

    let currentSweep = 0;

    return {
        spec,
        root,
        model,
        materials: mats,
        thrusters,
        vectorNozzles,
        shieldMesh,
        shieldMat,
        machCone,
        machConeMat,
        setLivery(idx) {
            const liv = PAINT_LIVERIES[idx % PAINT_LIVERIES.length];
            mats.hullMat.color.setHex(liv.primary);
            mats.trimMat.color.setHex(liv.trim);
            mats.accentMat.color.setHex(liv.accent);
        },
        setThrusterColor(idx) {
            const thr = THRUSTER_COLORS[idx % THRUSTER_COLORS.length];
            mats.engineCoreMat.color.setHex(thr.core);
            mats.engineOuterMat.color.setHex(thr.glow);
            mats.engineDiamondMat.color.setHex(thr.diamond);
        },
        updateVisuals(timeSec, rollInput, pitchInput, boosting, shieldStrength, deflectFlash, machConeTimer = 0, machVal = 1.0) {
            const flicker = 0.9 + Math.sin(timeSec * 52) * 0.1;
            const zScale = (boosting ? 1.95 : 1.0) * flicker;
            const xyScale = boosting ? 1.32 : 1.0;

            for (let i = 0; i < thrusters.length; i++) {
                const tObj = thrusters[i];
                tObj.flameGroup.scale.set(xyScale, xyScale, zScale);
                for (let d = 0; d < tObj.diamonds.length; d++) {
                    const dm = tObj.diamonds[d];
                    const pulse = boosting ? 1.18 + Math.sin(timeSec * 40 + d * 1.4) * 0.24 : 0.72;
                    dm.scale.set(0.8 * pulse, 0.8 * pulse, 1.55 * pulse);
                    dm.visible = boosting || Math.sin(timeSec * 25 + d) > -0.4;
                }
            }

            // Thrust-vectoring nozzles visibly pitch & yaw with steering input
            for (let i = 0; i < vectorNozzles.length; i++) {
                vectorNozzles[i].rotation.x = -pitchInput * 0.28;
                vectorNozzles[i].rotation.y = rollInput * 0.24;
            }

            // Variable-geometry swept wings on XF-29 Valkyrie
            if (sweepWings.left && sweepWings.right) {
                const targetSweep = boosting || machVal >= 1.2 ? 0.36 : 0.0;
                currentSweep += (targetSweep - currentSweep) * 0.12;
                sweepWings.left.rotation.y = -currentSweep;
                sweepWings.right.rotation.y = currentSweep;
            }

            if (canards.left && canards.right) {
                canards.left.rotation.x = pitchInput * 0.32;
                canards.right.rotation.x = pitchInput * 0.32;
            }

            if (ailerons.left && ailerons.right) {
                ailerons.left.rotation.x = -rollInput * 0.45 + pitchInput * 0.35;
                ailerons.right.rotation.x = rollInput * 0.45 + pitchInput * 0.35;
            }

            if (shieldStrength > 0 || deflectFlash > 0) {
                shieldMesh.rotation.y = timeSec * 1.4;
                shieldMat.opacity = Math.max(
                    deflectFlash * 0.58,
                    shieldStrength > 0 ? 0.18 + Math.sin(timeSec * 6) * 0.05 : 0
                );
                shieldMat.color.setHex(deflectFlash > 0.1 ? 0x6bffb8 : 0x38e8ff);
                shieldMesh.visible = true;
            } else {
                shieldMesh.visible = false;
            }

            if (machConeTimer > 0) {
                const p = 1 - machConeTimer / 0.38;
                machCone.visible = true;
                machCone.scale.set(0.8 + p * 0.8, 0.8 + p * 0.8, 0.9 + p * 0.3);
                machConeMat.opacity = Math.sin(p * Math.PI) * 0.52;
            } else {
                machCone.visible = false;
            }
        },
    };
}

export class WingtipContrails {
    constructor(scene, wingtipOffsets) {
        this.scene = scene;
        this.offsets = wingtipOffsets;
        this.maxPts = 32;
        this.ribbons = wingtipOffsets.map(() => {
            const positions = new Float32Array(this.maxPts * 2 * 3);
            const colors = new Float32Array(this.maxPts * 2 * 3);
            const indices = [];
            for (let i = 0; i < this.maxPts - 1; i++) {
                const a = i * 2;
                const b = a + 1;
                const c = a + 2;
                const d = a + 3;
                indices.push(a, b, c, b, d, c);
            }
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
            geo.setIndex(indices);

            const mat = new THREE.MeshBasicMaterial({
                vertexColors: true,
                transparent: true,
                opacity: 0.56,
                side: THREE.DoubleSide,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.frustumCulled = false;
            scene.add(mesh);

            return {
                mesh,
                geo,
                positions,
                colors,
                pts: Array.from({ length: this.maxPts }, () => new THREE.Vector3()),
                active: false,
            };
        });
        this._tmp = new THREE.Vector3();
        this._vaporColor = new THREE.Color(0xdcf5ff);
    }

    setColor(hex) {
        const c = new THREE.Color(hex).lerp(new THREE.Color(0xffffff), 0.65);
        this._vaporColor.copy(c);
    }

    reset(shipRoot) {
        shipRoot.updateMatrixWorld(true);
        for (let idx = 0; idx < this.ribbons.length; idx++) {
            const r = this.ribbons[idx];
            this._tmp.copy(this.offsets[idx]).applyMatrix4(shipRoot.matrixWorld);
            for (let i = 0; i < this.maxPts; i++) {
                r.pts[i].copy(this._tmp);
            }
            r.active = true;
            r.mesh.visible = true;
        }
    }

    hide() {
        for (const r of this.ribbons) {
            r.mesh.visible = false;
            r.active = false;
        }
    }

    update(shipRoot, dt, forwardDir, forwardSpeed, intensity = 0.65) {
        shipRoot.updateMatrixWorld(true);
        const halfW = 0.065 + intensity * 0.085;
        const shiftX = -forwardDir.x * forwardSpeed * dt;
        const shiftY = -forwardDir.y * forwardSpeed * dt;
        const shiftZ = -forwardDir.z * forwardSpeed * dt;
        const col = this._vaporColor;

        for (let idx = 0; idx < this.ribbons.length; idx++) {
            const r = this.ribbons[idx];
            r.mesh.visible = true;
            for (let i = this.maxPts - 1; i > 0; i--) {
                r.pts[i].copy(r.pts[i - 1]);
                r.pts[i].x += shiftX;
                r.pts[i].y += shiftY;
                r.pts[i].z += shiftZ;
            }
            r.pts[0].copy(this.offsets[idx]).applyMatrix4(shipRoot.matrixWorld);

            for (let i = 0; i < this.maxPts; i++) {
                const t = 1 - i / (this.maxPts - 1);
                const w = halfW * t;
                const p = r.pts[i];
                const vIdx = i * 6;
                r.positions[vIdx] = p.x - w;
                r.positions[vIdx + 1] = p.y;
                r.positions[vIdx + 2] = p.z;
                r.positions[vIdx + 3] = p.x + w;
                r.positions[vIdx + 4] = p.y;
                r.positions[vIdx + 5] = p.z;

                const fade = t * t * Math.min(1.0, intensity);
                r.colors[vIdx] = col.r * fade;
                r.colors[vIdx + 1] = col.g * fade;
                r.colors[vIdx + 2] = col.b * fade;
                r.colors[vIdx + 3] = col.r * fade;
                r.colors[vIdx + 4] = col.g * fade;
                r.colors[vIdx + 5] = col.b * fade;
            }
            r.geo.attributes.position.needsUpdate = true;
            r.geo.attributes.color.needsUpdate = true;
        }
    }
}

export class HangarShowcase {
    constructor(scene, camera, canvas) {
        this.scene = scene;
        this.camera = camera;
        this.canvas = canvas;
        this.group = new THREE.Group();
        this.group.visible = false;
        this.scene.add(this.group);

        this.yaw = 0.54;
        this.pitch = 0.24;
        this.targetYaw = 0.54;
        this.targetPitch = 0.24;
        this.dragging = false;
        this.lastX = 0;
        this.lastY = 0;

        this._buildWetDeckBay();
        this._bindPointer();
    }

    _buildWetDeckBay() {
        // Procedural wet carrier deck tile & yellow warning stripe canvas map
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#0c121e';
        ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = 'rgba(100,145,205,0.18)';
        ctx.lineWidth = 2;
        for (let i = 0; i <= 512; i += 64) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, 512);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i);
            ctx.lineTo(512, i);
            ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255, 196, 54, 0.45)';
        ctx.fillRect(0, 248, 512, 16);
        const deckTex = new THREE.CanvasTexture(c);
        deckTex.wrapS = THREE.RepeatWrapping;
        deckTex.wrapT = THREE.RepeatWrapping;
        deckTex.repeat.set(4, 4);

        // Reflective wet carrier deck
        const floorMat = new THREE.MeshPhysicalMaterial({
            color: 0x162134,
            map: deckTex,
            metalness: 0.78,
            roughness: 0.14,
            clearcoat: 1.0,
            clearcoatRoughness: 0.06,
            envMapIntensity: 1.9,
        });
        const deck = new THREE.Mesh(new THREE.CylinderGeometry(13.0, 13.8, 0.55, 48), floorMat);
        deck.position.set(0, -1.9, 0);
        this.group.add(deck);

        // Glowing turntable ring & amber carrier landing lights
        const ringMat = new THREE.MeshBasicMaterial({ color: 0x24e8ff, toneMapped: false });
        const innerRing = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.05, 8, 64), ringMat);
        innerRing.rotation.x = Math.PI * 0.5;
        innerRing.position.set(0, -1.61, 0);
        this.group.add(innerRing);

        const amberMat = new THREE.MeshBasicMaterial({ color: 0xffb838, toneMapped: false });
        const outerRing = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.04, 8, 64), amberMat);
        outerRing.rotation.x = Math.PI * 0.5;
        outerRing.position.set(0, -1.62, 0);
        this.group.add(outerRing);

        // Stealth airbase gantry arches & blast deflector
        const archMat = new THREE.MeshStandardMaterial({ color: 0x1a2232, metalness: 0.85, roughness: 0.3 });
        for (const zOff of [-7.5, -12.0]) {
            const leftCol = new THREE.Mesh(new THREE.BoxGeometry(0.95, 10.5, 0.95), archMat);
            leftCol.position.set(-9.2, 3.2, zOff);
            const rightCol = new THREE.Mesh(new THREE.BoxGeometry(0.95, 10.5, 0.95), archMat);
            rightCol.position.set(9.2, 3.2, zOff);
            const beam = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.9, 1.1), archMat);
            beam.position.set(0, 8.4, zOff);
            const workLight = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.14, 0.16), amberMat);
            workLight.position.set(0, 7.9, zOff + 0.55);
            this.group.add(leftCol, rightCol, beam, workLight);
        }

        // Cool-amber overhead bay work spotlight + front-quarter fill so stealth hull seams gleam on deck
        const bayLight = new THREE.PointLight(0xffdfb0, 58, 36);
        bayLight.position.set(0, 7.6, 2.2);
        this.group.add(bayLight);

        const frontDeckLight = new THREE.PointLight(0xd4eeff, 44, 32);
        frontDeckLight.position.set(5.5, 4.2, 6.8);
        this.group.add(frontDeckLight);

        const rimCyan = new THREE.PointLight(0x28d4ff, 22, 28);
        rimCyan.position.set(-6.5, 2.5, -5.5);
        this.group.add(rimCyan);

        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            const mark = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.72), ringMat);
            mark.position.set(Math.cos(a) * 6.0, -1.61, Math.sin(a) * 6.0);
            mark.rotation.y = -a + Math.PI * 0.5;
            this.group.add(mark);
        }
    }

    _bindPointer() {
        this.canvas.addEventListener('pointerdown', (e) => {
            if (!this.group.visible) return;
            this.dragging = true;
            this.lastX = e.clientX;
            this.lastY = e.clientY;
        });
        window.addEventListener('pointermove', (e) => {
            if (!this.dragging || !this.group.visible) return;
            const dx = e.clientX - this.lastX;
            const dy = e.clientY - this.lastY;
            this.lastX = e.clientX;
            this.lastY = e.clientY;
            this.targetYaw -= dx * 0.0085;
            this.targetPitch = Math.max(0.06, Math.min(0.62, this.targetPitch + dy * 0.005));
        });
        window.addEventListener('pointerup', () => {
            this.dragging = false;
        });
    }

    setVisible(visible) {
        this.group.visible = visible;
    }

    update(shipRoot, dt, timeSec) {
        if (!this.group.visible) return;
        if (!this.dragging) {
            this.targetYaw += dt * 0.34;
        }
        const damp = 1 - Math.exp(-8 * dt);
        this.yaw += (this.targetYaw - this.yaw) * damp;
        this.pitch += (this.targetPitch - this.pitch) * damp;

        shipRoot.position.set(0, Math.sin(timeSec * 1.7) * 0.14, 0);
        shipRoot.rotation.set(0, 0, Math.sin(timeSec * 0.85) * 0.04);

        const dist = window.innerWidth < 760 ? 12.2 : 10.8;
        const cx = Math.sin(this.yaw) * Math.cos(this.pitch) * dist;
        const cy = Math.sin(this.pitch) * dist + 0.6;
        const cz = Math.cos(this.yaw) * Math.cos(this.pitch) * dist;
        this.camera.position.set(cx, cy, cz);
        this.camera.lookAt(0, -0.1, 0);
    }
}
