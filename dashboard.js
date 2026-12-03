import {initializeApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,onAuthStateChanged,signOut} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {getFirestore,doc,getDoc,collection,getDocs,query,where,setDoc,updateDoc,serverTimestamp,limit} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {firebaseConfig,firebaseConfigured} from "./firebase-config.js";
const $=id=>document.getElementById(id);
let db;
if(!firebaseConfigured){$("quizList").textContent="Firebase setup is required. See SETUP.md.";$("resultList").textContent="Firebase setup is required.";}
else{
 const app=initializeApp(firebaseConfig);
 const isOlympiadSession=new URLSearchParams(location.search).get("olympiadAuth")==="2027";
 const olympiadApp=isOlympiadSession?initializeApp(firebaseConfig,"QCOScienceOlympiad2027"):null;
 const auth=getAuth(olympiadApp||app);db=getFirestore(app);
 $("logoutBtn").addEventListener("click",()=>signOut(auth).then(()=>location.replace(isOlympiadSession?"science-olympiad-2027-registration.html":"login.html")));
 $("profileForm").addEventListener("submit",async e=>{e.preventDefault();const b=e.target.querySelector("button"),note=$("profileMessage");b.disabled=true;note.textContent="Saving profile…";try{const patch={name:$("editName").value.trim(),mobile:$("editMobile").value.trim(),school:$("editSchool").value.trim(),studentClass:$("editClass").value.trim(),updatedAt:serverTimestamp()};if(Object.values(patch).some(v=>typeof v==="string"&&!v))throw new Error("Please complete all profile fields.");await updateDoc(doc(db,"users",auth.currentUser.uid),patch);$("studentName").textContent=patch.name;$("welcomeName").textContent=patch.name.split(" ")[0];$("profileName").textContent=patch.name;note.textContent="Profile updated successfully.";note.className="message success"}catch(err){note.textContent="Could not update profile: "+err.message;note.className="message error"}finally{b.disabled=false}});
 onAuthStateChanged(auth,async user=>{
  if(!user){location.replace(isOlympiadSession?"science-olympiad-2027-registration.html":"login.html");return}
  try{
   const profileSnap=await getDoc(doc(db,"users",user.uid));
   if(!profileSnap.exists()||profileSnap.data().role!=="student"){await signOut(auth);location.replace(isOlympiadSession?"science-olympiad-2027-registration.html":"login.html");return}
   const profile=profileSnap.data(),name=profile.name||user.displayName||"Student";
   $("studentName").textContent=name;$("welcomeName").textContent=name.split(" ")[0];$("profileName").textContent=name;$("profileEmail").textContent=user.email||profile.email||"—";$("profileId").textContent=profile.registrationNumber||profile.studentId||user.uid; $("editName").value=profile.name||""; $("editMobile").value=profile.mobile||""; $("editSchool").value=profile.school||""; $("editClass").value=profile.studentClass||""; $("editEmail").value=user.email||profile.email||"";
   const [quizSnap,resultSnap,submissionSnap,noticeSnap]=await Promise.all([
    getDocs(query(collection(db,"quizzes"),where("published","==",true))),
    getDocs(query(collection(db,"results"),where("uid","==",user.uid))),
    getDocs(query(collection(db,"submissions"),where("uid","==",user.uid))),
    getDocs(query(collection(db,"notices"),limit(30)))
   ]);
   const noticeRoot=$("studentNotices");if(noticeRoot){noticeRoot.replaceChildren();if(noticeSnap.empty)noticeRoot.textContent="No notices at the moment.";noticeSnap.docs.sort((a,b)=>(b.data().createdAt?.toMillis?.()||0)-(a.data().createdAt?.toMillis?.()||0)).forEach(n=>{const d=n.data(),row=document.createElement("div");row.className="list-row";const title=document.createElement("b"),body=document.createElement("p"),date=document.createElement("small");title.textContent=d.title||"QCO Notice";body.textContent=d.body||"";date.textContent=d.createdAt?.toDate?.().toLocaleString()||"";row.append(title,body,date);noticeRoot.append(row)})}
   $("quizCount").textContent=quizSnap.size;$("completedCount").textContent=resultSnap.size;
   let total=0;resultSnap.forEach(r=>total+=Number(r.data().score||0));$("averageScore").textContent=resultSnap.size?Math.round(total/resultSnap.size)+"%":"—";
   const submissions=new Map(submissionSnap.docs.map(s=>[s.data().quizId,{id:s.id,...s.data()}]));
   $("quizList").replaceChildren();
   if(quizSnap.empty){$("quizList").textContent="No published quizzes yet. Check back soon."}
   quizSnap.forEach(q=>{
    const d=q.data(),old=submissions.get(q.id),card=document.createElement("div");card.className="student-quiz-card";
    const info=document.createElement("div"),title=document.createElement("b"),meta=document.createElement("small");
    title.textContent=d.title||"Untitled quiz";meta.textContent=(d.description||"QCO quiz")+" · "+(d.durationMinutes||20)+" min · "+(d.questionCount||d.questions?.length||0)+" questions";info.append(title,meta);
    const btn=document.createElement("button");btn.type="button";btn.className="primary-btn exam-start";
    const status=document.createElement("p");status.className="message muted";
    if(old?.status==="submitted"||old?.status==="graded"){btn.textContent="Submitted";btn.disabled=true;status.textContent=old.status==="graded"?"Result published: "+old.score+"%":"Your answers are submitted. Result is pending."}
    else{btn.textContent=old?.status==="in_progress"?"Continue Exam":"Start Exam";btn.addEventListener("click",()=>beginExam(user.uid,q.id,d,old,btn,status,card))}
    card.append(info,btn,status);$("quizList").append(card);
   });
   $("resultList").replaceChildren();
   if(resultSnap.empty){$("resultList").textContent="Your published results will appear here."}
   resultSnap.forEach(r=>{const d=r.data(),row=document.createElement("div"),t=document.createElement("b"),m=document.createElement("small");row.className="list-row";t.textContent=d.quizTitle||"Quiz";m.textContent="Score: "+(d.score??"—")+"%";row.append(t,m);$("resultList").append(row)});
  }catch(e){console.error(e);$("quizList").textContent="Could not load dashboard data. "+(e.code||e.message||"Check Firestore rules.");}
 });
}
async function beginExam(uid,quizId,quiz,old,button,status,card){
 button.disabled=true;status.textContent="Preparing your exam…";
 try{
  const submissionRef=doc(db,"submissions",uid+"_"+quizId);
  const questions=Array.isArray(quiz.questions)?quiz.questions:[];
  if(!questions.length)throw new Error("No questions are available.");
  const durationMinutes=Math.max(1,Math.min(240,Number(quiz.durationMinutes)||20));
  const startedAt=old?.startedAt||Date.now();
  if(!old)await setDoc(submissionRef,{uid,quizId,quizTitle:quiz.title||"QCO Quiz",status:"in_progress",startedAt,durationMinutes,questionCount:questions.length,createdAt:serverTimestamp()});
  renderExam(uid,quizId,quiz.title||"QCO Quiz",questions,durationMinutes,startedAt,submissionRef,card);
 }catch(e){status.textContent=e.message||"Could not start exam.";button.disabled=false;}
}
function renderExam(uid,quizId,titleText,questions,durationMinutes,startedAt,submissionRef,card){
 card.replaceChildren();const heading=document.createElement("h3");heading.textContent=titleText;
 const timer=document.createElement("p");timer.className="exam-timer";timer.setAttribute("aria-live","polite");
 const form=document.createElement("form");form.className="exam-form";const answers=[];
 const storageKey="qco_exam_"+uid+"_"+quizId;let saved=[];try{saved=JSON.parse(localStorage.getItem(storageKey)||"[]")}catch{}
 questions.forEach((item,index)=>{const field=document.createElement("fieldset");field.className="exam-question";const legend=document.createElement("legend");legend.textContent=(index+1)+". "+(item.text||"Question");field.append(legend);const group="q_"+index;(Array.isArray(item.options)?item.options:[]).forEach((option,optIndex)=>{const label=document.createElement("label");label.className="exam-option";const radio=document.createElement("input");radio.type="radio";radio.name=group;radio.value=String(optIndex);if(saved[index]===optIndex)radio.checked=true;radio.addEventListener("change",()=>{const values=answers.map(get=>get());values[index]=optIndex;localStorage.setItem(storageKey,JSON.stringify(values))});label.append(radio,document.createTextNode(" "+String.fromCharCode(65+optIndex)+". "+option));field.append(label)});form.append(field);answers.push(()=>{const selected=form.querySelector('input[name="'+group+'"]:checked');return selected?Number(selected.value):-1})});
 const submit=document.createElement("button");submit.type="submit";submit.className="primary-btn";submit.textContent="Submit Exam";form.append(submit);const note=document.createElement("p");note.className="message";card.append(heading,timer,form,note);
 const deadline=startedAt+durationMinutes*60000;let finished=false,saving=false;
 async function sendAnswers(auto=false){if(finished||saving)return;if(!auto&&answers.some(get=>get()<0)){note.textContent="Please answer every question before submitting.";return}if(!auto&&!confirm("Submit your answers now? You cannot retake this quiz."))return;saving=true;submit.disabled=true;note.textContent=auto?"Time is over. Submitting your answers…":"Submitting your answers…";try{await updateDoc(submissionRef,{answers:answers.map(get=>get()),status:"submitted",submittedAt:serverTimestamp(),submittedClientAt:Date.now()});localStorage.removeItem(storageKey);finished=true;clearInterval(interval);form.remove();timer.remove();note.className="message success";note.textContent="Your answers have been submitted. QCO administration will review them and publish your result."}catch(err){saving=false;submit.disabled=false;note.className="message error";note.textContent=err.message||"Submission failed. Please try again."}}
 const interval=setInterval(()=>{const left=Math.max(0,deadline-Date.now()),mins=Math.floor(left/60000),secs=Math.floor((left%60000)/1000);timer.textContent="Time remaining: "+String(mins).padStart(2,"0")+":"+String(secs).padStart(2,"0");if(left<=0&&!finished)sendAnswers(true)},1000);
 const initialLeft=Math.max(0,deadline-Date.now());timer.textContent="Time remaining: "+String(Math.floor(initialLeft/60000)).padStart(2,"0")+":"+String(Math.floor((initialLeft%60000)/1000)).padStart(2,"0");if(initialLeft===0)sendAnswers(true);
 form.addEventListener("submit",async e=>{e.preventDefault();await sendAnswers(false)});
}
