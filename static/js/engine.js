import * as THREE from '../vendor/three.module.js';
import { EffectComposer } from '../vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/postprocessing/OutputPass.js';

export const GRAPHICS_PRESETS = {
    LOW: {
        name: 'LOW',
        maxDpr: 1.0,
        antialias: false,
        bloom: false,
        bloomStrength: 0.0,
        clouds: 0,
        particleScale: 0.45,
        envMap: false,
    },
    MEDIUM: {
        name: 'MEDIUM',
        maxDpr: 1.35,
        antialias: true,
        bloom: true,
        bloomStrength: 0.28,
        clouds: 26,
        particleScale: 0.72,
        envMap: true,
    },
    HIGH: {
        name: 'HIGH',
        maxDpr: 1.75,
        antialias: true,
        bloom: true,
        bloomStrength: 0.34,
        clouds: 46,
        particleScale: 1.0,
        envMap: true,
    },
    ULTRA: {
        name: 'ULTRA',
        maxDpr: 2.0,
        antialias: true,
        bloom: true,
        bloomStrength: 0.38,
        clouds: 68,
        particleScale: 1.25,
        envMap: true,
    },
};

export function expDamp(current, target, lambda, dt) {
    return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export class InstancedPool {
    constructor(scene, geometry, material, capacity, options = {}) {
        this.capacity = capacity;
        this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
        this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.mesh.frustumCulled = false;
        this.mesh.count = 0;

        this.hasColor = Boolean(options.useColor);
        if (this.hasColor) {
            const c = new THREE.Color(0xffffff);
            for (let i = 0; i < capacity; i++) {
                this.mesh.setColorAt(i, c);
            }
            if (this.mesh.instanceColor) {
                this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
            }
        }

        scene.add(this.mesh);

        this.activeCount = 0;
        this.px = new Float32Array(capacity);
        this.py = new Float32Array(capacity);
        this.pz = new Float32Array(capacity);
        this.prevX = new Float32Array(capacity);
        this.prevY = new Float32Array(capacity);
        this.prevZ = new Float32Array(capacity);
        this.vx = new Float32Array(capacity);
        this.vy = new Float32Array(capacity);
        this.vz = new Float32Array(capacity);
        this.rx = new Float32Array(capacity);
        this.ry = new Float32Array(capacity);
        this.rz = new Float32Array(capacity);
        this.vrx = new Float32Array(capacity);
        this.vry = new Float32Array(capacity);
        this.vrz = new Float32Array(capacity);
        this.sx = new Float32Array(capacity);
        this.sy = new Float32Array(capacity);
        this.sz = new Float32Array(capacity);
        this.life = new Float32Array(capacity);
        this.maxLife = new Float32Array(capacity);
        this.cr = new Float32Array(capacity);
        this.cg = new Float32Array(capacity);
        this.cb = new Float32Array(capacity);
        this.damage = new Float32Array(capacity);
        this.targetIdx = new Int16Array(capacity);
        this.flags = new Uint8Array(capacity);

        this._dummy = new THREE.Object3D();
        this._color = new THREE.Color();
    }

    spawn(cfg) {
        if (this.activeCount >= this.capacity) {
            // Recycle oldest slot 0
            this.removeAt(0);
        }
        const i = this.activeCount++;
        this.px[i] = cfg.x || 0;
        this.py[i] = cfg.y || 0;
        this.pz[i] = cfg.z || 0;
        this.prevX[i] = this.px[i];
        this.prevY[i] = this.py[i];
        this.prevZ[i] = this.pz[i];
        this.vx[i] = cfg.vx || 0;
        this.vy[i] = cfg.vy || 0;
        this.vz[i] = cfg.vz || 0;
        this.rx[i] = cfg.rx || 0;
        this.ry[i] = cfg.ry || 0;
        this.rz[i] = cfg.rz || 0;
        this.vrx[i] = cfg.vrx || 0;
        this.vry[i] = cfg.vry || 0;
        this.vrz[i] = cfg.vrz || 0;
        this.sx[i] = cfg.sx !== undefined ? cfg.sx : 1;
        this.sy[i] = cfg.sy !== undefined ? cfg.sy : 1;
        this.sz[i] = cfg.sz !== undefined ? cfg.sz : 1;
        this.life[i] = 0;
        this.maxLife[i] = cfg.maxLife !== undefined ? cfg.maxLife : 1.0;
        this.damage[i] = cfg.damage || 0;
        this.targetIdx[i] = cfg.targetIdx !== undefined ? cfg.targetIdx : -1;
        this.flags[i] = cfg.flags || 0;
        this.cr[i] = cfg.r !== undefined ? cfg.r : 1;
        this.cg[i] = cfg.g !== undefined ? cfg.g : 1;
        this.cb[i] = cfg.b !== undefined ? cfg.b : 1;
        return i;
    }

    removeAt(i) {
        const last = --this.activeCount;
        if (i !== last) {
            this.px[i] = this.px[last];
            this.py[i] = this.py[last];
            this.pz[i] = this.pz[last];
            this.prevX[i] = this.prevX[last];
            this.prevY[i] = this.prevY[last];
            this.prevZ[i] = this.prevZ[last];
            this.vx[i] = this.vx[last];
            this.vy[i] = this.vy[last];
            this.vz[i] = this.vz[last];
            this.rx[i] = this.rx[last];
            this.ry[i] = this.ry[last];
            this.rz[i] = this.rz[last];
            this.vrx[i] = this.vrx[last];
            this.vry[i] = this.vry[last];
            this.vrz[i] = this.vrz[last];
            this.sx[i] = this.sx[last];
            this.sy[i] = this.sy[last];
            this.sz[i] = this.sz[last];
            this.life[i] = this.life[last];
            this.maxLife[i] = this.maxLife[last];
            this.damage[i] = this.damage[last];
            this.targetIdx[i] = this.targetIdx[last];
            this.flags[i] = this.flags[last];
            this.cr[i] = this.cr[last];
            this.cg[i] = this.cg[last];
            this.cb[i] = this.cb[last];
        }
    }

    clear() {
        this.activeCount = 0;
        this.mesh.count = 0;
    }

    commit(fadeMode = 'none') {
        const n = this.activeCount;
        this.mesh.count = n;
        if (n === 0) return;

        const d = this._dummy;
        const c = this._color;
        for (let i = 0; i < n; i++) {
            const t = this.maxLife[i] > 0 ? Math.min(1, this.life[i] / this.maxLife[i]) : 0;
            let scaleMul = 1;
            if (fadeMode === 'shrink') {
                scaleMul = Math.max(0.01, 1 - t);
            } else if (fadeMode === 'expand') {
                scaleMul = 1 + t * 5.2;
            }
            d.position.set(this.px[i], this.py[i], this.pz[i]);
            d.rotation.set(this.rx[i], this.ry[i], this.rz[i]);
            d.scale.set(this.sx[i] * scaleMul, this.sy[i] * scaleMul, this.sz[i] * scaleMul);
            d.updateMatrix();
            this.mesh.setMatrixAt(i, d.matrix);

            if (this.hasColor) {
                const lum = fadeMode === 'expand' || fadeMode === 'fade' ? Math.max(0.02, 1 - t) : 1;
                c.setRGB(this.cr[i] * lum, this.cg[i] * lum, this.cb[i] * lum);
                this.mesh.setColorAt(i, c);
            }
        }
        this.mesh.instanceMatrix.needsUpdate = true;
        if (this.hasColor && this.mesh.instanceColor) {
            this.mesh.instanceColor.needsUpdate = true;
        }
    }
}

export class GameEngine {
    constructor(canvas, options = {}) {
        this.canvas = canvas;
        this.onContextLost = options.onContextLost || (() => {});
        this.onContextRestored = options.onContextRestored || (() => {});
        this.onAdaptiveDowngrade = options.onAdaptiveDowngrade || (() => {});

        const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
        const savedPreset = localStorage.getItem('aether_graphics') || (isMobile ? 'MEDIUM' : 'HIGH');
        this.presetKey = GRAPHICS_PRESETS[savedPreset] ? savedPreset : 'HIGH';
        this.preset = GRAPHICS_PRESETS[this.presetKey];

        this.scene = new THREE.Scene();
        this.fog = new THREE.FogExp2(0x1a1026, 0.0022);
        this.scene.fog = this.fog;

        this.camera = new THREE.PerspectiveCamera(
            62,
            Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight),
            0.3,
            1400
        );
        this.camera.position.set(0, 4.5, 16);
        this.cameraMode = 'chase'; // 'chase' | 'close' | 'cockpit'
        this.cameraShake = 0;

        // Adaptive FPS tracking (initialized before _initRenderer calls applyPreset)
        this._fpsSamples = [];
        this._fpsWindowTime = 0;
        this._fpsCooldown = 0;
        this.currentFps = 60;
        this.contextLost = false;

        this._initRenderer();
        this._initSkyAndLights();
        this._initPools();
        this._bindEvents();
    }

    _initRenderer() {
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: this.preset.antialias,
            powerPreference: 'high-performance',
            stencil: false,
        });
        this.renderer.toneMapping =
            THREE.AgXToneMapping !== undefined ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.05;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.shadowMap.enabled = false;

        this._updateSize();

        this.composer = new EffectComposer(this.renderer);
        this.renderPass = new RenderPass(this.scene, this.camera);
        this.bloomPass = new UnrealBloomPass(
            new THREE.Vector2(window.innerWidth, window.innerHeight),
            0.34,
            0.42,
            0.88
        );
        this.outputPass = new OutputPass();
        this.composer.addPass(this.renderPass);
        this.composer.addPass(this.bloomPass);
        this.composer.addPass(this.outputPass);

        this._buildTwilightPMREM();
        this.applyPreset(this.presetKey, true);
    }

    _buildTwilightPMREM() {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        pmrem.compileEquirectangularShader();

        const envScene = new THREE.Scene();
        const envGeo = new THREE.SphereGeometry(20, 24, 16);
        const envMat = new THREE.ShaderMaterial({
            side: THREE.BackSide,
            uniforms: {},
            vertexShader: `
                varying vec3 vPos;
                void main() {
                    vPos = position;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                varying vec3 vPos;
                void main() {
                    vec3 d = normalize(vPos);
                    float h = d.y;
                    vec3 zenith = vec3(0.05, 0.08, 0.24);
                    vec3 mid = vec3(0.42, 0.16, 0.45);
                    vec3 horizon = vec3(1.6, 0.62, 0.28);
                    vec3 ground = vec3(0.14, 0.06, 0.14);
                    vec3 col = mix(horizon, mid, smoothstep(0.0, 0.28, h));
                    col = mix(col, zenith, smoothstep(0.22, 0.85, h));
                    if (h < 0.0) {
                        col = mix(horizon * 0.65, ground, smoothstep(0.0, -0.45, h));
                    }
                    vec3 sunDir = normalize(vec3(0.18, 0.16, -0.97));
                    float sun = pow(max(dot(d, sunDir), 0.0), 48.0);
                    col += vec3(3.2, 1.8, 0.9) * sun;
                    gl_FragColor = vec4(col, 1.0);
                }
            `,
        });
        envScene.add(new THREE.Mesh(envGeo, envMat));

        this._envRT = pmrem.fromScene(envScene, 0.035);
        this.scene.environment = this._envRT.texture;

        envGeo.dispose();
        envMat.dispose();
        pmrem.dispose();
    }

    _initSkyAndLights() {
        this.skyUniforms = {
            uZenith: { value: new THREE.Color(0x090f2b) },
            uMid: { value: new THREE.Color(0x4b1d52) },
            uHorizon: { value: new THREE.Color(0xf47a42) },
            uGround: { value: new THREE.Color(0x1b0b1a) },
            uSunColor: { value: new THREE.Color(0xffbd6f) },
            uSunDir: { value: new THREE.Vector3(0.12, 0.14, -0.98).normalize() },
            uStarMix: { value: 0.18 },
            uTime: { value: 0 },
        };

        const skyGeo = new THREE.SphereGeometry(950, 32, 24);
        const skyMat = new THREE.ShaderMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            fog: false,
            uniforms: this.skyUniforms,
            vertexShader: `
                varying vec3 vWorldDir;
                void main() {
                    vWorldDir = normalize(position);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform vec3 uZenith;
                uniform vec3 uMid;
                uniform vec3 uHorizon;
                uniform vec3 uGround;
                uniform vec3 uSunColor;
                uniform vec3 uSunDir;
                uniform float uStarMix;
                uniform float uTime;
                varying vec3 vWorldDir;

                float hash(vec3 p) {
                    p = fract(p * vec3(443.897, 441.423, 437.195));
                    p += dot(p, p.yzx + 19.19);
                    return fract((p.x + p.y) * p.z);
                }

                void main() {
                    vec3 d = normalize(vWorldDir);
                    float y = d.y;
                    vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.24, y));
                    col = mix(col, uZenith, smoothstep(0.18, 0.78, y));
                    if (y < 0.0) {
                        col = mix(uHorizon * 0.72, uGround, smoothstep(0.0, -0.35, y));
                    }

                    // Horizon sunset glow & sun disc
                    float sunCos = max(dot(d, normalize(uSunDir)), 0.0);
                    col += uSunColor * pow(sunCos, 10.0) * 0.45;
                    col += uSunColor * pow(sunCos, 160.0) * 1.45;

                    // Crisp high-altitude stars (strongest in Zone 3)
                    if (y > 0.04 && uStarMix > 0.01) {
                        vec3 cell = floor(d * 240.0);
                        float h = hash(cell);
                        if (h > 0.9935) {
                            float twinkle = 0.65 + 0.35 * sin(uTime * 2.5 + h * 120.0);
                            col += vec3(0.82, 0.92, 1.0) * twinkle * uStarMix * smoothstep(0.04, 0.35, y);
                        }
                    }

                    gl_FragColor = vec4(col, 1.0);
                }
            `,
        });
        this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
        this.skyMesh.frustumCulled = false;
        this.scene.add(this.skyMesh);

        // 3-point twilight lighting rig
        this.hemiLight = new THREE.HemisphereLight(0x8899ff, 0x3b1a24, 0.95);
        this.scene.add(this.hemiLight);

        this.keyLight = new THREE.DirectionalLight(0xffb478, 2.35);
        this.keyLight.position.set(18, 26, -42);
        this.scene.add(this.keyLight);

        this.rimLight = new THREE.DirectionalLight(0x36c8ff, 1.15);
        this.rimLight.position.set(-24, 14, 28);
        this.scene.add(this.rimLight);
    }

    _initPools() {
        // 1. Player plasma lasers
        const laserGeo = new THREE.BoxGeometry(0.14, 0.14, 3.6);
        const laserMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            toneMapped: false,
        });
        // 2. Enemy crimson bolts
        const boltGeo = new THREE.SphereGeometry(0.42, 8, 8);
        const boltMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            toneMapped: false,
        });
        // 3. Homing missiles
        const missileGeo = new THREE.ConeGeometry(0.26, 2.1, 6);
        missileGeo.rotateX(Math.PI * 0.5);
        const missileMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            toneMapped: false,
        });
        // 4. Explosion sparks / debris shards
        const sparkGeo = new THREE.OctahedronGeometry(0.36, 0);
        const sparkMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            toneMapped: false,
        });
        // 5. Shockwaves
        const waveGeo = new THREE.RingGeometry(0.75, 1.0, 28);
        const waveMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
        });
        // 6. Speed streaks
        const streakGeo = new THREE.BoxGeometry(0.05, 0.05, 7.5);
        const streakMat = new THREE.MeshBasicMaterial({
            color: 0xb6ecff,
            transparent: true,
            opacity: 0.34,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        // 7. Smoke / glowing embers
        const smokeGeo = new THREE.DodecahedronGeometry(0.75, 0);
        const smokeMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.38,
            depthWrite: false,
        });

        this.pools = {
            playerLasers: new InstancedPool(this.scene, laserGeo, laserMat, 180, { useColor: true }),
            enemyBolts: new InstancedPool(this.scene, boltGeo, boltMat, 180, { useColor: true }),
            missiles: new InstancedPool(this.scene, missileGeo, missileMat, 48, { useColor: true }),
            sparks: new InstancedPool(this.scene, sparkGeo, sparkMat, 420, { useColor: true }),
            shockwaves: new InstancedPool(this.scene, waveGeo, waveMat, 36, { useColor: true }),
            speedStreaks: new InstancedPool(this.scene, streakGeo, streakMat, 140, { useColor: false }),
            smokePuffs: new InstancedPool(this.scene, smokeGeo, smokeMat, 120, { useColor: true }),
        };
    }

    _bindEvents() {
        this._onResize = () => this._updateSize();
        window.addEventListener('resize', this._onResize);

        this.canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            this.contextLost = true;
            this.onContextLost();
        });
        this.canvas.addEventListener('webglcontextrestored', () => {
            this.contextLost = false;
            this._buildTwilightPMREM();
            this.onContextRestored();
        });
    }

    _updateSize() {
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        const dpr = Math.min(window.devicePixelRatio || 1, this.preset.maxDpr);
        this.renderer.setPixelRatio(dpr);
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        if (this.composer) {
            this.composer.setPixelRatio(dpr);
            this.composer.setSize(w, h);
            if (this.bloomPass) {
                this.bloomPass.setSize(w, h);
            }
        }
    }

    applyPreset(key, silent = false) {
        if (!GRAPHICS_PRESETS[key]) return;
        this.presetKey = key;
        this.preset = GRAPHICS_PRESETS[key];
        localStorage.setItem('aether_graphics', key);
        this.scene.environment = this.preset.envMap && this._envRT ? this._envRT.texture : null;
        if (this.bloomPass) {
            this.bloomPass.strength = this.preset.bloomStrength;
        }
        this._updateSize();
        this._fpsSamples.length = 0;
        this._fpsWindowTime = 0;
        this._fpsCooldown = silent ? 4.0 : 6.0;
    }

    cycleCameraMode() {
        const order = ['chase', 'close', 'cockpit'];
        const next = (order.indexOf(this.cameraMode) + 1) % order.length;
        this.cameraMode = order[next];
        return this.cameraMode;
    }

    addShake(amount) {
        this.cameraShake = Math.min(2.4, Math.max(this.cameraShake, amount));
    }

    updateCamera(playerState, dt, mode = 'flight') {
        if (mode === 'hangar') return;
        this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);

        let targetX = playerState.x * 0.72;
        let targetY = playerState.y * 0.74 + 2.9;
        let targetZ = 14.5;
        let lookX = playerState.x * 0.92;
        let lookY = playerState.y * 0.88 + 0.5;
        let lookZ = -44;
        let baseFov = 62;
        let rollFollow = -playerState.roll * 0.22;

        if (this.cameraMode === 'close') {
            targetX = playerState.x * 0.86;
            targetY = playerState.y * 0.86 + 2.05;
            targetZ = 10.6;
            baseFov = 66;
            rollFollow = -playerState.roll * 0.3;
        } else if (this.cameraMode === 'cockpit') {
            targetX = playerState.x;
            targetY = playerState.y + 0.88;
            targetZ = -1.15;
            lookX = playerState.x + playerState.vx * 0.55;
            lookY = playerState.y + 0.6 + playerState.vy * 0.55;
            lookZ = -65;
            baseFov = 73;
            rollFollow = -playerState.roll * 0.55;
        }

        const boostFov = playerState.boosting ? 15 : 0;
        const speedFov = Math.min(6, (playerState.forwardSpeed - 90) * 0.05);
        const targetFov = baseFov + boostFov + speedFov;
        if (Math.abs(this.camera.fov - targetFov) > 0.05) {
            this.camera.fov = expDamp(this.camera.fov, targetFov, 7.5, dt);
            this.camera.updateProjectionMatrix();
        }

        const dampRate = this.cameraMode === 'cockpit' ? 28 : 10.5;
        this.camera.position.x = expDamp(this.camera.position.x, targetX, dampRate, dt);
        this.camera.position.y = expDamp(this.camera.position.y, targetY, dampRate, dt);
        this.camera.position.z = expDamp(this.camera.position.z, targetZ, dampRate, dt);

        if (this.cameraShake > 0.01) {
            const s = this.cameraShake * 0.42;
            this.camera.position.x += (Math.random() - 0.5) * s;
            this.camera.position.y += (Math.random() - 0.5) * s;
        }

        this.camera.lookAt(lookX, lookY, lookZ);
        this.camera.rotateZ(rollFollow);
        this.skyMesh.position.copy(this.camera.position);
    }

    updateSpeedStreaks(dt, forwardSpeed, boosting) {
        const pool = this.pools.speedStreaks;
        const targetCount = boosting ? 54 : 20;
        if (pool.activeCount < targetCount && Math.random() < (boosting ? 0.95 : 0.45)) {
            const angle = Math.random() * Math.PI * 2;
            const radius = boosting ? 4 + Math.random() * 18 : 8 + Math.random() * 24;
            pool.spawn({
                x: Math.cos(angle) * radius,
                y: Math.sin(angle) * radius * 0.65 + 1.5,
                z: -120 - Math.random() * 70,
                vz: forwardSpeed * (boosting ? 2.45 : 1.75),
                sx: boosting ? 1.5 : 0.9,
                sy: boosting ? 1.5 : 0.9,
                sz: boosting ? 2.2 : 1.0,
                maxLife: 1.5,
            });
        }
        for (let i = pool.activeCount - 1; i >= 0; i--) {
            pool.pz[i] += pool.vz[i] * dt;
            pool.life[i] += dt;
            if (pool.pz[i] > 24 || pool.life[i] >= pool.maxLife[i]) {
                pool.removeAt(i);
            }
        }
        pool.commit('none');
    }

    clearDynamicPools() {
        this.pools.playerLasers.clear();
        this.pools.enemyBolts.clear();
        this.pools.missiles.clear();
        this.pools.sparks.clear();
        this.pools.shockwaves.clear();
        this.pools.speedStreaks.clear();
        this.pools.smokePuffs.clear();
    }

    trackAdaptiveFps(rawDt, activeFlight) {
        if (rawDt <= 0 || rawDt > 0.25) return;
        const instFps = 1 / rawDt;
        this.currentFps = this.currentFps * 0.92 + instFps * 0.08;

        if (!activeFlight) return;
        if (this._fpsCooldown > 0) {
            this._fpsCooldown -= rawDt;
            return;
        }
        this._fpsSamples.push(rawDt);
        this._fpsWindowTime += rawDt;
        if (this._fpsWindowTime >= 3.0) {
            const avgFps = this._fpsSamples.length / this._fpsWindowTime;
            this._fpsSamples.length = 0;
            this._fpsWindowTime = 0;
            if (avgFps < 30 && (this.presetKey === 'ULTRA' || this.presetKey === 'HIGH')) {
                const next = this.presetKey === 'ULTRA' ? 'HIGH' : 'MEDIUM';
                this.applyPreset(next, true);
                this._fpsCooldown = 8.0;
                this.onAdaptiveDowngrade(next, Math.round(avgFps));
            }
        }
    }

    async warmupShaders(onProgress) {
        const start = performance.now();
        const totalMs = 700;
        this.renderer.compile(this.scene, this.camera);
        if (this.preset.bloom && this.composer) {
            this.composer.render();
        } else {
            this.renderer.render(this.scene, this.camera);
        }
        while (performance.now() - start < totalMs) {
            const pct = Math.min(1, (performance.now() - start) / totalMs);
            if (onProgress) onProgress(pct);
            await new Promise((r) => setTimeout(r, 45));
        }
        if (onProgress) onProgress(1);
    }

    render(timeSec) {
        if (this.contextLost) return;
        this.skyUniforms.uTime.value = timeSec;
        if (this.preset.bloom && this.composer) {
            this.composer.render();
        } else {
            this.renderer.render(this.scene, this.camera);
        }
    }
}
