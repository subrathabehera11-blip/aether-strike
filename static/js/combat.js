import * as THREE from '../vendor/three.module.js';
import { expDamp } from './engine.js';

const CORRIDOR_X = 17.5;
const CORRIDOR_Y_MIN = -8.5;
const CORRIDOR_Y_MAX = 9.5;

function distPointToSegmentSq(px, py, pz, ax, ay, az, bx, by, bz) {
    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const apx = px - ax;
    const apy = py - ay;
    const apz = pz - az;
    const abLenSq = abx * abx + aby * aby + abz * abz;
    let t = abLenSq > 1e-6 ? (apx * abx + apy * aby + apz * abz) / abLenSq : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + abx * t - px;
    const cy = ay + aby * t - py;
    const cz = az + abz * t - pz;
    return cx * cx + cy * cy + cz * cz;
}

function createScoutMesh() {
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({
        color: 0x3b2434,
        metalness: 0.78,
        roughness: 0.3,
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xff3b5c, toneMapped: false });

    const body = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), hullMat);
    body.scale.set(1.2, 0.45, 1.85);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 0.9), hullMat);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), glowMat);
    core.position.set(0, 0.1, 0.5);
    g.add(body, wing, core);
    return g;
}

function createInterceptorMesh() {
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({
        color: 0x5c182a,
        metalness: 0.84,
        roughness: 0.25,
    });
    const wingMat = new THREE.MeshStandardMaterial({
        color: 0x1e202c,
        metalness: 0.8,
        roughness: 0.35,
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xff5a2c, toneMapped: false });

    const fuse = new THREE.Mesh(new THREE.ConeGeometry(0.62, 3.6, 6), hullMat);
    fuse.rotation.x = Math.PI * 0.5;
    const wings = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 1.4), wingMat);
    wings.position.set(0, 0, -0.2);
    const podL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 2.1), glowMat);
    podL.position.set(-2.4, 0, 0.1);
    const podR = podL.clone();
    podR.position.x = 2.4;
    const engine = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), glowMat);
    engine.position.set(0, 0, -1.6);
    g.add(fuse, wings, podL, podR, engine);
    return g;
}

function createCruiserMesh() {
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({
        color: 0x2d3042,
        metalness: 0.82,
        roughness: 0.32,
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xff8c24, toneMapped: false });
    const shieldMat = new THREE.MeshBasicMaterial({
        color: 0xff542e,
        transparent: true,
        opacity: 0.28,
        wireframe: true,
        toneMapped: false,
    });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.7, 6.2), hullMat);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.0, 2.6), hullMat);
    bridge.position.set(0, 1.15, -0.5);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 4.6, 8), glowMat);
    core.rotation.z = Math.PI * 0.5;
    core.position.set(0, 0, 1.2);
    const shield = new THREE.Mesh(new THREE.IcosahedronGeometry(4.3, 1), shieldMat);
    shield.scale.set(1.15, 0.72, 1.2);
    g.add(hull, bridge, core, shield);
    g.userData.shield = shield;
    return g;
}

function createLaserGateMesh() {
    const g = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({
        color: 0x1b2436,
        metalness: 0.88,
        roughness: 0.28,
    });
    const beamMat = new THREE.MeshBasicMaterial({
        color: 0xff2858,
        toneMapped: false,
    });

    // Outer rotating pylons + twin inward beams leaving a clear center/side gap
    const pylonL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 1.6), frameMat);
    pylonL.position.set(-14.5, 0, 0);
    const pylonR = pylonL.clone();
    pylonR.position.set(14.5, 0, 0);

    const beamL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 11.2, 8), beamMat);
    beamL.rotation.z = Math.PI * 0.5;
    beamL.position.set(-8.8, 0, 0);

    const beamR = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 11.2, 8), beamMat);
    beamR.rotation.z = Math.PI * 0.5;
    beamR.position.set(8.8, 0, 0);

    // Safe center ring guide
    const safeRing = new THREE.Mesh(
        new THREE.TorusGeometry(3.4, 0.14, 6, 24),
        new THREE.MeshBasicMaterial({ color: 0x26ffd4, toneMapped: false })
    );
    g.add(pylonL, pylonR, beamL, beamR, safeRing);
    return g;
}

function createBossMesh() {
    const g = new THREE.Group();
    const armorMat = new THREE.MeshPhysicalMaterial({
        color: 0x22293c,
        metalness: 0.88,
        roughness: 0.26,
        clearcoat: 0.8,
    });
    const trimMat = new THREE.MeshStandardMaterial({
        color: 0x4b182a,
        metalness: 0.8,
        roughness: 0.35,
    });
    const coreMat = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        toneMapped: false,
    });
    const turretGlow = new THREE.MeshBasicMaterial({
        color: 0xff3b58,
        toneMapped: false,
    });

    // Massive Sky-Carrier hull
    const hull = new THREE.Mesh(new THREE.BoxGeometry(20, 4.4, 15), armorMat);
    const prow = new THREE.Mesh(new THREE.ConeGeometry(5.5, 11, 6), trimMat);
    prow.rotation.x = Math.PI * 0.5;
    prow.scale.set(1.5, 1.0, 0.48);
    prow.position.set(0, -0.3, 12);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.2, 6.2), armorMat);
    bridge.position.set(0, 3.6, -2.5);

    const wingL = new THREE.Mesh(new THREE.BoxGeometry(11, 1.4, 9.5), trimMat);
    wingL.position.set(-14.5, 0.3, -1.0);
    wingL.rotation.z = 0.12;
    const wingR = wingL.clone();
    wingR.position.x = 14.5;
    wingR.rotation.z = -0.12;

    const beaconL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 6.0), turretGlow);
    beaconL.position.set(-18.5, 0.8, 0.5);
    const beaconR = beaconL.clone();
    beaconR.position.x = 18.5;

    g.add(hull, prow, bridge, wingL, wingR, beaconL, beaconR);

    // 4 Destructible Glowing Reactor Cores
    const corePositions = [
        [-7.5, -0.5, 7.6],
        [7.5, -0.5, 7.6],
        [-13.5, 0.4, 3.6],
        [13.5, 0.4, 3.6],
    ];
    const cores = corePositions.map((pos) => {
        const cm = coreMat.clone();
        const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(1.65, 1), cm);
        mesh.position.set(pos[0], pos[1], pos[2]);
        g.add(mesh);
        return {
            mesh,
            localPos: new THREE.Vector3(pos[0], pos[1], pos[2]),
            hp: 160,
            maxHp: 160,
            alive: true,
        };
    });

    g.userData.cores = cores;
    return g;
}

