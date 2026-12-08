import { readStoredStringList, saveStoredStringList } from './storedStringList';

const STORAGE_KEY = 'botc-custom-note-prompts';

export function readCustomNotePrompts(): string[] {
  return readStoredStringList(STORAGE_KEY);
}

export function saveCustomNotePrompts(values: string[]): void {
  saveStoredStringList(STORAGE_KEY, values);
}
