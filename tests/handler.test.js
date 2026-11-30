import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { config as baseConfig } from '../src/config.js';
import { createApp } from '../src/app.js';
import { handleMessage } from '../src/core/handler.js';
import { silentLogger } from './helpers.js';

const OWNER = '6281111111111';
const ADMIN = '6282222222222';
const MEMBER = '6283333333333';
const BOT = '6280000000000';
const GROUP = '120363000000000001@g.us';
const dm = (number) => `${number}@s.whatsapp.net`;

function makeGroup({ botIsAdmin }) {
  return {
    id: GROUP,
    subject: 'Grup Uji',
    desc: 'Deskripsi uji',
    owner: dm(ADMIN),
    announce: false,
    creation: 1700000000,
    participants: [
      { id: dm(ADMIN), admin: 'admin' },
      { id: dm(MEMBER), admin: null },
      { id: dm(OWNER), admin: null },
      { id: dm(BOT), admin: botIsAdmin ? 'admin' : null }
    ]
  };
}

async function setup(t, { botIsAdmin = true } = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'kmtest-handler-'));
  t.after(() => rm(dir, { recursive: true, force: true }));

  const config = {
    ...baseConfig,
    ownerNumbers: [OWNER],
    db: { ...baseConfig.db, driver: 'local', localFile: path.join(dir, 'users.json') }
  };
  const app = await createApp({ config, logger: silentLogger, autoFlush: false });
  t.after(() => app.repo.stop());

  const state = { sent: [], updates: [], groupMeta: makeGroup({ botIsAdmin }) };
  app.sock = {
    user: { id: `${BOT}:5@s.whatsapp.net` },
    async sendMessage(jid, content, options) {
      state.sent.push({ jid, content, options });
      return { key: { id: `OUT${state.sent.length}` }, message: content };
    },
    async groupMetadata() {
      return state.groupMeta;
    },
    async groupParticipantsUpdate(jid, ids, action) {
      state.updates.push({ jid, ids, action });
      return ids.map((id) => ({ status: '200', jid: id }));
    },
    async groupSettingUpdate(jid, setting) {
      state.updates.push({ jid, setting });
    },
    async updateMediaMessage(message) {
      return message;
    },
    signalRepository: { lidMapping: { getPNForLID: async () => null } }
  };

  let counter = 0;
  const send = async (number, text, { group = false, mentions = [], fromMe = false, id } = {}) => {
    counter += 1;
    const remoteJid = group ? GROUP : dm(number);
    const msg = {
      key: {
        remoteJid,
        fromMe,
        id: id || `IN${counter}`,
        participant: group ? dm(number) : undefined
      },
      message: mentions.length
        ? { extendedTextMessage: { text, contextInfo: { mentionedJid: mentions } } }
        : { conversation: text },
      pushName: `User ${number}`,
      messageTimestamp: Math.floor(Date.now() / 1000)
    };
    await handleMessage(app, msg);
    return msg;
  };

  const lastText = () => state.sent.at(-1)?.content?.text || '';
  return { app, state, send, lastText };
}

test('user belum terdaftar ditolak untuk command berbayar', async (t) => {
  const { app, send, lastText } = await setup(t);
  await send(MEMBER, '.slot');
  assert.match(lastText(), /belum terdaftar/);
  assert.equal(app.repo.all().length, 0);
});

test('daftar memberi 50 token, dan setiap command memotong 1 token', async (t) => {
  const { app, send, lastText } = await setup(t);

  await send(MEMBER, '.daftar');
  assert.match(lastText(), /Pendaftaran berhasil/);
  assert.equal(app.repo.get(MEMBER).tokens, 50);
  assert.equal(app.repo.get(MEMBER).number, MEMBER);

  await send(MEMBER, '.profil');
  assert.equal(app.repo.get(MEMBER).tokens, 49);
  assert.match(lastText(), /Token: 49/);
});

