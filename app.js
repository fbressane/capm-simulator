let ALL=[];
let CURRENT=[];
let idx=0;
let mode='random';

const setup=document.getElementById('setup');
const quiz=document.getElementById('quiz');
const footer=document.getElementById('footer');
const qtext=document.getElementById('qtext');
const opts=document.getElementById('opts');

document.getElementById('modeRandom').onclick=()=>setMode('random');
document.getElementById('modeSeq').onclick=()=>setMode('seq');
document.getElementById('modePMBOK').onclick=()=>setMode('pmbok');

function setMode(m){
  mode=m;
  document.querySelectorAll('.segment button').forEach(b=>b.classList.remove('active'));
  document.getElementById('mode'+(m==='random'?'Random':m==='seq'?'Seq':'PMBOK')).classList.add('active');
}

document.getElementById('start').onclick=()=>{
  let qty=parseInt(document.getElementById('qty').value)||10;
  let pool=[...ALL];
  if(mode==='random') pool=shuffle(pool);
  if(mode==='pmbok') pool.sort((a,b)=>(a.pmbok7Order||99999)-(b.pmbok7Order||99999));
  CURRENT=pool.slice(0,qty);
  idx=0;
  setup.classList.add('hidden');
  quiz.classList.remove('hidden');
  footer.classList.remove('hidden');
  render();
};

document.getElementById('next').onclick=()=>{idx++;render();};

function render(){
  if(idx>=CURRENT.length){qtext.innerHTML='Fim 🎉';opts.innerHTML='';return;}
  let q=CURRENT[idx];
  qtext.innerHTML='<b>'+(idx+1)+'.</b> '+q.text;
  opts.innerHTML='';
  q.options.forEach((o,i)=>{
    let d=document.createElement('div');
    d.className='opt';
    d.innerText=o;
    d.onclick=()=>{
      d.classList.add(i===q.answer?'correct':'wrong');
    };
    opts.appendChild(d);
  });
}

function shuffle(a){for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}

fetch('questions.json').then(r=>r.json()).then(j=>ALL=j);
