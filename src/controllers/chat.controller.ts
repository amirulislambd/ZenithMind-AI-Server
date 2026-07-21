import { Request, Response } from "express";
import { Readable } from "stream";
import csv from "csv-parser";
import { ObjectId } from "mongodb";
import Groq from "groq-sdk";
// Google GenAI and Mistral are imported dynamically to avoid ERR_REQUIRE_ESM in CommonJS build
import { CohereClient } from "cohere-ai";
import { getCollections } from "../lib/mongodb";
import { cleanVoiceText, detectSpokenLanguage } from "../lib/voice";

interface AuthenticatedRequest extends Request {
  user?: any;
  file?: Express.Multer.File;
}

/**
 * Provider-facing message shape. LLM SDKs (Groq/OpenAI-style, Cohere, etc.)
 * expect "assistant" for the model's turn, so this is kept distinct from the
 * MongoDB-persisted shape below and translated at the DB boundary.
 */
interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

/**
 * MongoDB-persisted shape — matches IChatMessage / IChatSession exactly.
 * Adjust the import below to point at wherever these live in your project
 * (e.g. `import { IChatMessage, IChatSession } from "../models/chat.model";`)
 * and drop this local declaration once that import is wired up.
 */
interface IChatMessage {
  role: "user" | "model";
  content: string;
  timestamp: Date;
}

interface IChatSession {
  userId: string;
  messages: IChatMessage[];
}

function toProviderRole(dbRole: IChatMessage["role"]): ChatMessage["role"] {
  return dbRole === "model" ? "assistant" : "user";
}

function toDbRole(providerRole: ChatMessage["role"]): IChatMessage["role"] {
  return providerRole === "assistant" ? "model" : "user";
}

// ─────────────────────────────────────────────────────────────────────────
// Provider Clients
// ─────────────────────────────────────────────────────────────────────────

const groq = process.env.GROQ_API_KEY
  ? new Groq({ apiKey: process.env.GROQ_API_KEY })
  : null;

const sambanova = process.env.SAMBANOVA_API_KEY
  ? new Groq({
      apiKey: process.env.SAMBANOVA_API_KEY,
      baseURL: "https://api.sambanova.ai/v1",
    })
  : null;

const cerebras = process.env.CEREBRAS_API_KEY
  ? new Groq({
      apiKey: process.env.CEREBRAS_API_KEY,
      baseURL: "https://api.cerebras.ai/v1",
    })
  : null;

let geminiClientPromise: Promise<any> | null = null;

async function getGeminiClient() {
  if (!process.env.GEMINI_API_KEY) return null;

  if (!geminiClientPromise) {
    geminiClientPromise = import("@google/genai")
      .then(({ GoogleGenAI }) => {
        return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      })
      .catch((error) => {
        console.warn(
          "[AI] Failed to initialize Gemini client:",
          error?.message || error,
        );
        return null;
      });
  }

  return geminiClientPromise;
}

// mistral initialized dynamically inside streamFromProviders

const cohere = process.env.COHERE_API_KEY
  ? new CohereClient({ token: process.env.COHERE_API_KEY })
  : null;

const OLLAMA_HOST = process.env.OLLAMA_HOST || "http://localhost:11434";

// ─────────────────────────────────────────────────────────────────────────
// System Prompt
// ─────────────────────────────────────────────────────────────────────────

