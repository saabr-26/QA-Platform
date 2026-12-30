import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
console.log("Model:", process.env.GEMINI_MODEL);

const start = Date.now();
try {
    const response = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL!,
        contents: "Reply with the word hello",
        config: { httpOptions: { timeout: 90000 } },
    });
    console.log("Reply:", response.text);
} catch (error: any) {
    console.error("Failed:", error.status, error.message);
}
console.log("Seconds:", (Date.now() - start) / 1000);