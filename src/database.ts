import Database from 'better-sqlite3';
import { HamsterCategory, HamsterActivity, HamsterTag, HamsterFact } from './types';

/**
 * Initializes the database connection.
 * If the database file does not exist, it will be created.
 * @param dbPath Path to the SQLite database file
 * @returns Database instance
 */
export function initializeDb(dbPath: string): Database.Database {
  return new Database(dbPath);
}

/**
 * Creates the database schema if it doesn't already exist.
 * @param db Database instance
 */
export function createSchema(db: Database.Database): void {
  // Check if the categories table exists (if not, we assume no tables exist)
  const tableExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='categories'").get();
  if (!tableExists) {
    // Create the schema
    db.exec(`
      CREATE TABLE categories (
        id INTEGER PRIMARY KEY,
        name VARCHAR2(500),
        color_code VARCHAR2(50),
        category_order INTEGER
      );
      CREATE TABLE activities (
        id INTEGER PRIMARY KEY,
        name VARCHAR2(500),
        category_id INTEGER,
        work INTEGER,
        deleted INTEGER,
        FOREIGN KEY (category_id) REFERENCES categories(id)
      );
      CREATE TABLE tags (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL
      );
      CREATE TABLE facts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        activity_id INTEGER,
        start_time TIMESTAMP,
        end_time TIMESTAMP,
        description VARCHAR2,
        FOREIGN KEY (activity_id) REFERENCES activities(id)
      );
      CREATE TABLE fact_tags (
        fact_id INTEGER,
        tag_id INTEGER,
        FOREIGN KEY (fact_id) REFERENCES facts(id),
        FOREIGN KEY (tag_id) REFERENCES tags(id)
      );
    `);
  }
}

/**
 * Gets the ID of an existing category or creates a new one if it doesn't exist.
 * @param db Database instance
 * @param name Category name
 * @returns Category ID
 */
export function getOrCreateCategory(db: Database.Database, name: string): number {
  // Trim the name and handle empty strings
  const trimmedName = name.trim();
  if (trimmedName === '') {
    throw new Error('Category name cannot be empty');
  }

  // Try to find existing category
  const stmt = db.prepare('SELECT id FROM categories WHERE name = ?');
  const row = stmt.get(trimmedName) as { id: number } | undefined;
  if (row) {
    return row.id;
  }

  // Create new category
  const insertStmt = db.prepare('INSERT INTO categories (name, color_code, category_order) VALUES (?, ?, ?)');
  const info = insertStmt.run(trimmedName, '#FFFFFF', 0);
  return info.lastInsertRowid as number;
}

/**
 * Gets the ID of an existing activity or creates a new one if it doesn't exist.
 * Special case: if taskName is empty, use projectName as the activity name and 
 * assign it to the "Unsorted" category.
 * @param db Database instance
 * @param taskName Activity/task name from Clockify (can be empty)
 * @param categoryId Category ID (ignored if taskName is empty)
 * @param projectName Project name to use as activity name when taskName is empty
 * @returns Activity ID
 */
export function getOrCreateActivity(db: Database.Database, taskName: string, categoryId: number, projectName?: string): number {
  // Handle special case: empty task name
  if (taskName.trim() === '') {
    if (!projectName || projectName.trim() === '') {
      throw new Error('Activity name cannot be empty when task is empty and no project name provided');
    }
    
    // Use project name as activity name
    const activityName = projectName.trim();
    
    // Get or create the "Unsorted" category
    const unsortedCategoryId = getOrCreateCategory(db, 'Unsorted');
    
    // Try to find existing activity with this name in the Unsorted category
    const stmt = db.prepare('SELECT id FROM activities WHERE name = ? AND category_id = ?');
    const row = stmt.get(activityName, unsortedCategoryId) as { id: number } | undefined;
    if (row) {
      return row.id;
    }
    
    // Create new activity in Unsorted category
    const insertStmt = db.prepare('INSERT INTO activities (name, category_id, work, deleted) VALUES (?, ?, ?, ?)');
    const info = insertStmt.run(activityName, unsortedCategoryId, 1, 0);
    return info.lastInsertRowid as number;
  }
  
  // Normal case: taskName is not empty
  const trimmedTaskName = taskName.trim();
  if (trimmedTaskName === '') {
    throw new Error('Activity name cannot be empty');
  }

  // Try to find existing activity
  const stmt = db.prepare('SELECT id FROM activities WHERE name = ? AND category_id = ?');
  const row = stmt.get(trimmedTaskName, categoryId) as { id: number } | undefined;
  if (row) {
    return row.id;
  }

  // Create new activity
  const insertStmt = db.prepare('INSERT INTO activities (name, category_id, work, deleted) VALUES (?, ?, ?, ?)');
  const info = insertStmt.run(trimmedTaskName, categoryId, 1, 0);
  return info.lastInsertRowid as number;
}

/**
 * Gets the ID of an existing tag or creates a new one if it doesn't exist.
 * @param db Database instance
 * @param name Tag name
 * @returns Tag ID
 */
export function getOrCreateTag(db: Database.Database, name: string): number {
  // Trim the name and handle empty strings
  const trimmedName = name.trim();
  if (trimmedName === '') {
    throw new Error('Tag name cannot be empty');
  }

  // Try to find existing tag
  const stmt = db.prepare('SELECT id FROM tags WHERE name = ?');
  const row = stmt.get(trimmedName) as { id: number } | undefined;
  if (row) {
    return row.id;
  }

  // Create new tag
  const insertStmt = db.prepare('INSERT INTO tags (name) VALUES (?)');
  const info = insertStmt.run(trimmedName);
  return info.lastInsertRowid as number;
}

/**
 * Executes a function within a transaction.
 * @param db Database instance
 * @param fn Function to execute within the transaction
 * @returns Return value of the function
 */
export function transaction<T>(db: Database.Database, fn: () => T): T {
  const tx = db.transaction(fn);
  return tx();
}

/**
 * Checks if a fact with the same start/end/activity already exists.
 * @param db Database instance
 * @param activityId Activity ID
 * @param startTime Start time
 * @param endTime End time
 * @returns Fact ID if duplicate exists, undefined otherwise
 */
export function findDuplicateFact(
  db: Database.Database,
  activityId: number,
  startTime: string,
  endTime: string
): number | undefined {
  const stmt = db.prepare(
    'SELECT id FROM facts WHERE activity_id = ? AND start_time = ? AND end_time = ?'
  );
  const row = stmt.get(activityId, startTime, endTime) as { id: number } | undefined;
  return row?.id;
}

/**
 * Inserts a fact (time entry) and links it to tags.
 * @param db Database instance
 * @param fact Fact object containing activity_id, start_time, end_time, and description
 * @param tagIds Array of tag IDs to link to the fact
 * @returns Fact ID
 */
export function insertFact(db: Database.Database, fact: HamsterFact, tagIds: number[]): number {
  // Insert the fact
  const factStmt = db.prepare('INSERT INTO facts (activity_id, start_time, end_time, description) VALUES (?, ?, ?, ?)');
  const factInfo = factStmt.run(fact.activity_id, fact.start_time, fact.end_time, fact.description);
  const factId = factInfo.lastInsertRowid as number;

  // Link fact to tags
  if (tagIds.length > 0) {
    const tagStmt = db.prepare('INSERT INTO fact_tags (fact_id, tag_id) VALUES (?, ?)');
    for (const tagId of tagIds) {
      tagStmt.run(factId, tagId);
    }
  }

  return factId;
}