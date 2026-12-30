import { useEffect, useRef } from 'react';

/** On smaller screens a details panel opens above its list: bring it into view when `id` changes. */
export function useShowPanel(id) {
  const panel = useRef(null);
  useEffect(() => {
    if (id && window.matchMedia('(max-width: 1500px)').matches) panel.current?.scrollIntoView({ block: 'start' });
  }, [id]);
  return panel;
}
