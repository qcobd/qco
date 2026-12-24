import{initializeApp}from"https://www.gstatic.com/firebasejs/11.8.0/firebase-app.js";
import{getFirestore,collection,getDocs,query,where}from"https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";
import{firebaseConfig}from"./firebase-config.js";
const app=initializeApp(firebaseConfig),db=getFirestore(app);
const bank={
general:[
{q:"What is the national flower of Bangladesh?",o:["Rose","Water lily","Hibiscus","Jasmine"],a:1,e:"The water lily (Shapla) is the national flower of Bangladesh."},
{q:"When is the Independence Day of Bangladesh?",o:["21 February","26 March","16 December","14 April"],a:1,e:"Bangladesh celebrates Independence Day on 26 March."},
{q:"In which year was the United Nations established?",o:["1945","1947","1952","1960"],a:0,e:"The United Nations was established on 24 October 1945."},
{q:"Where is the National Martyrs' Memorial of Bangladesh located?",o:["Savar","Cumilla","Chattogram","Rajshahi"],a:0,e:"The National Martyrs' Memorial is located in Savar, near Dhaka."},
{q:"When is World Environment Day observed?",o:["5 June","22 April","16 September","1 May"],a:0,e:"World Environment Day is observed every year on 5 June."},
{q:"What is the currency of Bangladesh?",o:["Rupee","Taka","Dinar","Riyal"],a:1,e:"The official currency of Bangladesh is the taka."}
],
science:[
{q:"Which gas do plants absorb during photosynthesis?",o:["Oxygen","Carbon dioxide","Nitrogen","Hydrogen"],a:1,e:"Plants absorb carbon dioxide and release oxygen during photosynthesis."},
{q:"Which organ pumps blood through the human body?",o:["Lungs","Liver","Heart","Kidneys"],a:2,e:"The heart circulates blood by rhythmic contractions."},
{q:"What is the chemical formula of water?",o:["CO2","O2","H2O","NaCl"],a:2,e:"A water molecule contains two hydrogen atoms and one oxygen atom."},
{q:"In which medium does light travel fastest?",o:["Air","Water","Glass","Vacuum"],a:3,e:"Light travels fastest in a vacuum."},
{q:"Which of these is a good source of vitamin C?",o:["Lemon","Rice","Fish","Egg"],a:0,e:"Citrus fruits such as lemons are good sources of vitamin C."},
{q:"What is Earth's natural satellite?",o:["Mars","The Moon","The Sun","Venus"],a:1,e:"The Moon is Earth's natural satellite."}
],
math:[
{q:"What is 12 × 8?",o:["84","96","108","112"],a:1,e:"12 × 8 = 96."},
{q:"What is the sum of the interior angles of a triangle?",o:["90°","180°","270°","360°"],a:1,e:"The interior angles of every triangle add up to 180°."},
{q:"What is 25% of 200?",o:["25","40","50","75"],a:2,e:"200 × 25/100 = 50."},
{q:"What is the square root of 144?",o:["10","11","12","14"],a:2,e:"12 × 12 = 144, so the square root is 12."},
{q:"How many items are in one dozen?",o:["10","12","15","20"],a:1,e:"One dozen equals 12 items."},
{q:"What is the decimal form of 3/4?",o:["0.25","0.5","0.75","1.25"],a:2,e:"3 divided by 4 equals 0.75."}
],
ict:[
{q:"What does CPU stand for?",o:["Central Processing Unit","Computer Personal Unit","Central Program Utility","Control Processing User"],a:0,e:"CPU stands for Central Processing Unit."},
{q:"Which of these is an input device?",o:["Monitor","Printer","Keyboard","Speaker"],a:2,e:"A keyboard is used to enter information into a computer."},
{q:"Which markup language is primarily used to structure web pages?",o:["HTML","HTTP","FTP","SQL"],a:0,e:"HTML defines the structure of web pages."},
{q:"How many bits are in one byte?",o:["4","8","16","32"],a:1,e:"One byte contains 8 bits."},
{q:"Which is a good characteristic of a secure password?",o:["Your name","Your birth date","A short, common word","A long, unique passphrase"],a:3,e:"Use a long, unique passphrase and avoid reusing passwords across websites."},
{q:"What does a URL usually identify?",o:["A web address","Computer memory","A printer type","A file size"],a:0,e:"A URL is the address of an online resource."}
]};
const labels={general:"General Knowledge",science:"Science",math:"Mathematics",ict:"Information & Communication Technology"},$=id=>document.getElementById(id);
async function loadPublishedBank(){
 try{
  const snap=await getDocs(query(collection(db,"learningQuestions"),where("published","==",true)));
  snap.forEach(s=>{const d=s.data();if(!bank[d.subject]||!Array.isArray(d.options)||d.options.length!==4)return;bank[d.subject].push({q:d.question,o:d.options,a:Number(d.correctIndex),e:d.explanation||"Review the correct answer and keep practising."})});
 }catch(e){console.warn("QCO Learning Zone question bank unavailable; using built-in practice set.",e)}
}
let subject="general",round=[],index=0,score=0,answered=false;
function shuffle(list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function startRound(){round=shuffle(bank[subject]).slice(0,5);index=0;score=0;answered=false;$("roundSummary").hidden=true;$("nextQuestion").disabled=true;$("nextQuestion").textContent="Next question →";render()}
function render(){const q=round[index];$("subjectLabel").textContent=labels[subject];$("questionCount").textContent="QUESTION "+(index+1)+" / "+round.length;$("progressBar").style.width=(index/round.length*100)+"%";const root=$("questionRoot");root.replaceChildren();const card=document.createElement("article");card.className="learning-question";const title=document.createElement("h3");title.textContent=(index+1)+". "+q.q;const opts=document.createElement("div");opts.className="learning-options";const explanation=document.createElement("p");explanation.className="learning-explanation";explanation.textContent=q.e;q.o.forEach((option,i)=>{const b=document.createElement("button");b.type="button";b.className="learning-option";b.textContent=String.fromCharCode(65+i)+". "+option;b.onclick=()=>choose(i,q,opts,explanation);opts.append(b)});card.append(title,opts,explanation);root.append(card);$("nextQuestion").disabled=true}
function choose(choice,q,opts,explanation){if(answered)return;answered=true;const buttons=[...opts.children];buttons.forEach((b,i)=>{b.disabled=true;if(i===q.a)b.classList.add("correct");else if(i===choice)b.classList.add("incorrect")});if(choice===q.a)score++;explanation.classList.add("show");$("nextQuestion").disabled=false;$("nextQuestion").textContent=index===round.length-1?"See result":"Next question →"}
$("nextQuestion").onclick=()=>{if(!answered)return;if(index<round.length-1){index++;answered=false;render()}else{$("progressBar").style.width="100%";$("questionRoot").replaceChildren();$("roundSummary").hidden=false;$("roundSummary").textContent="Your score: "+score+" / "+round.length+". Practise again and review the explanations for incorrect answers.";$("nextQuestion").disabled=true;$("nextQuestion").textContent="Round completed"}};
$("restartRound").onclick=startRound;$("subjectList").addEventListener("click",e=>{const b=e.target.closest("[data-subject]");if(!b)return;subject=b.dataset.subject;document.querySelectorAll(".subject-btn").forEach(x=>x.classList.toggle("active",x===b));startRound()});loadPublishedBank().finally(startRound);