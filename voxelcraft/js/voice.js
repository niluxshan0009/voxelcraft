/* ==========================================================================
   voice.js – Free Peer-to-Peer 3D Proximity Voice Chat & Walkie-Talkie Team
              Radio using PeerJS (`peer.call`) and the Web Audio API:
              1. Clean Microphone Setup (`getUserMedia` with echoCancellation,
                 noiseSuppression & autoGainControl) + Listen-Only fallback.
              2. 3D Proximity Spatial Audio (`PannerNode` HRTF synced to each
                 friend's 3D world position & camera orientation, 45m falloff).
              3. Global Walkie-Talkie Team Radio Mode (`P` key toggle) with
                 authentic radio squelch beep (auto-locked to Proximity during
                 Hide & Seek / Prop Hunt).
              4. Easy Mic Controls: `N` key Mute/Unmute, Open Mic vs
                 Push-to-Talk (Hold `Alt`), Voice Volume Slider, live
                 `AnalyserNode` speaking indicators on HUD & 3D nametags, and
                 per-player `🔊`/`🔇` mute buttons in the `Tab` Scoreboard.
   ========================================================================== */
'use strict';

class VoiceChatManager {
  constructor(sound, hud) {
    this.sound = sound;
    this.hud = hud;
    this.multiplayer = null;

    this.enabled = false;
    this.micMuted = false;
    this.radioMode = false;      // false = 3D Proximity (45m), true = Global Walkie-Talkie Radio
    this.pushToTalk = false;     // false = Open Mic, true = Hold Alt to talk
    this.pttHeld = false;
    this.voiceVolume = 1.0;

    this.localStream = null;
    this.localAnalyser = null;
    this.localFreqData = new Uint8Array(64);
    this.isLocalSpeaking = false;
    this._wasLocalSpeaking = false;

    // Map of peerPlayerId -> { call, audioEl, sourceNode, pannerNode, gainNode, analyser, freqData, muted, speaking }
    this.peerVoices = new Map();
    this.mutedPlayerIds = new Set();
    this._fwd = new THREE.Vector3();

    this.bindUI();
    this.updateUI();
  }

