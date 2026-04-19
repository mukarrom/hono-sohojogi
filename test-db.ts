import postgres from 'postgres';
import * as fs from 'fs';

// Read from .env manually to be absolutely sure
const envFile = fs.readFileSync('.env', 'utf8');
const dbUrlMatch = envFile.match(/DATABASE_URL=(.*)/);
const dbUrl = dbUrlMatch ? dbUrlMatch[1].trim() : process.env.DATABASE_URL;

console.log('Connecting to:', dbUrl.replace(/:[^:@]+@/, ':***@')); // Hide password

const sql = postgres(dbUrl as string);

async function test() {
  try {
    await sql`SELECT 1`;
    console.log('✅ Connection successful!');
  } catch (error: any) {
    console.error('❌ Connection failed:');
    console.error(error.message);
  } finally {
    await sql.end();
  }
}

test();
