// Gita Path cloud: phone-OTP sign-in and prasadam sync (Firebase Auth + Firestore).
// Works only on Firebase Hosting (gitashloka.web.app), which serves the project config at /__/firebase/init.json.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import { getAuth, RecaptchaVerifier, signInWithPhoneNumber, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app-check.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp, addDoc, collection } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

let cfg = null;
try { const r = await fetch("/__/firebase/init.json"); if (r.ok) cfg = await r.json(); } catch (e) {}

if (cfg && cfg.apiKey) {
  const app = initializeApp(cfg);
  // App Check: proves requests come from this app (needed when AI Logic enforcement is on). Site key is public.
  // App Check is OFF for now: its tokens are being rejected as invalid, and with AI Logic in Monitoring mode
  // requests without a token are allowed. Open the site with ?ac to test App Check; switch it back on before 21 Jan 2027.
  if (/[?&]ac\b/.test(location.search)) try {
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

  // Gemini model names change over time; try the best one first and remember whichever works.
  const MODELS = ["gemini-3.5-flash", "gemini-3.5-flash-lite"];
  async function gen(make, prompt) {
    let saved = null; try { saved = localStorage.getItem("gp.model"); } catch (e) {}
    const list = saved && MODELS.includes(saved) ? [saved, ...MODELS.filter(m => m !== saved)] : MODELS;
    let last;
    for (const m of list) {
      try { const r = await make(m).generateContent(prompt); try { localStorage.setItem("gp.model", m); } catch (e) {} return r; }
      catch (e) { last = e; if (!/404|not found|no longer available/i.test(String(e && e.message))) throw e; }
    }
    throw last;
  }

  window.CLOUD = {
    user: () => user,
    push,
    async sendOtp(phone, containerId) {
      if (!verifier) verifier = new RecaptchaVerifier(auth, containerId, { size: "invisible" });
      try { confirmation = await signInWithPhoneNumber(auth, phone, verifier); }
      catch (e) { try { verifier.clear(); } catch (x) {} verifier = null; throw e; }
    },
    async verifyOtp(code) {
      if (!confirmation) throw new Error("Send OTP first");
      await confirmation.confirm(code);
    },
    logout: () => signOut(auth),
    // Life question: Gemini through Firebase AI Logic (enable "AI Logic" with the Gemini Developer API in the console).
    async ask(question, langName, hints, stories, gita) {
      const { getAI, getGenerativeModel, GoogleAIBackend } = await import("https://www.gstatic.com/firebasejs/12.0.0/firebase-ai.js");
      const ai = getAI(app, { backend: new GoogleAIBackend() });
      const make = (m) => getGenerativeModel(ai, {
        model: m,
        systemInstruction: `You are the voice of a family Bhagavad Gita app used by adults and children in India. Someone shares a real question from their life. Answer the way a respected Indian elder or a good school teacher would talk to them at home - warm, simple, direct, with quiet confidence. Never preachy, never judgmental, never fear-based.

VOICE (very important):
- Write all fields in ${langName}. For English, use natural Indian English as spoken in educated Indian homes - simple, warm, a little conversational (e.g. "Arjuna also felt exactly this.", "Try this for one week.", "See, it happens to all of us."). Do not overdo it or caricature it. Do not use endearments like "beta", "my child" or "dear" - speak with respect, as to an equal; only if the person is clearly a child may you be a little more affectionate. No dramatic or flowery words ("sacred", "noble", "hurls", "wash away") - plain, calm language. For Gujarati/Hindi use the native script and everyday spoken language, not heavy Sanskritised words; explain any Sanskrit term you use.
- Do NOT sound like an AI or a self-help article. Never use phrases like "I understand", "It's important to", "Remember,", "Ultimately", "In conclusion", "navigate", "journey", "embrace", "delve", "empower", "Great question", "As an AI". No em-dash chains, no bullet-point thinking inside sentences, no exclamation overload. Short sentences. Talk to the person, not about the topic.
- Keep the Gita's essence exact; simplify the words, never the meaning.

YOU ARE GIVEN: (1) THE GITA - every verse in order with its speaker and meaning; (2) a STORY LIBRARY; (3) the QUESTION. Use only these for scripture: never quote, number or describe a verse or a story from memory.

Return only JSON:
- "feel": 1 sentence that meets them where they are (their feeling or situation), in their own terms.
- "answer": 4-6 sentences of real guidance from the Gita for their exact question. Practical, specific to what they wrote.
- "verses": 1 to 3 items, the verses that truly speak to this, each {"ref":"chapter.verse","context":"2 sentences: when and why this was said in the Gita - who was speaking to whom, what had just been said or asked, read from the verses around it in THE GITA","why":"1 sentence: what it means for this person"}. The context is what makes a verse come alive, so make it concrete (e.g. "Arjuna has just said he would rather beg than fight his teachers. Krishna first..."). Use the surrounding verses; do not invent.
- "story_id": the [id] of a STORY LIBRARY story ONLY if one genuinely fits this question; otherwise "". Many questions need no story.
- "story_title", "story" (retell it in 4-6 sentences, faithful to the library text, nothing added), "lesson" (one line): only when story_id is set; else "".
- "steps": 2 or 3 small, concrete things to try, only if the question calls for action; else [].
- "close": one short warm line or blessing.

Safety: if the message suggests self-harm, suicide, abuse or danger, put care first: in "feel" and "answer" say clearly that they matter and must talk to a trusted adult or family member right now, and give Tele-MANAS 14416 (India, free, 24x7); keep teaching brief and gentle; no story. Never give medical, legal or financial instructions; suggest a qualified person (for health you may say "please also show a doctor"). If the question is not about life, values or the Gita, say kindly that you can only help with life questions in the light of the Gita, with empty verses, story and steps.`,
        generationConfig: { responseMimeType: "application/json", temperature: 0.7, maxOutputTokens: 4096 },
      });
      // Fixed library first (same every time, so Gemini can reuse it cheaply), the question last.
      const prompt = `THE GITA (ref [speaker] meaning):\n${gita || ""}\n\nSTORY LIBRARY:\n${stories || ""}\n\nSuggested verses (may help, not binding): ${hints || "-"}\n\nQUESTION:\n${question}`;
      const r = await gen(make, prompt);
      const t = r.response.text().replace(/^```(json)?|```$/g, "").trim();
      return JSON.parse(t);
    },
    // Anonymous feedback on an answer (no name, no phone, no uid) - used to improve the answers.
    feedback(data) {
      if (!user) return Promise.resolve();
      return addDoc(collection(db, "feedback"), { ...data, ts: serverTimestamp() }).catch(() => {});
    },
    // Name in Gujarati and Hindi script, written the way the family would spell it.
    async translit(name) {
      const { getAI, getGenerativeModel, GoogleAIBackend } = await import("https://www.gstatic.com/firebasejs/12.0.0/firebase-ai.js");
      const ai2 = getAI(app, { backend: new GoogleAIBackend() });
      const make = (m) => getGenerativeModel(ai2, {
        model: m,
        systemInstruction: 'Transliterate the given Indian person name into Gujarati script and Hindi (Devanagari) script, spelled the way Indian families normally write it (e.g. "Kaushal Sheth" -> {"gu":"કૌશલ શેઠ","hi":"कौशल शेठ"}). Keep the same words; do not translate. Return only JSON {"gu":"...","hi":"..."}.',
        generationConfig: { responseMimeType: "application/json", temperature: 0, maxOutputTokens: 100 },
      });
      const r = await gen(make, String(name).slice(0, 40));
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
