// Gita Path cloud: phone-OTP sign-in and prasadam sync (Firebase Auth + Firestore).
// Works only on Firebase Hosting (gitashloka.web.app), which serves the project config at /__/firebase/init.json.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import { getAuth, RecaptchaVerifier, signInWithPhoneNumber, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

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
    // Life question: Gemini through Firebase AI Logic (enable "AI Logic" with the Gemini Developer API in the console).
    async ask(question, langName) {
      const { getAI, getGenerativeModel, GoogleAIBackend } = await import("https://www.gstatic.com/firebasejs/12.0.0/firebase-ai.js");
      const ai = getAI(app, { backend: new GoogleAIBackend() });
      const model = getGenerativeModel(ai, {
        model: "gemini-2.5-flash",
        systemInstruction: `You are a gentle guide in a family Bhagavad Gita app used by adults and children. Answer the user's life question using only the teachings of the Bhagavad Gita.
Reply in ${langName}. Write 80-150 words: warm, practical, simple, never preachy or fearful. Relate the teaching to the person's situation.
Choose 1 to 3 of the most relevant Bhagavad Gita verses, written as "chapter.verse" (e.g. "2.47"). Never invent verses.
If the question involves self-harm, suicide, abuse or danger, answer with care, urge them to talk to a trusted adult or family member now, and mention Tele-MANAS 14416 (India, free, 24x7). Do not give medical, legal or financial instructions; suggest a qualified person instead.
If the question is not about life, values or the Gita, gently say you can only help with life questions in the light of the Gita.
Return only JSON: {"answer": "...", "verses": ["2.47"]}`,
        generationConfig: { responseMimeType: "application/json", temperature: 0.6, maxOutputTokens: 900 },
      });
      const r = await model.generateContent(question);
      return JSON.parse(r.response.text());
    },
    // Name in Gujarati and Hindi script, written the way the family would spell it.
    async translit(name) {
      const { getAI, getGenerativeModel, GoogleAIBackend } = await import("https://www.gstatic.com/firebasejs/12.0.0/firebase-ai.js");
      const model = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), {
        model: "gemini-2.5-flash",
        systemInstruction: 'Transliterate the given Indian person name into Gujarati script and Hindi (Devanagari) script, spelled the way Indian families normally write it (e.g. "Kaushal Sheth" -> {"gu":"કૌશલ શેઠ","hi":"कौशल शेठ"}). Keep the same words; do not translate. Return only JSON {"gu":"...","hi":"..."}.',
        generationConfig: { responseMimeType: "application/json", temperature: 0, maxOutputTokens: 100 },
      });
      const r = await model.generateContent(String(name).slice(0, 40));
      return JSON.parse(r.response.text());
    },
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
