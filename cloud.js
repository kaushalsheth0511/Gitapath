// Gita Path cloud: phone-OTP sign-in and prasadam sync (Firebase Auth + Firestore).
// Works only on Firebase Hosting (gitashloka.web.app), which serves the project config at /__/firebase/init.json.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import { getAuth, RecaptchaVerifier, signInWithPhoneNumber, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app-check.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

let cfg = null;
try { const r = await fetch("/__/firebase/init.json"); if (r.ok) cfg = await r.json(); } catch (e) {}

if (cfg && cfg.apiKey) {
  const app = initializeApp(cfg);
  // App Check: proves requests come from this app (needed when AI Logic enforcement is on). Site key is public.
  try {
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider("6LelvUYuAAAAANYRxDJQRYEy0Kst50KRI1PiV33B"), isTokenAutoRefreshEnabled: true });
  } catch (e) { console.warn("appcheck", e); }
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
    async ask(question, langName, hints) {
      const { getAI, getGenerativeModel, GoogleAIBackend } = await import("https://www.gstatic.com/firebasejs/12.0.0/firebase-ai.js");
      const ai = getAI(app, { backend: new GoogleAIBackend() });
      const model = getGenerativeModel(ai, {
        model: "gemini-2.5-flash",
        systemInstruction: `You are a warm, wise elder in a family Bhagavad Gita app, used by adults and children in India. Someone has shared a real problem from their life. Answer like a caring grandparent who knows the Gita deeply: humane, gentle, never preachy, never judgmental, never fear-based.

Language: write every field in ${langName}, in simple everyday words a 12-year-old can follow (for Gujarati/Hindi use the native script, natural spoken style, not heavy Sanskritised words). Keep Sanskrit terms few and explain them.

Return only JSON with these fields:
- "feel": 1-2 sentences that first acknowledge their feeling with real empathy, in their situation. No platitudes.
- "teach": 3-5 sentences: what the Gita teaches about exactly this, connected to their words. You may mention how Arjuna faced something similar.
- "verses": 1 to 3 items {"ref":"chapter.verse","why":"1-2 sentences: how this verse speaks to THEIR situation"}. Only real Bhagavad Gita verses; prefer from the suggested list if they fit. Never invent or misnumber verses.
- "steps": 3 or 4 small, concrete things they can do today or this week, rooted in the Gita's teaching (each one short sentence).
- "story": 2-4 sentences: a short, true-to-tradition story or example from the Mahabharata, the Gita's setting, or a well-known saint that illustrates the point; empty string if nothing genuinely fits. Do not invent events.
- "close": one short warm blessing or encouraging line.

Safety: if the message suggests self-harm, suicide, abuse or danger, put care first: in "feel" say clearly that they matter and should talk to a trusted adult or family member right now, and mention Tele-MANAS 14416 (India, free, 24x7); keep teaching brief and gentle. Never give medical, legal or financial instructions; suggest a qualified person. For health matters you may add "please also see a doctor". If the question is not about life, values or the Gita, kindly say you can only help with life questions in the light of the Gita, with empty verses and steps.`,
        generationConfig: { responseMimeType: "application/json", temperature: 0.7, maxOutputTokens: 4096, thinkingConfig: { thinkingBudget: 1024 } },
      });
      const prompt = hints ? `${question}\n\n(Suggested verses that may fit:\n${hints})` : question;
      const r = await model.generateContent(prompt);
      const t = r.response.text().replace(/^```(json)?|```$/g, "").trim();
      return JSON.parse(t);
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
