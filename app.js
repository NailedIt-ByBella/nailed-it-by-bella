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

let me=null,manager=false,days={},slots={},bookings={},photos=[],choice={},pickDay=null,pickSlot=null,mBook=null,mView=null,viewDay=null;
let unsubs=[];

/* navigation */
const ready=()=>!!me;
const show=name=>{
 const gated=['menu','book','date','sum','done','gallery','calendar','prices'];
 if(gated.includes(name)&&!ready())name=me?'verify':'signin';
 document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('on',s.id==='s-'+name));
 $('backrow').hidden=!['gallery','calendar','prices','book'].includes(name);
 if(name==='date'){drawCal('cal-book');drawBookSlots()}
 if(name==='calendar'){drawCal('cal-view');drawViewSlots()}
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
 try{const c=await createUserWithEmailAndPassword(auth,v,p);try{await sendVerify(c.user)}catch{}er.textContent='';start(c.user)}
 catch(x){er.textContent=x.code==='auth/email-already-in-use'?'That email already has an account. Please sign in instead.':x.code==='auth/weak-password'?'Please choose a stronger password.':"Couldn't create your account. Please try again."}};

$('f-signin').onsubmit=async e=>{e.preventDefault();const v=$('si-email').value.trim().toLowerCase(),p=$('si-pass').value,er=$('si-err');
 if(!okMail(v)){er.textContent='Please enter a valid email address.';return}
 er.textContent='Signing you in…';
 try{await signInWithEmailAndPassword(auth,v,p);er.textContent=''}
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
 start(u);
});

async function start(u){
 try{await u.getIdToken(true)}catch{}
 me=u;manager=u.emailVerified&&MANAGERS.map(x=>x.toLowerCase()).includes((u.email||'').toLowerCase());
 $('who').innerHTML=`<span>${esc(u.email)}</span>${manager?'<span class="badge">Manager</span>':''}<button type="button" class="ghost" id="out">Sign out</button>`;
 $('out').onclick=()=>signOut(auth);
 $('mgr').hidden=!manager;$('up').hidden=!manager;
 unsubs.forEach(f=>f());unsubs=[];
 unsubs.push(onSnapshot(collection(fs,'days'),q=>{days={};q.forEach(d=>days[d.id]=d.data());redraw()},()=>{$('sys').textContent="Couldn't load the calendar. Please refresh."}));
 unsubs.push(onSnapshot(collection(fs,'slots'),q=>{slots={};q.forEach(d=>slots[d.id]=d.data());redraw()},()=>{}));
 unsubs.push(onSnapshot(collection(fs,'gallery'),q=>{photos=q.docs.map(d=>({id:d.id,...d.data()})).filter(p=>typeof p.thumb==='string'&&p.thumb.startsWith('data:image/')).sort((a,b)=>(b.at||0)-(a.at||0));drawGal()},()=>{}));
 const bq=manager?collection(fs,'bookings'):query(collection(fs,'bookings'),where('uid','==',u.uid));
 unsubs.push(onSnapshot(bq,q=>{bookings={};q.forEach(d=>bookings[d.id]=d.data());redraw()},()=>{}));
 show('menu');
}
function redraw(){drawMine();drawMgr();if($('s-date').classList.contains('on')){drawCal('cal-book');drawBookSlots()}if($('s-calendar').classList.contains('on')){drawCal('cal-view');drawViewSlots()}}

/* booking form */
$('f-book').innerHTML=STEPS.map(s=>`<div class="step"><h3>${s.t}</h3><div class="chips">${s.o.map((o,i)=>`<label class="chip"><input type="radio" name="${s.k}" value="${i}"><span>${o[0]}${o[1]?` <em>+${money(o[1])}</em>`:''}</span></label>`).join('')}</div></div>`).join('');
const calc=()=>{let t=0,all=true;choice={};for(const s of STEPS){const c=$('f-book').querySelector(`input[name=${s.k}]:checked`);if(!c){all=false;continue}const o=s.o[+c.value];choice[s.k]=o[0];t+=o[1]}choice.total=t;$('tot').textContent=money(t);$('to-date').disabled=!all;$('to-date').textContent=all?'Choose a day':'Pick an option in each step'};
$('f-book').addEventListener('change',calc);calc();
$('to-date').onclick=()=>{pickDay=pickSlot=null;$('to-sum').disabled=true;$('date-err').textContent='';show('date');drawBookSlots()};

