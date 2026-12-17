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
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x3b2434, metalness: 0.78, roughness: 0.3 });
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
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x5c182a, metalness: 0.84, roughness: 0.25 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x1e202c, metalness: 0.8, roughness: 0.35 });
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
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x2d3042, metalness: 0.82, roughness: 0.32 });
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
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b2436, metalness: 0.88, roughness: 0.28 });
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xff2858, toneMapped: false });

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
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x4b182a, metalness: 0.8, roughness: 0.35 });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, toneMapped: false });
    const turretGlow = new THREE.MeshBasicMaterial({ color: 0xff3b58, toneMapped: false });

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
            s: 0,
            prevS: 0,
            x: 0,
            y: 0,
            prevX: 0,
            prevY: 0,
            vx: 0,
            vy: 0,
            roll: 0,
            pitch: 0,
            hp: 120,
            maxHp: 120,
            boost: 100,
            boosting: false,
            wasBoosting: false,
            wasSupersonic: false,
            machConeTimer: 0,
            mach: 1.0,
            missiles: 4,
            maxMissiles: 4,
            missileRegenTimer: 0,
            fireCooldown: 0,
            overdriveTimer: 0,
            supersonicMathTimer: 0,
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
            combatPoints: 0,
            bonusPoints: 0,
            mathPoints: 0,
            combo: 1.0,
            comboTimer: 0,
            peakCombo: 1.0,
            zone: 1,
            wave: 1,
            bossesDefeated: 0,
            shotsFired: 0,
            shotsHit: 0,
            durationSec: 0,
            mathGatesSpawned: 0,
        };

        this.callbacks = {
            onToast: () => {},
            onBossWarning: () => {},
            onBossSpawn: () => {},
            onBossDefeated: () => {},
            onZoneChange: () => {},
            onMathGateEntered: () => {},
            onGameOver: () => {},
        };

        this._initEnemyPools();
        this._tmpVec = new THREE.Vector3();
        this._tmpVec2 = new THREE.Vector3();
        this._pFrame = {
            pos: new THREE.Vector3(),
            tangent: new THREE.Vector3(),
            right: new THREE.Vector3(),
            up: new THREE.Vector3(),
            curvature: 0,
            slope: 0,
            bankAngle: 0,
            s: 0,
        };
        this._eFrame = {
            pos: new THREE.Vector3(),
            tangent: new THREE.Vector3(),
            right: new THREE.Vector3(),
            up: new THREE.Vector3(),
            curvature: 0,
            slope: 0,
            bankAngle: 0,
            s: 0,
        };

        this.zoneTimer = 0;
        this.waveTimer = 0;
        this.bossState = 'none';
        this.bossWarningTimer = 0;
        this.bossSlowmoTimer = 0;
        this.bossFireTimer = 0;
        this.bossHp = 0;
        this.bossMaxHp = 1;
        this.lockedTargets = [];
        this.lockScanTimer = 0;
        this.lastLockCount = 0;
        this._distanceScoreAcc = 0;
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
                    s: 0,
                    prevS: 0,
                    lx: 0,
                    ly: 0,
                    dsSpeed: 0,
                    phase: 0,
                    fireTimer: 1.0,
                });
            }
        };

        addPool('scout', 14, createScoutMesh, 2.4, 28, 75);
        addPool('interceptor', 10, createInterceptorMesh, 2.9, 58, 150);
        addPool('cruiser', 6, createCruiserMesh, 4.4, 150, 320);
        addPool('gate', 5, createLaserGateMesh, 3.6, 9999, 140);

        this.bossMesh = createBossMesh();
        this.bossMesh.visible = false;
        this.scene.add(this.bossMesh);
        this.bossPos = { s: 100, lx: 0, ly: 1.5, phase: 0 };
    }

    resetRun(shipSpec) {
        this.shipSpec = shipSpec;
        const t = shipSpec.tuning;
        Object.assign(this.player, {
            s: 0,
            prevS: 0,
            x: 0,
            y: 0,
            prevX: 0,
            prevY: 0,
            vx: 0,
            vy: 0,
            roll: 0,
            pitch: 0,
            hp: t.maxHp,
            maxHp: t.maxHp,
            boost: 100,
            boosting: false,
            wasBoosting: false,
            wasSupersonic: false,
            machConeTimer: 0,
            mach: 1.05,
            missiles: 4,
            maxMissiles: 4,
            missileRegenTimer: 0,
            fireCooldown: 0,
            overdriveTimer: 0,
            supersonicMathTimer: 0,
            shieldCharges: 0,
            invulnTimer: 0,
            deflectFlash: 0,
            rolling: false,
            rollTimer: 0,
            rollDir: 1,
            rollBase: 0,
            forwardSpeed: 102 * t.speedMult,
        });

        Object.assign(this.stats, {
            score: 0,
            combatPoints: 0,
            bonusPoints: 0,
            mathPoints: 0,
            combo: 1.0,
            comboTimer: 0,
            peakCombo: 1.0,
            zone: 1,
            wave: 1,
            bossesDefeated: 0,
            shotsFired: 0,
            shotsHit: 0,
            durationSec: 0,
            mathGatesSpawned: 0,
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
        this._distanceScoreAcc = 0;
        this.engine.clearDynamicPools();
        this.world.reset();
    }

    _syncTotalScore() {
        this.stats.score = this.stats.combatPoints + this.stats.bonusPoints + this.stats.mathPoints;
    }

    addCombatPoints(basePts) {
        const pts = Math.round(basePts * this.stats.combo);
        this.stats.combatPoints += pts;
        this.stats.comboTimer = 5.0;
        this._syncTotalScore();
        return pts;
    }

    addBonusPoints(basePts) {
        const pts = Math.round(basePts * Math.min(2.2, this.stats.combo));
        this.stats.bonusPoints += pts;
        this.stats.comboTimer = 5.2;
        this._syncTotalScore();
        return pts;
    }

    addMathPoints(pts) {
        this.stats.mathPoints += Math.round(pts);
        this._syncTotalScore();
    }

    applyMathOverdriveReward() {
        const p = this.player;
        p.supersonicMathTimer = 3.2;
        p.invulnTimer = Math.max(p.invulnTimer, 3.2);
        p.boost = 100;
        p.missiles = p.maxMissiles;
        p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.2));
        p.machConeTimer = 0.38;
        this.audio.playSonicBoom();
        this.engine.addShake(0.6);
    }

    bumpCombo(amount = 0.2) {
        // Capped at x3.0 so Math points remain decisive ~55-60% of winning leaderboard runs
        this.stats.combo = Math.min(3.0, Math.round((this.stats.combo + amount) * 100) / 100);
        this.stats.comboTimer = 5.2;
        if (this.stats.combo > this.stats.peakCombo) {
            this.stats.peakCombo = this.stats.combo;
        }
    }

    triggerBarrelRoll(dir) {
        const p = this.player;
        if (p.rolling) return false;
        p.rolling = true;
        p.rollTimer = 0.52;
        p.rollDir = dir >= 0 ? 1 : -1;
        p.rollBase = p.roll;
        p.invulnTimer = Math.max(p.invulnTimer, 0.55);
        this.audio.playBarrelRoll();
        this.audio.playFlarePop();

        // Eject 8 glowing golden decoy flares trailing outward
        this.world.sampleFrame(p.s, this._pFrame);
        for (let i = 0; i < 8; i++) {
            const side = i % 2 === 0 ? -1 : 1;
            const spread = 14 + (i % 4) * 5;
            this.engine.pools.flares.spawn({
                s: p.s - 1.5,
                lx: p.x + side * 2.2,
                ly: p.y - 0.5,
                vx: side * spread,
                vy: -8 + (Math.random() - 0.5) * 10,
                vz: -p.forwardSpeed * 0.3,
                sx: 1.1,
                sy: 1.1,
                sz: 1.1,
                maxLife: 0.9,
                r: 1.0,
                g: 0.78,
                b: 0.22,
            });
        }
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
                s: p.s + 2.5,
                lx: p.x + side,
                ly: p.y - 0.3,
                vx: side * 8,
                vy: (i - 0.5) * 3,
                vz: 225,
                maxLife: 3.4,
                damage: 95,
                targetIdx: tgt ? tgt.slotIdx : -1,
                flags: tgt ? tgt.kindFlag : 0,
                r: 1.0,
                g: 0.72,
                b: 0.18,
            });
        }
        return toFire;
    }

    _spawnExplosion(worldX, worldY, worldZ, scale = 1.0, count = 16, r = 1.0, g = 0.55, b = 0.16) {
        const budget = Math.max(4, Math.round(count * this.engine.preset.particleScale));
        for (let i = 0; i < budget; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const spd = (14 + Math.random() * 28) * scale;
            this.engine.pools.sparks.spawn({
                x: worldX,
                y: worldY,
                z: worldZ,
                vx: Math.sin(phi) * Math.cos(theta) * spd,
                vy: Math.cos(phi) * spd,
                vz: Math.sin(phi) * Math.sin(theta) * spd,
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
            x: worldX,
            y: worldY,
            z: worldZ,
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
        const baseS = this.player.s + 290;
        const roll = Math.random();

        if (roll < 0.42) {
            const cx = (Math.random() - 0.5) * 18;
            const cy = (Math.random() - 0.5) * 8 + 1;
            let spawned = 0;
            for (const e of this.enemies) {
                if (e.type === 'scout' && !e.active) {
                    const offset = spawned - 1;
                    e.active = true;
                    e.hp = e.maxHp * (1 + (zone - 1) * 0.25);
                    e.lx = Math.max(-15, Math.min(15, cx + offset * 4.5));
                    e.ly = Math.max(-6, Math.min(8, cy + Math.abs(offset) * 1.4));
                    e.s = this.world.wrapS(baseS + Math.abs(offset) * 16);
                    e.prevS = e.s;
                    e.dsSpeed = 24;
                    e.phase = Math.random() * 6.28;
                    e.fireTimer = 1.2 + Math.random() * 1.4;
                    e.mesh.visible = true;
                    spawned++;
                    if (spawned >= 3) break;
                }
            }
        } else if (roll < 0.72) {
            let spawned = 0;
            for (const e of this.enemies) {
                if (e.type === 'interceptor' && !e.active) {
                    e.active = true;
                    e.hp = e.maxHp * (1 + (zone - 1) * 0.28);
                    e.lx = (spawned === 0 ? -1 : 1) * (5 + Math.random() * 8);
                    e.ly = (Math.random() - 0.5) * 9 + 1;
                    e.s = this.world.wrapS(baseS + spawned * 20);
                    e.prevS = e.s;
                    e.dsSpeed = 30;
                    e.phase = Math.random() * 6.28;
                    e.fireTimer = 0.8 + Math.random() * 0.8;
                    e.mesh.visible = true;
                    spawned++;
                    if (spawned >= 2) break;
                }
            }
        } else if (roll < 0.88) {
            for (const e of this.enemies) {
                if (e.type === 'gate' && !e.active) {
                    e.active = true;
                    e.hp = 9999;
                    e.lx = (Math.random() - 0.5) * 6;
                    e.ly = (Math.random() - 0.5) * 4;
                    e.s = this.world.wrapS(baseS + 25);
                    e.prevS = e.s;
                    e.dsSpeed = 0;
                    e.phase = Math.random() * Math.PI;
                    e.mesh.visible = true;
                    break;
                }
            }
        } else {
            for (const e of this.enemies) {
                if (e.type === 'cruiser' && !e.active) {
                    e.active = true;
                    e.hp = e.maxHp * (1 + (zone - 1) * 0.35);
                    e.lx = (Math.random() - 0.5) * 16;
                    e.ly = (Math.random() - 0.5) * 6 + 1.5;
                    e.s = this.world.wrapS(baseS + 20);
                    e.prevS = e.s;
                    e.dsSpeed = 38;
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
        this.bossPos.s = this.world.wrapS(this.player.s + 165);
        this.bossPos.lx = 0;
        this.bossPos.ly = -16;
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
        const bonus = this.addBonusPoints(1200);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * 0.25);

        this.engine.addShake(2.2);
        this.audio.playExplosion(true);
        this.world.splineToWorld(this.bossPos.s, this.bossPos.lx, this.bossPos.ly, this._tmpVec, this._eFrame);
        this._spawnExplosion(this._tmpVec.x, this._tmpVec.y, this._tmpVec.z, 3.8, 42, 1.0, 0.72, 0.2);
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
        this.stats.combo = Math.max(1.0, Math.round((this.stats.combo - 0.35) * 100) / 100);
        this.engine.addShake(1.1);
        this.audio.playDamage(false);

        if (p.hp <= 0) {
            this.world.splineToWorld(p.s, p.x, p.y, this._tmpVec, this._pFrame);
            this._spawnExplosion(this._tmpVec.x, this._tmpVec.y, this._tmpVec.z, 2.2, 30, 1.0, 0.45, 0.15);
            this.audio.playExplosion(true);
            this.callbacks.onGameOver();
        }
    }

    _applyPickup(pickup) {
        const p = this.player;
        this.audio.playPickup();
        this.addBonusPoints(120);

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
        const timeScale = this.bossState === 'slowmo' ? 0.22 : 1.0;
        const dt = Math.min(rawDt, 0.05) * timeScale;
        const realDt = Math.min(rawDt, 0.05);
        this.stats.durationSec += realDt;

        const p = this.player;
        const tuning = this.shipSpec.tuning;

        p.invulnTimer = Math.max(0, p.invulnTimer - realDt);
        p.deflectFlash = Math.max(0, p.deflectFlash - realDt * 2.4);
        p.overdriveTimer = Math.max(0, p.overdriveTimer - realDt);
        p.supersonicMathTimer = Math.max(0, p.supersonicMathTimer - realDt);
        p.machConeTimer = Math.max(0, p.machConeTimer - realDt);
        p.fireCooldown = Math.max(0, p.fireCooldown - realDt);

        if (this.stats.combo > 1.0) {
            this.stats.comboTimer -= realDt;
            if (this.stats.comboTimer <= 0) {
                this.stats.combo = Math.max(1.0, Math.round((this.stats.combo - 0.2) * 100) / 100);
                this.stats.comboTimer = 2.0;
            }
        }

        if (p.missiles < p.maxMissiles) {
            p.missileRegenTimer += realDt;
            if (p.missileRegenTimer >= 6.5) {
                p.missileRegenTimer = 0;
                p.missiles += 1;
            }
        } else {
            p.missileRegenTimer = 0;
        }

        // Supersonic Nitro Boost + Math Overdrive
        const mathOverdrive = p.supersonicMathTimer > 0;
        const wantsBoost = mathOverdrive || (input.boost && p.boost > 4);
        if (wantsBoost && !p.wasBoosting) {
            this.audio.playAfterburnerIgnite();
        }
        p.wasBoosting = wantsBoost;
        p.boosting = wantsBoost;

        if (!mathOverdrive) {
            if (wantsBoost) {
                p.boost = Math.max(0, p.boost - realDt * 25);
            } else {
                p.boost = Math.min(100, p.boost + realDt * 14 * tuning.boostRegen);
            }
        }

        const baseSpeed = (94 + Math.min(44, this.stats.zone * 8)) * tuning.speedMult;
        const targetForward = mathOverdrive ? baseSpeed * 1.72 : p.boosting ? baseSpeed * 1.56 : baseSpeed;
        p.forwardSpeed = expDamp(p.forwardSpeed, targetForward, 7.5, realDt);
        p.mach = p.forwardSpeed / 92;

        // Crossing Mach 1.0 (or surging >= 1.25 while boosting) triggers Prandtl-Glauert Vapor Cone!
        const isSupersonic = p.mach >= 1.22 && p.boosting;
        if (isSupersonic && !p.wasSupersonic) {
            p.machConeTimer = 0.38;
            this.audio.playSonicBoom();
            this.engine.addShake(0.42);
        }
        p.wasSupersonic = isSupersonic;

        // Advance along curved 3D spline
        p.prevS = p.s;
        p.s = this.world.wrapS(p.s + p.forwardSpeed * dt);

        // Lateral & vertical maneuvering inside curved corridor
        const maxLatSpeed = 30 * tuning.maneuver * (p.boosting ? 1.15 : 1.0);
        const maxVertSpeed = 23 * tuning.maneuver;
        p.vx = expDamp(p.vx, input.moveX * maxLatSpeed, 9.5, realDt);
        p.vy = expDamp(p.vy, input.moveY * maxVertSpeed, 9.5, realDt);

        p.prevX = p.x;
        p.prevY = p.y;
        p.x = Math.max(-CORRIDOR_X, Math.min(CORRIDOR_X, p.x + p.vx * realDt));
        p.y = Math.max(CORRIDOR_Y_MIN, Math.min(CORRIDOR_Y_MAX, p.y + p.vy * realDt));

        if (p.rolling) {
            p.rollTimer -= realDt;
            const t = 1 - Math.max(0, p.rollTimer) / 0.52;
            p.roll = p.rollBase + p.rollDir * t * Math.PI * 2;
            if (p.rollTimer <= 0) {
                p.rolling = false;
                p.roll = 0;
            }
        } else {
            const targetRoll = -input.moveX * 0.62 - p.vx * 0.012;
            p.roll = expDamp(p.roll, targetRoll, 11, realDt);
        }
        const targetPitch = input.moveY * 0.34;
        p.pitch = expDamp(p.pitch, targetPitch, 10, realDt);

        // Orient 6th-gen jet cleanly onto curved spline frame + natural spline bank + roll/pitch
        this.world.sampleFrame(p.s, this._pFrame);
        shipState.root.position
            .copy(this._pFrame.pos)
            .addScaledVector(this._pFrame.right, p.x)
            .addScaledVector(this._pFrame.up, p.y);
        this.world.orientMeshAlongSpline(
            shipState.root,
            this._pFrame,
            p.roll + this._pFrame.bankAngle,
            p.pitch + this._pFrame.slope * 0.15
        );

        shipState.updateVisuals(
            timeSec,
            input.moveX,
            input.moveY,
            p.boosting,
            p.shieldCharges,
            p.deflectFlash,
            p.machConeTimer,
            p.mach
        );

        if (contrails) {
            if (this.engine.cameraMode === 'cockpit') {
                contrails.hide();
            } else {
                const bankIntensity = Math.min(1.0, Math.abs(input.moveX) * 0.6 + (p.boosting ? 0.55 : 0.25));
                contrails.update(shipState.root, realDt, this._pFrame.tangent, p.forwardSpeed, bankIntensity);
            }
        }

        // Primary Twin/Triple Plasma Autocannons
        const overdrive = p.overdriveTimer > 0;
        const rate = overdrive ? tuning.fireRate * 0.72 : tuning.fireRate;
        if ((input.fire || input.autoFire) && p.fireCooldown <= 0 && this.bossState !== 'slowmo') {
            p.fireCooldown = rate;
            this.audio.playLaser(overdrive);

            const muzzles = overdrive
                ? [
                      new THREE.Vector3(-1.55, -0.1, -1.6),
                      new THREE.Vector3(0, -0.18, -2.3),
                      new THREE.Vector3(1.55, -0.1, -1.6),
                  ]
                : this.shipSpec.muzzles;

            for (let m = 0; m < muzzles.length; m++) {
                const mz = muzzles[m];
                const spreadX = muzzles.length === 3 ? (m - 1) * 14 : 0;
                this.engine.pools.playerLasers.spawn({
                    s: this.world.wrapS(p.s - mz.z),
                    lx: p.x + mz.x,
                    ly: p.y + mz.y,
                    vx: spreadX + p.vx * 0.25,
                    vy: p.vy * 0.2,
                    vz: 295 + p.forwardSpeed * 0.5,
                    maxLife: 1.35,
                    damage: overdrive ? tuning.damage * 1.35 : tuning.damage,
                    r: overdrive ? 1.0 : 0.22,
                    g: overdrive ? 0.85 : 0.95,
                    b: overdrive ? 0.25 : 1.0,
                });
                this.stats.shotsFired += 1;
            }
        }

        // Passive distance score (integer-accumulated)
        this._distanceScoreAcc += realDt * 8;
        if (this._distanceScoreAcc >= 1) {
            const whole = Math.floor(this._distanceScoreAcc);
            this._distanceScoreAcc -= whole;
            this.stats.combatPoints += whole;
            this._syncTotalScore();
        }

        this._updateDirector(realDt, dt);
        this.world.update(dt, timeSec, p.s, p.forwardSpeed, false);
        this.engine.updateSpeedStreaks(realDt, this._pFrame, p.forwardSpeed, p.boosting, this.world);

        this._checkRingsPickupsAndMathGates();
        this._updateEnemies(dt, timeSec);
        this._updateBoss(dt, timeSec);
        this._updateProjectiles(dt);
        this._updateParticles(realDt);
        this._updateFlares(realDt);
        this._updateMissileLocks(realDt);

        this.audio.updateTurbine(true, Math.min(1, (p.forwardSpeed - 90) / 90), p.boosting, p.mach);
    }

    _updateDirector(realDt, dt) {
        if (this.bossState === 'none') {
            this.zoneTimer += realDt;
            this.waveTimer -= dt;
            if (this.waveTimer <= 0) {
                this.waveTimer = Math.max(1.5, 2.7 - this.stats.zone * 0.2);
                this._spawnEnemyWave();
                this.stats.wave += 1;
            }

            // Spawn 1st Math Override Gate early (~4.5s) dead-center so players reach it naturally within ~7s, then recurring every 22s
            const gateTargetTime = this.stats.mathGatesSpawned === 0 ? 4.5 : 22 + (this.stats.mathGatesSpawned - 1) * 22;
            if (this.zoneTimer + (this.stats.zone - 1) * 46 >= gateTargetTime && this.world.mathGates.length === 0) {
                this.stats.mathGatesSpawned += 1;
                const gx = this.stats.mathGatesSpawned === 1 ? 0 : (Math.random() - 0.5) * 9;
                const gy = this.stats.mathGatesSpawned === 1 ? 0 : (Math.random() - 0.5) * 3.5;
                this.world.spawnMathGate(this.player.s + 220, gx, gy);
                this.callbacks.onToast('Σ MATH OVERRIDE GATE AHEAD — FLY THROUGH FOR OVERDRIVE!');
            }

            if (this.zoneTimer >= 46) {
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
                this.world.splineToWorld(this.bossPos.s, this.bossPos.lx, this.bossPos.ly, this._tmpVec, this._eFrame);
                this._spawnExplosion(
                    this._tmpVec.x + (Math.random() - 0.5) * 24,
                    this._tmpVec.y + (Math.random() - 0.5) * 8,
                    this._tmpVec.z + (Math.random() - 0.5) * 10,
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

    _checkRingsPickupsAndMathGates() {
        const p = this.player;

        for (const r of this.world.rings) {
            if (r.collected) continue;
            const ds = this.world.signedDeltaS(r.s, p.s);
            if (ds <= 4.0 && ds >= -8.0) {
                const dx = p.x - r.lx;
                const dy = p.y - r.ly;
                if (dx * dx + dy * dy <= 5.1 * 5.1) {
                    r.collected = true;
                    this.bumpCombo(0.2);
                    const pts = this.addBonusPoints(140);
                    p.boost = Math.min(100, p.boost + 20);
                    this.audio.playRingChime(this.stats.combo);
                    this.callbacks.onToast(`BOOST RING +${pts} (+20% NITRO)`);
                }
            }
        }

        for (let i = this.world.pickups.length - 1; i >= 0; i--) {
            const pk = this.world.pickups[i];
            const ds = this.world.signedDeltaS(pk.s, p.s);
            if (Math.abs(ds) < 6.0 && Math.hypot(pk.lx - p.x, pk.ly - p.y) <= 3.8) {
                this._applyPickup(pk);
                this.world.pickups.splice(i, 1);
            }
        }

        for (const mg of this.world.mathGates) {
            if (mg.triggered) continue;
            const ds = this.world.signedDeltaS(mg.s, p.s);
            if (ds <= 5.0 && ds >= -7.0 && Math.hypot(mg.lx - p.x, mg.ly - p.y) <= 7.2) {
                mg.triggered = true;
                this.callbacks.onMathGateEntered();
                break;
            }
        }
    }

    _updateEnemies(dt, timeSec) {
        const p = this.player;

        for (const e of this.enemies) {
            if (!e.active) continue;
            e.prevS = e.s;
            e.s = this.world.wrapS(e.s + e.dsSpeed * dt);
            e.phase += dt * 2.2;

            if (e.type === 'scout') {
                e.lx += Math.sin(e.phase) * 7.5 * dt;
                e.ly += Math.cos(e.phase * 1.3) * 3.5 * dt;
            } else if (e.type === 'interceptor') {
                const targetX = p.x * 0.65 + Math.sin(e.phase * 0.9) * 9;
                e.lx = expDamp(e.lx, Math.max(-16, Math.min(16, targetX)), 2.4, dt);
                e.ly = expDamp(e.ly, Math.max(-7, Math.min(8, p.y * 0.5 + Math.cos(e.phase) * 3.5)), 2.2, dt);
            } else if (e.type === 'cruiser') {
                e.lx += Math.sin(e.phase * 0.5) * 4.5 * dt;
                if (e.mesh.userData.shield) e.mesh.userData.shield.rotation.y += dt * 1.4;
            }

            this.world.sampleFrame(e.s, this._eFrame);
            e.mesh.position
                .copy(this._eFrame.pos)
                .addScaledVector(this._eFrame.right, e.lx)
                .addScaledVector(this._eFrame.up, e.ly);

            let rollExtra = 0;
            if (e.type === 'scout') rollExtra = Math.cos(e.phase) * 0.45;
            else if (e.type === 'interceptor') rollExtra = (e.lx - p.x) * 0.04;
            else if (e.type === 'gate') rollExtra = e.phase * 0.42;

            this.world.orientMeshAlongSpline(e.mesh, this._eFrame, rollExtra);
            if (e.type !== 'gate') e.mesh.rotateY(Math.PI);

            const ds = this.world.signedDeltaS(e.s, p.s);

            if (e.type !== 'gate' && ds > 26 && ds < 260) {
                e.fireTimer -= dt;
                if (e.fireTimer <= 0) {
                    e.fireTimer = e.type === 'cruiser' ? 1.45 : e.type === 'interceptor' ? 1.65 : 2.35;
                    const dist = Math.max(1, ds);
                    const timeToHit = dist / 145;
                    this.engine.pools.enemyBolts.spawn({
                        s: this.world.wrapS(e.s - 2.0),
                        lx: e.lx,
                        ly: e.ly,
                        vx: (p.x - e.lx) / timeToHit,
                        vy: (p.y - e.ly) / timeToHit,
                        vz: -145,
                        maxLife: 3.0,
                        damage: e.type === 'cruiser' ? 20 : 14,
                        r: 1.0,
                        g: 0.2,
                        b: 0.35,
                    });
                }
            }

            if (ds <= 4.0 && ds >= -5.0) {
                if (e.type === 'gate') {
                    const distFromCenter = Math.hypot(p.x - e.lx, p.y - e.ly);
                    if (distFromCenter > 3.6 && distFromCenter < 15.5) {
                        const angle = rollExtra;
                        const rx = Math.cos(-angle) * (p.x - e.lx) - Math.sin(-angle) * (p.y - e.ly);
                        const ry = Math.sin(-angle) * (p.x - e.lx) + Math.cos(-angle) * (p.y - e.ly);
                        if (Math.abs(ry) < 2.2 && Math.abs(rx) > 3.3) {
                            this._damagePlayer(22);
                        }
                    } else if (distFromCenter <= 3.6) {
                        const pts = this.addBonusPoints(160);
                        this.bumpCombo(0.2);
                        this.audio.playRingChime(this.stats.combo);
                        this.callbacks.onToast(`TRENCH GATE THREADED +${pts}!`);
                    }
                    e.active = false;
                    e.mesh.visible = false;
                } else if (Math.hypot(p.x - e.lx, p.y - e.ly) <= e.radius + 1.8) {
                    this._damagePlayer(24);
                    this._destroyEnemy(e, false);
                }
            }

            if (ds < -24) {
                e.active = false;
                e.mesh.visible = false;
            }
        }
    }

    _destroyEnemy(e, awardScore = true) {
        e.active = false;
        e.mesh.visible = false;
        this.world.splineToWorld(e.s, e.lx, e.ly, this._tmpVec, this._eFrame);
        this._spawnExplosion(
            this._tmpVec.x,
            this._tmpVec.y,
            this._tmpVec.z,
            e.type === 'cruiser' ? 1.8 : 1.1,
            e.type === 'cruiser' ? 24 : 14
        );
        this.audio.playExplosion(e.type === 'cruiser');

        if (awardScore) {
            this.bumpCombo(0.1);
            this.addCombatPoints(e.points);
            this.player.boost = Math.min(100, this.player.boost + 10);
            if (e.type === 'cruiser' || (e.type === 'interceptor' && Math.random() < 0.25)) {
                this.world.spawnPickup(e.s, e.lx, e.ly);
            }
        }
    }

    _updateBoss(dt, timeSec) {
        if (this.bossState !== 'active' && this.bossState !== 'slowmo') return;

        this.bossPos.phase += dt * (this.bossHp < this.bossMaxHp * 0.5 ? 1.45 : 0.9);
        const targetS = this.world.wrapS(this.player.s + 95);
        this.bossPos.s = targetS;
        const targetY = 2.2 + Math.sin(this.bossPos.phase * 0.8) * 3.5;
        const targetX = Math.sin(this.bossPos.phase * 0.55) * 11.5;

        this.bossPos.ly = expDamp(this.bossPos.ly, targetY, 3.0, dt);
        this.bossPos.lx = expDamp(this.bossPos.lx, targetX, 2.4, dt);

        this.world.sampleFrame(this.bossPos.s, this._eFrame);
        this.bossMesh.position
            .copy(this._eFrame.pos)
            .addScaledVector(this._eFrame.right, this.bossPos.lx)
            .addScaledVector(this._eFrame.up, this.bossPos.ly);
        this.world.orientMeshAlongSpline(this.bossMesh, this._eFrame, -Math.cos(this.bossPos.phase * 0.55) * 0.14);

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

        this.bossFireTimer -= dt;
        const phase2 = this.bossHp < this.bossMaxHp * 0.5;
        if (this.bossFireTimer <= 0) {
            this.bossFireTimer = phase2 ? 0.95 : 1.35;
            const spread = phase2 ? [-10, -4, 0, 4, 10] : [-7, 0, 7];
            const dist = 88;
            const spd = phase2 ? 132 : 115;
            const timeToHit = dist / spd;
            for (const sx of spread) {
                const blx = this.bossPos.lx + sx;
                const bly = this.bossPos.ly - 0.8;
                this.engine.pools.enemyBolts.spawn({
                    s: this.world.wrapS(this.bossPos.s - 8),
                    lx: blx,
                    ly: bly,
                    vx: (this.player.x + sx * 0.7 - blx) / timeToHit,
                    vy: (this.player.y - bly) / timeToHit,
                    vz: -spd,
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

        // 1. Player Lasers in spline coordinates
        for (let i = lasers.activeCount - 1; i >= 0; i--) {
            lasers.prevS[i] = lasers.ss[i];
            lasers.prevLx[i] = lasers.lx[i];
            lasers.prevLy[i] = lasers.ly[i];

            lasers.lx[i] += lasers.vx[i] * dt;
            lasers.ly[i] += lasers.vy[i] * dt;
            lasers.ss[i] = this.world.wrapS(lasers.ss[i] + lasers.vz[i] * dt);
            lasers.life[i] += dt;

            this.world.sampleFrame(lasers.ss[i], this._eFrame);
            lasers.px[i] = this._eFrame.pos.x + this._eFrame.right.x * lasers.lx[i] + this._eFrame.up.x * lasers.ly[i];
            lasers.py[i] = this._eFrame.pos.y + this._eFrame.right.y * lasers.lx[i] + this._eFrame.up.y * lasers.ly[i];
            lasers.pz[i] = this._eFrame.pos.z + this._eFrame.right.z * lasers.lx[i] + this._eFrame.up.z * lasers.ly[i];
            lasers.ry[i] = Math.atan2(this._eFrame.tangent.x, this._eFrame.tangent.z);

            const dsLaser = this.world.signedDeltaS(lasers.ss[i], p.s);
            let hit = false;

            for (const e of this.enemies) {
                if (!e.active || e.type === 'gate') continue;
                const dsE = this.world.signedDeltaS(e.s, p.s);
                if (Math.abs(dsE - dsLaser) < 16 && Math.hypot(e.lx - lasers.lx[i], e.ly - lasers.ly[i]) <= e.radius + 1.15) {
                    e.hp -= lasers.damage[i];
                    this.stats.shotsHit += 1;
                    this._spawnExplosion(lasers.px[i], lasers.py[i], lasers.pz[i], 0.45, 5, 0.4, 0.95, 1.0);
                    if (e.hp <= 0) this._destroyEnemy(e, true);
                    hit = true;
                    break;
                }
            }

            if (!hit && this.bossState === 'active') {
                hit = this._checkBossHitSpline(lasers.ss[i], lasers.lx[i], lasers.ly[i], lasers.px[i], lasers.py[i], lasers.pz[i], lasers.damage[i]);
                if (hit) this.stats.shotsHit += 1;
            }

            if (hit || lasers.life[i] >= lasers.maxLife[i] || dsLaser > 380) {
                lasers.removeAt(i);
            }
        }
        lasers.commit('none');

        // 2. Homing Missiles with curved white smoke contrails
        for (let i = missiles.activeCount - 1; i >= 0; i--) {
            missiles.prevS[i] = missiles.ss[i];
            missiles.prevLx[i] = missiles.lx[i];
            missiles.prevLy[i] = missiles.ly[i];

            let ts = null;
            let tlx = 0;
            let tly = 0;
            if (missiles.flags[i] === 0 && missiles.targetIdx[i] >= 0) {
                const e = this.enemies[missiles.targetIdx[i]];
                if (e && e.active) {
                    ts = e.s;
                    tlx = e.lx;
                    tly = e.ly;
                }
            } else if (this.bossState === 'active') {
                ts = this.bossPos.s;
                tlx = this.bossPos.lx;
                tly = this.bossPos.ly;
                if (missiles.flags[i] === 1 && missiles.targetIdx[i] >= 0) {
                    const c = this.bossMesh.userData.cores[missiles.targetIdx[i]];
                    if (c && c.alive) {
                        tlx = this.bossPos.lx + c.localPos.x;
                        tly = this.bossPos.ly + c.localPos.y;
                    }
                }
            }

            if (ts !== null) {
                const dsT = Math.max(1, this.world.signedDeltaS(ts, missiles.ss[i]));
                const timeEst = dsT / 235;
                missiles.vx[i] = expDamp(missiles.vx[i], (tlx - missiles.lx[i]) / Math.max(0.12, timeEst), 9.0, dt);
                missiles.vy[i] = expDamp(missiles.vy[i], (tly - missiles.ly[i]) / Math.max(0.12, timeEst), 9.0, dt);
            }

            missiles.lx[i] += missiles.vx[i] * dt;
            missiles.ly[i] += missiles.vy[i] * dt;
            missiles.ss[i] = this.world.wrapS(missiles.ss[i] + missiles.vz[i] * dt);
            missiles.life[i] += dt;

            this.world.sampleFrame(missiles.ss[i], this._eFrame);
            missiles.px[i] = this._eFrame.pos.x + this._eFrame.right.x * missiles.lx[i] + this._eFrame.up.x * missiles.ly[i];
            missiles.py[i] = this._eFrame.pos.y + this._eFrame.right.y * missiles.lx[i] + this._eFrame.up.y * missiles.ly[i];
            missiles.pz[i] = this._eFrame.pos.z + this._eFrame.right.z * missiles.lx[i] + this._eFrame.up.z * missiles.ly[i];
            missiles.ry[i] = Math.atan2(this._eFrame.tangent.x, this._eFrame.tangent.z);

            // Dramatic curved white smoke contrail
            if (Math.random() < 0.85) {
                this.engine.pools.smokePuffs.spawn({
                    x: missiles.px[i],
                    y: missiles.py[i],
                    z: missiles.pz[i],
                    sx: 0.65,
                    sy: 0.65,
                    sz: 0.65,
                    maxLife: 0.52,
                    r: 0.94,
                    g: 0.97,
                    b: 1.0,
                });
            }

            const dsM = this.world.signedDeltaS(missiles.ss[i], p.s);
            let hit = false;
            for (const e of this.enemies) {
                if (!e.active || e.type === 'gate') continue;
                const dsE = this.world.signedDeltaS(e.s, p.s);
                if (Math.abs(dsE - dsM) < 16 && Math.hypot(e.lx - missiles.lx[i], e.ly - missiles.ly[i]) <= e.radius + 2.0) {
                    e.hp -= missiles.damage[i];
                    this._spawnExplosion(missiles.px[i], missiles.py[i], missiles.pz[i], 1.3, 12, 1.0, 0.7, 0.25);
                    if (e.hp <= 0) this._destroyEnemy(e, true);
                    hit = true;
                    break;
                }
            }

            if (!hit && this.bossState === 'active') {
                hit = this._checkBossHitSpline(missiles.ss[i], missiles.lx[i], missiles.ly[i], missiles.px[i], missiles.py[i], missiles.pz[i], missiles.damage[i]);
            }

            if (hit || missiles.life[i] >= missiles.maxLife[i] || dsM > 380) {
                missiles.removeAt(i);
            }
        }
        missiles.commit('none');

        // 3. Enemy Plasma Bolts vs Player / Flare Countermeasures
        for (let i = bolts.activeCount - 1; i >= 0; i--) {
            bolts.lx[i] += bolts.vx[i] * dt;
            bolts.ly[i] += bolts.vy[i] * dt;
            bolts.ss[i] = this.world.wrapS(bolts.ss[i] + bolts.vz[i] * dt);
            bolts.life[i] += dt;

            this.world.sampleFrame(bolts.ss[i], this._eFrame);
            bolts.px[i] = this._eFrame.pos.x + this._eFrame.right.x * bolts.lx[i] + this._eFrame.up.x * bolts.ly[i];
            bolts.py[i] = this._eFrame.pos.y + this._eFrame.right.y * bolts.lx[i] + this._eFrame.up.y * bolts.ly[i];
            bolts.pz[i] = this._eFrame.pos.z + this._eFrame.right.z * bolts.lx[i] + this._eFrame.up.z * bolts.ly[i];

            const dsB = this.world.signedDeltaS(bolts.ss[i], p.s);
            const latDist = Math.hypot(p.x - bolts.lx[i], p.y - bolts.ly[i]);

            if (p.rolling && Math.abs(dsB) < 10.0 && latDist <= 6.0) {
                p.deflectFlash = 1.0;
                const pts = this.addBonusPoints(100);
                this.bumpCombo(0.15);
                this.audio.playDeflect();
                this._spawnExplosion(bolts.px[i], bolts.py[i], bolts.pz[i], 0.55, 6, 0.3, 1.0, 0.75);
                this.callbacks.onToast(`FLARE DEFLECT +${pts}!`);
                bolts.removeAt(i);
                continue;
            }

            if (Math.abs(dsB) < 4.5 && latDist <= 1.9) {
                this._damagePlayer(bolts.damage[i] || 14);
                this._spawnExplosion(bolts.px[i], bolts.py[i], bolts.pz[i], 0.65, 8, 1.0, 0.25, 0.3);
                bolts.removeAt(i);
                continue;
            }

            if (bolts.life[i] >= bolts.maxLife[i] || dsB < -26) {
                bolts.removeAt(i);
            }
        }
        bolts.commit('none');
    }

    _checkBossHitSpline(s, lx, ly, wx, wy, wz, damage) {
        if (this.bossState !== 'active') return false;
        const ds = Math.abs(this.world.signedDeltaS(this.bossPos.s, s));
        if (ds > 16) return false;

        const cores = this.bossMesh.userData.cores;
        for (let cIdx = 0; cIdx < cores.length; cIdx++) {
            const c = cores[cIdx];
            if (!c.alive) continue;
            const clx = this.bossPos.lx + c.localPos.x;
            const cly = this.bossPos.ly + c.localPos.y;
            if (Math.hypot(lx - clx, ly - cly) <= 3.4) {
                const crit = damage * 1.85;
                c.hp -= crit;
                this.bossHp = Math.max(0, this.bossHp - crit);
                this._spawnExplosion(wx, wy, wz, 0.7, 7, 0.35, 0.95, 1.0);
                if (c.hp <= 0) {
                    c.alive = false;
                    c.mesh.visible = false;
                    const pts = this.addBonusPoints(350);
                    this.engine.addShake(1.0);
                    this.audio.playExplosion(false);
                    this._spawnExplosion(wx, wy, wz, 1.9, 20, 0.25, 0.95, 1.0);
                    this.callbacks.onToast(`REACTOR CORE DESTROYED +${pts}!`);
                }
                if (this.bossHp <= 0) this._triggerBossDefeat();
                return true;
            }
        }

        if (Math.hypot(lx - this.bossPos.lx, ly - this.bossPos.ly) <= 13.0) {
            this.bossHp = Math.max(0, this.bossHp - damage * 0.75);
            this._spawnExplosion(wx, wy, wz, 0.5, 4, 1.0, 0.65, 0.25);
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
            smoke.life[i] += dt;
            if (smoke.life[i] >= smoke.maxLife[i]) smoke.removeAt(i);
        }
        smoke.commit('fade');
    }

    _updateFlares(dt) {
        const flares = this.engine.pools.flares;
        for (let i = flares.activeCount - 1; i >= 0; i--) {
            flares.lx[i] += flares.vx[i] * dt;
            flares.ly[i] += flares.vy[i] * dt;
            flares.ss[i] = this.world.wrapS(flares.ss[i] + flares.vz[i] * dt);
            flares.vy[i] -= 18 * dt;
            flares.life[i] += dt;

            this.world.sampleFrame(flares.ss[i], this._eFrame);
            flares.px[i] = this._eFrame.pos.x + this._eFrame.right.x * flares.lx[i] + this._eFrame.up.x * flares.ly[i];
            flares.py[i] = this._eFrame.pos.y + this._eFrame.right.y * flares.lx[i] + this._eFrame.up.y * flares.ly[i];
            flares.pz[i] = this._eFrame.pos.z + this._eFrame.right.z * flares.lx[i] + this._eFrame.up.z * flares.ly[i];

            if (flares.life[i] >= flares.maxLife[i]) {
                flares.removeAt(i);
            }
        }
        flares.commit('shrink');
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
            if (!e.active || e.type === 'gate') continue;
            const ds = this.world.signedDeltaS(e.s, p.s);
            if (ds < 14 || ds > 280) continue;
            if (Math.abs(e.lx - p.x) < 20 && Math.abs(e.ly - p.y) < 14) {
                this.lockedTargets.push({
                    kindFlag: 0,
                    slotIdx: i,
                    x: e.mesh.position.x,
                    y: e.mesh.position.y,
                    z: e.mesh.position.z,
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
        this.world.sampleFrame(p.s + 90, this._eFrame);
        this._tmpVec
            .copy(this._eFrame.pos)
            .addScaledVector(this._eFrame.right, p.x + p.vx * 0.45)
            .addScaledVector(this._eFrame.up, p.y + p.vy * 0.4);
        this._tmpVec.project(camera);
        const aimX = (this._tmpVec.x * 0.5 + 0.5) * vw;
        const aimY = (-this._tmpVec.y * 0.5 + 0.5) * vh;

        let hovered = false;
        for (const e of this.enemies) {
            if (!e.active || e.type === 'gate') continue;
            const ds = this.world.signedDeltaS(e.s, p.s);
            if (ds > 8 && ds < 290 && Math.hypot(e.lx - p.x, e.ly - p.y) < e.radius + 2.8) {
                hovered = true;
                break;
            }
        }
        if (!hovered && this.bossState === 'active') {
            if (Math.hypot(this.bossPos.lx - p.x, this.bossPos.ly - p.y) < 15) {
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
