import React, { useContext } from 'react';
import { AppContext } from '../../context/AppContext';
import { isInternal, safeLink } from '../../design';

/** A link staff chose: a page of this site opens in place (App.jsx listens), anything else in a new tab. */
export default function SiteLink({ to, children, onClick, ...rest }) {
  const { storeSettings } = useContext(AppContext);
  const href = safeLink(to, storeSettings);
  if (!href) return <span {...rest}>{children}</span>;
  if (!isInternal(href)) {
    const web = /^https?:/i.test(href);
    return <a href={href} {...(web && { target: '_blank', rel: 'noopener noreferrer' })} onClick={onClick} {...rest}>{children}</a>;
  }
  return (
    <a href={href} {...rest} onClick={(e) => {
      onClick?.(e);
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
      e.preventDefault();
      window.dispatchEvent(new CustomEvent('navigateTo', { detail: href }));
    }}>{children}</a>
  );
}
