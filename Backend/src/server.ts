import { app } from './app.js';
import { env } from './config/env.js';
import { connectDb } from './config/db.js';
import { verifyMailer } from './config/mailer.js';
import { processEmailOutboxBatch } from './services/emailOutbox.service.js';

async function drainEmailOutbox() {
  try {
    const result = await processEmailOutboxBatch(5);
    if (result.acceptedByProvider || result.retried || result.permanentlyFailed) {
      console.info('[mail] outbox cycle completed', result);
    }
  } catch (error: any) {
    console.error('[mail] outbox cycle failed', {
      name: String(error?.name || 'Error').slice(0, 60),
      code: error?.code !== undefined ? String(error.code).slice(0, 40) : null,
    });
  } finally {
    const timer = setTimeout(() => void drainEmailOutbox(), 60_000);
    timer.unref();
  }
}

async function start() {
  await connectDb();
  // Non-blocking SMTP check: never delays or prevents HTTP startup.
  void verifyMailer();
  app.listen(env.PORT, () => {
    console.log(`[server] ZAVRENO API listening on port ${env.PORT} (${env.NODE_ENV})`);
    void drainEmailOutbox();
  });
}

start().catch((err) => {
  console.error('[server] Failed to start:', err);
  process.exit(1);
});
