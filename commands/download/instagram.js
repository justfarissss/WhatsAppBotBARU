import { socialDownload } from './_social.js';

export default {
  name: 'instagram',
  aliases: ['ig', 'igvideo'],
  description: 'Download video/foto Instagram dari link',
  usage: '<link instagram>',
  tokenCost: 1,
  cooldown: 15,

  execute(ctx) {
    return socialDownload(ctx, 'Instagram', 'instagram https://www.instagram.com/...');
  }
};
