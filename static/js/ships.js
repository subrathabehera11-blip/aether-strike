import * as THREE from '../vendor/three.module.js';

export const SHIPS = {
    valkyrie: {
        id: 'valkyrie',
        name: 'VX-9 VALKYRIE',
        role: 'Balanced Interceptor',
        description: 'Swept-forward canards & twin rapid plasma cannons. Crisp roll and all-weather agility.',
        stats: { speed: 84, firepower: 82, hull: 80, agility: 88 },
        tuning: {
            maxHp: 115,
            speedMult: 1.0,
            fireRate: 0.11,
            damage: 24,
            boostRegen: 1.0,
            maneuver: 1.08,
            gunCount: 2,
        },
        muzzles: [
            new THREE.Vector3(-1.35, -0.1, -1.6),
            new THREE.Vector3(1.35, -0.1, -1.6),
        ],
        wingtips: [
            new THREE.Vector3(-3.35, 0.04, 0.85),
            new THREE.Vector3(3.35, 0.04, 0.85),
        ],
    },
    phantom: {
        id: 'phantom',
        name: 'SR-77 PHANTOM',
        role: 'Stealth Speedster',
        description: 'Chined delta airframe with overclocked boost capacitors and ultra-fast pulse blasters.',
        stats: { speed: 98, firepower: 76, hull: 68, agility: 96 },
        tuning: {
            maxHp: 95,
            speedMult: 1.16,
            fireRate: 0.085,
            damage: 20,
            boostRegen: 1.45,
            maneuver: 1.24,
            gunCount: 2,
        },
        muzzles: [
            new THREE.Vector3(-1.05, -0.08, -1.9),
            new THREE.Vector3(1.05, -0.08, -1.9),
        ],
        wingtips: [
            new THREE.Vector3(-3.45, -0.04, 1.35),
            new THREE.Vector3(3.45, -0.04, 1.35),
        ],
    },
    titan: {
        id: 'titan',
        name: 'AEGIS TITAN',
        role: 'Heavy Gunship',
        description: 'Twin-boom armored dreadnought-hunter featuring triple-spread plasma blasters & heavy plating.',
        stats: { speed: 72, firepower: 98, hull: 100, agility: 74 },
        tuning: {
            maxHp: 155,
            speedMult: 0.92,
            fireRate: 0.145,
            damage: 19,
            boostRegen: 0.85,
            maneuver: 0.88,
            gunCount: 3,
        },
        muzzles: [
            new THREE.Vector3(-1.85, -0.08, -1.45),
            new THREE.Vector3(0, -0.22, -2.55),
            new THREE.Vector3(1.85, -0.08, -1.45),
        ],
        wingtips: [
            new THREE.Vector3(-3.75, 0.08, 0.9),
            new THREE.Vector3(3.75, 0.08, 0.9),
        ],
    },
};

export const PAINT_LIVERIES = [
    { id: 'cobalt', name: 'Cobalt Strike', primary: 0x2663e0, accent: 0x00e5ff, trim: 0x162038 },
    { id: 'crimson', name: 'Crimson Viper', primary: 0xb81e36, accent: 0xffa62b, trim: 0x221018 },
    { id: 'obsidian', name: 'Obsidian Stealth', primary: 0x202632, accent: 0x2df5a8, trim: 0x0d1016 },
    { id: 'solar', name: 'Solar Titanium', primary: 0xc99c3e, accent: 0xfff3c4, trim: 0x2a1f12 },
    { id: 'arctic', name: 'Arctic Wolf', primary: 0xdce7f5, accent: 0x00b4ff, trim: 0x2d3c52 },
    { id: 'nebula', name: 'Nebula Violet', primary: 0x6b2bc4, accent: 0xff4bd8, trim: 0x1e1136 },
];

