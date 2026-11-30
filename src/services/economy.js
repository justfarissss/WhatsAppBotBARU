export function levelFromXp(xp) {
  return 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 100));
}

export function xpForLevelStart(level) {
  return 100 * (level - 1) ** 2;
}

export function xpForNextLevel(level) {
  return 100 * level ** 2;
}

export function createEconomy({ repo, config }) {
  const rules = config.economy;
  const touch = (user) => repo.touch(user);

  return {
    rules,

    createUser({ userId, jid = null, lidJid = null, name, god = false }) {
      const now = Date.now();
      return repo.create({
        id: userId,
        number: /^\d+$/.test(userId) ? userId : null,
        jid,
        lid: lidJid,
        name: name || `User ${userId}`,
        god: Boolean(god),
        tokens: god ? 0 : rules.startTokens,
        money: 0,
        xp: 0,
        level: 1,
        achievements: [],
        pity: {},
        registeredAt: now,
        lastDaily: 0,
        lastXpAt: 0,
        updatedAt: now
      });
    },

    spendTokens(user, amount) {
      if (user.god) return true; // mode god: tanpa potong token
      if (user.tokens < amount) return false;
      user.tokens -= amount;
      touch(user);
      return true;
    },

    refundTokens(user, amount) {
      if (user.god) return;
      user.tokens += amount;
      touch(user);
    },

    addTokens(user, amount) {
      if (user.god) return;
      user.tokens = Math.max(0, user.tokens + amount);
      touch(user);
    },

    addMoney(user, amount) {
      if (user.god) return;
      user.money = Math.max(0, user.money + amount);
      touch(user);
    },

    transferMoney(from, to, amount) {
      if (!from || !to || from.id === to.id) return { ok: false, reason: 'same' };
      if (!Number.isSafeInteger(amount) || amount <= 0) return { ok: false, reason: 'invalid' };
      if (!from.god && from.money < amount) return { ok: false, reason: 'insufficient' };

      if (!from.god) {
        from.money -= amount;
        touch(from);
      }
      if (!to.god) {
        to.money += amount;
        touch(to);
      }
      return { ok: true, amount };
    },

    // Taruhan: uang dipotong dulu sebelum game berjalan.
    placeBet(user, amount) {
      if (user.god) return true;
      if (!Number.isSafeInteger(amount) || amount <= 0 || user.money < amount) return false;
      user.money -= amount;
      touch(user);
      return true;
    },

    refundBet(user, amount) {
      if (user.god) return;
      user.money += amount;
      touch(user);
    },

    // Payout = taruhan × kelipatan. Kalah membayar 0.
    payout(user, amount, multiplier) {
      if (user.god) return 0;
      const won = Math.max(0, Math.floor(amount * multiplier));
      if (won > 0) {
        user.money += won;
        touch(user);
      }
      return won;
    },

    claimDaily(user, now = Date.now()) {
      // 24 jam dihitung dari waktu user claim, memakai timestamp absolut (Date.now()).
      // Server mati/restart tidak menambah waktu: hitungan tetap berjalan.
      const cooldownMs = rules.dailyCooldownMs ?? 24 * 60 * 60 * 1000;
      const last = Number(user.lastDaily || 0);

      if (last > 0) {
        const nextClaimAt = last + cooldownMs;
        const waitMs = nextClaimAt - now;
        if (waitMs > 0) return { ok: false, waitMs, nextClaimAt };
      }

      user.lastDaily = now;
      if (!user.god) {
        user.tokens += rules.dailyTokens;
        user.money += rules.dailyMoney;
      }
      touch(user);
      return {
        ok: true,
        tokens: rules.dailyTokens,
        money: rules.dailyMoney,
        nextClaimAt: now + cooldownMs,
        cooldownMs
      };
    },

    exchangeTokens(user, tokens) {
      if (user.god) return true; // mode god: token unlimited
      const cost = tokens * rules.tokenPrice;
      if (tokens <= 0 || user.money < cost) return false;
      user.money -= cost;
      user.tokens += tokens;
      touch(user);
      return true;
    },

    grantAchievement(user, { key, name, by = 'system' }) {
      if (user.achievements.some((item) => item.key === key)) return false;
      user.achievements.push({ key, name, at: Date.now(), by });
      touch(user);
      return true;
    },

    revokeAchievement(user, query) {
      const text = String(query || '').trim().toLowerCase();
      const before = user.achievements.length;
      user.achievements = user.achievements.filter(
        (item) => item.key.toLowerCase() !== text && item.name.toLowerCase() !== text
      );
      const removed = before - user.achievements.length;
      if (removed) touch(user);
      return removed;
    }
  };
}
