import "dotenv/config";

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema";

let pool;
let db;
let initPromise;

function getConnectionString() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }

  return connectionString;
}

function getPool() {
  if (!pool) {
    const connectionString = getConnectionString();

    pool = new Pool({
      connectionString,
     ssl: {
        rejectUnauthorized: false,
      },
    });
  }

  return pool;
}

export function getDb() {
  if (!db) {
    db = drizzle(getPool(), { schema });
  }

  return db;
}

export async function initDb() {
  if (!initPromise) {
    initPromise = (async () => {
      const activePool = getPool();

      await activePool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          name VARCHAR(120) NOT NULL,
          email VARCHAR(255) NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          role VARCHAR(20) NOT NULL DEFAULT 'MEMBER',
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);

      await activePool.query(`
        CREATE TABLE IF NOT EXISTS projects (
          id SERIAL PRIMARY KEY,
          name VARCHAR(160) NOT NULL,
          description TEXT DEFAULT '',
          owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);

      await activePool.query(`
        CREATE TABLE IF NOT EXISTS tasks (
          id SERIAL PRIMARY KEY,
          title VARCHAR(160) NOT NULL,
          description TEXT DEFAULT '',
          status VARCHAR(20) NOT NULL DEFAULT 'TODO',
          due_date TIMESTAMP NULL,
          project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
          assignee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_by_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);
    })();
  }

  return initPromise;
}
