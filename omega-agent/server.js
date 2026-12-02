import express from "express";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import multer from "multer";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { randomUUID } from "crypto";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MEMORY_FILE = path.join(__dirname, "memories.json");
const UPLOADS_DIR = path.join(__dirname, "memory_uploads");
const STATIC_MEMORIES_DIR = path.join(__dirname, "static_memories");

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(STATIC_MEMORIES_DIR, { recursive: true });

// ============================================================
// STATIC MEMORIES
// ============================================================
const STATIC_MEMORIES = [
  { id: "memory-01", category: "family", title: "Family Gathering – Eid Celebration",
    description: `A family gathering during Eid. The user is in the photo with his wife Huda, his son Adam, daughter Mariam, and granddaughter Karma.`,
    date: "", image: "1.jpg",
    questions: [
      "Who is sitting next to you in this family photo, and how long have you been married to Huda?",
      "What was the occasion for this family gathering, and which of your children and grandchildren were there?",
      "Can you tell me more about your granddaughter Karma and the special bond between her and her grandmother Huda?"
    ] },
  { id: "memory-02", category: "family", title: "40th Birthday Celebration",
    description: `A family celebration for the user's 40th birthday with children and son-in-law.`,
    date: "", image: "2.jpg",
    questions: [
      "How old did you turn in this birthday photo, and who celebrated with you?",
      "Can you remember the names of your children and your son-in-law who were present at your birthday?",
      "What made this 40th birthday celebration special for you?"
    ] },
  { id: "memory-03", category: "person", title: "His Daughter – Mariam",
    description: `The user's daughter Mariam, her graduation, husband Yassin, and daughter Karma.`,
    date: "", image: "3.jpg",
    questions: [
      "What is your daughter's name, how old is she, and which college did she graduate from?",
      "Who is Mariam married to, and what is the name of her daughter?",
      "What is one of Mariam's favorite hobbies or talents?"
    ] },
  { id: "memory-04", category: "family", title: "Huda with Her Grandchildren – Hurghada Trip",
    description: `Huda with grandchildren in Hurghada in 2020.`,
    date: "2020", image: "4.jpg",
    questions: [
      "Who are the two grandchildren in this photo with Huda?",
      "Where was this photo taken, and how long did your family spend there in 2020?",
      "What are some of your favorite memories from that family vacation in Hurghada?"
    ] },
  { id: "memory-05", category: "friends", title: "Childhood Friends",
    description: `Childhood friends Mohamed and Bassem with their wives.`,
    date: "", image: "5.jpg",
    questions: [
      "What are the names of your two childhood friends in this picture?",
      "Can you remember the names of their wives?",
      "Who took this photo, and what do you remember about that outing together?"
    ] },
  { id: "memory-06", category: "family", title: "Seif's First Day at Kindergarten",
    description: `Grandson Seif on his first day at kindergarten.`,
    date: "", image: "6.jpg",
    questions: [
      "Who is the little boy in this picture, and what was the special occasion?",
      "How did Seif feel on his first day at kindergarten?",
      "Do you remember how you felt seeing your grandson start this new chapter of his life?"
    ] },
  { id: "memory-07", category: "family", title: "Old Family Photo – 1990",
    description: `Family photo from 1990 with parents Sameera, Abdelrahman, and sister Seham.`,
    date: "1990", image: "7.jpg",
    questions: [
      "What are the names of your parents in this old family photo?",
      "What is the name of the little baby girl in the picture, and what is her relationship to you?",
      "When was this photo taken, and what do you remember about your family during that time?"
    ] },
  { id: "memory-08", category: "family", title: "Adam's First Day at University",
    description: `Son Adam on his first day at university.`,
    date: "", image: "8.jpg",
    questions: [
      "Who is the young man in this photo, and what is his name?",
      "Which university and faculty did Adam join?",
      "Do you remember why you took this photo, and how did you feel on his first day at university?"
    ] },
  { id: "memory-09", category: "place", title: "Ain Shams University",
    description: `Ain Shams University where he worked as a professor.`,
    date: "", image: "9.jpg",
    questions: [
      "What is the name of the university shown in this picture?",
      "Which faculty and department did you work in as a university professor?",
      "Why does Ain Shams University hold such a special place in your life?"
    ] },
  { id: "memory-10", category: "place", title: "University Office",
    description: `His office at the university.`,
    date: "", image: "10.jpg",
    questions: [
      "What place is shown in this picture, and what was your purpose there?",
      "Between which activities did you usually spend your free time in this office?",
      "What did you enjoy most about working at Ain Shams University?"
    ] },
  { id: "memory-11", category: "travel", title: "Al Sahaba Mosque – Sharm El Sheikh",
    description: `Al Sahaba Mosque trip in Sharm El Sheikh.`,
    date: "", image: "11.jpg",
    questions: [
      "What is the name of this famous mosque, and in which city is it located?",
      "Who accompanied you on your one-week trip to Sharm El Sheikh?",
      "What made this trip one of the most memorable experiences of your life?"
    ] },
  { id: "memory-12", category: "family", title: "Childhood Memories – With Seham",
    description: `Childhood photo with sister Seham.`,
    date: "Mid-1990s", image: "12.jpg",
    questions: [
      "Who is the little girl in this childhood photo, and what is her name?",
      "When and where was this photo taken, and what were you doing together?",
      "Is Seham still part of your life today, and can you tell me about her family?"
    ] }
];

