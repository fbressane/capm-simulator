let ALL_QUESTIONS = [];

const elSetup = document.getElementById('setupCard');
const elQuiz = document.getElementById('quizCard');
const elFooter = document.getElementById('footerBar');

const elStatus = document.getElementById('status');

const elChipProgress = document.getElementById('chipProgress');
const elChipScore = document.getElementById('chipScore');
const elChipDomain = document.getElementById('chipDomain');

const elQMetaLeft = document.getElementById('qMetaLeft');
const elQMetaRight = document.getElementById('qMetaRight');
const elQText = document.getElementById('qText');
const elQOptions = document.getElementById('qOptions');
const elFeedback = document.getElementById('feedbackBox');
const elHint = document.getElementById('hintBox');
const elMiniInfo = document.getElementById('miniInfo');

const btnStart = document.getElementById('btnStart');
const btnNext = document.getElementById('btnNext');
const btnQuit = document.getElementById('btnQuit');
const btnResetTotals = document.getElementById('btnResetTotals');

const STORAGE_KEY = 'capm_mobile_session_v1';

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

function domainFromQuestion(q){
  // If questions.json already has tags like ["I"], use them:
  if (q.tags && q.tags.length && ['I','II','III','IV'].includes(q.tags[0])) return q.tags[0];

  // Otherwise infer by keywords (good enough for UX; can be improved later)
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

async function loadQuestions(){
  const res = await fetch('questions.json', { cache:'no-store' });
  if(!res.ok) throw new Error(`HTTP ${res.status}`);
  ALL_QUESTIONS = await res.json();
  setStatus(`Banco carregado: ${ALL_QUESTIONS.length} questões.`);
  renderChips();
}

let CURRENT = [];
let idx = 0;
let locked = false; // true after answering current question

function updateProgress(){
  elChipProgress.textContent = `${Math.min(idx+1, CURRENT.length)}/${CURRENT.length}`;
  elQMetaLeft.textContent = `Questão ${Math.min(idx+1, CURRENT.length)} de ${CURRENT.length}`;
}

function renderQuestion(){
  locked = false;
  btnNext.disabled = true;
  hide(elFeedback);
  elHint.textContent = 'Toque em uma alternativa para responder.';
  elQOptions.innerHTML = '';

  if(idx >= CURRENT.length){
    // finished
    elQText.textContent = 'Fim 🎉';
    elHint.textContent = 'Você terminou esta rodada. Toque em “Sair” para voltar e iniciar outra.';
    elChipDomain.textContent = 'Domínio: —';
    elQMetaRight.textContent = '';
    elMiniInfo.textContent = '';
    btnNext.disabled = true;
    return;
  }

  const q = CURRENT[idx];
  const domain = domainFromQuestion(q);
  elChipDomain.textContent = `Domínio: ${domain}`;
  elQMetaRight.textContent = 'Feedback imediato';
  elQText.textContent = q.text;

  const options = q.options || [];
  options.forEach((opt, optIdx) => {
    const div = document.createElement('div');
    div.className = 'opt';
    div.textContent = opt;
    div.addEventListener('click', () => onAnswer(optIdx));
    elQOptions.appendChild(div);
  });

  updateProgress();
  elMiniInfo.textContent = 'Dica: use “Palavra-chave” no início para treinar temas específicos.';
}

function onAnswer(chosenIdx){
  if(locked) return;
  locked = true;

  const q = CURRENT[idx];
  const correctIdx = q.answer;

  const domain = domainFromQuestion(q);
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
    session.byDomain[domain].c += 1;
    elFeedback.className = 'feedback ok';
    elFeedback.innerHTML = `✅ <b>Correto.</b>`;
  } else {
    session.wrong += 1;
    session.byDomain[domain].w += 1;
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
  // back to setup
  CURRENT = [];
  idx = 0;
  locked = false;
  hide(elQuiz);
  hide(elFooter);
  show(elSetup);
  elChipProgress.textContent = '0/0';
  elChipDomain.textContent = 'Domínio: —';
  elMiniInfo.textContent = '';
  setStatus(`Banco carregado: ${ALL_QUESTIONS.length} questões.`);
});

btnStart.addEventListener('click', () => {
  const domain = document.getElementById('domain').value;
  const keywords = document.getElementById('keywords').value;
  const qty = Math.max(2, Math.min(50, parseInt(document.getElementById('qty').value, 10) || 10));

  let pool = filterQuestions(domain, keywords);
  if(pool.length === 0){
    setStatus('Nenhuma questão encontrada com esses filtros.');
    return;
  }

  pool = shuffle(pool);
  const take = Math.min(qty, pool.length);
  CURRENT = pool.slice(0, take);
  idx = 0;

  hide(elSetup);
  show(elQuiz);
  show(elFooter);

  setStatus('');
  renderQuestion();
});

loadQuestions().catch(err => {
  console.error(err);
  setStatus('Erro ao carregar questions.json. Confirme que está na raiz do repositório.');
});
