import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

dotenv.config();
console.log("API KEY:", process.env.GEMINI_API_KEY);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

// Serve frontend static files (index.html, index.css, client.js)
app.use(express.static(__dirname));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

// Store conversation history per session (in-memory)
const sessions = new Map();

app.post("/chat", async (req, res) => {
  try {
    const { message, sessionId = "default" } = req.body;

    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    // Get or create session history
    if (!sessions.has(sessionId)) {
      sessions.set(sessionId, []);
    }
    const history = sessions.get(sessionId);

    // Build contents with history for context
    const contents = [
      {
        role: "user",
        parts: [{ text: "You are Nova AI, a helpful, smart, and friendly chatbot assistant. Be concise but thorough. Use markdown formatting when helpful. Keep responses conversational and engaging." }],
      },
      {
        role: "model",
        parts: [{ text: "Understood! I'm Nova AI, ready to help. What can I help you with?" }],
      },
      ...history.slice(-20),
      {
        role: "user",
        parts: [{ text: message }],
      },
    ];

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: contents,
    });

    const reply =
      response.candidates?.[0]?.content?.parts?.[0]?.text || "No response";

    // Save to session history
    history.push({ role: "user", parts: [{ text: message }] });
    history.push({ role: "model", parts: [{ text: reply }] });

    res.json({ reply });
  } catch (error) {
    console.error("Gemini error:", error.message);
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Nova AI server running at http://localhost:${PORT}`);
});