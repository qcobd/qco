import {initializeApp,getApps} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,onAuthStateChanged,signInAnonymously} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {getFirestore,doc,getDoc,setDoc,updateDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search),quizId=params.get("id");
const base=getApps().find(a=>a.name==="[DEFAULT]")||initializeApp(firebaseConfig),named=getApps().find(a=>a.name==="QCOScienceOlympiad2027")||initializeApp(firebaseConfig,"QCOScienceOlympiad2027");
const a1=getAuth(base),a2=getAuth(named),START=Date.parse("2027-01-02T20:00:00+06:00"),END=Date.parse("2027-01-02T21:30:00+06:00");
function wait(instance){return new Promise(resolve=>{const unsub=onAuthStateChanged(instance,u=>{unsub();resolve(u)});});}
function msg(s,error=false){$("status").textContent=s;$("status").className=error?"so-error":"";$("intro").textContent=s;}

function showIntegrityNotice(message){
 let box=document.getElementById("qco-integrity-notice");
 if(!box){box=document.createElement("div");box.id="qco-integrity-notice";box.setAttribute("role","alert");box.setAttribute("aria-live","assertive");Object.assign(box.style,{position:"fixed",top:"10px",left:"50%",transform:"translateX(-50%)",width:"min(92vw,680px)",zIndex:"99999",padding:"13px 17px",borderRadius:"12px",background:"#8f1d24",color:"#fff",boxShadow:"0 8px 28px rgba(0,0,0,.24)",fontWeight:"800",fontSize:"14px",lineHeight:"1.55",textAlign:"center",border:"1px solid #ffffff45"});document.body.append(box);}
 box.textContent="⚠ সতর্কবার্তা · "+message;box.style.display="block";
 clearTimeout(window.__qcoNoticeTimer);window.__qcoNoticeTimer=setTimeout(()=>{box.style.display="none"},6500);
}
function shuffle(list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function installExamGuards(){
 const stop=e=>{e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();return false;};
 const events=["copy","cut","contextmenu","dragstart","selectstart","select","beforecopy","beforecut"];
 events.forEach(type=>{window.addEventListener(type,stop,true);document.addEventListener(type,stop,true);document.body.addEventListener(type,stop,true);});
 window.addEventListener("keydown",e=>{const k=String(e.key||"").toLowerCase();if((e.ctrlKey||e.metaKey)&&["a","c","x","u","s","p"].includes(k))stop(e);if(e.shiftKey&&e.ctrlKey&&["i","j"].includes(k))stop(e);},true);
 window.addEventListener("contextmenu",stop,true);
 const style=document.createElement("style");
 style.textContent="html,body,#exam,#exam *{-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none!important;-webkit-tap-highlight-color:transparent!important}#exam input,#exam button{user-select:none!important;-webkit-user-select:none!important}";
 document.head.append(style);
 // Integrity signals are advisory only; browser events cannot prove cheating.
}
(async()=>{
 let diagnosticStage="পরীক্ষা শুরু";
 try{
  // Before the official start time, show only a local countdown.
  // Avoid all Firebase reads until the exam window opens.
  if(Date.now()<START){
   $("title").textContent="QCO Science Olympiad 2027";
   $("intro").textContent="প্রশ্নপত্র রাত ৮:০০টায় প্রকাশিত হবে।";
   const countdown=document.createElement("div");
   countdown.className="so-exam-timer";
   countdown.style.marginTop="20px";
   $("exam").replaceChildren(countdown);
   function updateCountdown(){
    const left=Math.max(0,START-Date.now());
    const h=Math.floor(left/3600000),m=Math.floor(left%3600000/60000),s=Math.floor(left%60000/1000);
    countdown.textContent=left===0?"পরীক্ষা শুরু হচ্ছে…":"প্রশ্নপত্র প্রকাশ হতে বাকি: "+String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0");
    if(left===0){clearInterval(countdownTimer);location.reload();}
   }
   updateCountdown();
   const countdownTimer=setInterval(updateCountdown,1000);
   return;
  }
  diagnosticStage="অ্যাকাউন্ট যাচাই";
  const [u1,u2]=await Promise.all([wait(a1),wait(a2)]);
  let auth=null,user=null,db=null,participant=null;
  if(params.get("guest")==="1"){
   const candidates=[{instance:a2,user:u2},{instance:a1,user:u1}].filter(x=>x.user?.isAnonymous);
   for(const candidate of candidates){
    const candidateDb=getFirestore(candidate.instance.app,"(default)");
    try{
     const guestSnap=await getDoc(doc(candidateDb,"olympiadGuestExams",candidate.user.uid));
     if(guestSnap.exists()){auth=candidate.instance;user=candidate.user;db=candidateDb;participant=guestSnap.data();break;}
    }catch(checkError){console.warn("Could not check guest exam session:",checkError);}
   }
   if(!participant)throw new Error("Exam entry not found in this browser session. Please return to the exam entry page and submit your details.");
  }else{
   const candidates=[{instance:a2,user:u2},{instance:a1,user:u1}].filter(x=>!!x.user);
   for(const candidate of candidates){
    const candidateDb=getFirestore(candidate.instance.app,"(default)");
    try{
     const profile=await getDoc(doc(candidateDb,"users",candidate.user.uid));
     if(profile.exists()&&profile.data().role==="student"&&profile.data().accountType==="science-olympiad-2027"){
      auth=candidate.instance;user=candidate.user;db=candidateDb;participant=profile.data();break;
     }
    }catch(checkError){console.warn("Could not check registered Olympiad session:",checkError);}
   }
   if(!participant)throw new Error("Science Olympiad registration not found in this browser session. Open your Student Dashboard first.");
  }
  if(!quizId)throw new Error("Invalid examination link.");
  const registrationId=String(participant.registrationNumber||participant.studentId||participant.registrationId||"").trim().toUpperCase();
  const earlyAccess=registrationId==="QCO-SO27-314";
  if(Date.now()<START&&!earlyAccess){$("title").textContent="QCO Science Olympiad 2027";$("intro").textContent="আপনার নিবন্ধিত ক্যাটাগরির পরীক্ষা নির্ধারিত সময়ে চালু হবে।";msg("পরীক্ষা রাত ৮:০০টায় শুরু হবে। ৮টা বাজলেই প্রশ্নপত্র স্বয়ংক্রিয়ভাবে লোড হবে—এই পেজ খোলা রাখুন।");setTimeout(()=>location.reload(),Math.max(1000,START-Date.now()+1000));return;}
  diagnosticStage="প্রশ্নব্যাংক পড়া";
  const snap=await getDoc(doc(db,"quizzes",quizId));if(!snap.exists())throw new Error("Question bank is unavailable.");
  const quiz=snap.data();if(quiz.category!==participant.category)throw new Error("This question paper does not match your registered category.");
  $("title").textContent=quiz.title;$("intro").textContent="১০টি প্রশ্ন · ৩০ মিনিট · প্রতিটি সঠিক উত্তরে ১ নম্বর";
  const questions=quiz.questions||[];if(!questions.length)throw new Error("Question bank is empty.");
  diagnosticStage="আগের জমা পরীক্ষা যাচাই";
  const ref=doc(db,"submissions",user.uid+"_"+quizId),old=await getDoc(ref);
  const integrityEvents=[];
  const recordIntegrity=type=>integrityEvents.push({type,at:Date.now()});
  let tabAwayCount=0,windowBlurCount=0,copyAttemptCount=0;
  const liveRef=doc(db,"olympiadLiveSessions",user.uid);
  const livePayload=()=>({uid:user.uid,registrationNumber:registrationId,participantName:participant.fullName||participant.name||"",quizId,category:participant.category||"",status:"active",lastSeenAt:Date.now(),tabAwayCount,windowBlurCount,copyAttemptCount,technicalError:""});
  const safeLiveWrite=()=>setDoc(liveRef,livePayload(),{merge:true}).catch(err=>console.warn("Live monitoring update unavailable:",err));
  diagnosticStage="লাইভ মনিটরিং চালু";
  await safeLiveWrite();
  const liveHeartbeat=setInterval(safeLiveWrite,15000);
  let lastEmergencyNotice="";const emergencyPoll=setInterval(async()=>{try{const control=await getDoc(doc(db,"olympiadControl","current"));const data=control.exists()?control.data():{};const notice=String(data.emergencyNotice||"");const stamp=String(data.noticeUpdatedClientAt||"");if(notice&&stamp!==lastEmergencyNotice){lastEmergencyNotice=stamp;showIntegrityNotice("জরুরি নোটিশ: "+notice);}}catch(err){console.warn("Emergency notice check failed:",err)}},12000);
  const visibilityHandler=()=>{if(document.hidden){tabAwayCount++;recordIntegrity("tab_hidden");safeLiveWrite();showIntegrityNotice("আপনি পরীক্ষার ট্যাব ছেড়েছেন। এই ঘটনাটি নথিভুক্ত হয়েছে। পরীক্ষায় ফিরে আসুন।");}};
  const blurHandler=()=>{windowBlurCount++;recordIntegrity("window_blur");safeLiveWrite();showIntegrityNotice("পরীক্ষার উইন্ডো থেকে ফোকাস সরে গেছে। ঘটনাটি নথিভুক্ত হয়েছে।");};
  const blockedHandler=()=>{copyAttemptCount++;recordIntegrity("copy_attempt");safeLiveWrite();showIntegrityNotice("কপি/কাট বা কনটেক্সট মেনু ব্যবহারের চেষ্টা শনাক্ত হয়েছে।");};
  document.addEventListener("visibilitychange",visibilityHandler);
  window.addEventListener("blur",blurHandler);
  ["copy","cut","contextmenu"].forEach(type=>window.addEventListener(type,blockedHandler,true));
   showIntegrityNotice("নকলবিরোধী পর্যবেক্ষণ চালু আছে। ট্যাব ছাড়লে বা কপি করার চেষ্টা করলে সতর্কবার্তা আসবে।");

  if(old.exists()&&old.data().status!=="in_progress"){await setDoc(liveRef,{status:"submitted",lastSeenAt:Date.now()},{merge:true}).catch(()=>{});clearInterval(liveHeartbeat);clearInterval(emergencyPoll);msg("আপনার পরীক্ষা ইতোমধ্যে জমা হয়েছে।");return;}
  if(!old.exists()&&Date.now()>=END){await setDoc(liveRef,{status:"closed",lastSeenAt:Date.now()},{merge:true}).catch(()=>{});clearInterval(liveHeartbeat);clearInterval(emergencyPoll);$("title").textContent="QCO Science Olympiad 2027";msg("প্রবেশের সময় শেষ। রাত ৮টা থেকে ৯:৩০টার মধ্যে পরীক্ষায় প্রবেশ করতে হতো।",true);return;}
  const duration=30,order=shuffle(questions.map((_,i)=>i));
  const savedKey="qco_so27_"+user.uid+"_"+quizId;let saved=[];try{saved=JSON.parse(localStorage.getItem(savedKey)||"[]")}catch{}
  let started=old.exists()?Number(old.data().startedAt):0;
  if(!old.exists()){started=Date.now();await setDoc(ref,{uid:user.uid,quizId,quizTitle:quiz.title,status:"in_progress",startedAt:started,durationMinutes:duration,questionCount:questions.length,createdAt:serverTimestamp()});}
  const root=$("exam"),timer=document.createElement("div");timer.className="so-exam-timer";root.append(timer);
  const form=document.createElement("form"),panel=document.createElement("section");panel.className="so-q so-one-question";
  const progress=document.createElement("div");progress.className="so-progress";const bar=document.createElement("span");progress.append(bar);
  const count=document.createElement("p");count.className="so-muted";const legend=document.createElement("h2");legend.className="so-question-text";
  const options=document.createElement("div"),controls=document.createElement("div");controls.className="so-controls";
  const review=document.createElement("label");review.className="so-review-toggle";const reviewBox=document.createElement("input");reviewBox.type="checkbox";review.append(reviewBox,document.createTextNode("পরে আবার দেখব"));
  const nav=document.createElement("nav");nav.className="so-question-nav";nav.setAttribute("aria-label","প্রশ্ন নেভিগেশন");
  const back=document.createElement("button");back.type="button";back.className="so-secondary";back.textContent="পেছনে";
  const next=document.createElement("button");next.type="button";next.className="so-submit";next.textContent="পরের প্রশ্ন";
  const submit=document.createElement("button");submit.type="submit";submit.className="so-submit";submit.textContent="পরীক্ষা জমা দিন";
  controls.append(back,next,submit);panel.append(progress,count,legend,options,review,nav,controls);form.append(panel);root.append(form);
  let current=0,finished=false,saving=false;const flagged=Array(questions.length).fill(false);
  function render(){
   const originalIndex=order[current],q=questions[originalIndex];count.textContent="প্রশ্ন "+(current+1)+" / "+questions.length;bar.style.width=((current+1)/questions.length*100)+"%";legend.textContent=q.text;options.replaceChildren();
   const optionOrder=shuffle(q.options.map((_,i)=>i));
   optionOrder.forEach((optionIndex,displayIndex)=>{const label=document.createElement("label");label.className="so-opt";const radio=document.createElement("input");radio.type="radio";radio.name="current";radio.value=String(optionIndex);radio.checked=saved[originalIndex]===optionIndex;radio.addEventListener("change",()=>{saved[originalIndex]=optionIndex;localStorage.setItem(savedKey,JSON.stringify(saved))});label.append(radio,document.createTextNode(String.fromCharCode(65+displayIndex)+". "+q.options[optionIndex]));options.append(label);});
   back.disabled=current===0;next.hidden=current===questions.length-1;submit.hidden=current!==questions.length-1;
   reviewBox.checked=!!flagged[current];nav.replaceChildren();
   questions.forEach((_,i)=>{const b=document.createElement('button');b.type='button';b.textContent=String(i+1);b.className=(i===current?'current ':'')+(Number.isInteger(saved[order[i]])?'answered ':'')+(flagged[i]?'flagged':'');b.setAttribute('aria-label','প্রশ্ন '+(i+1)+(Number.isInteger(saved[order[i]])?', উত্তর দেওয়া হয়েছে':', উত্তর দেওয়া হয়নি')+(flagged[i]?', পরে দেখার জন্য চিহ্নিত':''));b.addEventListener('click',()=>{current=i;render()});nav.append(b);});
  }
  reviewBox.addEventListener("change",()=>{flagged[current]=reviewBox.checked;render()});
  back.addEventListener("click",()=>{if(current>0){current--;render();}});
  next.addEventListener("click",()=>{if(current<questions.length-1){current++;render();}});
  render();installExamGuards();
  const deadline=started+duration*60000;
  async function send(auto=false){if(finished||saving)return;if(!auto&&saved.filter(x=>Number.isInteger(x)).length<questions.length&&!confirm("কিছু প্রশ্নের উত্তর দেওয়া হয়নি। তবুও জমা দেবেন?"))return;if(!auto&&!confirm("আপনি কি নিশ্চিতভাবে পরীক্ষা জমা দিতে চান?"))return;saving=true;submit.disabled=true;msg("উত্তর জমা হচ্ছে…");try{const answers=questions.map((_,i)=>Number.isInteger(saved[i])?saved[i]:-1);await updateDoc(ref,{answers,status:"submitted",submittedAt:serverTimestamp(),submittedClientAt:Date.now(),integrity:{tabAwayCount,windowBlurCount,copyAttemptCount,eventCount:integrityEvents.length,events:integrityEvents.slice(0,100),reviewRequired:tabAwayCount>0||copyAttemptCount>0}});localStorage.removeItem(savedKey);finished=true;clearInterval(tick);clearInterval(liveHeartbeat);clearInterval(emergencyPoll);await setDoc(liveRef,{status:"submitted",lastSeenAt:Date.now(),submittedAt:serverTimestamp(),tabAwayCount,windowBlurCount,copyAttemptCount},{merge:true}).catch(()=>{});document.removeEventListener("visibilitychange",visibilityHandler);window.removeEventListener("blur",blurHandler);["copy","cut","contextmenu"].forEach(type=>window.removeEventListener(type,blockedHandler,true));form.remove();timer.remove();msg("আপনার পরীক্ষা সফলভাবে জমা হয়েছে। ফলাফল QCO কর্তৃপক্ষ প্রকাশ করবে।");}catch(e){saving=false;submit.disabled=false;await setDoc(liveRef,{status:"error",technicalError:String(e.code||e.message||"Submission failed"),lastSeenAt:Date.now()},{merge:true}).catch(()=>{});msg("জমা দেওয়া যায়নি: "+e.message,true);}}
  const tick=setInterval(()=>{const left=Math.max(0,deadline-Date.now());timer.textContent="সময় বাকি: "+String(Math.floor(left/60000)).padStart(2,"0")+":"+String(Math.floor(left%60000/1000)).padStart(2,"0");if(left<=0)send(true)},1000);
  form.addEventListener("submit",e=>{e.preventDefault();send(false);});
 }catch(e){console.error("QCO exam startup failure at:",diagnosticStage,e);msg((e.message||"পরীক্ষা লোড করা যায়নি।")+" (ধাপ: "+diagnosticStage+")",true);}
})();