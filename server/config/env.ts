import dotenv from 'dotenv';

dotenv.config();

export interface ConnectionEnvConfig {
  mongodbUri: string;
  dbName: string;
  pineconeApiKey: string;
  pineconeIndexName: string;
}

export function getConnectionEnvConfig(): ConnectionEnvConfig {
  return {
    mongodbUri: (process.env.MONGODB_URI || '').trim(),
    dbName: (process.env.DB_NAME || process.env.MONGODB_DB_NAME || 'campusgenie').trim() || 'campusgenie',
    pineconeApiKey: (process.env.PINECONE_API_KEY || '').trim(),
    pineconeIndexName: (process.env.PINECONE_INDEX_NAME || 'campusgenie-knowledge').trim() || 'campusgenie-knowledge',
  };
}

export const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  get mongodbUri() {
    return getConnectionEnvConfig().mongodbUri;
  },
  get dbName() {
    return getConnectionEnvConfig().dbName;
  },
  get pineconeApiKey() {
    return getConnectionEnvConfig().pineconeApiKey;
  },
  get pineconeIndexName() {
    return getConnectionEnvConfig().pineconeIndexName;
  },
};
