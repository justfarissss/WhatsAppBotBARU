export default {
  name: 'reload',
  aliases: ['muatulang'],
  description: 'Muat ulang semua file command tanpa restart bot',
  ownerOnly: true,
  cooldown: 5,

  async execute(ctx) {
    const commands = await ctx.registry.load();
    const failed = ctx.registry.errors.length;
    const note = failed ? `, ${failed} gagal (cek log)` : '';
    return ctx.reply(`♻️ Command dimuat ulang: ${commands.length} command${note}.`);
  }
};
