import mongoose from 'mongoose';
import { env } from './env.js';
import { OtpRateLimit } from '../models/OtpRateLimit.js';
import { EmailOutbox } from '../models/EmailOutbox.js';

let connectPromise: Promise<typeof mongoose> | null = null;
let emailIndexPromise: Promise<void> | null = null;

async function ensureEmailIndexes() {
  if (!emailIndexPromise) {
    emailIndexPromise = Promise.all([OtpRateLimit.createIndexes(), EmailOutbox.createIndexes()])
      .then(() => undefined)
      .catch((error) => {
        emailIndexPromise = null;
        throw error;
      });
  }
  await emailIndexPromise;
}

export async function connectDb(): Promise<void> {
  if (mongoose.connection.readyState !== 1) {
    if (connectPromise) {
      await connectPromise;
    } else {
      mongoose.set('strictQuery', true);

      if (mongoose.connection.listeners('connected').length === 0) {
        mongoose.connection.on('connected', () => {
          console.log('[db] MongoDB Atlas connected');
        });
        mongoose.connection.on('error', (err) => {
          console.error('[db] MongoDB connection error:', err.message);
        });
        mongoose.connection.on('disconnected', () => {
          console.warn('[db] MongoDB disconnected');
        });
      }

      connectPromise = mongoose
        .connect(env.MONGODB_URI, {
          serverSelectionTimeoutMS: 10000,
          maxPoolSize: 10,
          autoIndex: env.NODE_ENV !== 'production',
        })
        .finally(() => {
          connectPromise = null;
        });

      await connectPromise;
    }
  }
  await ensureEmailIndexes();
}
