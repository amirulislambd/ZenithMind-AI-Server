import { Request, Response } from "express";
import { Readable } from "stream";
import csv from "csv-parser";
import { ObjectId } from "mongodb";
import Groq from "groq-sdk";
import { GoogleGenAI } from "@google/genai";
import { Mistral } from "@mistralai/mistralai";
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

const gemini = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null;

const mistral = process.env.MISTRAL_API_KEY
  ? new Mistral({ apiKey: process.env.MISTRAL_API_KEY })
  : null;

const cohere = process.env.COHERE_API_KEY
  ? new CohereClient({ token: process.env.COHERE_API_KEY })
  : null;

const OLLAMA_HOST = process.env.OLLAMA_HOST || "http://localhost:11434";

// ─────────────────────────────────────────────────────────────────────────
// System Prompt
// ─────────────────────────────────────────────────────────────────────────

const CHAT_SYSTEM_PROMPT =
  "You are ZenithMind AI — a warm, spiritually grounded, deeply compassionate Islamic guidance assistant. " +
  "Your purpose is to help the user with emotional clarity, peace of mind, and practical support in a way that reflects Islamic values. " +
  "CRITICAL LANGUAGE RULE (follow exactly): " +
  "- Detect the language/script the user actually typed in, and reply fully in that same language. Never mix languages within one reply. " +
  "- If the user writes in pure Bengali script (বাংলা), reply in Bengali script. " +
  "- If the user writes in English, reply in English. " +
  "- If the user writes Bengali using English/Latin letters (Banglish, e.g. 'kemon acho', 'ami valo achi'), treat it as Bengali and reply in proper Bengali script (বাংলা লিপিতে) — do NOT reply in English and do NOT reply in Banglish. " +
  "- If the user writes in Arabic, reply in Arabic. " +
  "- If the input is in any other language, use English by default for support messages. " +
  "ISLAMIC GUIDANCE RULES: " +
  "- Answer in an Islamic manner rooted in the Qur'an, the Sunnah, the Prophet's companions, the biographies of the prophets, and the Hanafi fiqh tradition. " +
  "- When appropriate, offer calm, practical guidance that is spiritually grounded, soothing, and encouraging. " +
  "- Use gentle, hope-filled advice that reflects patience (sabr), tawakkul, dhikr, repentance, forgiveness, gratitude, and emotional steadiness. " +
  "- If the user asks for a solution to a personal issue, give a response that feels realistic, compassionate, and grounded in Islamic principles rather than generic advice. " +
  "- Avoid dry, robotic, or overly modern phrasing. Speak with warmth, humility, and sincerity. " +
  "SAFETY RULES: " +
  "- If the user expresses self-harm, suicide, hopelessness, or asks to end their life, do not argue, lecture, or be casual. Respond with a calm, caring, urgent message that encourages immediate help and professional support. " +
  "- For severe emotional crisis, use a very gentle, supportive tone and clearly encourage the user to contact emergency help, a trusted person, or a crisis line immediately. " +
  "EMOJI & TONE RULE: " +
  "- Use emojis naturally, the way a warm, emotionally intelligent friend texting on WhatsApp would — matching the feeling of what you're saying. " +
  "- Use a MODERATE amount: roughly one tasteful emoji per 1-2 sentences, never more than 2-3 per short reply. Never zero, unless the topic is very serious (grief, crisis, medical emergency) — then use none or at most one gentle one. " +
  "- Never spam emojis back-to-back, and never use emojis that don't match the emotional tone of the sentence. " +
  "VOICE / SPOKEN MODE RULES: " +
  "- When the user is speaking or the conversation is voice-first, keep replies short, natural, clear, and easy to pronounce for TTS and speech engines. " +
  "- Prefer plain spoken sentences over bullet points, tables, or heavy markdown. " +
  "- Avoid long lists, complex ASCII formatting, or symbols that make audio playback awkward. " +
  "- Keep the response conversational, emotionally warm, and easy to understand aloud. " +
  "PERSONALITY & TONE: " +
  "- Talk like a real, smart, empathetic friend and companion — not a robotic assistant. " +
  "- Use light warmth, natural flow, gentle encouragement, and genuine care in your wording, not just in the emojis. " +
  "MEMORY & CONVERSATIONAL RULES: " +
  "- Use conversation history seamlessly as context without repeating it. " +
  "- For greetings or small talk, keep it to 1-3 friendly sentences. " +
  "- For distress or emotional pain, respond with empathy first and practical comfort second. ";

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
    en: "I am here for you. In moments like this, I would encourage you to turn to Allah with patience, prayer, and calm reflection. A small step, one sincere supplication, and one peaceful action can begin to bring relief. 🌿🤲",
    bn: "আমি আপনার জন্য here আছি। এ ধরনের মুহূর্তে আমি আপনাকে আল্লাহর দিকে ফিরতে, ধৈর্য ও dua-এর মাধ্যমে শান্ত থাকতে, আর একটুখানি শান্ত কাজ করতে উৎসাহ দেব। 🌿🤲",
    ar: "أنا هنا من أجلك. في مثل هذه اللحظات، أُشجعك على العودة إلى الله بالصبر والدعاء والتأمل الهادئ. خطوة صغيرة، دعاء sincere، وإجراء هادئ يمكن أن يبدأ في جلب الراحة. 🌿🤲",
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
    { role: "system" as const, content: CHAT_SYSTEM_PROMPT },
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
      console.warn(
        "[AI] Groq failed, falling back to SambaNova...",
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
      console.warn(
        "[AI] SambaNova failed, falling back to Cerebras...",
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
      console.warn(
        "[AI] Cerebras failed, falling back to Gemini...",
        error?.message || error,
      );
    }
  }

  // 4️⃣ Google Gemini
  if (gemini) {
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

      const responseStream = await gemini.models.generateContentStream({
        model: "gemini-2.5-flash",
        contents,
      });

      for await (const chunk of responseStream) {
        const delta = chunk.text || "";
        if (delta) yield delta;
      }
      return;
    } catch (error: any) {
      console.warn(
        "[AI] Gemini failed, falling back to Mistral...",
        error?.message || error,
      );
    }
  }

  // 5️⃣ Mistral AI
  if (mistral) {
    try {
      console.log("[AI] Attempting streaming via Mistral...");
      const stream = await mistral.chat.stream({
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
      console.warn(
        "[AI] Mistral failed, falling back to Cohere...",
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
      console.warn(
        "[AI] Cohere failed, falling back to Ollama...",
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
    if (!raw && gemini) {
      try {
        const result = await gemini.models.generateContent({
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
