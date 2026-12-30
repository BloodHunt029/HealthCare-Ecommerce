import React, { useState, useContext } from 'react';
import { AppContext } from '../../context/AppContext';
import { LEGAL_PAGES } from '../../routing';
import { FileText, Plus, Trash2, BookOpen, HelpCircle, Edit3, Eye, X } from 'lucide-react';

export default function ContentCMS({ setActiveAdminTab }) {
  const { blogs, addBlog, deleteBlog, faqs, addFAQ, deleteFAQ, showToast } = useContext(AppContext);

  const [activeTab, setActiveTab] = useState('blog'); // 'pages' | 'blog' | 'faq'

  // New Blog Modal State
  const [showBlogModal, setShowBlogModal] = useState(false);
  const [blogTitle, setBlogTitle] = useState('');
  const [blogCategory, setBlogCategory] = useState('Home Care');
  const [blogAuthor, setBlogAuthor] = useState('');
  const [blogSummary, setBlogSummary] = useState('');
  const [blogContent, setBlogContent] = useState('');

  // New FAQ State
  const [showFaqModal, setShowFaqModal] = useState(false);
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');

  // Add Blog Action
  const handleCreateBlog = async (e) => {
    e.preventDefault();
    if (!blogTitle || !blogSummary) return;
    const saved = await addBlog({
      title: blogTitle,
      category: blogCategory,
      author: blogAuthor,
      summary: blogSummary,
      content: blogContent || blogSummary
    });
    if (!saved) return;
    showToast('Article published on the Help page.');
    setShowBlogModal(false);
    setBlogTitle('');
    setBlogSummary('');
    setBlogContent('');
  };

  // Add FAQ Action
  const handleCreateFAQ = async (e) => {
    e.preventDefault();
    if (!faqQuestion || !faqAnswer) return;
    const saved = await addFAQ({
      question: faqQuestion,
      answer: faqAnswer
    });
    if (!saved) return;
    showToast('Question published on the Help page.');
    setShowFaqModal(false);
    setFaqQuestion('');
    setFaqAnswer('');
  };

  return (
    <div className="animate-fade-in" style={{ padding: '0 0.5rem 3rem' }}>
      
      {/* Header Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: '800', color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <BookOpen size={24} style={{ color: '#0d9488' }} /> Help articles, questions and policies
          </h1>
          <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '4px 0 0' }}>
            Articles and questions appear on the website's Help page as soon as they are saved.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          {activeTab === 'blog' && (
            <button className="btn btn-primary" onClick={() => setShowBlogModal(true)} style={{ fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Plus size={18} /> New Blog Post
            </button>
          )}
          {activeTab === 'faq' && (
            <button className="btn btn-primary" onClick={() => setShowFaqModal(true)} style={{ fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Plus size={18} /> Add New FAQ
            </button>
          )}
        </div>
      </div>

      {/* Module Navigation Tabs */}
      <div style={{ display: 'flex', overflowX: 'auto', borderBottom: '2px solid #e2e8f0', marginBottom: '1.5rem', gap: '1.5rem' }}>
        {[
          { id: 'blog', label: 'Caregiver Blog Articles', count: blogs.length, icon: Edit3 },
          { id: 'faq', label: 'Helpdesk FAQs', count: faqs.length, icon: HelpCircle },
          { id: 'pages', label: 'Policy pages', count: Object.keys(LEGAL_PAGES).length, icon: FileText }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.5rem',
                padding: '0.75rem 0.25rem',
                borderBottom: isActive ? '3px solid #0d9488' : '3px solid transparent',
                color: isActive ? '#0d9488' : '#64748b',
                fontWeight: isActive ? '800' : '600',
                fontSize: '0.9rem',
                cursor: 'pointer',
                background: 'none',
                borderTop: 'none', borderLeft: 'none', borderRight: 'none',
                transition: 'all 0.2s ease-in-out'
              }}
            >
              <Icon size={18} />
              <span>{tab.label}</span>
              <span style={{
                backgroundColor: isActive ? '#ccfbf1' : '#f1f5f9',
                color: isActive ? '#0f766e' : '#64748b',
                fontSize: '0.75rem', padding: '2px 8px', borderRadius: '12px', fontWeight: '700'
              }}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab === 'pages' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <p style={{ fontSize: '0.85rem', color: '#475569', marginBottom: '0.75rem' }}>
            These pages are written for you and filled in with your business name, address, return window, delivery times and grievance officer from Settings.
          </p>
          {Object.entries(LEGAL_PAGES).map(([page, title]) => (
            <div key={page} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 0', borderTop: '1px solid #f1f5f9' }}>
              <strong style={{ fontSize: '0.9rem' }}>{title}</strong>
              <a className="btn btn-outline btn-sm" href={`/pages/${page}`} target="_blank" rel="noreferrer"><Eye size={14} /> View on website</a>
            </div>
          ))}
          <button type="button" className="btn btn-primary" style={{ marginTop: '1rem' }} onClick={() => setActiveAdminTab('settings')}>Edit the details in Settings (Branding & Contact)</button>
        </div>
      )}

      {/* ----------------- TAB 3: CAREGIVER BLOG ARTICLES ----------------- */}
      {activeTab === 'blog' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '1.25rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#fafafa', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: '800', margin: 0, color: '#1e293b' }}>
              Published Blog Articles ({blogs.length})
            </h3>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Displayed on Caregiver Blog Section</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {blogs.length === 0 ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>No blog articles published yet.</div>
            ) : (
              blogs.map(blog => (
                <div key={blog.id} style={{ padding: '1.25rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1.5rem' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
                      <span style={{ fontSize: '0.75rem', backgroundColor: '#ccfbf1', color: '#0f766e', padding: '2px 8px', borderRadius: '4px', fontWeight: '700' }}>
                        {blog.category}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>By {blog.author || 'AyuMedCare Staff'} • {blog.date}</span>
                    </div>
                    <h4 style={{ fontSize: '1rem', fontWeight: '800', color: '#1e293b', margin: '0 0 0.35rem' }}>{blog.title}</h4>
                    <p style={{ fontSize: '0.85rem', color: '#64748b', margin: 0, lineHeight: '1.5' }}>{blog.summary}</p>
                  </div>

                  <button 
                    className="btn btn-ghost btn-sm"
                    onClick={() => deleteBlog(blog.id)}
                    style={{ color: '#ef4444', flexShrink: 0 }}
                  >
                    <Trash2 size={16} /> Delete
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ----------------- TAB 4: HELPDESK FAQS ----------------- */}
      {activeTab === 'faq' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '1.25rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#fafafa', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: '800', margin: 0, color: '#1e293b' }}>
              Patient & Equipment FAQs ({faqs.length})
            </h3>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Live on Storefront PDP & FAQ Page</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {faqs.length === 0 ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>No FAQs added yet.</div>
            ) : (
              faqs.map(faq => (
                <div key={faq.id} style={{ padding: '1.25rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1.5rem' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: '800', fontSize: '0.95rem', color: '#1e293b', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <HelpCircle size={16} style={{ color: '#0d9488' }} /> Q: {faq.question}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: '#475569', lineHeight: '1.5', paddingLeft: '1.4rem' }}>
                      A: {faq.answer}
                    </div>
                  </div>

                  <button 
                    className="btn btn-ghost btn-sm"
                    onClick={() => deleteFAQ(faq.id)}
                    style={{ color: '#ef4444', flexShrink: 0 }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* NEW BLOG MODAL */}
      {showBlogModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)',
          zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem'
        }}>
          <div className="card animate-fade-in" style={{ backgroundColor: '#ffffff', maxWidth: '580px', width: '100%', borderRadius: '12px', padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Edit3 size={20} style={{ color: '#0d9488' }} /> Create New Caregiver Article
              </h3>
              <button type="button" onClick={() => setShowBlogModal(false)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateBlog} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontWeight: '700' }}>Article Title *</label>
                <input type="text" className="form-input" required placeholder="e.g. Oxygen Therapy Guidelines for COPD Patients at Home" value={blogTitle} onChange={(e) => setBlogTitle(e.target.value)} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>Category</label>
                  <input type="text" className="form-input" value={blogCategory} onChange={(e) => setBlogCategory(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>Author Name</label>
                  <input type="text" className="form-input" value={blogAuthor} onChange={(e) => setBlogAuthor(e.target.value)} />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontWeight: '700' }}>Short Summary *</label>
                <textarea className="form-input" rows="2" required placeholder="Brief excerpt for preview cards..." value={blogSummary} onChange={(e) => setBlogSummary(e.target.value)} />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontWeight: '700' }}>Full Article Body</label>
                <textarea className="form-input" rows="5" placeholder="Full article content..." value={blogContent} onChange={(e) => setBlogContent(e.target.value)} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowBlogModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ fontWeight: '700' }}>Publish Article</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NEW FAQ MODAL */}
      {showFaqModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)',
          zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem'
        }}>
          <div className="card animate-fade-in" style={{ backgroundColor: '#ffffff', maxWidth: '480px', width: '100%', borderRadius: '12px', padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <HelpCircle size={20} style={{ color: '#0d9488' }} /> Add Patient FAQ
              </h3>
              <button type="button" onClick={() => setShowFaqModal(false)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateFAQ} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontWeight: '700' }}>Question *</label>
                <input type="text" className="form-input" required placeholder="e.g. Do you provide sanitized wheelchairs for rent?" value={faqQuestion} onChange={(e) => setFaqQuestion(e.target.value)} />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontWeight: '700' }}>Detailed Answer *</label>
                <textarea className="form-input" rows="4" required placeholder="Clear explanation for patients..." value={faqAnswer} onChange={(e) => setFaqAnswer(e.target.value)} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowFaqModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ fontWeight: '700' }}>Save FAQ</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
