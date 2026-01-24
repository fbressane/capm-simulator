let ALL_QUESTIONS = [];

const elSetup = document.getElementById('setupCard');
const elQuiz = document.getElementById('quizCard');
const elFooter = document.getElementById('footerBar');

const elStatus = document.getElementById('status');
const elModeHint = document.getElementById('modeHint');

const elChipProgress = document.getElementById('chipProgress');
const elChipScore = document.getElementById('chipScore');
const elChipDomain = document.getElementById('chipDomain');

const elQMetaLeft = document.getElementById('qMetaLeft');
const elQMetaRight = document.getElementById('qMetaRight');
const elQText = document.getElementById('qText');
const elQOptions = document.getElementById('qOptions');
const elFeedback = document.getElementById('feedbackBox');
const elHint = document.getElementById('hintBox');

const btnStart = document.getElementById('btnStart');
const btnNext = document.getElementById('btnNext');
const btnQuit = document.getElementById('btnQuit');
const btnResetTotals = document.getElementById('btnResetTotals');

const btnModeRandom = document.getElementById('modeRandom');
const btnModeSeq = document.getElementById('modeSeq');
const btnModePMBOK = document.getElementById('modePMBOK');

const STORAGE_KEY = 'capm_mobile_session_v2';
const PREF_KEY = 'capm_order_mode_v2';

function setStatus(msg){ elStatus.textContent = msg || ''; }
function show(el){ el.classList.remove('hidden'); }
function hide(el){ el.classList.add('hidden'); }

function shuffle(arr){
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function loadSession(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return { correct:0, wrong:0, byDomain:{I:{c:0,w:0},II:{c:0,w:0},III:{c:0,w:0},IV:{c:0,w:0}} };
    const obj = JSON.parse(raw);
    if(!obj.byDomain) obj.byDomain = {I:{c:0,w:0},II:{c:0,w:0},III:{c:0,w:0},IV:{c:0,w:0}};
    return obj;
  }catch{
    return { correct:0, wrong:0, byDomain:{I:{c:0,w:0},II:{c:0,w:0},III:{c:0,w:0},IV:{c:0,w:0}} };
  }
}
function saveSession(s){ localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); }
function resetSession(){
  const zero = { correct:0, wrong:0, byDomain:{I:{c:0,w:0},II:{c:0,w:0},III:{c:0,w:0},IV:{c:0,w:0}} };
  saveSession(zero);
  renderChips();
}
btnResetTotals.addEventListener('click', resetSession);

function renderChips(){
  const s = loadSession();
  elChipScore.textContent = `${s.correct} ✓ · ${s.wrong} ✕`;
}

// --- Domínios (ECO): usa q.tags[0] se existir, senão heurística.
function domainFromQuestion(q){
  if (q.tags && q.tags.length && ['I','II','III','IV'].includes(q.tags[0])) return q.tags[0];

  const hay = (q.text + ' ' + (q.options||[]).join(' ')).toLowerCase();
  const hasAny = (arr) => arr.some(k => hay.includes(k));

  const agile = ['agile','scrum','sprint','kanban','product owner','scrum master','retrospective','backlog','user story','velocity'];
  const ba = ['requirement','requirements','acceptance criteria','traceability','business case','benefit','value','elicitation','use case'];
  const pred = ['wbs','work breakdown structure','critical path','float','baseline','schedule baseline','cost baseline','procurement','contract','earned value','cpi','spi','eac','etc','vac'];

  if (hasAny(agile)) return 'III';
  if (hasAny(ba)) return 'IV';
  if (hasAny(pred)) return 'II';
  return 'I';
}

function filterQuestions(domain, keywords){
  let items = ALL_QUESTIONS.slice();

  if (domain && domain !== 'all'){
    items = items.filter(q => domainFromQuestion(q) === domain);
  }

  if (keywords && keywords.trim()){
    const tokens = keywords.toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
    items = items.filter(q => {
      const hay = (q.text + ' ' + (q.options||[]).join(' ')).toLowerCase();
      return tokens.every(t => hay.includes(t));
    });
  }

  return items;
}

// ----------- ORDEM: random | seq | pmbok7 -----------
let orderMode = localStorage.getItem(PREF_KEY) || 'random';

function setOrderMode(mode){
  orderMode = mode;
  localStorage.setItem(PREF_KEY, mode);

  btnModeRandom.classList.toggle('active', mode === 'random');
  btnModeSeq.classList.toggle('active', mode === 'seq');
  btnModePMBOK.classList.toggle('active', mode === 'pmbok7');

  if(mode === 'random') elModeHint.textContent = 'Aleatório: embaralha as perguntas a cada rodada.';
  if(mode === 'seq') elModeHint.textContent = 'Sequencial: segue a ordem do seu arquivo (Question #1, #2, #3...).';
  if(mode === 'pmbok7') elModeHint.textContent = 'PMBOK 7: ordena por pmbok7Order (se existir). Se não existir, cai para Sequencial.';
}
btnModeRandom.addEventListener('click', ()=>setOrderMode('random'));
btnModeSeq.addEventListener('click', ()=>setOrderMode('seq'));
btnModePMBOK.addEventListener('click', ()=>setOrderMode('pmbok7'));

