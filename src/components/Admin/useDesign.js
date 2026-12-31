import { useRef, useState } from 'react';
import { changedFields } from '../../storeSettings';

const VERSIONS = 'design_versions';
const KEEP = 8;
export const earlierVersions = () => { try { return JSON.parse(localStorage.getItem(VERSIONS)) || []; } catch { return []; } };
/** Remembers on this computer what a save replaced, newest first. */
export function rememberVersion(before) {
  let list = [{ at: new Date().toISOString(), before }, ...earlierVersions()].slice(0, KEEP);
  while (list.length) {
    try { localStorage.setItem(VERSIONS, JSON.stringify(list)); return; } catch { list = list.slice(0, -1); } // photos fill the space quickly
  }
}

/** Unsaved changes to the design, with undo and redo. Everything not changed here follows what is saved. */
export function useDesign(layout) {
  const [state, setState] = useState({ edits: {}, past: [], future: [] });
  const last = useRef({ tag: null, at: 0 });
  const base = useRef(layout); // what was saved when the first change was made
  const changes = changedFields(layout, state.edits);
  const dirty = Object.keys(changes).length > 0;
  if (!dirty) base.current = layout;

  return {
    draft: { ...layout, ...state.edits },
    changes, dirty, base,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    /** `make(draft)` returns the layout fields to change. Typing in one field (`tag`) is undone in one step. */
    change: (make, tag = null) => {
      const now = Date.now();
      const same = tag && last.current.tag === tag && now - last.current.at < 1200;
      last.current = { tag, at: now };
      setState(s => {
        const edits = { ...s.edits, ...make({ ...layout, ...s.edits }) };
        return { edits, past: same && s.past.length ? s.past : [...s.past.slice(-49), s.edits], future: [] };
      });
    },
    undo: () => { last.current = { tag: null, at: 0 }; setState(s => (s.past.length ? { edits: s.past.at(-1), past: s.past.slice(0, -1), future: [s.edits, ...s.future] } : s)); },
    redo: () => { last.current = { tag: null, at: 0 }; setState(s => (s.future.length ? { edits: s.future[0], past: [...s.past, s.edits], future: s.future.slice(1) } : s)); },
    clear: () => setState({ edits: {}, past: [], future: [] })
  };
}
