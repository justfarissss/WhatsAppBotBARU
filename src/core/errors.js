export class UserError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = 'UserError';
    if (options.cause) this.cause = options.cause;
  }
}