export class CombatManager {
    constructor(engine, world, audio) {
        this.engine = engine;
        this.world = world;
        this.audio = audio;
        this.scene = engine.scene;

        this.player = {
            x: 0,
            y: 0,
            z: 0,
            prevX: 0,
            prevY: 0,
            prevZ: 0,
            vx: 0,
            vy: 0,
            roll: 0,
            pitch: 0,
            hp: 115,
            maxHp: 115,
            boost: 100,
            boosting: false,
            missiles: 4,
            maxMissiles: 4,
            missileRegenTimer: 0,
            fireCooldown: 0,
            overdriveTimer: 0,
            shieldCharges: 0,
            invulnTimer: 0,
            deflectFlash: 0,
            rolling: false,
            rollTimer: 0,
            rollDir: 1,
            rollBase: 0,
            forwardSpeed: 105,
        };

        this.stats = {
            score: 0,
            combo: 1.0,
            comboTimer: 0,
            peakCombo: 1.0,
            zone: 1,
            wave: 1,
            bossesDefeated: 0,
            shotsFired: 0,
            shotsHit: 0,
            durationSec: 0,
        };

        this.callbacks = {
            onToast: () => {},
            onBossWarning: () => {},
            onBossSpawn: () => {},
            onBossDefeated: () => {},
            onZoneChange: () => {},
            onGameOver: () => {},
        };

        this._initEnemyPools();
        this._tmpVec = new THREE.Vector3();
        this._tmpVec2 = new THREE.Vector3();

        this.zoneTimer = 0;
        this.waveTimer = 0;
        this.bossState = 'none'; // 'none' | 'warning' | 'active' | 'slowmo'
        this.bossWarningTimer = 0;
        this.bossSlowmoTimer = 0;
        this.bossFireTimer = 0;
        this.bossHp = 0;
        this.bossMaxHp = 1;
        this.lockedTargets = [];
        this.lockScanTimer = 0;
        this.lastLockCount = 0;
    }

    _initEnemyPools() {
        this.enemies = [];
        const addPool = (type, count, factory, radius, hp, points) => {
            for (let i = 0; i < count; i++) {
                const mesh = factory();
                mesh.visible = false;
                this.scene.add(mesh);
                this.enemies.push({
                    active: false,
                    type,
                    mesh,
                    radius,
                    hp,
                    maxHp: hp,
                    points,
                    x: 0,
                    y: 0,
                    z: -300,
                    prevZ: -300,
                    vx: 0,
                    vy: 0,
                    vz: 0,
                    phase: 0,
                    fireTimer: 1.0,
                    hitFlash: 0,
                });
            }
        };

        addPool('scout', 14, createScoutMesh, 2.3, 28, 120);
        addPool('interceptor', 10, createInterceptorMesh, 2.8, 56, 260);
        addPool('cruiser', 6, createCruiserMesh, 4.4, 150, 520);
        addPool('gate', 5, createLaserGateMesh, 3.6, 9999, 200);

        this.bossMesh = createBossMesh();
        this.bossMesh.visible = false;
        this.scene.add(this.bossMesh);
        this.bossPos = { x: 0, y: 1.5, z: -260, phase: 0 };
    }

    resetRun(shipSpec) {
        this.shipSpec = shipSpec;
        const t = shipSpec.tuning;
        Object.assign(this.player, {
            x: 0,
            y: 0,
            z: 0,
            prevX: 0,
            prevY: 0,
            prevZ: 0,
            vx: 0,
            vy: 0,
            roll: 0,
            pitch: 0,
            hp: t.maxHp,
            maxHp: t.maxHp,
            boost: 100,
            boosting: false,
            missiles: 4,
            maxMissiles: 4,
            missileRegenTimer: 0,
            fireCooldown: 0,
            overdriveTimer: 0,
            shieldCharges: 0,
            invulnTimer: 0,
            deflectFlash: 0,
            rolling: false,
            rollTimer: 0,
            rollDir: 1,
            rollBase: 0,
            forwardSpeed: 105 * t.speedMult,
        });

        Object.assign(this.stats, {
            score: 0,
            combo: 1.0,
            comboTimer: 0,
            peakCombo: 1.0,
            zone: 1,
            wave: 1,
            bossesDefeated: 0,
            shotsFired: 0,
            shotsHit: 0,
            durationSec: 0,
        });

        for (const e of this.enemies) {
            e.active = false;
            e.mesh.visible = false;
        }
        this.bossMesh.visible = false;
        this.bossState = 'none';
        this.bossWarningTimer = 0;
        this.bossSlowmoTimer = 0;
        this.zoneTimer = 0;
        this.waveTimer = 1.2;
        this.lockedTargets.length = 0;
        this.lastLockCount = 0;
        this.engine.clearDynamicPools();
        this.world.reset();
    }

    addScore(basePts) {
        const pts = Math.round(basePts * this.stats.combo);
        this.stats.score += pts;
        this.stats.comboTimer = 5.0;
        return pts;
    }

    bumpCombo(amount = 0.25) {
        this.stats.combo = Math.min(5.0, Math.round((this.stats.combo + amount) * 100) / 100);
        this.stats.comboTimer = 5.2;
        if (this.stats.combo > this.stats.peakCombo) {
            this.stats.peakCombo = this.stats.combo;
        }
    }

    triggerBarrelRoll(dir) {
        const p = this.player;
        if (p.rolling) return false;
        p.rolling = true;
        p.rollTimer = 0.48;
        p.rollDir = dir >= 0 ? 1 : -1;
        p.rollBase = p.roll;
        p.invulnTimer = Math.max(p.invulnTimer, 0.5);
        this.audio.playBarrelRoll();
        return true;
    }

    fireMissiles() {
        const p = this.player;
        if (p.missiles <= 0) return 0;

        const targets = this.lockedTargets.length > 0 ? this.lockedTargets : [null];
        const toFire = Math.min(p.missiles, Math.max(1, targets.length));
        p.missiles -= toFire;
        this.audio.playMissileLaunch();

        for (let i = 0; i < toFire; i++) {
            const tgt = targets[i % targets.length];
            const side = i % 2 === 0 ? -1.4 : 1.4;
            this.engine.pools.missiles.spawn({
                x: p.x + side,
                y: p.y - 0.3,
                z: p.z - 2.0,
                vx: side * 8,
                vy: (i - 0.5) * 3,
                vz: -210,
                maxLife: 3.4,
                damage: 95,
                targetIdx: tgt ? tgt.slotIdx : -1,
                flags: tgt ? tgt.kindFlag : 0, // 0=enemy index, 1=boss core, 2=boss hull
                r: 1.0,
                g: 0.72,
                b: 0.18,
            });
        }
        return toFire;
    }

