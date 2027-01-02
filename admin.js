import {initializeApp} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-auth.js";
import {getFirestore,doc,getDoc,getDocFromServer,collection,getDocs,query,where,limit,writeBatch,deleteDoc,serverTimestamp,updateDoc,setDoc,addDoc,orderBy} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";
import {firebaseConfig,firebaseConfigured} from "./firebase-config.js";
const $=id=>document.getElementById(id),loginCard=$("adminLoginCard"),dashboard=$("adminDashboard"),msg=$("adminMessage");
let auth,db,editingNoticeId=null;
if(!firebaseConfigured){msg.textContent="Firebase is not configured. Follow SETUP.md.";$("adminLoginForm").querySelector("button").disabled=true}
else{
 const app=initializeApp(firebaseConfig);auth=getAuth(app);db=getFirestore(app,"(default)");
 async function verifyAdmin(user){
  const ref=doc(db,"users",user.uid);
  const p=await getDocFromServer(ref);
  const data=p.exists()?p.data():{};
  console.info("QCO admin verification", {projectId:firebaseConfig.projectId, appId:db.app.options.appId, databaseId:"(default)", authUid:user.uid, documentPath:ref.path, documentExists:p.exists(), role:data.role});
  return {approved:p.exists() && data.role==="admin", documentExists:p.exists(), role:data.role ?? null, uid:user.uid};
}
 onAuthStateChanged(auth,async user=>{if(!user){loginCard.hidden=false;dashboard.hidden=true;return}try{const check=await verifyAdmin(user);if(!check.approved){
 msg.textContent=check.documentExists
  ? "Admin permission mismatch. Signed-in UID: "+check.uid+"; Firestore role: "+String(check.role)+". Expected role: admin. Project: "+firebaseConfig.projectId+"."
  : "Admin profile document not found. Signed-in UID: "+check.uid+". Checked path: users/"+check.uid+"; project: "+firebaseConfig.projectId+"; database: (default). Open browser console for QCO admin verification details.";
 msg.className="message error";await signOut(auth);return
}loginCard.hidden=true;dashboard.hidden=false;initOlympiadLiveMonitoring();const status=$("adminDashboardMessage");status.textContent="";try{await loadAdminData();await loadLearningQuestions()}catch(e){console.error("QCO admin data loading error:",e);status.textContent="Dashboard data could not load: "+(e.code||e.message||"Unknown error")+". Exam Code Studio is loaded separately.";status.className="message error"}try{const {initExamCodeStudio}=await import("./exam-code-studio.js?v=1");initExamCodeStudio(db,auth,loadAdminData)}catch(e){console.error("QCO Exam Code Studio failed:",e);const status=$("examCodeStatus");if(status){status.textContent="Exam Code Studio failed to load: "+(e.message||"Unknown error");status.className="message error"}}try{addQuestion()}catch(e){console.error("QCO question builder initialization error:",e)}}catch(e){console.error("QCO admin verification error:",e);msg.textContent="Could not verify administrator: "+(e.code||e.message||"Unknown error");}});
 $("adminLoginForm").addEventListener("submit",async e=>{e.preventDefault();const b=e.target.querySelector("button");b.disabled=true;msg.textContent="Verifying account…";try{await signInWithEmailAndPassword(auth,$("adminEmail").value.trim(),$("adminPassword").value)}catch(err){console.error("QCO admin login error:",err);msg.textContent=err.code==="auth/invalid-credential"?"Invalid email or password.":(err.code||err.message||"Login failed. Please try again.");msg.className="message error"}finally{b.disabled=false}});
 $("adminLogout").addEventListener("click",()=>signOut(auth).then(()=>location.reload())); $("downloadOlympiadPdf").addEventListener("click",downloadAllOlympiadPDF);$("issueAllOlympiadCertificates").addEventListener("click",issueAllOlympiadCertificates);$("certificatePreviewForm").addEventListener("submit",previewCertificate);$("noticeForm").addEventListener("submit",saveNotice);$("cancelNoticeEdit").addEventListener("click",cancelNoticeEdit);$("certificateForm").addEventListener("submit",issueCertificate);
 $("addQuestion").addEventListener("click",addQuestion);$("quizForm").addEventListener("submit",saveQuiz);$("learningQuestionForm").addEventListener("submit",saveLearningQuestion);$("downloadStudentsPdf").addEventListener("click",()=>window.print());
}


