import Database from 'better-sqlite3';
import { initializeDb, getOrCreateCategory, getOrCreateActivity, getOrCreateTag, insertFact, findDuplicateFact, transaction } from '../src/database';
import { HamsterFact } from '../src/types';

describe('Database Operations', () => {
  let db: ReturnType<typeof initializeDb>;

  beforeEach(() => {
    // Create an in-memory database
    db = initializeDb(':memory:');

    // Initialize schema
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
  });

  afterEach(() => {
    db.close();
  });

  describe('initializeDb', () => {
    it('should return a Database instance', () => {
      const dbInstance = initializeDb(':memory:');
      expect(dbInstance).toBeInstanceOf(Database);
      dbInstance.close();
    });
  });

  describe('getOrCreateCategory', () => {
    it('should return existing category id if category exists', () => {
      // Arrange: Insert a category
      const stmt = db.prepare('INSERT INTO categories (name, color_code, category_order) VALUES (?, ?, ?)');
      const info = stmt.run('Test Category', '#FFFFFF', 0);
      const expectedId = info.lastInsertRowid as number;

      // Act: Call getOrCreateCategory
      const actualId = getOrCreateCategory(db, 'Test Category');

      // Assert
      expect(actualId).toBe(expectedId);
    });

    it('should create new category if it does not exist', () => {
      // Act: Call getOrCreateCategory for a new category
      const actualId = getOrCreateCategory(db, 'New Category');

      // Assert
      expect(actualId).toBeGreaterThan(0);
      // Check that the category was inserted
      const stmt = db.prepare('SELECT * FROM categories WHERE id = ?');
      const row = stmt.get(actualId) as { id: number; name: string; color_code: string; category_order: number } | undefined;
      expect(row).toBeDefined();
      expect(row?.name).toBe('New Category');
    });

    it('should throw error for empty category name', () => {
      expect(() => getOrCreateCategory(db, '')).toThrow('Category name cannot be empty');
      expect(() => getOrCreateCategory(db, '   ')).toThrow('Category name cannot be empty');
    });
  });

  describe('getOrCreateActivity', () => {
    it('should return existing activity id if activity exists', () => {
      // Arrange: Insert a category and an activity
      const categoryId = getOrCreateCategory(db, 'Test Category');
      const stmt = db.prepare('INSERT INTO activities (name, category_id, work, deleted) VALUES (?, ?, ?, ?)');
      const info = stmt.run('Test Activity', categoryId, 1, 0);
      const expectedId = info.lastInsertRowid as number;

      // Act: Call getOrCreateActivity
      const actualId = getOrCreateActivity(db, 'Test Activity', categoryId, undefined);

      // Assert
      expect(actualId).toBe(expectedId);
    });

    it('should create new activity if it does not exist', () => {
      // Arrange: Insert a category
      const categoryId = getOrCreateCategory(db, 'Test Category');

      // Act: Call getOrCreateActivity for a new activity
      const actualId = getOrCreateActivity(db, 'New Activity', categoryId, undefined);

      // Assert
      expect(actualId).toBeGreaterThan(0);
      // Check that the activity was inserted
      const stmt = db.prepare('SELECT * FROM activities WHERE id = ?');
      const row = stmt.get(actualId) as { id: number; name: string; category_id: number; work: number; deleted: number } | undefined;
      expect(row).toBeDefined();
      expect(row?.name).toBe('New Activity');
      expect(row?.category_id).toBe(categoryId);
    });

    it('should handle empty task by using project name and Unsorted category', () => {
      // Arrange: Ensure Unsorted category exists (will be created by getOrCreateActivity)
      const projectName = 'Project1';

      // Act: Call getOrCreateActivity with empty task name and project name
      const actualId = getOrCreateActivity(db, '', 0, projectName); // categoryId is ignored when task is empty

      // Assert
      expect(actualId).toBeGreaterThan(0);
      // Check that the activity was inserted with the project name
      const activityStmt = db.prepare('SELECT * FROM activities WHERE id = ?');
      const activityRow = activityStmt.get(actualId) as { id: number; name: string; category_id: number; work: number; deleted: number } | undefined;
      expect(activityRow).toBeDefined();
      expect(activityRow?.name).toBe(projectName);

      // Check that the activity's category is the Unsorted category
      const unsortedCategoryId = getOrCreateCategory(db, 'Unsorted');
      expect(activityRow?.category_id).toBe(unsortedCategoryId);
    });

    it('should throw error for empty activity name when task is empty and no project name provided', () => {
      expect(() => getOrCreateActivity(db, '', 0)).toThrow('Activity name cannot be empty');
    });
  });

  describe('getOrCreateTag', () => {
    it('should return existing tag id if tag exists', () => {
      // Arrange: Insert a tag
      const stmt = db.prepare('INSERT INTO tags (name) VALUES (?)');
      const info = stmt.run('Test Tag');
      const expectedId = info.lastInsertRowid as number;

      // Act: Call getOrCreateTag
      const actualId = getOrCreateTag(db, 'Test Tag');

      // Assert
      expect(actualId).toBe(expectedId);
    });

    it('should create new tag if it does not exist', () => {
      // Act: Call getOrCreateTag for a new tag
      const actualId = getOrCreateTag(db, 'New Tag');

      // Assert
      expect(actualId).toBeGreaterThan(0);
      // Check that the tag was inserted
      const stmt = db.prepare('SELECT * FROM tags WHERE id = ?');
      const row = stmt.get(actualId) as { id: number; name: string } | undefined;
      expect(row).toBeDefined();
      expect(row?.name).toBe('New Tag');
    });

    it('should throw error for empty tag name', () => {
      expect(() => getOrCreateTag(db, '')).toThrow('Tag name cannot be empty');
      expect(() => getOrCreateTag(db, '   ')).toThrow('Tag name cannot be empty');
    });
  });

  describe('insertFact', () => {
    it('should insert fact and link tags', () => {
      // Arrange: Insert a category, activity, and two tags
      const categoryId = getOrCreateCategory(db, 'Test Category');
      const activityId = getOrCreateActivity(db, 'Test Activity', categoryId, undefined);
      const tag1Id = getOrCreateTag(db, 'Tag1');
      const tag2Id = getOrCreateTag(db, 'Tag2');

      const fact: HamsterFact = {
        activity_id: activityId,
        start_time: '2026-04-30 15:22:00',
        end_time: '2026-04-30 20:02:00',
        description: 'Test fact description'
      };

      // Act: Insert the fact and link tags
      const factId = insertFact(db, fact, [tag1Id, tag2Id]);

      // Assert
      expect(factId).toBeGreaterThan(0);
      // Check that the fact was inserted
      const factStmt = db.prepare('SELECT * FROM facts WHERE id = ?');
      const factRow = factStmt.get(factId) as { id: number; activity_id: number; start_time: string; end_time: string; description: string } | undefined;
      expect(factRow).toBeDefined();
      expect(factRow?.activity_id).toBe(activityId);
      expect(factRow?.start_time).toBe(fact.start_time);
      expect(factRow?.end_time).toBe(fact.end_time);
      expect(factRow?.description).toBe(fact.description);

      // Check that the fact_tags links were created
      const tagLinksStmt = db.prepare('SELECT tag_id FROM fact_tags WHERE fact_id = ?');
      const tagLinks = tagLinksStmt.all(factId);
      expect(tagLinks.length).toBe(2);
      const tagIds = tagLinks.map((row: any) => row.tag_id).sort();
      expect(tagIds).toEqual([tag1Id, tag2Id].sort());
    });

    it('should not duplicate tags when inserting fact with existing tags', () => {
      // Arrange: Insert a category, activity, and a tag
      const categoryId = getOrCreateCategory(db, 'Test Category');
      const activityId = getOrCreateActivity(db, 'Test Activity', categoryId, undefined);
      const tagId = getOrCreateTag(db, 'Test Tag');

      const fact: HamsterFact = {
        activity_id: activityId,
        start_time: '2026-04-30 15:22:00',
        end_time: '2026-04-30 20:02:00',
        description: 'Test fact description'
      };

      // Act: Insert the fact twice with the same tag
      insertFact(db, fact, [tagId]);
      const factId2 = insertFact(db, fact, [tagId]);

      // Assert: Two facts should be created
      expect(factId2).toBeGreaterThan(0);
      // Check that the tag is linked to both facts (no duplication of the tag itself)
      const tagCountStmt = db.prepare('SELECT COUNT(*) as count FROM tags WHERE name = ?');
      const tagCountRow = tagCountStmt.get('Test Tag') as { count: number } | undefined;
      expect(tagCountRow?.count).toBe(1); // Only one tag should exist

      // Check that each fact has a link to the tag
      const factTagsCountStmt = db.prepare('SELECT COUNT(*) as count FROM fact_tags WHERE tag_id = ?');
      const factTagsCountRow = factTagsCountStmt.get(tagId) as { count: number } | undefined;
      expect(factTagsCountRow?.count).toBe(2); // Two links (one for each fact)
    });

    it('should insert fact with no tags', () => {
      // Arrange: Insert a category and activity
      const categoryId = getOrCreateCategory(db, 'Test Category');
      const activityId = getOrCreateActivity(db, 'Test Activity', categoryId, undefined);

      const fact: HamsterFact = {
        activity_id: activityId,
        start_time: '2026-04-30 15:22:00',
        end_time: '2026-04-30 20:02:00',
        description: 'Test fact description'
      };

      // Act: Insert the fact with no tags
      const factId = insertFact(db, fact, []);

      // Assert
      expect(factId).toBeGreaterThan(0);
      // Check that the fact was inserted
      const factStmt = db.prepare('SELECT * FROM facts WHERE id = ?');
      const factRow = factStmt.get(factId) as { id: number; activity_id: number; start_time: string; end_time: string; description: string } | undefined;
      expect(factRow).toBeDefined();
      expect(factRow?.activity_id).toBe(activityId);

      // Check that no fact_tags links were created
      const tagLinksStmt = db.prepare('SELECT COUNT(*) as count FROM fact_tags WHERE fact_id = ?');
      const countRow = tagLinksStmt.get(factId) as { count: number } | undefined;
      expect(countRow?.count).toBe(0);
    });
  });

  describe('findDuplicateFact', () => {
    it('should return fact id if duplicate exists', () => {
      // Arrange: Insert a category, activity, and fact
      const categoryId = getOrCreateCategory(db, 'Test Category');
      const activityId = getOrCreateActivity(db, 'Test Activity', categoryId, undefined);
      const startTime = '2026-04-30 15:22:00';
      const endTime = '2026-04-30 20:02:00';
      const fact: HamsterFact = {
        activity_id: activityId,
        start_time: startTime,
        end_time: endTime,
        description: 'Test fact'
      };
      insertFact(db, fact, []);

      // Act: Check for duplicate
      const duplicateId = findDuplicateFact(db, activityId, startTime, endTime);

      // Assert
      expect(duplicateId).toBeGreaterThan(0);
    });

    it('should return undefined if no duplicate exists', () => {
      // Arrange: Insert a category and activity but no fact
      const categoryId = getOrCreateCategory(db, 'Test Category');
      const activityId = getOrCreateActivity(db, 'Test Activity', categoryId, undefined);
      const startTime = '2026-04-30 15:22:00';
      const endTime = '2026-04-30 20:02:00';

      // Act: Check for duplicate
      const duplicateId = findDuplicateFact(db, activityId, startTime, endTime);

      // Assert
      expect(duplicateId).toBeUndefined();
    });
  });

  describe('transaction', () => {
    it('should execute function within a transaction', () => {
      // Arrange: Track if function was called
      let called = false;

      // Act: Execute transaction
      const result = transaction(db, () => {
        called = true;
        return 'test result';
      });

      // Assert
      expect(called).toBe(true);
      expect(result).toBe('test result');
    });

    it('should rollback on error', () => {
      let categoryId: number | undefined;
      const initialCount = db.prepare('SELECT COUNT(*) as count FROM categories').get() as { count: number };

      // Act: Try to insert within a transaction that throws
      try {
        transaction(db, () => {
          categoryId = getOrCreateCategory(db, 'Transaction Test');
          throw new Error('Simulated error');
        });
      } catch (e) {
        // Expected
      }

      // Assert: The transaction should have been rolled back
      const finalCount = db.prepare('SELECT COUNT(*) as count FROM categories').get() as { count: number };
      expect(finalCount.count).toBe(initialCount.count);
    });
  });
});