import { describe, expect, it } from 'vitest';

import { INITIAL_SOURCE, createEditorState, parsePreview, pressKey, tokenize } from './editorSimulation';

function typeUntilSaved(state: ReturnType<typeof createEditorState>) {
  for (let presses = 1; presses < 500; presses++) {
    if (pressKey(state) === 'save') return presses;
  }
  throw new Error('The edit was never saved');
}

describe('editorSimulation', () => {
  it('should read the preview from the source code', () => {
    expect(parsePreview(INITIAL_SOURCE)).toEqual({
      tone: 'slate',
      radius: 2,
      title: 'My cat',
      badge: null,
      button: 'Click',
    });
  });

  it('should change at most one character per key press', () => {
    const state = createEditorState();
    for (let i = 0; i < 1500; i++) {
      const before = state.lines.join('\n').length;
      pressKey(state);
      expect(Math.abs(state.lines.join('\n').length - before)).toBeLessThanOrEqual(1);
    }
  });

  it('should only update the preview once an edit is saved', () => {
    const state = createEditorState();
    pressKey(state);
    pressKey(state);
    expect(state.lines[9]).not.toBe(INITIAL_SOURCE[9]);
    expect(state.preview.title).toBe('My cat');

    typeUntilSaved(state);
    expect(state.preview.title).toBe('Trixie');
  });

  it('should keep the cursor inside the line being edited', () => {
    const state = createEditorState();
    for (let i = 0; i < 1500; i++) {
      pressKey(state);
      expect(state.cursor.column).toBeGreaterThanOrEqual(0);
      expect(state.cursor.column).toBeLessThanOrEqual(state.lines[state.cursor.line].length);
    }
  });

  it('should return to the original source so that it can loop forever', () => {
    const state = createEditorState();
    let saves = 0;
    do {
      typeUntilSaved(state);
      saves++;
    } while (state.lines.join('\n') !== INITIAL_SOURCE.join('\n') && saves < 50);

    expect(state.lines).toEqual(INITIAL_SOURCE);
    expect(state.editIndex).toBe(0);
    typeUntilSaved(state);
    expect(state.preview.title).toBe('Trixie');
  });

  it('should not lose any text when highlighting', () => {
    INITIAL_SOURCE.forEach((line) => {
      expect(
        tokenize(line)
          .map(({ text }) => text)
          .join('')
      ).toBe(line);
    });
  });

  it('should highlight keywords, tags and strings', () => {
    expect(tokenize('return <Card tone="teal"')).toEqual([
      { text: 'return', kind: 'keyword' },
      { text: ' ', kind: 'plain' },
      { text: '<Card', kind: 'tag' },
      { text: ' tone', kind: 'plain' },
      { text: '=', kind: 'punctuation' },
      { text: '"teal"', kind: 'string' },
    ]);
  });
});
