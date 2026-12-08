// Gita Path cloud: phone-OTP sign-in and prasadam sync (Firebase Auth + Firestore).
// Works only on Firebase Hosting (gitashloka.web.app), which serves the project config at /__/firebase/init.json.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, RecaptchaVerifier, signInWithPhoneNumber, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

let cfg = null;
try { const r = await fetch("/__/firebase/init.json"); if (r.ok) cfg = await r.json(); } catch (e) {}

if (cfg && cfg.apiKey) {
  const app = initializeApp(cfg);
  const auth = getAuth(app);
  const db = getFirestore(app);
  let confirmation = null, verifier = null, timer = null, last = null, user = null;

  const push = (summary) => {
    last = summary;
    if (!user) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      setDoc(doc(db, "users", user.uid), { ...last, updated: serverTimestamp() }, { merge: true }).catch(() => {});
    }, 1500);
  };

  window.CLOUD = {
    user: () => user,
    push,
    async sendOtp(phone, containerId) {
      if (!verifier) verifier = new RecaptchaVerifier(auth, containerId, { size: "invisible" });
      confirmation = await signInWithPhoneNumber(auth, phone, verifier);
    },
    async verifyOtp(code) {
      if (!confirmation) throw new Error("Send OTP first");
      await confirmation.confirm(code);
    },
    logout: () => signOut(auth),
    saveMeaning(k, text) {
      if (!user) return;
      setDoc(doc(db, "users", user.uid, "meanings", k.replace(".", "_")), { k, text, at: serverTimestamp() }).catch(() => {});
    },
  };

  onAuthStateChanged(auth, async (u) => {
    user = u;
    if (u) {
      try {
        const snap = await getDoc(doc(db, "users", u.uid));
        window.PR?.merge(snap.exists() ? snap.data() : null);
      } catch (e) {
        window.PR?.merge(null);
      }
    } else if (location.hash === "#prasadam") window.PR?.render();
  });
}
