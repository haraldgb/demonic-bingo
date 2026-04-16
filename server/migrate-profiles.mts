import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from './src/env.js';

const sql = postgres(env.DATABASE_URL);
const db = drizzle(sql);

await db.execute(`
  ALTER TABLE profiles
    ADD COLUMN IF NOT EXISTS total_level integer,
    ADD COLUMN IF NOT EXISTS combat_level integer,
    ADD COLUMN IF NOT EXISTS rsn text;
`);
console.log('Migration applied');
await sql.end();