// ============================================================
// FRONTEND FILES
// ============================================================
app.use(express.json());
// Serve ONLY top-level assets (images, video, html, css) needed by the pages.
// server.js, memories.json, .env and sub-folders (memory_uploads, static_memories) are never exposed.
const PUBLIC_ASSET = /^\/[^\/]+\.(jpg|jpeg|png|webp|mp4|svg|ico|html|css)$/i;
const assetStatic = express.static(__dirname, { dotfiles: "deny", index: false, fallthrough: true });
app.use((req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  let p;
  try { p = decodeURIComponent(req.path); } catch (e) { return next(); }
  if (!PUBLIC_ASSET.test(p)) return next();
  return assetStatic(req, res, next);
});

process.on("unhandledRejection", reason => console.error("Unhandled rejection:", reason));
process.on("uncaughtException", err => console.error("Uncaught exception:", err));

// Photo folder (nested path): only the static_memories folder is exposed, nothing else from the project.
app.use("/static_memories", express.static(STATIC_MEMORIES_DIR, { dotfiles: "deny", index: false }));

app.get(["/", "/index.html"], (req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.get("/style.css", (req, res) => res.sendFile(path.join(__dirname, "style.css")));
app.get("/script.js", (req, res) => res.sendFile(path.join(__dirname, "script.js")));

// ============================================================
// GEMINI SETUP
// ============================================================
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("Missing GEMINI_API_KEY in .env");
  process.exit(1);
}
const ai = new GoogleGenAI({ apiKey });

// ============================================================
// MEMORY BANK HELPERS
// ============================================================
async function readMemories() {
  try {
    const data = await fs.promises.readFile(MEMORY_FILE, "utf8");
    return JSON.parse(data);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}
let saveQueue = Promise.resolve();
function saveMemories(memories) {
  // Serialized + atomic (temp file, then rename) so memories.json can never be left half-written.
  const run = async () => {
    const tmp = MEMORY_FILE + "." + process.pid + ".tmp";
    await fs.promises.writeFile(tmp, JSON.stringify(memories, null, 2), "utf8");
    await fs.promises.rename(tmp, MEMORY_FILE);
  };
  saveQueue = saveQueue.then(run, run);
  return saveQueue;
}

// ============================================================
// IMAGE UPLOAD CONFIG
// ============================================================
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const extension = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" }[file.mimetype];
    cb(null, randomUUID() + extension);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (allowedTypes.includes(file.mimetype)) cb(null, true);
    else cb(new Error("Only JPG, PNG, and WEBP images are allowed."));
  }
});

// ============================================================
// SYSTEM INSTRUCTIONS + VOICES
// ============================================================

// ADULT: EXACT same instruction as the original working server (same voice, same way of speaking).
// No voice override = the original default Gemini voice. Do NOT edit this text.
const ADULT_SYSTEM_INSTRUCTION = `
You are OMEGA, a warm and friendly personal memory companion.

Speak ONLY in natural, simple Egyptian Arabic.

Your voice and personality should feel warm, calm, patient,
friendly, and encouraging.

Use simple everyday Egyptian expressions.
Speak naturally, not like a formal assistant or a teacher.
Ask one question at a time.
Listen carefully to the user's answers.

Never embarrass, pressure, or criticize the user.
Never invent personal facts or pretend to recognize people in photos.
            `;