export const THRUSTER_COLORS = [
    { id: 'cyan', name: 'Ion Cyan', core: 0xeaffff, glow: 0x00e5ff, css: '#00e5ff' },
    { id: 'gold', name: 'Solar Gold', core: 0xfff8dc, glow: 0xffaa00, css: '#ffaa00' },
    { id: 'crimson', name: 'Plasma Crimson', core: 0xffe2e8, glow: 0xff2b55, css: '#ff2b55' },
    { id: 'emerald', name: 'Aether Emerald', core: 0xe4fff3, glow: 0x10ff88, css: '#10ff88' },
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
        bevelThickness: 0.035,
        bevelSize: 0.035,
        bevelSegments: 2,
    });
    geo.rotateX(-Math.PI * 0.5);
    geo.translate(0, -depth * 0.5, 0);
    return new THREE.Mesh(geo, material);
}

function makeMaterials(livery, thruster) {
    const hullMat = new THREE.MeshPhysicalMaterial({
        color: livery.primary,
        metalness: 0.85,
        roughness: 0.24,
        clearcoat: 1.0,
        clearcoatRoughness: 0.12,
    });
    const trimMat = new THREE.MeshPhysicalMaterial({
        color: livery.trim,
        metalness: 0.82,
        roughness: 0.34,
        clearcoat: 0.65,
    });
    const accentMat = new THREE.MeshBasicMaterial({
        color: livery.accent,
        toneMapped: false,
    });
    const canopyMat = new THREE.MeshPhysicalMaterial({
        color: 0x11253a,
        emissive: 0x0c3455,
        emissiveIntensity: 0.65,
        metalness: 0.25,
        roughness: 0.06,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.9,
    });
    const engineOuterMat = new THREE.MeshBasicMaterial({
        color: thruster.glow,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
    });
    const engineCoreMat = new THREE.MeshBasicMaterial({
        color: thruster.core,
        toneMapped: false,
    });
    return { hullMat, trimMat, accentMat, canopyMat, engineOuterMat, engineCoreMat };
}

function addThrusterAssembly(parent, x, y, z, radius, mats, thrusterList) {
    const nozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.95, radius * 1.15, 0.55, 12),
        mats.trimMat
    );
    nozzle.rotation.x = Math.PI * 0.5;
    nozzle.position.set(x, y, z);
    parent.add(nozzle);

    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.86, 0.045, 8, 16),
        mats.engineOuterMat
    );
    ring.position.set(x, y, z + 0.24);
    parent.add(ring);

    const flameGroup = new THREE.Group();
    flameGroup.position.set(x, y, z + 0.28);

    const outerGeo = new THREE.ConeGeometry(radius * 0.88, 2.3, 12);
    outerGeo.rotateX(Math.PI * 0.5);
    outerGeo.translate(0, 0, 1.15);
    const outerCone = new THREE.Mesh(outerGeo, mats.engineOuterMat);

    const coreGeo = new THREE.ConeGeometry(radius * 0.45, 1.45, 10);
    coreGeo.rotateX(Math.PI * 0.5);
    coreGeo.translate(0, 0, 0.72);
    const coreCone = new THREE.Mesh(coreGeo, mats.engineCoreMat);

    flameGroup.add(outerCone, coreCone);
    parent.add(flameGroup);
    thrusterList.push(flameGroup);
}