function initOlympiadLiveMonitoring(){
 const $id=id=>document.getElementById(id);let busy=false;
 async function refresh(){if(busy)return;busy=true;try{
  const [sessions,subs,regs]=await Promise.all([getDocs(query(collection(db,"olympiadLiveSessions"),limit(1000))),getDocs(query(collection(db,"submissions"),limit(2000))),getDocs(query(collection(db,"scienceOlympiad2027Registrations"),limit(5000)))]);
  const live=sessions.docs.map(s=>({id:s.id,...s.data()})).filter(x=>x.status==="active"&&Date.now()-Number(x.lastSeenAt||0)<60000);
  const submitted=new Set(subs.docs.filter(s=>String(s.data().quizId||"").startsWith("qco-so27-")&&s.data().status==="submitted").map(s=>s.data().uid||s.id.split("_")[0]));
  const participants=regs.docs.map(s=>({id:s.id,...s.data()}));
  const activeIds=new Set(live.map(x=>x.uid||x.id));
  const errors=sessions.docs.map(s=>s.data()).filter(x=>x.technicalError||x.status==="error");
  const alerts=sessions.docs.map(s=>s.data()).filter(x=>Number(x.tabAwayCount||0)+Number(x.windowBlurCount||0)+Number(x.copyAttemptCount||0)>0);
  $id("soLiveActive").textContent=live.length;$id("soLiveSubmitted").textContent=submitted.size;$id("soLivePending").textContent=Math.max(0,participants.length-submitted.size);$id("soLiveErrors").textContent=errors.length;$id("soLiveAlerts").textContent=alerts.length;
  const root=$id("soLiveParticipants");root.replaceChildren();if(!participants.length&&!live.length){root.textContent="No live participant records found.";}
  participants.forEach(p=>{const uid=p.uid||p.id,session=sessions.docs.find(x=>x.id===uid)?.data()||{},done=submitted.has(uid),row=document.createElement("div");row.className="quiz-library-row";const info=document.createElement("div"),name=document.createElement("b"),meta=document.createElement("small");name.textContent=p.fullName||p.name||"Participant";meta.textContent=(p.registrationNumber||p.id)+" · "+(done?"Submitted":activeIds.has(uid)?"Exam in progress":"Not submitted / not active")+(session.technicalError?" · ERROR: "+session.technicalError:"");info.append(name,meta);row.append(info);root.append(row)});
  const eventRoot=$id("soLiveEvents");eventRoot.replaceChildren();const events=sessions.docs.map(s=>({id:s.id,...s.data()})).filter(x=>x.technicalError||Number(x.tabAwayCount||0)+Number(x.windowBlurCount||0)+Number(x.copyAttemptCount||0)>0).sort((a,b)=>Number(b.lastSeenAt||0)-Number(a.lastSeenAt||0));if(!events.length)eventRoot.textContent="No reported technical errors or integrity signals.";events.forEach(x=>{const row=document.createElement("div");row.className="quiz-library-row";const info=document.createElement("div"),title=document.createElement("b"),meta=document.createElement("small");title.textContent=x.registrationNumber||x.uid||x.id;meta.textContent=[x.technicalError?"Technical: "+x.technicalError:null,"Tab away: "+(x.tabAwayCount||0),"Window blur: "+(x.windowBlurCount||0),"Copy/context: "+(x.copyAttemptCount||0),"Last update: "+(x.lastSeenAt?new Date(x.lastSeenAt).toLocaleTimeString():"—")].filter(Boolean).join(" · ");info.append(title,meta);row.append(info);eventRoot.append(row)});
  $id("soLiveUpdated").textContent="Last refreshed: "+new Date().toLocaleTimeString()+" · Auto refresh every 10 seconds";
 }catch(err){$id("soLiveUpdated").textContent="Monitoring data unavailable: "+(err.code||err.message);$id("soLiveUpdated").className="message error"}finally{busy=false}}
 refresh();window.setInterval(refresh,10000);
 $id("soEmergencyForm").addEventListener("submit",async ev=>{ev.preventDefault();const b=$id("soEmergencySend"),note=$id("soEmergencyStatus"),message=$id("soEmergencyText").value.trim();if(!message)return;b.disabled=true;note.textContent="Sending notice…";try{await setDoc(doc(db,"olympiadControl","current"),{emergencyNotice:message,noticeUpdatedAt:serverTimestamp(),noticeUpdatedClientAt:Date.now(),noticeBy:auth.currentUser.uid},{merge:true});note.textContent="Emergency notice published. Students will see it when their exam page checks for updates.";note.className="message success";$id("soEmergencyText").value=""}catch(err){note.textContent="Could not publish notice: "+(err.code||err.message);note.className="message error"}finally{b.disabled=false}});
}

