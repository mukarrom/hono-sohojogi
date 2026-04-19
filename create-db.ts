import postgres from 'postgres';

async function createDatabase() {
  // Connect to the default 'postgres' database to issue the CREATE DATABASE command
  const sql = postgres('postgresql://postgres:6501@localhost:5432/postgres');
  
  try {
    // Check if sohojogi database exists
    const dbList = await sql`SELECT datname FROM pg_database WHERE datname = 'sohojogi'`;
    
    if (dbList.length === 0) {
      console.log('Database "sohojogi" does not exist. Creating it now...');
      await sql`CREATE DATABASE sohojogi`;
      console.log('✅ Database "sohojogi" created successfully!');
    } else {
      console.log('✅ Database "sohojogi" already exists.');
    }
  } catch (error) {
    console.error('❌ Failed to create database:', error);
  } finally {
    await sql.end();
  }
}

createDatabase();