  bindUI() {
    const $ = (id) => document.getElementById(id);
    this.enableBtn = $('vc-enable-btn');
    this.muteBtn = $('vc-mute-btn');
    this.radioBtn = $('vc-radio-btn');
    this.modeBtn = $('vc-mode-btn');
    this.volSlider = $('vc-vol-slider');
    this.volLabel = $('vc-vol-val');
    this.hudPillEl = $('voice-hud-pill');

    if (this.enableBtn) {
      this.enableBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.enableVoiceChat();
      });
    }

    if (this.muteBtn) {
      this.muteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleMicMute();
      });
    }

    if (this.radioBtn) {
      this.radioBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleRadioMode();
      });
    }

    if (this.modeBtn) {
      this.modeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.pushToTalk = !this.pushToTalk;
        this.syncLocalTrackState();
        this.updateUI();
        this.hud.toast(this.pushToTalk
          ? '🔘 Voice Mode: Push-to-Talk (Hold [Alt] to Speak)'
          : '🎙️ Voice Mode: Open Mic');
      });
    }

    if (this.volSlider) {
      this.volSlider.addEventListener('input', (e) => {
        this.voiceVolume = Number(e.target.value) / 100;
        if (this.volLabel) this.volLabel.textContent = `${e.target.value}%`;
        this.updatePeerVolumes();
      });
    }
  }

  async enableVoiceChat() {
    this.sound.init();
    if (this.sound.ctx && this.sound.ctx.state === 'suspended') {
      try { await this.sound.ctx.resume(); } catch (_) {}
    }

    if (this.enabled && this.localStream) {
      this.hud.toast('🎙️ 3D Voice Chat is already active!');
      return true;
    }

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Microphone API requires localhost or HTTPS');
      }
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.enabled = true;
      this.micMuted = false;
      this.setupLocalAnalyser();
      this.syncLocalTrackState();
      this.updateUI();
      this.hud.toast('🎙️ 3D Proximity Voice Chat Enabled! [N] Mute Mic • [P] Walkie-Talkie Radio');

      if (this.multiplayer && this.multiplayer.connected) {
        this.callAllConnectedPeers();
      }
      return true;
    } catch (err) {
      // Graceful non-blocking listen-only mode if no mic hardware or permission denied
      this.enabled = true;
      this.micMuted = true;
      this.updateUI();
      this.hud.toast('🎧 Voice Chat enabled in Listen-Only Mode (No microphone or permission denied)');
      return false;
    }
  }

  setupLocalAnalyser() {
    if (!this.sound.ctx || !this.localStream) return;
    try {
      const src = this.sound.ctx.createMediaStreamSource(this.localStream);
      this.localAnalyser = this.sound.ctx.createAnalyser();
      this.localAnalyser.fftSize = 128;
      // Note: Do NOT connect local mic to ctx.destination to guarantee zero echo/feedback!
      src.connect(this.localAnalyser);
    } catch (_) {}
  }

  createSilentStream() {
    if (!this.sound.ctx) this.sound.init();
    if (!this.sound.ctx || !this.sound.ctx.createMediaStreamDestination) return null;
    try {
      return this.sound.ctx.createMediaStreamDestination().stream;
    } catch (_) {
      return null;
    }
  }

  syncLocalTrackState() {
    const canTransmit = this.enabled && !this.micMuted && (!this.pushToTalk || this.pttHeld);
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = canTransmit;
      }
    }
  }

  toggleMicMute() {
    if (!this.enabled) {
      this.enableVoiceChat();
      return false;
    }
    this.micMuted = !this.micMuted;
    this.syncLocalTrackState();
    this.updateUI();
    this.hud.toast(this.micMuted ? '🔇 Microphone Muted [N]' : '🎙️ Microphone Unmuted [N]');
    return this.micMuted;
  }

  toggleRadioMode() {
    if (this.isStealthModeActive()) {
      this.radioMode = false;
      this.updateUI();
      this.hud.toast('📍 Locked to 3D Proximity Voice during Stealth / Hide & Seek / Prop Hunt!');
      return false;
    }
    this.radioMode = !this.radioMode;
    if (this.sound.playRadioSquelch) this.sound.playRadioSquelch(this.radioMode);
    this.updateUI();
    this.hud.toast(this.radioMode
      ? '📻 Walkie-Talkie Team Radio ON (Global Range across the map!)'
      : '📍 3D Proximity Voice ON (Spatial HRTF Audio • 45m Range)');
    return this.radioMode;
  }

  setPttHeld(held) {
    if (this.pttHeld === held) return;
    this.pttHeld = held;
    if (this.pushToTalk) {
      this.syncLocalTrackState();
      if (this.radioMode && this.sound.playRadioSquelch) {
        this.sound.playRadioSquelch(held);
      }
      this.updateUI();
    }
  }

  togglePeerMute(playerId) {
    if (this.mutedPlayerIds.has(playerId)) {
      this.mutedPlayerIds.delete(playerId);
    } else {
      this.mutedPlayerIds.add(playerId);
    }
    this.updatePeerVolumes();
    return this.mutedPlayerIds.has(playerId);
  }

  isPeerMuted(playerId) {
    return this.mutedPlayerIds.has(playerId);
  }

  isStealthModeActive() {
    if (!this.multiplayer || !this.multiplayer.miniGame) return false;
    const m = this.multiplayer.miniGame.mode;
    return m === 'manhunt' || m === 'prophunt';
  }

  /* ------------------------------------ PeerJS Media Call Management */

  onPeerReady(peer) {
    if (!peer) return;
    peer.on('call', (call) => {
      const answerStream = this.localStream || this.createSilentStream();
      try {
        call.answer(answerStream || undefined);
        this.registerMediaCall(call);
      } catch (_) {}
    });
  }

  callPeer(remotePeerId, remotePlayerId) {
    if (!this.multiplayer || !this.multiplayer.peer) return;
    const stream = this.localStream || this.createSilentStream();
    if (!stream) return;
    try {
      const call = this.multiplayer.peer.call(remotePeerId, stream, {
        metadata: { playerId: this.multiplayer.localId, targetPlayerId: remotePlayerId },
      });
      if (call) this.registerMediaCall(call, remotePlayerId);
    } catch (_) {}
  }

  callAllConnectedPeers() {
    if (!this.multiplayer || !this.multiplayer.peer) return;
    if (this.multiplayer.isHost) {
      for (const [peerId, conn] of this.multiplayer.guestConns) {
        this.callPeer(peerId, conn._vcPlayerId || peerId);
      }
    } else if (this.multiplayer.hostConn) {
      this.callPeer(this.multiplayer.hostConn.peer, 'host');
    }
  }

  registerMediaCall(call, fallbackPlayerId = null) {
    const playerId = (call.metadata && call.metadata.playerId) || fallbackPlayerId || call.peer;
    call.on('stream', (remoteStream) => {
      this.attachRemoteAudioStream(playerId, remoteStream, call);
    });
    call.on('close', () => {
      this.removePeerVoice(playerId);
    });
    call.on('error', () => {});
  }

  attachRemoteAudioStream(playerId, remoteStream, call) {
    this.removePeerVoice(playerId);
    this.sound.init();
    const ctx = this.sound.ctx;
    if (!ctx) return;

    try {
      // Hidden muted HTMLAudioElement keeps Chrome's WebRTC stream clock ticking
      const audioEl = new Audio();
      audioEl.srcObject = remoteStream;
      audioEl.muted = true;
      audioEl.play().catch(() => {});

      const sourceNode = ctx.createMediaStreamSource(remoteStream);
      const pannerNode = ctx.createPanner();
      pannerNode.panningModel = 'HRTF';
      pannerNode.distanceModel = 'linear';
      pannerNode.refDistance = 3.0;
      pannerNode.maxDistance = 45.0;
      pannerNode.rolloffFactor = 1.0;

      const gainNode = ctx.createGain();
      gainNode.gain.value = this.mutedPlayerIds.has(playerId) ? 0 : this.voiceVolume;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;

      sourceNode.connect(analyser);
      analyser.connect(pannerNode);
      pannerNode.connect(gainNode);
      gainNode.connect(ctx.destination);

      this.peerVoices.set(playerId, {
        call,
        audioEl,
        sourceNode,
        pannerNode,
        gainNode,
        analyser,
        freqData: new Uint8Array(64),
        speaking: false,
      });
    } catch (_) {}
  }

  removePeerVoice(playerId) {
    const pv = this.peerVoices.get(playerId);
    if (!pv) return;
    try { pv.sourceNode.disconnect(); } catch (_) {}
    try { pv.pannerNode.disconnect(); } catch (_) {}
    try { pv.gainNode.disconnect(); } catch (_) {}
    try { pv.audioEl.pause(); pv.audioEl.srcObject = null; } catch (_) {}
    this.peerVoices.delete(playerId);
  }

  updatePeerVolumes() {
    for (const [id, pv] of this.peerVoices) {
      pv.gainNode.gain.value = this.mutedPlayerIds.has(id) ? 0 : this.voiceVolume;
    }
  }

  disconnectAll() {
    for (const [id, pv] of this.peerVoices) {
      if (pv.call) {
        try { pv.call.close(); } catch (_) {}
      }
      this.removePeerVoice(id);
    }
    this.peerVoices.clear();
  }

  stopMicrophone() {
    this.disconnectAll();
    if (this.localStream) {
      for (const t of this.localStream.getTracks()) {
        try { t.stop(); } catch (_) {}
      }
      this.localStream = null;
    }
    this.enabled = false;
    this.isLocalSpeaking = false;
    this.updateUI();
  }

  /* ------------------------------------ 3D Spatial & Speaking Update */

  update(player, camera, remotePlayers) {
    if (this.isStealthModeActive() && this.radioMode) {
      this.radioMode = false;
      this.updateUI();
    }

    // 1. Detect local microphone speaking level via AnalyserNode
    const canTransmit = this.enabled && !this.micMuted && (!this.pushToTalk || this.pttHeld);
    if (canTransmit && this.localAnalyser) {
      this.localAnalyser.getByteFrequencyData(this.localFreqData);
      let sum = 0;
      for (let i = 0; i < 24; i++) sum += this.localFreqData[i];
      const avg = sum / 24;
      this.isLocalSpeaking = avg > 18;
    } else {
      this.isLocalSpeaking = false;
    }

    if (this.isLocalSpeaking !== this._wasLocalSpeaking) {
      this._wasLocalSpeaking = this.isLocalSpeaking;
      if (this.radioMode && this.sound.playRadioSquelch) {
        this.sound.playRadioSquelch(this.isLocalSpeaking);
      }
      if (this.multiplayer && this.multiplayer.connected) {
        this.multiplayer.sendPacket({
          type: 'voice_speaking',
          senderId: this.multiplayer.localId,
          speaking: this.isLocalSpeaking,
        });
      }
      this.updateUI();
    }

    // 2. Update Web Audio API Listener & each remote peer's 3D HRTF PannerNode position
    const ctx = this.sound.ctx;
    if (ctx && camera) {
      const listener = ctx.listener;
      const fwd = this._fwd;
      camera.getWorldDirection(fwd);
      if (listener.positionX) {
        listener.positionX.value = camera.position.x;
        listener.positionY.value = camera.position.y;
        listener.positionZ.value = camera.position.z;
        listener.forwardX.value = fwd.x;
        listener.forwardY.value = fwd.y;
        listener.forwardZ.value = fwd.z;
        listener.upX.value = 0;
        listener.upY.value = 1;
        listener.upZ.value = 0;
      } else if (listener.setPosition) {
        listener.setPosition(camera.position.x, camera.position.y, camera.position.z);
        listener.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0);
      }
    }

    for (const [id, pv] of this.peerVoices) {
      const rp = remotePlayers ? remotePlayers.get(id) : null;
      if (pv.analyser) {
        pv.analyser.getByteFrequencyData(pv.freqData);
        let s = 0;
        for (let i = 0; i < 24; i++) s += pv.freqData[i];
        pv.speaking = !this.mutedPlayerIds.has(id) && (s / 24) > 16;
        if (rp && rp.isSpeaking !== pv.speaking) {
          rp.isSpeaking = pv.speaking;
          rp.redrawNameTag();
        }
      }

      if (this.radioMode || !rp) {
        // Walkie-Talkie Team Radio: place sound right at the listener so volume is 100% map-wide!
        pv.pannerNode.rolloffFactor = 0;
        if (camera && pv.pannerNode.positionX) {
          pv.pannerNode.positionX.value = camera.position.x;
          pv.pannerNode.positionY.value = camera.position.y;
          pv.pannerNode.positionZ.value = camera.position.z;
        }
      } else {
        // 3D Proximity Spatial HRTF Mode (fades smoothly over 45 blocks)
        pv.pannerNode.rolloffFactor = 1.0;
        if (pv.pannerNode.positionX) {
          pv.pannerNode.positionX.value = rp.position.x;
          pv.pannerNode.positionY.value = rp.position.y + 1.6;
          pv.pannerNode.positionZ.value = rp.position.z;
        } else if (pv.pannerNode.setPosition) {
          pv.pannerNode.setPosition(rp.position.x, rp.position.y + 1.6, rp.position.z);
        }
      }
    }
  }

  updateUI() {
    const channelLabel = this.radioMode ? '📻 Team Radio' : '📍 3D Proximity';
    if (this.enableBtn) {
      this.enableBtn.textContent = this.enabled ? '🎙️ Voice Chat: Connected' : '🎙️ Enable Voice Chat';
    }
    if (this.muteBtn) {
      this.muteBtn.textContent = this.micMuted ? '🔇 Mic: Muted [N]' : '🎙️ Mic: Live [N]';
    }
    if (this.radioBtn) {
      this.radioBtn.textContent = this.radioMode ? '📻 Channel: Team Radio [P]' : '📍 Channel: 3D Proximity [P]';
    }
    if (this.modeBtn) {
      this.modeBtn.textContent = this.pushToTalk ? '🔘 PTT (Hold Alt)' : '🎙️ Open Mic';
    }
    if (this.hudPillEl) {
      if (!this.enabled) {
        this.hudPillEl.textContent = '🎙️ Voice Off [N to Enable]';
        this.hudPillEl.className = '';
      } else if (this.micMuted) {
        this.hudPillEl.textContent = `🔇 Mic Muted [N] • ${channelLabel} [P]`;
        this.hudPillEl.className = 'muted';
      } else if (this.pushToTalk && !this.pttHeld) {
        this.hudPillEl.textContent = `🔘 Hold [Alt] to Talk • ${channelLabel} [P]`;
        this.hudPillEl.className = 'active';
      } else if (this.isLocalSpeaking) {
        this.hudPillEl.textContent = `🔊 Speaking... • ${channelLabel} [P]`;
        this.hudPillEl.className = 'speaking';
      } else {
        this.hudPillEl.textContent = `🎙️ Mic Live [N] • ${channelLabel} [P]`;
        this.hudPillEl.className = 'active';
      }
    }
  }
}
