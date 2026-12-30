const mongoose = require('mongoose');

const dbState = {
  mode: 'demo', // 'mongodb' | 'demo'
  connected: false,
  lastError: null,
};

function sanitizeUriForLog(uri) {
  return String(uri || '').replace(/\/\/[^@]+@/, '//***@');
}

async function connectDatabase() {
  const isProd = process.env.NODE_ENV === 'production';
  const requireMongo = String(process.env.REQUIRE_MONGODB || '').toLowerCase() === 'true';
  const forceDemo = String(process.env.FORCE_DEMO_STORAGE || '').toLowerCase() === 'true';
  const uri = (process.env.MONGO_URI || '').trim() || 'mongodb://127.0.0.1:27017/buyer_discovery_system';

  if (forceDemo && !requireMongo) {
    dbState.mode = 'demo';
    dbState.connected = true;
    dbState.lastError = 'FORCE_DEMO_STORAGE=true';
    console.log('[DB] Running in Demo Storage Mode (JSON-backed persistent store).');
    return dbState;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: isProd ? 10000 : 4000,
      connectTimeoutMS: isProd ? 10000 : 4000,
      maxPoolSize: 10,
    });
    dbState.mode = 'mongodb';
    dbState.connected = true;
    dbState.lastError = null;
    console.log(`[DB] Connected to MongoDB at ${sanitizeUriForLog(uri)}`);
    return dbState;
  } catch (err) {
    if (requireMongo) {
      dbState.mode = 'mongodb';
      dbState.connected = false;
      dbState.lastError = err.message;
      throw new Error(`MongoDB connection failed while REQUIRE_MONGODB=true: ${err.message}`);
    }
    dbState.mode = 'demo';
    dbState.connected = true;
    dbState.lastError = err.message;
    console.warn(
      `[DB] MongoDB unavailable (${err.message}). Falling back to clearly labelled Demo Storage Mode (backend/data/demo-store.json).`
    );
    return dbState;
  }
}

async function closeDatabase() {
  if (mongoose.connection && mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
}

function getDbState() {
  const ready = mongoose.connection ? mongoose.connection.readyState === 1 : false;
  return {
    ...dbState,
    connected: dbState.mode === 'mongodb' ? ready : dbState.connected,
  };
}

module.exports = { connectDatabase, closeDatabase, getDbState };
