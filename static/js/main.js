import * as THREE from '../vendor/three.module.js';
import { GameEngine } from './engine.js';
import {
    SHIPS,
    PAINT_LIVERIES,
    THRUSTER_COLORS,
    buildStarfighter,
    WingtipContrails,
    HangarShowcase,
} from './ships.js';
import { WorldManager, ZONE_DEFS } from './world.js';
import { SoundEngine } from './audio.js';
import { CombatManager } from './combat.js';
import { MathSession } from './math-bank.js';

const FSM = {
    MENU: 'MENU',
    HANGAR: 'HANGAR',
    LAUNCH_INTRO: 'LAUNCH_INTRO',
    FLYING: 'FLYING',
    BOSS_WARNING: 'BOSS_WARNING',
    BOSS_FIGHT: 'BOSS_FIGHT',
    BOSS_SLOWMO: 'BOSS_SLOWMO',
    MATH_SLOW_ENTRY: 'MATH_SLOW_ENTRY',
    MATH_MODAL: 'MATH_MODAL',
    PAUSED: 'PAUSED',
    GAME_OVER: 'GAME_OVER',
};

const OFFLINE_QUEUE_KEY = 'aether_offline_scores';

class AetherStrikeApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.audio = new SoundEngine();

        this.engine = new GameEngine(this.canvas, {
            onContextLost: () => {
                document.getElementById('contextLostBanner').classList.remove('hidden');
            },
            onContextRestored: () => {
                document.getElementById('contextLostBanner').classList.add('hidden');
            },
            onAdaptiveDowngrade: (nextPreset, fps) => {
                this._syncSettingsUI();
                this.showToast(`AUTO-TUNED GRAPHICS → ${nextPreset} (${fps} FPS)`);
            },
        });

        this.world = new WorldManager(this.engine);
        this.hangar = new HangarShowcase(this.engine.scene, this.engine.camera, this.canvas);
        this.combat = new CombatManager(this.engine, this.world, this.audio);

        const savedClass = parseInt(localStorage.getItem('aether_class') || '6', 10) || 6;
        this.difficultyClass = [5, 6, 7, 8].includes(savedClass) ? savedClass : 6;
        this.mathSession = new MathSession(this.difficultyClass);

        this.state = FSM.MENU;
        this.prevActiveState = FSM.FLYING;

        this.pilotName = localStorage.getItem('aether_pilot') || '';
        this.selectedShipId = localStorage.getItem('aether_ship') || 'valkyrie';
        if (!SHIPS[this.selectedShipId]) this.selectedShipId = 'valkyrie';
        this.liveryIdx = parseInt(localStorage.getItem('aether_livery') || '0', 10) || 0;
        this.thrusterIdx = parseInt(localStorage.getItem('aether_thruster') || '0', 10) || 0;
        this.showFps = localStorage.getItem('aether_show_fps') === '1';

        const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
        const savedAutoFire = localStorage.getItem('aether_autofire');
        this.autoFire = savedAutoFire !== null ? savedAutoFire === '1' : isTouch;
        this.isTouchDevice = isTouch;

        this.adminPin = '';
        this.organizerUnlocked = false;
        this.leaderboardMaximized = false;

        this.input = {
            keys: new Set(),
            mouseFire: false,
            touchFire: false,
            touchBoost: false,
            touchX: 0,
            touchY: 0,
            moveX: 0,
            moveY: 0,
            fire: false,
            autoFire: this.autoFire,
            boost: false,
        };
        this._lastTapLeft = 0;
        this._lastTapRight = 0;
        this._toastTimeout = null;
        this._launchTimer = 0;
        this._mathSlowTimer = 0;
        this._mathResumeTimer = null;
        this._activeQuestion = null;
        this._mathCountdown = 15.0;
        this._mathAnswered = false;
        this._shadersWarmed = false;

        this._menuS = 0;
        this._menuLookPt = new THREE.Vector3();
        this._menuFrame = {
            pos: new THREE.Vector3(),
            tangent: new THREE.Vector3(),
            right: new THREE.Vector3(),
            up: new THREE.Vector3(),
            curvature: 0,
            slope: 0,
            bankAngle: 0,
            s: 0,
        };
        this._camFrame = {
            pos: new THREE.Vector3(),
            tangent: new THREE.Vector3(),
            right: new THREE.Vector3(),
            up: new THREE.Vector3(),
            curvature: 0,
            slope: 0,
            bankAngle: 0,
            s: 0,
        };

        this.shipState = null;
        this.contrails = null;
        this.radarCtx = document.getElementById('threatRadar').getContext('2d');

        this._rebuildPlayerShip();
        this._bindCombatCallbacks();
        this._bindUI();
        this._bindInputs();
        this._initHangarUI();
        this._syncClassUI();
        this._syncSettingsUI();
        this._connectSSE();
        this._flushOfflineQueue();

        window.addEventListener('online', () => this._flushOfflineQueue());
        window.addEventListener('resize', () => this._syncTouchControlsVisibility());

        if (this.pilotName) {
            document.getElementById('pilotNameInput').value = this.pilotName;
        }
        this._enterState(FSM.MENU);

        this._lastFrameMs = performance.now();
        requestAnimationFrame((t) => this._loop(t));
    }

    _rebuildPlayerShip() {
        if (this.shipState) {
            this.engine.scene.remove(this.shipState.root);
        }
        if (this.contrails) {
            for (const r of this.contrails.ribbons) {
                this.engine.scene.remove(r.mesh);
            }
        }
        this.shipState = buildStarfighter(
            this.selectedShipId,
            this.liveryIdx,
            this.thrusterIdx,
            this.engine.assets.hull
        );
        this.engine.scene.add(this.shipState.root);
        this.contrails = new WingtipContrails(this.engine.scene, this.shipState.spec.wingtips);
        const thr = THRUSTER_COLORS[this.thrusterIdx % THRUSTER_COLORS.length];
        this.contrails.setColor(thr.glow);
        this.contrails.hide();
        this._syncMenuHeroJet();
    }

    _syncMenuHeroJet() {
        const spec = SHIPS[this.selectedShipId];
        const img = document.getElementById('menuHeroJetImg');
        const name = document.getElementById('menuHeroJetName');
        const role = document.getElementById('menuHeroJetRole');
        if (img && spec.thumb) img.src = spec.thumb;
        if (name) name.textContent = spec.name;
        if (role) role.textContent = spec.role;
    }

    _syncClassUI() {
        document.querySelectorAll('.class-btn').forEach((b) => {
            b.classList.toggle('active', Number(b.dataset.class) === this.difficultyClass);
        });
    }

    _bindCombatCallbacks() {
        this.combat.callbacks.onToast = (msg) => this.showToast(msg);
        this.combat.callbacks.onBossWarning = () => {
            this._enterState(FSM.BOSS_WARNING);
        };
        this.combat.callbacks.onBossSpawn = () => {
            this._enterState(FSM.BOSS_FIGHT);
            this.showToast('LEVIATHAN SKY-CARRIER ENGAGED!');
        };
        this.combat.callbacks.onBossDefeated = (bonus) => {
            this._enterState(FSM.BOSS_SLOWMO);
            this.showToast(`BOSS DESTROYED +${bonus.toLocaleString()}!`);
        };
        this.combat.callbacks.onZoneChange = (zone) => {
            const zDef = ZONE_DEFS[(zone - 1) % 3];
            this._enterState(FSM.FLYING);
            this.showToast(`ENTERING ${zDef.name}!`);
        };
        this.combat.callbacks.onMathGateEntered = () => {
            this._beginMathGateSequence();
        };
        this.combat.callbacks.onGameOver = () => {
            this._handleGameOver();
        };
    }

    showToast(msg) {
        const el = document.getElementById('hudToast');
        el.textContent = msg;
        el.classList.remove('hidden');
        clearTimeout(this._toastTimeout);
        this._toastTimeout = setTimeout(() => {
            el.classList.add('hidden');
        }, 2300);
    }

    _syncTouchControlsVisibility() {
        const touch = document.getElementById('touchControls');
        if (!touch) return;
        const inFlight =
            this.state === FSM.LAUNCH_INTRO ||
            this.state === FSM.FLYING ||
            this.state === FSM.BOSS_WARNING ||
            this.state === FSM.BOSS_FIGHT ||
            this.state === FSM.BOSS_SLOWMO;
        const showTouch = inFlight && (this.isTouchDevice || window.innerWidth <= 900);
        touch.classList.toggle('hidden', !showTouch);
    }

    _enterState(next) {
        this.state = next;

        const menu = document.getElementById('screenMenu');
        const hangar = document.getElementById('screenHangar');
        const hud = document.getElementById('hudRoot');
        const reticle = document.getElementById('reticleLayer');
        const pause = document.getElementById('screenPause');
        const mathModal = document.getElementById('mathGateModal');
        const go = document.getElementById('screenGameOver');
        const bossWarn = document.getElementById('bossWarningBanner');
        const bossWrap = document.getElementById('bossHealthWrap');

        menu.classList.toggle('hidden', next !== FSM.MENU);
        hangar.classList.toggle('hidden', next !== FSM.HANGAR);
        pause.classList.toggle('hidden', next !== FSM.PAUSED);
        mathModal.classList.toggle('hidden', next !== FSM.MATH_MODAL);
        go.classList.toggle('hidden', next !== FSM.GAME_OVER);

        const inFlight =
            next === FSM.LAUNCH_INTRO ||
            next === FSM.FLYING ||
            next === FSM.BOSS_WARNING ||
            next === FSM.BOSS_FIGHT ||
            next === FSM.BOSS_SLOWMO ||
            next === FSM.MATH_SLOW_ENTRY ||
            next === FSM.MATH_MODAL ||
            next === FSM.PAUSED;

        hud.classList.toggle('hidden', !inFlight);
        reticle.classList.toggle(
            'hidden',
            !inFlight || next === FSM.PAUSED || next === FSM.LAUNCH_INTRO || next === FSM.MATH_MODAL
        );
        this._syncTouchControlsVisibility();

        bossWarn.classList.toggle('hidden', next !== FSM.BOSS_WARNING);
        bossWrap.classList.toggle('hidden', next !== FSM.BOSS_FIGHT && next !== FSM.BOSS_SLOWMO);

        this.hangar.setVisible(next === FSM.HANGAR);
        this.shipState.root.visible = next !== FSM.MENU && next !== FSM.GAME_OVER;

        this.audio.setDucked(next === FSM.MATH_SLOW_ENTRY || next === FSM.MATH_MODAL);

        if (next === FSM.MENU || next === FSM.HANGAR || next === FSM.GAME_OVER) {
            this.audio.setMusicMode('menu');
            this.audio.updateTurbine(false, 0, false, 1.0);
            this.contrails.hide();
        } else if (next === FSM.FLYING || next === FSM.LAUNCH_INTRO) {
            this.audio.setMusicMode('flight');
        } else if (next === FSM.BOSS_WARNING || next === FSM.BOSS_FIGHT) {
            this.audio.setMusicMode('boss');
        }
    }

    _beginMathGateSequence() {
        if (this.state === FSM.MATH_SLOW_ENTRY || this.state === FSM.MATH_MODAL) return;
        this.prevActiveState = this.state === FSM.BOSS_FIGHT ? FSM.BOSS_FIGHT : FSM.FLYING;
        this._mathSlowTimer = 0.4;
        this.audio.playPickup();
        this._enterState(FSM.MATH_SLOW_ENTRY);
    }

    _openMathModal() {
        this._activeQuestion = this.mathSession.nextQuestion();
        this._mathCountdown = 15.0;
        this._mathAnswered = false;

        document.getElementById('mathClassBadge').textContent = `TACTICAL OVERRIDE CODE — CLASS ${this._activeQuestion.cls}`;
        document.getElementById('mathTopicBadge').textContent = this._activeQuestion.topic.toUpperCase();
        document.getElementById('mathPrompt').textContent = this._activeQuestion.prompt;
        document.getElementById('mathTimerText').textContent = '15.0s';
        document.getElementById('mathTimerBar').style.width = '100%';
        document.getElementById('mathFeedback').classList.add('hidden');

        const grid = document.getElementById('mathOptionsGrid');
        grid.innerHTML = '';
        const letters = ['A', 'B', 'C', 'D'];
        this._activeQuestion.options.forEach((optText, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'math-opt-btn';
            btn.dataset.idx = String(idx);
            btn.innerHTML = `<span class="math-opt-key">${idx + 1}</span><span><strong>${letters[idx]}:</strong> ${optText}</span>`;
            btn.addEventListener('click', () => this._submitMathAnswer(idx));
            grid.appendChild(btn);
        });

        this._enterState(FSM.MATH_MODAL);
    }

    _submitMathAnswer(chosenIdx) {
        if (this._mathAnswered || this.state !== FSM.MATH_MODAL || !this._activeQuestion) return;
        this._mathAnswered = true;
        const q = this._activeQuestion;
        const isCorrect = chosenIdx === q.answerIndex;

        const buttons = document.querySelectorAll('#mathOptionsGrid .math-opt-btn');
        buttons.forEach((b, idx) => {
            b.disabled = true;
            if (idx === q.answerIndex) b.classList.add('is-correct');
            else if (idx === chosenIdx && !isCorrect) b.classList.add('is-wrong');
        });

        const fb = document.getElementById('mathFeedback');
        const title = document.getElementById('mathFeedbackTitle');
        const exp = document.getElementById('mathExplanation');
        fb.classList.remove('hidden', 'ok', 'bad');

        const res = this.mathSession.recordResult(isCorrect, this._mathCountdown);
        if (isCorrect) {
            this.combat.addMathPoints(res.pointsAwarded);
            this.combat.applyMathOverdriveReward();
            this.audio.playMathSuccess();
            fb.classList.add('ok');
            title.textContent = `✓ OVERRIDE VERIFIED (+${res.pointsAwarded} MATH PTS) — SUPERSONIC OVERDRIVE ENGAGED!`;
            exp.textContent = q.explanation;
        } else {
            this.audio.playMathWrong();
            fb.classList.add('bad');
            title.textContent = chosenIdx < 0 ? `⏱ OVERRIDE TIMED OUT — Correct: ${q.answerText}` : `✕ INCORRECT — Correct: ${q.answerText}`;
            exp.textContent = q.explanation;
        }

        clearTimeout(this._mathResumeTimer);
        this._mathResumeTimer = setTimeout(() => {
            if (this.state === FSM.MATH_MODAL) {
                this._enterState(this.prevActiveState || FSM.FLYING);
                if (isCorrect) {
                    this.showToast(`SUPERSONIC MATH OVERDRIVE! +${res.pointsAwarded} PTS`);
                }
            }
        }, isCorrect ? 1200 : 2300);
    }

    async _ensurePilotRegistered() {
        const input = document.getElementById('pilotNameInput');
        const errEl = document.getElementById('pilotNameError');
        const raw = (input.value || this.pilotName || 'ACE-1').trim();
        errEl.textContent = '';

        try {
            const res = await fetch('/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: raw, ship: this.selectedShipId }),
            });
            const data = await res.json();
            if (!res.ok || !data.ok) {
                errEl.textContent = data.error || 'Please enter a valid callsign (2–18 chars).';
                return false;
            }
            this.pilotName = data.player.username;
            input.value = this.pilotName;
            localStorage.setItem('aether_pilot', this.pilotName);
            document.getElementById('hangarPilotBadge').textContent = `PILOT: ${this.pilotName.toUpperCase()}`;
            if (data.leaderboard) this._renderLeaderboard(data.leaderboard);
            return true;
        } catch {
            if (raw.length >= 2 && raw.length <= 18) {
                this.pilotName = raw;
                localStorage.setItem('aether_pilot', this.pilotName);
                document.getElementById('hangarPilotBadge').textContent = `PILOT: ${this.pilotName.toUpperCase()}`;
                return true;
            }
            errEl.textContent = 'Callsign must be 2–18 characters.';
            return false;
        }
    }

    async _startMission() {
        this.audio.unlock();
        clearTimeout(this._mathResumeTimer);
        const ok = await this._ensurePilotRegistered();
        if (!ok) return;

        if (!this._shadersWarmed) {
            const warm = document.getElementById('warmupOverlay');
            const fill = document.getElementById('warmupFill');
            warm.classList.remove('hidden');
            await this.engine.warmupShaders((pct) => {
                fill.style.width = `${Math.round(pct * 100)}%`;
            });
            warm.classList.add('hidden');
            this._shadersWarmed = true;
        }

        this.mathSession.setClass(this.difficultyClass);
        this.mathSession.resetStats();
        this.combat.resetRun(SHIPS[this.selectedShipId]);
        this.world.sampleFrame(0, this._camFrame);
        this.shipState.root.position.copy(this._camFrame.pos);
        this.world.orientMeshAlongSpline(this.shipState.root, this._camFrame);
        this.contrails.reset(this.shipState.root);
        this._launchTimer = 0.95;
        this._enterState(FSM.LAUNCH_INTRO);
        this.showToast(`SCRAMBLE! ${SHIPS[this.selectedShipId].name} AIRBORNE`);
    }

    async _handleGameOver() {
        clearTimeout(this._mathResumeTimer);
        this._enterState(FSM.GAME_OVER);
        const s = this.combat.stats;
        const accuracy = s.shotsFired > 0 ? Math.min(100, (s.shotsHit / s.shotsFired) * 100) : 0;
        const mathAcc = this.mathSession.getAccuracyPct();

        document.getElementById('goPilotName').textContent = `${this.pilotName || 'PILOT'} · ${SHIPS[this.selectedShipId].name} · Class ${this.difficultyClass}`;
        document.getElementById('goScore').textContent = s.score.toLocaleString();
        document.getElementById('goMathPts').textContent = s.mathPoints.toLocaleString();
        document.getElementById('goCombatPts').textContent = s.combatPoints.toLocaleString();
        document.getElementById('goBonusPts').textContent = s.bonusPoints.toLocaleString();
        document.getElementById('goMathAcc').textContent = `${mathAcc.toFixed(1)}%`;
        document.getElementById('goZoneBoss').textContent = `Z${s.zone} / ${s.bossesDefeated}`;

        const payload = {
            username: this.pilotName || 'ACE-1',
            score: s.score,
            math_points: s.mathPoints,
            combat_points: s.combatPoints,
            bonus_points: s.bonusPoints,
            math_accuracy: mathAcc,
            difficulty_class: this.difficultyClass,
            zone: s.zone,
            bosses_defeated: s.bossesDefeated,
            peak_combo: s.peakCombo,
            accuracy: Number(accuracy.toFixed(1)),
            ship: this.selectedShipId,
            duration_sec: Number(s.durationSec.toFixed(1)),
        };

        const noteEl = document.getElementById('goSyncNote');
        const rankEl = document.getElementById('goRankBadge');

        try {
            const res = await fetch('/api/scores', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (res.ok && data.ok) {
                rankEl.textContent = `RANK #${data.rank}`;
                noteEl.textContent = data.is_new_leader
                    ? '🏆 NEW #1 SQUADRON LEADER!'
                    : data.is_new_best
                    ? '★ NEW PERSONAL RECORD SYNCED!'
                    : '✓ Telemetry synced to live leaderboard';
                if (data.leaderboard) this._renderLeaderboard(data.leaderboard);
                return;
            }
        } catch {
            // Queue offline
        }
        this._queueOfflineScore(payload);
        rankEl.textContent = 'QUEUED';
        noteEl.textContent = 'Offline mode: score queued and will auto-sync when online.';
    }

    _queueOfflineScore(payload) {
        const list = this._readOfflineQueue();
        list.push(payload);
        localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(list.slice(-15)));
        this._updateQueueStatus();
    }

    _readOfflineQueue() {
        try {
            return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
        } catch {
            return [];
        }
    }

    _updateQueueStatus() {
        const q = this._readOfflineQueue();
        const el = document.getElementById('offlineQueueStatus');
        if (el) {
            el.textContent = q.length > 0 ? `${q.length} offline score(s) queued for sync` : '';
        }
    }

    async _flushOfflineQueue() {
        const q = this._readOfflineQueue();
        this._updateQueueStatus();
        if (q.length === 0) return;
        const remaining = [];
        for (const item of q) {
            try {
                const res = await fetch('/api/scores', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(item),
                });
                if (!res.ok) remaining.push(item);
            } catch {
                remaining.push(item);
            }
        }
        localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
        this._updateQueueStatus();
        if (remaining.length < q.length) {
            this.fetchLeaderboard();
        }
    }

    _toggleMaximizeLeaderboard(forceState = null) {
        const panel = document.getElementById('leaderboardPanel');
        const btn = document.getElementById('btnMaximizeBoard');
        const next = forceState !== null ? forceState : !this.leaderboardMaximized;
        this.leaderboardMaximized = next;

        if (next) {
            document.getElementById('screenMenu').classList.remove('hidden');
            panel.classList.add('is-maximized');
            document.body.classList.add('leaderboard-solo');
            btn.textContent = '✕ MINIMIZE';
        } else {
            panel.classList.remove('is-maximized');
            document.body.classList.remove('leaderboard-solo');
            btn.textContent = '⛶ MAXIMIZE';
            if (this.state !== FSM.MENU) {
                document.getElementById('screenMenu').classList.add('hidden');
            }
        }
    }

    _initHangarUI() {
        const shipList = document.getElementById('shipCardsList');
        shipList.innerHTML = '';
        for (const ship of Object.values(SHIPS)) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `ship-card ${ship.id === this.selectedShipId ? 'active' : ''}`;
            btn.dataset.shipId = ship.id;
            btn.innerHTML = `
                <img class="ship-card-thumb" src="${ship.thumb}" alt="${ship.name}" />
                <div>
                    <div class="ship-card-name">${ship.name}</div>
                    <div class="ship-card-role">${ship.role}</div>
                </div>
            `;
            btn.addEventListener('click', () => {
                this.audio.unlock();
                this.selectedShipId = ship.id;
                localStorage.setItem('aether_ship', ship.id);
                this._rebuildPlayerShip();
                this._refreshHangarSelection();
            });
            shipList.appendChild(btn);
        }

        const livWrap = document.getElementById('liverySwatches');
        livWrap.innerHTML = '';
        PAINT_LIVERIES.forEach((liv, idx) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `swatch-btn ${idx === this.liveryIdx ? 'active' : ''}`;
            b.title = liv.name;
            b.style.background = `#${liv.primary.toString(16).padStart(6, '0')}`;
            b.addEventListener('click', () => {
                this.liveryIdx = idx;
                localStorage.setItem('aether_livery', String(idx));
                this.shipState.setLivery(idx);
                this._refreshHangarSelection();
            });
            livWrap.appendChild(b);
        });

        const thrWrap = document.getElementById('thrusterSwatches');
        thrWrap.innerHTML = '';
        THRUSTER_COLORS.forEach((thr, idx) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `swatch-btn ${idx === this.thrusterIdx ? 'active' : ''}`;
            b.title = thr.name;
            b.style.background = thr.css;
            b.addEventListener('click', () => {
                this.thrusterIdx = idx;
                localStorage.setItem('aether_thruster', String(idx));
                this.shipState.setThrusterColor(idx);
                this.contrails.setColor(thr.glow);
                this._refreshHangarSelection();
            });
            thrWrap.appendChild(b);
        });

        this._refreshHangarSelection();
    }

    _refreshHangarSelection() {
        const spec = SHIPS[this.selectedShipId];
        document.querySelectorAll('.ship-card').forEach((c) => {
            c.classList.toggle('active', c.dataset.shipId === this.selectedShipId);
        });
        document.querySelectorAll('#liverySwatches .swatch-btn').forEach((b, i) => {
            b.classList.toggle('active', i === this.liveryIdx);
        });
        document.querySelectorAll('#thrusterSwatches .swatch-btn').forEach((b, i) => {
            b.classList.toggle('active', i === this.thrusterIdx);
        });

        document.getElementById('shipDescText').textContent = spec.description;
        document.getElementById('statSpeed').style.width = `${spec.stats.speed}%`;
        document.getElementById('statSpeedVal').textContent = spec.stats.speed;
        document.getElementById('statFirepower').style.width = `${spec.stats.firepower}%`;
        document.getElementById('statFirepowerVal').textContent = spec.stats.firepower;
        document.getElementById('statHull').style.width = `${spec.stats.hull}%`;
        document.getElementById('statHullVal').textContent = spec.stats.hull;
        document.getElementById('statAgility').style.width = `${spec.stats.agility}%`;
        document.getElementById('statAgilityVal').textContent = spec.stats.agility;
    }

    _bindUI() {
        const unlock = () => this.audio.unlock();

        document.querySelectorAll('.class-btn').forEach((b) => {
            b.addEventListener('click', () => {
                this.difficultyClass = Number(b.dataset.class);
                localStorage.setItem('aether_class', String(this.difficultyClass));
                this.mathSession.setClass(this.difficultyClass);
                this._syncClassUI();
            });
        });

        document.getElementById('btnEnterHangar').addEventListener('click', async () => {
            unlock();
            if (await this._ensurePilotRegistered()) {
                this._enterState(FSM.HANGAR);
            }
        });
        document.getElementById('btnQuickLaunch').addEventListener('click', () => this._startMission());
        document.getElementById('btnHangarBack').addEventListener('click', () => this._enterState(FSM.MENU));
        document.getElementById('btnLaunchMission').addEventListener('click', () => this._startMission());

        const openSettings = () => {
            unlock();
            document.getElementById('settingsModal').classList.remove('hidden');
        };
        document.getElementById('btnOpenSettings').addEventListener('click', openSettings);
        document.getElementById('btnHangarSettings').addEventListener('click', openSettings);
        document.getElementById('btnHudSettings').addEventListener('click', () => {
            if (this.state !== FSM.PAUSED && this.state !== FSM.MATH_MODAL) {
                this.prevActiveState = this.state;
                this._enterState(FSM.PAUSED);
            }
            openSettings();
        });
        document.getElementById('btnPauseSettings').addEventListener('click', openSettings);
        document.getElementById('btnCloseSettings').addEventListener('click', () => {
            document.getElementById('settingsModal').classList.add('hidden');
        });

        document.querySelectorAll('.preset-btn').forEach((b) => {
            b.addEventListener('click', () => {
                this.engine.applyPreset(b.dataset.preset);
                this._syncSettingsUI();
            });
        });

        document.getElementById('btnToggleFps').addEventListener('click', () => {
            this.showFps = !this.showFps;
            localStorage.setItem('aether_show_fps', this.showFps ? '1' : '0');
            this._syncSettingsUI();
        });

        const toggleAutoFire = () => {
            this.autoFire = !this.autoFire;
            this.input.autoFire = this.autoFire;
            localStorage.setItem('aether_autofire', this.autoFire ? '1' : '0');
            this._syncSettingsUI();
        };
        document.getElementById('btnToggleAutoFireSetting').addEventListener('click', toggleAutoFire);
        document.getElementById('btnHudAutoFire').addEventListener('click', toggleAutoFire);

        document.getElementById('btnMuteAudio').addEventListener('click', () => {
            unlock();
            this.audio.toggleMute();
            this._syncSettingsUI();
        });

        document.getElementById('volMaster').addEventListener('input', (e) => {
            unlock();
            this.audio.setMasterVolume(Number(e.target.value) / 100);
            this._syncSettingsUI();
        });
        document.getElementById('volMusic').addEventListener('input', (e) => {
            unlock();
            this.audio.setMusicVolume(Number(e.target.value) / 100);
            this._syncSettingsUI();
        });
        document.getElementById('volSfx').addEventListener('input', (e) => {
            unlock();
            this.audio.setSfxVolume(Number(e.target.value) / 100);
            this._syncSettingsUI();
        });

        document.getElementById('btnHudCamera').addEventListener('click', () => {
            const cam = this.engine.cycleCameraMode();
            this.showToast(`CAMERA: ${cam.toUpperCase()}`);
        });
        document.getElementById('btnHudPause').addEventListener('click', () => this._togglePause());
        document.getElementById('btnResumeFlight').addEventListener('click', () => this._togglePause());
        document.getElementById('btnPauseRestart').addEventListener('click', () => this._startMission());
        document.getElementById('btnPauseHangar').addEventListener('click', () => this._enterState(FSM.HANGAR));
        document.getElementById('btnPauseMenu').addEventListener('click', () => this._enterState(FSM.MENU));

        document.getElementById('btnPlayAgain').addEventListener('click', () => this._startMission());
        document.getElementById('btnGoHangar').addEventListener('click', () => this._enterState(FSM.HANGAR));
        document.getElementById('btnNextPlayer').addEventListener('click', () => {
            this.pilotName = '';
            localStorage.removeItem('aether_pilot');
            document.getElementById('pilotNameInput').value = '';
            this._enterState(FSM.MENU);
            document.getElementById('pilotNameInput').focus();
        });
        document.getElementById('btnGoLeaderboard').addEventListener('click', () => {
            this._toggleMaximizeLeaderboard(true);
        });

        document.getElementById('btnMaximizeBoard').addEventListener('click', () => {
            this._toggleMaximizeLeaderboard();
        });
        document.getElementById('btnRefreshBoard').addEventListener('click', () => this.fetchLeaderboard());

        document.getElementById('btnToggleOrganizer').addEventListener('click', () => {
            if (this.organizerUnlocked) {
                this._setOrganizerUnlocked(false);
            } else {
                document.getElementById('organizerPinError').textContent = '';
                document.getElementById('organizerPinInput').value = '';
                document.getElementById('organizerModal').classList.remove('hidden');
                document.getElementById('organizerPinInput').focus();
            }
        });
        document.getElementById('btnCloseOrganizerModal').addEventListener('click', () => {
            document.getElementById('organizerModal').classList.add('hidden');
        });
        document.getElementById('btnLockOrganizer').addEventListener('click', () => this._setOrganizerUnlocked(false));

        document.getElementById('btnSubmitPin').addEventListener('click', async () => {
            const pin = document.getElementById('organizerPinInput').value.trim();
            const errEl = document.getElementById('organizerPinError');
            errEl.textContent = '';
            try {
                const res = await fetch('/api/admin/verify', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ pin }),
                });
                if (!res.ok) {
                    errEl.textContent = 'Incorrect Organizer PIN.';
                    return;
                }
                this.adminPin = pin;
                this._setOrganizerUnlocked(true);
                document.getElementById('organizerModal').classList.add('hidden');
            } catch {
                errEl.textContent = 'Unable to reach server.';
            }
        });

        document.getElementById('btnExportCsv').addEventListener('click', () => {
            if (!this.adminPin) return;
            window.open(`/api/export.csv?pin=${encodeURIComponent(this.adminPin)}`, '_blank');
        });

        document.getElementById('btnResetEvent').addEventListener('click', async () => {
            if (!this.adminPin) return;
            const res = await fetch('/api/admin/reset-event', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-Admin-Pin': this.adminPin },
                body: JSON.stringify({ pin: this.adminPin }),
            });
            if (res.ok) {
                const data = await res.json();
                this._renderLeaderboard(data.leaderboard || []);
                this.showToast(`EVENT ARCHIVED (${data.backup_file})`);
            }
        });
    }

    _setOrganizerUnlocked(unlocked) {
        this.organizerUnlocked = unlocked;
        if (!unlocked) this.adminPin = '';
        document.getElementById('organizerToolbar').classList.toggle('hidden', !unlocked);
        document.querySelectorAll('.org-col').forEach((el) => el.classList.toggle('hidden', !unlocked));
        document.getElementById('btnToggleOrganizer').textContent = unlocked ? '🔓 Organizer ON' : '⚙ Organizer';
        this.fetchLeaderboard();
    }

    _syncSettingsUI() {
        document.querySelectorAll('.preset-btn').forEach((b) => {
            b.classList.toggle('active', b.dataset.preset === this.engine.presetKey);
        });
        document.getElementById('btnToggleFps').textContent = `FPS Counter: ${this.showFps ? 'ON' : 'OFF'}`;
        document.getElementById('hudFps').classList.toggle('hidden', !this.showFps);

        document.getElementById('btnToggleAutoFireSetting').textContent = `Auto-Fire: ${this.autoFire ? 'ON' : 'OFF'}`;
        document.getElementById('btnHudAutoFire').textContent = `Auto-Fire: ${this.autoFire ? 'ON' : 'OFF'}`;

        document.getElementById('btnMuteAudio').textContent = this.audio.muted ? 'Audio: MUTED' : 'Audio: ON';
        document.getElementById('volMaster').value = Math.round(this.audio.masterVol * 100);
        document.getElementById('volMusic').value = Math.round(this.audio.musicVol * 100);
        document.getElementById('volSfx').value = Math.round(this.audio.sfxVol * 100);
        document.getElementById('volMasterLabel').textContent = `${Math.round(this.audio.masterVol * 100)}%`;
        document.getElementById('volMusicLabel').textContent = `${Math.round(this.audio.musicVol * 100)}%`;
        document.getElementById('volSfxLabel').textContent = `${Math.round(this.audio.sfxVol * 100)}%`;
    }

    _togglePause() {
        if (this.state === FSM.PAUSED) {
            this._enterState(this.prevActiveState || FSM.FLYING);
        } else if (
            this.state === FSM.FLYING ||
            this.state === FSM.BOSS_WARNING ||
            this.state === FSM.BOSS_FIGHT ||
            this.state === FSM.BOSS_SLOWMO
        ) {
            this.prevActiveState = this.state;
            this._enterState(FSM.PAUSED);
        }
    }

    _bindInputs() {
        window.addEventListener('keydown', (e) => {
            this.audio.unlock();
            const code = e.code;

            if (this.state === FSM.MATH_MODAL && !this._mathAnswered) {
                if (code === 'Digit1' || code === 'Numpad1') { this._submitMathAnswer(0); return; }
                if (code === 'Digit2' || code === 'Numpad2') { this._submitMathAnswer(1); return; }
                if (code === 'Digit3' || code === 'Numpad3') { this._submitMathAnswer(2); return; }
                if (code === 'Digit4' || code === 'Numpad4') { this._submitMathAnswer(3); return; }
            }

            if (code === 'Escape') {
                if (this.leaderboardMaximized) {
                    this._toggleMaximizeLeaderboard(false);
                    return;
                }
                const settingsModal = document.getElementById('settingsModal');
                if (!settingsModal.classList.contains('hidden')) {
                    settingsModal.classList.add('hidden');
                    return;
                }
                this._togglePause();
                return;
            }

            if (document.activeElement && document.activeElement.tagName === 'INPUT') {
                if (code === 'Enter' && document.activeElement.id === 'pilotNameInput') {
                    this._startMission();
                }
                return;
            }

            const inCombat =
                this.state === FSM.FLYING ||
                this.state === FSM.BOSS_WARNING ||
                this.state === FSM.BOSS_FIGHT;

            if (!this.input.keys.has(code) && inCombat) {
                const now = performance.now();
                if (code === 'KeyA' || code === 'ArrowLeft') {
                    if (now - this._lastTapLeft < 250) this.combat.triggerBarrelRoll(1);
                    this._lastTapLeft = now;
                }
                if (code === 'KeyD' || code === 'ArrowRight') {
                    if (now - this._lastTapRight < 250) this.combat.triggerBarrelRoll(-1);
                    this._lastTapRight = now;
                }
                if (code === 'KeyQ') this.combat.triggerBarrelRoll(1);
                if (code === 'KeyE') this.combat.triggerBarrelRoll(-1);
                if (code === 'KeyF') this.combat.fireMissiles();
                if (code === 'KeyC') {
                    const cam = this.engine.cycleCameraMode();
                    this.showToast(`CAMERA: ${cam.toUpperCase()}`);
                }
            }

            this.input.keys.add(code);
            if (inCombat && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
                e.preventDefault();
            }
        });

        window.addEventListener('keyup', (e) => {
            this.input.keys.delete(e.code);
        });

        this.canvas.addEventListener('mousedown', (e) => {
            this.audio.unlock();
            if (this.state !== FSM.FLYING && this.state !== FSM.BOSS_WARNING && this.state !== FSM.BOSS_FIGHT) {
                return;
            }
            if (e.button === 0) this.input.mouseFire = true;
            if (e.button === 2) this.combat.fireMissiles();
        });
        window.addEventListener('mouseup', (e) => {
            if (e.button === 0) this.input.mouseFire = false;
        });
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

        const stickBase = document.getElementById('touchStickBase');
        const stickKnob = document.getElementById('touchStickKnob');
        let stickPointerId = null;

        const updateStick = (clientX, clientY) => {
            const rect = stickBase.getBoundingClientRect();
            const cx = rect.left + rect.width * 0.5;
            const cy = rect.top + rect.height * 0.5;
            const maxR = rect.width * 0.42;
            let dx = clientX - cx;
            let dy = clientY - cy;
            const dist = Math.hypot(dx, dy);
            if (dist > maxR) {
                dx = (dx / dist) * maxR;
                dy = (dy / dist) * maxR;
            }
            stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
            this.input.touchX = dx / maxR;
            this.input.touchY = -dy / maxR;
        };

        stickBase.addEventListener('pointerdown', (e) => {
            this.audio.unlock();
            stickPointerId = e.pointerId;
            stickBase.setPointerCapture(e.pointerId);
            updateStick(e.clientX, e.clientY);
        });
        stickBase.addEventListener('pointermove', (e) => {
            if (e.pointerId === stickPointerId) updateStick(e.clientX, e.clientY);
        });
        const releaseStick = (e) => {
            if (e.pointerId === stickPointerId) {
                stickPointerId = null;
                stickKnob.style.transform = 'translate(0px, 0px)';
                this.input.touchX = 0;
                this.input.touchY = 0;
            }
        };
        stickBase.addEventListener('pointerup', releaseStick);
        stickBase.addEventListener('pointercancel', releaseStick);

        const bindHold = (id, onDown, onUp) => {
            const el = document.getElementById(id);
            el.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                this.audio.unlock();
                onDown();
            });
            el.addEventListener('pointerup', onUp);
            el.addEventListener('pointercancel', onUp);
        };
        bindHold('touchBtnFire', () => { this.input.touchFire = true; }, () => { this.input.touchFire = false; });
        bindHold('touchBtnBoost', () => { this.input.touchBoost = true; }, () => { this.input.touchBoost = false; });
        document.getElementById('touchBtnRoll').addEventListener('pointerdown', (e) => {
            e.preventDefault();
            this.audio.unlock();
            this.combat.triggerBarrelRoll(this.input.moveX >= 0 ? -1 : 1);
        });
        document.getElementById('touchBtnMissile').addEventListener('pointerdown', (e) => {
            e.preventDefault();
            this.audio.unlock();
            this.combat.fireMissiles();
        });
    }

    async fetchLeaderboard() {
        try {
            const res = await fetch('/api/leaderboard');
            if (!res.ok) return;
            const data = await res.json();
            this._renderLeaderboard(data.leaderboard || []);
        } catch {
            // Keep existing board
        }
    }

    _connectSSE() {
        this.fetchLeaderboard();
        const pill = document.getElementById('sseStatusPill');
        try {
            const sse = new EventSource('/api/stream');
            sse.addEventListener('leaderboard', (ev) => {
                pill.textContent = '● LIVE SYNC';
                pill.classList.remove('offline');
                try {
                    const data = JSON.parse(ev.data);
                    if (data.leaderboard) this._renderLeaderboard(data.leaderboard);
                } catch {}
            });
            sse.onerror = () => {
                pill.textContent = '↻ RECONNECTING';
                pill.classList.add('offline');
            };
        } catch {
            pill.textContent = 'OFFLINE';
            pill.classList.add('offline');
        }
    }

    _renderLeaderboard(rows) {
        const tbody = document.getElementById('leaderboardBody');
        if (!rows || rows.length === 0) {
            tbody.innerHTML = `<tr><td colspan="${this.organizerUnlocked ? 8 : 7}" class="lb-empty">No flights recorded yet — take the #1 Ace spot!</td></tr>`;
            return;
        }
        const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

        tbody.innerHTML = rows.map((p) => {
            const cls = p.rank <= 3 ? `lb-row-top${p.rank}` : '';
            const orgCell = this.organizerUnlocked
                ? `<td class="org-col"><button class="btn btn-sm btn-danger btn-del-pilot" data-pilot="${esc(p.username)}" type="button">Remove</button></td>`
                : `<td class="org-col hidden"></td>`;
            return `<tr class="${cls}">
                <td class="tabular">#${p.rank}</td>
                <td>${esc(p.username)}</td>
                <td class="tabular">${Number(p.best_score).toLocaleString()}</td>
                <td class="tabular" style="color:var(--cyan);">${Number(p.math_points || 0).toLocaleString()}</td>
                <td class="tabular">Z${p.highest_zone}</td>
                <td class="tabular">${p.bosses_defeated}</td>
                <td style="text-transform:uppercase;">${esc(p.preferred_ship)}</td>
                ${orgCell}
            </tr>`;
        }).join('');

        if (this.organizerUnlocked) {
            tbody.querySelectorAll('.btn-del-pilot').forEach((btn) => {
                btn.addEventListener('click', async () => {
                    const name = btn.dataset.pilot;
                    const res = await fetch(`/api/players/${encodeURIComponent(name)}`, {
                        method: 'DELETE',
                        headers: { 'X-Admin-Pin': this.adminPin },
                    });
                    if (res.ok) {
                        const data = await res.json();
                        this._renderLeaderboard(data.leaderboard || []);
                    }
                });
            });
        }
    }

    _pollFlightInput() {
        const k = this.input.keys;
        let mx = 0;
        let my = 0;
        if (k.has('KeyA') || k.has('ArrowLeft')) mx -= 1;
        if (k.has('KeyD') || k.has('ArrowRight')) mx += 1;
        if (k.has('KeyW') || k.has('ArrowUp')) my += 1;
        if (k.has('KeyS') || k.has('ArrowDown')) my -= 1;

        mx = Math.max(-1, Math.min(1, mx + this.input.touchX));
        my = Math.max(-1, Math.min(1, my + this.input.touchY));

        this.input.moveX = mx;
        this.input.moveY = my;
        this.input.fire = k.has('Space') || this.input.mouseFire || this.input.touchFire;
        this.input.autoFire = this.autoFire;
        this.input.boost = k.has('ShiftLeft') || k.has('ShiftRight') || this.input.touchBoost;
    }

    _drawThreatRadar() {
        const ctx = this.radarCtx;
        if (!ctx) return;
        const w = 82;
        const h = 82;
        const cx = w * 0.5;
        const cy = h * 0.5;
        const p = this.combat.player;

        ctx.clearRect(0, 0, w, h);

        // Radar rings & sweep cross
        ctx.strokeStyle = 'rgba(36, 232, 255, 0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.arc(cx, cy, 35, 0, Math.PI * 2);
        ctx.moveTo(cx, 3);
        ctx.lineTo(cx, h - 3);
        ctx.moveTo(3, cy);
        ctx.lineTo(w - 3, cy);
        ctx.stroke();

        // Player center chevron
        ctx.fillStyle = '#24e8ff';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 5);
        ctx.lineTo(cx + 4, cy + 4);
        ctx.lineTo(cx - 4, cy + 4);
        ctx.closePath();
        ctx.fill();

        const plot = (ds, lx, color, radius = 2.6) => {
            if (Math.abs(ds) > 300) return;
            const rx = cx + Math.max(-32, Math.min(32, (lx - p.x) * 1.15));
            const ry = cy - Math.max(-32, Math.min(32, (ds / 280) * 34));
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(rx, ry, radius, 0, Math.PI * 2);
            ctx.fill();
        };

        for (const r of this.world.rings) {
            if (!r.collected) plot(this.world.signedDeltaS(r.s, p.s), r.lx, '#1ef59c', 2.0);
        }
        for (const mg of this.world.mathGates) {
            if (!mg.triggered) plot(this.world.signedDeltaS(mg.s, p.s), mg.lx, '#ffbe3b', 3.4);
        }
        for (const e of this.combat.enemies) {
            if (!e.active) continue;
            plot(this.world.signedDeltaS(e.s, p.s), e.lx, e.type === 'gate' ? '#ff69b4' : '#ff3b5c', 2.4);
        }
        if (this.combat.bossState === 'active') {
            plot(this.world.signedDeltaS(this.combat.bossPos.s, p.s), this.combat.bossPos.lx, '#ff2a55', 4.5);
        }
    }

    _updateHud() {
        const p = this.combat.player;
        const s = this.combat.stats;
        const zDef = ZONE_DEFS[(s.zone - 1) % 3];

        document.getElementById('hudScore').textContent = s.score.toLocaleString();
        const comboEl = document.getElementById('hudCombo');
        comboEl.textContent = `×${s.combo.toFixed(2)}`;
        comboEl.classList.toggle('hot', s.combo >= 2.2);

        document.getElementById('hudMathStreak').textContent = `Σ STREAK ${this.mathSession.streak}`;
        document.getElementById('hudZone').textContent = `${zDef.shortName} · WAVE ${s.wave}`;

        // Curvature Turn Indicator
        const turnMsg = this.world.getUpcomingTurnWarning(p.s);
        const turnEl = document.getElementById('turnWarningPill');
        turnEl.classList.toggle('hidden', !turnMsg);
        if (turnMsg) turnEl.textContent = turnMsg;

        // Center Artificial Horizon Pitch Ladder
        const ladder = document.getElementById('pitchLadder');
        const bankDeg = ((-p.roll - this._camFrame.bankAngle) * 180) / Math.PI;
        const pitchPx = p.pitch * 45;
        ladder.style.transform = `translateY(${pitchPx.toFixed(1)}px) rotate(${bankDeg.toFixed(1)}deg)`;

        const hullPct = Math.max(0, Math.round((p.hp / p.maxHp) * 100));
        document.getElementById('hudHullText').textContent = `${hullPct}%`;
        document.getElementById('hudHullBar').style.width = `${hullPct}%`;

        const boostPct = Math.max(0, Math.round(p.boost));
        document.getElementById('hudBoostText').textContent = `${boostPct}%`;
        document.getElementById('hudBoostBar').style.width = `${boostPct}%`;

        document.getElementById('hudMach').textContent = `MACH ${p.mach.toFixed(2)}`;
        document.getElementById('hudMissiles').textContent = `MISSILES ${p.missiles} / ${p.maxMissiles}`;
        document.getElementById('hudFlareBadge').textContent = p.rolling ? 'FLARES DEPLOYED!' : 'FLARES READY [Q/E]';

        document.getElementById('hudShieldBadge').classList.toggle('hidden', p.shieldCharges <= 0);
        const odBadge = document.getElementById('hudOverdriveBadge');
        const activeTimer = p.supersonicMathTimer > 0 ? p.supersonicMathTimer : p.overdriveTimer;
        odBadge.classList.toggle('hidden', activeTimer <= 0);
        if (p.supersonicMathTimer > 0) {
            odBadge.textContent = `MATH OVERDRIVE ${Math.ceil(p.supersonicMathTimer)}s`;
        } else if (p.overdriveTimer > 0) {
            odBadge.textContent = `TRI-LASER ${Math.ceil(p.overdriveTimer)}s`;
        }

        if (this.showFps) {
            document.getElementById('hudFps').textContent = `${Math.round(this.engine.currentFps)} FPS`;
        }

        if (this.state === FSM.BOSS_FIGHT || this.state === FSM.BOSS_SLOWMO) {
            const pct = Math.max(0, Math.round((this.combat.bossHp / Math.max(1, this.combat.bossMaxHp)) * 100));
            document.getElementById('bossHpPct').textContent = `${pct}%`;
            document.getElementById('bossHpFill').style.width = `${pct}%`;
        }

        this._drawThreatRadar();

        const ret = this.combat.getReticleData(this.engine.camera, window.innerWidth, window.innerHeight);
        const crosshair = document.getElementById('aimCrosshair');
        crosshair.style.left = `${ret.aimX}px`;
        crosshair.style.top = `${ret.aimY}px`;
        crosshair.classList.toggle('is-locked', ret.hovered);

        const bracketsWrap = document.getElementById('lockBrackets');
        while (bracketsWrap.children.length < ret.brackets.length) {
            const div = document.createElement('div');
            div.className = 'lock-bracket';
            bracketsWrap.appendChild(div);
        }
        for (let i = 0; i < bracketsWrap.children.length; i++) {
            const el = bracketsWrap.children[i];
            if (i < ret.brackets.length) {
                el.style.display = 'block';
                el.style.left = `${ret.brackets[i].x}px`;
                el.style.top = `${ret.brackets[i].y}px`;
            } else {
                el.style.display = 'none';
            }
        }
    }

    _loop(nowMs) {
        const frameStart = performance.now();
        const rawDt = (nowMs - this._lastFrameMs) / 1000;
        this._lastFrameMs = nowMs;
        const dt = Math.min(rawDt, 0.05);
        const timeSec = nowMs / 1000;

        this.audio.update(dt);

        const activeCombat =
            this.state === FSM.FLYING ||
            this.state === FSM.BOSS_WARNING ||
            this.state === FSM.BOSS_FIGHT ||
            this.state === FSM.BOSS_SLOWMO;

        this.engine.trackAdaptiveFps(rawDt, activeCombat);

        if (this.state === FSM.MENU || this.state === FSM.GAME_OVER) {
            this._menuS = this.world.wrapS(this._menuS + dt * 42);
            this.world.sampleFrame(this._menuS, this._menuFrame);
            this.world.update(dt, timeSec, this._menuS, 42, true);
            this.engine.camera.position
                .copy(this._menuFrame.pos)
                .addScaledVector(this._menuFrame.up, 7.5)
                .addScaledVector(this._menuFrame.right, Math.sin(timeSec * 0.28) * 5);
            this._menuLookPt.copy(this._menuFrame.pos).addScaledVector(this._menuFrame.tangent, 110);
            this.engine.camera.up.set(0, 1, 0);
            this.engine.camera.lookAt(this._menuLookPt);
            this.engine.skyMesh.position.copy(this.engine.camera.position);
        } else if (this.state === FSM.HANGAR) {
            this.world.update(dt, timeSec, 0, 18, true);
            this.hangar.update(this.shipState.root, dt, timeSec);
            this.shipState.updateVisuals(timeSec, 0, 0, false, 0, 0, 0, 1.0);
        } else if (this.state === FSM.LAUNCH_INTRO) {
            this._launchTimer -= dt;
            const t = 1 - Math.max(0, this._launchTimer) / 0.95;
            this.combat.player.s = this.world.wrapS(this.combat.player.s + dt * 130);
            this.world.sampleFrame(this.combat.player.s, this._camFrame);
            this.shipState.root.position
                .copy(this._camFrame.pos)
                .addScaledVector(this._camFrame.up, -2 + t * 2);
            this.world.orientMeshAlongSpline(this.shipState.root, this._camFrame, (1 - t) * 0.5, (1 - t) * 0.14);
            this.shipState.updateVisuals(timeSec, 0, 0, true, 0, 0, 0, 1.25);
            this.contrails.update(this.shipState.root, dt, this._camFrame.tangent, 130, 0.85);
            this.world.update(dt, timeSec, this.combat.player.s, 130, true);
            this.engine.updateSpeedStreaks(dt, this._camFrame, 130, true, this.world);
            this.engine.updateSplineCamera(this.combat.player, this._camFrame, dt);
            if (this._launchTimer <= 0) {
                this._enterState(FSM.FLYING);
            }
        } else if (this.state === FSM.MATH_SLOW_ENTRY) {
            this._mathSlowTimer -= dt;
            this.combat.update(rawDt * 0.18, timeSec, this.input, this.shipState, this.contrails);
            this.world.sampleFrame(this.combat.player.s, this._camFrame);
            this.engine.updateSplineCamera(this.combat.player, this._camFrame, dt);
            this._updateHud();
            if (this._mathSlowTimer <= 0) {
                this._openMathModal();
            }
        } else if (this.state === FSM.MATH_MODAL) {
            // Synchronously freezes enemy spline movement, fire, missiles, hull drain & timer!
            this.audio.updateTurbine(false, 0, false, 1.0);
            if (!this._mathAnswered) {
                this._mathCountdown = Math.max(0, this._mathCountdown - dt);
                document.getElementById('mathTimerText').textContent = `${this._mathCountdown.toFixed(1)}s`;
                document.getElementById('mathTimerBar').style.width = `${(this._mathCountdown / 15.0) * 100}%`;
                if (this._mathCountdown <= 0) {
                    this._submitMathAnswer(-1);
                }
            }
        } else if (activeCombat) {
            this._pollFlightInput();
            this.combat.update(rawDt, timeSec, this.input, this.shipState, this.contrails);
            this.world.sampleFrame(this.combat.player.s, this._camFrame);
            this.engine.updateSplineCamera(this.combat.player, this._camFrame, dt);
            this._updateHud();
        } else if (this.state === FSM.PAUSED) {
            this.audio.updateTurbine(false, 0, false, 1.0);
        }

        this.engine.render(timeSec);

        // Yield cleanly to browser UI/event loop if software GPU frame time exceeds 20ms
        const renderElapsed = performance.now() - frameStart;
        if (renderElapsed > 20) {
            setTimeout(() => requestAnimationFrame((t) => this._loop(t)), 12);
        } else {
            requestAnimationFrame((t) => this._loop(t));
        }
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.__aetherApp = new AetherStrikeApp();
});
