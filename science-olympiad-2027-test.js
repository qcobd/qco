import {initializeApp,getApps} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {getFirestore,doc,getDoc} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";
import {OLYMPIAD_QUIZZES} from "./science-olympiad-2027-questions.js";
const $=id=>document.getElementById(id);
const app=getApps().find(a=>a.name==="[DEFAULT]")||initializeApp(firebaseConfig);
const auth=getAuth(app),db=getFirestore(app,"(default)");
let approved=false,questions=[],answers=[],tick=null,deadline=0,submitted=false;
onAuthStateChanged(auth,async user=>{
 $("setup").hidden=true;
 if(!user){$("authStatus").textContent="অ্যাডমিন লগইন পাওয়া যায়নি। আগে Admin Dashboard-এ লগইন করুন, তারপর এই পেজ খুলুন।";return;}
 try{const p=await getDoc(doc(db,"users",user.uid));approved=p.exists()&&p.data().role==="admin";
  if(!approved){$("authStatus").textContent="প্রবেশাধিকার নেই। শুধু অনুমোদিত QCO Admin এই টেস্ট পেজ ব্যবহার করতে পারবেন।";return;}
  $("authStatus").textContent="অ্যাডমিন যাচাই সফল। এখন বিভাগ বেছে টেস্ট শুরু করুন।";$("setup").hidden=false;
 }catch(e){$("authStatus").textContent="অ্যাডমিন যাচাই করা যায়নি: "+(e.message||e);}
});
function render(){
 const key=$("category").value,quiz=OLYMPIAD_QUIZZES[key];questions=quiz.questions;answers=Array(questions.length).fill(-1);
 $("paperTitle").textContent=quiz.title;$("questions").replaceChildren();$("result").hidden=true;
 questions.forEach(([q,opts],i)=>{const field=document.createElement("fieldset");field.className="test-q";const legend=document.createElement("legend");legend.textContent=(i+1)+". "+q;field.append(legend);
 opts.forEach((opt,j)=>{const label=document.createElement("label");label.className="test-opt";const radio=document.createElement("input");radio.type="radio";radio.name="question"+i;radio.value=j;radio.addEventListener("change",()=>answers[i]=j);label.append(radio,document.createTextNode(String.fromCharCode(65+j)+". "+opt));field.append(label)});$("questions").append(field)});
}
function finish(auto=false){
 if(submitted)return;submitted=true;clearInterval(tick);$("submitTest").disabled=true;
 let score=0;questions.forEach((q,i)=>{const correct=q[2];if(answers[i]===correct)score++;const field=$("questions").children[i];[...field.querySelectorAll(".test-opt")].forEach((label,j)=>{if(j===correct)label.classList.add("correct");else if(j===answers[i])label.classList.add("wrong")})});
 const pct=Math.round(score/questions.length*100);$("result").hidden=false;$("result").textContent=(auto?"সময় শেষ — ":"")+"আপনার স্কোর: "+score+"/"+questions.length+" ("+pct+"%)। সবুজ চিহ্নিত অপশন সঠিক উত্তর।";
 $("timer").textContent="জমা সম্পন্ন";$("submitTest").textContent="টেস্ট সম্পন্ন";$("result").scrollIntoView({behavior:"smooth",block:"center"});
}
$("startTest").addEventListener("click",()=>{if(!approved)return;render();$("paper").hidden=false;$("setup").hidden=true;deadline=Date.now()+30*60*1000;const update=()=>{const left=Math.max(0,deadline-Date.now());$("timer").textContent=String(Math.floor(left/60000)).padStart(2,"0")+":"+String(Math.floor(left%60000/1000)).padStart(2,"0");if(left<=0)finish(true)};update();tick=setInterval(update,1000);$("paper").scrollIntoView({behavior:"smooth"});});
$("testForm").addEventListener("submit",e=>{e.preventDefault();if(confirm("টেস্ট জমা দিয়ে স্কোর দেখতে চান?"))finish(false)});
