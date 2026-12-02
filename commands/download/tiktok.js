import { socialDownload } from './_social.js';

export default {
  name: 'tiktok',
  aliases: ['tt', 'tiktokvideo'],
  description: 'Download video TikTok dari link',
  usage: '<link tiktok>',
  tokenCost: 1,
  cooldown: 15,

  execute(ctx) {
    return socialDownload(ctx, 'TikTok', 'tiktok https://www.tiktok.com/...');
  }
};
