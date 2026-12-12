import {initWorld} from './world.js?v=728a239d4215';

export function waitForPresentation(ms, signal) {
  if (signal.aborted) return Promise.resolve();
  return new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish, {once:true});
  });
}

export function initLanding({importFile, hasReport}) {
  const host = document.getElementById('landing');
  const root = host.attachShadow({mode:'open'});
  root.append(document.getElementById('landing-template').content.cloneNode(true));
  const $ = id => root.getElementById(id);
  const page = root.querySelector('.landing-page');
  const workbench = document.getElementById('workbench');
  const appearance = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const world = initWorld(host, page, $);
  let busy = false;
  let presentation = null;
  let petTimer = null;
  let trainTimer = null;
  let idleTimer = null;

  function resetIdle() {
    clearTimeout(idleTimer);idleTimer = null;
    const wasSleeping = page.classList.contains('sleeping');
    page.classList.remove('sleeping');
    if (wasSleeping && !busy && $('error').hidden) $('bubble').textContent = '喵，今天也辛苦了。';
    if (document.hidden || host.hidden || busy || !$('error').hidden || petTimer !== null || trainTimer !== null || page.classList.contains('offering')) return;
    idleTimer = setTimeout(()=>{
      idleTimer = null;
      page.classList.add('sleeping');
      $('bubble').textContent = '呼嚕……我有在等你喔。';
    },30000);
  }
  for (const type of ['pointerdown','keydown','click']) root.addEventListener(type,resetIdle,{capture:true});
  document.addEventListener('scroll',()=>{if(!host.hidden)resetIdle();},{passive:true});

  function updatePetControl() {
    $('pet-cat').disabled = busy || !$('error').hidden || page.classList.contains('confused') || page.classList.contains('offering');
    $('pet-cat').setAttribute('aria-busy',String(petTimer !== null));
    $('station-sign').disabled = $('pet-cat').disabled;
    for (const target of page.querySelectorAll('.wonder')) target.disabled = $('pet-cat').disabled;
    $('station-sign').setAttribute('aria-busy',String(trainTimer !== null));
    resetIdle();
  }
  function stopTrain() {
    if (trainTimer === null) return;
    clearTimeout(trainTimer);trainTimer = null;
    world.stop();
    page.classList.remove('train-running','greeting');
    if (!busy && $('error').hidden && !page.classList.contains('offering')) {
      $('bubble').textContent = '喵，今天也辛苦了。';
      $('announcement').textContent = '班表僅在本機處理，不會上傳。';
    }
    updatePetControl();
  }
  $('station-sign').addEventListener('click',()=>{
    if ($('station-sign').disabled || trainTimer !== null) return;
    stopPet();
    const motion = appearance.dataset.motion === 'on' && !reduced.matches;
    const name = motion ? world.depart() : '';
    $('bubble').textContent = motion ? `喵，${name}來了！` : '喵，陪你等車。';
    $('announcement').textContent = motion ? `${name}經過橘貓小站。` : '橘貓陪你等車。';
    page.classList.toggle('train-running',motion);
    page.classList.toggle('greeting',!motion);
    trainTimer = setTimeout(stopTrain,motion ? 9600 : 2000);
    updatePetControl();
  });
  function stopPet() {
    if (petTimer === null) return;
    clearTimeout(petTimer);
    petTimer = null;
    page.classList.remove('petting','greeting');
    if (!busy && $('error').hidden && !page.classList.contains('offering')) {
      $('bubble').textContent = '喵，今天也辛苦了。';
      $('announcement').textContent = '班表僅在本機處理，不會上傳。';
    }
    updatePetControl();
  }
  $('pet-cat').addEventListener('click',()=>{
    if ($('pet-cat').disabled || petTimer !== null) return;
    stopTrain();
    const motion = appearance.dataset.motion === 'on' && !reduced.matches;
    const greetings = ['喵，休息一下。','呼嚕，陪你等車。',appearance.dataset.theme === 'dark' ? '看，月亮出來了！' : '喵，花落在鬍鬚上了。'];
    const line = motion ? greetings[Math.floor(Math.random()*greetings.length)] : greetings[0];
    $('bubble').textContent = line;
    $('announcement').textContent = motion ? '橘貓瞇起眼睛。' + line : line;
    page.classList.add('greeting');
    world.greet();
    page.classList.toggle('petting',motion);
    petTimer = setTimeout(stopPet,motion ? 1100 : 2000);
    updatePetControl();
  });
  root.addEventListener('keydown',event=>{if(event.key==='Escape'){stopPet();stopTrain();}});
  $('preferences').addEventListener('click',()=>{stopPet();stopTrain();},{capture:true});

  function syncAppearance() {
    const dark = appearance.dataset.theme === 'dark';
    const motion = appearance.dataset.motion === 'on';
    host.dataset.theme = dark ? 'dark' : 'light';
    $('chapter').textContent = dark ? '月落無塵' : '花間一夢';
    $('theme').title = dark ? '切換日景' : '切換夜景';
    $('theme').setAttribute('aria-label', $('theme').title);
    $('theme').setAttribute('aria-pressed', String(dark));
    $('motion').setAttribute('aria-pressed', String(motion));
    $('motion').setAttribute('aria-label', reduced.matches ? '已依系統設定減少動畫' : motion ? '關閉動畫' : '啟用動畫');
    $('motion').disabled = reduced.matches;
    $('motion').title = $('motion').getAttribute('aria-label');
    page.classList.toggle('no-motion', !motion);
    if (!motion) { presentation?.abort(); stopPet(); stopTrain(); }
    pauseMotion();
  }
  function pauseMotion() {
    page.classList.toggle('paused', document.hidden || host.hidden);
    world.sync();
    if (document.hidden || host.hidden) {stopPet();stopTrain();}
    resetIdle();
  }
  new MutationObserver(syncAppearance).observe(appearance,{attributes:true,attributeFilter:['data-theme','data-motion']});
  document.addEventListener('visibilitychange',pauseMotion);
  syncAppearance();
  $('theme').addEventListener('click',()=>document.getElementById('theme-toggle').click());
  $('motion').addEventListener('click',()=>document.getElementById('motion-toggle').click());
  reduced.addEventListener('change',syncAppearance);

  function openWorkbench() {
    host.hidden = true;
    workbench.hidden = false;
    appearance.dataset.screen = 'workbench';
    pauseMotion();
    const target = hasReport() ? document.getElementById('results-title') : document.querySelector('#setup-fold summary');
    if (!hasReport()) document.getElementById('setup-fold').open = true;
    if (target.tagName !== 'SUMMARY') target.setAttribute('tabindex','-1');
    target.focus({preventScroll:true});
    if(hasReport() && matchMedia('(max-width:720px)').matches) target.scrollIntoView({block:'start'});
    else window.scrollTo(0,0);
  }
  document.getElementById('back-home').addEventListener('click',()=>{
    workbench.hidden = true;
    host.hidden = false;
    appearance.dataset.screen = 'landing';
    pauseMotion();
    $('choose').focus({preventScroll:true});
    window.scrollTo(0,0);
  });
  document.querySelector('.topbar .brand').addEventListener('click',()=>document.getElementById('back-home').click());
  $('open-workbench').addEventListener('click',openWorkbench);
  $('choose').addEventListener('click',()=>$('file').click());

  async function process(file) {
    if (busy || !file) return;
    busy = true;
    stopPet();
    stopTrain();
    clearOffering();
    page.classList.remove('confused');
    presentation = new AbortController();
    const signal = presentation.signal;
    if (appearance.dataset.motion !== 'on') presentation.abort();
    const source = $('dropzone').getBoundingClientRect();
    const destination = root.querySelector('.receiving-tray').getBoundingClientRect();
    const sheet = $('handoff-file');
    for (const [name,value] of Object.entries({
      'from-x':source.left+source.width/2-18, 'from-y':source.top+source.height/2-22,
      'to-x':destination.left+destination.width/2-18, 'to-y':destination.top-22
    })) sheet.style.setProperty('--'+name,value+'px');
    $('ready').hidden = true;
    $('working').hidden = false;
    $('error').hidden = true;
    $('open-workbench').disabled = true;
    $('stage-title').textContent = signal.aborted ? '橘貓正在整理班表' : '班表交給橘貓了';
    $('filename').textContent = file.name;
    $('bubble').textContent = '收到，交給我吧！';
    $('announcement').textContent = '讀取與計算中，資料留在本機。';
    page.classList.add('busy');
    if (!signal.aborted) page.classList.add('receiving');
    const received = waitForPresentation(800,signal).then(()=>{
      page.classList.remove('receiving');
      if (!signal.aborted) {
        $('stage-title').textContent = '橘貓正在整理班表';
        $('bubble').textContent = '一格一格，仔細整理。';
      }
    });
    const minimumWork = waitForPresentation(2100,signal);
    $('working').setAttribute('tabindex','-1');
    $('working').focus({preventScroll:true});
    try {
      // Give the busy state one paint before synchronous workbook parsing.
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const error = await importFile(file);
      if (error) throw new Error(error);
      if (hasReport()) {
        await Promise.all([received,minimumWork]);
        if (!signal.aborted) {
          page.classList.add('complete');
          $('stage-title').textContent = '好了，來核對一下！';
          $('bubble').textContent = '好了！';
          $('announcement').textContent = '計算完成，準備顯示結果。';
          await waitForPresentation(900,signal);
        }
      }
      openWorkbench();
    } catch(error) {
      page.classList.add('confused');
      $('bubble').textContent = '這是啥？我看不懂耶。';
      $('error').textContent = error.message || '無法讀取班表，請重新選擇 .xlsx 檔案。';
      $('error').hidden = false;
      $('announcement').textContent = '未完成讀取，請重新選檔。';
    } finally {
      presentation.abort();
      await received;
      presentation = null;
      busy = false;
      $('file').value = '';
      $('ready').hidden = false;
      $('working').hidden = true;
      $('open-workbench').disabled = false;
      page.classList.remove('busy','receiving','complete');
      updatePetControl();
      if ($('error').hidden) $('bubble').textContent = '喵，今天也辛苦了。';
      if ($('error').hidden) $('announcement').textContent = '班表僅在本機處理，不會上傳。';
      else $('choose').focus({preventScroll:true});
    }
  }
  $('file').addEventListener('change',e=>process(e.target.files[0]));
  let depth = 0;
  const drop = $('dropzone');
  function offerFile(active) {
    if (active) {stopPet();stopTrain();}
    drop.classList.toggle('drag-over', active);
    page.classList.toggle('offering', active);
    updatePetControl();
    if (!busy && $('error').hidden) $('bubble').textContent = active ? '放這裡，我接住！' : '喵，今天也辛苦了。';
  }
  function clearOffering() { depth = 0; offerFile(false); }
  host.addEventListener('dragover',e=>e.preventDefault());
  host.addEventListener('drop',e=>{e.preventDefault();clearOffering();});
  window.addEventListener('dragend',clearOffering);
  window.addEventListener('blur',()=>{if(depth)clearOffering();});
  drop.addEventListener('dragenter',e=>{
    e.preventDefault();
    if (busy || !Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    depth++;
    offerFile(true);
  });
  drop.addEventListener('dragleave',()=>{depth=Math.max(0,depth-1);if(!depth)offerFile(false);});
  drop.addEventListener('drop',e=>{
    e.preventDefault();clearOffering();
    if(busy)return;
    if(e.dataTransfer.files.length!==1){
      $('error').textContent='請一次放入一份 .xlsx 班表。';$('error').hidden=false;
      $('bubble').textContent='一次一份，我才接得住。';
      $('announcement').textContent='未完成讀取，請一次放入一份班表。';
      stopPet();stopTrain();updatePetControl();return;
    }
    process(e.dataTransfer.files[0]);
  });
}

