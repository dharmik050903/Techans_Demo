import React from 'react';
import { Search } from 'lucide-react';
import { useLocation } from 'react-router-dom';

const Header = () => {
  const location = useLocation();
  const isChatPage = location.pathname === '/chat';

  return (
    <div className="header">
      <div className="header-left">
        {!isChatPage && (
          <div style={{ fontSize: '18px', fontWeight: '600', color: 'var(--primary-blue)' }}>
            Intelligence Hub
            <br />
            <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: '500' }}>Enterprise Analytics</span>
          </div>
        )}
      </div>

      <div className="header-center">
        {isChatPage && (
          <div className="search-bar">
            <Search size={18} color="var(--text-muted)" />
            <input type="text" placeholder="Search..." />
          </div>
        )}
      </div>

      <div className="header-right" />
    </div>
  );
};

export default Header;
