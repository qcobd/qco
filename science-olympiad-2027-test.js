import {initializeApp,getApps} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {getFirestore,doc,getDoc} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";
import {OLYMPIAD_QUIZZES} from "./science-olympiad-2027-questions.js";
const $=id=>document.getElementById(id);
const app=getApps().find(a=>a.name==="[DEFAULT]")||initializeApp(firebaseConfig);
const auth=getAuth(app),db=getFirestore(app,"(default)");
let approved=false,questions=[],answers=[],flags=[],tick=null,deadline=0,submitted=false,current=0;
onAuthStateChanged(auth,async user=>{
 $("setup").hidden=true;
 if(!user){$("authStatus").textContent="অ্যাডমিন লগইন পাওয়া যায়নি। আগে Admin Dashboard-এ লগইন করুন, তারপর এই পেজ খুলুন।";return;}
 try{const p=await getDoc(doc(db,"users",user.uid));approved=p.exists()&&p.data().role==="admin";
  if(!approved){$("authStatus").textContent="প্রবেশাধিকার নেই। শুধু অনুমোদিত QCO Admin এই টেস্ট পেজ ব্যবহার করতে পারবেন।";return;}
  $("authStatus").textContent="অ্যাডমিন যাচাই সফল। এখন বিভাগ বেছে টেস্ট শুরু করুন।";$("setup").hidden=false;
 }catch(e){$("authStatus").textContent="অ্যাডমিন যাচাই করা যায়নি: "+(e.message||e);}
});

function showIntegrityNotice(message){
 let box=document.getElementById("qco-integrity-notice");
 if(!box){box=document.createElement("div");box.id="qco-integrity-notice";box.setAttribute("role","alert");box.setAttribute("aria-live","assertive");Object.assign(box.style,{position:"fixed",top:"10px",left:"50%",transform:"translateX(-50%)",width:"min(92vw,680px)",zIndex:"99999",padding:"13px 17px",borderRadius:"12px",background:"#8f1d24",color:"#fff",boxShadow:"0 8px 28px rgba(0,0,0,.24)",fontWeight:"800",fontSize:"14px",lineHeight:"1.55",textAlign:"center",border:"1px solid #ffffff45"});document.body.append(box);}
 box.textContent="⚠ সতর্কবার্তা · "+message;box.style.display="block";
 clearTimeout(window.__qcoNoticeTimer);window.__qcoNoticeTimer=setTimeout(()=>{box.style.display="none"},6500);
}

