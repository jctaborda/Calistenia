// Tests for data cache optimizations (H-04)
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  initializeDataCache,
  isCacheStale,
  syncDataCache,
  clearDataCache,
  getDataFilename,
  getCachedData,
} from '../../js/services/data-cache.js';
import * as database from '../../js/services/database.js';
import { setLocale, getLocale } from '../../js/i18n.js';

describe('Data Cache Optimizations', () => {
  beforeEach(() => {
    // Reset modules to clear cache state
    vi.resetModules();
    
    // Mock localStorage
    const localStorageMock = {
      store: {},
      getItem: vi.fn((key) => localStorageMock.store[key] || null),
      setItem: vi.fn((key, value) => {
        localStorageMock.store[key] = String(value);
      }),
      removeItem: vi.fn((key) => {
        delete localStorageMock.store[key];
      }),
      clear: vi.fn(() => {
        localStorageMock.store = {};
      }),
    };
    Object.defineProperty(window, 'localStorage', {
      value: localStorageMock,
      writable: true,
    });

    // Mock fetch
    global.fetch = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Lightweight Version Endpoint', () => {
    it('should use data-version.json instead of data.json for version checks', async () => {
      // Mock successful version fetch
      global.fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ dataVersion: '2026-07-22T22:31:56.540Z' }),
      });

      // Mock database calls
      vi.spyOn(database, 'loadDataVersion').mockResolvedValue('2026-07-22T22:31:56.540Z');
      vi.spyOn(database, 'exercisesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'routinesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'categoriesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'equipmentLoad').mockResolvedValue([]);
      vi.spyOn(database, 'musclesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'difficultiesLoad').mockResolvedValue([]);

      const stale = await isCacheStale();

      // Verify fetch was called with version file, not data file
      expect(global.fetch).toHaveBeenCalled();
      const fetchCall = global.fetch.mock.calls[0][0];
      expect(fetchCall).toContain('data-version.json');
      expect(fetchCall).not.toContain('data.json');
      
      // Version should match, so not stale
      expect(stale).toBe(false);
    });

    it('should detect stale cache when versions differ', async () => {
      // Mock version fetch with different version
      global.fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ dataVersion: '2026-07-23T10:00:00.000Z' }),
      });

      // Mock database with old version
      vi.spyOn(database, 'loadDataVersion').mockResolvedValue('2026-07-22T22:31:56.540Z');
      vi.spyOn(database, 'exercisesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'routinesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'categoriesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'equipmentLoad').mockResolvedValue([]);
      vi.spyOn(database, 'musclesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'difficultiesLoad').mockResolvedValue([]);

      const stale = await isCacheStale();

      expect(stale).toBe(true);
    });

    it('should handle Spanish locale version file', async () => {
      // Set locale to Spanish - use the imported setLocale function
      localStorage.setItem('locale', 'es');
      setLocale('es'); // This will update the cached locale

      global.fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ dataVersion: '2026-07-22T22:31:56.540Z' }),
      });

      vi.spyOn(database, 'loadDataVersion').mockResolvedValue('2026-07-22T22:31:56.540Z');
      vi.spyOn(database, 'exercisesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'routinesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'categoriesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'equipmentLoad').mockResolvedValue([]);
      vi.spyOn(database, 'musclesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'difficultiesLoad').mockResolvedValue([]);

      await isCacheStale();

      const fetchCall = global.fetch.mock.calls[0][0];
      expect(fetchCall).toContain('data-version-es.json');
    });
  });

  describe('Background Sync Persistence', () => {
    it('should persist background updates to IndexedDB when version changes', async () => {
      const oldVersion = '2026-07-22T22:31:56.540Z';
      const newVersion = '2026-07-23T10:00:00.000Z';

      // Mock existing cached data
      vi.spyOn(database, 'exercisesLoad').mockResolvedValue([
        { id: 1, name: 'Push-Up' },
      ]);
      vi.spyOn(database, 'routinesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'categoriesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'equipmentLoad').mockResolvedValue([]);
      vi.spyOn(database, 'musclesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'difficultiesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'loadDataVersion').mockResolvedValue(oldVersion);

      // Mock store functions
      vi.spyOn(database, 'storeExercises').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeRoutines').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeCategories').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeEquipment').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeMuscles').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeDifficulties').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeDataVersion').mockResolvedValue(undefined);

      // Mock fetch with new version
      global.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          exercises: [{ id: 1, name: 'Push-Up' }, { id: 2, name: 'Pull-Up' }],
          routines: [],
          categories: [],
          equipment: [],
          muscles: [],
          difficulties: [],
          dataVersion: newVersion,
        }),
      });

      // Initialize cache
      await initializeDataCache();

      // Wait for background fetch to complete
      await new Promise(resolve => setTimeout(resolve, 100));

      // Verify that store functions were called with new data
      expect(database.storeExercises).toHaveBeenCalled();
      expect(database.storeDataVersion).toHaveBeenCalledWith(newVersion);
    });

    it('should not persist when version is unchanged', async () => {
      const version = '2026-07-22T22:31:56.540Z';

      // Mock existing cached data
      vi.spyOn(database, 'exercisesLoad').mockResolvedValue([
        { id: 1, name: 'Push-Up' },
      ]);
      vi.spyOn(database, 'routinesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'categoriesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'equipmentLoad').mockResolvedValue([]);
      vi.spyOn(database, 'musclesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'difficultiesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'loadDataVersion').mockResolvedValue(version);

      // Mock store functions
      vi.spyOn(database, 'storeExercises').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeDataVersion').mockResolvedValue(undefined);

      // Mock fetch with same version
      global.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          exercises: [{ id: 1, name: 'Push-Up' }],
          routines: [],
          categories: [],
          equipment: [],
          muscles: [],
          difficulties: [],
          dataVersion: version,
        }),
      });

      await initializeDataCache();

      // Wait for background fetch
      await new Promise(resolve => setTimeout(resolve, 100));

      // Verify store functions were NOT called (version unchanged)
      expect(database.storeExercises).not.toHaveBeenCalled();
      expect(database.storeDataVersion).not.toHaveBeenCalled();
    });
  });

  describe('Cache Clearing', () => {
    it('should clear data_version when clearing cache', async () => {
      vi.spyOn(database, 'storeExercises').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeCategories').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeEquipment').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeMuscles').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeDifficulties').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeRoutines').mockResolvedValue(undefined);
      const storeDataVersionSpy = vi.spyOn(database, 'storeDataVersion').mockResolvedValue(undefined);

      await clearDataCache();

      // Verify data_version was cleared
      expect(storeDataVersionSpy).toHaveBeenCalledWith(null);
    });

    it('should reset cache state after clearing', async () => {
      vi.spyOn(database, 'storeExercises').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeCategories').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeEquipment').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeMuscles').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeDifficulties').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeRoutines').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeDataVersion').mockResolvedValue(undefined);

      await clearDataCache();

      const cachedData = getCachedData();
      expect(cachedData).toBeNull();
    });
  });

  describe('Request Deduplication', () => {
    it('should deduplicate concurrent fetch requests', async () => {
      const mockData = {
        exercises: [],
        routines: [],
        categories: [],
        equipment: [],
        muscles: [],
        difficulties: [],
        dataVersion: '2026-07-22T22:31:56.540Z',
      };

      global.fetch.mockResolvedValue({
        ok: true,
        json: async () => mockData,
      });

      vi.spyOn(database, 'exercisesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'routinesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'categoriesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'equipmentLoad').mockResolvedValue([]);
      vi.spyOn(database, 'musclesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'difficultiesLoad').mockResolvedValue([]);
      vi.spyOn(database, 'loadDataVersion').mockResolvedValue(null);

      // Mock store functions
      vi.spyOn(database, 'storeExercises').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeRoutines').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeCategories').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeEquipment').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeMuscles').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeDifficulties').mockResolvedValue(undefined);
      vi.spyOn(database, 'storeDataVersion').mockResolvedValue(undefined);

      // Trigger multiple concurrent initializations
      const promises = [
        initializeDataCache(),
        initializeDataCache(),
        initializeDataCache(),
      ];

      await Promise.all(promises);

      // Verify fetch was only called once (deduplication)
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('Locale Switching', () => {
    it('should use correct data file for each locale', async () => {
      // Set to English
      setLocale('en');
      expect(getDataFilename()).toContain('data.json');
      expect(getDataFilename()).not.toContain('data-es.json');

      // Set to Spanish
      setLocale('es');
      expect(getDataFilename()).toContain('data-es.json');
    });
  });
});