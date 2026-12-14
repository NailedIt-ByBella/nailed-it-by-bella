import { firebaseConfig, MANAGERS } from './config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signOut } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, collection, doc, getDoc, setDoc, deleteDoc, onSnapshot, query, where, writeBatch } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const app=initializeApp(firebaseConfig),auth=getAuth(app),fs=getFirestore(app);
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'£'+(+n||0).toFixed(2);
const PHONES=[['Bella','07938694646'],["Becky (Bella's partner)",'07568723738']];
const PRICES=[['Normal nail polish',2],['Gel nail polish',3],['Biab nails (Builder gel)',5],['Extensions',3],['Simple design',1,'e.g. French tip, dots, stripes'],['Complex design',2,'e.g. objects, words'],['3D nail art',2],['Accessories',0.5,'e.g. gems, glitter']];
const STEPS=[
 {k:'loc',t:'Where would you like your nails done?',o:[['Sudbury',0],['Braintree',0]]},
 {k:'type',t:'Type of nails',o:[['Gel nails',3],['BIAB nails',5],['Normal nail polish',2]]},
 {k:'ext',t:'Extensions',o:[['No extensions',0],['Extensions',3]]},
 {k:'design',t:'Nail design',o:[['No design',0],['Simple design',1],['Complex design',2]]},
 {k:'art',t:'3D nail art',o:[['No 3D nail art',0],['3D nail art',2]]},
 {k:'acc',t:'Accessories',o:[['No accessories',0],['Gems',0.5],['Glitter',0.5],['Gems and glitter',1]]}
];
const START=new Date(2026,11,14),END=new Date(2027,11,14);
const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const nice=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})};
const today=()=>{const n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate())};

let me=null,manager=false,days={},bookings={},photos=[],choice={},pick=null,mBook=null,mView=null,adminSel=null;
let unsubs=[];

/* navigation */
const ready=()=>me&&me.emailVerified;
const show=name=>{
 const gated=['menu','book','date','sum','done','gallery','calendar','prices'];
 if(gated.includes(name)&&!ready())name=me?'verify':'signin';
 document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('on',s.id==='s-'+name));
 $('backrow').hidden=!['gallery','calendar','prices','book'].includes(name);
 if(name==='date')drawCal('cal-book');
 if(name==='calendar')drawCal('cal-view');
 scrollTo(0,0);
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)show(b.dataset.go)});
$('home').onclick=()=>show(ready()?'menu':'welcome');

/* prices and phones */
$('price-list').innerHTML=PRICES.map(p=>`<li><span>${p[0]}${p[2]?`<small>${p[2]}</small>`:''}</span><b>${money(p[1])}</b></li>`).join('');
$('phones').innerHTML=PHONES.map(([n,p])=>`<div class="phone"><span>${n}<br><a href="sms:${p}">${p.replace(/(\d{5})(\d{6})/,'$1 $2')}</a></span><button type="button" class="ghost" data-copy="${p}">Copy</button></div>`).join('');
$('phones').onclick=async e=>{const b=e.target.closest('[data-copy]');if(!b)return;try{await navigator.clipboard.writeText(b.dataset.copy);b.textContent='Copied'}catch{b.textContent=b.dataset.copy}};

/* accounts */
const okMail=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const backUrl=()=>({url:location.origin+location.pathname});
async function sendVerify(u){try{await sendEmailVerification(u,backUrl())}catch(e){if(e.code==='auth/too-many-requests')throw e;await sendEmailVerification(u)}}

$('f-signup').onsubmit=async e=>{e.preventDefault();const v=$('su-email').value.trim().toLowerCase(),p=$('su-pass').value,er=$('su-err');
 if(!okMail(v)){er.textContent='Please enter a valid email address.';return}
 if(p.length<6){er.textContent='Your password needs at least 6 characters.';return}
 er.textContent='Creating your account…';
 try{const c=await createUserWithEmailAndPassword(auth,v,p);await sendVerify(c.user);er.textContent='';$('v-email').textContent=v;show('verify')}
 catch(x){er.textContent=x.code==='auth/email-already-in-use'?'That email already has an account. Please sign in instead.':x.code==='auth/weak-password'?'Please choose a stronger password.':"Couldn't create your account. Please try again."}};

