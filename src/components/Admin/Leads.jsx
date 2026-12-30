import React, { useContext, useState } from 'react';
import { Download } from 'lucide-react';
import { AppContext } from '../../context/AppContext';

const STATUSES = { new: 'New', contacted: 'Called', closed: 'Done' };

/** People who asked on the website to be called back. */
export default function Leads() {
  const { leads, updateLeadStatus, exportToCSV, showToast } = useContext(AppContext);
  const [filter, setFilter] = useState('all');
  const shown = leads.filter(l => filter === 'all' || (l.status || 'new') === filter);

  const change = async (lead, status) => {
    if (await updateLeadStatus(lead.id, status)) showToast(`${lead.name}: ${STATUSES[status].toLowerCase()}.`);
  };

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: '800' }}>Callbacks</h1>
          <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.875rem' }}>People who asked on the website to be called.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <select className="form-input" aria-label="Show" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: 'auto' }}>
            <option value="all">All</option>
            {Object.entries(STATUSES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
          <button type="button" className="btn btn-outline" onClick={() => exportToCSV('callbacks', leads)}><Download size={16} aria-hidden="true" /> Export CSV</button>
        </div>
      </div>
      <div className="card" style={{ overflowX: 'auto' }}>
        {shown.length === 0
          ? <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.875rem' }}>No callback requests here.</p>
          : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid hsl(var(--border))' }}>
                  <th style={{ padding: '0.5rem' }}>Date</th><th>Name</th><th>Phone</th><th>Pincode</th><th>Needs</th><th>Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(lead => (
                  <tr key={lead.id} style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                    <td style={{ padding: '0.75rem 0.5rem', whiteSpace: 'nowrap' }}>{lead.date}</td>
                    <td style={{ fontWeight: '700' }}>{lead.name}</td>
                    <td style={{ whiteSpace: 'nowrap' }}><a href={`tel:${String(lead.phone || '').replace(/[^\d+]/g, '')}`}>{lead.phone}</a></td>
                    <td>{lead.pincode}</td>
                    <td style={{ maxWidth: '320px', overflowWrap: 'anywhere' }}>{lead.need}</td>
                    <td>
                      <select className="form-input" aria-label={`Status of ${lead.name}`} value={lead.status || 'new'} onChange={(e) => change(lead, e.target.value)} style={{ width: '110px' }}>
                        {Object.entries(STATUSES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </div>
    </div>
  );
}
