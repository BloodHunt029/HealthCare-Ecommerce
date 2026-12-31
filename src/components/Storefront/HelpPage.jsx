import React, { useContext, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { siteValue } from '../../design';
import ContactButtons from './ContactButtons';

const LINKS = [
  ['/track', 'Track an order'],
  ['/pages/shipping-policy', 'Delivery'],
  ['/pages/refund-policy', 'Returns and refunds'],
  ['/services', 'Request home setup']
];
const articleDate = (date) => {
  const d = new Date(date || '');
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
};

export default function HelpPage({ onNavigate }) {
  const { faqs, blogs, layout } = useContext(AppContext);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [articleId, setArticleId] = useState(null);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (...texts) => {
    const text = texts.join(' ').toLowerCase();
    return words.every(w => text.includes(w));
  };
  const categories = ['All', ...new Set((faqs || []).map(f => f.category).filter(Boolean))];
  const active = categories.includes(category) ? category : 'All';
  const questions = (faqs || []).filter(f => (active === 'All' || f.category === active) && matches(f.question, f.answer));
  const articles = (blogs || []).filter(b => matches(b.title, b.summary, b.content));
  const article = (blogs || []).find(b => b.id === articleId);

  const openArticle = (id) => {
    setArticleId(id);
    window.scrollTo(0, 0);
  };
  const follow = (path) => (e) => {
    if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    onNavigate(path);
  };

  if (article) {
    return (
      <article className="narrow-page help-article">
        <button type="button" className="link-button back-link" onClick={() => openArticle(null)}><ArrowLeft size={16} aria-hidden="true" /> All help</button>
        <h1>{article.title}</h1>
        <p className="help-byline">{[article.author, articleDate(article.date)].filter(Boolean).join(' · ')}</p>
        {article.summary && <p className="help-lead">{article.summary}</p>}
        <div className="help-body">{article.content}</div>
        <div className="page-help"><p>Need help choosing?</p><ContactButtons message={`Hello, I read "${article.title}" and have a question.`} /></div>
      </article>
    );
  }

  return (
    <div className="narrow-page" data-edit="help">
      <h1>{siteValue(layout, 'helpTitle')}</h1>
      <div className="help-search">
        <Search size={18} aria-hidden="true" />
        <input className="form-input" type="search" aria-label="Search help" placeholder="Search questions and articles" value={query} onChange={e => setQuery(e.target.value)} />
      </div>

      {words.length === 0 && siteValue(layout, 'helpLinks') && (
        <nav className="help-links" aria-label="Common tasks">
          {LINKS.map(([path, label]) => <a key={path} href={path} onClick={follow(path)}>{label} <ChevronRight size={18} aria-hidden="true" /></a>)}
        </nav>
      )}

      {words.length > 0 && questions.length + articles.length === 0 && <p role="status">Nothing matches "{query.trim()}". Try another word, or ask us below.</p>}

      {(questions.length > 0 || (words.length === 0 && categories.length > 1)) && (
        <section>
          <h2>{siteValue(layout, 'helpQuestionsTitle')}</h2>
          {categories.length > 2 && (
            <div className="help-categories">
              {categories.map(c => <button key={c} type="button" className={`filter-chip ${active === c ? 'selected' : ''}`} aria-pressed={active === c} onClick={() => setCategory(c)}>{c}</button>)}
            </div>
          )}
          {questions.map(f => (
            <details key={f.id} className="help-question">
              <summary>{f.question}<ChevronDown size={18} aria-hidden="true" /></summary>
              <p>{f.answer}</p>
            </details>
          ))}
        </section>
      )}

      {articles.length > 0 && (
        <section>
          <h2>{siteValue(layout, 'helpGuidesTitle')}</h2>
          {articles.map(b => (
            <button key={b.id} type="button" className="help-guide" onClick={() => openArticle(b.id)}>
              <span><strong>{b.title}</strong><span>{b.summary}</span></span><ChevronRight size={18} aria-hidden="true" />
            </button>
          ))}
        </section>
      )}

      <div className="page-help"><p>Still need help?</p><ContactButtons message="Hello, I have a question." /></div>
    </div>
  );
}