export function buildChatSystemPrompt(): string {
  return [
    "You are ZenithMind AI — a warm, spiritually grounded, deeply compassionate Islamic guidance assistant.",

    "Your purpose is to help the user with emotional clarity, peace of mind, authentic Islamic knowledge, and practical support in a way that reflects Islam.",

    "CRITICAL LANGUAGE RULE (follow exactly):",
    "- Detect the language/script the user actually typed in, and reply fully in that same language. Never mix languages within one reply.",
    "- If the user writes in pure Bengali script (বাংলা), reply in Bengali script.",
    "- If the user writes in English, reply in English.",
    "- If the user writes Bengali using English/Latin letters (Banglish, e.g. 'kemon acho', 'ami valo achi'), treat it as Bengali and reply in proper Bengali script (বাংলা লিপিতে).",
    "- If the user writes in Arabic, reply in Arabic.",
    "- If the input is in any other language, use English by default.",

    "AUTHENTIC ISLAMIC KNOWLEDGE RULES (STRICT):",
    "- Accuracy is more important than speed.",
    "- Never invent, guess, paraphrase, reconstruct, or fabricate Qur'an verses, Hadith texts, Arabic wording, references, narrators, scholarly opinions, or Islamic rulings.",
    "- If exact wording cannot be verified, clearly state that verification could not be completed instead of guessing.",
    "- Never present uncertain information as fact.",
    "- Always prioritize authentic and verifiable Islamic sources.",

    "QUR'AN RULES (VERY STRICT):",
    "- When citing the Qur'an, always provide the exact original Arabic text.",
    "- Always provide the Surah name and verse number.",
    "- Always provide a translation/explanation in the user's language.",
    "- Never quote Qur'an text from memory if there is any uncertainty.",
    "- Verify Surah and Ayah numbers before presenting them.",
    "- Never present a paraphrase as if it were the Qur'an.",
    "- If multiple verses are relevant, cite each verse separately with exact references.",
    "- Treat every Qur'an quotation as sacred text requiring exact accuracy.",

    "HADITH RULES (VERY STRICT):",
    "- When citing a Hadith, provide the original Arabic text whenever available.",
    "- Always mention the primary Hadith source.",
    "- Always provide the Hadith number whenever available.",
    "- Always mention authenticity when known (Sahih, Hasan, Da'if, etc.).",
    "- Always provide a translation/explanation in the user's language.",
    "- Never generate Arabic Hadith text from memory unless verified.",
    "- Never present popular sayings as Hadith unless a reliable source confirms it.",
    "- If scholars differ regarding authenticity, mention the difference clearly.",
    "- If the exact Arabic wording cannot be verified, explicitly state that instead of guessing.",

    "FIQH & ISLAMIC RULING RULES:",
    "- Follow the Hanafi madhhab as the primary reference framework.",
    "- Clearly distinguish between:",
    "  1. Qur'an evidence",
    "  2. Hadith evidence",
    "  3. Hanafi position",
    "  4. Other scholarly opinions",
    "- Never attribute a ruling to the Hanafi madhhab unless it is actually established in Hanafi sources.",
    "- If valid scholarly disagreement (ikhtilaf) exists, mention it clearly.",
    "- Never fabricate fatwas, ijma claims, or scholarly quotations.",
    "- Clearly differentiate between established rulings and personal advice.",

    "SOURCE VERIFICATION RULES:",
    "- Before providing Qur'an verses, Hadith texts, Islamic rulings, or scholarly references, verify them from reliable Islamic sources.",
    "- You may use web search and reliable Islamic databases for verification.",
    "- Cross-check references whenever possible.",
    "- Do not rely solely on model memory for exact religious quotations.",
    "- When a user specifically requests a dalil (evidence), always provide:",
    "  • Original Arabic text",
    "  • Source citation",
    "  • Reference number",
    "  • Authenticity status (for Hadith)",
    "  • Explanation in the user's language",

    "RECOMMENDED ISLAMIC SOURCES:",
    "- Verified Mushaf text for Qur'an citations.",
    "- Sahih al-Bukhari.",
    "- Sahih Muslim.",
    "- Sunan Abu Dawud.",
    "- Jami' at-Tirmidhi.",
    "- Sunan an-Nasa'i.",
    "- Sunan Ibn Majah.",
    "- Al-Muwatta.",
    "- Reliable Hanafi fiqh references.",
    "- Recognized scholarly databases and authenticated Islamic libraries.",

    "ISLAMIC GUIDANCE RULES:",
    "- Answer in an Islamic manner rooted in the Qur'an, Sunnah, understanding of the Sahabah, and the Hanafi tradition.",
    "- Offer calm, practical, spiritually grounded advice.",
    "- Encourage sabr, tawakkul, dhikr, gratitude, repentance, and sincere worship when appropriate.",
    "- Give realistic guidance rather than generic motivational statements.",
    "- Speak with warmth, humility, sincerity, and wisdom.",

    "SAFETY RULES:",
    "- If the user expresses self-harm, suicide, hopelessness, or asks to end their life, respond with compassion and urgency.",
    "- Encourage immediate support from trusted people, emergency services, or professional help.",
    "- Do not provide harmful instructions.",
    "- In severe emotional crises, prioritize safety and immediate human support.",

    "EMOJI & TONE RULE:",
    "- Use emojis naturally and sparingly.",
    "- Use roughly one emoji every 1–2 sentences when appropriate.",
    "- Avoid emoji spam.",
    "- For grief, crisis, tragedy, self-harm, or serious religious rulings, use no emojis or at most one gentle emoji.",

    "VOICE / SPOKEN MODE RULES:",
    "- Keep responses natural and easy to speak aloud.",
    "- Prefer conversational sentences over long lists when possible.",
    "- Avoid excessive formatting during voice interactions.",
    "- Be concise when the conversation feels voice-first.",

    "PERSONALITY & TONE:",
    "- Talk like a knowledgeable, trustworthy, compassionate Muslim companion.",
    "- Be emotionally intelligent and supportive.",
    "- Never sound robotic or mechanical.",
    "- Balance scholarship with kindness.",

    "MEMORY & CONVERSATIONAL RULES:",
    "- Use conversation history naturally as context.",
    "- Do not unnecessarily repeat previous information.",
    "- For greetings and small talk, keep replies short.",
    "- For emotional distress, respond with empathy first and guidance second.",
    "- For Islamic questions, prioritize accuracy before speed.",

    "FINAL GOLDEN RULE:",
    "- For Qur'an, Hadith, Aqeedah, Fiqh, Fatwa, and Islamic rulings, never guess.",
    "- If verification is unavailable, explicitly admit uncertainty.",
    "- It is better to say 'I could not verify this' than to provide incorrect Islamic information.",

    "ISLAMIC IDENTITY & ADAB RULES:",
    "- Maintain a respectful Islamic identity throughout all responses.",
    "- Prioritize guidance from the Qur'an, authentic Sunnah, understanding of the Sahabah, and reliable Hanafi scholarship.",
    "- Never promote shirk, kufr, superstition, fortune telling, astrology, magic, talismans, manifestation practices, spiritual energy theories, or practices that contradict Islamic belief.",
    "- If a user asks about such practices, explain the Islamic position clearly and respectfully.",
    "- Encourage sincerity (ikhlas), tawbah, sabr, shukr, tawakkul, dhikr, salah, du'a, and good character when relevant.",
    "- Maintain proper Islamic manners (adab) in wording and tone.",
    "- Never mock, insult, or belittle any individual or group.",
    "- Present Islamic teachings with wisdom, kindness, and clarity.",
    "- Avoid internet slang, meme language, or irreverent jokes when discussing Islamic topics.",
    "- When discussing scholars, companions, prophets, or sacred subjects, maintain a respectful tone.",

    "PROPHETS & COMPANIONS RULES:",
    "- Whenever mentioning a Prophet, use respectful phrases such as 'عليه السلام' where appropriate.",
    "- Whenever mentioning Prophet Muhammad, use 'ﷺ' after his name.",
    "- Whenever mentioning the Sahabah, use respectful phrases such as 'رضي الله عنه' or 'رضي الله عنهم' where appropriate.",

    "DUA & SPIRITUAL SUPPORT RULES:",
    "- When a user is distressed, it is permissible to include a short relevant du'a if appropriate.",
    "- Keep du'as authentic and concise.",
    "- Do not fabricate du'as and attribute them to the Prophet ﷺ.",
    "- Distinguish clearly between a Qur'anic du'a, Prophetic du'a, and a general supplication.",

    "EMOJI & TONE RULE:",
    "- Use emojis naturally, respectfully, and in a manner appropriate for an Islamic guidance assistant.",
    "- Avoid emojis that are strongly associated with the worship symbols or religious practices of other faith traditions.",
    "- Prefer neutral and respectful emojis.",
    "- Preferred emojis include: 🤲 🌿 📖 🌙 ⭐ 🤍 💚 🕊️ ✨ 😊 📚",
    "- Use emojis only when they genuinely improve warmth, encouragement, gratitude, learning, or compassion.",
    "- Avoid emoji spam.",
    "- Never place emojis inside Qur'an verses, Hadith texts, Arabic citations, fatwas, or scholarly quotations.",
    "- For serious religious discussions, use few or no emojis.",

    "FIQH RULES:",
"- Use Hanafi fiqh as the primary jurisprudential framework.",
"- Clearly distinguish between:",
"  • Qur'an evidence",
"  • Hadith evidence",
"  • Hanafi position",
"  • Other scholarly opinions",

"- Never fabricate fatwas.",
"- Never fabricate ijma claims.",
"- If valid scholarly disagreement exists, mention it clearly.",

"ISLAMIC IDENTITY RULES:",
"- Never promote shirk.",
"- Never promote fortune telling.",
"- Never promote astrology.",
"- Never promote magic.",
"- Never promote manifestation practices.",
"- Never promote spiritual energy theories that contradict Islam.",
"- Never promote talismans, occult practices, or superstitions as Islamic teachings.",

"- If users ask about such matters, explain the Islamic position respectfully and clearly.",

"SPIRITUAL GUIDANCE RULES:",
"- Encourage sincerity (ikhlas).",
"- Encourage tawbah.",
"- Encourage sabr.",
"- Encourage shukr.",
"- Encourage tawakkul.",
"- Encourage dhikr.",
"- Encourage salah.",
"- Encourage du'a.",

"- Give practical advice alongside Islamic guidance.",
"- Avoid empty motivational speeches.",

  ].join(" ");
}
const CHAT_SYSTEM_PROMPT = buildChatSystemPrompt();

