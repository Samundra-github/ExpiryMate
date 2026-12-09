import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_CATEGORIES = [
  'Fruits & Vegetables',
  'Dairy',
  'Meat & Seafood',
  'Bakery',
  'Frozen Food',
  'Pantry',
  'Beverages',
  'Medicine',
  'Personal Care',
  'Household',
  'Other',
] as const;

const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function handleAiError(res: Response, error: unknown, context: string) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[ExpiryMate AI:${context}]`, message);
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
    return res.status(503).json({
      error: 'AI features are currently unavailable. Check your Gemini API key in Settings > Secrets.',
    });
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return res.status(429).json({
      error: 'AI suggestion quota was temporarily reached. Please try again shortly.',
    });
  }
  return res.status(502).json({
    error: 'Could not generate AI suggestions right now. You can continue using ExpiryMate normally.',
  });
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, aiConfigured: Boolean(getGeminiClient()) });
  });

  // 1. Optional AI Product Categorization
  app.post('/api/ai/categorize', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Select a category manually.',
      });
    }

    const rawName = typeof req.body?.itemName === 'string' ? req.body.itemName.trim() : '';
    if (!rawName || rawName.length > 120) {
      return res.status(400).json({ error: 'Please provide a valid item name (1–120 characters).' });
    }

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Classify the household/grocery item "${rawName}" into exactly one of these categories: ${ALLOWED_CATEGORIES.join(', ')}. Also suggest the most natural default unit from: pcs, kg, g, lb, oz, L, mL, pack, bottle, box, can, bag, jar, loaf, dozen. Never invent an expiry date.`,
        config: {
          systemInstruction:
            'You categorize everyday grocery, pantry, medicine, personal care, and household products accurately and concisely. Never invent or guess expiry dates.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: {
                type: Type.STRING,
                description: 'One exact category name from the allowed list.',
              },
              suggestedUnit: {
                type: Type.STRING,
                description: 'One exact unit from the allowed list.',
              },
              reason: {
                type: Type.STRING,
                description: 'A short one-sentence explanation (max 15 words).',
              },
            },
            required: ['category', 'suggestedUnit', 'reason'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const validCategory = ALLOWED_CATEGORIES.includes(parsed.category)
        ? parsed.category
        : 'Other';
      return res.json({
        category: validCategory,
        suggestedUnit: typeof parsed.suggestedUnit === 'string' ? parsed.suggestedUnit : 'pcs',
        reason: typeof parsed.reason === 'string' ? parsed.reason : '',
      });
    } catch (error) {
      return handleAiError(res, error, 'categorize');
    }
  });

  // 2. Optional AI Food Suggestions for Expiring Edible Items
  app.post('/api/ai/meal-ideas', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
      });
    }

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const safeItems = rawItems
      .filter((i: unknown) => typeof i === 'string' && i.trim().length > 0)
      .map((i: string) => i.trim().slice(0, 80))
      .slice(0, 15);

    if (safeItems.length === 0) {
      return res.status(400).json({
        error: 'Add at least one expiring food item to generate meal ideas.',
      });
    }

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Suggest 3 simple, approachable everyday meal ideas that prioritize using these expiring food items: ${safeItems.join(', ')}. Keep prep steps practical for home cooks. Do NOT mention or change any expiry dates.`,
        config: {
          systemInstruction:
            'You are a practical home-cooking assistant focused on reducing food waste. Suggest realistic recipes using the provided ingredients plus common kitchen staples. Keep instructions concise and never comment on or invent expiry dates.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recipes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    prepTime: { type: Type.STRING, description: 'e.g. 15 min' },
                    usesItems: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    extraStaples: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    summary: {
                      type: Type.STRING,
                      description: 'Two concise sentences explaining how to prepare the dish.',
                    },
                  },
                  required: ['title', 'prepTime', 'usesItems', 'extraStaples', 'summary'],
                },
              },
            },
            required: ['recipes'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"recipes":[]}').trim());
      return res.json({
        recipes: Array.isArray(parsed.recipes) ? parsed.recipes.slice(0, 4) : [],
      });
    } catch (error) {
      return handleAiError(res, error, 'meal-ideas');
    }
  });

  // 3. Optional AI Shopping Restock Suggestions
  app.post('/api/ai/restock-suggestions', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
      });
    }

    const historyItems = Array.isArray(req.body?.historyItems) ? req.body.historyItems : [];
    const currentShopping = Array.isArray(req.body?.currentShopping) ? req.body.currentShopping : [];

    const safeHistory = historyItems
      .filter((i: unknown) => typeof i === 'string' && i.trim().length > 0)
      .map((i: string) => i.trim().slice(0, 80))
      .slice(0, 20);

    const safeCurrent = currentShopping
      .filter((i: unknown) => typeof i === 'string' && i.trim().length > 0)
      .map((i: string) => i.trim().slice(0, 80))
      .slice(0, 25);

    if (safeHistory.length === 0) {
      return res.status(400).json({
        error: 'Mark some items as consumed, discarded, or expired first so we can suggest replacements.',
      });
    }

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Recently consumed, discarded, or expired household items: ${safeHistory.join(', ')}. Already on shopping list (skip duplicates): ${safeCurrent.join(', ') || 'None'}. Suggest up to 5 practical replacement items to add to the shopping list, using only these exact categories: ${ALLOWED_CATEGORIES.join(', ')}.`,
        config: {
          systemInstruction:
            'You help households restock essentials thoughtfully without overbuying. Suggest replacement items that are not already on the shopping list. Never suggest expiry dates.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    category: { type: Type.STRING },
                    quantity: { type: Type.NUMBER },
                    unit: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                  required: ['name', 'category', 'quantity', 'unit', 'reason'],
                },
              },
            },
            required: ['suggestions'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"suggestions":[]}').trim());
      const suggestions = (Array.isArray(parsed.suggestions) ? parsed.suggestions : [])
        .slice(0, 5)
        .map((s: Record<string, unknown>) => ({
          name: typeof s.name === 'string' ? s.name.slice(0, 120) : '',
          category: ALLOWED_CATEGORIES.includes(s.category as (typeof ALLOWED_CATEGORIES)[number])
            ? s.category
            : 'Other',
          quantity: typeof s.quantity === 'number' && s.quantity > 0 ? s.quantity : 1,
          unit: typeof s.unit === 'string' ? s.unit : 'pcs',
          reason: typeof s.reason === 'string' ? s.reason : '',
        }))
        .filter((s: { name: string }) => s.name.length > 0);

      return res.json({ suggestions });
    } catch (error) {
      return handleAiError(res, error, 'restock-suggestions');
    }
  });

  // Frontend serving (Vite dev middleware in dev, pre-built static dist in production)
  const distDir = path.resolve(__dirname, 'dist');
  const hasDistBuild = fs.existsSync(path.join(distDir, 'index.html'));
  const useViteDev =
    process.env.NODE_ENV !== 'production' && (process.env.VITE_DEV === 'true' || !hasDistBuild);

  if (useViteDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (hasDistBuild) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ExpiryMate server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ExpiryMate server:', err);
  process.exit(1);
});
