import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInAnonymously, setPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, getDocFromServer, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const EMAILJS_SERVICE_ID="service_8ode1sj", EMAILJS_TEMPLATE_ID="template_z03wy6i", EMAILJS_PUBLIC_KEY="4cONbe3PyfiGzKILV";
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app,"(default)");
// Keep the existing QCO login untouched. Science Olympiad gets its own Auth session,
// while sharing the same Firebase project and Firestore database.
const olympiadApp=initializeApp(firebaseConfig,"QCOScienceOlympiad2027");
const olympiadAuth=getAuth(olympiadApp),olympiadDb=getFirestore(olympiadApp,"(default)");
let activeDb=db;
const $=id=>document.getElementById(id),statusBox=$("registrationStatus"),form=$("registrationForm"),message=$("formMessage"),submit=$("submitButton");
let isOpen=false,activeAuth=null;
// Registration closes at the start of 1 January 2027, Bangladesh time (UTC+6).
const REGISTRATION_DEADLINE = new Date("2027-01-01T00:00:00+06:00");
const EXAM_TEXT = "পরীক্ষা আগামী ২ জানুয়ারি ২০২৭, রাত ৮ ঘটিকায় (বাংলাদেশ সময়)।";

function showMessage(text,error=false){message.className="so-message "+(error?"so-error":"so-success");message.textContent=text;}

async function getSession(){
  // Preserve legacy anonymous Olympiad sessions created before this fix.
  if(auth.currentUser?.isAnonymous){activeAuth=auth;activeDb=db;}
  else if(olympiadAuth.currentUser){activeAuth=olympiadAuth;activeDb=olympiadDb;}
  else if(auth.currentUser && !auth.currentUser.isAnonymous){activeAuth=olympiadAuth;activeDb=olympiadDb;}
  else{activeAuth=auth;activeDb=db;}
  await setPersistence(activeAuth,browserLocalPersistence);
  return activeAuth.currentUser || (await signInAnonymously(activeAuth)).user;
}

function dashboardUrl(){
  return "student.html?olympiadAuth=2027";
}

try{
 const ref=doc(db,"olympiadSettings","public"),snap=await getDocFromServer(ref),data=snap.exists()?snap.data():null;
 const beforeDeadline = Date.now() < REGISTRATION_DEADLINE.getTime();
 isOpen=!!data&&data.registrationOpen===true&&beforeDeadline;
 console.info("[QCO Science Olympiad]",{projectId:firebaseConfig.projectId,databaseId:"(default)",path:ref.path,exists:snap.exists(),registrationOpen:data?.registrationOpen});
 if(isOpen){
  statusBox.textContent="Registration is open. Complete the form below.";
  statusBox.style.background="#e9f8ef";statusBox.style.color="#17633a";form.hidden=false;
  const user=await getSession(),profile=await getDoc(doc(activeDb,"users",user.uid));
  if(profile.exists()&&profile.data().registrationNumber){
   statusBox.textContent="You are already registered. Opening your dashboard…";
   location.replace(dashboardUrl());
  }
 }else if(!beforeDeadline){
  statusBox.textContent="Science Olympiad 2027-এর নিবন্ধন কার্যক্রম বন্ধ হয়েছে। "+EXAM_TEXT;
  statusBox.style.background="#fff1f0";statusBox.style.color="#a12622";
 }else statusBox.textContent=snap.exists()?"Registration is currently closed. QCO will publish an announcement when registration begins.":"Registration setup is incomplete. Please contact QCO.";
}catch(e){console.error(e);statusBox.textContent="Registration status could not be read ("+(e.code||"unknown error")+"). Please contact QCO.";}

form.addEventListener("submit",async e=>{
 e.preventDefault();if(!isOpen)return;submit.disabled=true;submit.textContent="Submitting…";message.textContent="";
 try{
  const user=await getSession(),data=Object.fromEntries(new FormData(form).entries());
  for(const k of ["fullName","email","institution","studentClass","district","mobile"])data[k]=(data[k]||"").trim();
  data.email=data.email.toLowerCase();
  const counterRef=doc(activeDb,"counters","scienceOlympiad2027");
  const registrationNumber=await runTransaction(activeDb,async tx=>{
   const counter=await tx.get(counterRef),userRef=doc(activeDb,"users",user.uid),profile=await tx.get(userRef);
   const next=(counter.exists()?Number(counter.data().count)||0:0)+1,id="QCO-SO27-"+String(next).padStart(3,"0");
   if(profile.exists())throw new Error(profile.data().registrationNumber?"This account already has a Science Olympiad registration.":"This account already has a QCO profile. Please contact QCO support.");
   const record={...data,uid:user.uid,registrationNumber:id,status:"pending",createdAt:serverTimestamp()};
   tx.set(counterRef,{count:next,updatedAt:serverTimestamp()});
   tx.set(doc(activeDb,"scienceOlympiad2027Registrations",id),record);
   tx.set(userRef,{uid:user.uid,role:"student",name:data.fullName,email:data.email,mobile:data.mobile,school:data.institution,studentClass:data.studentClass,category:data.category,district:data.district,registrationNumber:id,accountType:"science-olympiad-2027",createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
   return id;
  });
  form.reset();showMessage("Registration successful! Your Registration ID is "+registrationNumber+". Opening your student dashboard…");
  try{
   const response=await fetch("https://api.emailjs.com/api/v1.0/email/send",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({service_id:EMAILJS_SERVICE_ID,template_id:EMAILJS_TEMPLATE_ID,user_id:EMAILJS_PUBLIC_KEY,template_params:{to_email:data.email,to_name:data.fullName,registration_number:registrationNumber,category:data.category,institution:data.institution}})});
   if(!response.ok)console.warn("EmailJS failed:",await response.text());
  }catch(mailError){console.warn("Confirmation email failed:",mailError);}
  setTimeout(()=>location.replace(dashboardUrl()),900);
 }catch(err){console.error("[QCO Science Olympiad] registration failed:",err);showMessage(err.message||"Registration could not be submitted. Please try again later.",true);}
 finally{submit.disabled=false;submit.textContent="Submit Registration";}
});
