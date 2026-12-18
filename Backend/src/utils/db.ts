import mongoose from 'mongoose';
import { AppError } from '../utils/http.js';

export function asObjectId(id: string, label = 'id') {
  if (!mongoose.isValidObjectId(id)) throw new AppError(400, `Invalid ${label}`);
  return new mongoose.Types.ObjectId(id);
}

export function pagination(query: any) {
  const page = Math.max(1, parseInt(String(query.page || '1'), 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(String(query.limit || '20'), 10) || 20));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}
