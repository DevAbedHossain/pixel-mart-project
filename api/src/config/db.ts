import { MongoClient } from 'mongodb';
import { env } from './env.ts';

export const client = new MongoClient(env.mongodb_url);

export const db = client.db(env.db_name);

// Collections are added here once decision D-09 names the six mandatory collections.

export async function connectToMongoDB() {
    await client.connect();
    await db.command({ ping: 1 });
    return client;
}

// Call this only when the application terminates.
export async function disconnectFromMongoDB() {
    await client.close();
}
