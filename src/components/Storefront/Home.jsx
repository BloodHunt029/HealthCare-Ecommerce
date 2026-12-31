import React, { useContext } from 'react';
import { AppContext } from '../../context/AppContext';
import { homeSections } from '../../homeSections';
import { sectionType, siteValue } from '../../design';
import Sections from './Sections';

export default function Home({ setActiveTab, setSelectedProductId }) {
  const { layout, storeSettings } = useContext(AppContext);
  const ids = homeSections(layout);
  const hasHeading = ids.some(id => sectionType(id) === 'hero' && !(layout.hiddenSections || []).includes(id));
  return (
    <div style={{ flex: 1 }}>
      {!hasHeading && <h1 className="sr-only">{siteValue(layout, 'logoText', storeSettings)}</h1>}
      <Sections ids={ids} onProduct={(id) => { setSelectedProductId(id); setActiveTab('catalog'); }} />
    </div>
  );
}
