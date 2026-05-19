import { importClockifyCsv } from '../src/index';
import Database from 'better-sqlite3';
import { existsSync, rmSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

describe('CLI Integration', () => {
  const testDbDir = './test-output';
  const testDbPath = join(testDbDir, 'integration-test.db');
  const testCsvPath = './test-sample.csv';

  beforeEach(() => {
    // Ensure test output directory exists
    if (!existsSync(testDbDir)) {
      mkdirSync(testDbDir, { recursive: true });
    }
    // Remove test database if it exists
    if (existsSync(testDbPath)) {
      rmSync(testDbPath);
    }
  });

  afterEach(() => {
    // Clean up test database
    if (existsSync(testDbPath)) {
      rmSync(testDbPath);
    }
    const invalidCsvPath = join(testDbDir, 'invalid.csv');
    if (existsSync(invalidCsvPath)) {
      rmSync(invalidCsvPath);
    }
  });

  describe('importClockifyCsv', () => {
    it('should import records from a valid CSV file', async () => {
      const result = await importClockifyCsv({
        database: testDbPath,
        file: testCsvPath,
        dryRun: false,
        verbose: false
      });

      expect(result.imported).toBe(2);
      expect(result.skipped).toBe(0);

      // Verify database content
      const db = new Database(testDbPath);
      const count = db.prepare('SELECT COUNT(*) as count FROM facts').get() as { count: number };
      expect(count.count).toBe(2);
      db.close();
    });

    it('should throw error for missing CSV file', async () => {
      await expect(importClockifyCsv({
        database: testDbPath,
        file: 'nonexistent.csv',
        dryRun: false,
        verbose: false
      })).rejects.toThrow('CSV file not found');
    });

    it('should not import data in dry-run mode', async () => {
      await importClockifyCsv({
        database: testDbPath,
        file: testCsvPath,
        dryRun: true,
        verbose: false
      });

      // Verify database is empty
      const db = new Database(testDbPath);
      const count = db.prepare('SELECT COUNT(*) as count FROM facts').get() as { count: number };
      expect(count.count).toBe(0);
      db.close();
    });

    it('should report skipped records for invalid data', async () => {
      // Create a CSV with missing required fields
      const invalidCsv = `"Project","Client","Description","Task","Kiosk","User","Group","Email","Tags","Start Date","Start Time","End Date","End Time","Duration (h)","Duration (decimal)","Date of creation"
"Project1","Client1","","","","Joe Doe","","joe@test.com","","","","","","0","0"`;
      const invalidCsvPath = join(testDbDir, 'invalid.csv');
      writeFileSync(invalidCsvPath, invalidCsv);

      const result = await importClockifyCsv({
        database: testDbPath,
        file: invalidCsvPath,
        dryRun: false,
        verbose: false
      });

      expect(result.skipped).toBe(1);
      expect(result.imported).toBe(0);
    });
  });
});