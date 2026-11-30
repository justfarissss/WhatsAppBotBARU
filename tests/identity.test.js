import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findParticipant, isAdminParticipant, resolveSender } from '../src/core/identity.js';

const noMapping = { signalRepository: { lidMapping: { getPNForLID: async () => null } } };
const withMapping = {
  signalRepository: {
    lidMapping: { getPNForLID: async (lid) => (lid === '555@lid' ? '6281@s.whatsapp.net' : null) }
  }
};

test('pengirim di grup memakai nomor (PN) walau key utama berupa LID', async () => {
  const sender = await resolveSender(noMapping, {
    key: { remoteJid: '1203@g.us', participant: '555:4@lid', participantAlt: '6281:9@s.whatsapp.net' }
  });
  assert.equal(sender.userId, '6281');
  assert.equal(sender.pnJid, '6281@s.whatsapp.net');
  assert.equal(sender.lidJid, '555@lid');
});

test('pengirim LID tanpa alamat PN memakai pemetaan LID dari Baileys', async () => {
  const mapped = await resolveSender(withMapping, { key: { remoteJid: '555@lid' } });
  assert.equal(mapped.userId, '6281');

  const unknown = await resolveSender(noMapping, { key: { remoteJid: '777@lid' } });
  assert.equal(unknown.userId, 'lid777');
  assert.equal(unknown.pnJid, null);
});

test('pesan dari bot sendiri dikenali sebagai isMe', async () => {
  const sock = { user: { id: '6280000000000:5@s.whatsapp.net', lid: '99:2@lid' } };
  const me = await resolveSender(sock, { key: { remoteJid: '6283@s.whatsapp.net', fromMe: true } });
  assert.equal(me.isMe, true);
  assert.equal(me.userId, '6280000000000');
  assert.equal(me.lidJid, '99@lid');
});

test('findParticipant mencocokkan LID dengan nomor PN dan mengenali admin', () => {
  const participants = [
    { id: '555@lid', phoneNumber: '6281@s.whatsapp.net', admin: 'admin' },
    { id: '6283@s.whatsapp.net', admin: null }
  ];
  const admin = findParticipant(participants, { pnJid: '6281@s.whatsapp.net', lidJid: null });
  assert.ok(admin);
  assert.equal(isAdminParticipant(admin), true);

  const member = findParticipant(participants, { pnJid: '6283@s.whatsapp.net', lidJid: null });
  assert.equal(isAdminParticipant(member), false);

  assert.equal(findParticipant(participants, { pnJid: '6289@s.whatsapp.net', lidJid: null }), undefined);
});