test('daily gratis, token dan uang bertambah, dan hanya bisa sekali per 24 jam', async (t) => {
  const { app, send, lastText } = await setup(t);
  await send(MEMBER, '.daftar');

  await send(MEMBER, '.daily');
  const user = app.repo.get(MEMBER);
  assert.equal(user.tokens, 60);
  assert.equal(user.money, baseConfig.economy.dailyMoney);
  assert.match(lastText(), /DAILY CLAIM/);

  app.cooldowns.clear(`daily:${MEMBER}`);
  await send(MEMBER, '.daily');
  assert.match(lastText(), /sudah claim daily/);
  assert.equal(app.repo.get(MEMBER).tokens, 60);
});

test('cooldown per command mencegah pemakaian beruntun', async (t) => {
  const { app, send, lastText } = await setup(t);
  await send(MEMBER, '.daftar');

  await send(MEMBER, '.slot');
  const afterFirst = app.repo.get(MEMBER).tokens;
  assert.equal(afterFirst, 49);
  assert.match(lastText(), /SLOT MACHINE/);

  await send(MEMBER, '.slot');
  assert.match(lastText(), /Tunggu \d+ detik/);
  assert.equal(app.repo.get(MEMBER).tokens, afterFirst, 'command yang kena cooldown tidak boleh memotong token');
});

test('token habis menghentikan command berbayar', async (t) => {
  const { app, send, lastText } = await setup(t);
  await send(MEMBER, '.daftar');
  app.repo.get(MEMBER).tokens = 0;

  await send(MEMBER, '.coinflip kepala');
  assert.match(lastText(), /Token kamu habis/);
  assert.match(lastText(), /\.daily/);
});

test('error pemakaian mengembalikan token dan tidak mengunci cooldown', async (t) => {
  const { app, send, lastText } = await setup(t);
  await send(MEMBER, '.daftar');
  const before = app.repo.get(MEMBER).tokens;

  await send(MEMBER, '.coinflip');
  assert.match(lastText(), /Pilih \*kepala\* atau \*ekor\*/);
  assert.equal(app.repo.get(MEMBER).tokens, before, 'token harus dikembalikan');

  await send(MEMBER, '.coinflip ekor');
  assert.doesNotMatch(lastText(), /Tunggu/, 'cooldown harus sudah dibatalkan oleh error');
  assert.match(lastText(), /COIN FLIP/);
});

test('stickeraudio tanpa media memberi tahu cara pakai dan mengembalikan token', async (t) => {
  const { app, send, lastText } = await setup(t);
  await send(MEMBER, '.daftar');
  const before = app.repo.get(MEMBER).tokens;

  await send(MEMBER, '.stickeraudio');
  assert.match(lastText(), /Kirim atau balas gambar, video, atau sticker/);
  assert.equal(app.repo.get(MEMBER).tokens, before);
});

test('command admin grup: member ditolak, admin boleh hidetag ke semua anggota', async (t) => {
  const { app, state, send, lastText } = await setup(t);
  await send(MEMBER, '.daftar', { group: true });
  await send(ADMIN, '.daftar', { group: true });

  await send(MEMBER, '.hidetag halo semua', { group: true });
  assert.match(lastText(), /hanya untuk admin grup/);

  await send(ADMIN, '.hidetag halo semua', { group: true });
  const hidetag = state.sent.at(-1);
  assert.equal(hidetag.jid, GROUP);
  assert.equal(hidetag.content.text, 'halo semua');
  assert.equal(hidetag.content.mentions.length, 4);
});

test('infogrup dan tagall membaca metadata grup yang benar', async (t) => {
  const { state, send, lastText } = await setup(t);
  await send(MEMBER, '.daftar', { group: true });

  await send(MEMBER, '.infogrup', { group: true });
  assert.match(lastText(), /INFO GRUP/);
  assert.match(lastText(), /Nama: Grup Uji/);
  assert.match(lastText(), /Anggota: 4/);

  await send(ADMIN, '.daftar', { group: true });
  await send(ADMIN, '.tagall', { group: true });
  assert.match(lastText(), /TAG ALL/);
  assert.equal(state.sent.at(-1).content.mentions.length, 4);
});

