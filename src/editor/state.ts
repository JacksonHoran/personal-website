import { same } from '@/content/changes';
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
  past: SiteContent[];
  future: SiteContent[];
  /** The last field typed in, so a burst of typing undoes in one step. */
  typing: { path: string; time: number } | null;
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

export const startEditing = (base: Published, draft = base.content): EditorState => ({
  base,
  draft,
  past: [],
  future: [],
  typing: null,
});

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'set': {
      const { path, value, time, alone } = action;
      if (same(getAt(state.draft, path), value)) return state;
      const draft = setAt(state.draft, path, value);
      const { typing } = state;
      const sameBurst =
        !alone && typeof value === 'string' && typing?.path === path && time - typing.time < TYPING_PAUSE_MS;
      const past = sameBurst ? state.past : remember(state);
      return { ...state, draft, past, future: [], typing: alone ? null : { path, time } };
    }
    case 'update': {
      const { path, change } = action;
      if (getAt(state.draft, path.slice(0, path.lastIndexOf('.'))) === undefined) return state;
      const value = change(getAt(state.draft, path));
      return editorReducer(state, { type: 'set', path, value, time: 0, alone: true });
    }
    case 'follow':
      return {
        base: action.base,
        draft: action.draft,
        past: same(action.draft, state.draft) ? state.past : remember(state),
        future: [],
        typing: null,
      };
    case 'undo': {
      const draft = state.past.at(-1);
      if (!draft) return state;
      const future = [state.draft, ...state.future];
      return { ...state, draft, past: state.past.slice(0, -1), future, typing: null };
    }
    case 'redo': {
      const [draft, ...future] = state.future;
      if (!draft) return state;
      return { ...state, draft, past: remember(state), future, typing: null };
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

const remember = ({ past, draft }: EditorState) => [...past, draft].slice(-MOST_STEPS);