    _spawnExplosion(x, y, z, scale = 1.0, count = 16, r = 1.0, g = 0.55, b = 0.16) {
        const budget = Math.max(4, Math.round(count * this.engine.preset.particleScale));
        for (let i = 0; i < budget; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const spd = (14 + Math.random() * 28) * scale;
            this.engine.pools.sparks.spawn({
                x,
                y,
                z,
                vx: Math.sin(phi) * Math.cos(theta) * spd,
                vy: Math.cos(phi) * spd,
                vz: Math.sin(phi) * Math.sin(theta) * spd + 15,
                vrx: (Math.random() - 0.5) * 12,
                vry: (Math.random() - 0.5) * 12,
                sx: (0.7 + Math.random() * 0.9) * scale,
                sy: (0.7 + Math.random() * 0.9) * scale,
                sz: (0.7 + Math.random() * 0.9) * scale,
                maxLife: 0.45 + Math.random() * 0.4,
                r,
                g,
                b,
            });
        }
        this.engine.pools.shockwaves.spawn({
            x,
            y,
            z,
            sx: 1.2 * scale,
            sy: 1.2 * scale,
            sz: 1.2 * scale,
            maxLife: 0.48,
            r,
            g,
            b,
        });
    }

    _spawnEnemyWave() {
        const zone = this.stats.zone;
        const roll = Math.random();
        if (roll < 0.42) {
            // Scout V-formation
            const cx = (Math.random() - 0.5) * 18;
            const cy = (Math.random() - 0.5) * 8 + 1;
            let spawned = 0;
            for (const e of this.enemies) {
                if (e.type === 'scout' && !e.active) {
                    const offset = spawned - 1;
                    e.active = true;
                    e.hp = e.maxHp * (1 + (zone - 1) * 0.25);
                    e.x = Math.max(-15, Math.min(15, cx + offset * 4.5));
                    e.y = Math.max(-6, Math.min(8, cy + Math.abs(offset) * 1.4));
                    e.z = -310 - Math.abs(offset) * 14;
                    e.prevZ = e.z;
                    e.vz = 58 + zone * 7;
                    e.vx = 0;
                    e.vy = 0;
                    e.phase = Math.random() * 6.28;
                    e.fireTimer = 1.2 + Math.random() * 1.4;
                    e.mesh.visible = true;
                    spawned++;
                    if (spawned >= 3) break;
                }
            }
        } else if (roll < 0.72) {
            // Interceptors pair
            let spawned = 0;
            for (const e of this.enemies) {
                if (e.type === 'interceptor' && !e.active) {
                    e.active = true;
                    e.hp = e.maxHp * (1 + (zone - 1) * 0.28);
                    e.x = (spawned === 0 ? -1 : 1) * (5 + Math.random() * 8);
                    e.y = (Math.random() - 0.5) * 9 + 1;
                    e.z = -315 - spawned * 18;
                    e.prevZ = e.z;
                    e.vz = 48 + zone * 6;
                    e.phase = Math.random() * 6.28;
                    e.fireTimer = 0.8 + Math.random() * 0.8;
                    e.mesh.visible = true;
                    spawned++;
                    if (spawned >= 2) break;
                }
            }
        } else if (roll < 0.88) {
            // Laser Barrier Gate (especially iconic in Zone 2 & 3, also appears in Zone 1 higher waves)
            for (const e of this.enemies) {
                if (e.type === 'gate' && !e.active) {
                    e.active = true;
                    e.hp = 9999;
                    e.x = (Math.random() - 0.5) * 6;
                    e.y = (Math.random() - 0.5) * 4;
                    e.z = -330;
                    e.prevZ = e.z;
                    e.vz = 72 + zone * 8;
                    e.phase = Math.random() * Math.PI;
                    e.mesh.visible = true;
                    break;
                }
            }
        } else {
            // Shielded Heavy Cruiser
            for (const e of this.enemies) {
                if (e.type === 'cruiser' && !e.active) {
                    e.active = true;
                    e.hp = e.maxHp * (1 + (zone - 1) * 0.35);
                    e.x = (Math.random() - 0.5) * 16;
                    e.y = (Math.random() - 0.5) * 6 + 1.5;
                    e.z = -325;
                    e.prevZ = e.z;
                    e.vz = 36 + zone * 5;
                    e.phase = Math.random() * 6.28;
                    e.fireTimer = 1.0;
                    e.mesh.visible = true;
                    break;
                }
            }
        }
    }

    _startBossWarning() {
        this.bossState = 'warning';
        this.bossWarningTimer = 2.5;
        this.audio.setMusicMode('boss');
        this.audio.playBossWarning();
        this.callbacks.onBossWarning(this.stats.zone);
    }

    _spawnBoss() {
        this.bossState = 'active';
        const scaleHp = 1 + (this.stats.zone - 1) * 0.42;
        this.bossMaxHp = Math.round(1350 * scaleHp);
        this.bossHp = this.bossMaxHp;
        this.bossPos.x = 0;
        this.bossPos.y = -24;
        this.bossPos.z = -190;
        this.bossPos.phase = 0;
        this.bossFireTimer = 1.2;

        const cores = this.bossMesh.userData.cores;
        for (const c of cores) {
            c.alive = true;
            c.maxHp = Math.round(170 * scaleHp);
            c.hp = c.maxHp;
            c.mesh.visible = true;
        }
        this.bossMesh.visible = true;
        this.callbacks.onBossSpawn(this.stats.zone, this.bossHp, this.bossMaxHp);
    }

    _triggerBossDefeat() {
        this.bossState = 'slowmo';
        this.bossSlowmoTimer = 1.25;
        this.stats.bossesDefeated += 1;
        const bonus = this.addScore(2500);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * 0.25);

