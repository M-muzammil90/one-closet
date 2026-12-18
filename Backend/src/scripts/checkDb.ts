import dotenv from 'dotenv';
import mongoose from 'mongoose';
dotenv.config();
async function main(){
  const uri = process.env.MONGODB_URI;
  if(!uri) throw new Error('MONGODB_URI is required');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log('MongoDB connection OK');
  await mongoose.disconnect();
}
main().catch((e)=>{ console.error('MongoDB connection FAILED:', e.message); process.exit(1); });
