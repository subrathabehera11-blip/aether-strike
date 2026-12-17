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
        treeRatio: 0.3,
        particleScale: 0.45,
        radialStreaks: false,
        envMap: false,
    },
    MEDIUM: {
        name: 'MEDIUM',
        maxDpr: 1.15,
        antialias: true,
        bloom: true,
        bloomStrength: 0.28,
        clouds: 24,
        treeRatio: 0.6,
        particleScale: 0.72,
        radialStreaks: false,
        envMap: true,
    },
    HIGH: {
        name: 'HIGH',
        maxDpr: 1.25,
        antialias: true,
        bloom: true,
        bloomStrength: 0.34,
        clouds: 36,
        treeRatio: 0.85,
        particleScale: 1.0,
        radialStreaks: true,
        envMap: true,
    },
    ULTRA: {
        name: 'ULTRA',
        maxDpr: 1.75,
        antialias: true,
        bloom: true,
        bloomStrength: 0.38,
        clouds: 64,
        treeRatio: 1.0,
        particleScale: 1.25,
        radialStreaks: true,
        envMap: true,
    },
};

export function expDamp(current, target, lambda, dt) {
    return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function makeProceduralFallbackCanvas(kind) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    if (kind === 'hull') {
        ctx.fillStyle = '#505866';
        ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = '#2d333d';
        ctx.lineWidth = 3;
        for (let i = 0; i <= 512; i += 64) {
            ctx.strokeRect(i, 0, 64, 512);
            ctx.strokeRect(0, i, 512, 64);
        }
    } else if (kind === 'rock') {
        ctx.fillStyle = '#4c2528';
        ctx.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 512; y += 24) {
            ctx.fillStyle = y % 48 === 0 ? '#5c2d30' : '#3a1b1f';
            ctx.fillRect(0, y, 512, 16);
        }
    } else if (kind === 'bark') {
        ctx.fillStyle = '#3d2c22';
        ctx.fillRect(0, 0, 512, 512);
        ctx.fillStyle = '#281b14';
        for (let x = 0; x < 512; x += 18) {
            ctx.fillRect(x, 0, 6, 512);
        }
    } else if (kind === 'pine') {
        ctx.clearRect(0, 0, 512, 512);
        ctx.strokeStyle = '#2c5c38';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(256, 480);
        ctx.lineTo(256, 40);
        ctx.stroke();
        for (let y = 70; y < 440; y += 16) {
            const w = (y / 440) * 190;
            ctx.strokeStyle = y % 32 === 0 ? '#397546' : '#265332';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(256, y);
            ctx.lineTo(256 - w, y - 34);
            ctx.moveTo(256, y);
            ctx.lineTo(256 + w, y - 34);
            ctx.stroke();
        }
    } else {
        const grad = ctx.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0, '#090f2c');
        grad.addColorStop(0.55, '#592458');
        grad.addColorStop(1, '#f47a42');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);
    }
    return c;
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
        // Spline-space tracking for curved projectile/entity pools
        this.ss = new Float32Array(capacity);
        this.lx = new Float32Array(capacity);
        this.ly = new Float32Array(capacity);
        this.prevS = new Float32Array(capacity);
        this.prevLx = new Float32Array(capacity);
        this.prevLy = new Float32Array(capacity);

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
            this.removeAt(0);
        }
        const i = this.activeCount++;
        this.px[i] = cfg.x || 0;
        this.py[i] = cfg.y || 0;
        this.pz[i] = cfg.z || 0;
        this.ss[i] = cfg.s || 0;
        this.lx[i] = cfg.lx || 0;
        this.ly[i] = cfg.ly || 0;
        this.prevS[i] = this.ss[i];
        this.prevLx[i] = this.lx[i];
        this.prevLy[i] = this.ly[i];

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
            this.ss[i] = this.ss[last];
            this.lx[i] = this.lx[last];
            this.ly[i] = this.ly[last];
            this.prevS[i] = this.prevS[last];
            this.prevLx[i] = this.prevLx[last];
            this.prevLy[i] = this.prevLy[last];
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
        this.fog = new THREE.FogExp2(0x1a1026, 0.0017);
        this.scene.fog = this.fog;

        this.camera = new THREE.PerspectiveCamera(
            60,
            Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight),
            0.3,
            1600
        );
        this.camera.position.set(0, 4.5, 16);
        this.cameraMode = 'chase';
        this.cameraShake = 0;

        this._fpsSamples = [];
        this._fpsWindowTime = 0;
        this._fpsCooldown = 0;
        this.currentFps = 60;
        this.contextLost = false;

        this._camPos = new THREE.Vector3();
        this._camLook = new THREE.Vector3();
        this._camTargetPos = new THREE.Vector3();
        this._camUp = new THREE.Vector3(0, 1, 0);
        this._smoothCamX = 0;
        this._smoothCamY = 2.8;
        this._smoothRoll = 0;

        this._initRenderer();
        this._loadTextures();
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
        this.renderer.toneMappingExposure = 1.08;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.shadowMap.enabled = false;

        // Detect software WebGL (SwiftShader/llvmpipe) to ensure locked responsiveness
        try {
            const gl = this.renderer.getContext();
            const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
            const rendererName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
            if (/swiftshader|llvmpipe|software|basic render/i.test(rendererName) && !localStorage.getItem('aether_graphics')) {
                this.presetKey = 'LOW';
                this.preset = GRAPHICS_PRESETS.LOW;
            }
        } catch {}

        this._updateSize();

        this.composer = new EffectComposer(this.renderer);
        this.renderPass = new RenderPass(this.scene, this.camera);
        this.bloomPass = new UnrealBloomPass(
            new THREE.Vector2(Math.max(256, Math.floor(window.innerWidth * 0.65)), Math.max(256, Math.floor(window.innerHeight * 0.65))),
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

    _loadTexture(url, fallbackKind, opts = {}) {
        const tex = new THREE.CanvasTexture(makeProceduralFallbackCanvas(fallbackKind));
        tex.wrapS = opts.wrapS || THREE.RepeatWrapping;
        tex.wrapT = opts.wrapT || THREE.RepeatWrapping;
        tex.colorSpace = opts.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
        const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy() || 1);
        tex.anisotropy = maxAniso;

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            tex.image = img;
            tex.needsUpdate = true;
        };
        img.src = url;
        return tex;
    }

    _loadTextures() {
        this.assets = {
            hull: {
                map: this._loadTexture('/static/assets/textures/jet_hull_albedo.png', 'hull', { srgb: true, repeat: [1.5, 1.5] }),
                bumpMap: this._loadTexture('/static/assets/textures/jet_hull_bump.png', 'hull', { srgb: false, repeat: [1.5, 1.5] }),
                roughnessMap: this._loadTexture('/static/assets/textures/jet_hull_roughness.png', 'hull', { srgb: false, repeat: [1.5, 1.5] }),
            },
            cliff: this._loadTexture('/static/assets/textures/cliff_rock_albedo.png', 'rock', { srgb: true, repeat: [1.5, 2.2] }),
            bark: this._loadTexture('/static/assets/textures/bark_albedo.png', 'bark', { srgb: true, repeat: [1, 2] }),
            pine: this._loadTexture('/static/assets/textures/pine_branch_alpha.png', 'pine', {
                srgb: true,
                wrapS: THREE.ClampToEdgeWrapping,
                wrapT: THREE.ClampToEdgeWrapping,
            }),
            skies: [
                this._loadTexture('/static/assets/sky/sky_canyon_twilight.png', 'sky', {
                    srgb: true,
                    wrapS: THREE.MirroredRepeatWrapping,
                    wrapT: THREE.ClampToEdgeWrapping,
                }),
                this._loadTexture('/static/assets/sky/sky_citadel_dusk.png', 'sky', {
                    srgb: true,
                    wrapS: THREE.MirroredRepeatWrapping,
                    wrapT: THREE.ClampToEdgeWrapping,
                }),
                this._loadTexture('/static/assets/sky/sky_orbital_horizon.png', 'sky', {
                    srgb: true,
                    wrapS: THREE.MirroredRepeatWrapping,
                    wrapT: THREE.ClampToEdgeWrapping,
                }),
            ],
        };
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
                    vec3 zenith = vec3(0.06, 0.1, 0.28);
                    vec3 mid = vec3(0.45, 0.18, 0.48);
                    vec3 horizon = vec3(1.75, 0.68, 0.32);
                    vec3 ground = vec3(0.16, 0.08, 0.16);
                    vec3 col = mix(horizon, mid, smoothstep(0.0, 0.28, h));
                    col = mix(col, zenith, smoothstep(0.22, 0.85, h));
                    if (h < 0.0) {
                        col = mix(horizon * 0.65, ground, smoothstep(0.0, -0.45, h));
                    }
                    vec3 sunDir = normalize(vec3(0.18, 0.16, -0.97));
                    float sun = pow(max(dot(d, sunDir), 0.0), 48.0);
                    col += vec3(3.4, 2.0, 1.0) * sun;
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
            uTexA: { value: this.assets.skies[0] },
            uTexB: { value: this.assets.skies[1] },
            uTexMix: { value: 0.0 },
            uZenith: { value: new THREE.Color(0x090f2b) },
            uMid: { value: new THREE.Color(0x4b1d52) },
            uHorizon: { value: new THREE.Color(0xf47a42) },
            uGround: { value: new THREE.Color(0x1b0b1a) },
            uSunColor: { value: new THREE.Color(0xffbd6f) },
            uSunDir: { value: new THREE.Vector3(0.12, 0.14, -0.98).normalize() },
            uStarMix: { value: 0.18 },
            uTime: { value: 0 },
        };

        const skyGeo = new THREE.SphereGeometry(1250, 32, 24);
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
                uniform sampler2D uTexA;
                uniform sampler2D uTexB;
                uniform float uTexMix;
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
                    vec3 gradCol = mix(uHorizon, uMid, smoothstep(-0.02, 0.24, y));
                    gradCol = mix(gradCol, uZenith, smoothstep(0.18, 0.78, y));
                    if (y < 0.0) {
                        gradCol = mix(uHorizon * 0.72, uGround, smoothstep(0.0, -0.35, y));
                    }

                    // Cylindrical mirrored AI panorama blend above horizon (zero seam at +-180 deg)
                    float u = atan(d.x, -d.z) / 3.14159265;
                    float v = clamp(y * 1.18 + 0.18, 0.02, 0.98);
                    vec3 pano = texture2D(uTexA, vec2(u, v)).rgb;
                    if (uTexMix > 0.01) {
                        vec3 texB = texture2D(uTexB, vec2(u, v)).rgb;
                        pano = mix(pano, texB, uTexMix);
                    }
                    float panoMask = smoothstep(-0.08, 0.14, y) * (1.0 - smoothstep(0.62, 0.92, y));
                    vec3 col = mix(gradCol, pano, panoMask * 0.84);

                    float sunCos = max(dot(d, normalize(uSunDir)), 0.0);
                    col += uSunColor * pow(sunCos, 12.0) * 0.35;
                    col += uSunColor * pow(sunCos, 180.0) * 1.25;

                    if (y > 0.06 && uStarMix > 0.01) {
                        vec3 cell = floor(d * 240.0);
                        float h = hash(cell);
                        if (h > 0.9935) {
                            float twinkle = 0.65 + 0.35 * sin(uTime * 2.5 + h * 120.0);
                            col += vec3(0.82, 0.92, 1.0) * twinkle * uStarMix * smoothstep(0.06, 0.38, y);
                        }
                    }

                    gl_FragColor = vec4(col, 1.0);
                }
            `,
        });
        this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
        this.skyMesh.frustumCulled = false;
        this.scene.add(this.skyMesh);

        this.hemiLight = new THREE.HemisphereLight(0xa0a8ff, 0x4b242a, 1.35);
        this.scene.add(this.hemiLight);

        this.keyLight = new THREE.DirectionalLight(0xffbe82, 2.75);
        this.keyLight.position.set(22, 32, -45);
        this.scene.add(this.keyLight);

        this.rimLight = new THREE.DirectionalLight(0x4ad4ff, 1.45);
        this.rimLight.position.set(-28, 16, 28);
        this.scene.add(this.rimLight);

        // Camera-coupled subtle specular fill so 6th-gen jet PBR hull seams gleam on every spline heading
        this.jetFillLight = new THREE.DirectionalLight(0xffe6cc, 1.35);
        this.jetFillLight.position.set(14, 18, 24);
        this.scene.add(this.jetFillLight);
    }

    _initPools() {
        const laserGeo = new THREE.BoxGeometry(0.16, 0.16, 4.0);
        const laserMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });

        const boltGeo = new THREE.SphereGeometry(0.45, 8, 8);
        const boltMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });

        const missileGeo = new THREE.ConeGeometry(0.28, 2.2, 6);
        missileGeo.rotateX(Math.PI * 0.5);
        const missileMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });

        const sparkGeo = new THREE.OctahedronGeometry(0.36, 0);
        const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });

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

        const streakGeo = new THREE.BoxGeometry(0.05, 0.05, 8.0);
        const streakMat = new THREE.MeshBasicMaterial({
            color: 0xc2f0ff,
            transparent: true,
            opacity: 0.38,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });

        const smokeGeo = new THREE.DodecahedronGeometry(0.78, 0);
        const smokeMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
        });

        const flareGeo = new THREE.OctahedronGeometry(0.42, 0);
        const flareMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            toneMapped: false,
        });

        this.pools = {
            playerLasers: new InstancedPool(this.scene, laserGeo, laserMat, 180, { useColor: true }),
            enemyBolts: new InstancedPool(this.scene, boltGeo, boltMat, 180, { useColor: true }),
            missiles: new InstancedPool(this.scene, missileGeo, missileMat, 48, { useColor: true }),
            sparks: new InstancedPool(this.scene, sparkGeo, sparkMat, 420, { useColor: true }),
            shockwaves: new InstancedPool(this.scene, waveGeo, waveMat, 36, { useColor: true }),
            speedStreaks: new InstancedPool(this.scene, streakGeo, streakMat, 140, { useColor: false }),
            smokePuffs: new InstancedPool(this.scene, smokeGeo, smokeMat, 160, { useColor: true }),
            flares: new InstancedPool(this.scene, flareGeo, flareMat, 72, { useColor: true }),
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
                this.bloomPass.setSize(Math.max(256, Math.floor(w * 0.65)), Math.max(256, Math.floor(h * 0.65)));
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

    updateSplineCamera(playerState, splineFrame, dt) {
        this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);

        // Smooth camera lateral/vertical offset + gentle swing outside curve apex so ship silhouette shines!
        const curveSwing = -splineFrame.curvature * 140;
        let targetX = playerState.x * 0.7 + curveSwing;
        let targetY = playerState.y * 0.74 + 3.0;
        let backDist = 14.5;
        let lookAhead = 46;
        let baseFov = 58;
        let rollFollow = -playerState.roll * 0.24 - splineFrame.bankAngle * 0.28;

        if (this.cameraMode === 'close') {
            targetX = playerState.x * 0.86 + curveSwing * 0.5;
            targetY = playerState.y * 0.86 + 2.1;
            backDist = 10.6;
            baseFov = 63;
            rollFollow = -playerState.roll * 0.32 - splineFrame.bankAngle * 0.35;
        } else if (this.cameraMode === 'cockpit') {
            targetX = playerState.x;
            targetY = playerState.y + 0.92;
            backDist = -1.25;
            lookAhead = 68;
            baseFov = 70;
            rollFollow = -playerState.roll * 0.55 - splineFrame.bankAngle * 0.55;
        }

        const boostFov = playerState.boosting ? 16 : 0;
        const speedFov = Math.min(6, Math.max(0, (playerState.forwardSpeed - 90) * 0.04));
        const targetFov = baseFov + boostFov + speedFov;
        if (Math.abs(this.camera.fov - targetFov) > 0.05) {
            this.camera.fov = expDamp(this.camera.fov, targetFov, 7.5, dt);
            this.camera.updateProjectionMatrix();
        }

        const dampRate = this.cameraMode === 'cockpit' ? 28 : 10.0;
        this._smoothCamX = expDamp(this._smoothCamX, targetX, dampRate, dt);
        this._smoothCamY = expDamp(this._smoothCamY, targetY, dampRate, dt);
        this._smoothRoll = expDamp(this._smoothRoll, rollFollow, 9.5, dt);

        // Compute world position from spline center + right/up/tangent
        this._camTargetPos
            .copy(splineFrame.pos)
            .addScaledVector(splineFrame.right, this._smoothCamX)
            .addScaledVector(splineFrame.up, this._smoothCamY)
            .addScaledVector(splineFrame.tangent, -backDist);

        this.camera.position.lerp(this._camTargetPos, 1 - Math.exp(-18 * dt));

        if (this.cameraShake > 0.01) {
            const s = this.cameraShake * 0.42;
            this.camera.position.x += (Math.random() - 0.5) * s;
            this.camera.position.y += (Math.random() - 0.5) * s;
        }

        this._camLook
            .copy(splineFrame.pos)
            .addScaledVector(splineFrame.right, playerState.x * 0.9 + splineFrame.curvature * 80)
            .addScaledVector(splineFrame.up, playerState.y * 0.88 + 0.6)
            .addScaledVector(splineFrame.tangent, lookAhead);

        this.camera.up.set(0, 1, 0);
        this.camera.lookAt(this._camLook);
        this.camera.rotateZ(this._smoothRoll);
        this.skyMesh.position.copy(this.camera.position);

        // Keep jetFillLight shining cleanly over the jet's dorsal hull from camera side
        this.jetFillLight.position.set(
            this.camera.position.x + 12,
            this.camera.position.y + 18,
            this.camera.position.z + 10
        );
        this.jetFillLight.target.position.copy(splineFrame.pos);
        this.jetFillLight.target.updateMatrixWorld();
    }

    updateSpeedStreaks(dt, splineFrame, forwardSpeed, boosting, worldSys) {
        const pool = this.pools.speedStreaks;
        const allowStreaks = boosting && this.preset.radialStreaks;
        const targetCount = allowStreaks ? 46 : boosting ? 18 : 10;

        if (pool.activeCount < targetCount && Math.random() < (boosting ? 0.92 : 0.35)) {
            const angle = Math.random() * Math.PI * 2;
            const radius = boosting ? 5 + Math.random() * 16 : 9 + Math.random() * 20;
            pool.spawn({
                s: splineFrame.s + 100 + Math.random() * 60,
                lx: Math.cos(angle) * radius,
                ly: Math.sin(angle) * radius * 0.65 + 1.5,
                vz: forwardSpeed * (boosting ? 2.5 : 1.7),
                sx: boosting ? 1.45 : 0.85,
                sy: boosting ? 1.45 : 0.85,
                sz: boosting ? 2.3 : 1.0,
                maxLife: 1.15,
            });
        }

        const f = { pos: new THREE.Vector3(), tangent: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(), curvature: 0, bankAngle: 0, s: 0 };
        for (let i = pool.activeCount - 1; i >= 0; i--) {
            pool.ss[i] -= pool.vz[i] * dt;
            pool.life[i] += dt;
            if (pool.life[i] >= pool.maxLife[i] || pool.ss[i] < splineFrame.s - 20) {
                pool.removeAt(i);
                continue;
            }
            worldSys.sampleFrame(pool.ss[i], f);
            pool.px[i] = f.pos.x + f.right.x * pool.lx[i] + f.up.x * pool.ly[i];
            pool.py[i] = f.pos.y + f.right.y * pool.lx[i] + f.up.y * pool.ly[i];
            pool.pz[i] = f.pos.z + f.right.z * pool.lx[i] + f.up.z * pool.ly[i];
            pool.ry[i] = Math.atan2(f.tangent.x, f.tangent.z);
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
        this.pools.flares.clear();
    }

    trackAdaptiveFps(rawDt, activeFlight) {
        if (rawDt <= 0 || rawDt > 1.0) return;
        const instFps = 1 / rawDt;
        this.currentFps = this.currentFps * 0.9 + instFps * 0.1;

        if (this._fpsCooldown > 0) {
            this._fpsCooldown -= rawDt;
            return;
        }
        this._fpsSamples.push(rawDt);
        this._fpsWindowTime += rawDt;
        const windowLimit = activeFlight ? 2.0 : 1.0;
        if (this._fpsWindowTime >= windowLimit) {
            const avgFps = this._fpsSamples.length / this._fpsWindowTime;
            this._fpsSamples.length = 0;
            this._fpsWindowTime = 0;
            if (avgFps < 30 && this.presetKey !== 'LOW') {
                const next = this.presetKey === 'ULTRA' ? 'HIGH' : this.presetKey === 'HIGH' ? 'MEDIUM' : 'LOW';
                this.applyPreset(next, true);
                this._fpsCooldown = 2.0;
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
