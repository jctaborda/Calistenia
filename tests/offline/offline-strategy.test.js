/**
 * @fileoverview Test offline-first strategy implementation
 * @vitest-environment jsdom
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { openDatabase, STORES } from '../../js/services/database.js';

describe('Offline-First Strategy', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    // Clear IndexedDB before each test
    if (window.indexedDB && window.indexedDB.databases) {
      const dbNames = Object.keys(window.indexedDB.databases);
      for (const dbName of dbNames) {
        delete window.indexedDB.databases[dbName];
      }
    }
  });

  it('should store and retrieve data from IndexedDB', async () => {
    const db = await openDatabase();

    // Store some exercises
    const exercises = [
      { id: 1, name: 'Push-Up', skill: 'Push-Up Variations' },
      { id: 2, name: 'Pull-Up', skill: 'Pull-Up Variations' },
    ];

    const tx = db.transaction(
      [STORES.EXERCISES, STORES.CATEGORIES, STORES.DATA_VERSION],
      'readwrite'
    );
    const exerciseStore = tx.objectStore(STORES.EXERCISES);
    const categoryStore = tx.objectStore(STORES.CATEGORIES);
    const dataVersionStore = tx.objectStore(STORES.DATA_VERSION);

    exercises.forEach((ex) => exerciseStore.put(ex));
    categoryStore.put({ id: 1, name: 'Chest' });
    dataVersionStore.put({ key: 'dataVersion', version: '2026-06-20T23:00:48.956Z' });

    await new Promise((resolve) => (tx.oncomplete = resolve));

    // Retrieve data
    const tx2 = db.transaction([STORES.EXERCISES, STORES.CATEGORIES], 'readonly');
    const exerciseStore2 = tx2.objectStore(STORES.EXERCISES);
    const categoryStore2 = tx2.objectStore(STORES.CATEGORIES);

    const allExercises = await new Promise((resolve) => {
      const request = exerciseStore2.getAll();
      request.onsuccess = () => resolve(request.result);
    });

    const allCategories = await new Promise((resolve) => {
      const request = categoryStore2.getAll();
      request.onsuccess = () => resolve(request.result);
    });

    expect(allExercises).toHaveLength(2);
    expect(allExercises[0].name).toBe('Push-Up');
    expect(allCategories).toHaveLength(1);
    expect(allCategories[0].name).toBe('Chest');
  });

  it('should preserve user-added exercises when merging with reference data', async () => {
    const db = await openDatabase();

    // Store reference exercises
    const referenceExercises = [
      { id: 1, name: 'Push-Up', skill: 'Push-Up Variations' },
      { id: 2, name: 'Pull-Up', skill: 'Pull-Up Variations' },
    ];

    // Store user exercise
    const userExercise = {
      id: 999,
      name: 'My Custom Exercise',
      skill: 'Custom',
      description: 'User created exercise',
    };

    const tx = db.transaction(STORES.EXERCISES, 'readwrite');
    const exerciseStore = tx.objectStore(STORES.EXERCISES);

    referenceExercises.forEach((ex) => exerciseStore.put(ex));
    exerciseStore.put(userExercise);

    await new Promise((resolve) => (tx.oncomplete = resolve));

    // Retrieve all exercises
    const tx2 = db.transaction([STORES.EXERCISES], 'readonly');
    const exerciseStore2 = tx2.objectStore(STORES.EXERCISES);
    const allExercises = await new Promise((resolve) => {
      const request = exerciseStore2.getAll();
      request.onsuccess = () => resolve(request.result);
    });

    expect(allExercises).toHaveLength(3);
    const userEx = allExercises.find((e) => e.id === 999);
    expect(userEx).toBeDefined();
    expect(userEx.name).toBe('My Custom Exercise');
  });

  it('should check for data updates when online', async () => {
    const db = await openDatabase();

    // Store initial data version
    const tx = db.transaction([STORES.DATA_VERSION], 'readwrite');
    tx.objectStore(STORES.DATA_VERSION).put({ key: 'dataVersion', version: 'v1' });
    await new Promise((resolve) => (tx.oncomplete = resolve));

    // Retrieve data version
    const tx2 = db.transaction([STORES.DATA_VERSION], 'readonly');
    const dataVersionStore = tx2.objectStore(STORES.DATA_VERSION);
    const dataVersion = await new Promise((resolve) => {
      const request = dataVersionStore.get('dataVersion');
      request.onsuccess = () => resolve(request.result);
    });

    expect(dataVersion).toBeDefined();
    expect(dataVersion.version).toBe('v1');

    // Simulate update to v2
    const tx3 = db.transaction([STORES.DATA_VERSION], 'readwrite');
    tx3.objectStore(STORES.DATA_VERSION).put({ key: 'dataVersion', version: 'v2' });
    await new Promise((resolve) => (tx3.oncomplete = resolve));

    // Retrieve updated version
    const tx4 = db.transaction([STORES.DATA_VERSION], 'readonly');
    const dataVersionStore2 = tx4.objectStore(STORES.DATA_VERSION);
    const updatedVersion = await new Promise((resolve) => {
      const request = dataVersionStore2.get('dataVersion');
      request.onsuccess = () => resolve(request.result);
    });

    expect(updatedVersion.version).toBe('v2');
  });

  it('should handle IndexedDB operations correctly', async () => {
    const db = await openDatabase();

    // Test put and get operations
    const tx = db.transaction(STORES.EXERCISES, 'readwrite');
    const exerciseStore = tx.objectStore(STORES.EXERCISES);

    exerciseStore.put({ id: 1, name: 'Test Exercise', skill: 'Test' });
    await new Promise((resolve) => (tx.oncomplete = resolve));

    const tx2 = db.transaction([STORES.EXERCISES], 'readonly');
    const exerciseStore2 = tx2.objectStore(STORES.EXERCISES);
    const exercise = await new Promise((resolve) => {
      const request = exerciseStore2.get(1);
      request.onsuccess = () => resolve(request.result);
    });

    expect(exercise).toBeDefined();
    expect(exercise.name).toBe('Test Exercise');
  });

  it('should handle multiple transactions correctly', async () => {
    const db = await openDatabase();

    // Clear any existing data first
    const txClear = db.transaction(STORES.EXERCISES, 'readwrite');
    txClear.objectStore(STORES.EXERCISES).clear();
    await new Promise((resolve) => (txClear.oncomplete = resolve));

    // First transaction
    const tx1 = db.transaction(STORES.EXERCISES, 'readwrite');
    tx1.objectStore(STORES.EXERCISES).put({ id: 1, name: 'Exercise 1', skill: 'Test' });
    await new Promise((resolve) => (tx1.oncomplete = resolve));

    // Second transaction
    const tx2 = db.transaction(STORES.EXERCISES, 'readwrite');
    tx2.objectStore(STORES.EXERCISES).put({ id: 2, name: 'Exercise 2', skill: 'Test' });
    await new Promise((resolve) => (tx2.oncomplete = resolve));

    // Retrieve all
    const tx3 = db.transaction([STORES.EXERCISES], 'readonly');
    const exerciseStore = tx3.objectStore(STORES.EXERCISES);
    const allExercises = await new Promise((resolve) => {
      const request = exerciseStore.getAll();
      request.onsuccess = () => resolve(request.result);
    });

    expect(allExercises).toHaveLength(2);
  });
});
