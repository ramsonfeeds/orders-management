const express = require('express');
const { createHmac, timingSafeEqual } = require('crypto');
const router = express.Router();
const publicRouter = express.Router();
const TextProcessor = require('../utils/textProcessor');
const Order = require('../models/Order');
const Party = require('../models/Party');
const Product = require('../models/Product');

// Check if Telegram bot should be initialized
const token = process.env.TELEGRAM_BOT_TOKEN || '';
const webhookBaseUrl = (process.env.TELEGRAM_WEBHOOK_BASE_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
const mode = webhookBaseUrl ? 'webhook' : process.env.TELEGRAM_POLLING_ENABLED === 'true' ? 'polling' : 'disabled';
const webhookUrl = `${webhookBaseUrl}/api/telegram/webhook`;
const webhookSecret = createHmac('sha256', process.env.JWT_SECRET || token)
  .update('telegram-webhook')
  .digest('hex');
let bot;

console.log('=== TELEGRAM BOT DEBUG ===');
console.log('Token provided:', token ? 'Yes (length: ' + token.length + ')' : 'No');

if (token && token.length > 30 && token.includes(':') && mode !== 'disabled') {
  try {
    console.log('Attempting to initialize Telegram bot...');
    const TelegramBot = require('node-telegram-bot-api');
    
    // Configure bot with better error handling
    bot = new TelegramBot(token, {
      polling: mode === 'polling' ? {
        interval: 1000,
        autoStart: false,
        params: {
          timeout: 30,
          limit: 100
        }
      } : false,
      request: {
        agentOptions: {
          keepAlive: true,
          family: 4 // Force IPv4 to avoid connection issues
        }
      }
    });
    
    console.log('✅ Telegram bot object created');
    
    // Debug events
    bot.on('polling_error', (error) => {
      console.error('❌ Telegram polling error:', error.code, error.message);
      if (error.response?.statusCode === 409 || /409 Conflict/.test(error.message || '')) {
        console.error('Another instance owns this bot token; stopping local polling.');
        bot.stopPolling({ cancel: true }).catch((stopError) => console.error('Could not stop polling:', stopError.message));
      }
    });
    
    bot.on('error', (error) => {
      console.error('❌ Telegram general error:', error.message);
    });
    
    // Test connection
    bot.getMe().then((me) => {
      console.log('✅ Bot connected successfully!');
      console.log('🤖 Bot username:', me.username);
      console.log('📱 Bot link: https://t.me/' + me.username);
    }).catch((error) => {
      console.error('❌ Failed to get bot info:', error.message);
    });
    
    // Start command
    bot.onText(/\/start/, (msg) => {
      console.log('📩 Received /start command from:', msg.chat.id);
      const chatId = msg.chat.id;
      const welcomeMessage = `🤖 *Welcome to Orders Management Bot!*\n\n*Available Commands:*\n/start - Start the bot\n/help - Show help\n/status - Check bot status\n/parties - List all parties\n/products - List all products\n/neworder - Create new order\n\n*How to create orders:*\nSimply send order messages like:\n\`Customer: ABC Traders\nLocation: Main Street\nProduct: Rice\nQuantity: 100 bags\`\n\nOr forward order messages from your groups!`;
      
      bot.sendMessage(chatId, welcomeMessage, { parse_mode: 'Markdown' })
        .then(() => console.log('✅ Sent welcome message'))
        .catch(error => console.error('❌ Failed to send message:', error.message));
    });

    // Help command
    bot.onText(/\/help/, (msg) => {
        console.log('📩 Received /help command');
        const chatId = msg.chat.id;
        const helpMessage = `📋 *How to use this bot:*\n\n1. *Forward* order messages from WhatsApp/Telegram groups\n2. *Type* orders manually in this format:\n\n\`Customer: Party Name\nProduct: Product Name\nQuantity: Number of bags\`\n\n3. *Example:*\n\`Customer: ABC Traders\nProduct: Sugar\nQuantity: 5 bags\`\n\n*Multiple Products:*\nYou can also add multiple products:\n\`Customer: ABC Traders\nProduct: Sugar, Rice\nQuantity: 5 bags, 10 bags\`\n\n*Commands:*\n/parties - List available parties\n/products - List available products\n/neworder - Start new order form\n/status - Check order status`;
        bot.sendMessage(chatId, helpMessage, { parse_mode: 'Markdown' });
    });

    // Status command
    bot.onText(/\/status/, (msg) => {
      const chatId = msg.chat.id;
      bot.sendMessage(chatId, "✅ Bot is online and working!");
    });

    // Parties command - List all parties
    bot.onText(/\/parties/, async (msg) => {
      const chatId = msg.chat.id;
      
      try {
        Party.getAll((err, parties) => {
          if (err) {
            bot.sendMessage(chatId, "❌ Error fetching parties.");
            return;
          }
          
          if (parties.length === 0) {
            bot.sendMessage(chatId, "📭 No parties found.");
            return;
          }
          
          let message = "📋 *Available Parties:*\n\n";
          parties.forEach(party => {
            message += `• *${party.name}*\n  ID: ${party.id}\n  Phone: ${party.phone || 'N/A'}\n\n`;
          });
          
          message += `\n_Total: ${parties.length} parties_`;
          
          bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
        });
      } catch (error) {
        console.error('Error in /parties:', error);
        bot.sendMessage(chatId, "❌ Error fetching parties.");
      }
    });

    // Products command - List all products
    bot.onText(/\/products/, async (msg) => {
      const chatId = msg.chat.id;
      
      try {
        Product.getAll((err, products) => {
          if (err) {
            bot.sendMessage(chatId, "❌ Error fetching products.");
            return;
          }
          
          if (products.length === 0) {
            bot.sendMessage(chatId, "📭 No products found.");
            return;
          }
          
          let message = "📦 *Available Products:*\n\n";
          products.forEach(product => {
            message += `• *${product.name}*\n  ID: ${product.id}\n  Weight/Bag: ${product.weight_per_bag_kg} kg\n  Price: ₹${product.price_per_bag || 'N/A'}\n\n`;
          });
          
          message += `\n_Total: ${products.length} products_`;
          
          bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
        });
      } catch (error) {
        console.error('Error in /products:', error);
        bot.sendMessage(chatId, "❌ Error fetching products.");
      }
    });

    // New order command
    bot.onText(/\/neworder/, (msg) => {
      const chatId = msg.chat.id;
      const message = `📝 *Create New Order*\n\nSend your order in this format:\n\n\`Customer: Party Name\nLocation: Shop location (optional)\nProduct: Product Name\nQuantity: Number of bags\`\n\n*Example:*\n\`Customer: ABC Traders\nLocation: Main Street\nProduct: Rice\nQuantity: 100 bags\`\n\nUse /parties to see available parties\nUse /products to see available products`;
      
      bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
    });

    // Handle inline keyboard for quick actions
    bot.onText(/\/menu/, (msg) => {
      const chatId = msg.chat.id;
      const options = {
        reply_markup: {
          inline_keyboard: [
            [{ text: '📋 List Parties', callback_data: 'list_parties' }],
            [{ text: '📦 List Products', callback_data: 'list_products' }],
            [{ text: '🆕 New Order', callback_data: 'new_order' }],
            [{ text: 'ℹ️ Help', callback_data: 'show_help' }]
          ]
        }
      };
      
      bot.sendMessage(chatId, '📱 *Quick Menu*', { 
        parse_mode: 'Markdown',
        ...options 
      });
    });

    // Handle callback queries from inline keyboard
    bot.on('callback_query', (callbackQuery) => {
      const chatId = callbackQuery.message.chat.id;
      const data = callbackQuery.data;
      
      switch(data) {
        case 'list_parties':
          bot.sendMessage(chatId, "Fetching parties...");
          bot.answerCallbackQuery(callbackQuery.id);
          // Trigger parties command
          bot.emit('text', { 
            chat: { id: chatId }, 
            text: '/parties' 
          });
          break;
          
        case 'list_products':
          bot.sendMessage(chatId, "Fetching products...");
          bot.answerCallbackQuery(callbackQuery.id);
          // Trigger products command
          bot.emit('text', { 
            chat: { id: chatId }, 
            text: '/products' 
          });
          break;
          
        case 'new_order':
          bot.sendMessage(chatId, "Send your order in this format:\n\nCustomer: Party Name\nProduct: Product Name\nQuantity: Number");
          bot.answerCallbackQuery(callbackQuery.id);
          break;
          
        case 'show_help':
          bot.emit('text', { 
            chat: { id: chatId }, 
            text: '/help' 
          });
          bot.answerCallbackQuery(callbackQuery.id);
          break;
      }
    });

    // Process all text messages (order creation)
    bot.on('message', (msg) => {
      console.log('📩 Received message:', {
        chatId: msg.chat.id,
        username: msg.chat.username,
        text: msg.text,
        type: msg.text?.startsWith('/') ? 'command' : 'text'
      });
      
      if (msg.text && !msg.text.startsWith('/')) {
        const chatId = msg.chat.id;
        const messageText = msg.text;

        bot.sendMessage(chatId, "🔄 Processing your order...").then(() => {
          console.log('✅ Sent processing message');
          
          // Process the order
          TextProcessor.processOrderMessage(messageText, (err, result) => {
            if (err) {
              console.error('❌ Text processing error:', err);
              const errorMessage = `❌ Processing error: ${err.message}\n\nPlease check your order format or use /help for guidelines.`;
              bot.sendMessage(chatId, errorMessage);
              return;
            }

            if (result.error) {
              console.log('❌ Order validation error:', result.error);
              const helpSuggestion = `❌ ${result.error}\n\nAvailable commands:\n/parties - See available parties\n/products - See available products\n/help - Format guidelines`;
              bot.sendMessage(chatId, helpSuggestion);
              return;
            }

            // Create order using the Order model
            Order.create(result.orderData, (err, orderId) => {
              if (err) {
                console.error('❌ Database error:', err);
                bot.sendMessage(chatId, "❌ Error creating order. Please try again.");
                return;
              }

              const successMessage = `✅ *Order Created Successfully!*\n\n📋 *Order Details:*\n• Order ID: ${orderId}\n• Customer: ${result.summary.customerName}${result.summary.location ? ` (${result.summary.location})` : ''}\n• Products: ${result.summary.products.map((item) => `${item.name}: ${item.quantity} bags`).join(', ')}\n\n📅 Date: ${new Date().toLocaleDateString()}`;
              
              bot.sendMessage(chatId, successMessage, { parse_mode: 'Markdown' })
                .then(() => {
                  console.log('✅ Order created and confirmation sent. Order ID:', orderId);
                })
                .catch(error => {
                  console.error('❌ Failed to send confirmation:', error);
                });
            });
          });
        }).catch(error => {
          console.error('❌ Failed to send processing message:', error);
        });
      }
    });

    console.log('✅ Telegram bot handlers registered');

  } catch (error) {
    console.error('❌ Error initializing Telegram bot:', error.message);
    console.error('Stack trace:', error.stack);
  }
} else {
  console.log(token ? 'Telegram delivery disabled; set TELEGRAM_WEBHOOK_BASE_URL or TELEGRAM_POLLING_ENABLED=true.' : 'Telegram token not configured.');
}

publicRouter.post('/webhook', (req, res) => {
  if (!bot || mode !== 'webhook') return res.sendStatus(503);
  const received = req.get('X-Telegram-Bot-Api-Secret-Token') || '';
  const expected = Buffer.from(webhookSecret);
  const actual = Buffer.from(received);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return res.sendStatus(403);
  if (!req.body || !Number.isInteger(req.body.update_id)) return res.sendStatus(400);
  try {
    bot.processUpdate(req.body);
    return res.sendStatus(200);
  } catch (error) {
    console.error('Telegram webhook update failed:', error);
    return res.sendStatus(500);
  }
});

async function start() {
  if (!bot) return;
  if (mode === 'webhook') {
    if (!webhookBaseUrl.startsWith('https://')) throw new Error('Telegram webhook base URL must use HTTPS');
    await bot.setWebHook(webhookUrl, { secret_token: webhookSecret, allowed_updates: ['message', 'callback_query'] });
    console.log(`Telegram webhook active at ${webhookUrl}`);
  } else if (mode === 'polling') {
    await bot.startPolling();
    console.log('Telegram polling active for local development');
  }
}

// Webhook endpoint for manual order processing
router.post('/process-message', (req, res) => {
  const { message } = req.body;
  
  TextProcessor.processOrderMessage(message, (err, result) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(result);
  });
});

module.exports = router;
module.exports.publicRouter = publicRouter;
module.exports.start = start;
