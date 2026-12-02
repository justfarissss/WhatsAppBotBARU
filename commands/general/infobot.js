import { CATEGORY_TITLES } from '../../src/utils/presentation.js';

function vcard(name, number) {
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:;${name};;;`,
    `FN:${name}`,
    `TEL;TYPE=CELL:+${number}`,
    'END:VCARD'
  ].join('\n');
}

export default {
  name: 'infobot',
  aliases: ['botinfo', 'about', 'tentangbot'],
  description: 'Info bot CLOVE SYSTEM tanpa IP',
  tokenCost: 0,
  cooldown: 3,

  async execute(ctx) {
    const owner = ctx.config.ownerContact;
    const categories = [...new Set(ctx.registry.all()
      .filter((command) => ctx.isOwner || command.category !== 'owner')
      .map((command) => command.category))];
    const uptime = Math.max(0, Math.floor((Date.now() - ctx.app.startedAt) / 1000));
    const h = Math.floor(uptime / 3600);
    const m = Math.floor((uptime % 3600) / 60);
    const s = uptime % 60;

    const text = [
      '🦋 ━━━ ⦗ 𝐂𝐋𝐎𝐕𝐄 𝐒𝐘𝐒𝐓𝐄𝐌 ⦘ ━━━ 🦋',
      '_"Death is just a concept, right?"_',
      '',
      '✧ Bot      : CLOVE BOT',
      `✧ Prefix   : ${ctx.config.prefix}`,
      `✧ Command  : ${ctx.registry.all().length}`,
      `✧ Uptime   : ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`,
      `✧ Owner    : ${owner.number}`,
      '',
      '✧ Kategori:',
      ...categories.map((category) => `   • ${CATEGORY_TITLES[category] || category.toUpperCase()}`),
      '',
      'Kontak owner dikirim terpisah.'
    ].join('\n');

    await ctx.reply(text);
    try {
      await ctx.sock.sendMessage(ctx.jid, {
        contacts: {
          displayName: owner.name,
          contacts: [{ displayName: owner.name, vcard: vcard(owner.name, owner.number) }]
        }
      });
    } catch {
      // abaikan kalau pengiriman kontak gagal
    }
  }
};
