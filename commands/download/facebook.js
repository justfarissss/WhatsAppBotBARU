import { socialDownload } from './_social.js';

export default {
  name: 'facebook',
  aliases: ['fb', 'fbvideo'],
  description: 'Download video/foto Facebook dari link',
  usage: '<link facebook>',
  tokenCost: 1,
  cooldown: 15,

  execute(ctx) {
    return socialDownload(ctx, 'Facebook', 'facebook https://www.facebook.com/...');
  }
};
