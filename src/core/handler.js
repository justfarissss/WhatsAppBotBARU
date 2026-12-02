import { isJidGroup } from '@whiskeysockets/baileys';
import { UserError } from './errors.js';
import { findParticipant, getBotIds, isAdminParticipant, resolveSender } from './identity.js';
import { describeMedia, getMentionedJids, getQuoted, getText } from './messages.js';
import { sendMessage } from './send.js';
import { styleText } from '../utils/presentation.js';
import { gainXp } from '../services/xp.js';

const isIgnoredChat = (jid) => jid === 'status@broadcast' || jid.endsWith('@broadcast') || jid.endsWith('@newsletter');
const toContent = (content) => (typeof content === 'string' ? { text: content } : content);

export async function handleMessage(app, msg) {
  const { config, logger, repo, registry, messages, awaiting, handledMessages } = app;
  const jid = msg.key?.remoteJid;
  if (!msg.message || !jid || isIgnoredChat(jid)) return;
  if (msg.key.fromMe && messages.has(msg.key.id)) return;

  // Cegah pesan dengan id yang sama diproses dua kali (Baileys bisa mengirim event duplikat / reconnect).
  if (msg.key.id) {
    if (handledMessages.has(msg.key.id)) return;
    handledMessages.remember({ key: { id: msg.key.id }, message: null });
  }

  const sender = await resolveSender(app.sock, msg);
  if (!sender.userId) return;

  const isGroup = isJidGroup(jid);
  let isGod = app.godIds.has(sender.userId);
  if (!isGod && sender.lidJid && !sender.pnJid) {
    try {
      const pn = await app.sock.signalRepository.lidMapping.getPNForLID(sender.lidJid);
      if (pn) {
        const digits = String(pn).replace(/\D/g, '');
        if (app.godIds.has(digits)) isGod = true;
      }
    } catch {
      // ignore
    }
  }
  let user = repo.get(sender.userId) || null;
  const isOwner = sender.isMe || app.ownerIds.has(sender.userId);

  // Mode god: pastikan flag god tersimpan di record lama.
  if (isGod && user && !user.god) {
    user.god = true;
    repo.touch(user);
  }

  // Mode god: otomatis terdaftar tanpa harus menjalankan .daftar.
  if (isGod && !user) {
    user = app.economy.createUser({
      userId: sender.userId,
      jid: sender.jid,
      lidJid: sender.lidJid,
      name: msg.pushName || `God ${sender.userId}`,
      god: true
    });
  }

  // XP HANYA untuk chat grup nyata. DM tidak pernah mendapat XP.
  if (isGroup && user && !msg.key.fromMe) {
    const spam = app.spamGuard.mark(jid, sender.userId);
    await gainXp(app, { jid, user, sender, spam }).catch((error) => logger.error('Gagal memproses XP:', error));
  }

  const awaitKey = `${jid}|${sender.userId}`;
  if (awaiting.has(awaitKey) && describeMedia(msg.message)?.kind === 'audio') {
    const entry = awaiting.take(awaitKey);
    await entry.resume(msg);
    return;
  }

  const text = getText(msg.message).trim();
  if (!text.startsWith(config.prefix)) return;

  const [rawName = '', ...args] = text.slice(config.prefix.length).trim().split(/\s+/);
  const name = rawName.toLowerCase();
  if (!name) return;

  const command = registry.get(name);
  if (!command) {
    if (!isGroup) {
      await sendMessage(app, jid, { text: `❓ Command *${config.prefix}${name}* tidak dikenal. Ketik *${config.prefix}menu* untuk melihat daftar command.` }, { quoted: msg });
    }
    return;
  }

  const ctx = buildContext(app, { msg, jid, isGroup, sender, user, isOwner, isGod, command, name, args });
  await runCommand(app, ctx);
}

function buildContext(app, { msg, jid, isGroup, sender, user, isOwner, isGod, command, name, args }) {
  const decorate = (content) => {
    const value = toContent(content);
    return typeof value === 'string' ? styleText(value, command) : value;
  };

  return {
    app,
    sock: app.sock,
    config: app.config,
    logger: app.logger,
    repo: app.repo,
    economy: app.economy,
    registry: app.registry,
    msg,
    jid,
    isGroup,
    sender,
    user,
    isOwner,
    isGod,
    command,
    name,
    args,
    argText: args.join(' ').trim(),
    quoted: getQuoted(msg),
    mentionedJids: getMentionedJids(msg),
    groupMeta: null,
    isGroupAdmin: false,
    isBotAdmin: false,
    reply: (content, options = {}) => sendMessage(app, jid, decorate(content), { quoted: msg, ...options }),
    send: (content, options = {}) => sendMessage(app, jid, decorate(content), options)
  };
}