function startNoticeEdit(id,data){editingNoticeId=id;$("noticeTitle").value=data.title||"";$("noticeBody").value=data.body||"";$("noticeSubmitBtn").textContent="Save Changes";$("cancelNoticeEdit").hidden=false;$("noticeMessage").textContent="Editing selected notice.";$("noticeManagement").scrollIntoView({behavior:"smooth",block:"start"});}
function cancelNoticeEdit(){editingNoticeId=null;$("noticeForm").reset();$("noticeSubmitBtn").textContent="Publish Notice";$("cancelNoticeEdit").hidden=true;}
async function saveNotice(e){e.preventDefault();const b=$("noticeSubmitBtn"),note=$("noticeMessage"),wasEditing=!!editingNoticeId;b.disabled=true;note.textContent=wasEditing?"Saving changes…":"Publishing…";try{const payload={title:$("noticeTitle").value.trim(),body:$("noticeBody").value.trim(),updatedAt:serverTimestamp()};if(wasEditing){await updateDoc(doc(db,"notices",editingNoticeId),payload);}else{await addDoc(collection(db,"notices"),{...payload,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid});}cancelNoticeEdit();note.textContent=wasEditing?"Notice updated successfully.":"Notice published successfully.";note.className="message success";await loadAdminData();}catch(err){note.textContent="Could not save notice: "+err.message;note.className="message error";}finally{b.disabled=false;}}
async function deleteNotice(id,title){if(!confirm("Delete notice: "+title+"? This cannot be undone."))return;try{await deleteDoc(doc(db,"notices",id));if(editingNoticeId===id)cancelNoticeEdit();$("noticeMessage").textContent="Notice deleted.";$("noticeMessage").className="message success";await loadAdminData();}catch(err){$("noticeMessage").textContent="Could not delete notice: "+err.message;$("noticeMessage").className="message error";}}
function addQuestion(){
 const card=document.createElement("fieldset");card.className="question-card";const legend=document.createElement("legend");legend.textContent="Question "+($("questionBuilder").children.length+1);card.append(legend);
 const qLabel=document.createElement("label");qLabel.textContent="Question";const q=document.createElement("textarea");q.rows=2;q.required=true;q.maxLength=500;q.className="q-text";q.placeholder="Write your question";qLabel.append(q);card.append(qLabel);
 const grid=document.createElement("div");grid.className="options-grid";["A","B","C","D"].forEach(letter=>{const l=document.createElement("label");l.textContent="Option "+letter;const input=document.createElement("input");input.required=true;input.maxLength=200;input.className="q-option";input.placeholder="Option "+letter;l.append(input);grid.append(l)});card.append(grid);
 const footer=document.createElement("div");footer.className="question-footer";const l=document.createElement("label");l.textContent="Correct answer";const select=document.createElement("select");select.className="q-correct";["A","B","C","D"].forEach((x,i)=>{const o=document.createElement("option");o.value=i;o.textContent=x;select.append(o)});l.append(select);footer.append(l);
 const remove=document.createElement("button");remove.type="button";remove.className="text-danger";remove.textContent="Remove question";remove.onclick=()=>{card.remove();[...$("questionBuilder").children].forEach((c,i)=>c.querySelector("legend").textContent="Question "+(i+1))};footer.append(remove);card.append(footer);$("questionBuilder").append(card);
}
async function loadAdminData(){
 const [students,quizzes,results,attempts,allSubmissions,certificates,committeeApps,notices,pendingOlympiadResults]=await Promise.all([getDocs(query(collection(db,"users"),where("role","==","student"))),getDocs(query(collection(db,"quizzes"),limit(200))),getDocs(query(collection(db,"results"),limit(200))),getDocs(query(collection(db,"submissions"),where("status","==","submitted"),limit(200))),getDocs(query(collection(db,"submissions"),limit(1000))),getDocs(query(collection(db,"certificates"),limit(200))),getDocs(query(collection(db,"committeeApplications"),limit(300))),getDocs(query(collection(db,"notices"),limit(50))),getDocs(query(collection(db,"olympiadPendingResults"),limit(300)))]);
 $("adminStudentCount").textContent=students.size;$("adminQuizCount").textContent=quizzes.docs.filter(d=>d.data().published===true).length;$("adminResultCount").textContent=results.size;
 const body=$("studentRows");body.replaceChildren();if(students.empty){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=8;td.textContent="No registered students yet.";tr.append(td);body.append(tr)}
 students.forEach(s=>{const d=s.data(),tr=document.createElement("tr");[d.studentId||"Pending",d.name||"Student",d.email||"—",d.mobile||"—",d.school||"—",d.studentClass||"—",d.createdAt?.toDate?.().toLocaleDateString()||"—"].forEach(v=>{const td=document.createElement("td");td.textContent=v;tr.append(td)});const action=document.createElement("td"),edit=document.createElement("button");edit.type="button";edit.className="outline-btn";edit.textContent="Edit";edit.onclick=()=>editStudent(s.id,d);action.append(edit);tr.append(action);body.append(tr)}); 
 const olympiadCount=$("scienceOlympiadCount");if(olympiadCount){try{const counterSnap=await getDoc(doc(db,"counters","scienceOlympiad2027"));olympiadCount.textContent=counterSnap.exists()?String(counterSnap.data().count??0):"0";}catch(err){console.error("Olympiad registration count failed:",err);olympiadCount.textContent="Unavailable";}}
 const noticeRoot=$("noticeLibrary");if(noticeRoot){noticeRoot.replaceChildren();if(notices.empty)noticeRoot.textContent="No notices published yet.";notices.docs.sort((a,b)=>(b.data().createdAt?.toMillis?.()||0)-(a.data().createdAt?.toMillis?.()||0)).forEach(s=>{const d=s.data(),row=document.createElement("div");row.className="quiz-library-row notice-admin-row";const info=document.createElement("div"),title=document.createElement("b"),body=document.createElement("small");title.textContent=d.title||"Notice";body.textContent=d.body||"";info.append(title,body);const actions=document.createElement("div");actions.className="quiz-actions";const edit=document.createElement("button");edit.type="button";edit.className="outline-btn";edit.textContent="Edit";edit.onclick=()=>startNoticeEdit(s.id,d);const remove=document.createElement("button");remove.type="button";remove.className="outline-btn text-danger";remove.textContent="Delete";remove.onclick=()=>deleteNotice(s.id,d.title||"this notice");actions.append(edit,remove);row.append(info,actions);noticeRoot.append(row)})}
 const resultRows=$("resultRows");resultRows.replaceChildren();if(results.empty){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=6;td.textContent="No published results yet.";tr.append(td);resultRows.append(tr)}results.forEach(x=>{const d=x.data(),tr=document.createElement("tr");[d.uid||"—",d.quizTitle||d.quizId||"Quiz",String(d.score??"—")+"%",String(d.correct??"—"),String(d.total??"—"),d.gradedAt?.toDate?.().toLocaleDateString()||"—"].forEach(v=>{const td=document.createElement("td");td.textContent=v;tr.append(td)});resultRows.append(tr)});
 const committeeRoot=$("committeeApplications");if(committeeRoot){committeeRoot.replaceChildren();if(committeeApps.empty)committeeRoot.textContent="No committee applications yet.";committeeApps.docs.sort((a,b)=>(b.data().createdAt?.toMillis?.()||0)-(a.data().createdAt?.toMillis?.()||0)).forEach(s=>{const d=s.data(),row=document.createElement("div");row.className="quiz-library-row";const info=document.createElement("div"),title=document.createElement("b"),meta=document.createElement("small"),reason=document.createElement("small");title.textContent=d.fullName||"Applicant";meta.textContent=[d.email,d.mobile,d.school,"Class "+(d.studentClass||"—"),d.preferredDepartment,"Status: "+(d.status||"pending")].filter(Boolean).join(" · ");reason.textContent=d.motivation||"";reason.style.maxWidth="620px";reason.style.whiteSpace="normal";info.append(title,meta,reason);const actions=document.createElement("div");actions.className="quiz-actions";const statusSelect=document.createElement("select");["pending","reviewing","approved","rejected"].forEach(v=>{const o=document.createElement("option");o.value=v;o.textContent=v[0].toUpperCase()+v.slice(1);statusSelect.append(o)});statusSelect.value=d.status||"pending";const save=document.createElement("button");save.type="button";save.className="outline-btn";save.textContent="Update";save.onclick=async()=>{save.disabled=true;try{await updateDoc(doc(db,"committeeApplications",s.id),{status:statusSelect.value,reviewedAt:serverTimestamp(),reviewedBy:auth.currentUser.uid});await loadAdminData()}catch(e){alert("Could not update application: "+e.message);save.disabled=false}};actions.append(statusSelect,save);row.append(info,actions);committeeRoot.append(row)})}
 const reviewRoot=$("submissionReview");if(reviewRoot){reviewRoot.replaceChildren();if(attempts.empty)reviewRoot.textContent="No submissions waiting for review.";attempts.forEach(s=>{const d=s.data(),row=document.createElement("div");row.className="quiz-library-row";const info=document.createElement("div"),title=document.createElement("b"),meta=document.createElement("small");title.textContent=d.quizTitle||"Quiz submission";meta.textContent=(d.uid||"Student")+" · "+(d.questionCount||0)+" questions";info.append(title,meta);const isOlympiad=String(d.quizId||"").startsWith("qco-so27-");const actions=document.createElement("div");actions.className="quiz-actions";if(isOlympiad){const view=document.createElement("button");view.type="button";view.className="outline-btn";view.textContent="View student & answers";view.onclick=()=>viewOlympiadSubmission(s.id,d,row);actions.append(view)}const grade=document.createElement("button");grade.className="primary-btn";grade.type="button";grade.textContent=isOlympiad?"Grade & save draft":"Review & publish result";grade.onclick=()=>gradeSubmission(s.id,d,grade);actions.append(grade);row.append(info,actions);reviewRoot.append(row)})}
  const olympiadArchive=$("olympiadSubmissionArchive");if(olympiadArchive){olympiadArchive.replaceChildren();const olympiadAttempts=allSubmissions.docs.filter(s=>String(s.data().quizId||"").startsWith("qco-so27-"));if(!olympiadAttempts.length)olympiadArchive.textContent="No Science Olympiad answer sheets have been submitted yet.";olympiadAttempts.sort((a,b)=>(b.data().submittedAt?.toMillis?.()||b.data().submittedClientAt||0)-(a.data().submittedAt?.toMillis?.()||a.data().submittedClientAt||0)).forEach(s=>{const d=s.data(),row=document.createElement("div");row.className="quiz-library-row";const info=document.createElement("div"),title=document.createElement("b"),meta=document.createElement("small");title.textContent=d.quizTitle||"Science Olympiad submission";meta.textContent=(d.registrationNumber||d.uid)+" · "+(d.status||"unknown")+" · "+(d.questionCount||0)+" questions";info.append(title,meta);const view=document.createElement("button");view.type="button";view.className="outline-btn";view.textContent="View full answer sheet";view.onclick=()=>viewOlympiadSubmission(s.id,d,row);row.append(info,view);olympiadArchive.append(row)})}
 const releaseRoot=$("olympiadResultReleaseList");if(releaseRoot){releaseRoot.replaceChildren();if(pendingOlympiadResults.empty)releaseRoot.textContent="No Science Olympiad results are waiting for publication.";pendingOlympiadResults.forEach(s=>{const d=s.data(),row=document.createElement("div");row.className="quiz-library-row";const info=document.createElement("div"),title=document.createElement("b"),meta=document.createElement("small");title.textContent=d.recipientName||"Science Olympiad participant";meta.textContent=(d.registrationNumber||d.uid)+" · "+d.quizTitle+" · "+d.score+"% ("+d.correct+"/"+d.total+")";info.append(title,meta);const publish=document.createElement("button");publish.className="primary-btn";publish.type="button";publish.textContent="Publish result";publish.onclick=()=>publishOlympiadResult(s.id,d,publish);row.append(info,publish);releaseRoot.append(row)})}
 const certRoot=$("certificateLibrary");if(certRoot){certRoot.replaceChildren();if(certificates.empty)certRoot.textContent="No certificates issued yet.";certificates.forEach(s=>{const d=s.data(),row=document.createElement("div");row.className="quiz-library-row";const info=document.createElement("div"),title=document.createElement("b"),meta=document.createElement("small");title.textContent=d.recipientName||"Certificate";meta.textContent=(d.certificateId||s.id)+" · "+(d.awardTitle||"")+" · "+(d.status||"unknown");info.append(title,meta);const actions=document.createElement("div");actions.className="quiz-actions";const link=document.createElement("a");link.className="outline-btn";link.href="verify-certificate.html?id="+encodeURIComponent(s.id);link.target="_blank";link.rel="noopener";link.textContent="Verify page";const revoke=document.createElement("button");revoke.type="button";revoke.className="outline-btn";revoke.textContent=d.status==="active"?"Revoke":"Restore";revoke.onclick=async()=>{if(!confirm((d.status==="active"?"Revoke":"Restore")+" certificate "+s.id+"?"))return;try{await updateDoc(doc(db,"certificates",s.id),{status:d.status==="active"?"revoked":"active",updatedAt:serverTimestamp()});await loadAdminData()}catch(e){alert("Could not update certificate: "+e.message)}};actions.append(link,revoke);row.append(info,actions);certRoot.append(row)})}
 const root=$("quizLibrary");root.replaceChildren();if(quizzes.empty)root.textContent="No quizzes created yet.";
 quizzes.docs.forEach(s=>{const d=s.data(),row=document.createElement("div");row.className="quiz-library-row";const info=document.createElement("div"),title=document.createElement("b"),meta=document.createElement("small");title.textContent=d.title||"Untitled quiz";meta.textContent=(d.questionCount||0)+" questions · "+(d.totalMarks||d.questionCount||0)+" marks · "+(d.durationMinutes||"—")+" minutes · "+(d.published?"Published":"Draft");info.append(title,meta);const actions=document.createElement("div");actions.className="quiz-actions";const toggle=document.createElement("button");toggle.className="outline-btn";toggle.textContent=d.published?"Unpublish":"Publish";toggle.onclick=()=>changePublish(s.id,!d.published);const del=document.createElement("button");del.className="text-danger";del.textContent="Delete";del.onclick=()=>deleteQuiz(s.id,d.title||"this quiz");const link=document.createElement("a");link.className="outline-btn";link.textContent="Exam link";link.href=new URL("exam.html?id="+encodeURIComponent(s.id),location.href).toString();link.target="_blank";link.rel="noopener";actions.append(link,toggle,del);row.append(info,actions);root.append(row)});
}
async function loadLearningQuestions(){
 const root=$("learningQuestionLibrary");if(!root)return;root.textContent="Loading questions…";
 try{
  const snap=await getDocs(query(collection(db,"learningQuestions"),limit(500)));
  root.replaceChildren();
  if(snap.empty){root.textContent="No practice questions have been added yet.";return}
  const labels={general:"General Knowledge",science:"Science",math:"Mathematics",ict:"Information & Communication Technology"};
  snap.docs.sort((a,b)=>(b.data().createdAt?.toMillis?.()||0)-(a.data().createdAt?.toMillis?.()||0)).forEach(s=>{
   const d=s.data(),row=document.createElement("div");row.className="quiz-library-row";
   const info=document.createElement("div"),title=document.createElement("b"),meta=document.createElement("small");
   title.textContent=d.question||"Question";meta.textContent=(labels[d.subject]||d.subject)+" · "+(d.published?"Published":"Draft");
   info.append(title,meta);const actions=document.createElement("div");actions.className="quiz-actions";
   const toggle=document.createElement("button");toggle.type="button";toggle.className="outline-btn";toggle.textContent=d.published?"Unpublish":"Publish";
   toggle.onclick=async()=>{toggle.disabled=true;try{await updateDoc(doc(db,"learningQuestions",s.id),{published:!d.published,updatedAt:serverTimestamp()});await loadLearningQuestions()}catch(e){alert("Could not update question status: "+e.message);toggle.disabled=false}};
   const del=document.createElement("button");del.type="button";del.className="text-danger";del.textContent="Delete";
   del.onclick=async()=>{if(!confirm("Are you sure you want to permanently delete this question?"))return;del.disabled=true;try{await deleteDoc(doc(db,"learningQuestions",s.id));await loadLearningQuestions()}catch(e){alert("Could not delete question: "+e.message);del.disabled=false}};
   actions.append(toggle,del);row.append(info,actions);root.append(row);
  });
 }catch(e){root.textContent="Could not load questions: "+(e.code||e.message)}
}
async function saveLearningQuestion(e){
 e.preventDefault();const form=e.currentTarget,button=$("saveLearningQuestion"),note=$("learningQuestionMessage");
 const subject=$("learningSubject").value,question=$("learningQuestionText").value.trim(),options=[0,1,2,3].map(i=>$("learningOption"+i).value.trim()),correctIndex=Number($("learningCorrect").value),explanation=$("learningExplanation").value.trim(),published=$("learningPublished").checked;
 if(!question||options.some(x=>!x)||!explanation){note.textContent="Please complete the question, all four options and the explanation.";note.className="message error";return}
 button.disabled=true;note.textContent="Saving question…";
 try{await addDoc(collection(db,"learningQuestions"),{subject,question,options,correctIndex,explanation,published,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid});form.reset();$("learningPublished").checked=true;note.textContent="Question saved successfully.";note.className="message success";await loadLearningQuestions()}
 catch(err){note.textContent="Could not save question: "+(err.code||err.message);note.className="message error"}
 finally{button.disabled=false}
}
async function saveQuiz(e){
 e.preventDefault();const note=$("quizMessage"),btn=$("saveQuizBtn"),cards=[...$("questionBuilder").children];if(!cards.length){note.textContent="Add at least one question.";note.className="message error";return}
 const questions=[],answers=[];for(const c of cards){const text=c.querySelector(".q-text").value.trim(),options=[...c.querySelectorAll(".q-option")].map(x=>x.value.trim());if(!text||options.some(x=>!x)){note.textContent="Complete every question and all four options.";note.className="message error";return}questions.push({text,options});answers.push(Number(c.querySelector(".q-correct").value))}
 const title=$("quizTitle").value.trim(),duration=Number($("quizDuration").value);if(!title||!Number.isInteger(duration)||duration<1||duration>240){note.textContent="Enter a title and duration from 1 to 240 minutes.";note.className="message error";return}
 btn.disabled=true;note.textContent="Saving quiz…";try{const batch=writeBatch(db),quizRef=doc(collection(db,"quizzes")),keyRef=doc(db,"quizKeys",quizRef.id);batch.set(quizRef,{title,description:$("quizDescription").value.trim(),durationMinutes:duration,questionCount:questions.length,questions,published:$("publishOnCreate").checked,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid});batch.set(keyRef,{quizId:quizRef.id,answers,createdAt:serverTimestamp()});await batch.commit();$("quizForm").reset();$("quizDuration").value="20";$("questionBuilder").replaceChildren();addQuestion();note.textContent="Quiz saved successfully.";note.className="message success";await loadAdminData()}catch(err){console.error(err);note.textContent="Could not save quiz: "+err.message;note.className="message error"}finally{btn.disabled=false}
}
async function changePublish(id,published){try{await updateDoc(doc(db,"quizzes",id),{published,updatedAt:serverTimestamp()});await loadAdminData()}catch(e){alert("Could not update quiz: "+e.message)}}
async function deleteQuiz(id,title){if(!confirm('Delete "'+title+'" permanently?'))return;try{const batch=writeBatch(db);batch.delete(doc(db,"quizzes",id));batch.delete(doc(db,"quizKeys",id));await batch.commit();await loadAdminData()}catch(e){alert("Could not delete quiz: "+e.message)}}


