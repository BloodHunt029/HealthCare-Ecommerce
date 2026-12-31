import React, { useContext } from 'react';
import { AppContext } from '../../context/AppContext';
import { isColor, isDark, siteValue } from '../../design';
import SiteLink from './SiteLink';

export default function Footer({ onStaff }) {
  const { layout, storeSettings } = useContext(AppContext);
  if (layout?.hiddenSections?.includes('footer')) return null;
  const v = (key) => siteValue(layout, key, storeSettings);
  const color = isColor(v('footerColor')) ? v('footerColor') : '';
  const phone = v('footerContactPhone'), email = v('footerContactEmail');
  return (
    <footer className={`site-footer${color && !isDark(color) ? ' light' : ''}`} style={color ? { backgroundColor: color } : undefined} data-edit="footer">
      <div className="site-footer-columns">
        <div>
          <h4 className="site-footer-name">{v('logoText')}</h4>
          <p>{v('footerText')}</p>
          {v('socialLinks').length > 0 && (
            <ul className="site-footer-social">
              {v('socialLinks').map((s, i) => s.title && <li key={i}><SiteLink to={s.link}>{s.title}</SiteLink></li>)}
            </ul>
          )}
        </div>
        <div>
          <h4>{v('footerSupportTitle')}</h4>
          <ul>{v('footerLinks').map((l, i) => l.title && <li key={i}><SiteLink to={l.link}>{l.title}</SiteLink></li>)}</ul>
        </div>
        <div>
          <h4>{v('footerContactTitle')}</h4>
          <p className="site-footer-address">{v('footerContactAddress')}</p>
          {phone && <p>Helpline: <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a></p>}
          {email && <p>Email: <a href={`mailto:${email}`}>{email}</a></p>}
        </div>
      </div>
      <div className="site-footer-end">
        <span>{v('footerCopyrightText')}</span>
        <a href="/admin" onClick={(e) => { e.preventDefault(); onStaff?.(); }}>Staff Portal</a>
      </div>
    </footer>
  );
}
