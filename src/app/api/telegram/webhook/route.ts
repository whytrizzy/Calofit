import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN || '';
const telegramAdminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID || '';
const telegramOwnerChatId = process.env.TELEGRAM_OWNER_CHAT_ID || '';
const webhookSecret = process.env.TELEGRAM_BOT_WEBHOOK_SECRET || '';

// Helper to send a message to a Telegram chat
async function sendTelegramMessage(chatId: string, text: string, replyMarkup?: unknown) {
  if (!telegramBotToken) {
    console.warn('TELEGRAM_BOT_TOKEN is not configured. Cannot send Telegram message.');
    return false;
  }
  
  try {
    const url = `https://api.telegram.org/bot${telegramBotToken}/sendMessage`;
    const body: Record<string, unknown> = {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
    };
    if (replyMarkup) {
      body.reply_markup = replyMarkup;
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return res.ok;
  } catch (err) {
    console.error('Error sending Telegram message:', err);
    return false;
  }
}

export async function POST(request: Request) {
  try {
    // 1. Authenticate webhook request (Telegram security check)
    // Telegram sends the secret token in 'x-telegram-bot-api-secret-token' header
    const tokenHeader = request.headers.get('x-telegram-bot-api-secret-token');
    
    // Allow internal bypass for the website's settings ticket trigger
    const isInternal = tokenHeader === 'internal-web';
    
    if (webhookSecret && tokenHeader !== webhookSecret && !isInternal) {
      return NextResponse.json({ error: 'Unauthorized webhook source' }, { status: 401 });
    }

    const payload = await request.json();

    // Initialize Supabase client
    if (!supabaseUrl || !supabaseServiceKey) {
      return NextResponse.json({ error: 'Supabase keys not configured on server.' }, { status: 501 });
    }
    const supabaseServer = createClient(supabaseUrl, supabaseServiceKey);

    // 2. Handle internal website ticket event (Admins Notification Routing)
    if (isInternal && payload.internal_event === 'new_ticket') {
      const { ticket, user_email } = payload;
      const typeEmoji = ticket.type === 'suggestion' ? '💡' : '🚨';
      const adminMsg = `${typeEmoji} <b>Yangi Feedback (Veb-sayt)</b>\n\n` +
        `<b>Foydalanuvchi:</b> ${user_email}\n` +
        `<b>Turi:</b> ${ticket.type === 'suggestion' ? 'Taklif' : 'Shikoyat'}\n` +
        `<b>Xabar:</b> ${ticket.message}\n` +
        `<b>Ticket ID:</b> <code>${ticket.id}</code>`;

      // Guruhga yuborish
      if (telegramAdminChatId) {
        await sendTelegramMessage(telegramAdminChatId, adminMsg);
      }
      // Shaxsiy profilga yuborish
      if (telegramOwnerChatId && telegramOwnerChatId !== telegramAdminChatId) {
        await sendTelegramMessage(telegramOwnerChatId, adminMsg);
      }
      return NextResponse.json({ success: true, message: 'Internal broadcast routed' });
    }

    // 3. Handle incoming Telegram message from bot API webhook
    const message = payload.message;
    if (!message || !message.text) {
      // Just return 200 to acknowledge other update types (e.g. edits, inline, pin)
      return NextResponse.json({ success: true });
    }

    const chatId = String(message.chat.id);
    const text = message.text.trim();
    const commandMatch = text.match(/^\/([a-zA-Z0-9]+)(?:\s+(.+))?$/);

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    const langCode = payload.message?.from?.language_code || 'en';
    let buttonText = 'Open App 🚀';
    if (langCode.startsWith('uz')) {
      buttonText = 'Ilovani ochish 🚀';
    } else if (langCode.startsWith('ru')) {
      buttonText = 'Открыть приложение 🚀';
    }

    const appReplyMarkup = {
      inline_keyboard: [
        [
          {
            text: buttonText,
            web_app: {
              url: appUrl,
            },
          },
        ],
      ],
    };

    if (!commandMatch) {
      // Send Help message
      const helpMsg = `👋 <b>Welcome to CaloFit Support!</b>\n\n` +
        `Available commands:\n` +
        `• <code>/link [code]</code> - Link your CaloFit web account\n` +
        `• <code>/suggest [text]</code> - Submit a feature suggestion\n` +
        `• <code>/complain [text]</code> - Submit a bug report or complaint`;
      await sendTelegramMessage(chatId, helpMsg, appReplyMarkup);
      return NextResponse.json({ success: true });
    }

    const command = commandMatch[1].toLowerCase();
    const argument = commandMatch[2]?.trim() || '';

    // --- Command: /start ---
    if (command === 'start') {
      let welcomeMsg = '';

      if (langCode.startsWith('uz')) {
        welcomeMsg = `👋 <b>CaloFit-ga xush kelibsiz!</b>\n\n` +
          `CaloFit — bu sun'iy intellekt (AI) yordamida kaloriyalarni hisoblaydigan minimalist kundalikdir. ` +
          `Taomlaringizni oddiy matn orqali yozib kiritishingiz yoki rasmga olib yuklashingiz mumkin, AI avtomatik tarzda kaloriya va ozuqaviy qiymatini hisoblab beradi.\n\n` +
          `Ilovani ochish va undan foydalanishni boshlash uchun quyidagi tugmani bosing:`;
      } else if (langCode.startsWith('ru')) {
        welcomeMsg = `👋 <b>Добро пожаловать в CaloFit!</b>\n\n` +
          `CaloFit — это минималистичный дневник калорий с искусственным интеллектом. ` +
          `Вы можете описывать еду простым текстом или отправлять фотографии, а наш ИИ автоматически определит калорийность и состав.\n\n` +
          `Чтобы запустить приложение и начать отслеживание, нажмите на кнопку ниже:`;
      } else {
        welcomeMsg = `👋 <b>Welcome to CaloFit!</b>\n\n` +
          `CaloFit is a minimalist AI calorie tracker. ` +
          `You can describe your meals in natural language or upload photos, and our AI will estimate the calories and breakdown.\n\n` +
          `Press the button below to launch the application:`;
      }

      await sendTelegramMessage(chatId, welcomeMsg, appReplyMarkup);
      return NextResponse.json({ success: true });
    }

    // --- Command: /link ---
    if (command === 'link') {
      if (!argument) {
        await sendTelegramMessage(chatId, '⚠️ Please provide your 6-digit linking code: <code>/link [code]</code>');
        return NextResponse.json({ success: true });
      }

      // Check code database
      const { data: codeRow, error: codeErr } = await supabaseServer
        .from('telegram_linking_codes')
        .select('*')
        .eq('code', argument)
        .maybeSingle();

      if (codeErr || !codeRow) {
        await sendTelegramMessage(chatId, '❌ <b>Invalid Code.</b> Please generate a new 6-digit sync code in your CaloFit Profile settings.');
        return NextResponse.json({ success: true });
      }

      const now = new Date();
      if (new Date(codeRow.expires_at) < now) {
        // Delete expired code
        await supabaseServer.from('telegram_linking_codes').delete().eq('code', argument);
        await sendTelegramMessage(chatId, '❌ <b>Code Expired.</b> Linking codes are only valid for 10 minutes. Please generate a new code.');
        return NextResponse.json({ success: true });
      }

      // Link account
      const { error: updateErr } = await supabaseServer
        .from('users')
        .update({ telegram_chat_id: chatId })
        .eq('id', codeRow.user_id);

      if (updateErr) {
        console.error('Failed to link Telegram chat ID:', updateErr);
        await sendTelegramMessage(chatId, '❌ Error occurred during account link. Please try again.');
        return NextResponse.json({ success: true });
      }

      // Delete the temporary code
      await supabaseServer.from('telegram_linking_codes').delete().eq('code', argument);

      await sendTelegramMessage(chatId, '✅ <b>Account Linked Successfully!</b> You can now use:\n• <code>/suggest [idea]</code>\n• <code>/complain [bug]</code>');
      return NextResponse.json({ success: true });
    }

    // --- Command: /suggest & /complain ---
    if (command === 'suggest' || command === 'complain') {
      // 1. Identify user linked to this chat ID
      const { data: profile, error: profileErr } = await supabaseServer
        .from('users')
        .select('*')
        .eq('telegram_chat_id', chatId)
        .maybeSingle();

      if (profileErr || !profile) {
        await sendTelegramMessage(chatId, '⚠️ <b>Telegram not linked.</b> Please sign in to your CaloFit web app, go to Settings, generate a sync code, and link your account with: <code>/link [code]</code>');
        return NextResponse.json({ success: true });
      }

      if (!argument) {
        await sendTelegramMessage(chatId, `⚠️ Please describe your feedback after the command:\n<code>/${command} [describe suggestion/bug here...]</code>`);
        return NextResponse.json({ success: true });
      }

      // 2. Enforce Rate Limiting (Max 5 tickets per user per hour)
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const { count, error: limitErr } = await supabaseServer
        .from('support_tickets')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', profile.id)
        .gte('created_at', oneHourAgo);

      if (limitErr) {
        console.error('Rate limit query failed:', limitErr);
      }

      if (count !== null && count >= 5) {
        await sendTelegramMessage(chatId, '🚫 <b>Rate Limit Exceeded.</b> You can submit up to 5 feedback tickets per hour. Please wait before submitting more.');
        return NextResponse.json({ success: true });
      }

      // 3. Log the support ticket
      const ticketType = command === 'suggest' ? 'suggestion' : 'complaint';
      const { data: newTicket, error: insertErr } = await supabaseServer
        .from('support_tickets')
        .insert({
          user_id: profile.id,
          type: ticketType,
          message: argument,
          status: 'open'
        })
        .select()
        .single();

      if (insertErr || !newTicket) {
        console.error('Failed to log bot ticket:', insertErr);
        await sendTelegramMessage(chatId, '❌ Server error saving your ticket. Please try again later.');
        return NextResponse.json({ success: true });
      }

      // 4. Send Confirmation & Admin notification
      const confirmEmoji = ticketType === 'suggestion' ? '💡' : '🚨';
      await sendTelegramMessage(chatId, `🎟️ <b>Feedback qabul qilindi!</b>\n\nRahmat! ${ticketType === 'suggestion' ? 'Taklifingiz' : 'Shikoyatingiz'} saqlandi.\nTicket ID: <code>${newTicket.id}</code>`);

      const adminMsg = `${confirmEmoji} <b>Yangi Feedback (Telegram bot)</b>\n\n` +
        `<b>Foydalanuvchi:</b> ${profile.email}\n` +
        `<b>Turi:</b> ${ticketType === 'suggestion' ? 'Taklif' : 'Shikoyat'}\n` +
        `<b>Xabar:</b> ${argument}\n` +
        `<b>Ticket ID:</b> <code>${newTicket.id}</code>`;

      // Guruhga yuborish
      if (telegramAdminChatId) {
        await sendTelegramMessage(telegramAdminChatId, adminMsg);
      }
      // Shaxsiy profilga yuborish
      if (telegramOwnerChatId && telegramOwnerChatId !== telegramAdminChatId) {
        await sendTelegramMessage(telegramOwnerChatId, adminMsg);
      }

      return NextResponse.json({ success: true });
    }

    // --- Unknown Command fallback ---
    const defaultMsg = `💡 Command not recognized. Available commands:\n` +
      `• <code>/link [code]</code>\n` +
      `• <code>/suggest [text]</code>\n` +
      `• <code>/complain [text]</code>`;
    await sendTelegramMessage(chatId, defaultMsg, appReplyMarkup);
    
    return NextResponse.json({ success: true });

  } catch (err: unknown) {
    console.error('Error handling Telegram webhook:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
