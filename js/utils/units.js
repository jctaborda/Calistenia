// js/utils/units.js - Shared unit conversion utilities
// Eliminates duplication across views and services

import { getState } from '../services/state.js';

/**
 * Get weight unit label based on user settings
 * @returns {string} 'kg' or 'lb'
 */
export function getWeightUnit() {
  const state = getState();
  return state.settings?.units === 'imperial' ? 'lb' : 'kg';
}

/**
 * Convert weight from metric to imperial if needed
 * @param {number} weightKg - Weight in kilograms
 * @returns {number} Weight in display units
 */
export function convertWeightToDisplay(weightKg) {
  const state = getState();
  if (state.settings?.units === 'imperial') {
    return Math.round(weightKg * 2.20462 * 10) / 10; // kg to lb
  }
  return weightKg;
}

/**
 * Convert weight from imperial to metric (canonical kg) on save
 * @param {number} weight - Weight in display units
 * @returns {number} Weight in kilograms
 */
export function convertWeightToKg(weight) {
  const state = getState();
  if (state.settings?.units === 'imperial') {
    return Math.round((weight / 2.20462) * 10) / 10; // lb to kg
  }
  return weight;
}

/**
 * Format weight with unit label
 * @param {number} weightKg - Weight in kilograms (always in kg, regardless of user settings)
 * @param {string} [unit] - Optional unit override ('kg' or 'lb')
 * @returns {string} Formatted weight string
 */
export function formatWeight(weightKg, unit = null) {
  const displayUnit = unit || getWeightUnit();
  
  // Always convert from kg to the display unit
  let displayWeight = weightKg;
  
  if (displayUnit === 'lb') {
    // Convert from kg to lb
    displayWeight = Math.round(weightKg * 2.20462 * 10) / 10;
  }
  
  return `${Math.round(displayWeight * 10) / 10} ${displayUnit}`;
}