import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { HelpCircle, Plus, Zap, ChevronDown, ChevronUp, ExternalLink, MessageSquare, LineChart } from 'lucide-react';
import axios from 'axios';

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  const [totalCost, setTotalCost] = useState(null);
  const [dailyCosts, setDailyCosts] = useState([]);
  const [costExpanded, setCostExpanded] = useState(true);

  const isAiCostPage = location.pathname === '/ai-cost';

  // Active history item — read from URL
  const activeHistoryId = (() => {
    const p = new URLSearchParams(location.search);
    const id = p.get('history');
    return id ? Number(id) : null;
  })();

  const fetchHistory = useCallback(async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/chat-history');
      setHistoryItems(Array.isArray(res.data) ? res.data : []);
    } catch {
      setHistoryItems([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const fetchCost = useCallback(async () => {
    try {
      const [totalRes, dailyRes] = await Promise.all([
        axios.get('http://localhost:5000/api/ai-cost'),
        axios.get('http://localhost:5000/api/ai-cost/daily?days=30'),
      ]);
      setTotalCost(totalRes.data);
      setDailyCosts(dailyRes.data);
    } catch {
      // backend not reachable
    }
  }, []);

  // Fetch on mount + whenever the route changes
  useEffect(() => {
    fetchHistory();
    fetchCost();
  }, [location.pathname, location.search]);

  // Listen for new chats saved from Chat.jsx
  useEffect(() => {
    window.addEventListener('chatSaved', fetchHistory);
    return () => window.removeEventListener('chatSaved', fetchHistory);
  }, [fetchHistory]);

  const formatDate = (dateStr) => {
    // dateStr comes pre-formatted from backend as IST string e.g. "Apr 29, 2026 03:30 PM"
    // Just show the date + time compactly
    if (!dateStr) return '';
    // Strip the year and trim to "Apr 29, 03:30 PM"
    return dateStr.replace(/,\s*\d{4}/, '');
  };

  const formatCost = (val) => {
    if (val === 0) return '$0.0000';
    if (val < 0.0001) return `$${val.toFixed(6)}`;
    return `$${val.toFixed(4)}`;
  };

  return (
    <div className="sidebar">
      {/* Logo */}
      <div className="sidebar-logo" style={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
        <span>QUIKWINK</span>
      </div>

      {/* New Analysis */}
      <button className="new-analysis-btn" onClick={() => navigate('/chat')}>
        <Plus size={18} />
        New Analysis
      </button>

      {/* ── Chat History list ── */}
      <div className="sidebar-subtitle" style={{ marginTop: '20px' }}>RECENT CHATS</div>

      <div className="sidebar-history-list">
        {historyLoading ? (
          <div className="sidebar-history-empty">Loading...</div>
        ) : historyItems.length === 0 ? (
          <div className="sidebar-history-empty">No chats yet. Start a new analysis!</div>
        ) : (
          historyItems.map((item) => {
            const isActive = activeHistoryId === item.id;
            return (
              <div
                key={item.id}
                className={`sidebar-history-item ${isActive ? 'active' : ''}`}
                onClick={() => navigate(`/chat?history=${item.id}`)}
                title={item.title}
              >
                <div className="sidebar-history-icon">
                  <LineChart size={14} />
                </div>
                <div className="sidebar-history-text">
                  <div className="sidebar-history-title">{item.title || 'Conversation'}</div>
                  <div className="sidebar-history-date">{item.date || 'Recent'}</div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ── AI Cost Section ── */}
      <div
        className="sidebar-subtitle"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '20px', marginBottom: costExpanded ? '12px' : '0' }}
      >
        <span
          style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', color: isAiCostPage ? 'var(--primary-blue)' : undefined }}
          onClick={() => navigate('/ai-cost')}
          title="View full cost analytics"
        >
          <Zap size={13} />
          AI COST
          <ExternalLink size={10} style={{ opacity: 0.6 }} />
        </span>
        <span style={{ cursor: 'pointer' }} onClick={() => setCostExpanded(p => !p)}>
          {costExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </span>
      </div>

      {costExpanded && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0', marginBottom: '12px' }}>
          {/* Summary pill */}
          <div className="ai-cost-summary">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>All-time spend</span>
              <span style={{ fontSize: '14px', fontWeight: '700', color: 'var(--primary-blue)' }}>
                {totalCost ? formatCost(totalCost.total_cost_usd) : '—'}
              </span>
            </div>
            {totalCost && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px' }}>
                {[
                  { label: 'tokens', val: totalCost.total_tokens.toLocaleString() },
                  { label: 'input',  val: totalCost.input_tokens.toLocaleString() },
                  { label: 'output', val: totalCost.output_tokens.toLocaleString() },
                  { label: 'calls',  val: totalCost.total_calls },
                ].map(({ label, val }) => (
                  <div key={label} style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '11px', fontWeight: '600', color: 'var(--text-dark)' }}>{val}</div>
                    <div style={{ fontSize: '10px', color: 'var(--text-light)' }}>{label}</div>
                  </div>
                ))}
              </div>
            )}
            {totalCost && totalCost.total_tokens > 0 && (
              <div style={{ marginTop: '8px', height: '4px', borderRadius: '2px', overflow: 'hidden', backgroundColor: '#EBF3FF', display: 'flex' }}>
                <div style={{ width: `${(totalCost.input_tokens / totalCost.total_tokens) * 100}%`, backgroundColor: 'var(--primary-blue)' }} />
                <div style={{ flex: 1, backgroundColor: '#93C5FD' }} />
              </div>
            )}
            <div style={{ fontSize: '10px', color: 'var(--text-light)', marginTop: '4px', textAlign: 'center' }}>
              {totalCost?.model || 'claude-sonnet-4-6'}
            </div>
          </div>

          {/* Daily list */}
          {dailyCosts.length > 0 ? (
            <div className="ai-cost-daily-list">
              <div style={{ fontSize: '11px', fontWeight: '600', color: 'var(--text-muted)', padding: '8px 10px 4px', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                Daily Breakdown
              </div>
              {dailyCosts.map((day) => (
                <div key={day.date} className="ai-cost-day-row">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', fontWeight: '500', color: 'var(--text-dark)' }}>
                      {formatDate(day.date)}
                    </span>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--primary-blue)' }}>
                      {formatCost(day.cost_usd)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '3px' }}>
                    <span style={{ fontSize: '10px', color: 'var(--text-light)' }}>{day.total_tokens.toLocaleString()} tokens</span>
                    <span style={{ fontSize: '10px', color: 'var(--text-light)' }}>{day.calls} {day.calls === 1 ? 'call' : 'calls'}</span>
                  </div>
                  {day.total_tokens > 0 && (
                    <div style={{ marginTop: '4px', height: '3px', borderRadius: '2px', overflow: 'hidden', backgroundColor: '#EBF3FF', display: 'flex' }}>
                      <div style={{ width: `${(day.input_tokens / day.total_tokens) * 100}%`, backgroundColor: 'var(--primary-blue)' }} />
                      <div style={{ flex: 1, backgroundColor: '#93C5FD' }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: '12px', color: 'var(--text-light)', padding: '8px 10px', textAlign: 'center' }}>
              No usage yet.
            </div>
          )}
        </div>
      )}

      {/* Footer */}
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
