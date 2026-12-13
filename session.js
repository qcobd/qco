import{initializeApp}from"https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import{getAuth}from"https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import{firebaseConfig}from"./firebase-config.js";

export async function pickSession(){
  const mainApp=initializeApp(firebaseConfig);
  if(new URLSearchParams(location.search).get("olympiadAuth")==="2027"){
    const olympiadApp=initializeApp(firebaseConfig,"QCOScienceOlympiad2027");
    const olympiadAuth=getAuth(olympiadApp);
    await olympiadAuth.authStateReady();
    if(olympiadAuth.currentUser)return{app:olympiadApp,olympiad:true};
  }
  return{app:mainApp,olympiad:false};
}
