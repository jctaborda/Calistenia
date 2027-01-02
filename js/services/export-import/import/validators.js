// Import validation - schema definitions and validation logic
import { EXPORT_VERSION } from '../config.js';

const MODULE_ITEM_SCHEMA = {
  type: 'object',
  fieldSchema: {
    id: { type: 'string|number', required: true },
    name: { type: 'string', required: true, maxLength: 200 },
    description: { type: 'string', required: false, maxLength: 1000 },
    difficulty: { type: 'string', required: false, maxLength: 50 },
    category: { type: 'string', required: false, maxLength: 100 },
    exercises: { type: 'array', required: false, maxItems: 200 },
  },
};

const DATA_SCHEMA = {
  type: 'object',
  required: true,
  fieldSchema: {
    version: {
      type: 'string',
      required: true,
      allowedValues: ['1.0'],
    },
    exportedAt: {
      type: 'string',
      required: true,
      format: 'iso-date',
    },
    appVersion: {
      type: 'string',
      required: false,
    },
    workouts: {
      type: 'array',
      required: true,
      maxItems: 10000,
      itemSchema: {
        type: 'object',
        fieldSchema: {
          id: { type: 'string|number', required: true },
          routine: { type: 'object', required: true },
          date: { type: 'string', required: true, format: 'iso-date' },
          exercises: {
            type: 'array',
            required: true,
            maxItems: 100,
            itemSchema: {
              type: 'object',
              fieldSchema: {
                exerciseId: { type: 'string|number', required: true },
                exerciseName: { type: 'string', required: false, maxLength: 200 },
                targetSets: { type: 'number', required: false, min: 0 },
                targetReps: { type: 'number', required: false, min: 0 },
                actualReps: {
                  type: 'array',
                  required: false,
                  maxItems: 100,
                  itemSchema: { type: 'number', required: true, min: 0 },
                },
                actualRepsWithWeight: { type: 'array', required: false },
              },
            },
          },
          setHistory: { type: 'array', required: false },
        },
      },
    },
    routines: {
      type: 'array',
      required: false,
      maxItems: 1000,
      itemSchema: {
        type: 'object',
        fieldSchema: {
          id: { type: 'string|number', required: true },
          name: { type: 'string', required: true, maxLength: 200 },
          description: { type: 'string', required: false, maxLength: 2000 },
          exercises: {
            type: 'array',
            required: true,
            maxItems: 200,
            itemSchema: {
              type: 'object',
              fieldSchema: {
                exerciseId: { type: 'string|number', required: true },
                sets: { type: 'number', required: false, min: 0 },
                reps: { type: 'number', required: false, min: 0 },
                restTime: { type: 'number', required: false, min: 0 },
              },
            },
          },
          warmup: { type: 'array', required: false },
          cooldown: { type: 'array', required: false },
        },
      },
    },
    skillModules: {
      type: 'array|object',
      required: false,
      maxItems: 1000,
      itemSchema: MODULE_ITEM_SCHEMA,
    },
    user: { type: 'object', required: false },
    settings: { type: 'object', required: false },
    scheduledWorkouts: { type: 'array', required: false },
    customExercises: {
      type: 'array',
      required: false,
      maxItems: 1000,
      itemSchema: {
        type: 'object',
        fieldSchema: {
          id: { type: 'string|number', required: true },
          name: { type: 'string', required: true, maxLength: 200 },
        },
      },
    },
  },
};

/**
 * Validate data against JSON schema
 */
