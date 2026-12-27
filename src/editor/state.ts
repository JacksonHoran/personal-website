import { same } from '@/content/changes';
import type { Letter } from '@/content/letter';
import { getAt, setAt } from '@/content/paths';
import type { SiteContent } from '@/content/schema';

/** A version of the content as it exists on the server, with the mark that identifies it. */
export interface Published {
  content: SiteContent;
  version: string;
}

export interface EditorState {
  /** What the draft started from. */
  base: Published;
  draft: SiteContent;
  /** The cover letter. It is not part of the site, so nothing that publishes may read it. */
  letter: Letter;
  past: Documents[];
  future: Documents[];
  /** The last field typed in, so a burst of typing undoes in one step. */
  typing: { path: string; time: number } | null;
}

/** Everything that can be edited. One undo covers all of it. */
export type Documents = Pick<EditorState, 'draft' | 'letter'>;

/** An address that starts with "letter" belongs to the letter, and any other to the draft. */
const isInLetter = (path: string) => /^letter(\.|$)/.test(path);

export const getField = ({ draft, letter }: Documents, path: string) =>
  getAt(isInLetter(path) ? { letter } : draft, path);

function setField({ draft, letter }: Documents, path: string, value: unknown): Documents {
  if (isInLetter(path)) return { draft, ...setAt({ letter }, path, value) };
  return { draft: setAt(draft, path, value), letter };
}

export type EditorAction =
  /** A change on its own never joins a burst of typing. */
  | { type: 'set'; path: string; value: unknown; time: number; alone?: boolean }
  /**
   * Changes a field from what it holds at that moment. For work that takes a while, such as preparing a photo.
   * If the thing around the field is gone by then, nothing happens.
   */
  | { type: 'update'; path: string; change(value: unknown): unknown }
  /** Another tab changed the draft they share. It can be undone, in case both were typing. */
  | { type: 'follow'; base: Published; draft: SiteContent }
  | { type: 'undo' }
  | { type: 'redo' }
  /** Replaces the whole draft, for example with an older version. It can be undone. */
  | { type: 'load'; draft: SiteContent }
  /** The server has a new version. The draft is kept unless one is given. */
  | { type: 'published'; base: Published; draft?: SiteContent };

const TYPING_PAUSE_MS = 900;
const MOST_STEPS = 200;

export const startEditing = (base: Published, letter: Letter, draft = base.content): EditorState => ({
  base,
  draft,
  letter,
  past: [],
  future: [],
  typing: null,
});

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'set': {
      const { path, value, time, alone } = action;
      if (same(getField(state, path), value)) return state;
      const { typing } = state;
      const sameBurst =
        !alone && typeof value === 'string' && typing?.path === path && time - typing.time < TYPING_PAUSE_MS;
      const past = sameBurst ? state.past : remember(state);
      return {
        ...state,
        ...setField(state, path, value),
        past,
        future: [],
        typing: alone ? null : { path, time },
      };
    }
    case 'update': {
      const { path, change } = action;
      if (getField(state, path.slice(0, path.lastIndexOf('.'))) === undefined) return state;
      const value = change(getField(state, path));
      return editorReducer(state, { type: 'set', path, value, time: 0, alone: true });
    }
    case 'follow':
      return {
        ...state,
        base: action.base,
        draft: action.draft,
        past: same(action.draft, state.draft) ? state.past : remember(state),
        future: [],
        typing: null,
      };
    case 'undo': {
      const last = state.past.at(-1);
      if (!last) return state;
      const future = [documentsOf(state), ...state.future];
      return { ...state, ...last, past: state.past.slice(0, -1), future, typing: null };
    }
    case 'redo': {
      const [next, ...future] = state.future;
      if (!next) return state;
      return { ...state, ...next, past: remember(state), future, typing: null };
    }
    case 'load':
      return { ...state, draft: action.draft, past: remember(state), future: [], typing: null };
    case 'published': {
      const { base, draft = state.draft } = action;
      if (draft === state.draft) return { ...state, base };
      return { ...state, base, draft, past: remember(state), future: [], typing: null };
    }
  }
}

const documentsOf = ({ draft, letter }: EditorState): Documents => ({ draft, letter });
const remember = (state: EditorState) => [...state.past, documentsOf(state)].slice(-MOST_STEPS);
