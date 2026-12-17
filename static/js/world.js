import * as THREE from '../vendor/three.module.js';

export const ZONE_DEFS = [
    {
        id: 1,
        name: 'CRIMSON ALPINE CANYON',
        shortName: 'ZONE 1 · ALPINE CANYON',
        zenith: 0x0a0f2c,
        mid: 0x5c2356,
        horizon: 0xf47a42,
        ground: 0x220c14,
        sunColor: 0xffba6a,
        fogColor: 0x38192b,
        fogDensity: 0.00145,
        starMix: 0.14,
        keyColor: 0xffba78,
        rimColor: 0x35c9ff,
        hemiSky: 0x9988ee,
        hemiGround: 0x45201d,
    },
    {
        id: 2,
        name: 'NEO-CLOUD CITADEL',
        shortName: 'ZONE 2 · CLOUD CITADEL',
        zenith: 0x07102c,
        mid: 0x16396e,
        horizon: 0x35c2ff,
        ground: 0x091632,
        sunColor: 0x92ecff,
        fogColor: 0x10264a,
        fogDensity: 0.00145,
        starMix: 0.30,
        keyColor: 0xa2e6ff,
        rimColor: 0xff55b8,
        hemiSky: 0x70b8ff,
        hemiGround: 0x15284c,
    },
    {
        id: 3,
        name: 'ORBITAL RING TRENCH',
        shortName: 'ZONE 3 · ORBITAL TRENCH',
        zenith: 0x03050f,
        mid: 0x0b163c,
        horizon: 0x2856a8,
        ground: 0x050918,
        sunColor: 0x7ab4ff,
        fogColor: 0x08122b,
        fogDensity: 0.00125,
        starMix: 0.96,
        keyColor: 0xc2d8ff,
        rimColor: 0xff8c38,
        hemiSky: 0x6280d8,
        hemiGround: 0x0e1328,
    },
];

const PICKUP_TYPES = [
    { id: 'overdrive', label: 'OVERDRIVE TRI-LASER', color: 0xffc838 },
    { id: 'shield', label: 'ENERGY SHIELD BUBBLE', color: 0x2de8ff },
    { id: 'repair', label: 'HULL REPAIR +30%', color: 0x26ff8f },
    { id: 'missile', label: 'FULL MISSILE SALVO', color: 0xff52c8 },
];

