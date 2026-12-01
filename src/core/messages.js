import { getContentType, normalizeMessageContent } from '@whiskeysockets/baileys';

export function unwrapMessage(message) {
  return message ? normalizeMessageContent(message) : undefined;
}

export function getText(message) {
  const content = unwrapMessage(message);
  if (!content) return '';
  return (
    content.conversation ||
    content.extendedTextMessage?.text ||
    content.imageMessage?.caption ||
    content.videoMessage?.caption ||
    content.documentMessage?.caption ||
    content.buttonsResponseMessage?.selectedButtonId ||
    content.listResponseMessage?.singleSelectReply?.selectedRowId ||
    ''
  );
}

export function getContextInfo(message) {
  const content = unwrapMessage(message);
  if (!content) return undefined;
  const type = getContentType(content);
  return type ? content[type]?.contextInfo : undefined;
}

export function getQuoted(msg) {
  const info = getContextInfo(msg.message);
  if (!info?.quotedMessage) return null;
  return {
    key: { remoteJid: msg.key.remoteJid, id: info.stanzaId, participant: info.participant, fromMe: false },
    message: info.quotedMessage,
    participant: info.participant || null
  };
}

export function getMentionedJids(msg) {
  return getContextInfo(msg.message)?.mentionedJid || [];
}

export function describeMedia(message) {
  const content = unwrapMessage(message);
  if (!content) return null;

  if (content.imageMessage) return { kind: 'image', animated: false };

  if (content.videoMessage) {
    const video = content.videoMessage;
    return {
      kind: 'video',
      animated: true,
      gif: Boolean(video.gifPlayback),
      seconds: Number(video.seconds) || 0,
      fileLength: Number(video.fileLength) || 0
    };
  }

  if (content.stickerMessage) {
    const sticker = content.stickerMessage;
    return {
      kind: 'sticker',
      animated: Boolean(sticker.isAnimated),
      lottie: Boolean(sticker.isLottie),
      fileLength: Number(sticker.fileLength) || 0
    };
  }

  if (content.audioMessage) {
    const audio = content.audioMessage;
    return {
      kind: 'audio',
      ptt: Boolean(audio.ptt),
      seconds: Number(audio.seconds) || 0,
      fileLength: Number(audio.fileLength) || 0
    };
  }

  const doc = content.documentMessage;
  const mime = doc?.mimetype || '';
  if (mime === 'image/gif') return { kind: 'video', animated: true, gif: true };
  if (mime.startsWith('image/')) return { kind: 'image', animated: false };
  if (mime.startsWith('video/')) return { kind: 'video', animated: true, gif: false };
  if (mime.startsWith('audio/')) return { kind: 'audio', ptt: false };

  return null;
}