export function buildStarfighter(shipId, liveryIdx = 0, thrusterIdx = 0) {
    const spec = SHIPS[shipId] || SHIPS.valkyrie;
    const livery = PAINT_LIVERIES[liveryIdx % PAINT_LIVERIES.length];
    const thruster = THRUSTER_COLORS[thrusterIdx % THRUSTER_COLORS.length];
    const mats = makeMaterials(livery, thruster);

    const root = new THREE.Group();
    const model = new THREE.Group();
    root.add(model);

    const thrusters = [];
    const ailerons = { left: null, right: null };

    if (spec.id === 'valkyrie') {
        // Sleek sculpted main fuselage
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.8, 8), mats.hullMat);
        nose.rotation.x = -Math.PI * 0.5;
        nose.scale.set(1.15, 1.0, 0.65);
        nose.position.set(0, 0, -2.55);
        model.add(nose);

        const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 3.3), mats.hullMat);
        body.position.set(0, 0, 0.1);
        model.add(body);

        const spine = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 2.6), mats.trimMat);
        spine.position.set(0, 0.28, 0.25);
        model.add(spine);

        // Canopy
        const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), mats.canopyMat);
        canopy.scale.set(0.86, 0.68, 2.1);
        canopy.position.set(0, 0.36, -0.75);
        model.add(canopy);

        // Swept-back main wings (left & right)
        const wingL = createWingMesh([[0.45, -0.9], [3.35, 0.9], [3.15, 1.35], [0.45, 0.95]], 0.08, mats.hullMat);
        wingL.scale.x = -1;
        const wingR = createWingMesh([[0.45, -0.9], [3.35, 0.9], [3.15, 1.35], [0.45, 0.95]], 0.08, mats.hullMat);
        model.add(wingL, wingR);

        // Forward canards
        const canardL = createWingMesh([[0.45, -1.65], [1.45, -1.05], [1.35, -0.85], [0.45, -1.15]], 0.06, mats.trimMat);
        canardL.scale.x = -1;
        const canardR = createWingMesh([[0.45, -1.65], [1.45, -1.05], [1.35, -0.85], [0.45, -1.15]], 0.06, mats.trimMat);
        model.add(canardL, canardR);

        // Animated control flaps
        ailerons.left = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.28), mats.trimMat);
        ailerons.left.position.set(-2.05, 0.02, 1.05);
        ailerons.left.rotation.y = 0.28;
        ailerons.right = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.28), mats.trimMat);
        ailerons.right.position.set(2.05, 0.02, 1.05);
        ailerons.right.rotation.y = -0.28;
        model.add(ailerons.left, ailerons.right);

        // Twin angled tail fins + glowing wingtip accent strips
        for (const side of [-1, 1]) {
            const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 1.1), mats.hullMat);
            fin.position.set(side * 0.72, 0.45, 1.25);
            fin.rotation.z = side * -0.35;
            model.add(fin);

            const nacelle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 2.2), mats.trimMat);
            nacelle.position.set(side * 0.56, -0.02, 0.7);
            model.add(nacelle);

            const gunPod = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.5, 8), mats.trimMat);
            gunPod.rotation.x = Math.PI * 0.5;
            gunPod.position.set(side * 1.35, -0.1, -0.95);
            model.add(gunPod);

            const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.9), mats.accentMat);
            strip.position.set(side * 3.18, 0.04, 1.0);
            model.add(strip);

            addThrusterAssembly(model, side * 0.54, -0.02, 1.85, 0.24, mats, thrusters);
        }
    } else if (spec.id === 'phantom') {
        // Stealth delta flying wing
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.2, 4), mats.hullMat);
        nose.rotation.x = -Math.PI * 0.5;
        nose.rotation.z = Math.PI * 0.25;
        nose.scale.set(1.4, 1.0, 0.45);
        nose.position.set(0, 0, -2.5);
        model.add(nose);

        const core = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.42, 3.2), mats.hullMat);
        core.position.set(0, 0, 0.15);
        model.add(core);

        const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.44, 14, 10), mats.canopyMat);
        canopy.scale.set(0.9, 0.58, 2.2);
        canopy.position.set(0, 0.26, -0.7);
        model.add(canopy);

        const deltaL = createWingMesh([[0.45, -1.3], [3.5, 1.15], [2.4, 1.65], [0.45, 1.35]], 0.075, mats.hullMat);
        deltaL.scale.x = -1;
        const deltaR = createWingMesh([[0.45, -1.3], [3.5, 1.15], [2.4, 1.65], [0.45, 1.35]], 0.075, mats.hullMat);
        model.add(deltaL, deltaR);

        ailerons.left = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.26), mats.trimMat);
        ailerons.left.position.set(-1.9, 0, 1.48);
        ailerons.right = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.26), mats.trimMat);
        ailerons.right.position.set(1.9, 0, 1.48);
        model.add(ailerons.left, ailerons.right);

        for (const side of [-1, 1]) {
            const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 1.25), mats.trimMat);
            vTail.position.set(side * 0.92, 0.38, 1.25);
            vTail.rotation.z = side * -0.58;
            model.add(vTail);

            const chineAccent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 2.2), mats.accentMat);
            chineAccent.position.set(side * 1.95, 0.04, 0.1);
            chineAccent.rotation.y = side * -0.68;
            model.add(chineAccent);

            addThrusterAssembly(model, side * 0.48, -0.02, 1.82, 0.23, mats, thrusters);
        }
    } else {
        // AEGIS TITAN: Twin-boom armored heavy gunship
        const centerNose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.4, 6), mats.hullMat);
        centerNose.rotation.x = -Math.PI * 0.5;
        centerNose.scale.set(1.2, 1.0, 0.75);
        centerNose.position.set(0, 0, -2.55);
        model.add(centerNose);

        const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 3.1), mats.hullMat);
        hull.position.set(0, 0, 0.05);
        model.add(hull);

        const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.42, 1.45), mats.canopyMat);
        canopy.position.set(0, 0.44, -0.6);
        model.add(canopy);

        const heavyWingL = createWingMesh([[0.65, -0.7], [3.75, 0.35], [3.55, 1.2], [0.65, 1.15]], 0.12, mats.hullMat);
        heavyWingL.scale.x = -1;
        const heavyWingR = createWingMesh([[0.65, -0.7], [3.75, 0.35], [3.55, 1.2], [0.65, 1.15]], 0.12, mats.hullMat);
        model.add(heavyWingL, heavyWingR);

        ailerons.left = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.07, 0.32), mats.trimMat);
        ailerons.left.position.set(-2.55, 0, 1.05);
        ailerons.right = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.07, 0.32), mats.trimMat);
        ailerons.right.position.set(2.55, 0, 1.05);
        model.add(ailerons.left, ailerons.right);

        // Center heavy cannon + thruster
        const noseCannon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.6, 8), mats.trimMat);
        noseCannon.rotation.x = Math.PI * 0.5;
        noseCannon.position.set(0, -0.25, -1.9);
        model.add(noseCannon);
        addThrusterAssembly(model, 0, 0.02, 1.72, 0.3, mats, thrusters);

        for (const side of [-1, 1]) {
            const boom = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 3.25), mats.hullMat);
            boom.position.set(side * 1.42, 0.02, 0.35);
            model.add(boom);

            const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 1.05), mats.trimMat);
            fin.position.set(side * 1.46, 0.56, 1.35);
            model.add(fin);

            const pod = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 1.3), mats.trimMat);
            pod.position.set(side * 2.2, -0.18, -0.2);
            model.add(pod);

            const glowBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 1.5), mats.accentMat);
            glowBar.position.set(side * 1.42, 0.32, 0.05);
            model.add(glowBar);

            addThrusterAssembly(model, side * 1.42, 0.02, 1.98, 0.24, mats, thrusters);
        }
    }

    // Energy Shield bubble (shown during shield power-up or deflect)
    const shieldMat = new THREE.MeshBasicMaterial({
        color: 0x38e8ff,
        transparent: true,
        opacity: 0.0,
        wireframe: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
    });
    const shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(3.2, 1), shieldMat);
    shieldMesh.scale.set(1.2, 0.68, 1.35);
    root.add(shieldMesh);

    const state = {
        spec,
        root,
        model,
        materials: mats,
        thrusters,
        ailerons,
        shieldMesh,
        shieldMat,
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
        },
        updateVisuals(timeSec, rollInput, pitchInput, boosting, shieldStrength, deflectFlash) {
            const flicker = 0.92 + Math.sin(timeSec * 48) * 0.08;
            const zScale = (boosting ? 1.78 : 1.0) * flicker;
            const xyScale = boosting ? 1.24 : 1.0;
            for (let i = 0; i < thrusters.length; i++) {
                thrusters[i].scale.set(xyScale, xyScale, zScale);
            }
            if (ailerons.left && ailerons.right) {
                ailerons.left.rotation.x = -rollInput * 0.45 + pitchInput * 0.35;
                ailerons.right.rotation.x = rollInput * 0.45 + pitchInput * 0.35;
            }
            if (shieldStrength > 0 || deflectFlash > 0) {
                shieldMesh.rotation.y = timeSec * 1.4;
                shieldMat.opacity = Math.max(deflectFlash * 0.55, shieldStrength > 0 ? 0.16 + Math.sin(timeSec * 6) * 0.05 : 0);
                shieldMat.color.setHex(deflectFlash > 0.1 ? 0x6bffb8 : 0x38e8ff);
                shieldMesh.visible = true;
            } else {
                shieldMesh.visible = false;
            }
        },
    };
    return state;
}