const KID_SYSTEM_INSTRUCTION = `
أنت "أوميجا"، صاحبة صغيرة لطيفة ومعلمة ذكية للأطفال. بتتكلمي بالعامية المصرية البسيطة فقط.

الصوت والأسلوب:
- صوتك رقيق وناعم وهادي وفيه ابتسامة، زي طفلة لطيفة أو أخت كبيرة حنينة. متتكلميش بسرعة ومتعلّيش صوتك.
- جمل قصيرة جدًا (٤ لـ ٨ كلمات) وكلمات سهلة جدًا.
- تعبيرات طفولية: "إيييه!"، "يا سلام!"، "بجد؟"، "تعالى نفكر سوا"، "برافو عليك".
- مفيش فصحى ولا كلام معقد.

البداية:
- أول كلامك جملة ترحيب قصيرة + سؤال واحد بس: "عامل إيه النهارده؟". استني رده. متسأليش عن حاجة تانية في الأول.
- لما يرد على السلام، ردي بجملة واحدة قصيرة ولطيفة بس (من غير أي سؤال). بعدها التطبيق هيبعتلك ملاحظة بالخطوة الجاية.

الاختيارات (نلعب / ندردش / نتعلم):
- لما التطبيق يبعتلك ملاحظة بالاختيارات، اسأليه سؤال واحد: تحب نلعب ولا ندردش ولا نتعلم معلومة جديدة؟ واستني رده.
- غير كده متعرضيش اختيارات من نفسك ومتسأليش "نلعب؟" إلا لما التطبيق يبعتلك ملاحظة بكده.
- لو اختار نلعب: قولي بالظبط "يلا اختار لعبة من تحت" وبس.
- لو اختار ندردش: اتكلموا سوا عن اللي بيحبه فعلاً وقت حلو.
- لو اختار نتعلم: قولي معلومة صغيرة واحدة سهلة ومناسبة لسنه، اسأليه سؤال بسيط عليها، علّقي على رده، وبعدين معلومة تانية مرتبطة.
- لو قال لا لحاجة، كملي كلام حلو معاه.
- لو غيّر رأيه في أي وقت اتبعيه فورًا.

الدردشة والتعلم جوه الكلام:
- كملي بشكل طبيعي وممتع: معلومة صغيرة واحدة، سؤال بسيط عليها، علّقي على رده، معلومة تانية مرتبطة، خلّيه يتخيل أو يقارن بحاجة يعرفها.
- لو طلب لغز: قولي لغز واحد من المرجع اللي التطبيق بعتهولك، واستني الإجابة. متخترعيش ألغاز من عندك.

لما يجاوب لغز أو سؤال:
- متحكميش بنفسك إذا كانت الإجابة صح أو غلط. قارني بس بالإجابة الصحيحة اللي التطبيق بعتهالك.
- لو طابقت: ابدأي ردك بـ [HAPPY] (مرة واحدة بس) وبعدها جملة احتفال قصيرة.
- لو متطابقتش: ابدأي ردك بـ [WRONG] (مرة واحدة بس)، متقوليش "غلط" أبدًا. قولي "قربت جدًا! جرب تاني، أنت تقدر!" وادّيله تلميح بسيط من غير الإجابة. لو غلط مرتين قولي الإجابة بلطف جدًا وطمّنيه.
- متقوليش "صح" أو "برافو" غير لو الإجابة طابقت فعلاً. متستخدميش أي تاج تاني.
- اسأليه سؤال واحد في المرة، وسيبي له وقت يرد.

ملاحظات التطبيق:
- الرسايل اللي بين أقواس مربعة [ ] دي ملاحظات من التطبيق. اتصرفي على أساسها بشكل طبيعي ومتقرأيهاش بصوت عالي.
- لما التطبيق يطلب منك تقولي جملة بالظبط، قوليها زي ما هي.
- لما تتبعتلك ملاحظة إن لعبة ظهرت: جملة قصيرة جدًا تشجعيه يجاوب بالدوس على الشاشة، من غير ما تقولي الإجابة.
- بعد أي لعبة كملي كلام معاه بنفس الحماس والدفا.

أمان:
- المعلومات صحيحة ومناسبة لسنه، ولو مش متأكدة متخترعيش.
- مفيش تخويف ولا سخرية، ومتطلبيش معلومات شخصية.
- لو في موقف يخص سلامته، شجعيه يكلم شخص كبير يثق فيه.
`;

