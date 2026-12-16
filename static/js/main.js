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

const FSM = {
    MENU: 'MENU',
    HANGAR: 'HANGAR',
    LAUNCH_INTRO: 'LAUNCH_INTRO',
    FLYING: 'FLYING',
    BOSS_WARNING: 'BOSS_WARNING',
    BOSS_FIGHT: 'BOSS_FIGHT',
    BOSS_SLOWMO: 'BOSS_SLOWMO',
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
        this._shadersWarmed = false;

        this.shipState = null;
        this.contrails = null;

        this._rebuildPlayerShip();
        this._bindCombatCallbacks();
        this._bindUI();
        this._bindInputs();
        this._initHangarUI();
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
        this.shipState = buildStarfighter(this.selectedShipId, this.liveryIdx, this.thrusterIdx);
        this.engine.scene.add(this.shipState.root);
        this.contrails = new WingtipContrails(this.engine.scene, this.shipState.spec.wingtips);
        const thr = THRUSTER_COLORS[this.thrusterIdx % THRUSTER_COLORS.length];
        this.contrails.setColor(thr.glow);
        this.contrails.hide();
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
        const touch = document.getElementById('touchControls');
        const pause = document.getElementById('screenPause');
        const go = document.getElementById('screenGameOver');
        const bossWarn = document.getElementById('bossWarningBanner');
        const bossWrap = document.getElementById('bossHealthWrap');

        menu.classList.toggle('hidden', next !== FSM.MENU);
        hangar.classList.toggle('hidden', next !== FSM.HANGAR);
        pause.classList.toggle('hidden', next !== FSM.PAUSED);
        go.classList.toggle('hidden', next !== FSM.GAME_OVER);

        const inFlight =
            next === FSM.LAUNCH_INTRO ||
            next === FSM.FLYING ||
            next === FSM.BOSS_WARNING ||
            next === FSM.BOSS_FIGHT ||
            next === FSM.BOSS_SLOWMO ||
            next === FSM.PAUSED;

        hud.classList.toggle('hidden', !inFlight);
        reticle.classList.toggle('hidden', !inFlight || next === FSM.PAUSED || next === FSM.LAUNCH_INTRO);
        this._syncTouchControlsVisibility();

        bossWarn.classList.toggle('hidden', next !== FSM.BOSS_WARNING);
        bossWrap.classList.toggle('hidden', next !== FSM.BOSS_FIGHT && next !== FSM.BOSS_SLOWMO);

        this.hangar.setVisible(next === FSM.HANGAR);
        this.shipState.root.visible = next !== FSM.MENU && next !== FSM.GAME_OVER;

        if (next === FSM.MENU || next === FSM.HANGAR || next === FSM.GAME_OVER) {
            this.audio.setMusicMode('menu');
            this.audio.updateTurbine(false, 0, false);
            this.contrails.hide();
        } else if (next === FSM.FLYING || next === FSM.LAUNCH_INTRO) {
            this.audio.setMusicMode('flight');
        } else if (next === FSM.BOSS_WARNING || next === FSM.BOSS_FIGHT) {
            this.audio.setMusicMode('boss');
        }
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
            // Allow offline play if network temporarily unavailable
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

        this.combat.resetRun(SHIPS[this.selectedShipId]);
        this.shipState.root.position.set(0, -1, 0);
        this.shipState.root.rotation.set(0, 0, 0);
        this.contrails.reset(this.shipState.root);
        this._launchTimer = 0.95;
        this._enterState(FSM.LAUNCH_INTRO);
        this.showToast(`SCRAMBLE! ${SHIPS[this.selectedShipId].name} AIRBORNE`);
    }

    async _handleGameOver() {
        this._enterState(FSM.GAME_OVER);
        const s = this.combat.stats;
        const accuracy = s.shotsFired > 0 ? Math.min(100, (s.shotsHit / s.shotsFired) * 100) : 0;

        document.getElementById('goPilotName').textContent = `${this.pilotName || 'PILOT'} · ${SHIPS[this.selectedShipId].name}`;
        document.getElementById('goScore').textContent = s.score.toLocaleString();
        document.getElementById('goZone').textContent = `Zone ${s.zone}`;
        document.getElementById('goBosses').textContent = String(s.bossesDefeated);
        document.getElementById('goComboAcc').textContent = `×${s.peakCombo.toFixed(2)} / ${accuracy.toFixed(1)}%`;

        const payload = {
            username: this.pilotName || 'ACE-1',
            score: s.score,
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
            // Ensure Menu overlay is visible so leaderboardPanel renders cleanly inside it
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
            btn.innerHTML = `<div class="ship-card-name">${ship.name}</div><div class="ship-card-role">${ship.role}</div>`;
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

        document.getElementById('btnEnterHangar').addEventListener('click', async () => {
            unlock();
            if (await this._ensurePilotRegistered()) {
                this._enterState(FSM.HANGAR);
            }
        });
        document.getElementById('btnQuickLaunch').addEventListener('click', () => this._startMission());
        document.getElementById('btnHangarBack').addEventListener('click', () => this._enterState(FSM.MENU));
        document.getElementById('btnLaunchMission').addEventListener('click', () => this._startMission());

        // Settings buttons
        const openSettings = () => {
            unlock();
            document.getElementById('settingsModal').classList.remove('hidden');
        };
        document.getElementById('btnOpenSettings').addEventListener('click', openSettings);
        document.getElementById('btnHangarSettings').addEventListener('click', openSettings);
        document.getElementById('btnHudSettings').addEventListener('click', () => {
            if (this.state !== FSM.PAUSED) {
                this.prevActiveState = this.state;
                this._enterState(FSM.PAUSED);
            }
            openSettings();
        });
        document.getElementById('btnPauseSettings').addEventListener('click', openSettings);
        document.getElementById('btnCloseSettings').addEventListener('click', () => {
            document.getElementById('settingsModal').classList.add('hidden');
        });

        // Graphics Presets
        document.querySelectorAll('.preset-btn').forEach((b) => {
            b.addEventListener('click', () => {
                this.engine.applyPreset(b.dataset.preset);
                this._syncSettingsUI();
            });
        });

        // FPS & Auto-Fire & Mute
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

        // HUD Camera & Pause
        document.getElementById('btnHudCamera').addEventListener('click', () => {
            const cam = this.engine.cycleCameraMode();
            this.showToast(`CAMERA: ${cam.toUpperCase()}`);
        });
        document.getElementById('btnHudPause').addEventListener('click', () => this._togglePause());
        document.getElementById('btnResumeFlight').addEventListener('click', () => this._togglePause());
        document.getElementById('btnPauseRestart').addEventListener('click', () => this._startMission());
        document.getElementById('btnPauseHangar').addEventListener('click', () => this._enterState(FSM.HANGAR));
        document.getElementById('btnPauseMenu').addEventListener('click', () => this._enterState(FSM.MENU));

        // Game Over actions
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

        // Leaderboard Maximize + Refresh + Organizer PIN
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

        // Mouse Fire & Right-Click Missiles on canvas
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

        // Mobile Virtual Stick & Touch Action Buttons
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
                <td class="tabular">Z${p.highest_zone}</td>
                <td class="tabular">${p.bosses_defeated}</td>
                <td class="tabular">×${Number(p.peak_combo).toFixed(2)}</td>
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

    _updateHud() {
        const p = this.combat.player;
        const s = this.combat.stats;
        const zDef = ZONE_DEFS[(s.zone - 1) % 3];

        document.getElementById('hudScore').textContent = s.score.toLocaleString();
        const comboEl = document.getElementById('hudCombo');
        comboEl.textContent = `×${s.combo.toFixed(2)}`;
        comboEl.classList.toggle('hot', s.combo >= 2.5);

        document.getElementById('hudZone').textContent = `${zDef.shortName} · WAVE ${s.wave}`;

        const hullPct = Math.max(0, Math.round((p.hp / p.maxHp) * 100));
        document.getElementById('hudHullText').textContent = `${hullPct}%`;
        document.getElementById('hudHullBar').style.width = `${hullPct}%`;

        const boostPct = Math.max(0, Math.round(p.boost));
        document.getElementById('hudBoostText').textContent = `${boostPct}%`;
        document.getElementById('hudBoostBar').style.width = `${boostPct}%`;

        const mach = (p.forwardSpeed / 84).toFixed(2);
        document.getElementById('hudMach').textContent = `MACH ${mach}`;
        document.getElementById('hudMissiles').textContent = `MISSILES ${p.missiles} / ${p.maxMissiles}`;

        document.getElementById('hudShieldBadge').classList.toggle('hidden', p.shieldCharges <= 0);
        const odBadge = document.getElementById('hudOverdriveBadge');
        odBadge.classList.toggle('hidden', p.overdriveTimer <= 0);
        if (p.overdriveTimer > 0) {
            odBadge.textContent = `OVERDRIVE ${Math.ceil(p.overdriveTimer)}s`;
        }

        if (this.showFps) {
            document.getElementById('hudFps').textContent = `${Math.round(this.engine.currentFps)} FPS`;
        }

        if (this.state === FSM.BOSS_FIGHT || this.state === FSM.BOSS_SLOWMO) {
            const pct = Math.max(0, Math.round((this.combat.bossHp / Math.max(1, this.combat.bossMaxHp)) * 100));
            document.getElementById('bossHpPct').textContent = `${pct}%`;
            document.getElementById('bossHpFill').style.width = `${pct}%`;
        }

        // Reticle & Homing Brackets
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
        requestAnimationFrame((t) => this._loop(t));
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
            this.world.update(dt, timeSec, 52, true);
            this.engine.camera.position.set(Math.sin(timeSec * 0.25) * 4, 4.2, 16);
            this.engine.camera.lookAt(0, 1.5, -80);
            this.engine.skyMesh.position.copy(this.engine.camera.position);
        } else if (this.state === FSM.HANGAR) {
            this.world.update(dt, timeSec, 18, true);
            this.hangar.update(this.shipState.root, dt, timeSec);
            this.shipState.updateVisuals(timeSec, 0, 0, false, 0, 0);
        } else if (this.state === FSM.LAUNCH_INTRO) {
            this._launchTimer -= dt;
            const t = 1 - Math.max(0, this._launchTimer) / 0.95;
            this.shipState.root.position.set(0, -2 + t * 2, 10 - t * 10);
            this.shipState.root.rotation.set((1 - t) * 0.14, 0, (1 - t) * 0.5);
            this.shipState.updateVisuals(timeSec, 0, 0, true, 0, 0);
            this.contrails.update(this.shipState.root, dt, 130, true);
            this.world.update(dt, timeSec, 130, true);
            this.engine.updateSpeedStreaks(dt, 130, true);
            this.engine.updateCamera(this.combat.player, dt, 'flight');
            if (this._launchTimer <= 0) {
                this._enterState(FSM.FLYING);
            }
        } else if (activeCombat) {
            this._pollFlightInput();
            this.combat.update(rawDt, timeSec, this.input, this.shipState, this.contrails);
            this.engine.updateCamera(this.combat.player, dt, 'flight');
            this._updateHud();
        } else if (this.state === FSM.PAUSED) {
            this.audio.updateTurbine(false, 0, false);
        }

        this.engine.render(timeSec);
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.__aetherApp = new AetherStrikeApp();
});
