import {initializeApp} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-app.js";
import {getFirestore,doc,getDoc} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";

const app=initializeApp(firebaseConfig);
const db=getFirestore(app,"(default)");
const form=document.getElementById("verifyForm");
const input=document.getElementById("certificateId");
const button=document.getElementById("verifyButton");
const result=document.getElementById("verifyResult");

const safe=value=>String(value??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cleanId=value=>String(value??"").trim().toUpperCase().replace(/\s+/g,"");

form.addEventListener("submit",async e=>{
 e.preventDefault();
 const id=cleanId(input.value);
 if(!id)return;
 input.value=id;
 button.disabled=true;
 button.textContent="Checking…";
 result.textContent="";
 try{
  // Certificate ID is also the Firestore document ID created by the QCO admin panel.
  const snap=await getDoc(doc(db,"certificates",id));
  if(!snap.exists()){
   result.innerHTML='<div class="invalid"><h3>Certificate not found</h3><p>No active QCO certificate record matches this ID. Check the ID printed on the certificate and try again.</p></div>';
   return;
  }
  const d=snap.data();
  if(d.status!=="active" || (d.certificateId && cleanId(d.certificateId)!==id)){
   result.innerHTML='<div class="invalid"><h3>Certificate is not valid</h3><p>This certificate record is inactive or its ID does not match. Contact QCO for clarification.</p></div>';
   return;
  }
  const rows=[
   ["Certificate ID",d.certificateId||snap.id],
   ["Name",d.recipientName],
   ["Registration ID",d.registrationNumber],
   ["Award / Achievement",d.awardTitle],
   ["Event",d.eventName],
   ["Category",d.category],
   ["Issue date",d.issueDate]
  ].filter(([label,value])=>value!==undefined && value!==null && String(value).trim()!=="");
  result.innerHTML='<div class="verified"><h3>✓ Certificate verified</h3>'+rows.map(([label,value])=>'<p><b>'+safe(label)+':</b> '+safe(value)+'</p>').join("")+'<p><b>Issued by:</b> Quiz Competition Organization (QCO)</p></div>';
 }catch(err){
  console.error("QCO certificate verification failed:",err);
  result.innerHTML='<div class="invalid"><h3>Could not verify right now</h3><p>The verification service could not access the official record. Please try again later. If the issue continues, contact QCO.</p></div>';
 }finally{
  button.disabled=false;
  button.textContent="Verify Certificate";
 }
});
document.getElementById("year").textContent=new Date().getFullYear();
const prefill=new URLSearchParams(location.search).get("id");
if(prefill){input.value=prefill;form.requestSubmit();}