function downloadAllOlympiadPDF(){
 const button=$("downloadOlympiadPdf"),status=$("olympiadPdfStatus");
 // Open the print tab directly inside the click event; opening it after an
 // awaited Firestore request is commonly blocked by mobile browsers.
 const w=window.open("about:blank","_blank");
 if(!w){status.textContent="Pop-up blocked. Allow pop-ups for this site and tap the button again.";status.className="message error";return}
 button.disabled=true;button.textContent="Preparing PDF…";status.textContent="Loading registrations…";status.className="message";
 getDocs(query(collection(db,"scienceOlympiad2027Registrations"),limit(5000))).then(snapshot=>{
  const records=snapshot.docs.map(s=>({id:s.id,...s.data()})).sort((a,b)=>(a.registrationNumber||a.id).localeCompare(b.registrationNumber||b.id,undefined,{numeric:true}));
  if(!records.length){w.close();status.textContent="No registrations are available to export.";status.className="message error";return}
  const esc=v=>String(v??"—").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const columns=["SL","Registration ID","Name","Email","Institution","Category","Class / Year","District","Mobile","Status","Registration Date"];
  const rows=records.map((d,i)=>"<tr><td>"+(i+1)+"</td><td>"+esc(d.registrationNumber||d.id)+"</td><td>"+esc(d.fullName||d.name)+"</td><td>"+esc(d.email)+"</td><td>"+esc(d.institution||d.school)+"</td><td>"+esc(d.category)+"</td><td>"+esc(d.studentClass||d.class)+"</td><td>"+esc(d.district)+"</td><td>"+esc(d.mobile||d.phone)+"</td><td>"+esc(d.status||"pending")+"</td><td>"+esc(d.createdAt?.toDate?.().toLocaleString()||d.registeredAt?.toDate?.().toLocaleString()||"—")+"</td></tr>").join("");
  w.document.open();w.document.write("<!doctype html><html><head><meta charset='utf-8'><title>QCO Science Olympiad 2027 — Registration List</title><style>@page{size:A4 landscape;margin:12mm}body{font:10px Arial,sans-serif;color:#172033}h1{text-align:center;font-size:20px;margin:0 0 5px}p{text-align:center;color:#526078;margin:0 0 16px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #b9c4d3;padding:6px 5px;text-align:left;overflow-wrap:anywhere}th{background:#eaf0f8}thead{display:table-header-group}tr{break-inside:avoid}footer{margin-top:12px;text-align:right;color:#526078}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}.admin-so-integrity{width:100%;margin:18px 0;padding:18px;border:1px solid #d9e3ef;border-radius:14px;background:#f7faff}.admin-so-integrity h4{margin:0 0 12px;color:#16385f}.admin-so-integrity-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}.admin-so-integrity-item{padding:12px;border:1px solid #e0e8f2;border-radius:10px;background:#fff}.admin-so-integrity-item b{display:block;font-size:22px;color:#153f70}.admin-so-integrity-item span{font-size:11px;color:#65758b}.admin-so-integrity p{margin:12px 0 0;font-size:12px;line-height:1.6;color:#52657d}@media(max-width:600px){.admin-so-integrity-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}</style></head><body><h1>QCO — Science Olympiad 2027</h1><p>Complete Registration List · Total: "+records.length+"</p><table><thead><tr>"+columns.map(x=>"<th>"+x+"</th>").join("")+"</tr></thead><tbody>"+rows+"</tbody></table><footer>Generated from QCO Admin Portal</footer><script>window.onload=function(){setTimeout(function(){window.print()},400)}<\/script></body></html>");w.document.close();
  status.textContent=records.length+" registration records prepared. In the print screen, choose “Save as PDF”.";status.className="message success";
 }).catch(e=>{console.error("Olympiad PDF export failed:",e);w.document.open();w.document.write("<p>Could not load registrations: "+String(e.code||e.message||"Unknown error").replace(/[&<>]/g,"")+"</p>");w.document.close();status.textContent="Could not prepare PDF: "+(e.code||e.message||"Unknown error");status.className="message error"}).finally(()=>{button.disabled=false;button.textContent="Download all registrations PDF"});
}
function downloadOlympiadPDF(id,d){
 const fields=[["Registration ID",d.registrationNumber||id],["Full Name",d.fullName||d.name],["Email",d.email],["Mobile",d.mobile||d.phone],["Institution",d.institution||d.school],["Category",d.category],["Class / Year",d.studentClass||d.class],["District",d.district],["Address",d.address],["Status",d.status||"pending"],["Registration Date",d.createdAt?.toDate?.().toLocaleString()||d.registeredAt?.toDate?.().toLocaleString()||"—"]];
 const esc=v=>String(v??"—").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 const rows=fields.filter(([k,v])=>v!==undefined&&v!==null&&v!=="").map(([k,v])=>"<tr><th>"+esc(k)+"</th><td>"+esc(v)+"</td></tr>").join("");
 const w=window.open("","_blank");if(!w){alert("PDF window blocked. Allow pop-ups for this site, then try again.");return}
 w.document.open();w.document.write("<!doctype html><html><head><meta charset='utf-8'><title>QCO "+esc(d.registrationNumber||id)+"</title><style>body{font:14px Arial,sans-serif;padding:28px;color:#172033}h1{font-size:22px}p{color:#555}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ccd3df;padding:10px;text-align:left}th{width:30%;background:#f2f5fa}@media print{button{display:none}}</style></head><body><h1>QCO — Science Olympiad 2027</h1><p>Individual Registration Record</p><table>"+rows+"</table><p>Generated from QCO Admin Portal</p><script>window.onload=function(){window.print()}</script></body></html>");w.document.close();
}
async function deleteOlympiadRegistration(id,d,button){
 const label=d.registrationNumber||id;if(!confirm("Permanently delete registration "+label+" and its student profile? This cannot be undone."))return;
 button.disabled=true;button.textContent="Deleting…";
 try{const batch=writeBatch(db);batch.delete(doc(db,"scienceOlympiad2027Registrations",id));if(d.uid)batch.delete(doc(db,"users",d.uid));await batch.commit();await loadAdminData()}
 catch(e){console.error("QCO Olympiad registration delete failed:",e);alert("Could not delete registration: "+(e.code||e.message||"Unknown error"));button.disabled=false;button.textContent="Delete"}
}

