import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { OLYMPIAD_QUIZZES } from "./science-olympiad-2027-questions.js";
const app=getApps().find(a=>a.name==="[DEFAULT]")||initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
onAuthStateChanged(auth,async user=>{
 const host=document.getElementById("olympiadManagement");if(!host||host.querySelector("#seedOlympiadQuestions"))return;
 const btn=document.createElement("button");btn.id="seedOlympiadQuestions";btn.type="button";btn.className="primary-btn";btn.style.marginTop="12px";btn.textContent="Install 3 Olympiad Question Banks";
 const note=document.createElement("p");note.className="message";note.id="seedOlympiadStatus";note.setAttribute("role","status");host.append(btn,note);
 if(!user){btn.disabled=true;note.textContent="Admin login required.";return;}
 const profile=await getDoc(doc(db,"users",user.uid));if(!profile.exists()||profile.data().role!=="admin"){btn.disabled=true;note.textContent="Admin access required.";return;}
 btn.addEventListener("click",async()=>{
  if(!confirm("Create or update the three QCO Science Olympiad 2027 question banks? Existing student submissions will not be changed."))return;
  btn.disabled=true;note.textContent="Installing question banks…";
  try{
   for(const [key,quiz] of Object.entries(OLYMPIAD_QUIZZES)){
    const publicRef=doc(db,"quizzes",quiz.id),keyRef=doc(db,"quizKeys",quiz.id),existing=await getDoc(publicRef);
    if(existing.exists())throw new Error("Question bank already exists: "+quiz.category+". No files were overwritten.");
    const questions=quiz.questions.map(([text,options])=>({text,options}));
    const answers=quiz.questions.map(([, ,correct])=>correct);
    await setDoc(publicRef,{title:quiz.title,description:"১০টি বিশ্লেষণধর্মী বহুনির্বাচনী প্রশ্ন। সময়: ৬০ মিনিট।",category:quiz.category,durationMinutes:60,questionCount:questions.length,totalMarks:questions.length,questions,published:true,examStart:"2027-01-02T20:00:00+06:00",examEnd:"2027-01-02T21:00:00+06:00",createdAt:serverTimestamp(),createdBy:user.uid});
    await setDoc(keyRef,{quizId:quiz.id,answers,marks:answers.map(()=>1),totalMarks:answers.length,createdAt:serverTimestamp()});
   }
   note.className="message success";note.textContent="All three question banks installed. Each contains 10 questions and a protected answer key.";
  }catch(e){console.error(e);note.className="message error";note.textContent="Setup stopped: "+e.message+". Check which banks already exist before retrying.";}
  finally{btn.disabled=false;}
 });
});
