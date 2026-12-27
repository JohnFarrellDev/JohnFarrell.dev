/**
 * The component being written on the monitor. Edits are typed one key at a time and the preview beside the editor
 * is derived from whatever source has been "saved" so far.
 */
export const INITIAL_SOURCE = [
  "import { Avatar, Button, Card } from './ui';",
  "import trixie from './trixie.png';",
  '',
  'export function CatCard() {',
  '  const [treats, setTreats] = useState(0);',
  '',
  '  return (',
  '    <Card tone="slate" radius={2}>',
  '      <Avatar src={trixie} />',
  '      <h2>My cat</h2>',
  '',
  '      <p>Treats today: {treats}</p>',
  '      <Button onClick={() => setTreats(treats + 1)}>',
  '        Click',
  '      </Button>',
  '    </Card>',
  '  );',
  '}',
];

interface Edit {
  line: number;
  text: string;
}

const EDITS: Edit[] = [
  { line: 9, text: '      <h2>Trixie</h2>' },
  { line: 7, text: '    <Card tone="teal" radius={2}>' },
  { line: 7, text: '    <Card tone="teal" radius={28}>' },
  { line: 10, text: '      <Badge>Professional napper</Badge>' },
  { line: 13, text: '        Give treat' },
  { line: 7, text: '    <Card tone="plum" radius={28}>' },
  { line: 10, text: '      <Badge>On the cat tree</Badge>' },
  { line: 7, text: '    <Card tone="amber" radius={28}>' },
];

export interface Preview {
  tone: string;
  radius: number;
  title: string;
  badge: string | null;
  button: string;
}

export function parsePreview(source: string[]): Preview {
  const text = source.join('\n');
  return {
    tone: /tone="(\w+)"/.exec(text)?.[1] ?? 'slate',
    radius: Number(/radius=\{(\d+)\}/.exec(text)?.[1] ?? 0),
    title: /<h2>(.*?)<\/h2>/.exec(text)?.[1] ?? '',
    badge: /<Badge>(.*?)<\/Badge>/.exec(text)?.[1] ?? null,
    button: /<Button.*>\n\s*(.*)\n/.exec(text)?.[1] ?? '',
  };
}

export interface EditorState {
  lines: string[];
  cursor: { line: number; column: number };
  editIndex: number;
  preview: Preview;
}

export type Keystroke = 'move' | 'type' | 'delete' | 'save';

export function createEditorState(): EditorState {
  return {
    lines: [...INITIAL_SOURCE],
    cursor: { line: 9, column: INITIAL_SOURCE[9].length },
    editIndex: 0,
    preview: parsePreview(INITIAL_SOURCE),
  };
}

function countMatching(length: number, matches: (offset: number) => boolean) {
  let count = 0;
  while (count < length && matches(count)) count++;
  return count;
}

/** Performs a single keystroke towards the current edit, mutating the state. */
export function pressKey(state: EditorState): Keystroke {
  // Once every edit has been made, work back to the starting source so the loop is seamless.
  const isResetting = state.editIndex >= EDITS.length;
  const resetLine = INITIAL_SOURCE.findIndex((line, index) => line !== state.lines[index]);
  const edit = isResetting ? { line: resetLine, text: INITIAL_SOURCE[resetLine] } : EDITS[state.editIndex];

  if (edit.line === -1) {
    state.editIndex = 0;
    state.preview = parsePreview(state.lines);
    return 'save';
  }

  if (state.cursor.line !== edit.line) {
    state.cursor.line += Math.sign(edit.line - state.cursor.line);
    state.cursor.column = state.lines[state.cursor.line].length;
    return 'move';
  }

  const current = state.lines[edit.line];
  const target = edit.text;

  if (current === target) {
    state.preview = parsePreview(state.lines);
    state.editIndex++;
    return 'save';
  }

  const shortest = Math.min(current.length, target.length);
  const prefix = countMatching(shortest, (offset) => current[offset] === target[offset]);
  const suffix = countMatching(
    shortest - prefix,
    (offset) => current[current.length - 1 - offset] === target[target.length - 1 - offset]
  );
  const tail = current.slice(current.length - suffix);
  const changed = current.slice(prefix, current.length - suffix);

  if (changed.length > 0) {
    state.lines[edit.line] = current.slice(0, prefix) + changed.slice(0, -1) + tail;
    state.cursor.column = prefix + changed.length - 1;
    return 'delete';
  }

  state.lines[edit.line] = current.slice(0, prefix) + target[prefix] + tail;
  state.cursor.column = prefix + 1;
  return 'type';
}

export type TokenKind = 'keyword' | 'string' | 'tag' | 'number' | 'function' | 'punctuation' | 'plain';

const TOKEN_PATTERN =
  /("[^"]*"?|'[^']*'?)|(<\/?[A-Za-z]\w*)|\b(import|from|export|function|const|return)\b|\b(\d+)\b|(\w+)(?=\()|([{}()[\]<>=/;,.+]+)/g;
const TOKEN_KINDS: TokenKind[] = ['string', 'tag', 'keyword', 'number', 'function', 'punctuation'];

export function tokenize(line: string) {
  const tokens: { text: string; kind: TokenKind }[] = [];
  let end = 0;

  line.replace(TOKEN_PATTERN, (match, ...groups) => {
    const offset = groups[TOKEN_KINDS.length] as number;
    if (offset > end) tokens.push({ text: line.slice(end, offset), kind: 'plain' });
    tokens.push({ text: match, kind: TOKEN_KINDS[groups.findIndex((group) => group !== undefined)] });
    end = offset + match.length;
    return match;
  });

  if (end < line.length) tokens.push({ text: line.slice(end), kind: 'plain' });
  return tokens;
}
