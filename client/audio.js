// ── 音效 & 背景音乐 (WebAudio + assets/bgm.mp3 懒加载) ──
let soundOn = true;
let audio = null;

function beep(freq, dur = 0.12, type = "square", gain = 0.05) {
  if (!soundOn) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch (_) {}
}

const BGM_SRC = "assets/bgm.mp3";
const MEL  = [[69,1],[74,1],[72,.5],[70,.5],[69,1],[67,1],[65,1],[67,1],
              [69,1],[74,1],[76,1],[77,1],[76,1.5],[74,.5],[72,2],
              [74,1],[77,1],[76,.5],[74,.5],[72,1],[70,1],[69,1],[67,1],
              [65,1],[67,1],[69,.5],[70,.5],[69,1],[67,1],[69,2]];
const BASS = [[38,2],[38,2],[45,2],[45,2],[46,2],[46,2],[45,1],[43,1],[45,2]];
const BGM = { on:false, timer:null, mi:0, mt:0, bi:0, bt:0, gain:null, el:null, fallback:false };
try { BGM.on = localStorage.getItem(MUSIC_KEY) === "1"; } catch (_) {}

const midiHz = n => 440 * Math.pow(2, (n - 69) / 12);

function bgmNote(n, at, dur, type, vol) {
  if (!audio || !BGM.gain) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(midiHz(n), at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur * 0.92);
  o.connect(g); g.connect(BGM.gain); o.start(at); o.stop(at + dur);
}

function bgmSchedule() {
  if (!BGM.on || !audio) return;
  const beat = (fever ? 0.24 : 0.28), now = audio.currentTime;
  if (BGM.mt < now) BGM.mt = now + 0.03;
  if (BGM.bt < now) BGM.bt = now + 0.03;
  while (BGM.mt < now + 0.22) {
    const [n, b] = MEL[BGM.mi];
    bgmNote(n, BGM.mt, b * beat, "triangle", 0.055);
    BGM.mt += b * beat;
    BGM.mi = (BGM.mi + 1) % MEL.length;
  }
  while (BGM.bt < now + 0.22) {
    const [n, b] = BASS[BGM.bi];
    bgmNote(n, BGM.bt, b * beat, "sine", 0.075);
    BGM.bt += b * beat;
    BGM.bi = (BGM.bi + 1) % BASS.length;
  }
}

function bgmStart() {
  if (!BGM.on || BGM.timer || (BGM.el && !BGM.el.paused)) return;
  if (!BGM.fallback) bgmFile(); else bgmSynthStart();
}

function bgmFile() {
  if (!BGM.el) {
    const a = new Audio(BGM_SRC);
    a.loop = true; a.volume = 0.35; a.preload = "auto";
    a.addEventListener("error", () => {
      if (BGM.fallback) return;
      BGM.fallback = true; BGM.el = null;
      if (BGM.on) bgmSynthStart();
    });
    BGM.el = a;
  }
  BGM.el.playbackRate = fever ? 1.12 : 1;
  BGM.el.play().catch(() => {
    if (!BGM.el || BGM.el.error) { BGM.fallback = true; BGM.el = null; if (BGM.on) bgmSynthStart(); }
  });
}

function bgmRate() { if (BGM.el) BGM.el.playbackRate = fever ? 1.12 : 1; }

function bgmSynthStart() {
  if (!BGM.on || BGM.timer) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    if (!BGM.gain) { BGM.gain = audio.createGain(); BGM.gain.gain.value = 0.7; BGM.gain.connect(audio.destination); }
    BGM.mi = BGM.bi = 0; BGM.mt = BGM.bt = audio.currentTime + 0.04;
    BGM.timer = setInterval(bgmSchedule, 80);
  } catch (_) {}
}

function bgmStop() {
  if (BGM.el && !BGM.el.paused) BGM.el.pause();
  if (BGM.timer) { clearInterval(BGM.timer); BGM.timer = null; }
}

const bgmPlaying = () => !!BGM.timer || !!(BGM.el && !BGM.el.paused);

function fanfare() {
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.13, "triangle", 0.05), i * 90));
}
