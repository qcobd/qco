import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";
import { firebaseConfig } from "./firebase-config.js";

const app=initializeApp(firebaseConfig),auth=getAuth(app),functions=getFunctions(app,"asia-south1");
const form=document.getElementById("recoveryForm"),emailInput=document.getElementById("email"),button=document.getElementById("sendBtn"),message=document.getElementById("message");
const recoveryKey="qco_so27_recovery_email";
function show(text,error=false){message.textContent=text;message.className="msg "+(error?"error":"success");}
const actionCodeSettings={url:new URL("science-olympiad-recovery.html",location.href).href,handleCodeInApp:true};

async function finishRecovery(){
 if(!isSignInWithEmailLink(auth,location.href))return;
 let email=localStorage.getItem(recoveryKey);
 if(!email)email=prompt("Enter the email address where you received the QCO verification link:");
 if(!email){show("Email verification was not completed. Please enter the registered email.",true);return;}
 button.disabled=true;button.textContent="Verifying…";
 try{
  const credential=await signInWithEmailLink(auth,email,location.href);
  if(!credential.user.emailVerified)throw new Error("Email verification could not be confirmed.");
  const recover=httpsCallable(functions,"recoverScienceOlympiadAccess");
  const result=await recover({});
  const olympiadApp=initializeApp(firebaseConfig,"QCOScienceOlympiad2027Recovery");
  const olympiadAuth=getAuth(olympiadApp);
  await signOut(olympiadAuth).catch(()=>{});
  const {signInWithCustomToken}=await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js");
  await signInWithCustomToken(olympiadAuth,result.data.customToken);
  localStorage.removeItem(recoveryKey);
  show("Email verified. Your existing registration has been linked. Opening your dashboard…");
  setTimeout(()=>location.replace("student.html?olympiadAuth=2027"),700);
 }catch(error){console.error(error);show(error.message||"Could not recover this registration. Please contact QCO.",true);}
 finally{button.disabled=false;button.textContent="Send verification link";}
}
form.addEventListener("submit",async e=>{
 e.preventDefault();const email=emailInput.value.trim().toLowerCase();if(!email)return;
 button.disabled=true;button.textContent="Sending…";
 try{
  await sendSignInLinkToEmail(auth,email,actionCodeSettings);
  localStorage.setItem(recoveryKey,email);
  show("Verification link sent. Open the email on this same device and browser to restore your dashboard.");
 }catch(error){console.error(error);show(error.message||"Could not send verification link. Please try again.",true);}
 finally{button.disabled=false;button.textContent="Send verification link";}
});
if(isSignInWithEmailLink(auth,location.href))finishRecovery();
