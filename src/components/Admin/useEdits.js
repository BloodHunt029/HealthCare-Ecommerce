import { useState } from 'react';
import { changedFields } from '../../storeSettings';

/**
 * Form state for a document other staff may be editing too. Only the fields edited here are kept;
 * everything else shows what is saved right now, so saving never puts back old values.
 */
export function useEdits(saved) {
  const [edits, setEdits] = useState({});
  const changes = changedFields(saved, edits);
  return {
    values: { ...saved, ...edits },
    changes,
    dirty: Object.keys(changes).length > 0,
    set: (key) => (value) => setEdits(prev => ({
      ...prev,
      [key]: typeof value === 'function' ? value(key in prev ? prev[key] : saved[key]) : value
    })),
    /** After saving `done`, or with no argument to drop every edit. Fields edited again meanwhile are kept. */
    clear: (done) => setEdits(prev => (done
      ? Object.fromEntries(Object.entries(prev).filter(([key, value]) => key in changedFields(done, { [key]: value })))
      : {}))
  };
}
