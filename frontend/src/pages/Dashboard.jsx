import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, TrendingUp, Activity, Calendar } from 'lucide-react';
import { BarChart, Bar, LineChart, Line, ResponsiveContainer, AreaChart, Area, Tooltip } from 'recharts';
import axios from 'axios';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

const trendLabel = (filter) => {
  switch (filter) {
    case 'Week':    return 'vs previous week';
    case '15 Days': return 'vs previous 15 days';
    case 'Year':    return 'vs previous year';
    default:        return 'vs previous month';
  }
};

const Dashboard = () => {
  const [query, setQuery] = useState('');
  const [dashboardData, setDashboardData] = useState({
    revenue: { value: '...', trend: '...', data: [] },
    trend: { status: 'Loading...', description: '', data: [] },
    orders: { total: 0, pending: 0, trend: '0%', data: [] },
  });
  const [isLoading, setIsLoading] = useState(true);
  const [timeFilter, setTimeFilter] = useState('Month');
  const [dateRange, setDateRange] = useState([null, null]);
  const [startDate, endDate] = dateRange;
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const fetchDashboardData = async () => {
      setIsLoading(true);
      try {
        let filterParam = timeFilter.toLowerCase().replace(' ', '-');
        let url = `http://localhost:5000/api/dashboard?time=${filterParam}`;
        if (timeFilter === 'custom' && startDate && endDate) {
          const startStr = startDate.toISOString().split('T')[0];
          const endStr = endDate.toISOString().split('T')[0];
          url += `&start=${startStr}&end=${endStr}`;
        }
        const response = await axios.get(url);
        if (response.data) setDashboardData(response.data);
      } catch {
        setDashboardData({
          revenue: { value: '$0', trend: '0%', data: [] },
          trend: { status: 'No Data', description: 'Awaiting data', data: [] },
          orders: { total: 0, pending: 0, trend: '0%', data: [] },
        });
      } finally {
        setIsLoading(false);
      }
    };
    fetchDashboardData();
  }, [timeFilter, startDate, endDate]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (query.trim()) {
      navigate(`/chat?q=${encodeURIComponent(query)}`);
    }
  };

  const handleChipClick = (text) => {
    navigate(`/chat?q=${encodeURIComponent(text)}`);
  };

  return (
    <div className="dashboard-container">
      <h1 className="dashboard-title">What do you need to analyze?</h1>

      <form onSubmit={handleSearch} className="main-search">
        <div className="main-search-input-wrapper">
          <input
            type="text"
            placeholder="Type your business analysis query..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="main-search-actions">
            <button type="submit" className="submit-btn" disabled={!query.trim()}>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </form>

      <div className="suggestion-chips">
        <div className="chip" onClick={() => handleChipClick('Q3 Revenue Forecast')}>Q3 Revenue Forecast</div>
        <div className="chip" onClick={() => handleChipClick('Churn Risk Analysis')}>Churn Risk Analysis</div>
        <div className="chip" onClick={() => handleChipClick('Market Share YoY')}>Market Share YoY</div>
      </div>

      {/* Filters */}
      <div style={{ width: '100%', display: 'flex', justifyContent: 'flex-end', marginBottom: '16px', gap: '8px', alignItems: 'center' }}>
        <div style={{ position: 'relative', display: 'inline-block', minWidth: '110px' }} ref={dropdownRef}>
          <div
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            style={{ padding: '7px 32px 7px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', fontSize: '13px', color: 'var(--text-dark)', backgroundColor: 'white', cursor: 'pointer', fontWeight: '500', boxShadow: 'var(--shadow-sm)', display: 'flex', alignItems: 'center', userSelect: 'none' }}
          >
            {timeFilter === 'custom' ? 'Custom' : timeFilter}
            <div style={{ position: 'absolute', right: '12px', color: 'var(--text-muted)', display: 'flex', transition: 'transform 0.2s', transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
            </div>
          </div>
          {isDropdownOpen && (
            <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, width: '100%', backgroundColor: 'white', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)', zIndex: 50, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              {['Week', '15 Days', 'Month', 'Year'].map(option => (
                <div
                  key={option}
                  onClick={() => { setTimeFilter(option); setDateRange([null, null]); setIsDropdownOpen(false); }}
                  style={{ padding: '8px 16px', fontSize: '13px', cursor: 'pointer', backgroundColor: timeFilter === option ? '#EBF3FF' : 'white', color: timeFilter === option ? 'var(--primary-blue)' : 'var(--text-dark)', fontWeight: timeFilter === option ? '600' : '400', transition: 'background-color 0.1s' }}
                  onMouseEnter={(e) => { if (timeFilter !== option) e.currentTarget.style.backgroundColor = '#F3F4F6'; }}
                  onMouseLeave={(e) => { if (timeFilter !== option) e.currentTarget.style.backgroundColor = 'white'; }}
                >
                  {option}
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Calendar size={16} style={{ position: 'absolute', left: '10px', color: 'var(--text-muted)', zIndex: 10, pointerEvents: 'none' }} />
          <DatePicker
            selectsRange={true}
            startDate={startDate}
            endDate={endDate}
            onChange={(update) => {
              setDateRange(update);
              if (update[0]) setTimeFilter('custom');
              if (!update[0] && !update[1]) setTimeFilter('Month');
            }}
            placeholderText="Select Date Range"
            className={`custom-datepicker ${timeFilter === 'custom' ? 'active' : ''}`}
            dateFormat="MMM d"
            isClearable={true}
          />
        </div>
      </div>

      {/* Cards Grid */}
      <div className="cards-grid">
        {/* Revenue Card */}
        <div className="metric-card">
          <div className="card-header">
            <Activity size={16} color="var(--primary-blue)" />
            Revenue Overview
          </div>
          <div className="card-value">{dashboardData.revenue?.value || '$0'}</div>
          <div className="card-trend">
            <TrendingUp size={14} /> {dashboardData.revenue?.trend || '0%'} {trendLabel(timeFilter)}
          </div>
          <div className="card-chart-container">
            {dashboardData.revenue?.data?.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dashboardData.revenue.data}>
                  <Bar dataKey="value" fill="#BFDBFE" radius={[4, 4, 0, 0]} activeBar={{ fill: 'var(--primary-blue)' }} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontSize: '12px' }}>{isLoading ? 'Loading...' : 'No Data Available'}</div>
            )}
          </div>
        </div>

        {/* Market Trend Card */}
        <div className="metric-card">
          <div className="card-header">
            <TrendingUp size={16} color="var(--primary-blue)" />
            Market Trend
          </div>
          <div className="card-value">{dashboardData.trend?.status || 'No Data'}</div>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{dashboardData.trend?.description || ''}</div>
          <div className="card-chart-container">
            {dashboardData.trend?.data?.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dashboardData.trend.data}>
                  <Line type="monotone" dataKey="value" stroke="var(--primary-blue)" strokeWidth={3} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontSize: '12px' }}>{isLoading ? 'Loading...' : 'No Data Available'}</div>
            )}
          </div>
        </div>

        {/* Orders Card */}
        <div className="metric-card">
          <div className="card-header">
            <Activity size={16} color="var(--primary-blue)" />
            Orders
          </div>
          <div className="card-value">
            {isLoading ? '...' : (dashboardData.orders?.total ?? 0).toLocaleString()}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '4px' }}>
            <div className="card-trend">
              <TrendingUp size={14} /> {dashboardData.orders?.trend || '0%'} vs prev period
            </div>
            {dashboardData.orders?.pending > 0 && (
              <div style={{ fontSize: '12px', color: '#F59E0B', fontWeight: '500' }}>
                {dashboardData.orders.pending} pending
              </div>
            )}
          </div>
          <div className="card-chart-container">
            {dashboardData.orders?.data?.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dashboardData.orders.data}>
                  <defs>
                    <linearGradient id="ordersGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Tooltip contentStyle={{ fontSize: '11px', padding: '4px 8px', borderRadius: '6px', border: '1px solid #e2e8f0' }} formatter={(val) => [val, 'Orders']} labelFormatter={(label) => label} />
                  <Area type="monotone" dataKey="value" stroke="#2563EB" strokeWidth={2} fill="url(#ordersGradient)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontSize: '12px' }}>{isLoading ? 'Loading...' : 'No Data Available'}</div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default Dashboard;