$('f-signin').onsubmit=async e=>{e.preventDefault();const v=$('si-email').value.trim().toLowerCase(),p=$('si-pass').value,er=$('si-err');
 if(!okMail(v)){er.textContent='Please enter a valid email address.';return}
 er.textContent='Signing you in…';
 try{const c=await signInWithEmailAndPassword(auth,v,p);er.textContent='';if(!c.user.emailVerified){$('v-email').textContent=v;show('verify')}}
 catch(x){er.textContent=['auth/invalid-credential','auth/user-not-found','auth/wrong-password','auth/invalid-email'].includes(x.code)?"That email or password is wrong. Please check it's typed correctly. If you're new, please sign up instead.":x.code==='auth/too-many-requests'?'Too many tries. Please wait a few minutes and try again.':"Couldn't sign you in. Please try again."}};

$('forgot').onclick=async()=>{const v=$('si-email').value.trim().toLowerCase(),er=$('si-err');
 if(!okMail(v)){er.textContent='Type your email above first, then tap Forgot your password.';return}
 try{await sendPasswordResetEmail(auth,v)}catch{}
 er.textContent="If that email has an account, we've sent a link to reset your password."};

$('v-go').onclick=async()=>{const er=$('v-err');if(!auth.currentUser)return show('signin');
 await auth.currentUser.reload();
 if(auth.currentUser.emailVerified){await auth.currentUser.getIdToken(true);er.textContent='';start(auth.currentUser)}
 else er.textContent="Your email isn't verified yet. Open the link in the email, then tap Continue."};
$('v-resend').onclick=async()=>{const er=$('v-err');try{await sendVerify(auth.currentUser);er.textContent='Sent again. Check your inbox and junk folder.'}catch{er.textContent='Please wait a minute before sending again.'}};

onAuthStateChanged(auth,u=>{
 unsubs.forEach(f=>f());unsubs=[];me=u;manager=false;
 if(!u){$('who').innerHTML='';show('welcome');return}
 if(!u.emailVerified){$('v-email').textContent=u.email;show('verify');return}
 start(u);
});

async function start(u){
 try{await u.getIdToken(true)}catch{}
 me=u;manager=MANAGERS.map(x=>x.toLowerCase()).includes((u.email||'').toLowerCase());
 $('who').innerHTML=`<span>${esc(u.email)}</span>${manager?'<span class="badge">Manager</span>':''}<button type="button" class="ghost" id="out">Sign out</button>`;
 $('out').onclick=()=>signOut(auth);
 $('mgr').hidden=!manager;$('up').hidden=!manager;
 unsubs.forEach(f=>f());unsubs=[];
 unsubs.push(onSnapshot(collection(fs,'days'),q=>{days={};q.forEach(d=>days[d.id]=d.data());redraw()},()=>{$('sys').textContent="Couldn't load the calendar. Please refresh."}));
 unsubs.push(onSnapshot(collection(fs,'gallery'),q=>{photos=q.docs.map(d=>({id:d.id,...d.data()})).filter(p=>typeof p.thumb==='string'&&p.thumb.startsWith('data:image/')).sort((a,b)=>(b.at||0)-(a.at||0));drawGal()},()=>{}));
 const bq=manager?collection(fs,'bookings'):query(collection(fs,'bookings'),where('uid','==',u.uid));
 unsubs.push(onSnapshot(bq,q=>{bookings={};q.forEach(d=>bookings[d.id]=d.data());drawMine();drawMgr();if(adminSel)adminDay()},()=>{}));
 show('menu');
}
function redraw(){drawMine();drawMgr();if($('s-date').classList.contains('on'))drawCal('cal-book');if($('s-calendar').classList.contains('on')){drawCal('cal-view');if(adminSel)adminDay()}}

/* booking form */
$('f-book').innerHTML=STEPS.map(s=>`<div class="step"><h3>${s.t}</h3><div class="chips">${s.o.map((o,i)=>`<label class="chip"><input type="radio" name="${s.k}" value="${i}"><span>${o[0]}${o[1]?` <em>+${money(o[1])}</em>`:''}</span></label>`).join('')}</div></div>`).join('');
const calc=()=>{let t=0,all=true;choice={};for(const s of STEPS){const c=$('f-book').querySelector(`input[name=${s.k}]:checked`);if(!c){all=false;continue}const o=s.o[+c.value];choice[s.k]=o[0];t+=o[1]}choice.total=t;$('tot').textContent=money(t);$('to-date').disabled=!all;$('to-date').textContent=all?'Choose a day':'Pick an option in each step'};
$('f-book').addEventListener('change',calc);calc();
$('to-date').onclick=()=>{pick=null;$('to-sum').disabled=true;$('date-err').textContent='';show('date')};

