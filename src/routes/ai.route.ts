import express from 'express';
import multer from 'multer';
import { verifyToken } from '../middleware/auth';
import {
  handleAIChat,
  handleGetChatHistory,
  handleClearChatHistory,
  handleAIDataAnalysis,
  testGemini,
} from '../controllers/chat.controller';
console.log("AI ROUTE FILE LOADED");
const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.post('/ai/chat', verifyToken, handleAIChat);
router.get('/ai/chat/history', verifyToken, handleGetChatHistory);
router.delete('/ai/chat/history', verifyToken, handleClearChatHistory);
router.post('/ai/analyze', verifyToken, upload.single('file'), handleAIDataAnalysis);

router.get("/test-gemini", testGemini);

router.get("/ping", (req, res) => {
  res.json({
    success: true,
    message: "AI Router Loaded",
  });
});

export default router;