async function viewOlympiadSubmission(attemptId,data,row){
 let panel=row.querySelector(".submission-details");
 if(panel){panel.hidden=!panel.hidden;return;}
 panel=document.createElement("div");panel.className="submission-details";row.style.flexWrap="wrap";panel.textContent="Loading participant information and answer sheet…";row.append(panel);
 const addMeta=(root,label,value)=>{const box=document.createElement("div");box.className="admin-so-meta";const key=document.createElement("b"),val=document.createElement("span");key.textContent=label;val.textContent=value==null||value===""?"—":String(value);box.append(key,val);root.append(box);};
 try{
  const [studentSnap,quizSnap,keySnap]=await Promise.all([
   getDoc(doc(db,"users",data.uid)),
   getDoc(doc(db,"quizzes",data.quizId)),
   getDoc(doc(db,"quizKeys",data.quizId))
  ]);
  const student=studentSnap.exists()?studentSnap.data():{};
  const quiz=quizSnap.exists()?quizSnap.data():{};
  const key=keySnap.exists()?keySnap.data():{};
  panel.replaceChildren();
  const head=document.createElement("header");head.className="admin-so-paper-head";
  const kicker=document.createElement("div");kicker.className="admin-so-kicker";kicker.textContent="QCO · SCIENCE OLYMPIAD 2027 · ADMIN REVIEW";
  const heading=document.createElement("h3");heading.textContent=quiz.title||data.quizTitle||"Science Olympiad 2027";
  const sub=document.createElement("p");sub.textContent="Submitted answer sheet · Private administrator view";
  head.append(kicker,heading,sub);panel.append(head);
  const candidate=document.createElement("div");candidate.className="admin-so-candidate";
  addMeta(candidate,"Student name",student.name||student.fullName||data.recipientName);
  addMeta(candidate,"Registration ID",student.registrationNumber||student.studentId||data.registrationNumber);
  addMeta(candidate,"Email",student.email);addMeta(candidate,"Mobile",student.mobile);
  addMeta(candidate,"Institution",student.school||student.institution);
  addMeta(candidate,"Class / Academic level",student.studentClass);
  addMeta(candidate,"Category",student.category||quiz.category);
  addMeta(candidate,"Submitted at",data.submittedAt?.toDate?.().toLocaleString()||data.submittedClientAt||"—");
  panel.append(candidate);
  const integrity=data.integrity||{};
  const integrityBox=document.createElement("section");integrityBox.className="admin-so-integrity";
  const integrityTitle=document.createElement("h4");integrityTitle.textContent="Exam integrity signals · Admin review";integrityBox.append(integrityTitle);
  const integrityGrid=document.createElement("div");integrityGrid.className="admin-so-integrity-grid";
  [["Tab left",integrity.tabAwayCount||0],["Window focus lost",integrity.windowBlurCount||0],["Copy/context attempts",integrity.copyAttemptCount||0],["Recorded events",integrity.eventCount||0]].forEach(([label,value])=>{const item=document.createElement("div");item.className="admin-so-integrity-item";const strong=document.createElement("b");strong.textContent=String(value);const caption=document.createElement("span");caption.textContent=label;item.append(strong,caption);integrityGrid.append(item);});
  const integrityNote=document.createElement("p");integrityNote.textContent=integrity.reviewRequired?"Review recommended: browser signals were recorded. These signals are not proof of misconduct.":"No tracked integrity signals were recorded. Browser monitoring cannot guarantee that no assistance occurred.";
  integrityBox.append(integrityGrid,integrityNote);panel.append(integrityBox);

  const list=document.createElement("div");list.className="admin-so-question-list";
  const questions=Array.isArray(quiz.questions)?quiz.questions:[],answers=Array.isArray(data.answers)?data.answers:[],correct=Array.isArray(key.answers)?key.answers:[];
  if(!questions.length){const empty=document.createElement("div");empty.className="admin-so-empty";empty.textContent="Question bank unavailable. Check that this quiz and its answer key are still available.";list.append(empty);panel.append(list);return;}
  questions.forEach((q,i)=>{
   const card=document.createElement("section");card.className="admin-so-question";
   const title=document.createElement("h4");title.className="admin-so-question-title";
   const number=document.createElement("span");number.className="admin-so-qno";number.textContent=String(i+1).padStart(2,"0");
   const text=document.createElement("span");text.textContent=q.text||"Question";
   title.append(number,text);card.append(title);
   const selected=Number.isInteger(answers[i])?answers[i]:-1,answerIndex=Number.isInteger(correct[i])?correct[i]:-1;
   const options=document.createElement("div");options.className="admin-so-options";
   (Array.isArray(q.options)?q.options:[]).forEach((option,j)=>{
    const item=document.createElement("div");item.className="admin-so-option"+(j===selected?" is-selected":"")+(j===answerIndex?" is-correct":"");
    const keyLabel=document.createElement("span");keyLabel.className="admin-so-option-key";keyLabel.textContent=String.fromCharCode(65+j);
    const value=document.createElement("span");value.textContent=String(option);
    item.append(keyLabel,value);options.append(item);
   });
   card.append(options);
   const foot=document.createElement("div");foot.className="admin-so-question-foot";
   const studentTag=document.createElement("span");studentTag.className="admin-so-tag selected";studentTag.textContent=selected>=0?"Student selected: "+String.fromCharCode(65+selected):"Student did not answer";
   const correctTag=document.createElement("span");correctTag.className="admin-so-tag correct";correctTag.textContent=answerIndex>=0?"Answer key: "+String.fromCharCode(65+answerIndex):"Answer key unavailable";
   foot.append(studentTag,correctTag);card.append(foot);list.append(card);
  });
  panel.append(list);
 }catch(e){panel.textContent="Could not load full submission details: "+(e.code||e.message||"Unknown error");}
}
async function gradeSubmission(attemptId,data,button){
 if(!confirm(String(data.quizId||"").startsWith("qco-so27-")?"Grade this Science Olympiad submission and save the score privately as a draft?":"Check this submission and publish its result?"))return;
 button.disabled=true;button.textContent="Checking…";
 try{
  const attemptRef=doc(db,"submissions",attemptId),keyRef=doc(db,"quizKeys",data.quizId),keySnap=await getDoc(keyRef);
  if(!keySnap.exists())throw new Error("Answer key not found.");
  const keys=keySnap.data().answers,answers=data.answers,marks=Array.isArray(keySnap.data().marks)?keySnap.data().marks:keys.map(()=>1);
  if(!Array.isArray(keys)||!Array.isArray(answers)||keys.length!==answers.length||marks.length!==keys.length)throw new Error("Submission does not match the answer key.");
  let correct=0,earnedMarks=0;keys.forEach((key,i)=>{if(answers[i]===key){correct++;earnedMarks+=Number(marks[i])||1}});
  const totalMarks=Number(keySnap.data().totalMarks)||marks.reduce((sum,value)=>sum+(Number(value)||1),0),score=Math.round(earnedMarks/totalMarks*100),resultRef=doc(db,"results",attemptId);
  const isOlympiad=String(data.quizId||"").startsWith("qco-so27-");
  const studentSnap=await getDoc(doc(db,"users",data.uid));const student=studentSnap.exists()?studentSnap.data():{};
  const targetResultRef=isOlympiad?doc(db,"olympiadPendingResults",attemptId):resultRef;
  await setDoc(targetResultRef,{uid:data.uid,quizId:data.quizId,quizTitle:data.quizTitle||"QCO Quiz",score,correct,total:keys.length,earnedMarks,totalMarks,submittedAt:data.submittedAt||serverTimestamp(),gradedAt:serverTimestamp(),...(isOlympiad?{eventCode:"QCO-SO27",recipientName:student.name||student.fullName||"Student",registrationNumber:student.registrationNumber||student.studentId||""}:{publicationStatus:"published"})});
  await updateDoc(attemptRef,{status:isOlympiad?"graded_pending_release":"graded",...(isOlympiad?{}:{score}),gradedAt:serverTimestamp()});
  alert(isOlympiad?"উত্তর যাচাই সম্পন্ন। ফলাফল এখন Draft অবস্থায় আছে। Admin আলাদাভাবে প্রকাশ না করা পর্যন্ত শিক্ষার্থী দেখতে পাবে না.":"Result published: "+score+"% ("+correct+"/"+keys.length+").");await loadAdminData();
 }catch(e){alert("Could not publish result: "+e.message);button.disabled=false;button.textContent="Review & publish result"}
}

