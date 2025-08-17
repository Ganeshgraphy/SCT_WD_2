(() => {

  let interval = null;
  let running = false;
  let startTime = 0;
  let elapsedBeforePause = 0;
  let laps = [];
  let soundOn = false;

  const $timer = document.getElementById('timer');
  const $status = document.getElementById('status');
  const $start = document.getElementById('startStopBtn');
  const $lap = document.getElementById('lapBtn');
  const $reset = document.getElementById('resetBtn');
  const $markPause = document.getElementById('markBtn');
  const $clearLaps = document.getElementById('clearLapsBtn');
  const $lapList = document.getElementById('lapList');
  const $lapCount = document.getElementById('lapCount');
  const $exportTxt = document.getElementById('exportTxtBtn');
  const $exportCsv = document.getElementById('exportCsvBtn');
  const $themeToggle = document.getElementById('themeToggle');
  const $soundToggle = document.getElementById('soundToggle');

  
  const fmt = (n, len=2) => String(n).padStart(len,'0');
  function formatTime(ms){
    const hrs = Math.floor(ms / 3600000);
    const min = Math.floor((ms % 3600000) / 60000);
    const sec = Math.floor((ms % 60000) / 1000);
    const cs  = Math.floor((ms % 1000) / 10);
    return `${fmt(hrs)}:${fmt(min)}:${fmt(sec)}.${fmt(cs)}`;
  }
  function now(){ return Date.now(); }

  function setRunningUI(isRunning){
    $start.textContent = isRunning ? 'Pause' : 'Start';
    $status.textContent = isRunning ? 'Running' : 'Paused';
    $lap.disabled = !isRunning;
    $markPause.disabled = !isRunning;
    $reset.disabled = isRunning && laps.length === 0 && currentElapsed() === 0;
  }

  function updateTimer(){
    $timer.textContent = formatTime(currentElapsed());
  }
  function currentElapsed(){
    if(!running) return elapsedBeforePause;
    return (now() - startTime) + elapsedBeforePause;
  }

  function renderLaps(){
    $lapList.innerHTML = '';
    laps.forEach((lap) => {
      const li = document.createElement('li');
      li.className = 'lap';
      li.dataset.num = lap.num;

      const idx = document.createElement('strong');
      idx.textContent = `#${lap.num}`;

      const times = document.createElement('div');
      times.innerHTML = `<strong>${formatTime(lap.timeMs)}</strong> <span class="split">(+${formatTime(lap.splitMs)})</span>`;

      const del = document.createElement('button');
      del.className = 'kill';
      del.setAttribute('aria-label', `Delete lap ${lap.num}`);
      del.textContent = '✖';
      del.addEventListener('click', () => deleteLap(lap.num, li));

      li.appendChild(idx);
      li.appendChild(times);
      li.appendChild(del);
      $lapList.appendChild(li);
    });

    $lapCount.textContent = String(laps.length);
    const hasLaps = laps.length > 0;
    $clearLaps.disabled = !hasLaps;
    $exportTxt.disabled = !hasLaps;
    $exportCsv.disabled = !hasLaps;
  }

  function addLap(){
    const t = currentElapsed();
    const prevTotal = laps.length ? laps[laps.length-1].timeMs : 0;
    const split = t - prevTotal;
    const lap = { num: laps.length + 1, timeMs: t, splitMs: split };
    laps.push(lap);
    renderLaps();
    if (soundOn) beep(170);
    if (navigator.vibrate) navigator.vibrate(30);
    persist();
  }

  function deleteLap(num, liEl){
    liEl.classList.add('removing');
    setTimeout(() => {
      laps = laps.filter(l => l.num !== num).map((l,i) => ({...l, num: i+1}));
      renderLaps();
      persist();
    }, 200);
  }

  function clearLaps(){
    laps = [];
    renderLaps();
    persist();
  }

  function resetAll(){
    stopTimer();
    elapsedBeforePause = 0;
    $timer.textContent = '00:00:00.00';
    $status.textContent = 'Ready';
    clearLaps();
    setRunningUI(false);
    persist();
  }

  function startTimer(){
    if (running) return;
    startTime = now();
    running = true;
    interval = setInterval(updateTimer, 10);
    setRunningUI(true);
    persist();
  }

  function pauseTimer(){
    if (!running) return;
    clearInterval(interval);
    interval = null;
    elapsedBeforePause = currentElapsed();
    running = false;
    setRunningUI(false);
    persist();
  }

  function stopTimer(){ pauseTimer(); }

  
  function markAndPause(){
    addLap();
    pauseTimer();
  }

  
  function download(filename, text){
    const blob = new Blob([text], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
  function exportTXT(){
    let out = `Stopwatch Laps (${new Date().toLocaleString()})\n\n`;
    laps.forEach(l => {
      out += `#${l.num}\t${formatTime(l.timeMs)}\t(+${formatTime(l.splitMs)})\n`;
    });
    download('laps.txt', out);
  }
  function exportCSV(){
    let out = `Lap,Total,Split\n`;
    laps.forEach(l => {
      out += `${l.num},${formatTime(l.timeMs)},${formatTime(l.splitMs)}\n`;
    });
    download('laps.csv', out);
  }

  
  let audioCtx = null;
  function beep(duration=120, frequency=880, type='sine', volume=0.08){
    try{
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = frequency;
      gain.gain.value = volume;
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start();
      setTimeout(() => { osc.stop(); osc.disconnect(); gain.disconnect(); }, duration);
    }catch(e){ /* ignore */ }
  }

  
  function applyTheme(theme){ // 'dark' | 'light'
    if (theme === 'dark') {
      document.body.classList.add('theme-dark');
      $themeToggle.textContent = '☀️';
      localStorage.setItem('theme', 'dark');
    } else {
      document.body.classList.remove('theme-dark');
      $themeToggle.textContent = '🌙';
      localStorage.setItem('theme', 'light');
    }
  }
  function initTheme(){
    const saved = localStorage.getItem('theme');
    if (saved) return applyTheme(saved);
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(prefersDark ? 'dark' : 'light');
  }

  
  function persist(){
    const state = {
      running,
      startTime: running ? startTime : 0,
      elapsedBeforePause: running ? (now() - startTime + elapsedBeforePause) : elapsedBeforePause,
      laps,
      soundOn
    };
    localStorage.setItem('stopwatch_state', JSON.stringify(state));
  }

  function restore(){
    const raw = localStorage.getItem('stopwatch_state');
    if(!raw) return;
    try{
      const s = JSON.parse(raw);
      laps = Array.isArray(s.laps) ? s.laps : [];
      renderLaps();

      soundOn = !!s.soundOn;
      $soundToggle.textContent = soundOn ? '🔊' : '🔈';

      if (s.running) {
        // continue from saved elapsed
        elapsedBeforePause = s.elapsedBeforePause || 0;
        startTime = now();
        running = true;
        interval = setInterval(updateTimer, 10);
        setRunningUI(true);
      } else {
        running = false;
        elapsedBeforePause = s.elapsedBeforePause || 0;
        updateTimer();
        setRunningUI(false);
      }
    }catch(e){}
  }

  
  $start.addEventListener('click', () => running ? pauseTimer() : startTimer());
  $lap.addEventListener('click', addLap);
  $reset.addEventListener('click', resetAll);
  $markPause.addEventListener('click', markAndPause);
  $clearLaps.addEventListener('click', clearLaps);

  $exportTxt.addEventListener('click', exportTXT);
  $exportCsv.addEventListener('click', exportCSV);

  $themeToggle.addEventListener('click', () => {
    const dark = document.body.classList.contains('theme-dark');
    applyTheme(dark ? 'light' : 'dark');
  });

  $soundToggle.addEventListener('click', () => {
    soundOn = !soundOn;
    $soundToggle.textContent = soundOn ? '🔊' : '🔈';
    persist();
    if (soundOn) beep(120);
  });

  
  window.addEventListener('keydown', (e) => {
    
    if (e.code === 'Space'){ e.preventDefault(); $start.click(); }
    else if (e.key.toLowerCase() === 'l' && ! $lap.disabled) { $lap.click(); }
    else if (e.key.toLowerCase() === 'r') { $reset.click(); }
    else if (e.key.toLowerCase() === 'm' && ! $markPause.disabled) { $markPause.click(); }
  });

  
  initTheme();
  restore();
  updateTimer(); 
})();
