import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const SCHEMA_PATH = path.join(process.cwd(), 'prisma', 'schema.prisma');
const TEMP_SCHEMA_PATH = path.join(process.cwd(), 'prisma', 'schema.prisma.temp');

function runCommand(cmd: string, envOverrides: Record<string, string> = {}) {
  console.log(`Running: ${cmd}`);
  execSync(cmd, {
    stdio: 'inherit',
    env: { ...process.env, ...envOverrides }
  });
}

function main() {
  console.log('--- Starting Automated Local SQLite Test Runner ---');

  // 1. Back up PostgreSQL schema.prisma
  fs.copyFileSync(SCHEMA_PATH, TEMP_SCHEMA_PATH);
  console.log('Backed up PostgreSQL schema.');

  try {
    // 2. Read and modify schema content for SQLite
    let content = fs.readFileSync(SCHEMA_PATH, 'utf-8');
    
    // Switch provider
    content = content.replace('provider = "postgresql"', 'provider = "sqlite"');
    
    // Remove Postgres-specific annotations
    content = content.replace(/@db\.Uuid/g, '');
    content = content.replace(/@db\.Decimal\(\d+,\s*\d+\)/g, '');
    content = content.replace(/@db\.Decimal/g, '');

    fs.writeFileSync(SCHEMA_PATH, content, 'utf-8');
    console.log('Modified schema.prisma to SQLite format temporarily.');

    // 3. Generate Prisma client & sync schema
    runCommand('npx prisma generate');
    runCommand('npx prisma db push --accept-data-loss', { DATABASE_URL: 'file:./dev.db' });

    // 4. Seed SQLite database
    runCommand('npx tsx prisma/seed.ts', { DATABASE_URL: 'file:./dev.db' });

    // 5. Run Integration Tests
    runCommand('npx tsx src/tests/challan.test.ts', { DATABASE_URL: 'file:./dev.db' });

  } catch (error) {
    console.error('Test Execution failed:', error);
  } finally {
    // 6. Restore original schema.prisma
    if (fs.existsSync(TEMP_SCHEMA_PATH)) {
      fs.copyFileSync(TEMP_SCHEMA_PATH, SCHEMA_PATH);
      fs.unlinkSync(TEMP_SCHEMA_PATH);
      console.log('Restored original PostgreSQL schema.prisma.');
      
      // Re-generate Prisma Client for PostgreSQL
      runCommand('npx prisma generate');
    }
  }

  console.log('--- Automated Local Test Runner Finished ---');
}

main();
