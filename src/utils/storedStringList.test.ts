import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readCustomPronouns, saveCustomPronouns } from './customPronouns';
import { readCustomNotePrompts, saveCustomNotePrompts } from './customNotePrompts';

beforeEach(() => localStorage.clear());

describe.each([
  ['botc-custom-pronouns', readCustomPronouns, saveCustomPronouns],
  ['botc-custom-note-prompts', readCustomNotePrompts, saveCustomNotePrompts],
] as const)('%s storage', (key, read, save) => {
  it('preserves the existing key and filters malformed list entries without changing valid text', () => {
    expect(read()).toEqual([]);
    localStorage.setItem(key, JSON.stringify(['  custom text  ', '', ' ', 4, null, 'second']));
    expect(read()).toEqual(['  custom text  ', 'second']);
    save(['updated']);
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual(['updated']);
  });

  it('recovers from corrupted and non-list saved data', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      localStorage.setItem(key, '{broken');
      expect(read()).toEqual([]);
      expect(error).toHaveBeenCalled();
      localStorage.setItem(key, JSON.stringify({ unexpected: true }));
      expect(read()).toEqual([]);
    } finally {
      error.mockRestore();
    }
  });
});

it('keeps pronouns and note prompts in separate storage entries', () => {
  saveCustomPronouns(['they/them']);
  saveCustomNotePrompts(['Remember']);
  expect(readCustomPronouns()).toEqual(['they/them']);
  expect(readCustomNotePrompts()).toEqual(['Remember']);
});