async function runCommand(app, ctx) {
  const { command, jid, isGroup, sender } = ctx;
  const startedAt = Date.now();
  const log = app.logger.tag('COMMAND');
  log.info(`${command.name} | mulai | user=${sender.userId} | ${isGroup ? 'grup' : 'DM'} ${jid}`);

  try {
    await runCommandInner(app, ctx);
  } catch (error) {
    log.error(`${command.name} | error tak tertangani | ${error.message}`);
    throw error;
  } finally {
    log.info(`${command.name} | selesai | ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
  }
}

async function runCommandInner(app, ctx) {
  const { command, jid, isGroup, sender, user } = ctx;
  const { prefix } = app.config;
  const reply = (text) => ctx.reply(text);

  if (command.ownerOnly && !ctx.isOwner) {
    app.logger.tag('COMMAND').warn(`${command.name} | ditolak | bukan owner | user=${sender.userId}`);
    return reply('⛔ Command ini khusus owner bot. Tidak bisa dipakai sembarangan.');
  }
  if (command.groupOnly && !isGroup) {
    return reply(
      command.category === 'games'
        ? '🎮 Game hanya bisa dimainkan di dalam grup.\nAjak teman-temanmu dan main di grup biar adil dan rame ya.\n\nGabung komunitas bot di sini:\nhttps://chat.whatsapp.com/I8eLCcW9aQV5rJxQO54oUt'
        : '👥 Command ini hanya bisa dipakai di dalam grup.'
    );
  }
  if (command.privateOnly && isGroup) return reply('💬 Command ini hanya bisa dipakai di chat pribadi.');
  if (command.requireRegister && !user && !ctx.isGod) return reply(`📝 Kamu belum terdaftar. Ketik *${prefix}daftar* dulu ya.`);

  if (command.adminOnly || command.botAdminRequired) {
    let meta;
    try {
      meta = await app.sock.groupMetadata(jid);
    } catch (error) {
      app.logger.error('Gagal mengambil metadata grup:', error);
      return reply('⚠️ Gagal mengambil data grup. Coba lagi sebentar.');
    }
    ctx.groupMeta = meta;
    ctx.isGroupAdmin = isAdminParticipant(findParticipant(meta.participants, sender));
    ctx.isBotAdmin = isAdminParticipant(findParticipant(meta.participants, getBotIds(app.sock)));
    if (command.adminOnly && !ctx.isGroupAdmin) {
      app.logger.tag('COMMAND').warn(`${command.name} | ditolak | bukan admin grup | user=${sender.userId} | chat=${jid}`);
      return reply('🛡️ Command ini hanya untuk admin grup. Tidak bisa dipakai sembarangan.');
    }
    if (command.botAdminRequired && !ctx.isBotAdmin) return reply('🤖 Jadikan bot sebagai admin grup dulu.');
  }

  const cooldownKey = `${command.name}:${sender.userId}`;
  const globalKey = `global:${sender.userId}`;
  const globalSeconds = (app.config.security?.globalCommandCooldownMs ?? 5000) / 1000;

  // Owner / mode god tidak kena cooldown sama sekali.
  if (!ctx.isOwner) {
    const left = app.cooldowns.remaining(cooldownKey);
    if (left > 0) {
      // Pesan cooldown cukup sekali per user + command dalam satu masa tunggu.
      if (app.cooldowns.hasNotice(cooldownKey)) return;
      app.cooldowns.markNotice(cooldownKey);
      return reply(
        `⏳ Tunggu ${Math.ceil(left / 1000)} detik lagi sebelum memakai *${prefix}${command.name}*.\n` +
        `(pesan ini hanya dikirim sekali sampai cooldown habis)`
      );
    }

    // Global cooldown: minimal jeda antar SEMUA command publik, bukan hanya command yang sama.
    if (globalSeconds > 0) {
      const globalLeft = app.cooldowns.remaining(globalKey);
      if (globalLeft > 0) {
        if (app.cooldowns.hasNotice(globalKey)) return;
        app.cooldowns.markNotice(globalKey);
        return reply(
          `⏳ Tunggu ${Math.ceil(globalLeft / 1000)} detik lagi sebelum mengirim command lain.\n` +
          `(pesan ini hanya dikirim sekali)`
        );
      }
    }
  }

  const cost = ctx.isGod ? 0 : (user ? command.tokenCost : 0);
  if (cost > 0 && user.tokens < cost) {
    return reply(`🎟️ Token kamu habis (butuh ${cost} token).\nKetik *${prefix}daily* untuk claim token harian.`);
  }

  if (!ctx.isOwner) {
    app.cooldowns.start(cooldownKey, command.cooldown);
    if (globalSeconds > 0) app.cooldowns.start(globalKey, globalSeconds);
  }
  if (cost > 0 && user) app.economy.spendTokens(user, cost);

  try {
    await command.execute(ctx);
  } catch (error) {
    if (!ctx.isOwner) {
      app.cooldowns.clear(cooldownKey);
      app.cooldowns.clear(globalKey);
    }
    if (cost > 0 && user && !ctx.isGod) app.economy.refundTokens(user, cost);

    if (error instanceof UserError) {
      const detail = error.cause?.message ? ` | ${error.cause.message}` : '';
      app.logger.tag('COMMAND').warn(`${command.name} | gagal | ${error.message}${detail}`);
      return reply(`⚠️ ${error.message}`);
    }

    app.logger.tag('COMMAND').error(`${command.name} | error | ${error.message}`);
    const refundNote = cost > 0 ? ' Token kamu sudah dikembalikan.' : '';
    return reply(`⚠️ Terjadi kesalahan saat memproses command.${refundNote}`);
  }
}