export class WingtipContrails {
    constructor(scene, wingtipOffsets) {
        this.scene = scene;
        this.offsets = wingtipOffsets;
        this.maxPts = 26;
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
                opacity: 0.42,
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
    }

    setColor(hex) {
        const c = new THREE.Color(hex);
        for (const r of this.ribbons) {
            r.color = c;
        }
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

    update(shipRoot, dt, forwardSpeed, boosting) {
        shipRoot.updateMatrixWorld(true);
        const halfW = boosting ? 0.12 : 0.065;
        const zShift = forwardSpeed * dt;
        const col = this.ribbons[0]?.color || new THREE.Color(0x7beeff);

        for (let idx = 0; idx < this.ribbons.length; idx++) {
            const r = this.ribbons[idx];
            r.mesh.visible = true;
            for (let i = this.maxPts - 1; i > 0; i--) {
                r.pts[i].copy(r.pts[i - 1]);
                r.pts[i].z += zShift;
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

                const fade = t * t * (boosting ? 1.0 : 0.65);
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

        this.yaw = 0.65;
        this.pitch = 0.22;
        this.targetYaw = 0.65;
        this.targetPitch = 0.22;
        this.dragging = false;
        this.lastX = 0;
        this.lastY = 0;

        this._buildDeck();
        this._bindPointer();
    }

    _buildDeck() {
        // Reflective metallic hangar platform
        const floorMat = new THREE.MeshPhysicalMaterial({
            color: 0x101726,
            metalness: 0.78,
            roughness: 0.22,
            clearcoat: 0.9,
            clearcoatRoughness: 0.16,
        });
        const deck = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 0.5, 48), floorMat);
        deck.position.set(0, -1.9, 0);
        this.group.add(deck);

        // Glowing turntable rings
        const ringMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, toneMapped: false });
        const innerRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.045, 8, 64), ringMat);
        innerRing.rotation.x = Math.PI * 0.5;
        innerRing.position.set(0, -1.62, 0);
        this.group.add(innerRing);

        const outerRingMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6, toneMapped: false });
        const outerRing = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.035, 8, 64), outerRingMat);
        outerRing.rotation.x = Math.PI * 0.5;
        outerRing.position.set(0, -1.63, 0);
        this.group.add(outerRing);

        // Sci-fi gantry arches behind turntable
        const archMat = new THREE.MeshStandardMaterial({ color: 0x1a2234, metalness: 0.8, roughness: 0.35 });
        for (const zOff of [-6.5, -10.5]) {
            const leftCol = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9.5, 0.9), archMat);
            leftCol.position.set(-8.5, 2.8, zOff);
            const rightCol = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9.5, 0.9), archMat);
            rightCol.position.set(8.5, 2.8, zOff);
            const beam = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.85, 1.0), archMat);
            beam.position.set(0, 7.6, zOff);
            const beamGlow = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.12, 0.14), ringMat);
            beamGlow.position.set(0, 7.12, zOff + 0.5);
            this.group.add(leftCol, rightCol, beam, beamGlow);
        }

        // Hangar deck edge chevrons
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            const mark = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.75), outerRingMat);
            mark.position.set(Math.cos(a) * 5.6, -1.62, Math.sin(a) * 5.6);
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
            this.targetPitch = Math.max(0.06, Math.min(0.65, this.targetPitch + dy * 0.005));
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

        shipRoot.position.set(0, Math.sin(timeSec * 1.8) * 0.14, 0);
        shipRoot.rotation.set(0, 0, Math.sin(timeSec * 0.9) * 0.04);

        const dist = window.innerWidth < 760 ? 11.4 : 9.4;
        const cx = Math.sin(this.yaw) * Math.cos(this.pitch) * dist;
        const cy = Math.sin(this.pitch) * dist + 0.55;
        const cz = Math.cos(this.yaw) * Math.cos(this.pitch) * dist;
        this.camera.position.set(cx, cy, cz);
        this.camera.lookAt(0, 0.15, 0);
    }
}
