import { describe, it, expect, beforeEach, vi } from 'vitest';
import { exportUserData, importUserData } from '../../js/services/export-import.js';
import {
  storeModules,
  modulesLoad,
  storeWorkouts,
  loadWorkouts,
  storeRoutines,
  routinesLoad,
} from '../../js/services/database.js';

// Mock the database functions
vi.mock('../../js/services/database.js', () => ({
  loadWorkouts: vi.fn(() => Promise.resolve([])),
  routinesLoad: vi.fn(() => Promise.resolve([])),
  modulesLoad: vi.fn(() => Promise.resolve({ modules: [], es: { modules: [] } })),
  storeWorkouts: vi.fn(() => Promise.resolve({ success: true })),
  storeRoutines: vi.fn(() => Promise.resolve({ success: true })),
  storeModules: vi.fn(() => Promise.resolve({ success: true })),
  getDatabaseSize: vi.fn(() => Promise.resolve({ stores: {} })),
}));

describe('Export/Import - Bilingual Skill Modules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('exportUserData() - Bilingual Export', () => {
    it('should export both EN and ES skill modules', async () => {
      const enModules = [{ id: 1, name: 'Push-Up Progression', description: 'Master push-ups' }];
      const esModules = [
        { id: 1, name: 'Progresión de Flexiones', description: 'Domina las flexiones' },
      ];

      // Mock modulesLoad to return both locales
      modulesLoad.mockResolvedValue({
        modules: enModules,
        es: { modules: esModules },
      });

      const exported = await exportUserData();
      const exportData = typeof exported === 'string' ? JSON.parse(exported) : exported;

      // Should have skillModules object with both locales
      expect(exportData.skillModules).toBeDefined();
      expect(exportData.skillModules.en).toBeDefined();
      expect(exportData.skillModules.es).toBeDefined();

      // Should contain correct modules
      expect(exportData.skillModules.en).toEqual(enModules);
      expect(exportData.skillModules.es).toEqual(esModules);
    });

    it('should handle empty ES modules gracefully', async () => {
      const enModules = [{ id: 1, name: 'Push-Up Progression', description: 'Master push-ups' }];

      // Mock modulesLoad to return only EN
      modulesLoad.mockResolvedValue({
        modules: enModules,
        es: { modules: [] },
      });

      const exported = await exportUserData();
      const exportData = typeof exported === 'string' ? JSON.parse(exported) : exported;

      // Should have empty ES array
      expect(exportData.skillModules.en).toEqual(enModules);
      expect(exportData.skillModules.es).toEqual([]);
    });

    it('should handle missing ES data gracefully', async () => {
      const enModules = [{ id: 1, name: 'Push-Up Progression', description: 'Master push-ups' }];

      // Mock modulesLoad to return structure without es.modules
      modulesLoad.mockResolvedValue({
        modules: enModules,
        es: {},
      });

      const exported = await exportUserData();
      const exportData = typeof exported === 'string' ? JSON.parse(exported) : exported;

      // Should default to empty array
      expect(exportData.skillModules.en).toEqual(enModules);
      expect(exportData.skillModules.es).toEqual([]);
    });
  });

  describe('importUserData() - Bilingual Import', () => {
    it('should import new format with both locales', async () => {
      const importData = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        workouts: [],
        routines: [],
        skillModules: {
          en: [{ id: 1, name: 'Push-Up Progression' }],
          es: [{ id: 1, name: 'Progresión de Flexiones' }],
        },
      };

      // Mock existing data as empty
      modulesLoad.mockResolvedValue({
        modules: [],
        es: { modules: [] },
      });

      const result = await importUserData(importData);

      expect(result.success).toBe(true);
      expect(result.stats.skillModules.imported).toBe(2); // 1 EN + 1 ES

      // Should have called storeModules with both locales
      expect(storeModules).toHaveBeenCalledWith({
        en: { modules: [{ id: 1, name: 'Push-Up Progression' }] },
        es: { modules: [{ id: 1, name: 'Progresión de Flexiones' }] },
      });
    });

    it('should import old format (array) as EN only', async () => {
      const importData = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        workouts: [],
        routines: [],
        skillModules: [{ id: 1, name: 'Push-Up Progression' }],
      };

      const existingEsModules = [{ id: 1, name: 'Progresión de Flexiones' }];

      // Mock existing data
      modulesLoad.mockResolvedValue({
        modules: [],
        es: { modules: existingEsModules },
      });

      const result = await importUserData(importData);

      expect(result.success).toBe(true);
      expect(result.stats.skillModules.imported).toBe(1); // Only EN imported

      // Should have preserved existing ES and added new EN
      expect(storeModules).toHaveBeenCalledWith({
        en: { modules: [{ id: 1, name: 'Push-Up Progression' }] },
        es: { modules: existingEsModules },
      });
    });

    it('should avoid duplicate modules by ID', async () => {
      const importData = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        workouts: [],
        routines: [],
        skillModules: {
          en: [
            { id: 1, name: 'Push-Up Progression' },
            { id: 2, name: 'Dip Mastery' },
          ],
          es: [
            { id: 1, name: 'Progresión de Flexiones' },
            { id: 2, name: 'Dominadas' },
          ],
        },
      };

      // Mock existing data with ID 1 already present
      modulesLoad.mockResolvedValue({
        modules: [{ id: 1, name: 'Existing Push-Up' }],
        es: { modules: [{ id: 1, name: 'Flexión Existente' }] },
      });

      const result = await importUserData(importData);

      expect(result.success).toBe(true);
      expect(result.stats.skillModules.imported).toBe(2); // Only ID 2 imported for each locale

      // Should have merged, not replaced
      expect(storeModules).toHaveBeenCalledWith({
        en: {
          modules: [
            { id: 1, name: 'Existing Push-Up' },
            { id: 2, name: 'Dip Mastery' },
          ],
        },
        es: {
          modules: [
            { id: 1, name: 'Flexión Existente' },
            { id: 2, name: 'Dominadas' },
          ],
        },
      });
    });

    it('should handle import with no skill modules', async () => {
      const importData = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        workouts: [],
        routines: [],
        // No skillModules field
      };

      const result = await importUserData(importData);

      expect(result.success).toBe(true);
      expect(result.stats.skillModules.imported).toBe(0);

      // Should not have called storeModules
      expect(storeModules).not.toHaveBeenCalled();
    });

    it('should handle partial locale data in import', async () => {
      const importData = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        workouts: [],
        routines: [],
        skillModules: {
          en: [{ id: 1, name: 'Push-Up Progression' }],
          // No ES modules
        },
      };

      const existingEsModules = [{ id: 1, name: 'Progresión de Flexiones' }];

      modulesLoad.mockResolvedValue({
        modules: [],
        es: { modules: existingEsModules },
      });

      const result = await importUserData(importData);

      expect(result.success).toBe(true);
      expect(result.stats.skillModules.imported).toBe(1); // Only EN

      // Should preserve existing ES
      expect(storeModules).toHaveBeenCalledWith({
        en: { modules: [{ id: 1, name: 'Push-Up Progression' }] },
        es: { modules: existingEsModules },
      });
    });
  });

  describe('Round-trip Export/Import', () => {
    it('should preserve both locales through export and import', async () => {
      const originalEn = [{ id: 1, name: 'Push-Up Progression', description: 'Master push-ups' }];
      const originalEs = [
        { id: 1, name: 'Progresión de Flexiones', description: 'Domina las flexiones' },
      ];

      // Mock initial state
      modulesLoad.mockResolvedValue({
        modules: originalEn,
        es: { modules: originalEs },
      });

      // Export
      const exported = await exportUserData();
      const exportData = typeof exported === 'string' ? JSON.parse(exported) : exported;

      // Reset mocks for import
      vi.clearAllMocks();
      modulesLoad.mockResolvedValue({
        modules: [],
        es: { modules: [] },
      });

      // Import
      const result = await importUserData(exportData);

      expect(result.success).toBe(true);
      expect(result.stats.skillModules.imported).toBe(2);

      // Verify both locales were stored correctly
      expect(storeModules).toHaveBeenCalledWith({
        en: { modules: originalEn },
        es: { modules: originalEs },
      });
    });
  });
});
