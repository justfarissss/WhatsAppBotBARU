import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prepareWAMessageMedia, proto } from '@whiskeysockets/baileys';
import { AUDIO_MIME, installSoundStickerEncoder, sendSoundSticker } from '../src/services/soundSticker.js';
import { MessageStore } from '../src/core/messageStore.js';
import { readFields, silentLogger } from './helpers.js';

const FAKE_WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 '), Buffer.alloc(120, 7)]);
const FAKE_OGG = Buffer.concat([Buffer.from('OggS'), Buffer.alloc(200, 3)]);

const fakeUpload = async () => ({
  mediaUrl: 'https://mmg.whatsapp.net/o1/v/t24/f2/m/test',
  directPath: '/v/t24/f2/m/test'
});

function fakeApp(captured) {
  return {
    baileysLogger: silentLogger,
    messages: new MessageStore(),
    sock: {
      waUploadToServer: fakeUpload,
      // Meniru jalur Baileys: pesan sticker disiapkan lalu di-encode dengan proto.Message.encode.
      async sendMessage(jid, content) {
        const prepared = await prepareWAMessageMedia(
          { sticker: content.sticker, isAnimated: content.isAnimated },
          { upload: fakeUpload, logger: silentLogger }
        );
        captured.push({ jid, bytes: proto.Message.encode(prepared).finish(), prepared });
        return { key: { id: `TEST-${captured.length}` }, message: prepared };
      }
    }
  };
}

test('pesan biasa tetap ter-encode normal setelah hook dipasang', () => {
  installSoundStickerEncoder();
  const bytes = proto.Message.encode({ conversation: 'halo dunia' }).finish();
  const decoded = proto.Message.decode(bytes);
  assert.equal(decoded.conversation, 'halo dunia');
});

test('sound sticker: field 134 > 1 > 26 berisi sticker dan audio Opus', async () => {
  const captured = [];
  await sendSoundSticker(fakeApp(captured), '628111@s.whatsapp.net', {
    webp: FAKE_WEBP,
    isAnimated: false,
    audio: FAKE_OGG,
    seconds: 3
  });

  assert.equal(captured.length, 1);
  const top = readFields(captured[0].bytes);

  assert.equal(top.some((field) => field.field === 26), false, 'stickerMessage asli harus dihapus dari level atas');

  const wrapper = top.find((field) => field.field === 134);
  assert.ok(wrapper, 'field 134 harus ada');

  const inner = readFields(readFields(wrapper.value).find((field) => field.field === 1).value);
  const stickerBytes = inner.find((field) => field.field === 26).value;
  const stickerFields = readFields(stickerBytes);

  const zeroField = stickerFields.find((field) => field.field === 24);
  assert.equal(zeroField?.value, 0, 'field 24 harus bernilai 0');

  const audioBytes = stickerFields.find((field) => field.field === 26).value;
  const audio = proto.Message.AudioMessage.decode(audioBytes);
  assert.equal(audio.mimetype, AUDIO_MIME);
  assert.equal(audio.ptt, false);
  assert.equal(audio.seconds, 3);
  assert.ok(audio.fileSha256?.length > 0, 'audio harus punya hash file');
  assert.ok(audio.directPath, 'audio harus punya directPath dari upload');

  const sticker = proto.Message.StickerMessage.decode(stickerBytes);
  assert.equal(sticker.mimetype, 'image/webp');
  assert.ok(sticker.fileSha256?.length > 0);
});

test('setelah pengiriman selesai, sticker yang sama tidak lagi membawa audio', async () => {
  const captured = [];
  const app = fakeApp(captured);
  await sendSoundSticker(app, 'jid@s.whatsapp.net', { webp: FAKE_WEBP, isAnimated: false, audio: FAKE_OGG, seconds: 2 });

  const plain = await prepareWAMessageMedia({ sticker: FAKE_WEBP }, { upload: fakeUpload, logger: silentLogger });
  const bytes = proto.Message.encode(plain).finish();
  const top = readFields(bytes);
  assert.equal(top.some((field) => field.field === 134), false);
  assert.equal(top.some((field) => field.field === 26), true);
});