async function publishOlympiadResult(resultId,data,button){if(!confirm("Publish this Science Olympiad result? The student will be able to view the score after publication."))return;button.disabled=true;button.textContent="Publishing…";try{const publicData={...data,publicationStatus:"published",publishedAt:serverTimestamp(),publishedBy:auth.currentUser.uid};delete publicData.gradedAt;await setDoc(doc(db,"results",resultId),publicData);await deleteDoc(doc(db,"olympiadPendingResults",resultId));await updateDoc(doc(db,"submissions",resultId),{status:"published",publishedAt:serverTimestamp()}).catch(()=>{});alert("Science Olympiad result published successfully.");await loadAdminData()}catch(e){alert("Could not publish result: "+e.message);button.disabled=false;button.textContent="Publish result"}}

async function editStudent(uid,data){
 const name=prompt("Student name:",data.name||"");if(name===null)return;
 const mobile=prompt("Mobile number:",data.mobile||"");if(mobile===null)return;
 const school=prompt("School:",data.school||"");if(school===null)return;
 const studentClass=prompt("Class:",data.studentClass||"");if(studentClass===null)return;
 try{await updateDoc(doc(db,"users",uid),{name:name.trim(),mobile:mobile.trim(),school:school.trim(),studentClass:studentClass.trim(),updatedAt:serverTimestamp()});await loadAdminData();alert("Student profile updated.")}catch(e){alert("Could not update student: "+e.message)}
}

