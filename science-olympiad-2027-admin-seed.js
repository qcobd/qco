import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { OLYMPIAD_QUIZZES } from "./science-olympiad-2027-questions.js";
const app=getApps().find(a=>a.name==="[DEFAULT]")||initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
let button,note,working=false;
onAuthStateChanged(auth,async user=>{
 const host=document.getElementById("olympiadManagement");if(!host)return;
 button=document.getElementById("seedOlympiadQuestions");note=document.getElementById("seedOlympiadStatus");if(!button){button=document.createElement("button");button.id="seedOlympiadQuestions";button.type="button";button.className="primary-btn";button.style.marginTop="12px";button.textContent="Install 3 Olympiad Question Banks";host.append(button);}if(!note){note=document.createElement("p");note.className="message";note.id="seedOlympiadStatus";note.setAttribute("role","status");button.insertAdjacentElement("afterend",note);}
 button.disabled=true;
 if(!user){note.textContent="Admin login required.";return;}
 try{
  const profile=await getDoc(doc(db,"users",user.uid));
  if(!profile.exists()||profile.data().role!=="admin"){note.textContent="Admin access required.";return;}
  note.textContent="Admin verified. Install the three question banks when ready.";
  button.disabled=false;
  button.onclick=async()=>{
   if(working||!confirm("Create the three QCO Science Olympiad 2027 question banks? Existing banks will not be overwritten."))return;
   working=true;button.disabled=true;note.textContent="Installing question banks…";
   try{
    for(const quiz of Object.values(OLYMPIAD_QUIZZES)){
     const publicRef=doc(db,"quizzes",quiz.id),keyRef=doc(db,"quizKeys",quiz.id),existing=await getDoc(publicRef);
     if(existing.exists()){console.info("Keeping existing question bank:",quiz.category);continue;}
     const questions=quiz.questions.map(([text,options])=>({text,options})),answers=quiz.questions.map(([, ,correct])=>correct);
     await setDoc(publicRef,{title:quiz.title,description:"১০টি বিশ্লেষণধর্মী বহুনির্বাচনী প্রশ্ন। সময়: ৬০ মিনিট।",category:quiz.category,durationMinutes:60,questionCount:questions.length,totalMarks:questions.length,questions,published:true,examStart:"2027-01-02T20:00:00+06:00",examEnd:"2027-01-02T21:00:00+06:00",createdAt:serverTimestamp(),createdBy:user.uid});
     await setDoc(keyRef,{quizId:quiz.id,answers,marks:answers.map(()=>1),totalMarks:answers.length,createdAt:serverTimestamp()});
    }
    note.className="message success";note.textContent="All three question banks installed. Each contains 10 questions and a protected answer key.";
   }catch(e){console.error(e);note.className="message error";note.textContent="Setup stopped: "+e.message+". Check existing banks before retrying.";}
   finally{working=false;button.disabled=false;}
  };
 }catch(e){note.textContent="Could not verify administrator: "+e.message;}
});
