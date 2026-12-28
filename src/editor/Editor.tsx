'use client';

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { fieldLabel, findChanges, same } from '@/content/changes';
import { newLetter, type Letter } from '@/content/letter';
import { siteSchema, type SignKey } from '@/content/schema';
import { BILLBOARD_PLACE, SIGN_PLACES, type StopId } from '@/content/stops';
import { uploadsOnlyIn } from '@/content/uploads';
import { useNight } from '@/site/ThemeToggle';
import { ConflictDialog } from './ConflictDialog';
import { EditorContext, fieldId, type EditorTools } from './context';
import { HistoryDialog } from './HistoryDialog';
import { undoKey, type FromPreview, type ToPreview, type View } from './messages';
import { keepFile, keepOnly, keptFiles } from './pending-files';
import { PublishDialog } from './PublishDialog';
import { onOtherTab, readDraft, readLetter, writeDraft, writeLetter, type SavedDraft } from './saved-draft';
import { Files } from './sections/Files';
import { Labels } from './sections/Labels';
import { LetterSection } from './sections/LetterSection';
import { Profile } from './sections/Profile';
import { ResumeSection } from './sections/ResumeSection';
import { Sharing } from './sections/Sharing';
import { Signs } from './sections/Signs';
import { Stops } from './sections/Stops';
import { editorReducer, startEditing, type EditorAction, type EditorState, type Published } from './state';
import { usePublish } from './use-publish';
import './editor.css';

const SECTIONS = {
  profile: 'Profile',
  stops: 'Stops',
  resume: 'Résumé',
  letter: 'Cover letter',
  signs: 'Signs and billboards',
  labels: 'Buttons and labels',
  sharing: 'Sharing and search',
  files: 'Files',
} as const;
type Section = keyof typeof SECTIONS;

const SECTION_OF: Record<string, Section> = {
  person: 'profile',
  stops: 'stops',
  resume: 'resume',
  letter: 'letter',
  signs: 'signs',
  billboards: 'signs',
  ui: 'labels',
  seo: 'sharing',
};
const sectionOf = (path: string): Section =>
  path === 'resume.pdf' ? 'files' : (SECTION_OF[path.split('.')[0]!] ?? 'profile');

interface Props {
  initial: Published;
  /** Saves go to files on this computer. */
  local: boolean;
  signOut?(): Promise<void>;
}

const now = () => Date.now();

/** The files a draft needs that visitors cannot get yet. */
const unpublishedFiles = (saved: SavedDraft | null) =>
  saved ? uploadsOnlyIn(saved.draft, saved.base.content) : [];

/** Saves a moment after the last change, or right away when the page is being left. */
function saveSoon(save: () => void) {
  const timer = setTimeout(save, 250);
  window.addEventListener('pagehide', save);
  return () => {
    clearTimeout(timer);
    window.removeEventListener('pagehide', save);
  };
}

const never = () => () => {};

export function Editor(props: Props) {
  // The draft lives in the browser, so there is nothing to show until the page is running in one.
  const inBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return inBrowser ? <Workspace {...props} /> : null;
}

