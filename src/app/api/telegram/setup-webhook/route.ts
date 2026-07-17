import { NextResponse } from 'next/server';

/**
 * GET /api/telegram/setup-webhook
 * Telegram botni webhook URL-ga ulaydi.
 * Bu endpoint faqat bir marta ishga tushiriladi (deployment paytida yoki manual trigger).
 *
 * Ishlatish: Brauzerda yoki curl bilan:
 *   GET https://yourdomain.com/api/telegram/setup-webhook
 */
export async function GET(request: Request) {
  const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN;
  const webhookSecret = process.env.TELEGRAM_BOT_WEBHOOK_SECRET;

  if (!telegramBotToken) {
    return NextResponse.json(
      { error: 'TELEGRAM_BOT_TOKEN muhit o\'zgaruvchisi sozlanmagan.' },
      { status: 500 }
    );
  }

  // Webhook URL — bu loyihaning public URL-i + /api/telegram/webhook
  const { origin } = new URL(request.url);
  const webhookUrl = `${origin}/api/telegram/webhook`;

  try {
    const body: Record<string, string> = {
      url: webhookUrl,
      allowed_updates: JSON.stringify(['message', 'callback_query']),
    };

    // Agar webhook secret mavjud bo'lsa, xavfsizlik uchun qo'shamiz
    if (webhookSecret) {
      body.secret_token = webhookSecret;
    }

    const res = await fetch(
      `https://api.telegram.org/bot${telegramBotToken}/setWebhook`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    );

    const data = await res.json();

    if (data.ok) {
      // Set Chat Menu Button to open the Web App
      let menuButtonSuccess = false;
      let menuButtonError = null;
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || origin;

      try {
        const menuBtnRes = await fetch(
          `https://api.telegram.org/bot${telegramBotToken}/setChatMenuButton`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              menu_button: {
                type: 'web_app',
                text: 'CaloFit 🚀',
                web_app: {
                  url: appUrl,
                },
              },
            }),
          }
        );
        const menuBtnData = await menuBtnRes.json();
        menuButtonSuccess = menuBtnData.ok;
        if (!menuBtnData.ok) {
          menuButtonError = menuBtnData.description;
        }
      } catch (err: unknown) {
        menuButtonError = err instanceof Error ? err.message : String(err);
      }

      return NextResponse.json({
        success: true,
        message: `✅ Webhook muvaffaqiyatli o'rnatildi!`,
        webhook_url: webhookUrl,
        menu_button_setup: {
          success: menuButtonSuccess,
          app_url: appUrl,
          error: menuButtonError,
        },
        telegram_response: data,
      });
    } else {
      return NextResponse.json(
        {
          success: false,
          error: 'Telegram webhook o\'rnatishda xato.',
          telegram_response: data,
        },
        { status: 400 }
      );
    }
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: 'Server xatosi', details: errMsg },
      { status: 500 }
    );
  }
}