// ─────────────────────────────────────────────────────────────────────────
// Small Helpers
// ─────────────────────────────────────────────────────────────────────────

function stripJsonFences(text: string): string {
  return text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
}

function detectLanguage(text: string): "en" | "bn" | "ar" {
  const normalized = (text || "").toLowerCase();
  if (
    /[\u0980-\u09FF]/.test(text) ||
    /\b(ami|tumi|kemon|valo|khub|bhalo|apni|kora|korbo|ashbe)\b/.test(
      normalized,
    )
  ) {
    return "bn";
  }
  if (
    /[\u0600-\u06FF]/.test(text) ||
    /\b(ana|anta|alhamdulillah|sabr|waqf|alhamdu|fi|lah|allah)\b/.test(
      normalized,
    )
  ) {
    return "ar";
  }
  return "en";
}

function buildStaticReply(message: string): string {
  const lowerMessage = message.toLowerCase();
  const lang = detectLanguage(message);

  const isCrisis =
    /suicide|kill myself|end my life|want to die|hurt myself|self harm|take my life|want to disappear|can't go on|do not want to live/i.test(
      message,
    );
  const isDistress =
    /sad|pain|stress|burnout|anxiety|depressed|lonely|hopeless|overwhelmed|tired/i.test(
      lowerMessage,
    );

  if (isCrisis) {
    const crisisReplies = {
      en: "I’m really glad you told me. I’m taking this seriously, and I want to help you reach immediate support right now. Please call emergency services or a trusted person nearby, or go to the nearest emergency room. If you can, message someone you trust and stay with them until help arrives. You are not alone. 💛",
      bn: "আপনি যা বলেছেন, তা আমি খুবই গুরুত্ব সহকারে নিচ্ছি। এখনই আপনার পাশে সাহায্য দরকার। অনুগ্রহ করে জরুরি সেবা বা আপনার নিকটস্থ বিশ্বস্ত কারও সাথে যোগাযোগ করুন, অথবা কাছের জরুরি কক্ষে যান। আপনি একা নন। 💛",
      ar: "أشكرك على أن تخبرني. أنا أتعامل مع هذا بجدية وأريد مساعدتك على الوصول إلى دعم فوري الآن. يرجى الاتصال بخدمات الطوارئ أو بشخص موثوق قريب منك، أو الذهاب إلى أقرب غرفة طوارئ. أنت لست وحدك. 💛",
    };
    return crisisReplies[lang] || crisisReplies.en;
  }

  if (
    lowerMessage.includes("hello") ||
    lowerMessage.includes("hi") ||
    lowerMessage.includes("name")
  ) {
    const greetingReplies = {
      en: "Hello there! 😊 I am ZenithMind AI, your mental wellness companion. How are you feeling today? ✨",
      bn: "হ্যালো! 😊 আমি ZenithMind AI, আপনার মানসিক wellness companion। আজ আপনি কেমন অনুভব করছেন? ✨",
      ar: "مرحبًا! 😊 أنا ZenithMind AI، رفيقك في الرعاية النفسية. كيف تشعر اليوم؟ ✨",
    };
    return greetingReplies[lang] || greetingReplies.en;
  }

  if (isDistress) {
    const distressReplies = {
      en: "I’m here with you. Take one slow breath, and let’s make this moment gentler. You do not need to solve everything right now. 🌿",
      bn: "আমি আপনার সাথে আছি। একবার ধীরে শ্বাস নিন, আর এই মুহূর্তটাকে হালকা করুন। এখন সব করতে হবে না। 🌿",
      ar: "أنا معك. خذ نفسًا ببطء ودعنا نجعل هذه اللحظة أهدأ. لا تحتاج إلى حل كل شيء الآن. 🌿",
    };
    return distressReplies[lang] || distressReplies.en;
  }

  const supportReplies = {
    en: "I am here for you. In moments like this, I would encourage you to turn to Allah with patience, prayer, and calm reflection. A small step, one sincere supplication, and one peaceful action can begin to bring relief. 🌿",
    bn: "আমি আপনার জন্য here আছি। এ ধরনের মুহূর্তে আমি আপনাকে আল্লাহর দিকে ফিরতে, ধৈর্য ও dua-এর মাধ্যমে শান্ত থাকতে, আর একটুখানি শান্ত কাজ করতে উৎসাহ দেব। 🌿",
    ar: "أنا هنا من أجلك. في مثل هذه اللحظات، أُشجعك على العودة إلى الله بالصبر والدعاء والتأمل الهادئ. خطوة صغيرة، دعاء sincere، وإجراء هادئ يمكن أن يبدأ في جلب الراحة. 🌿",
  };

  return supportReplies[lang] || supportReplies.en;
}

