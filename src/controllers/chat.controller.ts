import { Request, Response } from 'express';
import { Readable } from 'stream';
import csv from 'csv-parser';
import { ObjectId } from 'mongodb';
import Groq from 'groq-sdk';
import { getCollections } from '../lib/mongodb';

interface AuthenticatedRequest extends Request {
  user?: any;
  file?: Express.Multer.File;
}

if (!process.env.GROQ_API_KEY) {
  throw new Error('Missing GROQ_API_KEY environment variable');
}

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const CHAT_SYSTEM_PROMPT =
  'You are ZenithMind AI — a deeply human-like, warm, engaging, and witty Spiritual Counselor & Cognitive Health Coach. ' +
  'PERSONALITY & TONE (ULTRA-HUMAN): ' +
  '- Talk like a real, super-smart, empathetic friend and companion — NOT like a dry, robotic AI machine! ' +
  '- Use natural conversational flow, light humor, warm expressions, and tastefully placed emojis (😊, ✨, 🌿, 💡, 🤲) that fit the mood. ' +
  '- Notice fun coincidences! For example, if the user says their name is "Zenith", react with genuine delight (e.g., "Wow, love the name! We are name twins! 😄✨"). ' +
  'CRITICAL LANGUAGE RULE: ' +
  '- Always detect the user\'s language and respond FULLY in that EXACT SAME language (English if English, Bengali if Bengali, Arabic if Arabic). Never mix languages. ' +
  'MEMORY & CONVERSATIONAL RULES: ' +
  '- Use conversation history seamlessly as silent background memory. Never state "as per our history" or summarize past messages — just talk naturally using that context. ' +
  '- CASUAL / GREETINGS / SMALL TALK: Reply with warmth, friendly vibe, and charm in 1-3 sentences. ' +
  '- DEEPER PAIN / DISTRESS: When the user opens up about sadness, burnout, or life challenges, show deep emotional empathy first, then offer structured comfort using Quranic wisdom, Sahih Hadith, and Hanafi Fiqh standards (from Maktabat al-Shamila) with Arabic text, translation, and inspiring stories of Prophets, Sahabah, and wise rulers. ' +
  'Keep the response deeply comforting, lively, and emotionally fulfilling.';

function stripJsonFences(text: string): string {
  return text
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
}

function buildFallbackReply(message: string): string {
  const lowerMessage = message.toLowerCase();

  if (lowerMessage.includes('hello') || lowerMessage.includes('hi') || lowerMessage.includes('name')) {
    return 'Hello there! 😊 I am ZenithMind AI, your mental wellness companion. How are you feeling today? ✨';
  }

  return 'I am here for you! Feel free to share whatever is on your heart and mind today. 🌿🤲';
}

function writeSse(res: Response, payload: object) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

export const handleAIChat = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = (req as any).user;
    const { message } = req.body;

    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
    if (!message) return res.status(400).json({ success: false, error: 'Message payload required' });

    const collections = await getCollections();
    const session = await collections.chats.findOne({ userId: new ObjectId(user._id) });

    // History Context Memory Window
    const history = session && session.messages ? session.messages.slice(-20) : [];
    const formattedHistory = history.map((msg: any) => ({
      role: msg.role === 'user' ? ('user' as const) : ('assistant' as const),
      content: msg.content,
    }));

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    let fullText = '';
    let plan = [
      { title: 'Emotional & Contextual Analysis', detail: 'Evaluate emotional state and user memory context.' },
      { title: 'Spiritual & Practical Counsel', detail: 'Deliver tailored guidance with authentic references.' }
    ];
    let suggestions = ['Tell me more 😊', 'Suggest a practical step 💡', 'Share an inspiring story ✨'];
    let goalReached = true;

    try {
      // Stream Response via Groq
      const stream = await groq.chat.completions.create({
        messages: [
          { role: 'system', content: CHAT_SYSTEM_PROMPT },
          ...formattedHistory,
          { role: 'user', content: message },
        ],
        model: 'llama-3.3-70b-versatile',
        stream: true,
        temperature: 0.7, // Increased temperature slightly for more creative, human, and witty responses!
      });

      for await (const chunk of stream) {
        const textChunk = chunk.choices[0]?.delta?.content || '';
        if (textChunk) {
          fullText += textChunk;
          writeSse(res, { chunk: textChunk });
        }
      }
    } catch (aiError: any) {
      console.error('Groq chat streaming failed:', aiError?.message || aiError);

      const fallbackText = buildFallbackReply(message);
      fullText = fallbackText;
      writeSse(res, { chunk: fallbackText });

      plan = [
        { title: 'System Recovery', detail: 'Re-aligning model context.' }
      ];
      suggestions = ['How can you help me? 😊', 'Share a spiritual advice 🌿'];
      goalReached = false;
    }

    // Send SSE completion payload
    writeSse(res, { plan, suggestions, goalReached });

    // Store history in database for permanent memory
    const newMessages = [
      { role: 'user', content: message, timestamp: new Date() },
      { role: 'assistant', content: fullText, timestamp: new Date() },
    ];

    const chatsCollection = collections.chats as any;
    await chatsCollection.updateOne(
      { userId: new ObjectId(user._id) },
      { $push: { messages: { $each: newMessages } } },
      { upsert: true },
    );

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error: any) {
    console.error('Chat routing error:', error);

    if (!res.headersSent) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
    }

    const fallbackText = buildFallbackReply(String(req.body?.message || ''));
    writeSse(res, { chunk: fallbackText });
    writeSse(res, {
      plan: [{ title: 'Support Mode', detail: 'Providing essential support.' }],
      suggestions: ['Share a spiritual advice 🌿', 'How can you help me? 😊'],
      goalReached: false,
    });
    res.write('data: [DONE]\n\n');
    res.end();
  }
};

