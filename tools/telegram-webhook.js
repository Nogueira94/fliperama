import { botRequest, telegramConfig } from './telegram.js'

// Run explicitly on the server. Keep credentials out of argv and stdout,
// including in the event of a network or Telegram error.
const command = process.argv[2]
if (!['set', 'info'].includes(command)) {
  console.error('Uso: node tools/telegram-webhook.js set|info')
  process.exitCode = 1
} else {
  try {
    const { token, username, origin, secret } = telegramConfig(process.env)
    const url = origin + '/api/telegram/webhook'
    const bot = await botRequest(token, 'getMe', {})
    if (bot.username.toLowerCase() !== username) throw new Error()
    if (command === 'set') {
      await botRequest(token, 'setWebhook', {
        url, secret_token: secret, allowed_updates: ['message', 'callback_query'],
      })
    }
    const info = await botRequest(token, 'getWebhookInfo', {})
    const updates = info.allowed_updates || []
    console.log(JSON.stringify({
      bot: '@' + bot.username,
      url: info.url === url ? url : info.url ? 'Outra URL' : '',
      allowed_updates: updates,
      pending_update_count: info.pending_update_count,
      last_error_date: info.last_error_date,
      last_error_message: info.last_error_message,
    }, null, 2))
    if (info.url !== url || updates.length !== 2 ||
        !updates.includes('message') || !updates.includes('callback_query')) process.exitCode = 1
  } catch {
    console.error('Não foi possível verificar o webhook. Confira TELEGRAM_*, o usuário do bot e a conexão.')
    process.exitCode = 1
  }
}