function mergeBufferGeometries(geos) {
    let totalVerts = 0;
    let totalIdx = 0;
    for (const g of geos) {
        totalVerts += g.attributes.position.count;
        totalIdx += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    const idx = new Uint32Array(totalIdx);

    let vOff = 0;
    let iOff = 0;
    for (const g of geos) {
        const p = g.attributes.position;
        const n = g.attributes.normal;
        const u = g.attributes.uv;
        pos.set(p.array, vOff * 3);
        if (n) norm.set(n.array, vOff * 3);
        if (u) uv.set(u.array, vOff * 2);
        if (g.index) {
            const arr = g.index.array;
            for (let k = 0; k < arr.length; k++) idx[iOff + k] = arr[k] + vOff;
            iOff += arr.length;
        } else {
            for (let k = 0; k < p.count; k++) idx[iOff + k] = k + vOff;
            iOff += p.count;
        }
        vOff += p.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
}

function buildRealisticPineCrownGeometry() {
    // Crisp 8-plane multi-tier outward-angled pine bough crown (NO flat cones, low overdraw)
    const parts = [];
    const tiers = [
        { y: 2.4, r: 3.1, tilt: 0.45, blades: 3, offset: 0.0 },
        { y: 4.5, r: 2.35, tilt: 0.4, blades: 3, offset: 0.52 },
    ];

    for (const t of tiers) {
        for (let b = 0; b < t.blades; b++) {
            const angle = (b / t.blades) * Math.PI * 2 + t.offset;
            const card = new THREE.PlaneGeometry(t.r * 1.45, t.r * 1.35);
            card.rotateX(-Math.PI * 0.5 + t.tilt);
            card.translate(0, 0, t.r * 0.38);
            card.rotateY(angle);
            card.translate(0, t.y, 0);
            parts.push(card);
        }
    }
    for (let s = 0; s < 2; s++) {
        const top = new THREE.PlaneGeometry(2.6, 5.2);
        top.rotateY(s * Math.PI * 0.5 + 0.35);
        top.translate(0, 5.1, 0);
        parts.push(top);
    }

    const merged = mergeBufferGeometries(parts);
    for (const g of parts) g.dispose();
    return merged;
}

export class WorldManager {
    constructor(engine) {
        this.engine = engine;
        this.scene = engine.scene;
        this.currentZone = 1;
        this.blendZone = 1;

        this._c1 = new THREE.Color();
        this._c2 = new THREE.Color();
        this._dummy = new THREE.Object3D();
        this._tmpVec = new THREE.Vector3();
        this._tmpMat = new THREE.Matrix4();
        this._tmpBasis = new THREE.Matrix4();

        this._initSplineCourse();
        this._initCurvedRiverAndHorizon();
        this._initCanyonCliffs();
        this._initClusteredTrees();
        this._initTurnChevrons();
        this._initCitadelAndRain();
        this._initOrbitalTrench();
        this._initClouds();
        this._initRingsPickupsAndMathGates();
    }

    _initSplineCourse() {
        // 16 sweeping waypoints forming 8 dramatic curves, S-bends, hairpins, and climbs/dives
        const waypoints = [
            new THREE.Vector3(0, 10, 0),
            new THREE.Vector3(85, 22, -340),
            new THREE.Vector3(240, 38, -680),
            new THREE.Vector3(460, 18, -960),
            new THREE.Vector3(690, -12, -1120),
            new THREE.Vector3(880, 12, -880),
            new THREE.Vector3(960, 46, -500),
            new THREE.Vector3(820, 62, -120),
            new THREE.Vector3(640, 34, 220),
            new THREE.Vector3(480, -8, 520),
            new THREE.Vector3(260, -24, 680),
            new THREE.Vector3(20, -10, 720),
            new THREE.Vector3(-220, 18, 600),
            new THREE.Vector3(-340, 34, 340),
            new THREE.Vector3(-230, 16, 120),
            new THREE.Vector3(-90, 4, 40),
        ];

        this.curve = new THREE.CatmullRomCurve3(waypoints, true, 'catmullrom', 0.5);
        this.curve.arcLengthDivisions = 1000;
        this.totalLength = this.curve.getLength();

        this.numSamples = 1024;
        const N = this.numSamples;
        this.spPosX = new Float32Array(N);
        this.spPosY = new Float32Array(N);
        this.spPosZ = new Float32Array(N);
        this.spTanX = new Float32Array(N);
        this.spTanY = new Float32Array(N);
        this.spTanZ = new Float32Array(N);
        this.spRightX = new Float32Array(N);
        this.spRightY = new Float32Array(N);
        this.spRightZ = new Float32Array(N);
        this.spUpX = new Float32Array(N);
        this.spUpY = new Float32Array(N);
        this.spUpZ = new Float32Array(N);
        this.spCurvature = new Float32Array(N);
        this.spSlope = new Float32Array(N);
        this.spBank = new Float32Array(N);

        const worldUp = new THREE.Vector3(0, 1, 0);
        const right = new THREE.Vector3();
        const up = new THREE.Vector3();
        const tPrev = new THREE.Vector3();
        const tNext = new THREE.Vector3();

        for (let i = 0; i < N; i++) {
            const u = i / N;
            const pt = this.curve.getPointAt(u);
            const tan = this.curve.getTangentAt(u).normalize();
            right.crossVectors(tan, worldUp).normalize();
            up.crossVectors(right, tan).normalize();

            this.spPosX[i] = pt.x;
            this.spPosY[i] = pt.y;
            this.spPosZ[i] = pt.z;
            this.spTanX[i] = tan.x;
            this.spTanY[i] = tan.y;
            this.spTanZ[i] = tan.z;
            this.spRightX[i] = right.x;
            this.spRightY[i] = right.y;
            this.spRightZ[i] = right.z;
            this.spUpX[i] = up.x;
            this.spUpY[i] = up.y;
            this.spUpZ[i] = up.z;

            // Signed horizontal curvature & vertical slope
            const uPrev = (u - 0.008 + 1) % 1;
            const uNext = (u + 0.008) % 1;
            tPrev.copy(this.curve.getTangentAt(uPrev)).normalize();
            tNext.copy(this.curve.getTangentAt(uNext)).normalize();
            const dTan = tNext.sub(tPrev);
            const curv = dTan.dot(right) / (0.016 * this.totalLength);
            this.spCurvature[i] = curv;
            this.spSlope[i] = tan.y;
            this.spBank[i] = Math.max(-0.55, Math.min(0.55, -curv * 115));
        }
    }

    wrapS(s) {
        const L = this.totalLength;
        return ((s % L) + L) % L;
    }

    signedDeltaS(targetS, refS) {
        const L = this.totalLength;
        let d = this.wrapS(targetS) - this.wrapS(refS);
        if (d > L * 0.5) d -= L;
        if (d < -L * 0.5) d += L;
        return d;
    }

    sampleFrame(s, out) {
        const N = this.numSamples;
        const wrapped = this.wrapS(s);
        const fIdx = (wrapped / this.totalLength) * N;
        const i0 = Math.floor(fIdx) % N;
        const i1 = (i0 + 1) % N;
        const a = fIdx - Math.floor(fIdx);
        const b = 1 - a;

        out.s = wrapped;
        out.pos.set(
            this.spPosX[i0] * b + this.spPosX[i1] * a,
            this.spPosY[i0] * b + this.spPosY[i1] * a,
            this.spPosZ[i0] * b + this.spPosZ[i1] * a
        );
        out.tangent.set(
            this.spTanX[i0] * b + this.spTanX[i1] * a,
            this.spTanY[i0] * b + this.spTanY[i1] * a,
            this.spTanZ[i0] * b + this.spTanZ[i1] * a
        ).normalize();
        out.right.set(
            this.spRightX[i0] * b + this.spRightX[i1] * a,
            this.spRightY[i0] * b + this.spRightY[i1] * a,
            this.spRightZ[i0] * b + this.spRightZ[i1] * a
        ).normalize();
        out.up.set(
            this.spUpX[i0] * b + this.spUpX[i1] * a,
            this.spUpY[i0] * b + this.spUpY[i1] * a,
            this.spUpZ[i0] * b + this.spUpZ[i1] * a
        ).normalize();

        out.curvature = this.spCurvature[i0] * b + this.spCurvature[i1] * a;
        out.slope = this.spSlope[i0] * b + this.spSlope[i1] * a;
        out.bankAngle = this.spBank[i0] * b + this.spBank[i1] * a;
        return out;
    }

    splineToWorld(s, lx, ly, outPos, frameOut = null) {
        const f = frameOut || {
            pos: new THREE.Vector3(),
            tangent: new THREE.Vector3(),
            right: new THREE.Vector3(),
            up: new THREE.Vector3(),
            curvature: 0,
            slope: 0,
            bankAngle: 0,
            s: 0,
        };
        this.sampleFrame(s, f);
        outPos.copy(f.pos).addScaledVector(f.right, lx).addScaledVector(f.up, ly);
        return outPos;
    }

    orientMeshAlongSpline(mesh, frame, rollOffset = 0, pitchOffset = 0) {
        this._tmpBasis.makeBasis(frame.right, frame.up, frame.tangent.clone().negate());
        mesh.quaternion.setFromRotationMatrix(this._tmpBasis);
        if (pitchOffset !== 0) mesh.rotateX(pitchOffset);
        if (rollOffset !== 0) mesh.rotateZ(rollOffset);
    }

    getUpcomingTurnWarning(s) {
        const N = this.numSamples;
        const lookIdx = Math.floor((this.wrapS(s + 170) / this.totalLength) * N) % N;
        const curv = this.spCurvature[lookIdx];
        const slope = this.spSlope[lookIdx];
        if (curv > 0.0022) return 'BANK RIGHT ▶';
        if (curv < -0.0022) return '◄ BANK LEFT';
        if (slope > 0.14) return '▲ CLIMB AHEAD';
        if (slope < -0.14) return '▼ DIVE AHEAD';
        return '';
    }

    _initCurvedRiverAndHorizon() {
        // Curved twilight river ribbon following the canyon floor below the spline
        const segs = 256;
        const halfW = 46;
        const positions = new Float32Array((segs + 1) * 2 * 3);
        const uvs = new Float32Array((segs + 1) * 2 * 2);
        const indices = [];
        const f = {
            pos: new THREE.Vector3(),
            tangent: new THREE.Vector3(),
            right: new THREE.Vector3(),
            up: new THREE.Vector3(),
            curvature: 0,
            slope: 0,
            bankAngle: 0,
            s: 0,
        };

        for (let i = 0; i <= segs; i++) {
            const s = (i / segs) * this.totalLength;
            this.sampleFrame(s, f);
            const vIdx = i * 6;
            const uIdx = i * 4;
            const baseY = f.pos.y - 25;
            positions[vIdx] = f.pos.x - f.right.x * halfW;
            positions[vIdx + 1] = baseY;
            positions[vIdx + 2] = f.pos.z - f.right.z * halfW;
            positions[vIdx + 3] = f.pos.x + f.right.x * halfW;
            positions[vIdx + 4] = baseY;
            positions[vIdx + 5] = f.pos.z + f.right.z * halfW;

            uvs[uIdx] = 0;
            uvs[uIdx + 1] = i * 0.65;
            uvs[uIdx + 2] = 1;
            uvs[uIdx + 3] = i * 0.65;

            if (i < segs) {
                const a = i * 2;
                indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
            }
        }
        const riverGeo = new THREE.BufferGeometry();
        riverGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        riverGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        riverGeo.setIndex(indices);

        this.floorMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uBaseColor: { value: new THREE.Color(0x160a1e) },
                uHighlightColor: { value: new THREE.Color(0xff8444) },
                uGlowAlpha: { value: 1.0 },
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float uTime;
                uniform vec3 uBaseColor;
                uniform vec3 uHighlightColor;
                uniform float uGlowAlpha;
                varying vec2 vUv;
                void main() {
                    float centerBand = exp(-pow((vUv.x - 0.5) * 3.0, 2.0));
                    float bankShadow = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
                    float fineWave = 0.5 + 0.5 * sin(vUv.y * 14.0 - uTime * 3.2 + sin(vUv.x * 18.0) * 0.5);
                    float specStreak = pow(fineWave, 3.0) * centerBand;
                    vec3 deepWater = uBaseColor * 1.15;
                    vec3 warmGlow = mix(deepWater, uHighlightColor * 0.75, centerBand * 0.45);
                    vec3 col = mix(warmGlow, uHighlightColor * 1.25, specStreak * 0.48 * uGlowAlpha);
                    gl_FragColor = vec4(col, 0.96 * bankShadow + 0.2);
                }
            `,
            side: THREE.DoubleSide,
            transparent: true,
        });
        this.riverMesh = new THREE.Mesh(riverGeo, this.floorMat);
        this.riverMesh.frustumCulled = false;
        this.scene.add(this.riverMesh);

        // Distant ringed twilight planet
        this.planetGroup = new THREE.Group();
        const planetMat = new THREE.MeshStandardMaterial({
            color: 0x3b66b8,
            emissive: 0x10285a,
            emissiveIntensity: 0.75,
            roughness: 0.6,
            metalness: 0.2,
        });
        const planetMesh = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 18), planetMat);
        const planetRingMat = new THREE.MeshBasicMaterial({
            color: 0x6ecbff,
            transparent: true,
            opacity: 0.45,
            side: THREE.DoubleSide,
        });
        const planetRing = new THREE.Mesh(new THREE.RingGeometry(94, 140, 48), planetRingMat);
        planetRing.rotation.x = Math.PI * 0.42;
        planetRing.rotation.y = 0.28;
        this.planetGroup.add(planetMesh, planetRing);
        this.planetGroup.position.set(420, 260, -280);
        this.planetGroup.visible = false;
        this.scene.add(this.planetGroup);
    }

    _initCanyonCliffs() {
        // Sculpted stratified canyon rock geometry (flared natural crags, not flat cones)
        const rockGeo = new THREE.CylinderGeometry(0.68, 1.48, 1.0, 10, 6);
        const pos = rockGeo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const vx = pos.getX(i);
            const vy = pos.getY(i);
            const vz = pos.getZ(i);
            const angle = Math.atan2(vz, vx);
            const strata = 1.0 + 0.14 * Math.sin(vy * 16.0) + 0.18 * Math.sin(angle * 3.0 + vy * 5.0);
            pos.setXYZ(i, vx * strata, vy, vz * strata);
        }
        rockGeo.computeVertexNormals();

        const rockMat = new THREE.MeshStandardMaterial({
            color: 0xd68c78,
            emissive: 0x1a090b,
            map: this.engine.assets.cliff,
            roughness: 0.86,
            metalness: 0.05,
        });

        const count = 210;
        this.canyonMesh = new THREE.InstancedMesh(rockGeo, rockMat, count);
        this.canyonMesh.frustumCulled = false;
        this.scene.add(this.canyonMesh);

        const f = {
            pos: new THREE.Vector3(),
            tangent: new THREE.Vector3(),
            right: new THREE.Vector3(),
            up: new THREE.Vector3(),
            curvature: 0,
            slope: 0,
            bankAngle: 0,
            s: 0,
        };
        const d = this._dummy;

        for (let i = 0; i < count; i++) {
            const side = i % 2 === 0 ? -1 : 1;
            const s = (Math.floor(i / 2) / (count / 2)) * this.totalLength;
            this.sampleFrame(s, f);
            const distFromCenter = 45 + (i % 5) * 10.5 + ((i * 13) % 7);
            const height = 42 + ((i * 17) % 44);
            const radius = 17 + ((i * 7) % 14);

            d.position.set(
                f.pos.x + f.right.x * side * distFromCenter,
                f.pos.y - 28 + height * 0.44,
                f.pos.z + f.right.z * side * distFromCenter
            );
            d.rotation.set(((i % 5) - 2) * 0.05, (i * 1.1) % 6.28, side * -0.07);
            d.scale.set(radius, height, radius * 1.25);
            d.updateMatrix();
            this.canyonMesh.setMatrixAt(i, d.matrix);
        }
        this.canyonMesh.instanceMatrix.needsUpdate = true;
    }

    _initClusteredTrees() {
        // 14 spatial clusters around the spline so Three.js frustum culling skips off-screen forests cleanly
        const trunkGeo = new THREE.CylinderGeometry(0.14, 0.42, 4.6, 6);
        trunkGeo.translate(0, 2.3, 0);
        const trunkMat = new THREE.MeshStandardMaterial({
            color: 0x8c7058,
            map: this.engine.assets.bark,
            roughness: 0.92,
            metalness: 0.02,
        });

        const crownGeo = buildRealisticPineCrownGeometry();
        const crownMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: this.engine.assets.pine,
            alphaTest: 0.34,
            side: THREE.DoubleSide,
            roughness: 0.82,
            metalness: 0.02,
            emissive: 0x102815,
        });

        this.numTreeClusters = 14;
        const perCluster = 24; // 14 * 24 = 336 lush multi-tier trees
        this.treeClusters = [];

        const palette = [
            new THREE.Color(0x458e54),
            new THREE.Color(0x347445),
            new THREE.Color(0x649a48),
            new THREE.Color(0x3b7b4c),
        ];

        const f = {
            pos: new THREE.Vector3(),
            tangent: new THREE.Vector3(),
            right: new THREE.Vector3(),
            up: new THREE.Vector3(),
            curvature: 0,
            slope: 0,
            bankAngle: 0,
            s: 0,
        };
        const d = this._dummy;

        for (let c = 0; c < this.numTreeClusters; c++) {
            const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, perCluster);
            const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, perCluster);
            crownInst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(perCluster * 3), 3);

            const items = [];
            for (let t = 0; t < perCluster; t++) {
                const segFrac = (c + (t + 0.5) / perCluster) / this.numTreeClusters;
                const s = segFrac * this.totalLength;
                this.sampleFrame(s, f);
                const side = t % 2 === 0 ? -1 : 1;
                // Positioned visibly on canyon riverbanks & cliff ledges, strictly >= 31m outside flight corridor (+-18m)
                const lat = side * (31 + ((t * 9 + c * 7) % 19));
                const shelfY = t % 3 === 0 ? -24 : -15 + ((t * 5) % 16);
                const scale = 1.45 + ((t * 13) % 10) * 0.11;
                const yaw = ((t * 2.3 + c) % 6.28);
                const lean = ((t % 5) - 2) * 0.03;

                const wx = f.pos.x + f.right.x * lat;
                const wy = f.pos.y + shelfY;
                const wz = f.pos.z + f.right.z * lat;

                d.position.set(wx, wy, wz);
                d.rotation.set(lean, yaw, lean * 0.7);
                d.scale.set(scale, scale * (0.95 + (t % 3) * 0.14), scale);
                d.updateMatrix();

                trunkInst.setMatrixAt(t, d.matrix);
                crownInst.setMatrixAt(t, d.matrix);
                crownInst.setColorAt(t, palette[(t + c) % palette.length]);

                items.push({ wx, wy, wz, scale, yaw, lean, side, s, lat });
            }

            trunkInst.instanceMatrix.needsUpdate = true;
            crownInst.instanceMatrix.needsUpdate = true;
            if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;

            // Compute tight per-cluster bounding spheres for native Three.js frustum culling
            trunkInst.computeBoundingSphere();
            crownInst.computeBoundingSphere();
            trunkInst.frustumCulled = true;
            crownInst.frustumCulled = true;

            this.scene.add(trunkInst, crownInst);
            this.treeClusters.push({
                trunkInst,
                crownInst,
                perCluster,
                items,
            });
        }
    }

    _initTurnChevrons() {
        // Holographic Turn Chevron Beacons (>>> / <<<) mounted along outer curves
        const shape = new THREE.Shape();
        shape.moveTo(-1.4, -1.6);
        shape.lineTo(0.8, 0);
        shape.lineTo(-1.4, 1.6);
        shape.lineTo(-0.5, 1.6);
        shape.lineTo(1.7, 0);
        shape.lineTo(-0.5, -1.6);
        shape.closePath();

        const geo = new THREE.ShapeGeometry(shape);
        const mat = new THREE.MeshBasicMaterial({
            color: 0x24f0ff,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.85,
            toneMapped: false,
        });

        const spots = [];
        const f = {
            pos: new THREE.Vector3(),
            tangent: new THREE.Vector3(),
            right: new THREE.Vector3(),
            up: new THREE.Vector3(),
            curvature: 0,
            slope: 0,
            bankAngle: 0,
            s: 0,
        };
        for (let i = 0; i < this.numSamples; i += 14) {
            const s = (i / this.numSamples) * this.totalLength;
            this.sampleFrame(s, f);
            if (Math.abs(f.curvature) > 0.0017) {
                spots.push({ s, dir: f.curvature > 0 ? 1 : -1 });
            }
        }

        this.turnChevrons = new THREE.InstancedMesh(geo, mat, Math.max(1, spots.length));
        this.turnChevrons.frustumCulled = false;
        const d = this._dummy;
        for (let i = 0; i < spots.length; i++) {
            const sp = spots[i];
            this.sampleFrame(sp.s, f);
            // Outer curve wall
            const outerSide = -sp.dir;
            d.position.copy(f.pos).addScaledVector(f.right, outerSide * 24).addScaledVector(f.up, 3.5);
            this._tmpBasis.makeBasis(f.right, f.up, f.tangent.clone().negate());
            d.quaternion.setFromRotationMatrix(this._tmpBasis);
            if (sp.dir < 0) d.rotateZ(Math.PI);
            d.scale.set(1.6, 1.6, 1.6);
            d.updateMatrix();
            this.turnChevrons.setMatrixAt(i, d.matrix);
        }
        this.turnChevrons.count = spots.length;
        this.turnChevrons.instanceMatrix.needsUpdate = true;
        this.scene.add(this.turnChevrons);
    }

    _initCitadelAndRain() {
        const towerGeo = new THREE.BoxGeometry(1, 1, 1);
        const towerMat = new THREE.MeshPhysicalMaterial({
            color: 0x0d1b34,
            metalness: 0.78,
            roughness: 0.2,
            clearcoat: 0.9,
        });
        const stripGeo = new THREE.BoxGeometry(1, 1, 1);
        const stripMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });

        const count = 140;
        this.citadelMesh = new THREE.InstancedMesh(towerGeo, towerMat, count);
        this.citadelStrips = new THREE.InstancedMesh(stripGeo, stripMat, count);
        this.citadelStrips.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
        this.citadelMesh.frustumCulled = false;
        this.citadelStrips.frustumCulled = false;
        this.scene.add(this.citadelMesh, this.citadelStrips);

        const f = {
            pos: new THREE.Vector3(),
            tangent: new THREE.Vector3(),
            right: new THREE.Vector3(),
            up: new THREE.Vector3(),
            curvature: 0,
            slope: 0,
            bankAngle: 0,
            s: 0,
        };
        const d = this._dummy;

        for (let i = 0; i < count; i++) {
            const side = i % 2 === 0 ? -1 : 1;
            const s = (Math.floor(i / 2) / (count / 2)) * this.totalLength;
            this.sampleFrame(s, f);
            const w = 10 + ((i * 5) % 8);
            const h = 44 + ((i * 17) % 48);
            const lat = side * (36 + ((i * 11) % 24));

            d.position.set(
                f.pos.x + f.right.x * lat,
                f.pos.y - 34 + h * 0.5,
                f.pos.z + f.right.z * lat
            );
            this._tmpBasis.makeBasis(f.right, f.up, f.tangent.clone().negate());
            d.quaternion.setFromRotationMatrix(this._tmpBasis);
            d.scale.set(w, h, w);
            d.updateMatrix();
            this.citadelMesh.setMatrixAt(i, d.matrix);

            d.position.set(
                f.pos.x + f.right.x * (lat - side * (w * 0.51)),
                f.pos.y - 34 + h * 0.58,
                f.pos.z + f.right.z * (lat - side * (w * 0.51))
            );
            d.scale.set(0.35, h * 0.72, w * 0.45);
            d.updateMatrix();
            this.citadelStrips.setMatrixAt(i, d.matrix);
            this.citadelStrips.setColorAt(i, new THREE.Color(i % 3 !== 0 ? 0x00e5ff : 0xff46c6));
        }
        this.citadelMesh.instanceMatrix.needsUpdate = true;
        this.citadelStrips.instanceMatrix.needsUpdate = true;
        if (this.citadelStrips.instanceColor) this.citadelStrips.instanceColor.needsUpdate = true;

        // Holographic Sky-Bridges spanning curved Metropolis
        const bridgeGeo = new THREE.TorusGeometry(30, 0.36, 6, 36, Math.PI);
        const bridgeMat = new THREE.MeshBasicMaterial({
            color: 0x00d8ff,
            transparent: true,
            opacity: 0.62,
            toneMapped: false,
        });
        this.skyBridges = new THREE.InstancedMesh(bridgeGeo, bridgeMat, 16);
        this.skyBridges.frustumCulled = false;
        for (let i = 0; i < 16; i++) {
            const s = (i / 16) * this.totalLength;
            this.sampleFrame(s, f);
            d.position.copy(f.pos).addScaledVector(f.up, -8);
            this._tmpBasis.makeBasis(f.right, f.up, f.tangent.clone().negate());
            d.quaternion.setFromRotationMatrix(this._tmpBasis);
            d.scale.set(1, 1, 1);
            d.updateMatrix();
            this.skyBridges.setMatrixAt(i, d.matrix);
        }
        this.skyBridges.instanceMatrix.needsUpdate = true;
        this.scene.add(this.skyBridges);

        // Subtle Rainy Dusk Metropolis precipitation streaks (Zone 2)
        const rainGeo = new THREE.BoxGeometry(0.04, 3.2, 0.04);
        const rainMat = new THREE.MeshBasicMaterial({
            color: 0xa8d8ff,
            transparent: true,
            opacity: 0.28,
            depthWrite: false,
        });
        this.rainCount = 120;
        this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, this.rainCount);
        this.rainMesh.frustumCulled = false;
        this.rainDrops = Array.from({ length: this.rainCount }, () => ({
            lx: (Math.random() - 0.5) * 44,
            ly: (Math.random() - 0.5) * 26,
            ds: Math.random() * 90,
        }));
        this.scene.add(this.rainMesh);
    }

    _initOrbitalTrench() {
        const ribGeo = new THREE.BoxGeometry(1, 1, 1);
        const ribMat = new THREE.MeshStandardMaterial({
            color: 0x1a2438,
            metalness: 0.86,
            roughness: 0.32,
        });
        const conduitGeo = new THREE.BoxGeometry(1, 1, 1);
        const conduitMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });

        const count = 160;
        this.trenchWalls = new THREE.InstancedMesh(ribGeo, ribMat, count);
        this.trenchGlows = new THREE.InstancedMesh(conduitGeo, conduitMat, count);
        this.trenchGlows.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
        this.trenchWalls.frustumCulled = false;
        this.trenchGlows.frustumCulled = false;
        this.scene.add(this.trenchWalls, this.trenchGlows);

        const f = {
            pos: new THREE.Vector3(),
            tangent: new THREE.Vector3(),
            right: new THREE.Vector3(),
            up: new THREE.Vector3(),
            curvature: 0,
            slope: 0,
            bankAngle: 0,
            s: 0,
        };
        const d = this._dummy;

        for (let i = 0; i < count; i++) {
            const side = i % 2 === 0 ? -1 : 1;
            const s = (Math.floor(i / 2) / (count / 2)) * this.totalLength;
            this.sampleFrame(s, f);
            d.position.copy(f.pos).addScaledVector(f.right, side * 30);
            this._tmpBasis.makeBasis(f.right, f.up, f.tangent.clone().negate());
            d.quaternion.setFromRotationMatrix(this._tmpBasis);
            d.rotateZ(side * -0.14);
            d.scale.set(10, 48, 22);
            d.updateMatrix();
            this.trenchWalls.setMatrixAt(i, d.matrix);

            d.position.copy(f.pos).addScaledVector(f.right, side * 24.5).addScaledVector(f.up, 3);
            d.scale.set(0.45, 30, 1.5);
            d.updateMatrix();
            this.trenchGlows.setMatrixAt(i, d.matrix);
            this.trenchGlows.setColorAt(i, new THREE.Color(Math.floor(i / 2) % 3 === 0 ? 0xff922e : 0x26d8ff));
        }
        this.trenchWalls.instanceMatrix.needsUpdate = true;
        this.trenchGlows.instanceMatrix.needsUpdate = true;
        if (this.trenchGlows.instanceColor) this.trenchGlows.instanceColor.needsUpdate = true;
    }

    _initClouds() {
        const cloudGeo = new THREE.DodecahedronGeometry(1, 1);
        const cloudMat = new THREE.MeshStandardMaterial({
            color: 0xd8a8b8,
            roughness: 0.95,
            metalness: 0.0,
            transparent: true,
            opacity: 0.16,
            depthWrite: false,
        });
        this.maxClouds = 68;
        this.cloudMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, this.maxClouds);
        this.cloudMesh.frustumCulled = false;
        this.scene.add(this.cloudMesh);

        const f = {
            pos: new THREE.Vector3(),
            tangent: new THREE.Vector3(),
            right: new THREE.Vector3(),
            up: new THREE.Vector3(),
            curvature: 0,
            slope: 0,
            bankAngle: 0,
            s: 0,
        };
        const d = this._dummy;
        for (let i = 0; i < this.maxClouds; i++) {
            const s = (i / this.maxClouds) * this.totalLength;
            this.sampleFrame(s, f);
            const side = i % 2 === 0 ? -1 : 1;
            const lat = side * (36 + (i % 4) * 16);
            d.position.set(
                f.pos.x + f.right.x * lat,
                f.pos.y - 18 + (i % 4) * 4,
                f.pos.z + f.right.z * lat
            );
            d.rotation.set(0, i * 0.4, 0);
            d.scale.set(11 + (i % 4) * 4, 4 + (i % 3) * 1.8, 15 + (i % 5) * 4);
            d.updateMatrix();
            this.cloudMesh.setMatrixAt(i, d.matrix);
        }
        this.cloudMesh.instanceMatrix.needsUpdate = true;
    }

    _initRingsPickupsAndMathGates() {
        // Glowing Energy Boost Rings
        const ringGeo = new THREE.TorusGeometry(4.4, 0.28, 10, 28);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0x1bf2ff, toneMapped: false });
        this.maxRings = 12;
        this.ringMesh = new THREE.InstancedMesh(ringGeo, ringMat, this.maxRings);
        this.ringMesh.frustumCulled = false;
        this.scene.add(this.ringMesh);
        this.rings = [];
        this.ringSpawnTimer = 1.4;

        // Pickups
        const pickGeo = new THREE.OctahedronGeometry(1.4, 0);
        const pickMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
        this.maxPickups = 12;
        this.pickupMesh = new THREE.InstancedMesh(pickGeo, pickMat, this.maxPickups);
        this.pickupMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.maxPickups * 3), 3);
        this.pickupMesh.frustumCulled = false;
        this.scene.add(this.pickupMesh);
        this.pickups = [];

        // Tactical Airspace Math Override Gates (3 reusable octagonal portal arches)
        this.mathGateMeshes = [];
        this.mathGates = [];
        for (let i = 0; i < 3; i++) {
            const g = new THREE.Group();
            const outer = new THREE.Mesh(
                new THREE.TorusGeometry(6.6, 0.4, 8, 8),
                new THREE.MeshBasicMaterial({ color: 0xffbe3b, toneMapped: false })
            );
            const inner = new THREE.Mesh(
                new THREE.TorusGeometry(5.6, 0.25, 8, 24),
                new THREE.MeshBasicMaterial({ color: 0x24e8ff, toneMapped: false })
            );
            const coreField = new THREE.Mesh(
                new THREE.CircleGeometry(5.4, 16),
                new THREE.MeshBasicMaterial({
                    color: 0x16b4ff,
                    transparent: true,
                    opacity: 0.16,
                    side: THREE.DoubleSide,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                })
            );
            g.add(outer, inner, coreField);
            g.visible = false;
            this.scene.add(g);
            this.mathGateMeshes.push({ group: g, outer, inner });
        }
    }

    reset() {
        this.currentZone = 1;
        this.blendZone = 1;
        this.rings.length = 0;
        this.pickups.length = 0;
        this.mathGates.length = 0;
        this.ringSpawnTimer = 1.4;
        for (const m of this.mathGateMeshes) m.group.visible = false;
        this._applyZoneAtmosphere(1);
    }

    setZone(zoneNum) {
        this.currentZone = ((zoneNum - 1) % 3) + 1;
    }

    spawnRing(s, lx, ly) {
        if (this.rings.length >= this.maxRings) return;
        this.rings.push({ s: this.wrapS(s), lx, ly, rot: Math.random() * Math.PI, collected: false });
    }

    spawnPickup(s, lx, ly, forcedType = null) {
        if (this.pickups.length >= this.maxPickups) return;
        const t = forcedType
            ? PICKUP_TYPES.find((p) => p.id === forcedType) || PICKUP_TYPES[0]
            : PICKUP_TYPES[Math.floor(Math.random() * PICKUP_TYPES.length)];
        this.pickups.push({
            type: t.id,
            label: t.label,
            color: new THREE.Color(t.color),
            s: this.wrapS(s),
            lx,
            ly,
            rot: 0,
        });
    }

    spawnMathGate(s, lx = 0, ly = 0.5) {
        if (this.mathGates.length >= 3) return;
        this.mathGates.push({
            s: this.wrapS(s),
            lx,
            ly,
            triggered: false,
        });
    }

    _applyZoneAtmosphere(zoneFloat) {
        const zIdx = ((Math.floor(zoneFloat) - 1) % 3 + 3) % 3;
        const nextIdx = (zIdx + 1) % 3;
        const frac = zoneFloat - Math.floor(zoneFloat);
        const a = ZONE_DEFS[zIdx];
        const b = ZONE_DEFS[nextIdx];

        const lerpColor = (hexA, hexB, target) => {
            this._c1.setHex(hexA);
            this._c2.setHex(hexB);
            target.copy(this._c1).lerp(this._c2, frac);
        };

        const sky = this.engine.skyUniforms;
        sky.uTexA.value = this.engine.assets.skies[zIdx];
        sky.uTexB.value = this.engine.assets.skies[nextIdx];
        sky.uTexMix.value = frac;

        lerpColor(a.zenith, b.zenith, sky.uZenith.value);
        lerpColor(a.mid, b.mid, sky.uMid.value);
        lerpColor(a.horizon, b.horizon, sky.uHorizon.value);
        lerpColor(a.ground, b.ground, sky.uGround.value);
        lerpColor(a.sunColor, b.sunColor, sky.uSunColor.value);
        sky.uStarMix.value = a.starMix + (b.starMix - a.starMix) * frac;

        lerpColor(a.fogColor, b.fogColor, this.engine.fog.color);
        this.engine.fog.density = a.fogDensity + (b.fogDensity - a.fogDensity) * frac;

        lerpColor(a.keyColor, b.keyColor, this.engine.keyLight.color);
        lerpColor(a.rimColor, b.rimColor, this.engine.rimLight.color);
        lerpColor(a.hemiSky, b.hemiSky, this.engine.hemiLight.color);
        lerpColor(a.hemiGround, b.hemiGround, this.engine.hemiLight.groundColor);

        lerpColor(a.ground, b.ground, this.floorMat.uniforms.uBaseColor.value);
        lerpColor(a.horizon, b.horizon, this.floorMat.uniforms.uHighlightColor.value);

        this._c1.setHex(a.horizon);
        this.cloudMesh.material.color.copy(this._c1).lerp(new THREE.Color(0xffffff), 0.35);
    }

    update(dt, timeSec, playerS, forwardSpeed, inMenuOrHangar = false) {
        this.floorMat.uniforms.uTime.value = timeSec;

        const diff = this.currentZone - this.blendZone;
        if (Math.abs(diff) > 0.001) {
            const step = dt * 0.48;
            this.blendZone = Math.abs(diff) <= step ? this.currentZone : this.blendZone + Math.sign(diff) * step;
        }
        this._applyZoneAtmosphere(this.blendZone);

        const activeZoneInt = Math.round(this.blendZone);
        const showCanyon = activeZoneInt === 1;
        const showCitadel = activeZoneInt === 2;
        const showTrench = activeZoneInt === 3;

        this.canyonMesh.visible = showCanyon;
        this.riverMesh.visible = showCanyon || showCitadel;
        this.citadelMesh.visible = showCitadel;
        this.citadelStrips.visible = showCitadel;
        this.skyBridges.visible = showCitadel;
        this.rainMesh.visible = showCitadel && !inMenuOrHangar;
        this.trenchWalls.visible = showTrench;
        this.trenchGlows.visible = showTrench;
        this.planetGroup.visible = showCitadel || showTrench;
        this.floorMat.uniforms.uGlowAlpha.value = showCanyon ? 1.0 : 0.45;

        if (this.planetGroup.visible) {
            this.planetGroup.rotation.y = timeSec * 0.025;
        }

        // Clustered 3D Alpine Pine Trees (visible in Canyon & Zone 2 Sky-Plazas, scaled by preset)
        const showTrees = showCanyon || showCitadel;
        const ratio = this.engine.preset.treeRatio || 0.85;
        for (let c = 0; c < this.treeClusters.length; c++) {
            const cl = this.treeClusters[c];
            cl.trunkInst.visible = showTrees;
            cl.crownInst.visible = showTrees;
            if (showTrees) {
                const active = Math.max(1, Math.round(cl.perCluster * ratio));
                cl.trunkInst.count = active;
                cl.crownInst.count = active;
            }
        }

        // Clouds
        const cloudBudget = showTrench ? 0 : Math.min(this.maxClouds, this.engine.preset.clouds);
        this.cloudMesh.count = cloudBudget;

        // Zone 2 Rain Streaks near player
        const f = {
            pos: new THREE.Vector3(),
            tangent: new THREE.Vector3(),
            right: new THREE.Vector3(),
            up: new THREE.Vector3(),
            curvature: 0,
            slope: 0,
            bankAngle: 0,
            s: 0,
        };
        const d = this._dummy;
        if (this.rainMesh.visible) {
            for (let i = 0; i < this.rainCount; i++) {
                const rd = this.rainDrops[i];
                rd.ly -= dt * 42;
                rd.ds -= dt * (forwardSpeed * 0.45);
                if (rd.ly < -13) rd.ly += 26;
                if (rd.ds < -10) rd.ds += 100;
                this.sampleFrame(playerS + rd.ds, f);
                d.position.copy(f.pos).addScaledVector(f.right, rd.lx).addScaledVector(f.up, rd.ly);
                d.rotation.set(0.25, 0, 0.12);
                d.scale.set(1, 1, 1);
                d.updateMatrix();
                this.rainMesh.setMatrixAt(i, d.matrix);
            }
            this.rainMesh.instanceMatrix.needsUpdate = true;
        }

        if (inMenuOrHangar) {
            this.ringMesh.count = 0;
            this.pickupMesh.count = 0;
            for (const m of this.mathGateMeshes) m.group.visible = false;
            return;
        }

        // Dynamic Boost Rings along curved path
        this.ringSpawnTimer -= dt;
        if (this.ringSpawnTimer <= 0) {
            this.ringSpawnTimer = 4.6 + Math.random() * 2.0;
            const rx = (Math.random() - 0.5) * 18;
            const ry = (Math.random() - 0.5) * 9 + 0.5;
            this.spawnRing(playerS + 320, rx, ry);
        }

        for (let i = this.rings.length - 1; i >= 0; i--) {
            const r = this.rings[i];
            r.rot += dt * 1.6;
            const ds = this.signedDeltaS(r.s, playerS);
            if (ds < -26 || r.collected) {
                this.rings.splice(i, 1);
            }
        }
        this.ringMesh.count = this.rings.length;
        for (let i = 0; i < this.rings.length; i++) {
            const r = this.rings[i];
            this.sampleFrame(r.s, f);
            d.position.copy(f.pos).addScaledVector(f.right, r.lx).addScaledVector(f.up, r.ly);
            this._tmpBasis.makeBasis(f.right, f.up, f.tangent.clone().negate());
            d.quaternion.setFromRotationMatrix(this._tmpBasis);
            d.rotateZ(r.rot);
            d.scale.set(1, 1, 1);
            d.updateMatrix();
            this.ringMesh.setMatrixAt(i, d.matrix);
        }
        if (this.rings.length > 0) this.ringMesh.instanceMatrix.needsUpdate = true;

        // Pickups
        for (let i = this.pickups.length - 1; i >= 0; i--) {
            const p = this.pickups[i];
            p.rot += dt * 2.6;
            if (this.signedDeltaS(p.s, playerS) < -24) {
                this.pickups.splice(i, 1);
            }
        }
        this.pickupMesh.count = this.pickups.length;
        for (let i = 0; i < this.pickups.length; i++) {
            const p = this.pickups[i];
            this.sampleFrame(p.s, f);
            d.position.copy(f.pos).addScaledVector(f.right, p.lx).addScaledVector(f.up, p.ly + Math.sin(timeSec * 4 + i) * 0.4);
            d.rotation.set(p.rot * 0.7, p.rot, 0);
            d.scale.set(1, 1, 1);
            d.updateMatrix();
            this.pickupMesh.setMatrixAt(i, d.matrix);
            this.pickupMesh.setColorAt(i, p.color);
        }
        if (this.pickups.length > 0) {
            this.pickupMesh.instanceMatrix.needsUpdate = true;
            if (this.pickupMesh.instanceColor) this.pickupMesh.instanceColor.needsUpdate = true;
        }

        // Math Override Gates
        for (let i = this.mathGates.length - 1; i >= 0; i--) {
            const g = this.mathGates[i];
            if (g.triggered || this.signedDeltaS(g.s, playerS) < -24) {
                this.mathGates.splice(i, 1);
            }
        }
        for (let i = 0; i < this.mathGateMeshes.length; i++) {
            const gm = this.mathGateMeshes[i];
            if (i < this.mathGates.length) {
                const mg = this.mathGates[i];
                this.sampleFrame(mg.s, f);
                gm.group.visible = true;
                gm.group.position.copy(f.pos).addScaledVector(f.right, mg.lx).addScaledVector(f.up, mg.ly);
                this.orientMeshAlongSpline(gm.group, f);
                gm.outer.rotation.z = timeSec * 0.8;
                gm.inner.rotation.z = -timeSec * 1.4;
            } else {
                gm.group.visible = false;
            }
        }
    }
}