function validateSchema(data, schema, path = 'root') {
  const errors = [];

  // Check required fields
  if (schema.required) {
    if (data === undefined || data === null) {
      errors.push(`${path}: Required field is missing`);
      return { success: false, errors };
    }
  }

  // Optional field is absent: nothing else to validate.
  if (data === undefined || data === null) {
    return { success: errors.length === 0, errors };
  }

  // Type checking
  if (schema.type) {
    const actualType = Array.isArray(data) ? 'array' : typeof data;

    if (schema.type.includes('|')) {
      // Multiple allowed types (e.g., 'string|number')
      const allowedTypes = schema.type.split('|');
      if (!allowedTypes.includes(actualType)) {
        errors.push(`${path}: Expected ${schema.type}, got ${actualType}`);
        return { success: false, errors };
      }
    } else {
      if (schema.type !== actualType) {
        errors.push(`${path}: Expected ${schema.type}, got ${actualType}`);
        return { success: false, errors };
      }
    }
  }

  // Format validation (e.g., ISO date)
  if (schema.format === 'iso-date') {
    const dateRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
    if (!dateRegex.test(data)) {
      errors.push(`${path}: Invalid ISO date format`);
      return { success: false, errors };
    }
  }

  // Allowed values check
  if (schema.allowedValues && !schema.allowedValues.includes(data)) {
    errors.push(
      `${path}: Value '${data}' not in allowed list: [${schema.allowedValues.join(', ')}]`,
    );
    return { success: false, errors };
  }

  // Min value check for numbers
  if (schema.type === 'number' && schema.min !== undefined && data < schema.min) {
    errors.push(`${path}: Value ${data} is less than minimum ${schema.min}`);
    return { success: false, errors };
  }

  // Max length check for strings
  if (
    schema.type === 'string' &&
    schema.maxLength !== undefined &&
    data.length > schema.maxLength
  ) {
    errors.push(`${path}: String length ${data.length} exceeds maximum ${schema.maxLength}`);
    return { success: false, errors };
  }

  // Array item validation (supports union types such as 'array|object')
  const allowedTypes = schema.type ? schema.type.split('|') : [];
  if (
    schema.itemSchema &&
    Array.isArray(data) &&
    (schema.type === 'array' || allowedTypes.includes('array'))
  ) {
    // Check array size limits
    if (schema.maxItems !== undefined && data.length > schema.maxItems) {
      errors.push(`${path}: Array length ${data.length} exceeds maximum ${schema.maxItems}`);
      return { success: false, errors };
    }

    data.forEach((item, index) => {
      const itemPath = `${path}[${index}]`;
      const itemValidation = validateSchema(item, schema.itemSchema, itemPath);
      if (!itemValidation.success) {
        errors.push(...itemValidation.errors);
      }
    });
  }

  // Object field validation (supports union types such as 'array|object')
  if (
    schema.fieldSchema &&
    data !== null &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    (schema.type === 'object' || allowedTypes.includes('object') || !schema.type)
  ) {
    for (const [field, fieldSchema] of Object.entries(schema.fieldSchema)) {
      const fieldPath = `${path}.${field}`;
      const fieldValue = data[field];
      const fieldValidation = validateSchema(fieldValue, fieldSchema, fieldPath);
      if (!fieldValidation.success) {
        errors.push(...fieldValidation.errors);
      }
    }
  }

  return { success: errors.length === 0, errors };
}

/**
 * Validate import data against the schema
 */
export function validateImportData(importData) {
  const validation = validateSchema(importData, DATA_SCHEMA);

  // Additional custom validations
  if (validation.success) {
    // Check version compatibility
    if (importData.version !== EXPORT_VERSION) {
      validation.errors.push(
        `Version mismatch: File version '${importData.version}' not compatible with app version '${EXPORT_VERSION}'`,
      );
      validation.success = false;
    }

    // Validate workouts array is not empty if required
    if (importData.workouts && !Array.isArray(importData.workouts)) {
      validation.errors.push('workouts must be an array');
      validation.success = false;
    }

    // Validate routines array if present
    if (importData.routines !== undefined && !Array.isArray(importData.routines)) {
      validation.errors.push('routines must be an array');
      validation.success = false;
    }

    // Validate skillModules if present: legacy exports use an array (EN
    // only), while bilingual exports use { en: [...], es: [...] }.
    if (importData.skillModules !== undefined) {
      const skillModules = importData.skillModules;
      const isLegacyArray = Array.isArray(skillModules);
      const isBilingualObject =
        skillModules !== null &&
        typeof skillModules === 'object' &&
        !Array.isArray(skillModules) &&
        (skillModules.en === undefined || Array.isArray(skillModules.en)) &&
        (skillModules.es === undefined || Array.isArray(skillModules.es));

      if (!isLegacyArray && !isBilingualObject) {
        validation.errors.push('skillModules must be an array or an object with en/es arrays');
        validation.success = false;
      } else if (isBilingualObject) {
        // Validate modules inside each locale array.
        ['en', 'es'].forEach((locale) => {
          const modules = skillModules[locale];
          if (!Array.isArray(modules)) return;
          modules.forEach((mod, index) => {
            const result = validateSchema(
              mod,
              MODULE_ITEM_SCHEMA,
              `root.skillModules.${locale}[${index}]`,
            );
            if (!result.success) validation.errors.push(...result.errors);
          });
        });
        if (validation.errors.length > 0) validation.success = false;
      }
    }

    // Validate optional zones if present
    if (
      importData.scheduledWorkouts !== undefined &&
      !Array.isArray(importData.scheduledWorkouts)
    ) {
      validation.errors.push('scheduledWorkouts must be an array');
      validation.success = false;
    }
  }

  return validation;
}
