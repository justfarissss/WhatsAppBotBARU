const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };

export function createLogger(level = 'info') {
  const min = LEVELS[level] ?? LEVELS.info;

  const write = (name, args) => {
    if (LEVELS[name] < min) return;
    const time = new Date().toLocaleTimeString('id-ID', { hour12: false });
    const out = name === 'error' || name === 'warn' ? console.error : console.log;
    out(`[${time}] ${name.toUpperCase()}`, ...args);
  };

  return {
    debug: (...args) => write('debug', args),
    info: (...args) => write('info', args),
    warn: (...args) => write('warn', args),
    error: (...args) => write('error', args)
  };
}