let integrityTabAway=0,integrityBlur=0,integrityCopy=0;
function installTestIntegrityMonitor(){
 document.addEventListener("visibilitychange",()=>{if(document.hidden){integrityTabAway++;showIntegrityNotice("আপনি টেস্টের ট্যাব ছেড়েছেন। ঘটনাটি নথিভুক্ত হয়েছে।");}});
 window.addEventListener("blur",()=>{integrityBlur++;showIntegrityNotice("টেস্ট উইন্ডো থেকে ফোকাস সরে গেছে।");});
 ["copy","cut","contextmenu"].forEach(type=>window.addEventListener(type,()=>{integrityCopy++;showIntegrityNotice("কপি/কাট বা কনটেক্সট মেনু ব্যবহারের চেষ্টা শনাক্ত হয়েছে।");},true));
}
function render(){
 const [q,opts]=questions[current];const field=document.createElement("fieldset");field.className="test-q";
 const legend=document.createElement("legend");legend.textContent=(current+1)+". "+q;field.append(legend);
 opts.forEach((opt,j)=>{const label=document.createElement("label");label.className="test-opt";const radio=document.createElement("input");radio.type="radio";radio.name="currentQuestion";radio.value=j;radio.checked=answers[current]===j;radio.addEventListener("change",()=>answers[current]=j);label.append(radio,document.createTextNode(String.fromCharCode(65+j)+". "+opt));field.append(label)});
 $("questions").replaceChildren(field);$("questionCount").textContent="প্রশ্ন "+(current+1)+" / "+questions.length;$("progressBar").style.width=((answers.filter(x=>x>=0).length)/questions.length*100)+"%";
 $("flagQuestion").checked=!!flags[current];
 const nav=$("questionNav");nav.replaceChildren();questions.forEach((_,i)=>{const b=document.createElement("button");b.type="button";b.textContent=String(i+1);b.className=(i===current?"current ":"")+(answers[i]>=0?"answered ":"")+(flags[i]?"flagged":"");b.setAttribute("aria-label","প্রশ্ন "+(i+1)+(answers[i]>=0?", উত্তর দেওয়া হয়েছে":", উত্তর দেওয়া হয়নি")+(flags[i]?", পরে দেখার জন্য চিহ্নিত":""));b.addEventListener("click",()=>{current=i;render()});nav.append(b)});
 $("prevTest").disabled=current===0;$("nextTest").hidden=current===questions.length-1;$("submitTest").hidden=current!==questions.length-1;
}
function finish(auto=false){
 if(submitted)return;submitted=true;clearInterval(tick);$("submitTest").disabled=true;$("prevTest").disabled=true;$("nextTest").disabled=true;
 let score=0;questions.forEach((q,i)=>{if(answers[i]===q[2])score++;});
 const pct=Math.round(score/questions.length*100);$("questions").replaceChildren();const result=document.createElement("div");result.className="test-result";result.textContent=(auto?"সময় শেষ — ":"")+"আপনার স্কোর: "+score+"/"+questions.length+" ("+pct+"%)।";$("questions").append(result);
 questions.forEach(([q,opts,correct],i)=>{const field=document.createElement("fieldset");field.className="test-q";const legend=document.createElement("legend");legend.textContent=(i+1)+". "+q;field.append(legend);opts.forEach((opt,j)=>{const label=document.createElement("label");label.className="test-opt";if(j===correct)label.classList.add("correct");else if(j===answers[i])label.classList.add("wrong");label.textContent=String.fromCharCode(65+j)+". "+opt;field.append(label)});$("questions").append(field)});
 $("timer").textContent="টেস্ট সম্পন্ন";$("submitTest").textContent="জমা সম্পন্ন";$("questions").scrollIntoView({behavior:"smooth",block:"start"});
}
$("flagQuestion").addEventListener("change",e=>{flags[current]=e.target.checked;render()});
$("prevTest").addEventListener("click",()=>{if(current>0){current--;render();}});
$("nextTest").addEventListener("click",()=>{if(current<questions.length-1){current++;render();}});
$("startTest").addEventListener("click",()=>{if(!approved)return;integrityTabAway=0;integrityBlur=0;integrityCopy=0;installTestIntegrityMonitor();showIntegrityNotice("নকলবিরোধী পর্যবেক্ষণ চালু আছে। ট্যাব ছাড়লে বা কপি করার চেষ্টা করলে সতর্কবার্তা আসবে।");const quiz=OLYMPIAD_QUIZZES[$("category").value];questions=quiz.questions;answers=Array(questions.length).fill(-1);flags=Array(questions.length).fill(false);current=0;$("paperTitle").textContent=quiz.title;$("result").hidden=true;$("paper").hidden=false;$("setup").hidden=true;render();deadline=Date.now()+30*60*1000;const update=()=>{const left=Math.max(0,deadline-Date.now());$("timer").textContent=String(Math.floor(left/60000)).padStart(2,"0")+":"+String(Math.floor(left%60000/1000)).padStart(2,"0");if(left<=0)finish(true)};update();tick=setInterval(update,1000);$("paper").scrollIntoView({behavior:"smooth"});});
$("testForm").addEventListener("submit",e=>{e.preventDefault();if(confirm("টেস্ট জমা দিয়ে স্কোর দেখতে চান?"))finish(false)});
