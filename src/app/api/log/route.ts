import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { mockParseFood } from '@/lib/mockParser';

// Initialize server-side Supabase client using Service Role key to bypass RLS for cache management
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

const supabaseServer = (supabaseUrl && supabaseServiceKey) 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : null;

const geminiApiKey = process.env.GEMINI_API_KEY || '';

function getSHA256Hash(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

const CALORIE_SYSTEM_PROMPT = `You are a precise nutritional assistant. Analyze the user's food description and identify all food items with their calorie estimates.

Return ONLY valid JSON in this exact format:
{"items": [{"item": "Food name in English", "calories": 250}]}

Rules:
- Estimate standard portion sizes if not specified
- Be accurate with calorie counts based on standard nutritional data
- If no food items detected, return {"items": []}
- No markdown, no explanation, only JSON`;

export async function POST(request: Request) {
  try {
    const { rawInput, image, userId } = await request.json();

    if (!rawInput && !image) {
      return NextResponse.json({ error: 'Raw text description or image is required.' }, { status: 400 });
    }

    // Run in Mock Mode if no Gemini key or no DB
    if (!geminiApiKey.trim() || !supabaseServer) {
      console.log('Running API Log in Mock Mode (No Gemini Key or Database configured)');
      let parsedItems: any[] = [];
      if (image) {
        parsedItems = [
          { item: 'Grilled Chicken Salad with avocado', calories: 380 },
          { item: 'Olive Oil dressing', calories: 90 },
          { item: 'Light Caesar breadstick', calories: 70 }
        ];
      } else {
        parsedItems = mockParseFood(rawInput || '');
      }
      const totalCalories = parsedItems.reduce((sum, item) => sum + item.calories, 0);
      return NextResponse.json({ parsedItems, totalCalories, source: 'mock_fallback' });
    }

    // 1. Compute cache key hash
    let hashInput = '';
    if (image) {
      hashInput = `img_${getSHA256Hash(image)}_${(rawInput || '').toLowerCase().trim()}`;
    } else {
      hashInput = `txt_${getSHA256Hash(rawInput.toLowerCase().trim())}`;
    }
    const hash = getSHA256Hash(hashInput);

    // 2. Check cache
    const { data: cachedRow, error: cacheError } = await supabaseServer
      .from('food_cache')
      .select('*')
      .eq('raw_input_hash', hash)
      .maybeSingle();

    if (cacheError) {
      console.error('Database cache query error (continuing to API):', cacheError);
    }

    if (cachedRow) {
      console.log(`Cache HIT for hash: ${hash}`);
      supabaseServer
        .from('food_cache')
        .update({ hit_count: cachedRow.hit_count + 1 })
        .eq('id', cachedRow.id)
        .then(({ error }) => {
          if (error) console.error('Failed to update cache hit count:', error);
        });

      return NextResponse.json({
        parsedItems: cachedRow.parsed_items,
        totalCalories: cachedRow.total_calories,
        source: 'cache'
      });
    }

    // 3. Cache MISS — call Gemini API
    console.log(`Cache MISS. Calling Gemini API... Mode: ${image ? 'Vision (gemini-2.5-flash)' : 'Text (gemini-2.5-flash)'}`);

    const genAI = new GoogleGenerativeAI(geminiApiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    let result;
    if (image) {
      // Vision mode: image + optional text context
      let base64 = image;
      let mimeType: 'image/jpeg' | 'image/png' | 'image/webp' = 'image/jpeg';

      if (image.startsWith('data:image/png')) {
        mimeType = 'image/png';
        base64 = image.replace('data:image/png;base64,', '');
      } else if (image.startsWith('data:image/webp')) {
        mimeType = 'image/webp';
        base64 = image.replace('data:image/webp;base64,', '');
      } else if (image.startsWith('data:image/jpeg')) {
        base64 = image.replace('data:image/jpeg;base64,', '');
      } else if (image.startsWith('data:image/')) {
        // Generic data URI strip
        base64 = image.replace(/^data:image\/[^;]+;base64,/, '');
      }

      const prompt = `${CALORIE_SYSTEM_PROMPT}\n\nAnalyze the food in this image. User context: "${rawInput || 'none'}". Identify all food items visible and estimate their calories.`;

      result = await model.generateContent([
        prompt,
        {
          inlineData: {
            mimeType,
            data: base64,
          }
        }
      ]);
    } else {
      // Text mode
      const prompt = `${CALORIE_SYSTEM_PROMPT}\n\nUser food input: "${rawInput}"`;
      result = await model.generateContent(prompt);
    }

    const responseText = result.response.text().trim();

    // Clean potential markdown code fences
    const cleanedText = responseText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
    const jsonParsed = JSON.parse(cleanedText);

    const parsedItems = jsonParsed.items || [];
    const totalCalories = parsedItems.reduce((sum: number, item: any) => sum + (Number(item.calories) || 0), 0);

    // 4. Save to cache
    if (supabaseServer) {
      const { error: insertCacheError } = await supabaseServer
        .from('food_cache')
        .insert({
          raw_input_hash: hash,
          parsed_items: parsedItems,
          total_calories: totalCalories,
          hit_count: 1
        });

      if (insertCacheError) {
        console.error('Failed to save to cache:', insertCacheError);
      }
    }

    return NextResponse.json({
      parsedItems,
      totalCalories,
      source: 'gemini'
    });

  } catch (err: any) {
    console.error('Error in /api/log route:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
