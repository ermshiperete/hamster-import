import { Command } from 'commander';
import { initializeDb, createSchema, getOrCreateCategory, getOrCreateActivity, getOrCreateTag, insertFact, transaction, findDuplicateFact } from './database';
import { parseClockifyCsv } from './csv-parser';
import { HamsterFact } from './types';
import { existsSync, readFileSync } from 'fs';

export async function importClockifyCsv(options: {
  database: string;
  file: string;
  dryRun: boolean;
  verbose: boolean;
}): Promise<{ imported: number; skipped: number }> {
  // Validate inputs
  if (!existsSync(options.file)) {
    throw new Error(`CSV file not found at ${options.file}`);
  }

  if (options.verbose) {
    console.log(`Opening database: ${options.database}`);
    console.log(`Reading CSV file: ${options.file}`);
  }

  // Initialize database connection
  const db = initializeDb(options.database);

  // Create schema if it doesn't exist
  createSchema(db);

  if (options.verbose) {
    console.log('Database initialized and schema created');
  }

  // Read CSV file
  const csvData = readFileSync(options.file, 'utf8');

  // Parse CSV data
  const { records, errors } = await parseClockifyCsv(csvData);

  if (errors.length > 0) {
    console.error('CSV parsing errors:');
    errors.forEach((error, index) => {
      console.error(`  ${index + 1}: ${error}`);
    });
    // We might still want to process valid records, so don't exit here
  }

  if (options.verbose) {
    console.log(`Parsed ${records.length} records from CSV`);
  }

  if (options.dryRun) {
    if (options.verbose) {
      console.log('Dry run mode - no data imported');
    }
    db.close();
    return { imported: 0, skipped: 0 };
  }

  // Import records using transaction
  let importedCount = 0;
  let skippedCount = 0;
  const unsortedCategoryId = getOrCreateCategory(db, 'Unsorted'); // Create Unsorted category once

  const importResult = transaction(db, () => {
    for (const record of records) {
      try {
        // Skip records with missing required fields
        if (!record.project || !record.startDate || !record.startTime || !record.endDate || !record.endTime) {
          if (options.verbose) {
            console.warn(`Skipping record at line ${record.lineNumber} with missing required fields: project=${record.project}, startDate=${record.startDate}, startTime=${record.startTime}, endDate=${record.endDate}, endTime=${record.endTime}`);
          }
          skippedCount++;
          continue;
        }

        // Determine category and activity
        let categoryId;
        let activityName = record.task.trim();

        // Special case: if Task is empty, use Project name and Unsorted category
        if (!activityName) {
          activityName = record.project.trim();
          categoryId = unsortedCategoryId;
        } else {
          // Normal case: use Project as category, Task as activity
          categoryId = getOrCreateCategory(db, record.project.trim());
        }

        // Get or create activity
        const activityId = getOrCreateActivity(db, activityName, categoryId, record.project.trim());

        // Parse tags
        const tagIds: number[] = [];
        if (record.tags.trim()) {
          const tagNames = record.tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
          for (const tagName of tagNames) {
            const tagId = getOrCreateTag(db, tagName);
            tagIds.push(tagId);
          }
        }

        // Parse dates (convert from MM/DD/YYYY HH:mm to YYYY-MM-DD HH:mm:ss)
        const parseDateTime = (dateStr: string, timeStr: string): string => {
          const [month, day, year] = dateStr.split('/').map(part => part.padStart(2, '0'));
          const [hours, minutes] = timeStr.split(':').map(part => part.padStart(2, '0'));
          return `${year}-${month}-${day} ${hours}:${minutes}:00`;
        };

        const startTime = parseDateTime(record.startDate, record.startTime);
        const endTime = parseDateTime(record.endDate, record.endTime);

        // Check for duplicate
        const existingId = findDuplicateFact(db, activityId, startTime, endTime);
        if (existingId) {
          if (options.verbose) {
            console.warn(`Skipping duplicate fact at line ${record.lineNumber}: activity_id=${activityId}, start_time=${startTime}, end_time=${endTime}`);
          }
          skippedCount++;
          continue;
        }

        // Create fact object
        const fact: HamsterFact = {
          activity_id: activityId,
          start_time: startTime,
          end_time: endTime,
          description: record.description.trim()
        };

        // Insert fact and link tags
        insertFact(db, fact, tagIds);
        importedCount++;

        if (options.verbose && importedCount % 10 === 0) {
          console.log(`Imported ${importedCount} records...`);
        }
      } catch (error) {
        if (options.verbose) {
          console.error(`Error processing record at line ${record.lineNumber}:`, error);
        }
        skippedCount++;
      }
    }
    return { importedCount, skippedCount };
  });

  db.close();
  return { imported: importResult.importedCount, skipped: importResult.skippedCount };
}

// CLI setup (only run when executed directly, not when imported)
if (require.main === module) {
  const program = new Command();

  program
    .name('hamster-import')
    .description('Import Clockify CSV exports into Hamster SQLite database')
    .version('1.0.0');

  program
    .requiredOption('-d, --database <path>', 'Path to Hamster SQLite database file')
    .requiredOption('-f, --file <path>', 'Path to Clockify CSV export file')
    .option('-n, --dry-run', 'Parse and validate CSV without importing data')
    .option('-v, --verbose', 'Enable verbose output')
    .action(async (options) => {
      try {
        const result = await importClockifyCsv(options);
        console.log(`Import completed: ${result.imported} records imported, ${result.skipped} records skipped`);
      } catch (error) {
        console.error('Fatal error during import:', error);
        process.exit(1);
      }
    });

  program.parse();
}