/* calendar */
const status=k=>days[k]?.status||'free';
function drawCal(id){
 const book=id==='cal-book',el=$(id),t=today(),first=t>START?t:START;
 let m=book?mBook:mView;if(!m)m=new Date(first.getFullYear(),first.getMonth(),1);
 const minM=new Date(first.getFullYear(),first.getMonth(),1),maxM=new Date(END.getFullYear(),END.getMonth(),1);
 if(m<minM)m=minM;if(m>maxM)m=maxM;if(book)mBook=m;else mView=m;
 const y=m.getFullYear(),mo=m.getMonth(),lead=(new Date(y,mo,1).getDay()+6)%7,n=new Date(y,mo+1,0).getDate();
 let cells='';for(let i=0;i<lead;i++)cells+='<span></span>';
 for(let d=1;d<=n;d++){const dt=new Date(y,mo,d),k=key(dt),out=dt<first||dt>END,st=status(k);
  const cls=out?'off':st==='booked'?'full':st==='blocked'?'block':'free';
  const lab=nice(k)+(out?', unavailable':st==='free'?', free':st==='booked'?', booked':', closed');
  cells+=`<button type="button" class="day ${cls}${(book?pick:adminSel)===k?' sel':''}" data-k="${k}" aria-label="${lab}" ${out||(book&&st!=='free')||(!book&&!manager)?'disabled':''}>${d}</button>`}
 el.innerHTML=`<div class="cal-head"><button type="button" class="ghost" data-mv="-1" aria-label="Previous month" ${m<=minM?'disabled':''}>‹</button><strong>${m.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</strong><button type="button" class="ghost" data-mv="1" aria-label="Next month" ${m>=maxM?'disabled':''}>›</button></div><div class="grid">${['Mo','Tu','We','Th','Fr','Sa','Su'].map(x=>`<span class="dow">${x}</span>`).join('')}${cells}</div><div class="key"><span><i></i>Free</span><span><i style="background:var(--deep)"></i>Booked</span><span><i style="background:var(--line);border-color:var(--line)"></i>Closed</span></div>${!book&&manager?'<p class="note" style="margin:10px 0 0">Manager: tap a day to close it, reopen it or see its booking.</p>':''}`;
}
for(const id of ['cal-book','cal-view'])$(id).addEventListener('click',e=>{
 const mv=e.target.closest('[data-mv]'),book=id==='cal-book';
 if(mv){const m=book?mBook:mView,nm=new Date(m.getFullYear(),m.getMonth()+ +mv.dataset.mv,1);if(book)mBook=nm;else mView=nm;drawCal(id);return}
 const d=e.target.closest('[data-k]');if(!d||d.disabled)return;
 if(book){pick=d.dataset.k;$('to-sum').disabled=false;$('date-err').textContent='You picked '+nice(pick)+'.';drawCal(id)}
 else{adminSel=d.dataset.k;drawCal(id);adminDay()}
});
$('to-sum').onclick=()=>{
 const rows=[['Location',choice.loc],['Nails',choice.type],['Extensions',choice.ext],['Design',choice.design],['3D art',choice.art],['Accessories',choice.acc],['Day',nice(pick)],['Total',money(choice.total)+' (pay in person)']];
 $('sum-list').innerHTML=rows.map(r=>`<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('');$('sum-err').textContent='';show('sum')};

$('confirm').onclick=async()=>{
 const b=$('confirm');b.disabled=true;$('sum-err').textContent='Saving…';
 try{
  try{await me.getIdToken(true)}catch{}
  if((await getDoc(doc(fs,'days',pick))).exists()){$('sum-err').textContent='';b.disabled=false;pick=null;$('date-err').textContent='Sorry, that day was just taken. Please pick another.';show('date');return}
  const code='NB-'+pick.slice(5).replace('-','')+'-'+Math.random().toString(36).slice(2,5).toUpperCase();
  const batch=writeBatch(fs);
  batch.set(doc(fs,'days',pick),{status:'booked',uid:me.uid,at:Date.now()});
  batch.set(doc(fs,'bookings',pick),{ref:code,date:pick,uid:me.uid,email:me.email,loc:choice.loc,type:choice.type,ext:choice.ext,design:choice.design,art:choice.art,acc:choice.acc,total:choice.total,at:Date.now()});
  await batch.commit();
  $('done-ref').textContent=code;b.disabled=false;$('sum-err').textContent='';show('done');
 }catch(x){b.disabled=false;let taken=false;try{taken=(await getDoc(doc(fs,'days',pick))).exists()}catch{}
  $('sum-err').textContent=taken?'Sorry, that day is no longer free. Please go back and pick another.':x.code==='permission-denied'?"We couldn't confirm your account. Please sign out, sign back in, and try again.":"Couldn't save the booking. Please try again, or message us."}
};

/* customer's own bookings */
function drawMine(){
 const t=key(today()),list=Object.values(bookings).filter(x=>x.uid===me?.uid&&x.date>=t&&days[x.date]?.status==='booked').sort((a,b)=>a.date<b.date?-1:1);
 $('mine').hidden=!list.length;$('mine-list').innerHTML=list.map(x=>`<li>${esc(nice(x.date))}, ${esc(x.loc)}, ref ${esc(x.ref)}</li>`).join('');
}

/* manager */
function drawMgr(){
 if(!manager)return;const t=key(today());
 const list=Object.values(bookings).filter(d=>d.date>=t).sort((a,b)=>a.date<b.date?-1:1);
 $('mgr-list').innerHTML=list.length?list.map(d=>`<div class="bk"><p><strong>${esc(nice(d.date))}</strong><br>${esc(d.loc)}, ${esc(d.type)}, ${esc(d.ext)}, ${esc(d.design)}, ${esc(d.art)}, ${esc(d.acc)}<br>Ref ${esc(d.ref)}, ${money(d.total)}<br><span class="note">${esc(d.email)}</span></p><button type="button" class="ghost" data-cancel="${esc(d.date)}">Cancel booking</button></div>`).join(''):'<p class="note">No upcoming bookings yet.</p>';
}
async function cancelDay(date){const batch=writeBatch(fs);batch.delete(doc(fs,'days',date));batch.delete(doc(fs,'bookings',date));await batch.commit()}
$('mgr-list').onclick=async e=>{const b=e.target.closest('[data-cancel]');if(!b)return;
 if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Tap again to cancel';return}
 b.disabled=true;try{await cancelDay(b.dataset.cancel)}catch{b.disabled=false;b.textContent="Couldn't cancel, try again"}};
function adminDay(){
 const p=$('admin-day'),k=adminSel,d=days[k],bk=bookings[k];p.hidden=false;
 if(d?.status==='booked'){p.innerHTML=`<strong>${esc(nice(k))}</strong>${bk?`<dl style="margin-top:8px">${[['Ref',bk.ref],['Email',bk.email],['Location',bk.loc],['Nails',bk.type],['Extensions',bk.ext],['Design',bk.design],['3D art',bk.art],['Accessories',bk.acc],['Total',money(bk.total)]].map(r=>`<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>`:'<p>Booked.</p>'}<div class="btns"><button type="button" class="ghost" data-act="free">Cancel booking and free this day</button></div>`}
 else if(d?.status==='blocked'){p.innerHTML=`<strong>${esc(nice(k))}</strong><p>This day is closed.</p><button type="button" data-act="free">Reopen this day</button>`}
 else{p.innerHTML=`<strong>${esc(nice(k))}</strong><p>This day is free.</p><button type="button" data-act="block">Close this day</button>`}
}
$('admin-day').onclick=async e=>{const a=e.target.closest('[data-act]');if(!a)return;a.disabled=true;
 try{if(a.dataset.act==='free')await cancelDay(adminSel);else await setDoc(doc(fs,'days',adminSel),{status:'blocked',at:Date.now()})}catch{a.disabled=false;$('sys').textContent="Couldn't update that day."}};

/* gallery */
function drawGal(){
 $('gal').innerHTML=photos.length?photos.map((p,i)=>`<div class="ph"><button type="button" data-i="${i}" aria-label="Open photo ${i+1}"><img src="${esc(p.thumb)}" alt="Nail set ${i+1}" loading="lazy"></button>${manager?`<button type="button" class="del ghost" data-del="${esc(p.id)}">Remove</button>`:''}</div>`).join(''):'<div class="empty">Photos coming soon.</div>';
}
$('gal').onclick=async e=>{
 const del=e.target.closest('[data-del]');
 if(del){if(del.dataset.sure!=='1'){del.dataset.sure='1';del.textContent='Tap again';return}
  try{await deleteDoc(doc(fs,'photos',del.dataset.del));await deleteDoc(doc(fs,'gallery',del.dataset.del))}catch{$('up-msg').textContent="Couldn't remove that photo."}return}
 const b=e.target.closest('[data-i]');if(b)openLb(+b.dataset.i)};
async function shrink(file,max,q){
 const url=URL.createObjectURL(file);
 try{const im=new Image();im.src=url;await im.decode();
  const s=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
  c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',q)}finally{URL.revokeObjectURL(url)}}
async function fit(file,tries,limit){let out='';for(const[m,q]of tries){out=await shrink(file,m,q);if(out.length<limit)return out}throw new Error('photo-too-big')}
$('up-in').onchange=async e=>{
 const files=[...e.target.files],msg=$('up-msg');let done=0,fails=[];
 try{await me.getIdToken(true)}catch{}
 for(const f of files){msg.textContent=`Uploading ${done+fails.length+1} of ${files.length}…`;
  let stage='reading';
  try{const thumb=await fit(f,[[420,.72],[320,.6]],200000);
   const full=await fit(f,[[1600,.8],[1280,.75],[1024,.7],[800,.65]],700000);
   const id=Date.now().toString(36)+Math.random().toString(36).slice(2,6);
   stage='saving';
   await setDoc(doc(fs,'photos',id),{full});await setDoc(doc(fs,'gallery',id),{thumb,at:Date.now()});done++}
  catch(err){const why=err?.code==='permission-denied'?'not allowed (manager check failed)':stage==='reading'?"couldn't read this photo":(err?.code||err?.message||'unknown error');fails.push(`${f.name}: ${why}`)}}
 msg.textContent=(done?`Added ${done} photo${done>1?'s':''}. `:'')+(fails.length?`Problem with ${fails.join('; ')}`:'');e.target.value=''};

/* lightbox */
let li=0,sc=1,tx=0,ty=0,pinch0=0,sc0=1,last=null,swipeX=null;const pts=new Map(),img=$('lb-img'),full={};
const apply=()=>{img.style.transform=`translate(calc(-50% + ${tx}px),calc(-50% + ${ty}px)) scale(${sc})`};
const zoom=f=>{sc=Math.min(6,Math.max(1,sc*f));if(sc===1){tx=ty=0}apply()};
async function openLb(i){
 if(!photos.length)return;li=(i+photos.length)%photos.length;sc=1;tx=ty=0;const p=photos[li];
 img.src=full[p.id]||p.thumb;apply();$('lb').classList.add('on');$('lb-x').focus();
 if(!full[p.id]){try{const s=await getDoc(doc(fs,'photos',p.id)),f=s.data()?.full;if(typeof f==='string'&&f.startsWith('data:image/')){full[p.id]=f;if(photos[li]?.id===p.id)img.src=f}}catch{}}
}
const closeLb=()=>$('lb').classList.remove('on');
$('lb-x').onclick=closeLb;$('lb-in').onclick=()=>zoom(1.5);$('lb-out').onclick=()=>zoom(1/1.5);
$('lb-prev').onclick=()=>openLb(li-1);$('lb-next').onclick=()=>openLb(li+1);
$('lb').addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?1.15:1/1.15)},{passive:false});
img.addEventListener('dblclick',()=>{if(sc>1){sc=1;tx=ty=0;apply()}else zoom(2.5)});
$('lb').addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});$('lb').setPointerCapture(e.pointerId);
 if(pts.size===2){const[a,b]=[...pts.values()];pinch0=Math.hypot(a.x-b.x,a.y-b.y);sc0=sc;swipeX=null}else{last={x:e.clientX,y:e.clientY};swipeX=e.clientX}});
$('lb').addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pts.size===2){const[a,b]=[...pts.values()];sc=Math.min(6,Math.max(1,sc0*Math.hypot(a.x-b.x,a.y-b.y)/pinch0));if(sc===1){tx=ty=0}apply()}
 else if(last&&sc>1){tx+=e.clientX-last.x;ty+=e.clientY-last.y;last={x:e.clientX,y:e.clientY};apply()}});
const up=e=>{pts.delete(e.pointerId);if(!pts.size&&swipeX!==null&&sc===1){const dx=e.clientX-swipeX;if(Math.abs(dx)>60)openLb(li+(dx<0?1:-1))}if(!pts.size)swipeX=null;last=null};
$('lb').addEventListener('pointerup',up);$('lb').addEventListener('pointercancel',up);
document.addEventListener('keydown',e=>{if(!$('lb').classList.contains('on'))return;if(e.key==='Escape')closeLb();if(e.key==='ArrowRight')openLb(li+1);if(e.key==='ArrowLeft')openLb(li-1);if(e.key==='+'||e.key==='=')zoom(1.5);if(e.key==='-')zoom(1/1.5)});