function applyOrder(list){
  if(orderMode === 'random') return shuffle(list);
  if(orderMode === 'seq') return list.slice();

  const hasAny = list.some(q => typeof q.pmbok7Order === 'number');
  if(!hasAny){
    setStatus('Modo PMBOK 7: seu questions.json ainda não tem "pmbok7Order". Usando Sequencial por enquanto.');
    return list.slice();
  }

  return list.slice().sort((a,b) => {
    const ao = (typeof a.pmbok7Order === 'number') ? a.pmbok7Order : Number.MAX_SAFE_INTEGER;
    const bo = (typeof b.pmbok7Order === 'number') ? b.pmbok7Order : Number.MAX_SAFE_INTEGER;
    return ao - bo;
  });
}

// ----------- QUIZ 1-pergunta -----------
let CURRENT = [];
let idx = 0;
let locked = false;

function updateProgress(){
  elChipProgress.textContent = `${Math.min(idx+1, CURRENT.length)}/${CURRENT.length}`;
  elQMetaLeft.textContent = `Questão ${Math.min(idx+1, CURRENT.length)} de ${CURRENT.length}`;

  const q = CURRENT[idx];
  if(!q){ elChipDomain.textContent = 'Domínio: —'; return; }

  const d = domainFromQuestion(q);
  elChipDomain.textContent = `Domínio: ${d}`;
}

function renderQuestion(){
  locked = false;
  btnNext.disabled = true;
  hide(elFeedback);
  elHint.textContent = 'Toque em uma alternativa para responder.';
  elQOptions.innerHTML = '';

  if(idx >= CURRENT.length){
    elQText.textContent = 'Fim 🎉';
    elQMetaRight.textContent = '';
    elHint.textContent = 'Rodada finalizada. Toque em “Sair” para iniciar outra.';
    btnNext.disabled = true;
    updateProgress();
    return;
  }

  const q = CURRENT[idx];

  if(orderMode === 'pmbok7' && typeof q.pmbok7Order === 'number'){
    const p = (typeof q.pmbok7Principle === 'number') ? ` · Princípio ${q.pmbok7Principle}` : '';
    elQMetaRight.textContent = `PMBOK7 #${q.pmbok7Order}${p}`;
  } else {
    elQMetaRight.textContent = (orderMode === 'seq') ? 'Sequencial' : 'Aleatório';
  }

  elQText.textContent = q.text;

  (q.options || []).forEach((opt, optIdx) => {
    const div = document.createElement('div');
    div.className = 'opt';
    div.textContent = opt;
    div.addEventListener('click', () => onAnswer(optIdx));
    elQOptions.appendChild(div);
  });

  updateProgress();
}

function onAnswer(chosenIdx){
  if(locked) return;
  locked = true;

  const q = CURRENT[idx];
  const correctIdx = q.answer;

  const d = domainFromQuestion(q);
  const session = loadSession();

  const optionEls = Array.from(elQOptions.querySelectorAll('.opt'));
  optionEls.forEach((el, i) => {
    el.style.pointerEvents = 'none';
    if(i === correctIdx) el.classList.add('correct');
    if(i === chosenIdx && chosenIdx !== correctIdx) el.classList.add('wrong');
    if(i !== correctIdx && i !== chosenIdx) el.classList.add('dim');
  });

  const ok = chosenIdx === correctIdx;
  if(ok){
    session.correct += 1;
    session.byDomain[d].c += 1;
    elFeedback.className = 'feedback ok';
    elFeedback.innerHTML = `✅ <b>Correto.</b>`;
  } else {
    session.wrong += 1;
    session.byDomain[d].w += 1;
    elFeedback.className = 'feedback bad';
    elFeedback.innerHTML = `❌ <b>Errado.</b><br>Correta: <b>${q.options[correctIdx]}</b>`;
  }

  saveSession(session);
  renderChips();

  show(elFeedback);
  elHint.textContent = 'Pronto! Toque em “Próxima” para continuar.';
  btnNext.disabled = false;
}

btnNext.addEventListener('click', () => {
  if(!locked) return;
  idx += 1;
  renderQuestion();
});

btnQuit.addEventListener('click', () => {
  CURRENT = [];
  idx = 0;
  locked = false;
  hide(elQuiz);
  hide(elFooter);
  show(elSetup);
  elChipProgress.textContent = '0/0';
  elChipDomain.textContent = 'Domínio: —';
  setStatus(`Banco carregado: ${ALL_QUESTIONS.length} questões.`);
});

btnStart.addEventListener('click', () => {
  const domain = document.getElementById('domain').value;
  const keywords = document.getElementById('keywords').value;
  const qty = Math.max(2, Math.min(200, parseInt(document.getElementById('qty').value, 10) || 10));

  let pool = filterQuestions(domain, keywords);
  if(pool.length === 0){
    setStatus('Nenhuma questão encontrada com esses filtros.');
    return;
  }

  pool = applyOrder(pool);
  const take = Math.min(qty, pool.length);

  CURRENT = pool.slice(0, take);
  idx = 0;

  hide(elSetup);
  show(elQuiz);
  show(elFooter);

  renderQuestion();
});

async function loadQuestions(){
  const res = await fetch('questions.json', { cache:'no-store' });
  if(!res.ok) throw new Error(`HTTP ${res.status}`);
  ALL_QUESTIONS = await res.json();
  setStatus(`Banco carregado: ${ALL_QUESTIONS.length} questões.`);
  renderChips();
  setOrderMode(orderMode);
}
loadQuestions().catch(err => {
  console.error(err);
  setStatus('Erro ao carregar questions.json. Confirme que está na raiz do repositório.');
});
