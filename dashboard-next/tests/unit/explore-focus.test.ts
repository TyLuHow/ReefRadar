import { describe, expect, it } from 'vitest';
import { showsChipOnFocus } from '@/features/explore/focus';

describe('showsChipOnFocus', () => {
  it('shows the chip for focus the visitor gave a mark, by keyboard or mouse', () => {
    expect(showsChipOnFocus('keyboard', false)).toBe(true);
    expect(showsChipOnFocus('mouse', false)).toBe(true);
    expect(showsChipOnFocus('pen', false)).toBe(true);
  });

  it('never shows it after a touch', () => {
    expect(showsChipOnFocus('touch', false)).toBe(false);
    expect(showsChipOnFocus('touch', true)).toBe(false);
  });

  it('shows it for restored focus only after the keyboard, not after a pointer press', () => {
    expect(showsChipOnFocus('keyboard', true)).toBe(true);
    expect(showsChipOnFocus('mouse', true)).toBe(false);
    expect(showsChipOnFocus('pen', true)).toBe(false);
  });
});
