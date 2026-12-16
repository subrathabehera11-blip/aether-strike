import * as THREE from '../vendor/three.module.js';

export const ZONE_DEFS = [
    {
        id: 1,
        name: 'CRIMSON CANYON TWILIGHT',
        shortName: 'ZONE 1 · CRIMSON CANYON',
        zenith: 0x0a0f2c,
        mid: 0x5c2356,
        horizon: 0xf47a42,
        ground: 0x260b14,
        sunColor: 0xffba6a,
        fogColor: 0x3b182d,
        fogDensity: 0.0022,
        starMix: 0.16,
        keyColor: 0xffb376,
        rimColor: 0x35c9ff,
        hemiSky: 0x9988ee,
        hemiGround: 0x451a1d,
    },
    {
        id: 2,
        name: 'NEO-CLOUD CITADEL',
        shortName: 'ZONE 2 · NEO-CLOUD CITADEL',
        zenith: 0x07102c,
        mid: 0x16396e,
        horizon: 0x35c2ff,
        ground: 0x0b1a36,
        sunColor: 0x92ecff,
        fogColor: 0x10284d,
        fogDensity: 0.0020,
        starMix: 0.32,
        keyColor: 0x9de6ff,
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
        fogColor: 0x09132e,
        fogDensity: 0.0018,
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

export class WorldManager {
    constructor(engine) {
        this.engine = engine;
        this.scene = engine.scene;
        this.currentZone = 1;
        this.blendZone = 1;
        this.zoneProgress = 0;

        this._c1 = new THREE.Color();
        this._c2 = new THREE.Color();
        this._dummy = new THREE.Object3D();

        this._initWaterAndFloor();
        this._initCanyonChunks();
        this._initCitadelChunks();
        this._initOrbitalTrench();
        this._initClouds();
        this._initRingsAndPickups();
    }

    _initWaterAndFloor() {
        // Shimmering twilight canyon river & cloud-sea base plane
        this.floorMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uBaseColor: { value: new THREE.Color(0x160a1e) },
                uHighlightColor: { value: new THREE.Color(0xff8444) },
                uGlowAlpha: { value: 1.0 },
            },
            vertexShader: `
                varying vec2 vUv;
                varying float vDist;
                void main() {
                    vUv = uv;
                    vec4 mv = modelViewMatrix * vec4(position, 1.0);
                    vDist = -mv.z;
                    gl_Position = projectionMatrix * mv;
                }
            `,
            fragmentShader: `
                uniform float uTime;
                uniform vec3 uBaseColor;
                uniform vec3 uHighlightColor;
                uniform float uGlowAlpha;
                varying vec2 vUv;
                varying float vDist;
                void main() {
                    float centerBand = exp(-pow((vUv.x - 0.5) * 9.5, 2.0));
                    float ripple1 = sin(vUv.y * 120.0 + uTime * 7.5 + sin(vUv.x * 24.0) * 1.4);
                    float ripple2 = sin(vUv.y * 65.0 - uTime * 5.0 + vUv.x * 38.0);
                    float shimmer = smoothstep(0.35, 0.98, (ripple1 + ripple2) * 0.5 + 0.5) * centerBand;
                    vec3 col = mix(uBaseColor, uHighlightColor, shimmer * 0.72 * uGlowAlpha);
                    float fade = smoothstep(640.0, 120.0, vDist);
                    gl_FragColor = vec4(col, fade * 0.96);
                }
            `,
            transparent: true,
        });
        const floorGeo = new THREE.PlaneGeometry(240, 820, 1, 1);
        floorGeo.rotateX(-Math.PI * 0.5);
        this.floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
        this.floorMesh.position.set(0, -24, -260);
        this.scene.add(this.floorMesh);

        // Distant horizon ringed planet (visible in Zone 2 & 3)
        this.planetGroup = new THREE.Group();
        const planetMat = new THREE.MeshStandardMaterial({
            color: 0x3b66b8,
            emissive: 0x10285a,
            emissiveIntensity: 0.75,
            roughness: 0.6,
            metalness: 0.2,
        });
        const planetMesh = new THREE.Mesh(new THREE.SphereGeometry(54, 24, 18), planetMat);
        const planetRingMat = new THREE.MeshBasicMaterial({
            color: 0x6ecbff,
            transparent: true,
            opacity: 0.48,
            side: THREE.DoubleSide,
        });
        const planetRing = new THREE.Mesh(new THREE.RingGeometry(72, 108, 48), planetRingMat);
        planetRing.rotation.x = Math.PI * 0.42;
        planetRing.rotation.y = 0.28;
        this.planetGroup.add(planetMesh, planetRing);
        this.planetGroup.position.set(-140, 95, -620);
        this.planetGroup.visible = false;
        this.scene.add(this.planetGroup);
    }

    _initCanyonChunks() {
        const rockGeo = new THREE.ConeGeometry(1, 1, 7);
        const rockMat = new THREE.MeshStandardMaterial({
            color: 0x4b1d1c,
            roughness: 0.88,
            metalness: 0.08,
            flatShading: true,
        });
        const count = 88;
        this.canyonMesh = new THREE.InstancedMesh(rockGeo, rockMat, count);
        this.canyonMesh.frustumCulled = false;
        this.scene.add(this.canyonMesh);

        this.canyonRocks = [];
        for (let i = 0; i < count; i++) {
            const side = i % 2 === 0 ? -1 : 1;
            const z = -660 + Math.floor(i / 2) * 16;
            const distFromCenter = 24 + (i % 5) * 7.5 + Math.random() * 5;
            const height = 26 + ((i * 19) % 34);
            const radius = 8 + ((i * 7) % 10);
            this.canyonRocks.push({
                side,
                x: side * distFromCenter,
                y: -25 + height * 0.42,
                z,
                rx: (Math.random() - 0.5) * 0.16,
                ry: Math.random() * Math.PI * 2,
                rz: side * -0.08,
                sx: radius,
                sy: height,
                sz: radius * 1.15,
            });
        }
    }

    _initCitadelChunks() {
        // Futuristic glass skyscrapers + glowing neon strips
        const towerGeo = new THREE.BoxGeometry(1, 1, 1);
        const towerMat = new THREE.MeshPhysicalMaterial({
            color: 0x0d1b34,
            metalness: 0.72,
            roughness: 0.22,
            clearcoat: 0.85,
        });
        const stripGeo = new THREE.BoxGeometry(1, 1, 1);
        const stripMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            toneMapped: false,
        });

        const count = 64;
        this.citadelMesh = new THREE.InstancedMesh(towerGeo, towerMat, count);
        this.citadelStrips = new THREE.InstancedMesh(stripGeo, stripMat, count);
        this.citadelStrips.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
        this.citadelMesh.frustumCulled = false;
        this.citadelStrips.frustumCulled = false;
        this.scene.add(this.citadelMesh, this.citadelStrips);

        this.citadelTowers = [];
        for (let i = 0; i < count; i++) {
            const side = i % 2 === 0 ? -1 : 1;
            const z = -640 + Math.floor(i / 2) * 21;
            const w = 7 + ((i * 5) % 8);
            const h = 34 + ((i * 17) % 48);
            const x = side * (25 + ((i * 11) % 24));
            const isCyan = i % 3 !== 0;
            this.citadelTowers.push({
                side,
                x,
                y: -30 + h * 0.5,
                z,
                w,
                h,
                d: w,
                color: new THREE.Color(isCyan ? 0x00e5ff : 0xff46c6),
            });
        }

        // Holographic sky-bridges arching high over corridor
        const bridgeGeo = new THREE.TorusGeometry(28, 0.32, 6, 36, Math.PI);
        const bridgeMat = new THREE.MeshBasicMaterial({
            color: 0x00d8ff,
            transparent: true,
            opacity: 0.65,
            toneMapped: false,
        });
        this.skyBridges = new THREE.InstancedMesh(bridgeGeo, bridgeMat, 8);
        this.skyBridges.frustumCulled = false;
        this.scene.add(this.skyBridges);
        this.skyBridgeZ = Array.from({ length: 8 }, (_, i) => -620 + i * 85);
    }

    _initOrbitalTrench() {
        // Massive metallic trench walls & ribs
        const ribGeo = new THREE.BoxGeometry(1, 1, 1);
        const ribMat = new THREE.MeshStandardMaterial({
            color: 0x1a2438,
            metalness: 0.85,
            roughness: 0.35,
        });
        const conduitGeo = new THREE.BoxGeometry(1, 1, 1);
        const conduitMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            toneMapped: false,
        });

        const count = 48;
        this.trenchWalls = new THREE.InstancedMesh(ribGeo, ribMat, count);
        this.trenchGlows = new THREE.InstancedMesh(conduitGeo, conduitMat, count);
        this.trenchGlows.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
        this.trenchWalls.frustumCulled = false;
        this.trenchGlows.frustumCulled = false;
        this.scene.add(this.trenchWalls, this.trenchGlows);

        this.trenchBays = [];
        for (let i = 0; i < count; i++) {
            const side = i % 2 === 0 ? -1 : 1;
            const z = -660 + Math.floor(i / 2) * 28;
            const isAmber = Math.floor(i / 2) % 3 === 0;
            this.trenchBays.push({
                side,
                x: side * 26,
                y: 0,
                z,
                color: new THREE.Color(isAmber ? 0xff922e : 0x26d8ff),
            });
        }
    }

    _initClouds() {
        const cloudGeo = new THREE.DodecahedronGeometry(1, 1);
        const cloudMat = new THREE.MeshStandardMaterial({
            color: 0xd8a8b8,
            roughness: 0.95,
            metalness: 0.0,
            transparent: true,
            opacity: 0.34,
            depthWrite: false,
        });
        this.maxClouds = 68;
        this.cloudMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, this.maxClouds);
        this.cloudMesh.frustumCulled = false;
        this.scene.add(this.cloudMesh);

        this.clouds = [];
        for (let i = 0; i < this.maxClouds; i++) {
            const side = Math.random() < 0.5 ? -1 : 1;
            this.clouds.push({
                x: side * (16 + Math.random() * 44),
                y: -16 + Math.random() * 22,
                z: -620 + Math.random() * 640,
                sx: 9 + Math.random() * 14,
                sy: 3.5 + Math.random() * 5,
                sz: 12 + Math.random() * 18,
            });
        }
    }

    _initRingsAndPickups() {
        // Boost Rings pool (InstancedMesh + collision state)
        const ringGeo = new THREE.TorusGeometry(4.2, 0.26, 10, 28);
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0x1bf2ff,
            toneMapped: false,
        });
        this.maxRings = 10;
        this.ringMesh = new THREE.InstancedMesh(ringGeo, ringMat, this.maxRings);
        this.ringMesh.frustumCulled = false;
        this.scene.add(this.ringMesh);

        this.rings = [];
        this.ringSpawnTimer = 2.0;

        // Pickups pool
        const pickGeo = new THREE.OctahedronGeometry(1.35, 0);
        const pickMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            toneMapped: false,
        });
        this.maxPickups = 12;
        this.pickupMesh = new THREE.InstancedMesh(pickGeo, pickMat, this.maxPickups);
        this.pickupMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.maxPickups * 3), 3);
        this.pickupMesh.frustumCulled = false;
        this.scene.add(this.pickupMesh);

        this.pickups = [];
    }

    reset() {
        this.currentZone = 1;
        this.blendZone = 1;
        this.zoneProgress = 0;
        this.rings.length = 0;
        this.pickups.length = 0;
        this.ringSpawnTimer = 1.6;
        this._applyZoneAtmosphere(1);
    }

    setZone(zoneNum) {
        this.currentZone = ((zoneNum - 1) % 3) + 1;
    }

    spawnRing(x, y, z = -340) {
        if (this.rings.length >= this.maxRings) return;
        this.rings.push({
            x,
            y,
            z,
            prevZ: z,
            rot: Math.random() * Math.PI,
            collected: false,
        });
    }

    spawnPickup(x, y, z, forcedType = null) {
        if (this.pickups.length >= this.maxPickups) return;
        const t = forcedType
            ? PICKUP_TYPES.find((p) => p.id === forcedType) || PICKUP_TYPES[0]
            : PICKUP_TYPES[Math.floor(Math.random() * PICKUP_TYPES.length)];
        this.pickups.push({
            type: t.id,
            label: t.label,
            color: new THREE.Color(t.color),
            x,
            y,
            z,
            prevZ: z,
            rot: 0,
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

        // Cloud tint
        this._c1.setHex(a.horizon);
        this.cloudMesh.material.color.copy(this._c1).lerp(new THREE.Color(0xffffff), 0.35);
    }

    update(dt, timeSec, forwardSpeed, inMenuOrHangar = false) {
        this.floorMat.uniforms.uTime.value = timeSec;

        // Smooth transition toward active zone
        const diff = this.currentZone - this.blendZone;
        if (Math.abs(diff) > 0.001) {
            const step = dt * 0.45;
            if (Math.abs(diff) <= step) {
                this.blendZone = this.currentZone;
            } else {
                this.blendZone += Math.sign(diff) * step;
            }
        }
        this._applyZoneAtmosphere(this.blendZone);

        const activeZoneInt = Math.round(this.blendZone);
        const showCanyon = activeZoneInt === 1;
        const showCitadel = activeZoneInt === 2;
        const showTrench = activeZoneInt === 3;

        this.canyonMesh.visible = showCanyon;
        this.citadelMesh.visible = showCitadel;
        this.citadelStrips.visible = showCitadel;
        this.skyBridges.visible = showCitadel;
        this.trenchWalls.visible = showTrench;
        this.trenchGlows.visible = showTrench;
        this.planetGroup.visible = showCitadel || showTrench;
        this.floorMat.uniforms.uGlowAlpha.value = showCanyon ? 1.0 : showCitadel ? 0.5 : 0.25;

        if (this.planetGroup.visible) {
            this.planetGroup.rotation.y = timeSec * 0.025;
        }

        const dz = forwardSpeed * dt;
        const d = this._dummy;

        // Zone 1: Canyon rocks
        if (showCanyon) {
            for (let i = 0; i < this.canyonRocks.length; i++) {
                const r = this.canyonRocks[i];
                r.z += dz;
                if (r.z > 40) {
                    r.z -= 704;
                }
                d.position.set(r.x, r.y, r.z);
                d.rotation.set(r.rx, r.ry, r.rz);
                d.scale.set(r.sx, r.sy, r.sz);
                d.updateMatrix();
                this.canyonMesh.setMatrixAt(i, d.matrix);
            }
            this.canyonMesh.instanceMatrix.needsUpdate = true;
        }

        // Zone 2: Neo-Cloud Citadel
        if (showCitadel) {
            for (let i = 0; i < this.citadelTowers.length; i++) {
                const t = this.citadelTowers[i];
                t.z += dz;
                if (t.z > 40) {
                    t.z -= 672;
                }
                d.position.set(t.x, t.y, t.z);
                d.rotation.set(0, 0, 0);
                d.scale.set(t.w, t.h, t.d);
                d.updateMatrix();
                this.citadelMesh.setMatrixAt(i, d.matrix);

                d.position.set(t.x - t.side * (t.w * 0.51), t.y + t.h * 0.12, t.z);
                d.scale.set(0.32, t.h * 0.72, t.d * 0.45);
                d.updateMatrix();
                this.citadelStrips.setMatrixAt(i, d.matrix);
                this.citadelStrips.setColorAt(i, t.color);
            }
            this.citadelMesh.instanceMatrix.needsUpdate = true;
            this.citadelStrips.instanceMatrix.needsUpdate = true;
            if (this.citadelStrips.instanceColor) this.citadelStrips.instanceColor.needsUpdate = true;

            for (let i = 0; i < this.skyBridgeZ.length; i++) {
                this.skyBridgeZ[i] += dz;
                if (this.skyBridgeZ[i] > 40) this.skyBridgeZ[i] -= 680;
                d.position.set(0, -10, this.skyBridgeZ[i]);
                d.rotation.set(0, 0, 0);
                d.scale.set(1, 1, 1);
                d.updateMatrix();
                this.skyBridges.setMatrixAt(i, d.matrix);
            }
            this.skyBridges.instanceMatrix.needsUpdate = true;
        }

        // Zone 3: Orbital Ring Trench
        if (showTrench) {
            for (let i = 0; i < this.trenchBays.length; i++) {
                const b = this.trenchBays[i];
                b.z += dz;
                if (b.z > 40) b.z -= 672;

                d.position.set(b.x, b.y, b.z);
                d.rotation.set(0, 0, b.side * -0.14);
                d.scale.set(9, 46, 22);
                d.updateMatrix();
                this.trenchWalls.setMatrixAt(i, d.matrix);

                d.position.set(b.x - b.side * 4.8, b.y + 4, b.z);
                d.rotation.set(0, 0, b.side * -0.14);
                d.scale.set(0.45, 30, 1.4);
                d.updateMatrix();
                this.trenchGlows.setMatrixAt(i, d.matrix);
                this.trenchGlows.setColorAt(i, b.color);
            }
            this.trenchWalls.instanceMatrix.needsUpdate = true;
            this.trenchGlows.instanceMatrix.needsUpdate = true;
            if (this.trenchGlows.instanceColor) this.trenchGlows.instanceColor.needsUpdate = true;
        }

        // Volumetric-style low mist clouds
        const cloudBudget = showTrench ? 0 : Math.min(this.maxClouds, this.engine.preset.clouds);
        this.cloudMesh.count = cloudBudget;
        if (cloudBudget > 0) {
            for (let i = 0; i < cloudBudget; i++) {
                const c = this.clouds[i];
                c.z += dz * 0.82;
                if (c.z > 40) {
                    c.z -= 650;
                }
                d.position.set(c.x, c.y, c.z);
                d.rotation.set(0, i * 0.4, 0);
                d.scale.set(c.sx, c.sy, c.sz);
                d.updateMatrix();
                this.cloudMesh.setMatrixAt(i, d.matrix);
            }
            this.cloudMesh.instanceMatrix.needsUpdate = true;
        }

        if (inMenuOrHangar) {
            this.ringMesh.count = 0;
            this.pickupMesh.count = 0;
            return;
        }

        // Boost ring spawning & movement
        this.ringSpawnTimer -= dt;
        if (this.ringSpawnTimer <= 0) {
            this.ringSpawnTimer = 5.2 + Math.random() * 2.4;
            const rx = (Math.random() - 0.5) * 20;
            const ry = (Math.random() - 0.5) * 10 + 0.5;
            this.spawnRing(rx, ry, -360);
        }

        for (let i = this.rings.length - 1; i >= 0; i--) {
            const r = this.rings[i];
            r.prevZ = r.z;
            r.z += dz;
            r.rot += dt * 1.6;
            if (r.z > 22 || r.collected) {
                this.rings.splice(i, 1);
            }
        }
        this.ringMesh.count = this.rings.length;
        for (let i = 0; i < this.rings.length; i++) {
            const r = this.rings[i];
            d.position.set(r.x, r.y, r.z);
            d.rotation.set(0, 0, r.rot);
            d.scale.set(1, 1, 1);
            d.updateMatrix();
            this.ringMesh.setMatrixAt(i, d.matrix);
        }
        if (this.rings.length > 0) this.ringMesh.instanceMatrix.needsUpdate = true;

        // Pickups movement
        for (let i = this.pickups.length - 1; i >= 0; i--) {
            const p = this.pickups[i];
            p.prevZ = p.z;
            p.z += dz * 0.72;
            p.rot += dt * 2.6;
            if (p.z > 22) {
                this.pickups.splice(i, 1);
            }
        }
        this.pickupMesh.count = this.pickups.length;
        for (let i = 0; i < this.pickups.length; i++) {
            const p = this.pickups[i];
            d.position.set(p.x, p.y + Math.sin(timeSec * 4 + i) * 0.35, p.z);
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
    }
}
