import pino from 'pino';
import { AwaitingStore } from './core/awaiting.js';
import { CooldownStore } from './core/cooldown.js';
import { MessageStore } from './core/messageStore.js';
import { CommandRegistry } from './core/registry.js';
import { createRepository } from './database/index.js';
import { SpamGuard } from './services/antispam.js';
import { createEconomy } from './services/economy.js';

export async function createApp({ config, logger, autoFlush = true }) {
  const repo = await createRepository(config, logger, { autoFlush });

  const app = {
    config,
    logger,
    baileysLogger: pino({ level: config.baileysLogLevel }),
    repo,
    economy: createEconomy({ repo, config }),
    spamGuard: new SpamGuard(),
    registry: new CommandRegistry({ dir: config.commandsDir, logger }),
    cooldowns: new CooldownStore(),
    awaiting: new AwaitingStore(60000),
    messages: new MessageStore(),
    handledMessages: new MessageStore(),
    contacts: new Map(),
    ownerIds: new Set([...config.ownerNumbers, ...config.godModeNumbers]),
    godIds: new Set(config.godModeNumbers),
    startedAt: Date.now(),
    sock: null
  };

  await app.registry.load();
  return app;
}