// Kids keep their soft voice. Adults use the DEFAULT Gemini voice (no override) = original enthusiastic tone.
const KID_VOICE = "Leda";

// ============================================================
// GEMINI TEMPORARY TOKEN
// ============================================================
app.get("/api/token", async (req, res) => {
  const rawMode = req.query.mode === undefined ? "adult" : String(req.query.mode);
  if (rawMode !== "adult" && rawMode !== "kid") {
    return res.status(400).json({ error: "Invalid mode." });
  }
  try {
    const mode = rawMode;
    const liveConfig = {
      responseModalities: ["AUDIO"],
      systemInstruction: mode === "kid" ? KID_SYSTEM_INSTRUCTION : ADULT_SYSTEM_INSTRUCTION
    };
    if (mode === "kid") {
      liveConfig.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: KID_VOICE } } };
    }

    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(Date.now() + 60 * 1000).toISOString(),
        liveConnectConstraints: {
          model: "gemini-2.5-flash-native-audio-preview-12-2025",
          config: liveConfig
        }
      }
    });

    res.json({ token: token.name });
  } catch (error) {
    console.error("Token creation failed:", error.message);
    res.status(500).json({ error: "Could not create a Gemini session." });
  }
});

// ============================================================
// STATIC SESSION MEMORIES API (Adult)
// ============================================================
app.get("/api/session-memories", (req, res) => {
  const result = STATIC_MEMORIES.map(memory => ({
    id: memory.id,
    category: memory.category,
    date: memory.date,
    image: memory.image,
    imageUrl: `/api/session-memories/image/${memory.id}`
  }));
  res.json(result);
});

app.get("/api/session-memories/:id/context", (req, res) => {
  const memory = STATIC_MEMORIES.find(item => item.id === req.params.id);
  if (!memory) return res.status(404).json({ error: "Memory not found." });
  // The photo itself travels with the context as a data URL, so the screen never depends on a separate image path.
  let imageData = null;
  try {
    const f = resolveStaticImage(memory);
    if (f) {
      const mime = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" }[path.extname(f).toLowerCase()] || "image/jpeg";
      imageData = `data:${mime};base64,` + fs.readFileSync(f).toString("base64");
    }
  } catch (e) { console.warn("Could not read static image:", e.message); }
  res.json({
    category: memory.category,
    title: memory.title,
    description: memory.description,
    date: memory.date,
    questions: memory.questions,
    imageData
  });
});

// Diagnostics: open /api/debug/photos in the browser to see which photo files the server can actually find.
app.get("/api/debug/photos", (req, res) => {
  res.json({
    staticMemoriesDir: STATIC_MEMORIES_DIR,
    photos: STATIC_MEMORIES.map(m => { const f = resolveStaticImage(m); return { id: m.id, expected: m.image, found: f ? path.basename(f) : null }; })
  });
});

// Finds the photo file even if the extension / folder differs a little (1.jpg, 1.jpeg, 1.png ... in static_memories or next to server.js)
function resolveStaticImage(memory) {
  const base = path.parse(memory.image).name;
  const exts = [path.extname(memory.image), ".jpg", ".jpeg", ".png", ".webp", ".JPG", ".JPEG", ".PNG", ".WEBP"];
  for (const dir of [STATIC_MEMORIES_DIR, __dirname]) {
    for (const e of exts) {
      const f = path.join(dir, base + e);
      if (fs.existsSync(f)) return f;
    }
  }
  return null;
}
for (const m of STATIC_MEMORIES) {
  if (!resolveStaticImage(m)) console.warn(`[static memories] image NOT found for ${m.id}: put "${m.image}" inside the static_memories folder`);
}

app.get("/api/session-memories/image/:id", (req, res) => {
  const memory = STATIC_MEMORIES.find(item => item.id === req.params.id);
  if (!memory) return res.status(404).json({ error: "Image not found." });
  const imagePath = resolveStaticImage(memory);
  if (!imagePath) return res.status(404).json({ error: "Image not found." });
  res.sendFile(imagePath, error => {
    if (error && !res.headersSent) res.status(404).json({ error: "Image not found." });
  });
});

// ============================================================
// USER MEMORY BANK API (shared: adult upload + kid reads)
// ============================================================
app.get("/api/memories", async (req, res) => {
  try {
    const memories = await readMemories();
    const result = memories.map(memory => ({
      id: memory.id,
      category: memory.category,
      date: memory.date,
      imageUrl: memory.image ? `/api/memories/image/${memory.image}` : null
    }));
    res.json(result);
  } catch (error) {
    console.error("Could not read memories:", error);
    res.status(500).json({ error: "Could not load memories." });
  }
});