function Workspace({ initial, local, signOut }: Props) {
  // The preview has the button for day and night. Listening here lets the editor around it change too.
  useNight();
  // A draft with no changes in it is not worth keeping or asking about.
  const [unfinished] = useState(() => {
    const saved = readDraft();
    return saved && !same(saved.base.content, saved.draft) ? saved : null;
  });
  const [state, dispatch] = useReducer<EditorState, unknown, [EditorAction]>(editorReducer, null, () => {
    const { base, draft } = unfinished ?? { base: initial, draft: initial.content };
    return startEditing(base, readLetter() ?? newLetter(draft.person.name), draft);
  });
  const { base, draft, letter } = state;
  const [conflict, setConflict] = useState<Published | null>(
    unfinished && unfinished.base.version !== initial.version ? initial : null,
  );
  const [section, setSection] = useState<Section>('profile');
  const [stop, setStop] = useState<number | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [phone, setPhone] = useState(false);
  const [dialog, setDialog] = useState<'publish' | 'history' | null>(null);
  const [savedHere, setSavedHere] = useState(true);
  const [letterSavedHere, setLetterSavedHere] = useState(true);
  const [files, setFiles] = useState<Map<string, { file: Blob; url: string }>>(new Map());

  const changes = useMemo(() => findChanges(base.content, draft), [base, draft]);
  const issues = useMemo(() => {
    const result = siteSchema.safeParse(draft);
    return result.success ? [] : result.error.issues;
  }, [draft]);
  const problems = useMemo(
    () => new Map(issues.map(({ path, message }) => [path.join('.'), message] as const)),
    [issues],
  );

  // --- the draft, its files and the letter, kept in this browser

  /** What this tab last read from the browser's storage, or wrote to it. */
  const stored = useRef({ base, draft });
  useEffect(() => {
    const store = () => {
      // A tab without news of its own stays quiet, or it would erase what another tab wrote.
      if (stored.current.base === base && stored.current.draft === draft) return;
      const written = writeDraft(changes.length ? { base, draft } : null);
      setSavedHere(written);
      if (!written) return;
      stored.current = { base, draft };
      const needed = unpublishedFiles({ base, draft });
      keepOnly(needed, files).catch(() => needed.length && setSavedHere(false));
    };
    return saveSoon(store);
  }, [base, draft, changes, files]);

  const storedLetter = useRef(letter);
  const starter = useMemo(() => newLetter(draft.person.name), [draft.person.name]);
  useEffect(
    () =>
      saveSoon(() => {
        if (same(storedLetter.current, letter)) return;
        // After starting over, nothing of the old letter stays behind on this computer.
        const written = writeLetter(same(letter, starter) ? null : letter);
        setLetterSavedHere(written);
        if (written) storedLetter.current = letter;
      }),
    [letter, starter],
  );

  const addFiles = useCallback((added: Iterable<[string, Blob]>) => {
    const urls = [...added].map(([path, file]) => [path, { file, url: URL.createObjectURL(file) }] as const);
    setFiles((current) => new Map([...current, ...urls]));
  }, []);
  useEffect(() => {
    // Files from drafts that are gone may still be here.
    keepOnly(unpublishedFiles(readDraft()))
      .then(keptFiles)
      .then(addFiles, () => setSavedHere(false));
  }, [addFiles]);

  const onOtherDraft = useEffectEvent((saved: SavedDraft | null) => {
    const next = saved ?? { base, draft: base.content };
    stored.current = next;
    dispatch({ type: 'follow', ...next });
    // The other tab may have settled the question already.
    if (conflict && (!saved || saved.base.version === conflict.version)) setConflict(null);
    if (unpublishedFiles(saved).some((path) => !files.has(path))) keptFiles().then(addFiles, () => {});
  });
  const onOtherLetter = useEffectEvent((saved: Letter | null) => {
    const value = saved ?? starter;
    storedLetter.current = value;
    dispatch({ type: 'set', path: 'letter', value, time: now(), alone: true });
  });
  useEffect(
    () => onOtherTab({ draft: (saved) => onOtherDraft(saved), letter: (saved) => onOtherLetter(saved) }),
    [],
  );
  const urls = useMemo(
    () => Object.fromEntries([...files].map(([path, { url }]) => [path, url] as const)),
    [files],
  );

  // --- the preview

  const frame = useRef<HTMLIFrameElement>(null);
  const shownView = useRef<View>({ kind: 'planet' });
  const lastFocus = useRef<HTMLElement | null>(null);
  const [previewReady, setPreviewReady] = useState(0);
  const tell = useCallback((message: ToPreview) => {
    frame.current?.contentWindow?.postMessage(message, window.location.origin);
  }, []);
  const show = useCallback(
    (view: View) => {
      if (same(view, shownView.current)) return;
      shownView.current = view;
      tell({ type: 'view', view });
    },
    [tell],
  );
  useEffect(
    () => tell({ type: 'content', content: draft, letter, files: urls }),
    [tell, draft, letter, urls, previewReady],
  );
  useEffect(() => {
    if (previewReady) tell({ type: 'view', view: shownView.current });
  }, [tell, previewReady]);

  /** What the preview should show while a field is being edited. */
  const viewOf = (path: string): View | null => {
    const [area, key] = path.split('.');
    const place = (id: StopId): View => ({ kind: 'stop', stop: draft.stops.findIndex((s) => s.id === id) });
    if (area === 'stops') return { kind: 'stop', stop: Number(key) };
    if (area === 'signs') return place(SIGN_PLACES[key as SignKey]);
    if (area === 'billboards') return place(BILLBOARD_PLACE);
    if (area === 'resume' && key !== 'pdf') return { kind: 'resume' };
    if (area === 'letter') return { kind: 'letter' };
    // The top of the letter comes from the profile, so what is typed there shows while the letter is in view.
    if (area === 'person' && key !== 'tagline' && shownView.current.kind === 'letter')
      return { kind: 'letter' };
    if (area === 'person' && (key === 'name' || key === 'tagline')) return { kind: 'planet' };
    return null;
  };

  // --- moving around the panel

  /** The letter covers the site, so it goes away when the owner leaves for a section about the site. */
  const leaveLetter = (next: Section) => {
    if (next !== 'letter' && shownView.current.kind === 'letter') show({ kind: 'planet' });
  };
  const [wanted, setWanted] = useState<{ path: string } | null>(null);
  const goTo = (path: string, fromPreview = false) => {
    setCollapsed(false);
    setSection(sectionOf(path));
    if (path.startsWith('stops.')) setStop(Number(path.split('.')[1]));
    setWanted({ path });
    if (fromPreview) {
      // The preview already shows this place. Remember that, so typing does not move it.
      const view = viewOf(path);
      if (view) shownView.current = view;
    } else if (viewOf(path)?.kind !== 'letter') leaveLetter(sectionOf(path));
  };
  useEffect(() => {
    if (!wanted) return;
    const field = findField(wanted.path);
    if (!field) return;
    for (let el = field.parentElement; el; el = el.parentElement)
      if (el instanceof HTMLDetailsElement) el.open = true;
    field.scrollIntoView({ block: 'center' });
    field.focus({ preventScroll: true });
    const row = field.closest('.field, .list, .switch, .add') ?? field;
    row.classList.remove('found');
    void (row as HTMLElement).offsetWidth;
    row.classList.add('found');
  }, [wanted]);

  const pickSection = (next: Section) => {
    setSection(next);
    if (next === 'stops') setStop(null);
    if (next === 'resume') show({ kind: 'resume' });
    if (next === 'letter') show({ kind: 'letter' });
    if (next === 'profile') show({ kind: 'planet' });
    leaveLetter(next);
  };
  const pickStop = (next: number | null) => {
    setStop(next);
    if (next !== null) show({ kind: 'stop', stop: next });
  };

  const onMessage = useEffectEvent((e: MessageEvent<FromPreview>) => {
    if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
    const message = e.data;
    if (message.type === 'ready') setPreviewReady((n) => n + 1);
    else if (message.type === 'select') goTo(message.field, true);
    else if (message.type === 'took-focus') lastFocus.current?.focus({ preventScroll: true });
    else dispatch({ type: message.type });
  });
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const step = undoKey(e);
    if (!step) return;
    e.preventDefault();
    if (!dialog && !conflict) dispatch({ type: step });
  });
  useEffect(() => {
    const message = (e: MessageEvent) => onMessage(e);
    const key = (e: KeyboardEvent) => onKey(e);
    const focus = (e: FocusEvent) => {
      if (e.target instanceof HTMLElement && e.target !== frame.current) lastFocus.current = e.target;
    };
    window.addEventListener('message', message);
    // Browsers have their own undo inside text boxes. Listening first replaces it with one for everything.
    window.addEventListener('keydown', key, { capture: true });
    document.addEventListener('focusin', focus);
    return () => {
      window.removeEventListener('message', message);
      window.removeEventListener('keydown', key, { capture: true });
      document.removeEventListener('focusin', focus);
    };
  }, []);

  // --- publishing

  const { step, run, reset } = usePublish({
    local,
    onPublished: (next) => dispatch({ type: 'published', base: next }),
    onConflict(current) {
      setDialog(null);
      setConflict(current);
    },
  });
  const working = step.name === 'working';

  const tools: EditorTools = {
    draft,
    letter,
    problems,
    edit: (path, value, alone) => dispatch({ type: 'set', path, value, time: now(), alone }),
    update: (path, change) => dispatch({ type: 'update', path, change }),
    focus(path) {
      const view = viewOf(path);
      if (view) show(view);
      tell({ type: 'highlight', field: path });
    },
    open: (path) => goTo(path),
    async keep({ path, file }) {
      await keepFile(path, file).catch(() => {
        throw new Error('This browser has no room to keep the file. Free up some space and try again.');
      });
      addFiles([[path, file]]);
    },
    fileUrl: (path) => urls[path] ?? path,
  };

  const count = changes.length;
  const status = working
    ? 'Publishing'
    : count === 0
      ? local
        ? 'Everything is saved to this computer'
        : 'No unpublished changes'
      : `${count} ${local ? 'unsaved' : 'unpublished'} ${count === 1 ? 'change' : 'changes'}`;
  const openPublish = () => {
    if (!working) reset();
    setDialog('publish');
  };

  return (
    <EditorContext value={tools}>
      <div className={`editor ${collapsed ? 'collapsed' : ''} ${phone ? 'phone' : ''}`}>
        <div className="panel">
          <div className="toolbar">
            <button type="button" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
              {collapsed ? 'Show' : 'Hide'}
            </button>
            {!collapsed && (
              <>
                <button
                  type="button"
                  disabled={!state.past.length}
                  onClick={() => dispatch({ type: 'undo' })}
                >
                  Undo
                </button>
                <button
                  type="button"
                  disabled={!state.future.length}
                  onClick={() => dispatch({ type: 'redo' })}
                >
                  Redo
                </button>
                <button type="button" aria-pressed={phone} onClick={() => setPhone(!phone)}>
                  Phone size
                </button>
                <button type="button" onClick={() => setDialog('history')}>
                  History
                </button>
                {signOut && (
                  <form action={signOut}>
                    <button type="submit">Sign out</button>
                  </form>
                )}
              </>
            )}
          </div>
          {!collapsed && (
            <>
              <nav className="sections" aria-label="Sections">
                {(Object.keys(SECTIONS) as Section[]).map((key) => (
                  <button
                    type="button"
                    key={key}
                    aria-current={key === section ? 'page' : undefined}
                    onClick={() => pickSection(key)}
                  >
                    {SECTIONS[key]}
                  </button>
                ))}
              </nav>
              <div className="form" key={section}>
                <h2>{SECTIONS[section]}</h2>
                {section === 'profile' && <Profile />}
                {section === 'stops' && <Stops stop={stop} onPick={pickStop} />}
                {section === 'resume' && <ResumeSection />}
                {section === 'letter' && <LetterSection />}
                {section === 'signs' && <Signs />}
                {section === 'labels' && <Labels />}
                {section === 'sharing' && <Sharing />}
                {section === 'files' && <Files />}
              </div>
              <div className="publish-bar">
                <p role="status">
                  <b className={count ? 'dirty' : ''}>{status}</b>
                  <small>
                    {!savedHere || !letterSavedHere
                      ? 'This browser cannot keep your work. Publish your changes and download your letter before you close this page.'
                      : problems.size
                        ? `${problems.size} ${problems.size === 1 ? 'field needs' : 'fields need'} fixing`
                        : count
                          ? 'Your draft is kept in this browser'
                          : ''}
                  </small>
                </p>
                <button type="button" className="go" onClick={openPublish} disabled={!count && !working}>
                  {working ? 'Show progress' : local ? 'Review and save' : 'Review and publish'}
                </button>
              </div>
            </>
          )}
        </div>
        <div className="stage">
          <iframe ref={frame} src="/edit/preview" title="Live preview of the site" />
        </div>
        {dialog === 'publish' && (
          <PublishDialog
            local={local}
            changes={changes}
            problems={[...problems].map(([path, message]) => ({
              path,
              message,
              label: fieldLabel(path, draft),
            }))}
            step={step}
            onPublish={() =>
              void run(draft, base.version, new Map([...files].map(([path, { file }]) => [path, file])))
            }
            onFix={(path) => {
              setDialog(null);
              goTo(path);
            }}
            onDiscard={() => {
              dispatch({ type: 'load', draft: base.content });
              setDialog(null);
            }}
            onClose={() => setDialog(null)}
          />
        )}
        {dialog === 'history' && (
          <HistoryDialog
            local={local}
            onRestore={(content) => {
              dispatch({ type: 'load', draft: content });
              reset();
              setDialog('publish');
            }}
            onClose={() => setDialog(null)}
          />
        )}
        {conflict && !dialog && (
          <ConflictDialog
            base={base.content}
            draft={draft}
            current={conflict}
            onChoose={(chosen) => {
              dispatch({ type: 'published', base: conflict, draft: chosen });
              setConflict(null);
            }}
            onClose={() => setConflict(null)}
          />
        )}
      </div>
    </EditorContext>
  );
}

/** The control for a field, or for the closest thing around it that the panel shows. */
function findField(path: string): HTMLElement | null {
  const exact = document.getElementById(fieldId(path));
  if (exact) return exact;
  const inside = document.querySelector<HTMLElement>(`[id^="${CSS.escape(fieldId(`${path}.`))}"]`);
  if (inside) return inside;
  const parent = path.slice(0, path.lastIndexOf('.'));
  return parent.includes('.') ? findField(parent) : null;
}