        this.engine.addShake(2.2);
        this.audio.playExplosion(true);
        this._spawnExplosion(this.bossPos.x, this.bossPos.y, this.bossPos.z, 3.8, 42, 1.0, 0.72, 0.2);
        this.callbacks.onBossDefeated(bonus, this.stats.zone);
    }

    _damagePlayer(amount) {
        const p = this.player;
        if (p.invulnTimer > 0) return;

        if (p.shieldCharges > 0) {
            p.shieldCharges -= 1;
            p.invulnTimer = 0.65;
            p.deflectFlash = 1.0;
            this.audio.playDamage(true);
            this.engine.addShake(0.65);
            this.callbacks.onToast('SHIELD ABSORBED IMPACT!');
            return;
        }

        p.hp = Math.max(0, p.hp - amount);
        p.invulnTimer = 0.55;
        this.stats.combo = Math.max(1.0, Math.round((this.stats.combo - 0.5) * 100) / 100);
        this.engine.addShake(1.1);
        this.audio.playDamage(false);

        if (p.hp <= 0) {
            this._spawnExplosion(p.x, p.y, p.z, 2.2, 30, 1.0, 0.45, 0.15);
            this.audio.playExplosion(true);
            this.callbacks.onGameOver();
        }
    }

    _applyPickup(pickup) {
        const p = this.player;
        this.audio.playPickup();
        this.addScore(150);

        if (pickup.type === 'overdrive') {
            p.overdriveTimer = 10.0;
            this.callbacks.onToast('OVERDRIVE TRI-LASER (10s)!');
        } else if (pickup.type === 'shield') {
            p.shieldCharges = Math.min(2, p.shieldCharges + 1);
            this.callbacks.onToast('ENERGY SHIELD ACTIVE!');
        } else if (pickup.type === 'repair') {
            p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.3));
            this.callbacks.onToast('HULL REPAIRED +30%!');
        } else if (pickup.type === 'missile') {
            p.missiles = p.maxMissiles;
            this.callbacks.onToast('FULL MISSILE SALVO READY!');
        }
    }

    update(rawDt, timeSec, input, shipState, contrails) {
        // Time-scale slows cleanly during BOSS_SLOWMO
        const timeScale = this.bossState === 'slowmo' ? 0.22 : 1.0;
        const dt = Math.min(rawDt, 0.05) * timeScale;
        const realDt = Math.min(rawDt, 0.05);
        this.stats.durationSec += realDt;

        const p = this.player;
        const tuning = this.shipSpec.tuning;

        // Timers
        p.invulnTimer = Math.max(0, p.invulnTimer - realDt);
        p.deflectFlash = Math.max(0, p.deflectFlash - realDt * 2.4);
        p.overdriveTimer = Math.max(0, p.overdriveTimer - realDt);
        p.fireCooldown = Math.max(0, p.fireCooldown - realDt);

        if (this.stats.combo > 1.0) {
            this.stats.comboTimer -= realDt;
            if (this.stats.comboTimer <= 0) {
                this.stats.combo = Math.max(1.0, Math.round((this.stats.combo - 0.25) * 100) / 100);
                this.stats.comboTimer = 2.0;
            }
        }

        // Missile regeneration
        if (p.missiles < p.maxMissiles) {
            p.missileRegenTimer += realDt;
            if (p.missileRegenTimer >= 6.5) {
                p.missileRegenTimer = 0;
                p.missiles += 1;
            }
        } else {
            p.missileRegenTimer = 0;
        }

        // Boost management
        const wantsBoost = input.boost && p.boost > 4;
        p.boosting = wantsBoost;
        if (wantsBoost) {
            p.boost = Math.max(0, p.boost - realDt * 26);
        } else {
            p.boost = Math.min(100, p.boost + realDt * 14 * tuning.boostRegen);
        }

        const baseSpeed = (105 + Math.min(48, this.stats.zone * 9)) * tuning.speedMult;
        const targetForward = p.boosting ? baseSpeed * 1.56 : baseSpeed;
        p.forwardSpeed = expDamp(p.forwardSpeed, targetForward, 7.5, realDt);

        // Flight Movement with exponential damping & corridor bounds
        const maxLatSpeed = 29 * tuning.maneuver * (p.boosting ? 1.15 : 1.0);
        const maxVertSpeed = 22 * tuning.maneuver;
        p.vx = expDamp(p.vx, input.moveX * maxLatSpeed, 9.5, realDt);
        p.vy = expDamp(p.vy, input.moveY * maxVertSpeed, 9.5, realDt);

        p.prevX = p.x;
        p.prevY = p.y;
        p.prevZ = p.z;
        p.x = Math.max(-CORRIDOR_X, Math.min(CORRIDOR_X, p.x + p.vx * realDt));
        p.y = Math.max(CORRIDOR_Y_MIN, Math.min(CORRIDOR_Y_MAX, p.y + p.vy * realDt));

        // Banking, Pitch & Barrel Roll
        if (p.rolling) {
            p.rollTimer -= realDt;
            const t = 1 - Math.max(0, p.rollTimer) / 0.48;
            p.roll = p.rollBase + p.rollDir * t * Math.PI * 2;
            if (p.rollTimer <= 0) {
                p.rolling = false;
                p.roll = 0;
            }
        } else {
            const targetRoll = -input.moveX * 0.62 - p.vx * 0.012;
            p.roll = expDamp(p.roll, targetRoll, 11, realDt);
        }
        const targetPitch = input.moveY * 0.32;
        p.pitch = expDamp(p.pitch, targetPitch, 10, realDt);

        // Apply to 3D ship mesh
        shipState.root.position.set(p.x, p.y, p.z);
        shipState.root.rotation.set(p.pitch, -p.vx * 0.008, p.roll);
        shipState.updateVisuals(timeSec, input.moveX, input.moveY, p.boosting, p.shieldCharges, p.deflectFlash);

        if (contrails) {
            if (this.engine.cameraMode === 'cockpit') {
                contrails.hide();
            } else {
                contrails.update(shipState.root, realDt, p.forwardSpeed, p.boosting);
            }
        }

        // Primary Weapons Fire
        const overdrive = p.overdriveTimer > 0;
        const rate = overdrive ? tuning.fireRate * 0.72 : tuning.fireRate;
        if ((input.fire || input.autoFire) && p.fireCooldown <= 0 && this.bossState !== 'slowmo') {
            p.fireCooldown = rate;
            this.audio.playLaser(overdrive);

            const muzzles = overdrive
                ? [
                      new THREE.Vector3(-1.55, -0.1, -1.5),
                      new THREE.Vector3(0, -0.18, -2.2),
                      new THREE.Vector3(1.55, -0.1, -1.5),
                  ]
                : this.shipSpec.muzzles;

            shipState.root.updateMatrixWorld(true);
            for (let m = 0; m < muzzles.length; m++) {
                this._tmpVec.copy(muzzles[m]).applyMatrix4(shipState.root.matrixWorld);
                const spreadX = muzzles.length === 3 ? (m - 1) * 14 : 0;
                this.engine.pools.playerLasers.spawn({
                    x: this._tmpVec.x,
                    y: this._tmpVec.y,
                    z: this._tmpVec.z,
                    vx: spreadX + p.vx * 0.25,
                    vy: p.vy * 0.2,
                    vz: -290 - p.forwardSpeed * 0.6,
                    maxLife: 1.35,
                    damage: overdrive ? tuning.damage * 1.35 : tuning.damage,
                    r: overdrive ? 1.0 : 0.2,
                    g: overdrive ? 0.85 : 0.95,
                    b: overdrive ? 0.25 : 1.0,
                });
                this.stats.shotsFired += 1;
            }
        }

        // Passive survival distance score
        this.stats.score += Math.round(realDt * 18 * this.stats.combo);

        // Update Zone & Wave Progression
        this._updateDirector(realDt, dt, timeSec);

        // Update World, Rings, Pickups
        this.world.update(dt, timeSec, p.forwardSpeed, false);
        this.engine.updateSpeedStreaks(realDt, p.forwardSpeed, p.boosting);

        // Check Boost Rings & Pickups with swept segment tests
        this._checkRingsAndPickups();

        // Update Enemies, Boss & Projectiles
        this._updateEnemies(dt, timeSec);
        this._updateBoss(dt, timeSec);
        this._updateProjectiles(dt);
        this._updateParticles(realDt);
        this._updateMissileLocks(realDt);

        // Turbine sound
        this.audio.updateTurbine(true, Math.min(1, (p.forwardSpeed - 90) / 90), p.boosting);
    }

    _updateDirector(realDt, dt, timeSec) {
        if (this.bossState === 'none') {
            this.zoneTimer += realDt;
            this.waveTimer -= dt;
            if (this.waveTimer <= 0) {
                this.waveTimer = Math.max(1.5, 2.8 - this.stats.zone * 0.22);
                this._spawnEnemyWave();
                this.stats.wave += 1;
            }
            // Spawn Sector Boss near the end of each ~46s Zone cycle
            if (this.zoneTimer >= 44) {
                this._startBossWarning();
            }
        } else if (this.bossState === 'warning') {
            this.bossWarningTimer -= realDt;
            if (this.bossWarningTimer <= 0) {
                this._spawnBoss();
            }
        } else if (this.bossState === 'slowmo') {
            this.bossSlowmoTimer -= realDt;
            if (Math.random() < 0.45) {
                this._spawnExplosion(
                    this.bossPos.x + (Math.random() - 0.5) * 24,
                    this.bossPos.y + (Math.random() - 0.5) * 8,
                    this.bossPos.z + (Math.random() - 0.5) * 10,
                    2.0,
                    16,
                    1.0,
                    0.65,
                    0.18
                );
            }
            if (this.bossSlowmoTimer <= 0) {
                this.bossState = 'none';
                this.bossMesh.visible = false;
                this.zoneTimer = 0;
                this.waveTimer = 1.6;
                this.stats.zone += 1;
                this.world.setZone(this.stats.zone);
                this.audio.setMusicMode('flight');
                this.callbacks.onZoneChange(this.stats.zone);
            }
        }
    }

    _checkRingsAndPickups() {
        const p = this.player;
        // Rings
        for (const r of this.world.rings) {
            if (r.collected) continue;
            if (r.prevZ <= 0 && r.z >= -2.5) {
                const dx = p.x - r.x;
                const dy = p.y - r.y;
                if (dx * dx + dy * dy <= 4.7 * 4.7) {
                    r.collected = true;
                    this.bumpCombo(0.25);
                    const pts = this.addScore(150);
                    p.boost = Math.min(100, p.boost + 20);
                    this.audio.playRingChime(this.stats.combo);
                    this.callbacks.onToast(`BOOST RING +${pts} (×${this.stats.combo.toFixed(2)})`);
                }
            }
        }
        // Pickups
        for (let i = this.world.pickups.length - 1; i >= 0; i--) {
            const pk = this.world.pickups[i];
            const distSq = distPointToSegmentSq(pk.x, pk.y, pk.z, p.prevX, p.prevY, 0, p.x, p.y, -2.5);
            if (distSq <= 3.6 * 3.6) {
                this._applyPickup(pk);
                this.world.pickups.splice(i, 1);
            }
        }
    }

    _updateEnemies(dt, timeSec) {
        const p = this.player;
        const speedBonus = p.forwardSpeed * 0.35;

        for (const e of this.enemies) {
            if (!e.active) continue;
            e.prevZ = e.z;
            e.z += (e.vz + speedBonus) * dt;
            e.phase += dt * 2.2;

            if (e.type === 'scout') {
                e.x += Math.sin(e.phase) * 7.5 * dt;
                e.y += Math.cos(e.phase * 1.3) * 3.5 * dt;
                e.mesh.rotation.z = Math.cos(e.phase) * 0.45;
            } else if (e.type === 'interceptor') {
                const targetX = p.x * 0.65 + Math.sin(e.phase * 0.9) * 9;
                e.x = expDamp(e.x, Math.max(-16, Math.min(16, targetX)), 2.4, dt);
                e.y = expDamp(e.y, Math.max(-7, Math.min(8, p.y * 0.5 + Math.cos(e.phase) * 3.5)), 2.2, dt);
                e.mesh.rotation.z = (e.x - p.x) * 0.04;
            } else if (e.type === 'cruiser') {
                e.x += Math.sin(e.phase * 0.5) * 4.5 * dt;
                if (e.mesh.userData.shield) {
                    e.mesh.userData.shield.rotation.y += dt * 1.4;
                }
            } else if (e.type === 'gate') {
                e.mesh.rotation.z = e.phase * 0.42;
            }

            e.mesh.position.set(e.x, e.y, e.z);

            // Enemy Firing
            if (e.type !== 'gate' && e.z < -26 && e.z > -250) {
                e.fireTimer -= dt;
                if (e.fireTimer <= 0) {
                    e.fireTimer = e.type === 'cruiser' ? 1.4 : e.type === 'interceptor' ? 1.65 : 2.3;
                    const dx = p.x - e.x;
                    const dy = p.y - e.y;
                    const dz = p.z - e.z;
                    const len = Math.max(1, Math.hypot(dx, dy, dz));
                    const spd = 125 + this.stats.zone * 10;
                    this.engine.pools.enemyBolts.spawn({
                        x: e.x,
                        y: e.y,
                        z: e.z + 1.8,
                        vx: (dx / len) * spd,
                        vy: (dy / len) * spd,
                        vz: (dz / len) * spd,
                        maxLife: 3.2,
                        damage: e.type === 'cruiser' ? 20 : 14,
                        r: 1.0,
                        g: 0.2,
                        b: 0.35,
                    });
                }
            }

            // Player Collision with Enemy / Gate
            if (e.prevZ <= 2 && e.z >= -4.0) {
                if (e.type === 'gate') {
                    // Safe center gap inside radius 3.4! Outer beams hurt if hit
                    const distFromCenter = Math.hypot(p.x - e.x, p.y - e.y);
                    if (distFromCenter > 3.55 && distFromCenter < 15.5) {
                        // Check alignment with rotating horizontal beam
                        const angle = e.mesh.rotation.z;
                        const rx = Math.cos(-angle) * (p.x - e.x) - Math.sin(-angle) * (p.y - e.y);
                        const ry = Math.sin(-angle) * (p.x - e.x) + Math.cos(-angle) * (p.y - e.y);
                        if (Math.abs(ry) < 2.2 && Math.abs(rx) > 3.3) {
                            this._damagePlayer(22);
                        }
                    } else if (distFromCenter <= 3.55) {
                        const pts = this.addScore(180);
                        this.bumpCombo(0.2);
                        this.audio.playRingChime(this.stats.combo);
                        this.callbacks.onToast(`TRENCH GATE THREADED +${pts}!`);
                    }
                } else {
                    const distSq = distPointToSegmentSq(p.x, p.y, p.z, e.x, e.y, e.prevZ, e.x, e.y, e.z);
                    if (distSq <= (e.radius + 1.8) * (e.radius + 1.8)) {
                        this._damagePlayer(24);
                        this._destroyEnemy(e, false);
                    }
                }
            }

            if (e.z > 24) {
                e.active = false;
                e.mesh.visible = false;
            }
        }
    }

    _destroyEnemy(e, awardScore = true) {
        e.active = false;
        e.mesh.visible = false;
        this._spawnExplosion(e.x, e.y, e.z, e.type === 'cruiser' ? 1.8 : 1.1, e.type === 'cruiser' ? 24 : 14);
        this.audio.playExplosion(e.type === 'cruiser');

        if (awardScore) {
            this.bumpCombo(0.1);
            this.addScore(e.points);
            // Drop pickup guaranteed on Cruiser or 22% chance on Interceptor
            if (e.type === 'cruiser' || (e.type === 'interceptor' && Math.random() < 0.25)) {
                this.world.spawnPickup(e.x, e.y, e.z);
            }
        }
    }

    _updateBoss(dt, timeSec) {
        if (this.bossState !== 'active' && this.bossState !== 'slowmo') return;

        this.bossPos.phase += dt * (this.bossHp < this.bossMaxHp * 0.5 ? 1.45 : 0.9);
        const targetZ = -95;
        const targetY = 2.2 + Math.sin(this.bossPos.phase * 0.8) * 3.5;
        const targetX = Math.sin(this.bossPos.phase * 0.55) * 11.5;

        this.bossPos.z = expDamp(this.bossPos.z, targetZ, 2.2, dt);
        this.bossPos.y = expDamp(this.bossPos.y, targetY, 3.0, dt);
        this.bossPos.x = expDamp(this.bossPos.x, targetX, 2.4, dt);

        this.bossMesh.position.set(this.bossPos.x, this.bossPos.y, this.bossPos.z);
        this.bossMesh.rotation.z = -Math.cos(this.bossPos.phase * 0.55) * 0.14;

        // Pulse Reactor Cores
        const cores = this.bossMesh.userData.cores;
        for (let i = 0; i < cores.length; i++) {
            const c = cores[i];
            if (c.alive) {
                c.mesh.rotation.y = timeSec * 2.5 + i;
                c.mesh.rotation.x = timeSec * 1.8;
                const s = 1.0 + Math.sin(timeSec * 6 + i) * 0.12;
                c.mesh.scale.set(s, s, s);
            }
        }

        if (this.bossState !== 'active') return;

        // Boss Attack Volleys
        this.bossFireTimer -= dt;
        const phase2 = this.bossHp < this.bossMaxHp * 0.5;
        if (this.bossFireTimer <= 0) {
            this.bossFireTimer = phase2 ? 0.95 : 1.35;
            const spread = phase2 ? [-10, -4, 0, 4, 10] : [-7, 0, 7];
            for (const sx of spread) {
                const bx = this.bossPos.x + sx;
                const by = this.bossPos.y - 0.8;
                const bz = this.bossPos.z + 8;
                const dx = this.player.x + sx * 0.7 - bx;
                const dy = this.player.y - by;
                const dz = this.player.z - bz;
                const len = Math.max(1, Math.hypot(dx, dy, dz));
                const spd = phase2 ? 128 : 112;
                this.engine.pools.enemyBolts.spawn({
                    x: bx,
                    y: by,
                    z: bz,
                    vx: (dx / len) * spd,
                    vy: (dy / len) * spd,
                    vz: (dz / len) * spd,
                    maxLife: 3.5,
                    damage: 16,
                    r: 1.0,
                    g: 0.35,
                    b: 0.15,
                });
            }
        }
    }

    _updateProjectiles(dt) {
        const p = this.player;
        const lasers = this.engine.pools.playerLasers;
        const bolts = this.engine.pools.enemyBolts;
        const missiles = this.engine.pools.missiles;

        // 1. Player Lasers
        for (let i = lasers.activeCount - 1; i >= 0; i--) {
            lasers.prevX[i] = lasers.px[i];
            lasers.prevY[i] = lasers.py[i];
            lasers.prevZ[i] = lasers.pz[i];

            lasers.px[i] += lasers.vx[i] * dt;
            lasers.py[i] += lasers.vy[i] * dt;
            lasers.pz[i] += lasers.vz[i] * dt;
            lasers.life[i] += dt;

            let hit = false;
            for (const e of this.enemies) {
                if (!e.active || e.type === 'gate') continue;
                const dSq = distPointToSegmentSq(
                    e.x,
                    e.y,
                    e.z,
                    lasers.prevX[i],
                    lasers.prevY[i],
                    lasers.prevZ[i],
                    lasers.px[i],
                    lasers.py[i],
                    lasers.pz[i]
                );
                if (dSq <= (e.radius + 0.85) * (e.radius + 0.85)) {
                    e.hp -= lasers.damage[i];
                    this.stats.shotsHit += 1;
                    this._spawnExplosion(lasers.px[i], lasers.py[i], lasers.pz[i], 0.45, 5, 0.4, 0.95, 1.0);
                    if (e.hp <= 0) {
                        this._destroyEnemy(e, true);
                    }
                    hit = true;
                    break;
                }
            }

            if (!hit && this.bossState === 'active') {
                hit = this._checkBossHit(
                    lasers.prevX[i],
                    lasers.prevY[i],
                    lasers.prevZ[i],
                    lasers.px[i],
                    lasers.py[i],
                    lasers.pz[i],
                    lasers.damage[i]
                );
                if (hit) this.stats.shotsHit += 1;
            }

            if (hit || lasers.life[i] >= lasers.maxLife[i] || lasers.pz[i] < -420) {
                lasers.removeAt(i);
            }
        }
        lasers.commit('none');

        // 2. Homing Missiles
        for (let i = missiles.activeCount - 1; i >= 0; i--) {
            missiles.prevX[i] = missiles.px[i];
            missiles.prevY[i] = missiles.py[i];
            missiles.prevZ[i] = missiles.pz[i];

            // Home toward target
            let tx = null;
            let ty = null;
            let tz = null;
            if (missiles.flags[i] === 0 && missiles.targetIdx[i] >= 0) {
                const e = this.enemies[missiles.targetIdx[i]];
                if (e && e.active) {
                    tx = e.x;
                    ty = e.y;
                    tz = e.z;
                }
            } else if (missiles.flags[i] === 1 && this.bossState === 'active') {
                const core = this.bossMesh.userData.cores[missiles.targetIdx[i]];
                if (core && core.alive) {
                    this.bossMesh.updateMatrixWorld(true);
                    this._tmpVec.copy(core.localPos).applyMatrix4(this.bossMesh.matrixWorld);
                    tx = this._tmpVec.x;
                    ty = this._tmpVec.y;
                    tz = this._tmpVec.z;
                } else {
                    tx = this.bossPos.x;
                    ty = this.bossPos.y;
                    tz = this.bossPos.z;
                }
            } else if (this.bossState === 'active') {
                tx = this.bossPos.x;
                ty = this.bossPos.y;
                tz = this.bossPos.z;
            }

            if (tx !== null) {
                const dx = tx - missiles.px[i];
                const dy = ty - missiles.py[i];
                const dz = tz - missiles.pz[i];
                const len = Math.max(0.1, Math.hypot(dx, dy, dz));
                const spd = 235;
                missiles.vx[i] = expDamp(missiles.vx[i], (dx / len) * spd, 8.5, dt);
                missiles.vy[i] = expDamp(missiles.vy[i], (dy / len) * spd, 8.5, dt);
                missiles.vz[i] = expDamp(missiles.vz[i], (dz / len) * spd, 8.5, dt);
            }

            missiles.px[i] += missiles.vx[i] * dt;
            missiles.py[i] += missiles.vy[i] * dt;
            missiles.pz[i] += missiles.vz[i] * dt;
            missiles.life[i] += dt;

            // Trail smoke puff
            if (Math.random() < 0.65) {
                this.engine.pools.smokePuffs.spawn({
                    x: missiles.px[i],
                    y: missiles.py[i],
                    z: missiles.pz[i] + 1,
                    vz: 20,
                    sx: 0.45,
                    sy: 0.45,
                    sz: 0.45,
                    maxLife: 0.35,
                    r: 1.0,
                    g: 0.8,
                    b: 0.4,
                });
            }

            let hit = false;
            for (const e of this.enemies) {
                if (!e.active || e.type === 'gate') continue;
                const dSq = distPointToSegmentSq(
                    e.x,
                    e.y,
                    e.z,
                    missiles.prevX[i],
                    missiles.prevY[i],
                    missiles.prevZ[i],
                    missiles.px[i],
                    missiles.py[i],
                    missiles.pz[i]
                );
                if (dSq <= (e.radius + 1.8) * (e.radius + 1.8)) {
                    e.hp -= missiles.damage[i];
                    this._spawnExplosion(missiles.px[i], missiles.py[i], missiles.pz[i], 1.2, 12, 1.0, 0.7, 0.25);
                    if (e.hp <= 0) this._destroyEnemy(e, true);
                    hit = true;
                    break;
                }
            }

            if (!hit && this.bossState === 'active') {
                hit = this._checkBossHit(
                    missiles.prevX[i],
                    missiles.prevY[i],
                    missiles.prevZ[i],
                    missiles.px[i],
                    missiles.py[i],
                    missiles.pz[i],
                    missiles.damage[i]
                );
            }

            if (hit || missiles.life[i] >= missiles.maxLife[i] || missiles.pz[i] < -420) {
                missiles.removeAt(i);
            }
        }
        missiles.commit('none');

        // 3. Enemy Bolts vs Player (and Barrel Roll Deflect!)
        for (let i = bolts.activeCount - 1; i >= 0; i--) {
            bolts.prevX[i] = bolts.px[i];
            bolts.prevY[i] = bolts.py[i];
            bolts.prevZ[i] = bolts.pz[i];

            bolts.px[i] += bolts.vx[i] * dt;
            bolts.py[i] += bolts.vy[i] * dt;
            bolts.pz[i] += bolts.vz[i] * dt;
            bolts.life[i] += dt;

            const dSq = distPointToSegmentSq(
                p.x,
                p.y,
                p.z,
                bolts.prevX[i],
                bolts.prevY[i],
                bolts.prevZ[i],
                bolts.px[i],
                bolts.py[i],
                bolts.pz[i]
            );

            if (p.rolling && dSq <= 5.2 * 5.2) {
                // Deflect incoming plasma bolt!
                p.deflectFlash = 1.0;
                const pts = this.addScore(100);
                this.bumpCombo(0.15);
                this.audio.playDeflect();
                this._spawnExplosion(bolts.px[i], bolts.py[i], bolts.pz[i], 0.55, 6, 0.3, 1.0, 0.75);
                this.callbacks.onToast(`BARREL ROLL DEFLECT +${pts}!`);
                bolts.removeAt(i);
                continue;
            }

            if (dSq <= 1.85 * 1.85) {
                this._damagePlayer(bolts.damage[i] || 14);
                this._spawnExplosion(bolts.px[i], bolts.py[i], bolts.pz[i], 0.65, 8, 1.0, 0.25, 0.3);
                bolts.removeAt(i);
                continue;
            }

            if (bolts.life[i] >= bolts.maxLife[i] || bolts.pz[i] > 28) {
                bolts.removeAt(i);
            }
        }
        bolts.commit('none');
    }

    _checkBossHit(ax, ay, az, bx, by, bz, damage) {
        if (this.bossState !== 'active') return false;
        this.bossMesh.updateMatrixWorld(true);
        const cores = this.bossMesh.userData.cores;

        for (let cIdx = 0; cIdx < cores.length; cIdx++) {
            const c = cores[cIdx];
            if (!c.alive) continue;
            this._tmpVec.copy(c.localPos).applyMatrix4(this.bossMesh.matrixWorld);
            const dSq = distPointToSegmentSq(this._tmpVec.x, this._tmpVec.y, this._tmpVec.z, ax, ay, az, bx, by, bz);
            if (dSq <= 3.1 * 3.1) {
                const crit = damage * 1.85;
                c.hp -= crit;
                this.bossHp = Math.max(0, this.bossHp - crit);
                this._spawnExplosion(bx, by, bz, 0.7, 7, 0.35, 0.95, 1.0);
                if (c.hp <= 0) {
                    c.alive = false;
                    c.mesh.visible = false;
                    const pts = this.addScore(450);
                    this.engine.addShake(1.0);
                    this.audio.playExplosion(false);
                    this._spawnExplosion(this._tmpVec.x, this._tmpVec.y, this._tmpVec.z, 1.9, 20, 0.25, 0.95, 1.0);
                    this.callbacks.onToast(`REACTOR CORE DESTROYED +${pts}!`);
                }
                if (this.bossHp <= 0) this._triggerBossDefeat();
                return true;
            }
        }

        // Main Dreadnought Hull Hitbox
        const hullDistSq = distPointToSegmentSq(
            this.bossPos.x,
            this.bossPos.y,
            this.bossPos.z,
            ax,
            ay,
            az,
            bx,
            by,
            bz
        );
        if (hullDistSq <= 12.5 * 12.5) {
            this.bossHp = Math.max(0, this.bossHp - damage * 0.75);
            this._spawnExplosion(bx, by, bz, 0.5, 4, 1.0, 0.65, 0.25);
            if (this.bossHp <= 0) this._triggerBossDefeat();
            return true;
        }
        return false;
    }

    _updateParticles(dt) {
        const sparks = this.engine.pools.sparks;
        for (let i = sparks.activeCount - 1; i >= 0; i--) {
            sparks.px[i] += sparks.vx[i] * dt;
            sparks.py[i] += sparks.vy[i] * dt;
            sparks.pz[i] += sparks.vz[i] * dt;
            sparks.rx[i] += sparks.vrx[i] * dt;
            sparks.ry[i] += sparks.vry[i] * dt;
            sparks.life[i] += dt;
            if (sparks.life[i] >= sparks.maxLife[i]) sparks.removeAt(i);
        }
        sparks.commit('shrink');

        const waves = this.engine.pools.shockwaves;
        for (let i = waves.activeCount - 1; i >= 0; i--) {
            waves.life[i] += dt;
            if (waves.life[i] >= waves.maxLife[i]) waves.removeAt(i);
        }
        waves.commit('expand');

        const smoke = this.engine.pools.smokePuffs;
        for (let i = smoke.activeCount - 1; i >= 0; i--) {
            smoke.pz[i] += smoke.vz[i] * dt;
            smoke.life[i] += dt;
            if (smoke.life[i] >= smoke.maxLife[i]) smoke.removeAt(i);
        }
        smoke.commit('fade');
    }

    _updateMissileLocks(dt) {
        this.lockScanTimer -= dt;
        if (this.lockScanTimer > 0) return;
        this.lockScanTimer = 0.08;

        this.lockedTargets.length = 0;
        const p = this.player;

        if (this.bossState === 'active') {
            this.bossMesh.updateMatrixWorld(true);
            const cores = this.bossMesh.userData.cores;
            for (let i = 0; i < cores.length && this.lockedTargets.length < 4; i++) {
                if (!cores[i].alive) continue;
                this._tmpVec.copy(cores[i].localPos).applyMatrix4(this.bossMesh.matrixWorld);
                this.lockedTargets.push({
                    kindFlag: 1,
                    slotIdx: i,
                    x: this._tmpVec.x,
                    y: this._tmpVec.y,
                    z: this._tmpVec.z,
                });
            }
        }

        for (let i = 0; i < this.enemies.length && this.lockedTargets.length < 4; i++) {
            const e = this.enemies[i];
            if (!e.active || e.type === 'gate' || e.z > -14 || e.z < -290) continue;
            const dx = Math.abs(e.x - p.x);
            const dy = Math.abs(e.y - p.y);
            if (dx < 20 && dy < 14) {
                this.lockedTargets.push({
                    kindFlag: 0,
                    slotIdx: i,
                    x: e.x,
                    y: e.y,
                    z: e.z,
                });
            }
        }

        if (this.lockedTargets.length > this.lastLockCount && p.missiles > 0) {
            this.audio.playLockChirp(this.lockedTargets.length >= 2);
        }
        this.lastLockCount = this.lockedTargets.length;
    }

    getReticleData(camera, vw, vh) {
        const p = this.player;
        // Aim point ahead of ship nose
        this._tmpVec.set(p.x + p.vx * 0.45, p.y + p.vy * 0.4, -90);
        this._tmpVec.project(camera);
        const aimX = (this._tmpVec.x * 0.5 + 0.5) * vw;
        const aimY = (-this._tmpVec.y * 0.5 + 0.5) * vh;

        let hovered = false;
        for (const e of this.enemies) {
            if (!e.active || e.type === 'gate' || e.z > -6) continue;
            if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + 2.8) {
                hovered = true;
                break;
            }
        }
        if (!hovered && this.bossState === 'active') {
            if (Math.hypot(this.bossPos.x - p.x, this.bossPos.y - p.y) < 15) {
                hovered = true;
            }
        }

        const brackets = [];
        for (const t of this.lockedTargets) {
            this._tmpVec2.set(t.x, t.y, t.z).project(camera);
            if (this._tmpVec2.z <= 1) {
                brackets.push({
                    x: (this._tmpVec2.x * 0.5 + 0.5) * vw,
                    y: (-this._tmpVec2.y * 0.5 + 0.5) * vh,
                });
            }
        }

        return { aimX, aimY, hovered, brackets };
    }
}
