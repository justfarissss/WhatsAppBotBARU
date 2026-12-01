# KM Studio — WhatsApp Bot

Bot WhatsApp berbasis [Baileys](https://github.com/WhiskeySockets/Baileys) (JavaScript biasa, tanpa TypeScript).
Fitur utama: sticker biasa / GIF / crop / sticker suara, download MP3, game dengan uang, token untuk game/download/sticker (command lain gratis), daily claim, XP & level, achievement, admin grup, dan penyimpanan database (file lokal untuk testing, Firebase untuk produksi).

---

## Daftar isi

1. [Fitur](#fitur)
2. [Persiapan](#1-persiapan)
3. [Jalankan untuk testing](#2-jalankan-untuk-testing)
4. [Konfigurasi `.env`](#3-konfigurasi-env)
5. [Daftar command](#4-daftar-command)
6. [Aturan token, uang, dan game](#5-aturan-token-uang-dan-game)
7. [Menambah command baru](#6-menambah-command-baru)
8. [Database (local & Firebase)](#7-database)
9. [Sticker suara](#8-sticker-suara)
10. [Testing](#9-testing)
11. [Deploy ke Ubuntu dengan Docker](#10-deploy-ke-ubuntu-dengan-docker)
12. [Catatan penting](#11-catatan-penting)

---

## Fitur

- **Sticker**: gambar → sticker, video/GIF → sticker animasi, mode crop, sticker → gambar, dan **sticker suara** (sticker dengan audio seperti fitur WhatsApp terbaru, durasi penuh tanpa dipotong).
- **Download MP3**: kirim link YouTube (atau sumber lain yang didukung yt-dlp) atau judul lagu, bot mengirim audio MP3 langsung ke chat.
- **Akun**: `.daftar` (dapat 50 token), `.daily` untuk claim token & uang harian, profil dengan nama, nomor, level, XP, token, uang, dan achievement. Hanya game, download, dan sticker yang memotong 1 token; command lain gratis.
- **XP & level**: hanya didapat dari chat nyata di grup (DM tidak ada XP). User yang spam tidak mendapat XP sama sekali.
- **Game pakai uang (bet)**: semua game mengharuskan taruhan; uang dipotong dulu, kalau menang dibayar `taruhan × kelipatan`. Tersedia slot, coinflip, dadu, suit, roulette, blackjack, mines, dan lottery dengan tingkat kesulitan berbeda. Uang hasil menang bisa ditukar menjadi token.
- **Achievement**: "Hoki" didapat dari jackpot slot. Achievement lain bisa ditambahkan manual oleh owner.
- **Admin grup**: tagall, hidetag, kick, add, promote, demote, buka/tutup grup, ubah nama & deskripsi, link grup, reset link, dan info grup.
- **Owner**: tambah/kurangi token & uang, beri/hapus achievement, backup database, reload command tanpa restart, join grup via invite, dan cek spesifikasi server lengkap (`.serverinfo`).
- **Mode god**: nomor di `GOD_MODE_NUMBERS` (default `6285179700030`) memakai bot tanpa potong token, tanpa cooldown, tanpa registrasi, dan uang/token tampil unlimited (∞). Cocok untuk pemilik bot.
- **Cooldown** per command, dan hanya user terdaftar yang bisa memakai command.
- **Database**: file JSON lokal (untuk testing) atau Firebase Firestore (produksi / backup).

---

## 1. Persiapan

Yang dibutuhkan:

| Kebutuhan | Keterangan |
|---|---|
| Node.js 24.12+ | Direkomendasikan Node 24 LTS (firebase-admin butuh ≥24.12) |
| ffmpeg | Harus sudah ada di PATH. Harus punya libwebp dan libopus (build umum sudah punya) |
| yt-dlp | Untuk download MP3. Harus ada di PATH |
| Akun WhatsApp | Sebaiknya nomor khusus untuk bot |

**Windows (laptop untuk testing)**

```powershell
winget install Gyan.FFmpeg
winget install yt-dlp.yt-dlp
```

Lalu buka terminal baru agar PATH terbaca. Cek dengan `ffmpeg -version` dan `yt-dlp --version`.

**Ubuntu (server)**

```bash
sudo apt update && sudo apt install -y ffmpeg
sudo curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux -o /usr/local/bin/yt-dlp
sudo chmod a+rx /usr/local/bin/yt-dlp
```

Jika memakai Docker, ffmpeg dan yt-dlp sudah ikut di dalam image (lihat [bagian 10](#10-deploy-ke-ubuntu-dengan-docker)).

---

## 2. Jalankan untuk testing

```bash
npm install
cp .env.example .env          # Windows PowerShell: copy .env.example .env
```

Buka `.env`, lalu isi `OWNER_NUMBERS` dengan nomor kamu (format `62xxxxxxxxxx`).

```bash
node .
```

Pertama kali jalan, QR akan tampil di terminal. Scan dari WhatsApp di HP: **Perangkat tertaut → Tautkan perangkat**.

Setelah tersambung, coba di chat pribadi bot:

```
.menu
.daftar
.profil
.daily
.slot
```

> **Sesi login tersimpan di folder `auth/`.** Setelah scan QR sekali, silakan Ctrl+C lalu jalakan `node .` lagi — **tidak perlu scan QR ulang**. Bot sekarang menunggu semua proses tulis sesi selesai sebelum keluar, jadi aman walaupun Ctrl+C ditekan baru saja setelah scan.
>
> QR akan muncul lagi hanya jika: folder `auth/` dihapus, kredensial logout/`connectionReplaced`, atau kamu mengubah `AUTH_DIR` / nomor WhatsApp yang dipakai. **Jangan hapus folder `auth/`** kalau mau tetap login.
>
> Database testing disimpan di `data/users.json` (atau di Firestore jika `DB_DRIVER=firebase`).

---

## 3. Konfigurasi `.env`

| Variabel | Default | Fungsi |
|---|---|---|
| `BOT_NAME` | `KM Studio` | Nama bot (menu, profil, pesan) |
| `PREFIX` | `.` | Awalan command |
| `OWNER_NUMBERS` | _(kosong)_ | Nomor owner, pisahkan dengan koma. Akun bot sendiri juga dianggap owner |
| `PAIRING_NUMBER` | _(kosong)_ | Isi nomor (62…) untuk login dengan kode pairing, bukan QR |
| `AUTH_DIR` | `auth` | Folder sesi WhatsApp |
| `DB_DRIVER` | `local` | `local` atau `firebase` |
| `LOCAL_DB_FILE` | `data/users.json` | File database lokal |
| `DB_FLUSH_INTERVAL_MS` | `10000` | Jeda penyimpanan otomatis ke database |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | _(kosong)_ | Path file JSON service account Firebase |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | _(kosong)_ | Alternatif: isi JSON service account langsung |
| `FIREBASE_COLLECTION` | `km_users` | Nama collection Firestore |
| `FFMPEG_PATH` | `ffmpeg` | Path ffmpeg jika tidak ada di PATH |
| `YTDLP_PATH` | `yt-dlp` | Path yt-dlp jika tidak ada di PATH |
| `YTDLP_ARGS` | `--js-runtimes node` | Argumen tambahan yt-dlp |
| `MAX_MP4_SECONDS` | `600` | Batas durasi download MP4 (detik) |
| `STICKER_FPS` | `30` | FPS sticker animasi/GIF (maks 30) |
| `STICKER_PACK` | `KM Studio` | Nama pack di metadata sticker |
| `STICKER_AUTHOR` | `KM Studio Bot` | Publisher di metadata sticker |
| `START_TOKENS` | `50` | Token saat daftar |
| `DAILY_TOKENS` | `10` | Token dari `.daily` |
| `DAILY_MONEY` | `1000` | Uang dari `.daily` |
| `DAILY_COOLDOWN_MS` | `86400000` | Masa tunggu daily sejak klaim (24 jam) |
| `TOKEN_PRICE` | `1000` | Kurs tukar: sekian uang = 1 token |
| `GLOBAL_COMMAND_COOLDOWN_MS` | `5000` | Jeda minimal antar command publik (owner bebas) |
| `SLOT_SPIN_DELAY_MS` | `1000` | Jeda animasi reel slot (ms) |
| `PITY_SOFT_START` | `2` | Mulai pity setelah sekian kali kalah beruntun |
| `PITY_HARD_AT` | `8` | Kemenangan dijamin saat kalah beruntun ke-(8-1) |
| `PITY_BONUS_PER_STEP` | `0.12` | Tambah peluang menang per level pity (0.12 = 12%) |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error` |
| `BAILEYS_LOG_LEVEL` | `silent` | Log internal Baileys |

---

## 4. Daftar command

Prefix default `.`. Angka "Cooldown" adalah jeda per user untuk command tersebut. **Semua command publik juga kena global cooldown minimal 5 detik antar command** (bisa diatur lewat `GLOBAL_COMMAND_COOLDOWN_MS`); owner/god tidak kena cooldown sama sekali. **Hanya command game, download, dan sticker yang memakai 1 token.** Command umum, ekonomi, admin, dan owner **gratis** — termasuk `menu`, `daftar`, `daily`, `tukar`, `profil`, `ping`, `setnama`, `infogrup`, dan semua command admin/owner. Yang berbayar hanya: `slot`, `coinflip`, `dadu`, `suit`, `rolet`, `blackjack`, `mines`, `lottery`, `mp3`, `mp4`, `sticker`, `stickergif`, `stickercrop`, `toimg`, `stickeraudio`.

**Umum**

| Command | Alias | Fungsi | Cooldown |
|---|---|---|---|
| `menu` | help, bantuan, m | Daftar semua command (tampilan box) | 3s |
| `ownermenu` | menuowner, owner | Menu khusus owner | 3s |
| `adminmenu` | menuadmin | Menu admin grup | 3s |
| `groupmenu` | menugrup | Menu manajemen grup | 3s |
| `gamesmenu` | menugame, gamemenu | Menu game | 3s |
| `stickermenu` | menusticker | Menu sticker | 3s |
| `downloadmenu` | menudownload | Menu download | 3s |
| `ekonomimenu` | menuekonomi, coinmenu | Menu ekonomi & token | 3s |
| `othermenu` | menuother, miscmenu | Menu umum lainnya | 3s |
| `daftar` | register, reg | Daftar akun, dapat 50 token | 3s |
| `profil` | profile, me, saldo, balance | Lihat profil (tag/reply untuk cek user lain) | 3s |
| `setnama <nama>` | setusername, namaku | Ubah nama profil | 5s |
| `ping` | status | Cek bot aktif + latensi (ms) + uptime | 3s |
| `donate` | donasi, qris, traktir | Kirim QRIS untuk donasi KM Studio (gambar di `assets/qris.png`) | 5s |

> **Tampilan pesan:** semua balasan teks command dibungkus kerangka profesional otomatis:
> ```
> ╔══✪〘 NAMA COMMAND 〙✪══
> ║
> ╠➥ baris pertama
> ╠➥ baris kedua
> ║
> ╚═〘 KM STUDIO 〙
> ```
> Format ini diterapkan pusat di `src/utils/presentation.js`, jadi command baru otomatis ikut rapi tanpa perlu diatur manual.

**Ekonomi**

| Command | Alias | Fungsi | Cooldown |
|---|---|---|---|
| `daily` | claim, harian | Claim token & uang harian (gratis, **24 jam sejak klaim**, termasuk owner/god) | 3s |
| `tukar <jumlah\|all>` | exchange, tukarkoin | Tukar uang menjadi token | 5s |
| `give <@user\|nomor> <jumlah>` | transfer, kirimuang | Transfer uang (tag atau reply) | 5s |
| `give <@user\|nomor> <jumlah>` | transfer, kirimuang | Transfer uang (bisa tag atau reply) | 5s |

**Game**

| Command | Alias | Fungsi | Cooldown |
|---|---|---|---|
| `slot <jumlah\|all>` | spin | Slot machine, bonus token & jackpot | 10s |
| `coinflip <jumlah\|all>` | cf, koin | Lempar koin otomatis (bot acak kepala/ekor, ×2) | 5s |
| `dadu <jumlah\|all> <1-6>` | dice | Tebak dadu (×6) | 5s |
| `suit <jumlah\|all> <batu\|gunting\|kertas>` | rps | Suit (×2,5; seri uang kembali) | 5s |
| `rolet <jumlah\|all> <merah\|hitam\|hijau>` | roulette | Merah/hitam ×2, hijau ×36 | 10s |
| `blackjack <jumlah\|all>` | bj | Blackjack otomatis (×2, natural ×2,5) | 10s |
| `mines <jumlah\|all> <1-8>` | mine | Pilih peti, makin banyak mine makin susah | 10s |
| `lottery <jumlah\|all> <a> <b> <c>` | lotto, togel | 3 angka 1-30 (×1,5 / ×8 / ×100) | 15s |

**Sticker & download**

| Command | Alias | Fungsi | Cooldown |
|---|---|---|---|
| `sticker` | s, stiker | Gambar/video/GIF → sticker | 5s |
| `stickergif` | sgif, stikergif | Video/GIF → sticker animasi | 10s |
| `stickercrop` | scrop, stikercrop | Sticker dipotong penuh tanpa area kosong | 5s |
| `toimg` | toimage, img | Sticker → gambar | 5s |
| `stickeraudio` | saudio, soundsticker | Sticker dengan suara | 15s |
| `mp3 <link atau judul>` | ytmp3, song | Download audio MP3 dan kirim ke chat | 30s |
| `mp4 <link atau judul>` | ytmp4, video | Download video MP4, langsung kirim video tanpa caption | 30s |

**Admin grup** (hanya di grup, hanya untuk admin; bot harus admin untuk aksi yang mengubah grup)

| Command | Alias | Fungsi |
|---|---|---|
| `tagall [pesan]` | everyone, tag | Daftar nama anggota + tag `@all` native |
| `hidetag <pesan>` | h, hidden | Tag semua anggota via `@all` native tanpa daftar |
| `kick @user` | tendang, remove | Keluarkan anggota (tag atau reply) |
| `add <628…>` | tambah | Tambah anggota dengan nomor |
| `promote @user` | jadiadmin | Jadikan admin |
| `demote @user` | hapusadmin, unadmin | Cabut status admin |
| `open` | buka | Semua anggota bisa kirim pesan |
| `close` | tutup | Hanya admin yang bisa kirim pesan |
| `namagrup <nama>` | setnamagrup, setsubject | Ubah nama grup |
| `deskripsi <teks>` | setdesc | Ubah deskripsi grup |
| `linkgrup` | link, invite | Ambil link undangan |
| `resetlink` | revoke | Buat link undangan baru |
| `infogrup` | groupinfo, ginfo | Info grup (anggota, admin, owner) |

> `tagall` dan `hidetag` memakai fitur **@all native** WhatsApp (`mentionAll`), jadi tag tampil sebagai mention normal dengan **nama kontak**, bukan daftar `@nomor` mentah. Nama diambil dari contact name → nama WhatsApp → username → nomor (jika tidak ada nama).

**Owner** (hanya nomor di `OWNER_NUMBERS` dan akun bot)

| Command | Alias | Fungsi |
|---|---|---|
| `addtoken <@user\|nomor> <jumlah>` | givetoken | Tambah atau kurangi token |
| `removetoken <@user\|nomor> <jumlah>` | kurangtoken, taketoken | Kurangi token user |
| `settoken <@user\|nomor> <jumlah>` | settokens | Set token user ke nilai tertentu |
| `addmoney <@user\|nomor> <jumlah>` | givemoney | Tambah atau kurangi uang |
| `removemoney <@user\|nomor> <jumlah>` | kuranguang, takeuang | Kurangi uang user |
| `setmoney <@user\|nomor> <jumlah>` | setuang | Set uang user ke nilai tertentu |
| `addach <@user\|nomor> <nama>` | giveach | Beri achievement manual (kode `hoki` atau nama bebas) |
| `delach <@user\|nomor> <nama>` | removeach | Hapus achievement |
| `backup` | simpan | Simpan database sekarang |
| `reload` | muatulang | Muat ulang semua command tanpa restart |
| `serverinfo` | server, sysinfo, spec, infoserver | Spesifikasi lengkap server Ubuntu (OS, kernel, CPU, RAM, disk, IP, ping, Docker, Node, dll) |
| `joingrup <link/kode>` | join, joingroup, gabunggrup | Gabung ke grup via link/kode invite, atau balas pesan undangan grup |

---

## 5. Aturan token, uang, dan game

- **Token** adalah "jatah" pemakaian. Hanya command **game**, **download** (`mp3`), dan **sticker** yang memotong 1 token. Command lain gratis. Token habis → tidak bisa pakai command berbayar sampai claim `daily`.
- **Uang dipakai untuk taruhan (bet)**. Setiap game wajib menyertakan jumlah uang (atau `all`). Minimal bet 100 uang. Uang dipotong **dulu** sebelum game berjalan; kalau menang dikembalikan `taruhan × kelipatan`, kalau kalah hangus. Contoh: taruh 5.000 dan menang di coinflip (×2) → dapat 10.000.
- **Seri** (suit/blackjack) mengembalikan taruhan (multiplier 1).
- **Kalah = kalah**: taruhan dan token tidak kembali, tidak ada uang yang didapat.
- **Batas bet**: minimal 100, **maksimal 250.000 uang per game**. `.mp4`/game dengan `all` otomatis dibatasi 250rb, tidak all-in seluruh saldo.
- **Pity gacha**: tiap kalah beruntun menaikkan peluang menang (+12% per level setelah 2 kalah). Setelah 7 kalah beruntun, kemenangan berikutnya **dijamin** (hard pity). Counter pity tersimpan per user per game dan mereset saat menang.
- **XP & spam**: XP hanya dari chat grup. DM **tidak pernah** dapat XP. User yang mengirim lebih dari 4 pesan dalam 10 detik dianggap spam dan **tidak mendapat XP sama sekali**.
- **Daily 24 jam sejak klaim**: masa tunggu dihitung dari timestamp absolut saat user claim (bukan reset tengah malam). Server mati 2 jam tidak menambah masa tunggu karena `Date.now()` tetap berjalan; tidak ada akumulasi atau "kelebihan waktu". Berlaku juga untuk owner/god.
- **Anti-spam balasan**: kalau command masih cooldown, bot mengirim satu pesan penjelasan saja; spam lanjutan dibalas diam supaya aman untuk akun WhatsApp.
- **Slot** memakai tabel rate (total 1000), payout berupa kelipatan taruhan:

| Hasil | Rate | Payout |
|---|---|---|
| Kalah | 62,0% | — |
| 2 simbol cocok | 25,0% | ×1,2 |
| 3 simbol cocok | 9,0% | ×2,5 |
| BIG WIN | 3,5% | ×8 |
| Bonus token | 0,4% | uang kembali + 5 token |
| **JACKPOT** | **0,1%** | **×20 + 50 Token Riset** + achievement **Hoki** |

- **Rate game lain** (sengaja dibuat ada yang mudah ada yang susah):

| Game | Peluang menang | Payout |
|---|---|---|
| Coinflip | 50% | ×2 |
| Dadu (tebak 1-6) | 1/6 ≈ 16,7% | ×6 |
| Suit | 1/3 menang, 1/3 seri | ×2,5 (seri ×1) |
| Roulette merah/hitam | 18/37 ≈ 48,6% | ×2 |
| Roulette hijau | 1/37 ≈ 2,7% | ×36 (paling langka) |
| Blackjack | menang ×2, blackjack alami ×2,5 | seri ×1 |
| Mines (1–8 mine dari 9 peti) | 8/9 sampai 1/9 | ×1,13 sampai ×8,1 |
| Lottery (3 angka unik 1-30) | 1 cocok ≈ 26%, 2 ≈ 2%, 3 ≈ 1/4060 | ×1,5 / ×8 / ×100 |

- Tidak ada achievement dari game selain jackpot slot. Achievement manual bisa diberi owner.
- Level dihitung dari XP: level naik di 100 XP, lalu 400, 900, dan seterusnya (`100 × (level-1)²`).

Semua angka rate dan kelipatan ada di `src/services/games.js` (konstanta `SLOT_TABLE`, `MULTIPLIERS`, `LOTTERY`), jadi mudah diubah.

---

## 6. Menambah command baru

Setiap command adalah satu file di `commands/<kategori>/`. Nama folder menjadi kategori di menu. Bot otomatis memuat semua file di folder ini.

**Auto reload:** bot memantau folder `commands/` dan `src/services/`. Saat kamu menambah, mengubah, atau menghapus file di sana, command langsung dimuat ulang sendiri dalam hitungan detik — **tanpa dimatikan**, jadi user yang sedang main tidak terganggu. Perubahan file `.env`, `src/core`, `src/bot.js`, `src/database`, atau `index.js` masih perlu restart. Command `.reload` tetap bisa dipakai kalau ingin memaksa reload.

Contoh `commands/general/halo.js`:

```js
import { UserError } from '../../src/core/errors.js';

export default {
  name: 'halo',                 // wajib, tanpa spasi
  aliases: ['hai'],             // opsional
  description: 'Menyapa kamu',  // tampil di menu
  usage: '<nama>',              // opsional, tampil di menu
  cooldown: 5,                  // detik, default 3
  tokenCost: 0,                 // default 0 (gratis). Isi 1 jika command berbayar (game/download/sticker)
  requireRegister: true,        // default true (harus daftar dulu)
  groupOnly: false,             // true = hanya di grup
  privateOnly: false,           // true = hanya di chat pribadi
  adminOnly: false,             // true = hanya admin grup (owner juga boleh)
  botAdminRequired: false,      // true = bot harus admin grup
  ownerOnly: false,             // true = hanya owner

  async execute(ctx) {
    const nama = ctx.argText;
    if (!nama) throw new UserError(`Contoh: ${ctx.config.prefix}halo Budi`);
    return ctx.reply(`Halo ${nama}! 👋`);
  }
};
```

Hal yang tersedia di `ctx`:

| Properti | Isi |
|---|---|
| `ctx.args`, `ctx.argText` | Argumen setelah nama command |
| `ctx.msg` | Pesan asli dari Baileys |
| `ctx.jid`, `ctx.isGroup` | Tujuan balasan dan apakah dari grup |
| `ctx.sender` | `userId` (nomor), `jid`, `pnJid`, `lidJid` |
| `ctx.user` | Data user di database (`tokens`, `money`, `xp`, dll) |
| `ctx.quoted`, `ctx.mentionedJids` | Pesan yang di-reply dan user yang di-tag |
| `ctx.groupMeta`, `ctx.isGroupAdmin`, `ctx.isBotAdmin` | Data grup (terisi jika `adminOnly` atau `botAdminRequired`) |
| `ctx.reply(teks atau objek)` | Balas dengan kutipan pesan |
| `ctx.send(objek, opsi)` | Kirim tanpa kutipan, misal `ctx.send({ sticker: buf }, { quoted: ctx.msg })` |
| `ctx.economy`, `ctx.repo` | Fungsi ekonomi dan database |
| `ctx.sock` | Socket Baileys (untuk fungsi WhatsApp lain) |

Aturan penting:

- **Lempar `UserError`** untuk pesan error yang ditampilkan ke user (misalnya format salah). Token otomatis dikembalikan.
- Error lain dicatat di log dan user mendapat pesan umum. Token juga dikembalikan.
- Setelah membuat file baru, jalankan command owner **`.reload`** atau restart bot.
- File yang namanya diawali `_` akan dilewati, cocok untuk file bantuan.

---

## 7. Database

### File lokal (`DB_DRIVER=local`)

Dipakai untuk testing. Data disimpan di `data/users.json`. Penulisan dilakukan dengan aman (file sementara lalu di-rename).

### Firebase Firestore (`DB_DRIVER=firebase`)

1. Buat project di [Firebase Console](https://console.firebase.google.com) lalu aktifkan **Firestore Database**.
2. **Project settings → Service accounts → Generate new private key**. Simpan file JSON-nya.
3. Isi `.env`:

   ```env
   DB_DRIVER=firebase
   FIREBASE_SERVICE_ACCOUNT_PATH=./secrets/firebase-service-account.json
   FIREBASE_COLLECTION=km_users
   ```

   Atau isi `FIREBASE_SERVICE_ACCOUNT_JSON` dengan seluruh isi JSON (satu baris).

4. Jalankan bot. Semua user dimuat dari Firestore saat start. Jika kredensial salah, bot berhenti dengan pesan error dan **tidak** menimpa data apa pun.

Data disimpan dalam satu dokumen per user (id dokumen = nomor WhatsApp):

```json
{
  "id": "6281234567890",
  "number": "6281234567890",
  "jid": "6281234567890@s.whatsapp.net",
  "lid": null,
  "name": "Budi",
  "tokens": 49,
  "money": 1500,
  "xp": 320,
  "level": 3,
  "achievements": [{ "key": "hoki", "name": "Hoki", "at": 1764500000000, "by": "system" }],
  "registeredAt": 1764400000000,
  "lastDaily": 1764480000000,
  "lastXpAt": 1764500000000,
  "updatedAt": 1764500100000
}
```

Kapan data disimpan: otomatis setiap `DB_FLUSH_INTERVAL_MS` (hanya user yang berubah), saat bot dihentikan dengan Ctrl+C, dan saat owner menjalankan `.backup`.

---

## 8. Sticker suara

Semua command sticker (`.sticker`, `.stickergif`, `.stickercrop`, `.toimg`, `.stickeraudio`) akan **mengirim pesan "sedang diproses" dulu** sebelum mengerjakan file, supaya user tidak mengira bot diam. Sticker animasi/GIF memakai **30 FPS** secara default; kalau hasilnya kebesaran, bot otomatis menurunkan FPS secara bertahap sampai ukurannya aman. Sticker suara memproses **seluruh durasi audio dan video** yang dikirim user — tidak ada batas durasi dari bot.

Cara pakai:

- **Video + caption `.saudio`**: bot memakai **seluruh** suara dan **seluruh durasi video**, tanpa dipotong.
- **Gambar/video + caption `.saudio`, sambil membalas sebuah audio/voice note**: bot memakai **seluruh** audio yang dibalas dan **seluruh durasi video**, tanpa batas durasi dari bot.
- **Balas gambar/sticker dengan `.saudio`**: bot meminta audio dalam 60 detik (itu waktu tunggu, bukan batas durasi audio). Kirim audio atau voice note, dan token dikembalikan jika waktu habis.
- **Audio panjang**: durasi tidak dipotong. WhatsApp membatasi file audio sound sticker sekitar **900 KB** (bukan batas durasi), jadi bitrate diturunkan otomatis (48k → 6k) supaya seluruh audio tetap muat. Dengan bitrate terendah, audio hingga sekitar **18–20 menit** masih bisa dikirim utuh. Di atas itu batas fisik WhatsApp, bukan batas bot, dan bot memberi pesan jelas.
- **Visual panjang**: untuk video, durasi visual juga dipertahankan penuh. Bot menurunkan FPS/kualitas (bukan durasi) agar sticker tetap muat di batas ~1 MB WhatsApp. Target default sekitar **300 frame**; video 10 detik → 30 FPS, video 30 detik → 10 FPS, video 60 detik → 5 FPS, dan seterusnya. Video yang sangat panjang akan menjadi animasi pelan (slideshow) dengan durasi tetap utuh.

Catatan teknis (penting):

- Baileys `7.0.0-rc14` (versi yang dipakai, sudah di-pin di `package.json`) belum mengenali field sticker suara (field 134). Karena itu `src/services/soundSticker.js` menyusun field tersebut sendiri dan menyisipkannya saat encode. Hook hanya aktif untuk sticker yang sedang dikirim, sehingga pesan lain tidak terpengaruh.
- Cara ini mengikuti laporan komunitas di [Baileys #2932](https://github.com/WhiskeySockets/Baileys/issues/2932). Struktur protobuf-nya sudah diuji otomatis (`npm test`), tetapi **belum bisa dipastikan tampil di HP dari lingkungan ini**. Uji dulu dengan akun penerima yang sudah mendapat fitur sticker suara.
- Jika Baileys diperbarui, periksa ulang `soundSticker.js` sebelum upgrade.

**Kenapa sebagian sticker suara tidak berbunyi?** Penyebab paling umum bukan file bot, melainkan **penerima belum mendapat fitur sound sticker** (masih rollout bertahap WhatsApp) atau membukanya di **WhatsApp Web/desktop** yang tidak memutar audio sticker. Coba di HP Android/iOS yang sudah punya fitur tersebut.

Kondisi sisi bot yang sudah dijaga: audio wajib Opus mono 48kHz di OGG, mimetype persis `audio/ogg; codecs=opus`, cover art dibuang (`-vn -map 0:a:0 -map_metadata -1`), durasi **tidak dipotong**, dan `seconds` diambil dari `ffprobe`. Untuk audio panjang, bitrate diturunkan otomatis (48k → 6k) agar seluruh durasi tetap muat di bawah batas audio sound sticker WhatsApp (~900 KB). Untuk video, FPS dan kualitas diturunkan bertahap (target ~300 frame) agar seluruh durasi video tetap masuk di batas sticker ~1 MB. Kalau audio sumber tidak punya stream audio, bot menolak dengan pesan jelas.

---

## 9. Testing

```bash
npm test
```

Yang diuji otomatis (tanpa perlu scan QR):

- Logika game, rate, dan hadiah; ekonomi (token, daily, tukar, achievement); level XP.
- Penyimpanan file lokal dan pemuatan ulang data.
- Registry command (nama unik, alias, file rusak dilewati).
- Alur pesan lengkap lewat handler dengan socket palsu: daftar, token, cooldown, refund saat error, izin admin grup, owner, XP, dan pesan bot sendiri.
- Konversi media nyata dengan ffmpeg: gambar/video → WebP, metadata EXIF, audio Opus (butuh ffmpeg di PATH).
- Struktur pesan sticker suara (field 134 → 1 → 26 → 26).
- Identitas pengguna LID/PN dan pencarian admin.

Untuk menguji download MP3 dan sticker di WhatsApp sungguhan, gunakan bot langsung (`node .`).

---

## 10. Deploy ke Ubuntu dengan Docker

Image sudah berisi Node 24, ffmpeg, dan yt-dlp.

```bash
# 1. Salin folder project ke server (scp, git clone, atau upload)
cd KM-Studio-Bot

# 2. Siapkan konfigurasi
cp .env.example .env
nano .env                     # isi OWNER_NUMBERS, DB_DRIVER, dll

# 3. (opsional) Firebase: simpan service account di folder secrets
mkdir -p secrets              # letakkan firebase-service-account.json di sini

# 4. Build dan jalankan
docker compose build
docker compose up -d

# 5. Lihat log. QR login tampil di sini saat pertama kali
docker compose logs -f
```

Tips:

- Untuk login tanpa QR, isi `PAIRING_NUMBER=62xxxxxxxxxx` di `.env`, lalu cari kode pairing di log.
- Folder `auth/` (sesi WhatsApp) dan `data/` (database lokal) tersimpan di host lewat volume. Jangan dihapus kecuali ingin login ulang.
- Update bot manual: `git pull` (atau upload ulang), lalu `docker compose up -d --build`.
- Backup: salin folder `auth/` dan `data/`, atau gunakan `DB_DRIVER=firebase` dan jalankan `.backup`.

### Log dan debugging

Log memakai tag agar mudah difilter:

```text
[21.28.14] [INFO] [COMMAND] stickeraudio | mulai | user=628... | DM 628...@s.whatsapp.net
[21.28.14] [INFO] [STICKER] mulai | visual=video | 16s | audio dari video
[21.28.15] [INFO] [STICKER] unduh | visual selesai | 2.1 MB | 1.2s
[21.28.18] [INFO] [STICKER] video | selesai | fps=8.35 | q=40 | 859 KB | durasi 16.0s
[21.28.18] [INFO] [STICKER] selesai | total 4.4s
[21.28.18] [INFO] [COMMAND] stickeraudio | selesai | 4.4s
```

Tag yang dipakai: `[INFO]`, `[COMMAND]`, `[STICKER]`, `[WARNING]`, dan `[ERROR]`. Kalau proses berhenti, tag terakhir menunjukkan tahap yang sedang berjalan (unduh visual/audio, encode visual, encode audio, upload, atau kirim).

```bash
# lihat log real-time
docker compose logs -f km-studio

# filter hanya command dan sticker
docker compose logs -f km-studio | grep -E '\[COMMAND\]|\[STICKER\]'
```

### GitHub Actions Runner (deploy otomatis)

Supaya perubahan command/service langsung aktif tanpa restart, `commands/` dan `src/services/` di-**bind-mount** dari host ke container. Watcher di dalam container melihat perubahan file host tersebut, lalu memuat ulang command dengan sendirinya.

Setup sekali di server:

```bash
# 1. Tambah user runner ke grup docker (logout/login ulang setelah ini)
sudo usermod -aG docker $USER
newgrp docker
docker ps    # harus jalan tanpa sudo

# 2. PASANG RUNNER DI LUAR FOLDER PROJECT (contoh ~/actions-runner),
#    jangan di dalam ~/apps/WhatsAppBotBARU, karena package.json project
#    bertipe module dan bisa membuat RunnerService.js error ESM.
#    Di GitHub: repo → Settings → Actions → Runners → New self-hosted runner → Linux.
#    Ikuti perintah yang ditampilkan GitHub (jangan ketik versi perkiraan).
mkdir -p ~/actions-runner && cd ~/actions-runner
# ... curl tar runner, ./config.sh --url ... --token ..., lalu:
sudo ./svc.sh install
sudo ./svc.sh start
```

Simpan file `.github/workflows/deploy.yml` (sudah disediakan di repo). Prinsipnya: **image lokal dibuat sekali, setelah itu tidak pernah di-pull atau di-build lagi oleh workflow.**

Seluruh `src/`, `index.js`, dan `node_modules/` di-bind-mount dari host ke container. Artinya:

| Perubahan | Tindakan | Estimasi |
|---|---|---|
| Command / `src/services/` | `git reset --hard origin/main` → **hot reload otomatis** | ~10 detik |
| `index.js` / `src/` lainnya | `git reset` + `docker compose restart` | ~20 detik |
| `package.json` / `package-lock.json` | `git reset` + `npm ci --omit=dev` **di host** + recreate container | ~30–60 detik (npm cache) |

Tidak ada `docker build`, tidak ada `docker pull`, tidak ada GHCR. Itu menghilangkan step `Extracting` ratusan layer yang sebelumnya memakan waktu bermenit.

Sekali saja di server (kalau belum ada):

```bash
cd ~/apps/WhatsAppBotBARU
npm ci --omit=dev          # buat node_modules di host
docker compose build       # image lokal km-studio-bot:latest
docker compose up -d
```

Kalau image sudah ada, cukup `npm ci` sekali saat pertama kali pindah ke compose terbaru.

File `.env`, `secrets/`, `auth/`, dan `data/` **tidak pernah** disentuh `git reset` karena tidak di-track Git, jadi kredensial & sesi login aman.

> Workflow memakai `git fetch` + `git reset --hard origin/main` di folder aplikasi. Artinya perubahan manual pada file yang di-track (misalnya `docker-compose.yml`) akan tertimpa saat deploy. Untuk konfigurasi khusus server, gunakan `.env` atau `docker-compose.override.yml` (tidak di-track).

Setelah runner aktif, cukup `git push origin main` dari laptop. Cek dari server:

```bash
docker compose logs --tail=25 km-studio
```

Catatan:

- **Jangan** menjalankan `docker builder prune -f` di server lagi — build sekarang ada di GitHub.
- Kalau image belum pernah ada di server, jalankan workflow manual lewat tab **Actions → Deploy KM Studio → Run workflow** (atau `docker compose build` sekali di server). Setelah itu deploy berikutnya cepat.

Atau lihat tab **Actions** di GitHub.

---

## 11. Catatan penting

- **Baileys adalah library tidak resmi.** Akun WhatsApp bisa dibatasi atau di-ban jika dipakai untuk spam, mass-tag berlebihan, atau mengirim pesan ke orang yang tidak mengenal bot. Gunakan dengan wajar, dan sebaiknya pakai nomor khusus untuk bot.
- Jangan commit atau bagikan `.env`, folder `auth/`, file service account Firebase, maupun `data/`.
- Nilai ekonomi (rate, hadiah, kurs) masih perlu diseimbangkan sesuai kebutuhan komunitas kamu. Semuanya bisa diubah tanpa mengubah kode logika.
