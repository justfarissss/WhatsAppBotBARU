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
    games: { ...baseConfig.games, slotSpinDelayMs: 0 },
    security: { ...baseConfig.security, globalCommandCooldownMs: 0 },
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
  await send(MEMBER, '.coinflip 1000', { group: true });
  assert.match(lastText(), /belum terdaftar/);
  assert.equal(app.repo.all().length, 0);
});

test('daftar memberi 50 token; command info gratis, game/sticker/download memotong 1 token', async (t) => {
  const { app, send, lastText } = await setup(t);

  await send(MEMBER, '.daftar');
  assert.match(lastText(), /Pendaftaran berhasil/);
  assert.equal(app.repo.get(MEMBER).tokens, 50);
  assert.equal(app.repo.get(MEMBER).number, MEMBER);

  await send(MEMBER, '.menu');
  assert.match(lastText(), /M U L A I/);
  assert.equal(app.repo.get(MEMBER).tokens, 50);

  await send(MEMBER, '.profil');
  assert.equal(app.repo.get(MEMBER).tokens, 50);
  assert.match(lastText(), /Token   : 50/);

  app.economy.addMoney(app.repo.get(MEMBER), 50000);
  await send(MEMBER, '.coinflip 1000', { group: true });
  assert.equal(app.repo.get(MEMBER).tokens, 49);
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

test('daily tidak menampilkan undefined walau config lama belum punya cooldown', async (t) => {
  const { app, send, lastText } = await setup(t);
  delete app.config.economy.dailyCooldownMs;

  await send(MEMBER, '.daftar');
  await send(MEMBER, '.daily');

  assert.doesNotMatch(lastText(), /undefined/);
  assert.match(lastText(), /Bisa klaim lagi setelah 24 jam/);
});

test('cooldown per command mencegah pemakaian beruntun dan spam balasan', async (t) => {
  const { app, state, send, lastText } = await setup(t);
  await send(MEMBER, '.daftar');
  app.economy.addMoney(app.repo.get(MEMBER), 50000);

  await send(MEMBER, '.coinflip 1000', { group: true });
  const afterFirst = app.repo.get(MEMBER).tokens;
  assert.equal(afterFirst, 49);
  assert.match(lastText(), /COIN FLIP/);

  // Percobaan pertama saat masih cooldown: dapat satu pesan penjelasan.
  await send(MEMBER, '.coinflip 1000', { group: true });
  assert.match(lastText(), /Tunggu \d+ detik/);
  assert.match(lastText(), /hanya dikirim sekali/);
  const countAfterNotice = state.sent.length;
  assert.equal(app.repo.get(MEMBER).tokens, afterFirst, 'command yang kena cooldown tidak boleh memotong token');

  // Percobaan berikutnya dalam masa cooldown yang sama: bot diam (tidak mengirim balasan).
  await send(MEMBER, '.coinflip 1000', { group: true });
  await send(MEMBER, '.coinflip 1000', { group: true });
  assert.equal(state.sent.length, countAfterNotice, 'balasan cooldown tidak boleh dikirim berulang');
  assert.equal(app.repo.get(MEMBER).tokens, afterFirst);

  // Setelah cooldown diakhiri, command bisa dipakai lagi dan pengingat direset.
  app.cooldowns.clear(`coinflip:${MEMBER}`);
  await send(MEMBER, '.coinflip 1000', { group: true });
  assert.match(lastText(), /COIN FLIP/);
  await send(MEMBER, '.coinflip 1000', { group: true });
  assert.match(lastText(), /hanya dikirim sekali/);
});

test('global cooldown 5 detik berlaku lintas command, owner bebas', async (t) => {
  const { app, state, send, lastText } = await setup(t);
  app.config.security.globalCommandCooldownMs = 5000;

  await send(MEMBER, '.daftar');
  app.cooldowns.clear(`global:${MEMBER}`);

  await send(MEMBER, '.profil');
  assert.match(lastText(), /Token   : 50/);

  await send(MEMBER, '.menu');
  assert.match(lastText(), /Tunggu \d+ detik lagi sebelum mengirim command lain/);

  const countAfterNotice = state.sent.length;
  await send(MEMBER, '.ping');
  assert.equal(state.sent.length, countAfterNotice, 'spam lanjutan harus dibalas diam');

  await send(OWNER, '.daftar');
  await send(OWNER, '.ping');
  assert.match(lastText(), /Pong/);
  await send(OWNER, '.menu');
  assert.match(lastText(), /D A F T A R/);
});

test('token habis menghentikan command berbayar', async (t) => {
  const { app, send, lastText } = await setup(t);
  await send(MEMBER, '.daftar');
  app.repo.get(MEMBER).tokens = 0;

  await send(MEMBER, '.coinflip 1000', { group: true });
  assert.match(lastText(), /Token kamu habis/);
  assert.match(lastText(), /\.daily/);
});

test('error pemakaian mengembalikan token dan tidak mengunci cooldown', async (t) => {
  const { app, send, lastText } = await setup(t);
  await send(MEMBER, '.daftar');
  app.economy.addMoney(app.repo.get(MEMBER), 50000);
  const before = app.repo.get(MEMBER).tokens;

  await send(MEMBER, '.slot', { group: true });
  assert.match(lastText(), /Taruhan wajib/);
  assert.equal(app.repo.get(MEMBER).tokens, before, 'token harus dikembalikan');

  await send(MEMBER, '.coinflip 1000', { group: true });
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
  assert.match(hidetag.content.text, /halo semua/);
  assert.match(hidetag.content.text, /@all/);
  assert.equal(hidetag.content.mentionAll, true);

  // Owner yang bukan admin grup juga tidak boleh memakai command admin grup.
  await send(OWNER, '.daftar', { group: true });
  await send(OWNER, '.hidetag halo semua', { group: true });
  assert.match(lastText(), /hanya untuk admin grup/);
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
  const tagall = state.sent.at(-1).content;
  assert.equal(tagall.mentionAll, true);
  assert.match(tagall.text, /@all/);
  assert.match(tagall.text, /1\./);
  assert.match(tagall.text, /4\./);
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

test('menu user biasa menyembunyikan command khusus owner', async (t) => {
  const { send, lastText } = await setup(t);
  await send(MEMBER, '.daftar');
  await send(MEMBER, '.menu');
  assert.match(lastText(), /M U L A I/);
  assert.match(lastText(), /D A F T A R/);
  assert.match(lastText(), /gamesmenu/);
  assert.doesNotMatch(lastText(), /ownermenu|serverinfo|MENU OWNER/);
});

test('coinflip otomatis: user cukup Input taruhan tanpa memilih sisi', async (t) => {
  const { app, send, lastText } = await setup(t);
  await send(MEMBER, '.daftar');
  app.economy.addMoney(app.repo.get(MEMBER), 50000);

  await send(MEMBER, '.cf 1000', { group: true });
  assert.match(lastText(), /COIN FLIP/);
  assert.match(lastText(), /Koin berputar\.\.\. hasil: \*kepala\*|\*ekor\*/);
  assert.doesNotMatch(lastText(), /Pilih \*kepala\*/);
});

test('give transfer uang via tag dan profil bisa melihat user lain', async (t) => {
  const { app, send, lastText } = await setup(t);
  await send(MEMBER, '.daftar');
  await send(ADMIN, '.daftar');
  app.economy.addMoney(app.repo.get(MEMBER), 10000);

  await send(MEMBER, '.give @admin 3000', { mentions: [dm(ADMIN)] });
  assert.match(lastText(), /TRANSFER UANG/);
  assert.equal(app.repo.get(MEMBER).money, 7000);
  assert.equal(app.repo.get(ADMIN).money, 3000);

  await send(MEMBER, '.profil @admin', { mentions: [dm(ADMIN)] });
  assert.match(lastText(), /Nomor   : 6282222222222/);
});

test('give menolak transfer ke diri sendiri', async (t) => {
  const { app, send, lastText } = await setup(t);
  await send(MEMBER, '.daftar');
  app.economy.addMoney(app.repo.get(MEMBER), 10000);

  await send(MEMBER, '.give @member 1000', { mentions: [dm(MEMBER)] });
  assert.match(lastText(), /Tidak bisa transfer ke diri sendiri/);
  assert.equal(app.repo.get(MEMBER).money, 10000);
});

test('ping menampilkan latensi dalam ms', async (t) => {
  const { send, lastText } = await setup(t);
  await send(MEMBER, '.daftar');
  await send(MEMBER, '.ping');
  assert.match(lastText(), /Latensi: \d+ ms/);
  assert.match(lastText(), /Waktu proses: [\d.]+ ms/);
});

test('serverinfo hanya untuk owner', async (t) => {
  const { send, lastText } = await setup(t);
  await send(MEMBER, '.serverinfo');
  assert.match(lastText(), /khusus owner bot/);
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

test('spam di grup tidak mendapat XP; DM tidak pernah mendapat XP', async (t) => {
  const { app, send } = await setup(t);
  await send(MEMBER, '.daftar', { group: true });
  const user = app.repo.get(MEMBER);

  for (let index = 0; index < 5; index += 1) {
    user.lastXpAt = 0; // isolasi dari cooldown XP, yang diuji terpisah
    await send(MEMBER, `pesan ${index}`, { group: true });
  }
  const beforeSpam = user.xp;

  user.lastXpAt = 0;
  await send(MEMBER, 'spam terakhir', { group: true });
  assert.equal(user.xp, beforeSpam, 'user yang spam tidak boleh mendapat XP');

  await send(MEMBER, '.daftar');
  const dmUser = app.repo.get(MEMBER);
  for (let index = 0; index < 5; index += 1) {
    dmUser.lastXpAt = 0;
    await send(MEMBER, `dm ${index}`);
  }
  assert.equal(dmUser.xp, beforeSpam, 'DM tidak boleh menambah XP');
});

test('chat privat dengan command tidak dikenal dijawab, di grup diam', async (t) => {
  const { state, send, lastText } = await setup(t);
  await send(MEMBER, '.ngaco');
  assert.match(lastText(), /tidak dikenal/);

  const countBefore = state.sent.length;
  await send(MEMBER, '.ngaco', { group: true });
  assert.equal(state.sent.length, countBefore);
});

test('pesan dengan id sama tidak diproses dua kali', async (t) => {
  const { app, state, send } = await setup(t);
  await send(MEMBER, '.daftar');

  await send(MEMBER, '.ping', { id: 'DUPLICATE-1' });
  const countAfterFirst = state.sent.length;

  await send(MEMBER, '.ping', { id: 'DUPLICATE-1' });
  assert.equal(state.sent.length, countAfterFirst, 'event duplikat dengan id sama tidak boleh membalas lagi');
});

test('pesan yang dikirim bot sendiri tidak diproses ulang', async (t) => {
  const { app, state, send } = await setup(t);
  await send(MEMBER, '.daftar');
  app.messages.remember({ key: { id: 'BOTREPLY' }, message: { conversation: 'x' } });

  const countBefore = state.sent.length;
  await send(MEMBER, '.ping', { fromMe: true, id: 'BOTREPLY' });
  assert.equal(state.sent.length, countBefore);
});
