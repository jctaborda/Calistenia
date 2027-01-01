// Database operations for reference data (categories, equipment, muscles, difficulties)
import { STORES, storeAll, loadAll } from './connection.js';

// Categories operations
export async function storeCategories(categoriesArray) {
  return storeAll(STORES.CATEGORIES, categoriesArray);
}

export async function categoriesLoad() {
  return loadAll(STORES.CATEGORIES);
}

// Equipment operations
export async function storeEquipment(equipmentArray) {
  return storeAll(STORES.EQUIPMENT, equipmentArray);
}

export async function equipmentLoad() {
  return loadAll(STORES.EQUIPMENT);
}

// Muscles operations
export async function storeMuscles(musclesArray) {
  return storeAll(STORES.MUSCLES, musclesArray);
}

export async function musclesLoad() {
  return loadAll(STORES.MUSCLES);
}

// Difficulties operations
export async function storeDifficulties(difficultiesArray) {
  return storeAll(STORES.DIFFICULTIES, difficultiesArray);
}

export async function difficultiesLoad() {
  return loadAll(STORES.DIFFICULTIES);
}