/* time slots */
const SLOTS=[['0900','9:00am'],['1200','12:00pm'],['1600','4:00pm']];
const slotLabel=c=>(SLOTS.find(x=>x[0]===c)||[c,c])[1];
const sid=(d,c)=>d+'_'+c;
function slotState(d,c){
 const dy=days[d];if(dy?.status==='blocked')return'closed';if(dy?.status==='booked')return'booked';
 const x=slots[sid(d,c)];if(x?.status==='booked')return'booked';if(x?.status==='blocked')return'closed';
 const n=new Date();if(d===key(n)&&n.getHours()*100+n.getMinutes()>=+c)return'closed';
 return'free'}
function dayState(d){const st=SLOTS.map(x=>slotState(d,x[0])),f=st.filter(x=>x==='free').length;
 return f===SLOTS.length?'free':f?'some':st.includes('booked')?'full':'block'}
const TAG={free:'Free',booked:'Booked',closed:'Closed'};
{const st=document.createElement('style');st.textContent=`.day.some{background:var(--pink);border-color:var(--deep)}
.slots{margin-top:14px;border:2px solid var(--line);border-radius:24px;padding:16px 18px}
.slots h3{margin:0 0 6px;font-size:18px}
.sl{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 0;border-top:2px solid var(--line)}
.sl b{font-size:19px}.sl.sel{background:var(--pink);border-radius:16px;padding-inline:12px}
.sl button{min-height:44px;padding:6px 16px}.sl .info{flex-basis:100%;font-size:14px;margin:0}
.tag{border-radius:999px;padding:4px 12px;font-size:14px;font-weight:700}
.tag.free{border:2px solid var(--deep);color:var(--deep)}.tag.booked{background:var(--deep);color:#fff}.tag.closed{background:var(--line);color:var(--mute)}`;document.head.append(st)}
const bookPanel=document.createElement('div');bookPanel.className='slots';bookPanel.hidden=true;$('cal-book').after(bookPanel);
const viewPanel=$('admin-day');viewPanel.className='slots';

