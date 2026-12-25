import React from 'react';
import { Lock } from 'lucide-react';

export default function RoleAccessWrapper({ children, allowedRoles, currentRole }) {
  const isAllowed = allowedRoles.includes(currentRole);
  
  if (!isAllowed) {
    return (
      <div className="card text-center animate-fade-in" style={{ padding: '4rem 2rem', border: '2px dashed hsl(var(--border))', maxWidth: '600px', margin: '3rem auto' }}>
        <div style={{ backgroundColor: 'hsl(var(--destructive-bg))', color: 'hsl(var(--destructive))', width: '56px', height: '56px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
          <Lock size={28} />
        </div>
        <h2 style={{ fontSize: '1.25rem', fontWeight: '800', marginBottom: '0.5rem' }}>Access Denied</h2>
        <p style={{ fontSize: '0.85rem', color: 'hsl(var(--text-muted))', marginBottom: '1.5rem', lineHeight: '1.5' }}>
          Your role (<strong>{currentRole || 'none'}</strong>) does not have scoped authorization to inspect or write data to this panel.
        </p>
        <div style={{ fontSize: '0.8rem', color: 'hsl(var(--primary))', fontWeight: '600' }}>
          Ask a Super Admin to change your role if you need access to this panel.
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