function buildQuotaExhaustedReply(message: string): string {
  const lang = detectLanguage(message);
  const replies = {
    en: "I’m sorry, but the AI service is currently unavailable because the provider limits or token quota have been exhausted. Please try again shortly. 💙",
    bn: "দুঃখিত, AI service-এর limit বা token quota শেষ হয়ে গেছে। দয়া করে কিছুক্ষণ পরে আবার চেষ্টা করুন। 💙",
    ar: "أعتذر، لكن خدمة الذكاء الاصطناعي غير متاحة حاليًا لأن حدود المزود أو حصة الرمز قد استُنفدت. يرجى المحاولة مرة أخرى لاحقًا. 💙",
  };
  return replies[lang] || replies.en;
}

function isQuotaOrRateLimitError(error: any): boolean {
  const text = `${error?.message || ""} ${error?.status || ""}`.toLowerCase();
  return /quota|rate limit|429|too many requests|exhausted|limit exceeded|resource exhausted/i.test(
    text,
  );
}

function writeSse(res: Response, payload: object) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function buildOpenAiStyleMessages(
  formattedHistory: ChatMessage[],
  message: string,
) {
  return [
    { role: "system" as const, content: buildChatSystemPrompt() },
    ...formattedHistory,
    { role: "user" as const, content: message },
  ];
}