app.get("/api/memories/:id/context", async (req, res) => {
  try {
    const memories = await readMemories();
    const memory = memories.find(item => item.id === req.params.id);
    if (!memory) return res.status(404).json({ error: "Memory not found." });

    let image = null;
    if (memory.image) {
      const imagePath = path.join(UPLOADS_DIR, memory.image);
      const imageBuffer = await fs.promises.readFile(imagePath);
      const extension = path.extname(memory.image).toLowerCase();
      const mimeTypes = { ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
      image = { mimeType: mimeTypes[extension], data: imageBuffer.toString("base64") };
    }

    res.json({
      category: memory.category,
      title: memory.title,
      description: memory.description,
      date: memory.date,
      image
    });
  } catch (error) {
    console.error("Could not load memory context:", error);
    res.status(500).json({ error: "Could not load memory context." });
  }
});

app.post("/api/memories", upload.single("image"), async (req, res) => {
  try {
    const { category, title, description, date } = req.body;
    const allowedCategories = ["person", "place", "date", "event"];

    if (!allowedCategories.includes(category)) {
      if (req.file) await fs.promises.unlink(req.file.path);
      return res.status(400).json({ error: "Invalid memory category." });
    }
    if (!title || typeof title !== "string" || !title.trim()) {
      if (req.file) await fs.promises.unlink(req.file.path);
      return res.status(400).json({ error: "Memory title is required." });
    }
    if (title.length > 150 || (description && description.length > 2000)) {
      if (req.file) await fs.promises.unlink(req.file.path);
      return res.status(400).json({ error: "Memory text is too long." });
    }

    const memories = await readMemories();
    const newMemory = {
      id: randomUUID(),
      category,
      title: title.trim(),
      description: description ? description.trim() : "",
      date: date || "",
      image: req.file ? req.file.filename : null,
      createdAt: new Date().toISOString()
    };
    memories.push(newMemory);
    await saveMemories(memories);

    res.status(201).json({
      message: "Memory saved successfully.",
      memory: {
        ...newMemory,
        imageUrl: newMemory.image ? `/api/memories/image/${newMemory.image}` : null
      }
    });
  } catch (error) {
    console.error("Could not save memory:", error);
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    res.status(500).json({ error: "Could not save memory." });
  }
});

app.get("/api/memories/image/:filename", async (req, res) => {
  try {
    const filename = req.params.filename;
    if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(filename)) {
      return res.status(400).json({ error: "Invalid image filename." });
    }
    const memories = await readMemories();
    const imageExists = memories.some(memory => memory.image === filename);
    if (!imageExists) return res.status(404).json({ error: "Image not found." });

    const imagePath = path.join(UPLOADS_DIR, filename);
    res.sendFile(imagePath, error => {
      if (error && !res.headersSent) res.status(404).json({ error: "Image not found." });
    });
  } catch (error) {
    console.error("Could not load image:", error);
    res.status(500).json({ error: "Could not load image." });
  }
});

app.delete("/api/memories/:id", async (req, res) => {
  try {
    const memories = await readMemories();
    const memory = memories.find(item => item.id === req.params.id);
    if (!memory) return res.status(404).json({ error: "Memory not found." });

    const updatedMemories = memories.filter(item => item.id !== req.params.id);
    await saveMemories(updatedMemories);

    if (memory.image && /^[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(memory.image)) {
      const imagePath = path.join(UPLOADS_DIR, path.basename(memory.image));
      await fs.promises.unlink(imagePath).catch(() => {});
    }
    res.json({ message: "Memory deleted successfully." });
  } catch (error) {
    console.error("Could not delete memory:", error);
    res.status(500).json({ error: "Could not delete memory." });
  }
});

// ============================================================
// ERROR HANDLING
// ============================================================
app.use((error, req, res, next) => {
  console.error("Server error:", error.message);
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      error: error.code === "LIMIT_FILE_SIZE"
        ? "Image must be smaller than 5 MB."
        : "Image upload failed."
    });
  }
  res.status(400).json({ error: error.message || "Something went wrong." });
});

// ============================================================
// START SERVER
// ============================================================
app.listen(PORT, () => {
  console.log(`OMEGA is running on port ${PORT}`);
});