function previewCertificate(e){e.preventDefault();const name=$("previewRecipient").value.trim(),registration=$("previewRegistration").value.trim(),category=$("previewCategory").value,date=$("previewIssueDate").value,note=$("certificatePreviewMessage");if(!name||!registration||!date){note.textContent="Fill in all preview fields.";note.className="message error";return}const params=new URLSearchParams({preview:"1",name,registration,category,date});window.open("science-olympiad-certificate.html?"+params.toString(),"_blank","noopener");note.textContent="Sample preview opened in a new tab. No certificate was issued or saved.";note.className="message success"}
async function issueAllOlympiadCertificates(){
 const button=$("issueAllOlympiadCertificates"),note=$("bulkCertificateMessage");
 if(!confirm("Issue a Certificate of Participation to every student who submitted a QCO Science Olympiad 2027 exam? Existing certificates will be kept unchanged."))return;
 button.disabled=true;note.textContent="Checking submitted examinations…";note.className="message";
 try{
  const snap=await getDocs(query(collection(db,"submissions"),limit(1000)));
  const attempts=snap.docs.filter(s=>String(s.data().quizId||"").startsWith("qco-so27-")&&["submitted","graded_pending_release","graded","published"].includes(s.data().status));
  let issued=0,existing=0,skipped=0;
  for(const attempt of attempts){
   const data=attempt.data();
   if(!data.uid){skipped++;continue;}
   const studentSnap=await getDoc(doc(db,"users",data.uid));
   if(!studentSnap.exists()){skipped++;continue;}
   const student=studentSnap.data(),registrationNumber=student.registrationNumber||student.studentId||data.registrationNumber;
   if(!registrationNumber){skipped++;continue;}
   const suffix=String(registrationNumber).toUpperCase().replace(/[^A-Z0-9]/g,"");
   const certificateId=("QCO-SO27-2027-"+suffix).slice(0,60);
   const ref=doc(db,"certificates",certificateId),old=await getDoc(ref);
   if(old.exists()){existing++;continue;}
   const issueDate=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
   await setDoc(ref,{certificateId,recipientName:student.name||student.fullName||"Science Olympiad Participant",awardTitle:"Certificate of Participation",eventName:"QCO Science Olympiad 2027",issueDate,status:"active",createdAt:serverTimestamp(),createdBy:auth.currentUser.uid,uid:data.uid,registrationNumber,category:student.category||""});
   issued++;
  }
  note.textContent="Completed: "+issued+" new certificates issued; "+existing+" already existed; "+skipped+" records skipped. Students can view issued certificates in their Student Dashboard.";
  note.className="message success";await loadAdminData();
 }catch(e){console.error("Bulk Olympiad certificate issue failed:",e);note.textContent="Could not complete certificate issuing: "+(e.code||e.message||"Unknown error");note.className="message error";}
 finally{button.disabled=false;}
}
async function issueCertificate(e){e.preventDefault();const button=$("saveCertificateBtn"),note=$("certificateMessage");const id=$("certificateIdInput").value.trim().toUpperCase().replace(/\s+/g,"-");const recipientName=$("certificateRecipient").value.trim(),awardTitle=$("certificateAward").value.trim(),eventName=$("certificateEvent").value.trim(),issueDate=$("certificateIssueDate").value;if(!/^[A-Z0-9-]{4,60}$/.test(id)){note.textContent="Use 4–60 characters: English letters, numbers or hyphens.";note.className="message error";return}button.disabled=true;note.textContent="Saving certificate…";note.className="message";try{const ref=doc(db,"certificates",id);const existing=await getDoc(ref);if(existing.exists())throw new Error("This Certificate ID already exists. Use a unique ID.");await setDoc(ref,{certificateId:id,recipientName,awardTitle,eventName,issueDate,status:"active",createdAt:serverTimestamp(),createdBy:auth.currentUser.uid});$("certificateForm").reset();note.textContent="Certificate issued successfully. Verification ID: "+id;note.className="message success";await loadAdminData()}catch(err){note.textContent="Could not issue certificate: "+(err.message||"Unknown error");note.className="message error"}finally{button.disabled=false}}
