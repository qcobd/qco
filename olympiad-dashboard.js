import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, updateDoc, collection, getDocs, query, where, orderBy, limit, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig, firebaseConfigured } from "./firebase-config.js";

const defaultApp = initializeApp(firebaseConfig);
const olympiadApp = initializeApp(firebaseConfig, "QCOScienceOlympiad2027");
const defaultAuth = getAuth(defaultApp);
const olympiadAuth = getAuth(olympiadApp);
// Support both the original default-app anonymous sessions and the later named-app sessions.
let auth=null,db=null;
function waitForAuth(instance){return new Promise(resolve=>{const stop=onAuthStateChanged(instance,user=>{stop();resolve(user);});});}
const $ = id => document.getElementById(id);
const root = $("dashboardRoot");
const EXAM_FALLBACK = new Date("2027-01-02T00:00:00+06:00");
let countdownTimer = null;
let currentProfile = null;
let currentUser = null;

function safe(value, fallback="—"){ return value === undefined || value === null || value === "" ? fallback : String(value); }
function initials(name="Student"){ return name.trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase() || "Q"; }
function dateText(value){ try { const d=value?.toDate ? value.toDate() : value ? new Date(value) : null; return d && !Number.isNaN(d.getTime()) ? d.toLocaleString("en-GB",{day:"2-digit",month:"short",year:"numeric"}) : ""; } catch { return ""; } }
function escapeHtml(value=""){ return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

function renderShell(profile, user, examDate){
 const name=profile.name || user.displayName || "Student";
 const reg=profile.registrationNumber || profile.studentId || "Pending";
 const category=profile.category || "Science Olympiad Participant";
 const examMs=examDate instanceof Date ? examDate.getTime() : EXAM_FALLBACK.getTime();
 const examIds={"School Level":"qco-so27-school","College Level":"qco-so27-college","University Level":"qco-so27-university"};
 const examId=examIds[category] || "";
 root.innerHTML = `
 <section class="participant-identity"><div><small>REGISTRATION ID</small><strong>${escapeHtml(reg)}</strong></div><div><small>PARTICIPANT NAME</small><strong>${escapeHtml(name)}</strong></div></section>
 <section class="olympiad-hero">
  <div class="hero-top"><div><div class="hero-kicker">STUDENT OF SCIENCE OLYMPIAD · QUIZ COMPETITION ORGANIZATION</div><h1>QCO Science <em>Olympiad 2027</em></h1><div class="hero-sub">Your personal Olympiad dashboard. No separate login is required on the browser used for registration. Keep your details updated and follow official notices here.</div></div><div class="reg-pill">✦ Registered Participant</div></div>
  <div class="hero-meta"><span>Registration ID: <b>${escapeHtml(reg)}</b></span><span>Exam date: <b>02 January 2027</b></span><span>Mode: <b>Online</b></span></div>
 </section>
 <section class="o-card o-section" id="scienceOlympiadExamCard">
  <div class="o-eyebrow">OFFICIAL EXAMINATION</div><h2>QCO Science Olympiad 2027</h2>
  <p>২ জানুয়ারি ২০২৭ · রাত ৮:০০টা–৯:০০টা (বাংলাদেশ সময়) · ৬০ মিনিট</p>
  <p><b>Your category:</b> ${escapeHtml(category)}</p>
  <div class="o-actions">${examId?`<a class="o-btn" id="joinOlympiadExam" href="science-olympiad-2027-exam.html?id=${encodeURIComponent(examId)}">পরীক্ষায় যোগ দিন →</a>`:`<span class="o-message error">আপনার নিবন্ধনে ক্যাটাগরি পাওয়া যায়নি। QCO-এর সঙ্গে যোগাযোগ করুন।</span>`}</div>
  <p class="o-message" id="olympiadExamStatus" role="status">পরীক্ষার লিংক আপনার নিবন্ধিত ক্যাটাগরির জন্য নির্ধারিত। ২ জানুয়ারি ২০২৭ রাত ৮টায় পরীক্ষা শুরু হবে।</p>
 </section>
 <div class="olympiad-grid">
  <section class="o-card"><div class="o-eyebrow">EXAM COUNTDOWN</div><h2>Time until the Olympiad</h2><div id="examCountdown" class="countdown" aria-live="polite"></div><div class="o-stat-grid"><div class="o-stat"><span>Participant level</span><strong>${escapeHtml(category)}</strong></div><div class="o-stat"><span>Registration status</span><strong>Registered</strong></div><div class="o-stat"><span>Exam format</span><strong>Online</strong></div></div></section>
  <section class="o-card"><div class="o-eyebrow">IMPORTANT INFORMATION</div><h2>Before examination</h2><div class="o-note">আপনার পরীক্ষার লিংক এই ড্যাশবোর্ডেই দেওয়া হয়েছে। আলাদা করে নাম, রেজিস্ট্রেশন নম্বর বা ক্যাটাগরি দিতে হবে না। নির্ধারিত সময়ে লিংকে প্রবেশ করলে নিবন্ধনের তথ্য অনুযায়ী পরীক্ষা চালু হবে।</div><div class="o-actions"><button class="o-btn secondary" id="printProfileBtn" type="button">Print profile</button><button class="o-btn secondary" id="refreshBtn" type="button">Refresh dashboard</button></div></section>
 </div>
 <section class="o-card o-section">
  <div class="profile-head"><div class="profile-avatar" id="profileAvatar">${escapeHtml(initials(name))}</div><div><div class="o-eyebrow">YOUR PARTICIPANT PROFILE</div><h2>${escapeHtml(name)}</h2><p>Registration ID: ${escapeHtml(reg)}</p></div></div>
  <div class="o-eyebrow">PROFILE COMPLETION <b id="profilePercent">—</b></div><div class="profile-progress"><span id="profileProgress" style="width:0%"></span></div>
  <form id="olympiadProfileForm"><div class="profile-fields">
   <label>Full name<input id="pName" maxlength="100" required></label>
   <label>Email address<input id="pEmail" type="email" disabled></label>
   <label>Mobile number<input id="pMobile" type="tel" maxlength="20" required></label>
   <label>Institution<input id="pSchool" maxlength="150" required></label>
   <label>Class / Academic level<input id="pClass" maxlength="40" required></label>
   <label>District<input id="pDistrict" maxlength="60" required></label>
   <label>Category<input id="pCategory" disabled></label>
   <label>Registration ID<input id="pReg" disabled></label>
  </div><div class="o-actions"><button class="o-btn" id="saveProfileBtn" type="submit">Save profile changes</button><button class="o-btn secondary" id="resetProfileBtn" type="button">Reset changes</button></div><p class="o-message" id="profileMessage" role="status"></p></form>
 </section>
 <div class="olympiad-grid o-section">
  <section class="o-card"><div class="o-section-head"><div><div class="o-eyebrow">OFFICIAL UPDATES</div><h2>Notice Board</h2></div><span class="o-badge" id="noticeCount">0 notices</span></div><div id="noticeList" class="o-list"><div class="o-empty">Loading notices…</div></div></section>
  <section class="o-card"><div class="o-section-head"><div><div class="o-eyebrow">YOUR PERFORMANCE</div><h2>Results & certificates</h2></div></div><div id="resultList" class="o-list"><div class="o-empty">Loading results…</div></div><div class="o-note" style="margin-top:12px">Published results and certificate links will appear here when released by QCO.</div></section>
 </div>
 <section class="o-card o-section"><div class="o-eyebrow">QUICK ACCESS</div><h2>QCO Student Services</h2><div class="o-actions"><a class="o-btn" href="connect.html">Open QCO Connect →</a><a class="o-btn secondary" href="index.html">QCO Website</a><a class="o-btn secondary" href="mailto:official.qco.bd@gmail.com?subject=QCO%20Science%20Olympiad%202027%20Support">Contact QCO</a></div></section>
 <div class="o-footer">Quiz Competition Organization (QCO) · Established 2025</div>`;
 $("studentName").textContent=name;
 $("printProfileBtn").addEventListener("click",()=>window.print());
 $("refreshBtn").addEventListener("click",()=>location.reload());
 $("resetProfileBtn").addEventListener("click",()=>fillForm(profile,user));
 $("olympiadProfileForm").addEventListener("submit",saveProfile);
 fillForm(profile,user);
 startCountdown(examMs);
}

function fillForm(profile,user){
 $("pName").value=profile.name||"";
 $("pEmail").value=user.email||profile.email||"";
 $("pMobile").value=profile.mobile||"";
 $("pSchool").value=profile.school||profile.institution||"";
 $("pClass").value=profile.studentClass||"";
 $("pDistrict").value=profile.district||"";
 $("pCategory").value=profile.category||"";
 $("pReg").value=profile.registrationNumber||profile.studentId||"";
 updateProgress();
}
function updateProgress(){
 const vals=[$("pName").value,$("pEmail").value,$("pMobile").value,$("pSchool").value,$("pClass").value,$("pDistrict").value];
 const percent=Math.round(vals.filter(v=>v.trim()).length/vals.length*100);
 $("profilePercent").textContent=percent+"%";
 $("profileProgress").style.width=percent+"%";
}
["pName","pMobile","pSchool","pClass","pDistrict"].forEach(id=>document.addEventListener("input",e=>{if(e.target.id===id)updateProgress()}));

async function saveProfile(e){
 e.preventDefault();
 const btn=$("saveProfileBtn"),note=$("profileMessage");
 const patch={name:$("pName").value.trim(),mobile:$("pMobile").value.trim(),school:$("pSchool").value.trim(),studentClass:$("pClass").value.trim(),district:$("pDistrict").value.trim(),updatedAt:serverTimestamp()};
 if(Object.entries(patch).some(([k,v])=>k!=="updatedAt"&&!v)){note.className="o-message error";note.textContent="Please complete all profile fields before saving.";return;}
 if(patch.mobile.length<7||patch.mobile.length>20){note.className="o-message error";note.textContent="Enter a valid mobile number.";return;}
 btn.disabled=true;btn.textContent="Saving…";note.textContent="";
 try{
  await updateDoc(doc(db,"users",currentUser.uid),patch);
  currentProfile={...currentProfile,...patch};
  $("studentName").textContent=patch.name;
  $("profileAvatar").textContent=initials(patch.name);
  $("profileMessage").className="o-message success";
  $("profileMessage").textContent="Your profile has been updated successfully.";
 }catch(err){console.error(err);note.className="o-message error";note.textContent="Could not save profile. "+(err.code||err.message||"Please try again.");}
 finally{btn.disabled=false;btn.textContent="Save profile changes";}
}

function startCountdown(target){
 if(countdownTimer)clearInterval(countdownTimer);
 const box=$("examCountdown");
 function tick(){
  const diff=target-Date.now();
  if(diff<=0){box.innerHTML='<div class="time-unit" style="grid-column:1/-1"><strong>Exam Day</strong><small>Check official notices for the live exam link</small></div>';clearInterval(countdownTimer);return;}
  const d=Math.floor(diff/86400000),h=Math.floor(diff%86400000/3600000),m=Math.floor(diff%3600000/60000),s=Math.floor(diff%60000/1000);
  box.innerHTML=[[d,"DAYS"],[h,"HOURS"],[m,"MINUTES"],[s,"SECONDS"]].map(([v,l])=>'<div class="time-unit"><strong>'+String(v).padStart(2,"0")+'</strong><small>'+l+'</small></div>').join("");
 }
 tick();countdownTimer=setInterval(tick,1000);
}

async function loadNotices(){
 const box=$("noticeList");
 try{
  const snap=await getDocs(query(collection(db,"notices"),orderBy("createdAt","desc"),limit(30)));
  $("noticeCount").textContent=snap.size+" notices";
  if(snap.empty){box.innerHTML='<div class="o-empty">There are no notices right now. New official announcements will appear here.</div>';return;}
  box.replaceChildren();
  snap.forEach(item=>{const d=item.data(),row=document.createElement("article");row.className="o-row";const left=document.createElement("div"),title=document.createElement("strong"),body=document.createElement("p"),date=document.createElement("small");title.textContent=d.title||"QCO Announcement";body.textContent=d.body||"";date.textContent=dateText(d.createdAt);left.append(title,body,date);const badge=document.createElement("span");badge.className="o-badge";badge.textContent=d.type||"Notice";row.append(left,badge);box.append(row)});
 }catch(e){console.warn("Notice load:",e);box.innerHTML='<div class="o-empty">Notices could not be loaded. Please refresh later.</div>';}
}
async function loadResults(uid){
 const box=$("resultList");
 try{
  const [results,certificates]=await Promise.all([
   getDocs(query(collection(db,"results"),where("uid","==",uid),limit(30))),
   getDocs(query(collection(db,"certificates"),where("uid","==",uid),limit(30)))
  ]);
  box.replaceChildren();
  if(results.empty&&certificates.empty){box.innerHTML='<div class="o-empty">Your results and certificates will appear here after QCO publishes or issues them.</div>';return;}
  results.forEach(item=>{const d=item.data(),row=document.createElement("article");row.className="o-row";const left=document.createElement("div"),title=document.createElement("strong"),meta=document.createElement("p"),date=document.createElement("small");title.textContent=d.quizTitle||d.eventName||"Science Olympiad Result";meta.textContent="Score: "+safe(d.score,"Pending")+(d.rank?" · Rank: "+d.rank:"");date.textContent=dateText(d.publishedAt||d.createdAt);left.append(title,meta,date);row.append(left);box.append(row)});
  certificates.forEach(item=>{const d=item.data(),row=document.createElement("article");row.className="o-row";const left=document.createElement("div"),title=document.createElement("strong"),meta=document.createElement("p"),date=document.createElement("small");title.textContent=d.eventName||"QCO Science Olympiad 2027";meta.textContent=d.awardTitle||"Certificate of Participation";date.textContent="Certificate ID: "+(d.certificateId||item.id);left.append(title,meta,date);const link=document.createElement("a");link.className="o-badge";link.href="science-olympiad-certificate.html?id="+encodeURIComponent(item.id);link.textContent="View / Print Certificate";row.append(left,link);box.append(row)});
 }catch(e){console.warn("Result and certificate load:",e);box.innerHTML='<div class="o-empty">Results or certificates could not be loaded right now.</div>';}
}

async function boot(user){
 currentUser=user;
 const profileSnap=await getDoc(doc(db,"users",user.uid));
 if(!profileSnap.exists()||profileSnap.data().role!=="student"||profileSnap.data().accountType!=="science-olympiad-2027"){
  root.innerHTML='<section class="o-card"><h2>No Science Olympiad registration found</h2><p>This browser session is not linked to a Science Olympiad 2027 registration.</p><a class="o-btn" href="science-olympiad-2027-registration.html">Open Registration</a></section>';return;
 }
 currentProfile=profileSnap.data();
 let examDate=EXAM_FALLBACK;
 try{const settings=await getDoc(doc(db,"olympiadSettings","public"));if(settings.exists()&&settings.data().examDate){const candidate=settings.data().examDate.toDate?settings.data().examDate.toDate():new Date(settings.data().examDate);if(!Number.isNaN(candidate.getTime()))examDate=candidate;}}catch(e){console.warn("Settings load:",e);}
 renderShell(currentProfile,user,examDate);
 await Promise.all([loadNotices(),loadResults(user.uid)]);
}
if(!firebaseConfigured){root.innerHTML='<div class="o-empty">QCO portal configuration is incomplete. Please contact QCO.</div>';}
else (async()=>{
 try{
  // Registration has existed in both the legacy default Auth app and the
  // dedicated Olympiad Auth app. Do not select an app by preference alone:
  // select the anonymous session that actually owns a valid Olympiad profile.
  const [defaultUser,namedUser]=await Promise.all([waitForAuth(defaultAuth),waitForAuth(olympiadAuth)]);
  const candidates=[
   {instance:olympiadAuth,user:namedUser},
   {instance:defaultAuth,user:defaultUser}
  ].filter(x=>x.user?.isAnonymous);
  let linked=null;
  for(const candidate of candidates){
   const candidateDb=getFirestore(candidate.instance.app,"(default)");
   try{
    const snap=await getDoc(doc(candidateDb,"users",candidate.user.uid));
    const data=snap.exists()?snap.data():null;
    if(data?.role==="student"&&data?.accountType==="science-olympiad-2027"){
     linked={auth:candidate.instance,db:candidateDb,user:candidate.user};
     break;
    }
   }catch(checkError){console.warn("Could not check Olympiad session:",checkError);}
  }
  if(linked){
   auth=linked.auth;db=linked.db;
   await boot(linked.user);
   return;
  }
  // If neither saved session belongs to a participant, keep the legacy
  // default session behavior so the existing explanatory state is shown.
  auth=defaultUser?.isAnonymous?defaultAuth:olympiadAuth;
  db=getFirestore(auth.app,"(default)");
  root.innerHTML='<section class="o-card"><h2>No Science Olympiad registration found</h2><p>This browser session is not linked to a Science Olympiad 2027 registration. If you have already registered, recover access using your registered email address.</p><a class="o-btn" href="science-olympiad-recovery.html">Recover Dashboard Access →</a> <a class="o-btn" href="science-olympiad-2027-registration.html">Open Registration</a></section>';
 }catch(e){console.error(e);root.innerHTML='<div class="o-empty">Your participant session could not be opened. Please refresh or contact QCO support.</div>';}
})();
