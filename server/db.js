import mongoose from 'mongoose';
import DailyActivityCompletion from './models/DailyActivityCompletion.js';
import DailySummary from './models/DailySummary.js';
import GameSession from './models/GameSession.js';
import GameLevelProgress from './models/GameLevelProgress.js';

let isConnected = false;

export async function connectDB() {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not configured in environment variables.');
  }

  await mongoose.connect(uri, {
    dbName: 'yaadra',
    serverSelectionTimeoutMS: 10000
  });
  await Promise.all([
    DailySummary.createIndexes(),
    DailyActivityCompletion.createIndexes(),
    GameSession.createIndexes(),
    GameLevelProgress.createIndexes()
  ]);

  isConnected = true;
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
  return mongoose.connection;
}
