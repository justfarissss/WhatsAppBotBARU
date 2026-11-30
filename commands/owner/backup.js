export default {
  name: 'backup',
  aliases: ['simpan'],
  description: 'Simpan database sekarang ke backend (Firebase atau file lokal)',
  ownerOnly: true,
  cooldown: 10,

  async execute(ctx) {
    const saved = await ctx.repo.flush();
    return ctx.reply(
      `💾 Backup selesai.\n` +
      `👥 Total user: ${ctx.repo.all().length}\n` +
      `📝 Baru disimpan: ${saved} user\n` +
      `🗄️ Database: ${ctx.repo.backend.name}`
    );
  }
};
