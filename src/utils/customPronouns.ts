import { readStoredStringList, saveStoredStringList } from './storedStringList';

const STORAGE_KEY = 'botc-custom-pronouns';

export function readCustomPronouns(): string[] {
  return readStoredStringList(STORAGE_KEY);
}

export function saveCustomPronouns(values: string[]): void {
  saveStoredStringList(STORAGE_KEY, values);
}