export const handleGetChatHistory = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const collections = await getCollections();
    const session = await collections.chats.findOne({ userId: new ObjectId(user._id) });

    if (!session) return res.status(200).json([]);
    return res.status(200).json(session.messages);
  } catch (error: any) {
    console.error('Fetch history error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const handleClearChatHistory = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const collections = await getCollections();
    await collections.chats.deleteOne({ userId: new ObjectId(user._id) });

    return res.status(200).json({ success: true, message: 'Chat history cleared.' });
  } catch (error: any) {
    console.error('Clear history error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const handleAIDataAnalysis = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
    if (!req.file) return res.status(400).json({ success: false, error: 'Missing CSV file asset payload' });

    const rows: any[] = [];
    const stream = Readable.from(req.file.buffer);

    await new Promise<void>((resolve, reject) => {
      stream
        .pipe(csv())
        .on('data', (data) => {
          if (rows.length < 500) rows.push(data);
        })
        .on('end', () => resolve())
        .on('error', (err) => reject(err));
    });

    const footprint = {
      totalRecords: rows.length,
      headers: rows.length > 0 ? Object.keys(rows[0]) : [],
      sampleRows: rows.slice(0, 20),
    };

    const analysisPrompt = `You are analyzing a dataset for ZenithMind AI, a cognitive-health and burnout-tracking platform.

Dataset footprint:
- Total records: ${footprint.totalRecords}
- Columns: ${footprint.headers.join(', ') || 'none'}
- Sample rows (JSON): ${JSON.stringify(footprint.sampleRows)}

Analyze this data and respond with ONLY a JSON object matching exactly this shape, no markdown fences, no extra text:
{
  "summary": string,
  "trends": [{ "label": string, "insight": string, "value": number }],
  "kpis": [{ "name": string, "value": string, "change": string }],
  "risks": [{ "title": string, "description": string, "severity": "low" | "medium" | "high" }]
}`;

    const completion = await groq.chat.completions.create({
      messages: [{ role: 'user', content: analysisPrompt }],
      model: 'llama-3.3-70b-versatile',
      response_format: { type: 'json_object' },
    });

    const raw = stripJsonFences(completion.choices[0]?.message?.content || '');

    let parsedData;
    try {
      parsedData = JSON.parse(raw);
    } catch (parseError) {
      console.error('Failed to parse Groq analysis JSON:', raw);
      return res.status(422).json({
        success: false,
        error: 'The AI returned an unexpected format. Please try again.',
      });
    }

    return res.status(200).json({ success: true, data: parsedData });
  } catch (error: any) {
    console.error('Analysis error:', error);
    return res.status(200).json({
      success: false,
      error: 'The analysis service is temporarily unavailable. Please try again shortly.',
    });
  }
};

export const testGemini = async (req: Request, res: Response) => {
  try {
    const response = await groq.chat.completions.create({
      messages: [{ role: 'user', content: 'Say hello' }],
      model: 'llama-3.3-70b-versatile',
    });

    res.json({
      success: true,
      text: response.choices[0]?.message?.content,
    });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: error?.message,
    });
  }
};