test('aksi grup butuh bot menjadi admin', async (t) => {
  const { app, state, send, lastText } = await setup(t, { botIsAdmin: false });
  await send(ADMIN, '.daftar', { group: true });

  await send(ADMIN, '.kick', { group: true, mentions: [dm(MEMBER)] });
  assert.match(lastText(), /Jadikan bot sebagai admin grup dulu/);
  assert.equal(state.updates.length, 0);
});

test('admin bisa mengeluarkan anggota lewat mention', async (t) => {
  const { app, state, send, lastText } = await setup(t);
  await send(ADMIN, '.daftar', { group: true });
  await send(MEMBER, '.daftar', { group: true });

  await send(ADMIN, '.kick @member', { group: true, mentions: [dm(MEMBER)] });
  assert.deepEqual(state.updates.at(-1), { jid: GROUP, ids: [dm(MEMBER)], action: 'remove' });
  assert.match(lastText(), /1 anggota dikeluarkan/);
});

test('owner-only: user biasa ditolak, owner bisa menambah token', async (t) => {
  const { app, send, lastText } = await setup(t);
  await send(MEMBER, '.daftar');
  await send(OWNER, '.daftar');

  await send(MEMBER, '.addtoken 5', { mentions: [dm(MEMBER)] });
  assert.match(lastText(), /khusus owner bot/);

  await send(OWNER, '.addtoken @member 5', { mentions: [dm(MEMBER)] });
  assert.match(lastText(), /\+5 token/);
  assert.equal(app.repo.get(MEMBER).tokens, 55);
});

test('joingrup khusus owner dan memakai kode undangan', async (t) => {
  const { app, state, send, lastText } = await setup(t);
  state.joined = null;
  app.sock.groupGetInviteInfo = async () => ({ subject: 'Grup Baru' });
  app.sock.groupAcceptInvite = async (code) => {
    state.joined = code;
    return '120363999999999999@g.us';
  };

  await send(MEMBER, '.joingrup https://chat.whatsapp.com/INVITE123');
  assert.match(lastText(), /khusus owner bot/);
  assert.equal(state.joined, null);

  await send(OWNER, '.joingrup https://chat.whatsapp.com/INVITE123');
  assert.equal(state.joined, 'INVITE123');
  assert.match(lastText(), /Berhasil gabung ke grup/);
  assert.match(lastText(), /Grup Baru/);

  app.sock.groupAcceptInvite = async () => {
    throw new Error('already-exists');
  };
  app.cooldowns.clear(`joingrup:${OWNER}`);
  await send(OWNER, '.joingrup https://chat.whatsapp.com/INVITE123');
  assert.match(lastText(), /sudah menjadi anggota grup/);
  assert.match(lastText(), /Grup Baru/);
});

test('XP bertambah saat chat di grup, dengan cooldown', async (t) => {
  const { app, send } = await setup(t);
  await send(MEMBER, '.daftar', { group: true });
  const before = app.repo.get(MEMBER).xp;

  await send(MEMBER, 'halo semua', { group: true });
  const afterFirst = app.repo.get(MEMBER).xp;
  assert.ok(afterFirst >= before + 5 && afterFirst <= before + 15, `xp: ${afterFirst}`);

  await send(MEMBER, 'halo lagi', { group: true });
  assert.equal(app.repo.get(MEMBER).xp, afterFirst, 'XP tidak boleh bertambah di dalam cooldown');
});

test('chat privat dengan command tidak dikenal dijawab, di grup diam', async (t) => {
  const { state, send, lastText } = await setup(t);
  await send(MEMBER, '.ngaco');
  assert.match(lastText(), /tidak dikenal/);

  const countBefore = state.sent.length;
  await send(MEMBER, '.ngaco', { group: true });
  assert.equal(state.sent.length, countBefore);
});

test('pesan yang dikirim bot sendiri tidak diproses ulang', async (t) => {
  const { app, state, send } = await setup(t);
  await send(MEMBER, '.daftar');
  app.messages.remember({ key: { id: 'BOTREPLY' }, message: { conversation: 'x' } });

  const countBefore = state.sent.length;
  await send(MEMBER, '.ping', { fromMe: true, id: 'BOTREPLY' });
  assert.equal(state.sent.length, countBefore);
});
