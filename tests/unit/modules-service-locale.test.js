import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  loadModules,
  saveModules,
  getModuleById,
  addModule,
  updateModule,
  deleteModule,
} from '../../js/services/modules-service.js';
import { storeModules, modulesLoad } from '../../js/services/database.js';
import { getLocale } from '../../js/i18n.js';

// Mock the i18n module
vi.mock('../../js/i18n.js', () => ({
  getLocale: vi.fn(() => 'en'),
}));

// Mock fetch
global.fetch = vi.fn();

describe('Modules Service - Locale-Aware Loading', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('loadModules() - Locale Awareness', () => {
    it('should return English modules when locale is EN', async () => {
      getLocale.mockReturnValue('en');

      const enModules = [{ id: 1, name: 'Push-Up Progression' }];
      const esModules = [{ id: 1, name: 'Progresión de Flexiones' }];

      // Store both locales in IndexedDB
      await storeModules({
        en: { modules: enModules },
        es: { modules: esModules },
      });

      const result = await loadModules();

      expect(result).toEqual(enModules);
      expect(result[0].name).toBe('Push-Up Progression');
    });

    it('should return Spanish modules when locale is ES', async () => {
      getLocale.mockReturnValue('es');

      const enModules = [{ id: 1, name: 'Push-Up Progression' }];
      const esModules = [{ id: 1, name: 'Progresión de Flexiones' }];

      // Store both locales in IndexedDB
      await storeModules({
        en: { modules: enModules },
        es: { modules: esModules },
      });

      const result = await loadModules();

      expect(result).toEqual(esModules);
      expect(result[0].name).toBe('Progresión de Flexiones');
    });

    it('should fetch both locale files on first run (empty IndexedDB)', async () => {
      getLocale.mockReturnValue('es');

      const enData = { modules: [{ id: 1, name: 'Push-Up Progression' }] };
      const esData = { modules: [{ id: 1, name: 'Progresión de Flexiones' }] };

      // Mock fetch to return both locale files
      global.fetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => enData,
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => esData,
        });

      const result = await loadModules();

      // Should return Spanish modules (current locale)
      expect(result).toEqual(esData.modules);

      // Should have fetched both files
      expect(global.fetch).toHaveBeenCalledTimes(2);
      expect(global.fetch).toHaveBeenCalledWith('data/skill-modules.json');
      expect(global.fetch).toHaveBeenCalledWith('data/skill-modules-es.json');

      // Should have stored both locales in IndexedDB
      const cached = await modulesLoad();
      expect(cached.en).toEqual(enData.modules);
      expect(cached.es).toEqual(esData.modules);
    });

    it('should not loop on first run in Spanish (EN data exists after first load)', async () => {
      getLocale.mockReturnValue('es');

      const enData = { modules: [{ id: 1, name: 'Push-Up Progression' }] };
      const esData = { modules: [{ id: 1, name: 'Progresión de Flexiones' }] };

      // Mock fetch to return both locale files
      global.fetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => enData,
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => esData,
        });

      // First call - should fetch and store both locales
      const result1 = await loadModules();
      expect(result1).toEqual(esData.modules);
      expect(global.fetch).toHaveBeenCalledTimes(2);

      // Second call - should use cached data, not fetch again
      global.fetch.mockClear();
      const result2 = await loadModules();
      expect(result2).toEqual(esData.modules);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('should handle corrupted data (EN exists, ES missing)', async () => {
      getLocale.mockReturnValue('es');

      // Store only EN data (corrupted state)
      await storeModules({
        en: { modules: [{ id: 1, name: 'Push-Up Progression' }] },
        es: { modules: [] },
      });

      const enData = { modules: [{ id: 1, name: 'Push-Up Progression' }] };
      const esData = { modules: [{ id: 1, name: 'Progresión de Flexiones' }] };

      // Mock fetch for migration
      global.fetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => enData,
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => esData,
        });

      const result = await loadModules();

      // Should have migrated and returned ES modules
      expect(result).toEqual(esData.modules);

      // Should have fetched both files for migration
      expect(global.fetch).toHaveBeenCalledTimes(2);

      // Should have both locales stored now
      const cached = await modulesLoad();
      expect(cached.en).toEqual(enData.modules);
      expect(cached.es).toEqual(esData.modules);
    });

    it('should handle corrupted data (ES exists, EN missing)', async () => {
      getLocale.mockReturnValue('en');

      // Store only ES data (corrupted state)
      await storeModules({
        en: { modules: [] },
        es: { modules: [{ id: 1, name: 'Progresión de Flexiones' }] },
      });

      const enData = { modules: [{ id: 1, name: 'Push-Up Progression' }] };
      const esData = { modules: [{ id: 1, name: 'Progresión de Flexiones' }] };

      // Mock fetch for migration
      global.fetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => enData,
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => esData,
        });

      const result = await loadModules();

      // Should have migrated and returned EN modules
      expect(result).toEqual(enData.modules);

      // Should have fetched both files for migration
      expect(global.fetch).toHaveBeenCalledTimes(2);

      // Should have both locales stored now
      const cached = await modulesLoad();
      expect(cached.en).toEqual(enData.modules);
      expect(cached.es).toEqual(esData.modules);
    });
  });

  describe('saveModules() - Locale Preservation', () => {
    it('should preserve both locales when saving EN modules', async () => {
      getLocale.mockReturnValue('en');

      const initialEn = [{ id: 1, name: 'Push-Up Progression' }];
      const initialEs = [{ id: 1, name: 'Progresión de Flexiones' }];

      await storeModules({
        en: { modules: initialEn },
        es: { modules: initialEs },
      });

      const updatedEn = [
        { id: 1, name: 'Push-Up Progression Updated' },
        { id: 2, name: 'Dip Mastery' },
      ];

      await saveModules(updatedEn);

      const cached = await modulesLoad();

      // EN should be updated
      expect(cached.en).toEqual(updatedEn);

      // ES should be preserved
      expect(cached.es).toEqual(initialEs);
    });

    it('should preserve both locales when saving ES modules', async () => {
      getLocale.mockReturnValue('es');

      const initialEn = [{ id: 1, name: 'Push-Up Progression' }];
      const initialEs = [{ id: 1, name: 'Progresión de Flexiones' }];

      await storeModules({
        en: { modules: initialEn },
        es: { modules: initialEs },
      });

      const updatedEs = [
        { id: 1, name: 'Progresión de Flexiones Actualizada' },
        { id: 2, name: 'Dominadas' },
      ];

      await saveModules(updatedEs);

      const cached = await modulesLoad();

      // ES should be updated
      expect(cached.es).toEqual(updatedEs);

      // EN should be preserved
      expect(cached.en).toEqual(initialEn);
    });

    it('should allow explicit locale parameter', async () => {
      getLocale.mockReturnValue('en');

      const initialEn = [{ id: 1, name: 'Push-Up Progression' }];
      const initialEs = [{ id: 1, name: 'Progresión de Flexiones' }];

      await storeModules({
        en: { modules: initialEn },
        es: { modules: initialEs },
      });

      const updatedEs = [{ id: 1, name: 'Progresión de Flexiones Actualizada' }];

      // Save to ES even though current locale is EN
      await saveModules(updatedEs, 'es');

      const cached = await modulesLoad();

      // ES should be updated
      expect(cached.es).toEqual(updatedEs);

      // EN should be preserved
      expect(cached.en).toEqual(initialEn);
    });
  });

  describe('CRUD Operations - Locale Awareness', () => {
    it('should load locale-appropriate modules in getModuleById', async () => {
      getLocale.mockReturnValue('es');

      const enModules = [{ id: 1, name: 'Push-Up Progression' }];
      const esModules = [{ id: 1, name: 'Progresión de Flexiones' }];

      await storeModules({
        en: { modules: enModules },
        es: { modules: esModules },
      });

      const module = await getModuleById(1);

      expect(module.name).toBe('Progresión de Flexiones');
    });

    it('should add module to correct locale', async () => {
      getLocale.mockReturnValue('es');

      const initialEs = [{ id: 1, name: 'Progresión de Flexiones' }];

      await storeModules({
        en: { modules: [] },
        es: { modules: initialEs },
      });

      const newModule = { name: 'Nueva Módulo', description: 'Test' };
      await addModule(newModule);

      const cached = await modulesLoad();

      // Should have added to ES
      expect(cached.es).toHaveLength(2);
      expect(cached.es[1].name).toBe('Nueva Módulo');

      // EN should still be empty
      expect(cached.en).toHaveLength(0);
    });

    it('should update module in correct locale', async () => {
      getLocale.mockReturnValue('en');

      const initialEn = [{ id: 1, name: 'Push-Up Progression' }];
      const initialEs = [{ id: 1, name: 'Progresión de Flexiones' }];

      await storeModules({
        en: { modules: initialEn },
        es: { modules: initialEs },
      });

      const updatedModule = { id: 1, name: 'Push-Up Progression Updated' };
      await updateModule(updatedModule);

      const cached = await modulesLoad();

      // EN should be updated
      expect(cached.en[0].name).toBe('Push-Up Progression Updated');

      // ES should be unchanged
      expect(cached.es[0].name).toBe('Progresión de Flexiones');
    });

    it('should delete module from correct locale', async () => {
      getLocale.mockReturnValue('es');

      const initialEs = [
        { id: 1, name: 'Progresión de Flexiones' },
        { id: 2, name: 'Dominadas' },
      ];

      await storeModules({
        en: { modules: [] },
        es: { modules: initialEs },
      });

      await deleteModule(1);

      const cached = await modulesLoad();

      // ES should have one module left
      expect(cached.es).toHaveLength(1);
      expect(cached.es[0].id).toBe(2);
    });

    it('should delete module from both locales (tombstone approach)', async () => {
      getLocale.mockReturnValue('en');

      const enModules = [
        { id: 1, name: 'Push-Up Progression' },
        { id: 2, name: 'Dip Mastery' },
      ];
      const esModules = [
        { id: 1, name: 'Progresión de Flexiones' },
        { id: 2, name: 'Dominadas' },
      ];

      await storeModules({
        en: { modules: enModules },
        es: { modules: esModules },
      });

      await deleteModule(1);

      const cached = await modulesLoad();
      // M-3 FIX: Module should be deleted from BOTH locales (tombstone approach)
      // This prevents confusing UX where deleted items reappear on locale switch
      expect(cached.en.map((m) => m.id)).toEqual([2]);
      expect(cached.es.map((m) => m.id)).toEqual([2]);

      // Switching to ES locale should NOT show the deleted module
      getLocale.mockReturnValue('es');
      const esResult = await loadModules();
      expect(esResult.map((m) => m.id)).toEqual([2]);
    });
  });
});
