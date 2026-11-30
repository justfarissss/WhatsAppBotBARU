export async function sendMessage(app, jid, content, options = {}) {
  const sent = await app.sock.sendMessage(jid, content, options);
  app.messages.remember(sent);
  return sent;
}
