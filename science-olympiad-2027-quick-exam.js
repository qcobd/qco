import {initializeApp,getApps} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,signInAnonymously,setPersistence,browserLocalPersistence} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {getFirestore,doc,getDoc,setDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";
const app=getApps().find(a=>a.name==="QCOScienceOlympiad2027")||initializeApp(firebaseConfig,"QCOScienceOlympiad2027");
const auth=getAuth(app),db=getFirestore(app,"(default)");
const form=document.getElementById("quickExamForm"),button=document.getElementById("startButton"),message=document.getElementById("message");
const quizIds={"School Level":"qco-so27-school","College Level":"qco-so27-college","University Level":"qco-so27-university"};
const fixedCategory=document.body.dataset.category||"";
const ENTRY_START=Date.parse("2027-01-02T20:00:00+06:00"),ENTRY_END=Date.parse("2027-01-02T21:30:00+06:00");
form.addEventListener("submit",async e=>{
 e.preventDefault();
 if(Date.now()<ENTRY_START||Date.now()>=ENTRY_END){message.textContent="পরীক্ষায় প্রবেশের সময় রাত ৮:০০টা থেকে ৯:৩০টা পর্যন্ত।";return;}
 button.disabled=true;button.textContent="তথ্য যাচাই হচ্ছে…";message.textContent="";
 try{
  await setPersistence(auth,browserLocalPersistence);
  const user=auth.currentUser|| (await signInAnonymously(auth)).user;
  const data=Object.fromEntries(new FormData(form).entries());
  if(fixedCategory)data.category=fixedCategory;
  data.fullName=data.fullName.trim();data.institution=data.institution.trim();data.email=data.email.trim().toLowerCase();data.studentClass=(data.studentClass||"").trim();
  if(!quizIds[data.category])throw new Error("সঠিক ক্যাটাগরি নির্বাচন করো।");
  const guestRef=doc(db,"olympiadGuestExams",user.uid);
  const existingGuest=await getDoc(guestRef);
  if(!existingGuest.exists()){
   await setDoc(guestRef,{uid:user.uid,fullName:data.fullName,email:data.email,institution:data.institution,category:data.category,studentClass:data.studentClass,source:"quick-exam-portal",createdAt:serverTimestamp()});
  }
  message.textContent="তথ্য জমা হয়েছে। পরীক্ষা খুলছে…";
  location.href="science-olympiad-2027-exam.html?id="+encodeURIComponent(quizIds[data.category])+"&guest=1";
 }catch(err){console.error(err);message.textContent=(err.code==="permission-denied"?"পোর্টালের Firestore rules আপডেট ও Publish করা হয়নি।":(err.message||"প্রবেশ করা যায়নি।"));button.disabled=false;button.textContent="তথ্য জমা দিয়ে পরীক্ষায় প্রবেশ";}
});