/* calendar */
function drawCal(id){
 const book=id==='cal-book',el=$(id),t=today(),first=t>START?t:START;
 let m=book?mBook:mView;if(!m)m=new Date(first.getFullYear(),first.getMonth(),1);
 const minM=new Date(first.getFullYear(),first.getMonth(),1),maxM=new Date(END.getFullYear(),END.getMonth(),1);
 if(m<minM)m=minM;if(m>maxM)m=maxM;if(book)mBook=m;else mView=m;
 const y=m.getFullYear(),mo=m.getMonth(),lead=(new Date(y,mo,1).getDay()+6)%7,n=new Date(y,mo+1,0).getDate();
 const LAB={free:'all times free',some:'some times free',full:'fully booked',block:'closed'};
 let cells='';for(let i=0;i<lead;i++)cells+='<span></span>';
 for(let d=1;d<=n;d++){const dt=new Date(y,mo,d),k=key(dt),out=dt<first||dt>END,st=out?'off':dayState(k);
  cells+=`<button type="button" class="day ${st}${(book?pickDay:viewDay)===k?' sel':''}" data-k="${k}" aria-label="${nice(k)}, ${out?'unavailable':LAB[st]}" ${out||(book&&(st==='full'||st==='block'))?'disabled':''}>${d}</button>`}
 el.innerHTML=`<div class="cal-head"><button type="button" class="ghost" data-mv="-1" aria-label="Previous month" ${m<=minM?'disabled':''}>‹</button><strong>${m.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</strong><button type="button" class="ghost" data-mv="1" aria-label="Next month" ${m>=maxM?'disabled':''}>›</button></div><div class="grid">${['Mo','Tu','We','Th','Fr','Sa','Su'].map(x=>`<span class="dow">${x}</span>`).join('')}${cells}</div><div class="key"><span><i></i>Free</span><span><i style="background:var(--pink)"></i>Some times free</span><span><i style="background:var(--deep)"></i>Fully booked</span><span><i style="background:var(--line);border-color:var(--line)"></i>Closed</span></div><p class="note" style="margin:10px 0 0">${book?'Tap a day to see its times.':manager?'Tap a day to see its times, close or reopen times, or cancel bookings.':'Tap a day to see which times are free.'}</p>`;
}
for(const id of ['cal-book','cal-view'])$(id).addEventListener('click',e=>{
 const mv=e.target.closest('[data-mv]'),book=id==='cal-book';
 if(mv){const m=book?mBook:mView,nm=new Date(m.getFullYear(),m.getMonth()+ +mv.dataset.mv,1);if(book)mBook=nm;else mView=nm;drawCal(id);return}
 const d=e.target.closest('[data-k]');if(!d||d.disabled)return;
 if(book){pickDay=d.dataset.k;pickSlot=null;$('to-sum').disabled=true;$('date-err').textContent='Now pick a time below.';drawCal(id);drawBookSlots();bookPanel.scrollIntoView({behavior:'smooth',block:'nearest'})}
 else{viewDay=d.dataset.k;drawCal(id);drawViewSlots();viewPanel.scrollIntoView({behavior:'smooth',block:'nearest'})}
});
function drawBookSlots(){
 if(!pickDay){bookPanel.hidden=true;return}bookPanel.hidden=false;
 if(pickSlot&&slotState(pickDay,pickSlot)!=='free'){pickSlot=null;$('to-sum').disabled=true}
 bookPanel.innerHTML=`<h3>Times on ${esc(nice(pickDay))}</h3>`+SLOTS.map(([c,l])=>{const st=slotState(pickDay,c);
  return `<div class="sl${pickSlot===c?' sel':''}"><b>${l}</b>${st==='free'?`<button type="button" class="${pickSlot===c?'':'ghost'}" data-slot="${c}">${pickSlot===c?'Chosen ✓':'Choose'}</button>`:`<span class="tag ${st}">${TAG[st]}</span>`}</div>`}).join('');
}
bookPanel.onclick=e=>{const b=e.target.closest('[data-slot]');if(!b)return;pickSlot=b.dataset.slot;$('to-sum').disabled=false;$('date-err').textContent=`You picked ${nice(pickDay)} at ${slotLabel(pickSlot)}.`;drawBookSlots()};
const det=bk=>bk?`<p class="info">${esc(bk.loc)}, ${esc(bk.type)}, ${esc(bk.ext)}, ${esc(bk.design)}, ${esc(bk.art)}, ${esc(bk.acc)}<br>Ref ${esc(bk.ref)}, ${money(bk.total)}, ${esc(bk.email)}</p>`:'';
function drawViewSlots(){
 if(!viewDay){viewPanel.hidden=true;return}viewPanel.hidden=false;const d=viewDay,dy=days[d];
 let h=`<h3>Times on ${esc(nice(d))}</h3>`;
 if(dy?.status==='booked'){h+=`<div class="sl"><b>Whole day</b><span class="tag booked">Booked</span>${manager?det(bookings[d])+`<button type="button" class="ghost" data-act="legacy-cancel">Cancel booking</button>`:''}</div>`}
 else h+=SLOTS.map(([c,l])=>{const st=slotState(d,c),x=slots[sid(d,c)];let act='';
  if(manager&&dy?.status!=='blocked'){if(x?.status==='booked')act=det(bookings[sid(d,c)])+`<button type="button" class="ghost" data-act="slot-cancel" data-c="${c}">Cancel booking</button>`;
   else if(x?.status==='blocked')act=`<button type="button" class="ghost" data-act="slot-open" data-c="${c}">Reopen</button>`;
   else if(st==='free')act=`<button type="button" class="ghost" data-act="slot-close" data-c="${c}">Close</button>`}
  return `<div class="sl"><b>${l}</b><span class="tag ${st}">${TAG[st]}</span>${act}</div>`}).join('');
 if(manager){const hasB=SLOTS.some(([c])=>slots[sid(d,c)]?.status==='booked');
  if(dy?.status==='blocked')h+=`<div class="btns"><button type="button" data-act="day-open">Reopen whole day</button></div>`;
  else if(!dy)h+=hasB?`<p class="note" style="margin-top:10px">To close the whole day, cancel its bookings first.</p>`:`<div class="btns"><button type="button" class="ghost" data-act="day-close">Close whole day</button></div>`}
 viewPanel.innerHTML=h;
}
async function cancelBooking(id){const bk=bookings[id],batch=writeBatch(fs);
 if(bk?.slot||id.includes('_'))batch.delete(doc(fs,'slots',id));else batch.delete(doc(fs,'days',bk?.date||id));
 batch.delete(doc(fs,'bookings',id));await batch.commit()}
viewPanel.onclick=async e=>{const a=e.target.closest('[data-act]');if(!a||!manager)return;const d=viewDay,act=a.dataset.act,c=a.dataset.c;
 if((act==='slot-cancel'||act==='legacy-cancel')&&a.dataset.sure!=='1'){a.dataset.sure='1';a.textContent='Tap again to cancel';return}
 a.disabled=true;
 try{if(act==='slot-close')await setDoc(doc(fs,'slots',sid(d,c)),{status:'blocked',at:Date.now()});
  else if(act==='slot-open')await deleteDoc(doc(fs,'slots',sid(d,c)));
  else if(act==='slot-cancel')await cancelBooking(sid(d,c));
  else if(act==='legacy-cancel')await cancelBooking(d);
  else if(act==='day-close')await setDoc(doc(fs,'days',d),{status:'blocked',at:Date.now()});
  else if(act==='day-open')await deleteDoc(doc(fs,'days',d))}
 catch{a.disabled=false;$('sys').textContent="Couldn't update that. Please try again."}};

