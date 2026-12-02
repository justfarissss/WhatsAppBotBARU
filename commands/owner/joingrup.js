import { UserError } from '../../src/core/errors.js';

export default {
  name: 'joingroup',
  aliases: ['join', 'joingroup', 'gabunggrup', 'joingrup'],
  description: 'Gabung ke grup WhatsApp lewat kode/link undangan (khusus owner)',
  usage: '<link atau kode invite | balas pesan undangan>',
  ownerOnly: true,
  requireRegister: false,
  tokenCost: 0,
  cooldown: 5,

  async execute(ctx) {
    const inviteMessage = ctx.quoted?.message?.groupInviteMessage;

    if (!ctx.argText && inviteMessage) {
      let jid;
      try {
        jid = await ctx.sock.groupAcceptInviteV4(ctx.quoted.key, inviteMessage);
      } catch (error) {
        const handled = alreadyJoinedReply(ctx, error, inviteMessage.subject, inviteMessage.groupJid);
        if (handled) return handled;
        throw error;
      }
      return ctx.reply(`✅ Berhasil gabung ke grup *${inviteMessage.subject || 'WhatsApp'}*.\n🆔 ${jid || inviteMessage.groupJid || '-'}`);
    }

    const code = extractInviteCode(ctx.argText);
    if (!code) {
      throw new UserError(
        `Kirim link/kode undangan, atau balas pesan undangan grup dengan command ini.\n` +
        `Contoh: ${ctx.config.prefix}joingrup https://chat.whatsapp.com/ABCD1234`
      );
    }

    let subject = 'WhatsApp';
    let knownJid = null;
    try {
      const info = await ctx.sock.groupGetInviteInfo(code);
      if (info?.subject) subject = info.subject;
      if (info?.id) knownJid = info.id;
    } catch {
      // Informasi grup tidak wajib; lanjut mencoba gabung.
    }

    let jid;
    try {
      jid = await ctx.sock.groupAcceptInvite(code);
    } catch (error) {
      const handled = alreadyJoinedReply(ctx, error, subject, knownJid);
      if (handled) return handled;

      const message = String(error?.message || '');
      if (/invalid|expired|revoked|deleted|not found|404|unavailable|invite|code/i.test(message)) {
        throw new UserError('Link/kode undangan tidak valid atau sudah kedaluwarsa.');
      }
      throw new UserError(`Gagal gabung ke grup: ${message || 'terjadi kesalahan'}`, { cause: error });
    }

    if (!jid) {
      // Beberapa versi WhatsApp mengembalikan jid kosong jika bot sudah menjadi anggota.
      return ctx.reply(`✅ Bot sudah menjadi anggota grup *${subject}*.\n🆔 ${knownJid || '-'}`);
    }
    return ctx.reply(`✅ Berhasil gabung ke grup *${subject}*.\n🆔 ${jid}`);
  }
};

function alreadyJoinedReply(ctx, error, subject, jid) {
  const message = String(error?.message || '');
  if (!/already[- ]?exists|already a member|participant already|sudah.*anggota/i.test(message)) {
    return null;
  }
  return ctx.reply(`✅ Bot sudah menjadi anggota grup *${subject || 'WhatsApp'}*.\n🆔 ${jid || '-'}`);
}

export function extractInviteCode(text) {
  const value = String(text || '').trim();
  if (!value) return null;

  const fromUrl = /(?:https?:\/\/)?(?:www\.)?chat\.whatsapp\.com\/(?:invite\/)?([\w-]+)/i.exec(value);
  if (fromUrl) return fromUrl[1];

  const bare = /^[\w-]+$/.exec(value);
  return bare ? value : null;
}
