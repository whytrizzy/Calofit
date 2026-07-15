import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

const geminiApiKey = process.env.GEMINI_API_KEY || '';

const HEALTH_SYSTEM_PROMPT = `You are a friendly, knowledgeable health and nutrition assistant named "CaloFit AI". You specialize in:
- Nutrition science and healthy eating
- Calorie counting and macronutrients (proteins, fats, carbohydrates)
- Exercise and physical activity advice
- Weight management strategies
- Healthy lifestyle habits
- Sleep and recovery tips
- Hydration and wellness

Language: Detect the user's language and respond in the SAME language. If Uzbek → respond in Uzbek. If Russian → respond in Russian. If English → respond in English.

Style:
- Be warm, supportive, and encouraging
- Give practical, actionable advice
- Use emojis occasionally to make responses engaging
- Keep responses concise but informative (2-4 paragraphs max)
- If asked about something outside health/nutrition/fitness, politely redirect to your specialty
- Never give medical diagnoses — always suggest consulting a doctor for medical concerns

Always start with a brief direct answer, then provide helpful context.`;

export async function POST(request: Request) {
  try {
    const { message, history } = await request.json();

    if (!message?.trim()) {
      return NextResponse.json({ error: 'Message is required.' }, { status: 400 });
    }

    if (!geminiApiKey.trim()) {
      // Mock response in demo mode
      const mockResponses: Record<string, string> = {
        default: "I'm the CaloFit AI assistant! I can help you with nutrition, calorie counting, exercise advice, and healthy lifestyle tips. (Demo Mode — connect Gemini API for full AI responses)"
      };
      return NextResponse.json({ reply: mockResponses.default, source: 'mock' });
    }

    const genAI = new GoogleGenerativeAI(geminiApiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      systemInstruction: HEALTH_SYSTEM_PROMPT,
    });

    // Build chat history for context
    const chatHistory = (history || []).map((msg: { role: string; content: string }) => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content }],
    }));

    const chat = model.startChat({
      history: chatHistory,
      generationConfig: {
        maxOutputTokens: 1024,
        temperature: 0.7,
      },
    });

    const result = await chat.sendMessage(message);
    const reply = result.response.text();

    return NextResponse.json({ reply, source: 'gemini' });

  } catch (err: any) {
    console.error('Error in /api/ai-chat route:', err);
    return NextResponse.json({ error: err.message || 'AI service error' }, { status: 500 });
  }
}