$('to-sum').onclick=()=>{if(!pickDay||!pickSlot)return;
 const rows=[['Location',choice.loc],['Nails',choice.type],['Extensions',choice.ext],['Design',choice.design],['3D art',choice.art],['Accessories',choice.acc],['Day',nice(pickDay)],['Time',slotLabel(pickSlot)],['Total',money(choice.total)+' (pay in person)']];
 $('sum-list').innerHTML=rows.map(r=>`<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('');$('sum-err').textContent='';show('sum')};

$('confirm').onclick=async()=>{
 const b=$('confirm'),id=sid(pickDay,pickSlot);b.disabled=true;$('sum-err').textContent='Saving…';
 const taken=async()=>{try{return(await getDoc(doc(fs,'slots',id))).exists()||(await getDoc(doc(fs,'days',pickDay))).exists()}catch{return false}};
 try{
  try{await me.getIdToken(true)}catch{}
  if(slotState(pickDay,pickSlot)!=='free'||await taken()){$('sum-err').textContent='';b.disabled=false;pickSlot=null;$('date-err').textContent='Sorry, that time was just taken. Please pick another.';show('date');drawBookSlots();return}
  const code='NB-'+pickDay.slice(5).replace('-','')+pickSlot.slice(0,2)+'-'+Math.random().toString(36).slice(2,5).toUpperCase();
  const batch=writeBatch(fs);
  batch.set(doc(fs,'slots',id),{status:'booked',uid:me.uid,at:Date.now()});
  batch.set(doc(fs,'bookings',id),{ref:code,date:pickDay,time:pickSlot,slot:id,uid:me.uid,email:me.email,loc:choice.loc,type:choice.type,ext:choice.ext,design:choice.design,art:choice.art,acc:choice.acc,total:choice.total,at:Date.now()});
  await batch.commit();
  $('done-ref').textContent=code;b.disabled=false;$('sum-err').textContent='';show('done');
 }catch(x){b.disabled=false;const t=await taken();
  $('sum-err').textContent=t?'Sorry, that time is no longer free. Please go back and pick another.':x.code==='permission-denied'?"We couldn't confirm your account. Please sign out, sign back in, and try again.":"Couldn't save the booking. Please try again, or message us."}
};

/* bookings lists */
const active=([id,x])=>x.slot||id.includes('_')?slots[id]?.status==='booked':days[x.date]?.status==='booked';
const when=x=>nice(x.date)+(x.time?' at '+slotLabel(x.time):'');
const order=(a,b)=>(a[1].date+(a[1].time||''))<(b[1].date+(b[1].time||''))?-1:1;
function drawMine(){
 const t=key(today()),list=Object.entries(bookings).filter(e=>e[1].uid===me?.uid&&e[1].date>=t&&active(e)).sort(order);
 $('mine').hidden=!list.length;$('mine-list').innerHTML=list.map(([,x])=>`<li>${esc(when(x))}, ${esc(x.loc)}, ref ${esc(x.ref)}</li>`).join('');
}
function drawMgr(){
 if(!manager)return;const t=key(today());
 const list=Object.entries(bookings).filter(e=>e[1].date>=t).sort(order);
 $('mgr-list').innerHTML=list.length?list.map(([id,d])=>`<div class="bk"><p><strong>${esc(when(d))}</strong><br>${esc(d.loc)}, ${esc(d.type)}, ${esc(d.ext)}, ${esc(d.design)}, ${esc(d.art)}, ${esc(d.acc)}<br>Ref ${esc(d.ref)}, ${money(d.total)}<br><span class="note">${esc(d.email)}</span></p><button type="button" class="ghost" data-cancel="${esc(id)}">Cancel booking</button></div>`).join(''):'<p class="note">No upcoming bookings yet.</p>';
}
$('mgr-list').onclick=async e=>{const b=e.target.closest('[data-cancel]');if(!b)return;
 if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Tap again to cancel';return}
 b.disabled=true;try{await cancelBooking(b.dataset.cancel)}catch{b.disabled=false;b.textContent="Couldn't cancel, try again"}};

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