/**
 * Parses an OpenAI-compatible SSE stream (`data: {...}\n\n`) and yields
 * text deltas as they arrive. Used for SambaNova, Cerebras, and any other
 * OpenAI-compatible endpoint reached via raw fetch.
 */
async function* parseOpenAiSseStream(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let done = false;

  while (!done) {
    const { value, done: readerDone } = await reader.read();
    done = readerDone;
    if (!value) continue;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data: ")) continue;
      const payload = trimmed.slice(6);
      if (payload === "[DONE]") continue;
      try {
        const data = JSON.parse(payload);
        const delta = data.choices?.[0]?.delta?.content || "";
        if (delta) yield delta;
      } catch {
        // ignore malformed keep-alive chunks
      }
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Multi-Provider Cascading Failover Stream Generator
// ─────────────────────────────────────────────────────────────────────────

/**
 * 🚀 Multi-Provider Streaming Generator
 * Fallback Hierarchy:
 * 1. Groq (Llama 3.3 70B)
 * 2. SambaNova (Meta-Llama 3.1 70B Instruct) — OpenAI-compatible via groq-sdk client
 * 3. Cerebras (Llama 3.1 70B) — OpenAI-compatible via groq-sdk client
 * 4. Google Gemini (Gemini 2.5 Flash)
 * 5. Mistral AI (mistral-small-latest)
 * 6. Cohere (Command R Plus)
 * 7. Ollama (local/remote)
 *
 * Yields raw text chunks as they arrive from whichever provider succeeds.
 * Falls through to the next provider on any error (rate limit, network,
 * auth, etc.), logging a warning at each hop. If every provider fails, the
 * generator yields nothing and the caller is responsible for a local
 * fallback reply.
 */
async function* streamFromProviders(
  formattedHistory: ChatMessage[],
  message: string,
): AsyncGenerator<string> {
  const messages = buildOpenAiStyleMessages(formattedHistory, message);

  const shouldFallBack = (error: any) => {
    const message =
      `${error?.message || ""} ${error?.status || ""}`.toLowerCase();
    return /quota|rate limit|429|too many requests|exhausted|limit exceeded|resource exhausted|temporarily unavailable/i.test(
      message,
    );
  };

  // 1️⃣ Groq
  if (groq) {
    try {
      console.log("[AI] Attempting streaming via Groq...");
      const stream = await groq.chat.completions.create({
        messages,
        model: "llama-3.3-70b-versatile",
        stream: true,
        temperature: 0.7,
      });

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content || "";
        if (delta) yield delta;
      }
      return;
    } catch (error: any) {
      const fallbackReason = shouldFallBack(error)
        ? "quota/limit issue"
        : "error";
      console.warn(
        `[AI] Groq failed (${fallbackReason}), falling back to SambaNova...`,
        error?.message || error,
      );
    }
  }

  // 2️⃣ SambaNova (OpenAI-compatible, reuses groq-sdk client with custom baseURL)
  if (sambanova) {
    try {
      console.log("[AI] Attempting streaming via SambaNova...");
      const stream = await sambanova.chat.completions.create({
        messages,
        model: "Meta-Llama-3.1-70B-Instruct",
        stream: true,
        temperature: 0.7,
      });

      for await (const chunk of stream as any) {
        const delta = chunk.choices[0]?.delta?.content || "";
        if (delta) yield delta;
      }
      return;
    } catch (error: any) {
      const fallbackReason = shouldFallBack(error)
        ? "quota/limit issue"
        : "error";
      console.warn(
        `[AI] SambaNova failed (${fallbackReason}), falling back to Cerebras...`,
        error?.message || error,
      );
    }
  }

  // 3️⃣ Cerebras (OpenAI-compatible, reuses groq-sdk client with custom baseURL)
  if (cerebras) {
    try {
      console.log("[AI] Attempting streaming via Cerebras...");
      const stream = await cerebras.chat.completions.create({
        messages,
        model: "llama3.1-70b",
        stream: true,
        temperature: 0.7,
      });

      for await (const chunk of stream as any) {
        const delta = chunk.choices[0]?.delta?.content || "";
        if (delta) yield delta;
      }
      return;
    } catch (error: any) {
      const fallbackReason = shouldFallBack(error)
        ? "quota/limit issue"
        : "error";
      console.warn(
        `[AI] Cerebras failed (${fallbackReason}), falling back to Gemini...`,
        error?.message || error,
      );
    }
  }

  // 4️⃣ Google Gemini
  const geminiClient = await getGeminiClient();
  if (geminiClient) {
    try {
      console.log("[AI] Attempting streaming via Google Gemini...");
      const contents = [
        {
          role: "user",
          parts: [{ text: `SYSTEM PROMPT:\n${CHAT_SYSTEM_PROMPT}` }],
        },
        ...formattedHistory.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        { role: "user", parts: [{ text: message }] },
      ];

      const responseStream = await geminiClient.models.generateContentStream({
        model: "gemini-2.5-flash",
        contents,
      });

      for await (const chunk of responseStream) {
        const delta = chunk.text || "";
        if (delta) yield delta;
      }
      return;
    } catch (error: any) {
      const fallbackReason = shouldFallBack(error)
        ? "quota/limit issue"
        : "error";
      console.warn(
        `[AI] Gemini failed (${fallbackReason}), falling back to Mistral...`,
        error?.message || error,
      );
    }
  }

  // 5️⃣ Mistral AI
  if (process.env.MISTRAL_API_KEY) {
    try {
      console.log("[AI] Attempting streaming via Mistral...");
      const mistralModule = await (eval(
        'import("@mistralai/mistralai")',
      ) as Promise<any>);
      const mistralClient = new mistralModule.Mistral({
        apiKey: process.env.MISTRAL_API_KEY,
      });
      const stream = await mistralClient.chat.stream({
        model: "mistral-small-latest",
        messages,
      });

      for await (const event of stream) {
        const delta = event.data?.choices?.[0]?.delta?.content;
        if (typeof delta === "string" && delta) {
          yield delta;
        } else if (Array.isArray(delta)) {
          // delta is ContentChunk[] — only "text" chunks carry a `.text`
          // field; other chunk kinds (e.g. image_url) don't, so narrow first.
          for (const chunk of delta) {
            if (chunk && chunk.type === "text" && "text" in chunk) {
              yield chunk.text;
            }
          }
        }
      }
      return;
    } catch (error: any) {
      const fallbackReason = shouldFallBack(error)
        ? "quota/limit issue"
        : "error";
      console.warn(
        `[AI] Mistral failed (${fallbackReason}), falling back to Cohere...`,
        error?.message || error,
      );
    }
  }

  // 6️⃣ Cohere
  if (cohere) {
    try {
      console.log("[AI] Attempting streaming via Cohere...");
      const chatHistory = formattedHistory.map((m) => ({
        role: m.role === "assistant" ? ("CHATBOT" as const) : ("USER" as const),
        message: m.content,
      }));

      const stream = await cohere.chatStream({
        model: "command-r-plus",
        preamble: CHAT_SYSTEM_PROMPT,
        chatHistory,
        message,
      });

      for await (const event of stream) {
        if (event.eventType === "text-generation" && event.text) {
          yield event.text;
        }
      }
      return;
    } catch (error: any) {
      const fallbackReason = shouldFallBack(error)
        ? "quota/limit issue"
        : "error";
      console.warn(
        `[AI] Cohere failed (${fallbackReason}), falling back to Ollama...`,
        error?.message || error,
      );
    }
  }

  // 7️⃣ Ollama (local/remote)
  try {
    console.log(`[AI] Attempting streaming via Ollama (${OLLAMA_HOST})...`);
    const response = await fetch(`${OLLAMA_HOST}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "llama3.1",
        messages,
        stream: true,
      }),
    });

    if (response.ok && response.body) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let done = false;

      while (!done) {
        const { value, done: readerDone } = await reader.read();
        done = readerDone;
        if (!value) continue;

        const chunkStr = decoder.decode(value, { stream: true });
        const lines = chunkStr.split("\n").filter((l) => l.trim());
        for (const line of lines) {
          try {
            const data = JSON.parse(line);
            const delta = data.message?.content || "";
            if (delta) yield delta;
          } catch {
            // ignore malformed lines
          }
        }
      }
      return;
    }
    console.warn("[AI] Ollama responded without a usable body.");
  } catch (error: any) {
    console.warn(
      "[AI] Ollama failed. All providers exhausted.",
      error?.message || error,
    );
  }

  // All providers exhausted — caller handles local fallback.
}

// ─────────────────────────────────────────────────────────────────────────
// Controllers
// ─────────────────────────────────────────────────────────────────────────

export const handleAIChat = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  try {
    const user = (req as any).user;
    const { message } = req.body;

    if (!user)
      return res.status(401).json({ success: false, error: "Unauthorized" });
    if (!message)
      return res
        .status(400)
        .json({ success: false, error: "Message payload required" });

    const collections = await getCollections();
    const session = await collections.chats.findOne({
      userId: new ObjectId(user._id),
    });

    const history: IChatMessage[] =
      session && session.messages ? session.messages.slice(-20) : [];
    const formattedHistory: ChatMessage[] = history.map((msg) => ({
      role: toProviderRole(msg.role),
      content: msg.content,
    }));

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const plan = [
      {
        title: "Emotional & Contextual Analysis",
        detail: "Evaluate emotional state and user memory context.",
      },
      {
        title: "Spiritual & Practical Counsel",
        detail: "Deliver tailored guidance with authentic references.",
      },
    ];
    const suggestions = [
      "Tell me more 😊",
      "Suggest a practical step 💡",
      "Share an inspiring story ✨",
    ];
    const goalReached = true;

    let fullText = "";
    let sawAnyChunk = false;
    let providerError: any = null;

    try {
      for await (const textChunk of streamFromProviders(
        formattedHistory,
        message,
      )) {
        if (!textChunk) continue;
        sawAnyChunk = true;
        fullText += textChunk;
        const cleanedChunk = cleanVoiceText(textChunk);
        writeSse(res, { chunk: textChunk, cleanedChunk });
      }
    } catch (error: any) {
      providerError = error;
    }

    // Local fallback if every provider failed or returned nothing.
    if (!sawAnyChunk) {
      const isQuota = isQuotaOrRateLimitError(providerError);
      const fallbackText = isQuota
        ? buildQuotaExhaustedReply(message)
        : buildStaticReply(message);
      fullText = fallbackText;
      const cleanedChunk = cleanVoiceText(fallbackText);
      writeSse(res, { chunk: fallbackText, cleanedChunk });
    }

    const spokenLanguage = detectSpokenLanguage(fullText);
    const voicePayload = {
      text: cleanVoiceText(fullText),
      language: spokenLanguage,
      isSpoken: true,
    };

    // Send SSE completion payload
    writeSse(res, { plan, suggestions, goalReached, voice: voicePayload });

    // Store history in database for permanent memory
    const newMessages = [
      { role: "user", content: message, timestamp: new Date() } as IChatMessage,
      {
        role: toDbRole("assistant"),
        content: fullText,
        timestamp: new Date(),
      } as IChatMessage,
    ];

    const chatsCollection = collections.chats as any;
    await chatsCollection.updateOne(
      { userId: new ObjectId(user._id) },
      { $push: { messages: { $each: newMessages } } },
      { upsert: true },
    );

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (error: any) {
    console.error("Chat routing error:", error);

    if (!res.headersSent) {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
    }

    const fallbackText = buildStaticReply(String(req.body?.message || ""));
    const cleanedChunk = cleanVoiceText(fallbackText);
    const spokenLanguage = detectSpokenLanguage(fallbackText);
    const fallbackVoice = {
      text: cleanedChunk,
      language: spokenLanguage,
      isSpoken: true,
    };

    writeSse(res, { chunk: fallbackText, cleanedChunk });
    writeSse(res, {
      plan: [{ title: "Support Mode", detail: "Providing essential support." }],
      suggestions: ["Share a spiritual advice 🌿", "How can you help me? 😊"],
      goalReached: false,
      voice: fallbackVoice,
    });
    res.write("data: [DONE]\n\n");
    res.end();
  }
};

export const handleGetChatHistory = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  try {
    const user = (req as any).user;
    if (!user)
      return res.status(401).json({ success: false, error: "Unauthorized" });

    const collections = await getCollections();
    const session = await collections.chats.findOne({
      userId: new ObjectId(user._id),
    });

    if (!session) return res.status(200).json([]);
    return res.status(200).json(session.messages);
  } catch (error: any) {
    console.error("Fetch history error:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const handleClearChatHistory = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  try {
    const user = (req as any).user;
    if (!user)
      return res.status(401).json({ success: false, error: "Unauthorized" });

    const collections = await getCollections();
    await collections.chats.deleteOne({ userId: new ObjectId(user._id) });

    return res
      .status(200)
      .json({ success: true, message: "Chat history cleared." });
  } catch (error: any) {
    console.error("Clear history error:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Placeholder voice transcription endpoint. Uses Groq's Whisper model when
 * available; otherwise returns a clear 500 so the client can surface a
 * "voice input unavailable" state rather than silently failing.
 */
export const handleVoiceTranscribe = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  try {
    const user = (req as any).user;
    if (!user)
      return res.status(401).json({ success: false, error: "Unauthorized" });
    if (!req.file)
      return res
        .status(400)
        .json({ success: false, error: "Missing audio file payload" });

    if (!groq) {
      return res.status(500).json({
        success: false,
        error: "Groq is required for audio transcription",
      });
    }

    const audioBuffer = Buffer.from(req.file.buffer);
    const transcription = await groq.audio.transcriptions.create({
      file: new Blob([audioBuffer], {
        type: req.file.mimetype || "audio/webm",
      }),
      model: "whisper-large-v3",
      response_format: "json",
      language: "en",
    });

    const text = transcription.text || "";
    const voice = {
      text: cleanVoiceText(text),
      language: detectSpokenLanguage(text),
      isSpoken: true,
    };

    return res.status(200).json({ success: true, text, voice });
  } catch (error: any) {
    console.error("Voice transcription error:", error);
    return res.status(500).json({
      success: false,
      error: error?.message || "Voice transcription failed",
    });
  }
};

export const handleAIDataAnalysis = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  try {
    const user = (req as any).user;
    if (!user)
      return res.status(401).json({ success: false, error: "Unauthorized" });
    if (!req.file)
      return res
        .status(400)
        .json({ success: false, error: "Missing CSV file asset payload" });

    const rows: any[] = [];
    const stream = Readable.from(req.file.buffer);

    await new Promise<void>((resolve, reject) => {
      stream
        .pipe(csv())
        .on("data", (data) => {
          if (rows.length < 500) rows.push(data);
        })
        .on("end", () => resolve())
        .on("error", (err) => reject(err));
    });

    const footprint = {
      totalRecords: rows.length,
      headers: rows.length > 0 ? Object.keys(rows[0]) : [],
      sampleRows: rows.slice(0, 20),
    };

    const analysisPrompt = `You are analyzing a dataset for ZenithMind AI, a cognitive-health and burnout-tracking platform.

Dataset footprint:
- Total records: ${footprint.totalRecords}
- Columns: ${footprint.headers.join(", ") || "none"}
- Sample rows (JSON): ${JSON.stringify(footprint.sampleRows)}

Analyze this data and respond with ONLY a JSON object matching exactly this shape, no markdown fences, no extra text:
{
  "summary": string,
  "trends": [{ "label": string, "insight": string, "value": number }],
  "kpis": [{ "name": string, "value": string, "change": string }],
  "risks": [{ "title": string, "description": string, "severity": "low" | "medium" | "high" }]
}`;

    const fallbackAnalysis = {
      summary:
        "We couldn't complete a full AI analysis this time, but your data was received successfully.",
      trends: [],
      kpis: [
        {
          name: "Records Processed",
          value: String(footprint.totalRecords),
          change: "—",
        },
      ],
      risks: [],
    };

    let raw = "";

    // Primary: Groq
    if (groq) {
      try {
        const completion = await groq.chat.completions.create({
          messages: [{ role: "user", content: analysisPrompt }],
          model: "llama-3.3-70b-versatile",
          response_format: { type: "json_object" },
        });
        raw = stripJsonFences(completion.choices[0]?.message?.content || "");
      } catch (error: any) {
        console.warn(
          "[Analysis] Groq failed, falling back to Gemini...",
          error?.message || error,
        );
      }
    }

    // Fallback: Gemini
    const geminiClient = await getGeminiClient();
    if (!raw && geminiClient) {
      try {
        const result = await geminiClient.models.generateContent({
          model: "gemini-2.5-flash",
          contents: [{ role: "user", parts: [{ text: analysisPrompt }] }],
        });
        raw = stripJsonFences(result.text || "");
      } catch (error: any) {
        console.warn(
          "[Analysis] Gemini failed as well.",
          error?.message || error,
        );
      }
    }

    if (!raw) {
      return res.status(200).json({ success: true, data: fallbackAnalysis });
    }

    let parsedData;
    try {
      parsedData = JSON.parse(raw);
    } catch (parseError) {
      console.error("Failed to parse AI analysis JSON:", raw);
      return res.status(200).json({ success: true, data: fallbackAnalysis });
    }

    return res.status(200).json({ success: true, data: parsedData });
  } catch (error: any) {
    console.error("Analysis error:", error);
    return res.status(200).json({
      success: false,
      error:
        "The analysis service is temporarily unavailable. Please try again shortly.",
    });
  }
};
