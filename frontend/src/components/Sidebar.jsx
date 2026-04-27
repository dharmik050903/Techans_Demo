import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { MessageSquare, Bookmark, HelpCircle, Plus, LineChart } from 'lucide-react';
import axios from 'axios';

const Sidebar = () => {
  const navigate = useNavigate();
  const [historyItems, setHistoryItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const response = await axios.get('http://localhost:5000/api/history');
        if (response.data && Array.isArray(response.data)) {
          setHistoryItems(response.data);
        }
      } catch (error) {
        console.error('Error fetching history:', error);
        setHistoryItems([]); // No dummy data, stay empty on failure
      } finally {
        setIsLoading(false);
      }
    };

    fetchHistory();
  }, []);

  return (
    <div className="sidebar">
      <div className="sidebar-logo" style={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
        {/* <div style={{ width: 24, height: 24, borderRadius: '50%', backgroundColor: 'var(--text-dark)' }}></div> */}
        <span>QUIKWINK</span>
      </div>

      <button className="new-analysis-btn" onClick={() => navigate('/')}>
        <Plus size={18} />
        New Analysis
      </button>

      <div className="sidebar-subtitle" style={{marginTop: '24px'}}>QUICK LINKS</div>
      <div className="nav-menu" style={{flexGrow: 0, marginBottom: '24px'}}>
        <NavLink to="/chat?view=history" className={({isActive}) => isActive && window.location.search.includes('view=history') ? "nav-item active" : "nav-item"}>
          <MessageSquare size={18} />
          Chat History
        </NavLink>
        <NavLink to="/chat?view=saved" className={({isActive}) => isActive && window.location.search.includes('view=saved') ? "nav-item active" : "nav-item"}>
          <Bookmark size={18} />
          Saved Chat
        </NavLink>
      </div>

      <div className="sidebar-subtitle">CHART HISTORY</div>
      
      <div className="nav-menu">
        {isLoading ? (
          <div className="nav-item" style={{ fontSize: '12px', color: 'var(--text-light)', cursor: 'default' }}>
            Loading...
          </div>
        ) : historyItems.length > 0 ? (
          historyItems.map((item) => (
            <NavLink 
              key={item.id || item.title} 
              to={`/chat?history=${encodeURIComponent(item.id || item.title)}`} 
              className={({isActive}) => isActive ? "nav-item active" : "nav-item"}
            >
              {item.type === 'bookmark' ? <Bookmark size={18} /> : <LineChart size={18} />}
              {item.title}
            </NavLink>
          ))
        ) : (
          <div className="nav-item" style={{ fontSize: '12px', color: 'var(--text-light)', cursor: 'default' }}>
            No history available
          </div>
        )}
      </div>

      <div className="sidebar-footer">
        <a href="mailto:support@quikwink.com" className="nav-item" style={{ textDecoration: 'none' }}>
          <HelpCircle size={18} />
          Support
        </a>
      </div>
    </div>
  );
};

export default Sidebar;
