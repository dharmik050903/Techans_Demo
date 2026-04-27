import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, FileUp, ArrowRight, TrendingUp, Users, Activity, X, Calendar } from 'lucide-react';
import { BarChart, Bar, LineChart, Line, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import axios from 'axios';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

const Dashboard = () => {
  const [query, setQuery] = useState('');
  const [file, setFile] = useState(null);
  const [dashboardData, setDashboardData] = useState({
    revenue: { value: '...', trend: '...', data: [] },
    trend: { status: 'Loading...', description: '', data: [] },
    demographics: { data: [] }
  });
  const [isLoading, setIsLoading] = useState(true);
  const [timeFilter, setTimeFilter] = useState('Month');
  const [dateRange, setDateRange] = useState([null, null]);
  const [startDate, endDate] = dateRange;
  const [isDragging, setIsDragging] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  
  const fileInputRef = useRef(null);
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
    // Fetch real data from backend, no dummy data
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
        if (response.data) {
          setDashboardData(response.data);
        }
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        // Setting an empty structure if backend is not available
        setDashboardData({
          revenue: { value: '$0', trend: '0%', data: [] },
          trend: { status: 'No Data', description: 'Awaiting data', data: [] },
          demographics: { data: [] }
        });
      } finally {
        setIsLoading(false);
      }
    };
    fetchDashboardData();
  }, [timeFilter, startDate, endDate]);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (query.trim() || file) {
      if (file) {
        // If there's a file, we might want to upload it first or pass its info
        const formData = new FormData();
        formData.append('file', file);
        if (query) formData.append('query', query);
        
        try {
          await axios.post('http://localhost:5000/api/upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
          });
        } catch (error) {
          console.error('Error uploading file:', error);
        }
      }
      navigate(`/chat?q=${encodeURIComponent(query)}`);
    }
  };

  const handleChipClick = (text) => {
    navigate(`/chat?q=${encodeURIComponent(text)}`);
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current.click();
  };

  const removeFile = () => {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="dashboard-container">
      <h1 className="dashboard-title">What do you need to analyze?</h1>
      
      <form onSubmit={handleSearch} className="main-search">
        <div 
          className="main-search-input-wrapper"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={isDragging ? { borderColor: 'var(--primary-blue)', backgroundColor: '#F0F5FF', transform: 'scale(1.02)' } : {}}
        >
          {file && (
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: '#EBF3FF', padding: '4px 8px', borderRadius: '16px', fontSize: '12px', marginRight: '8px', color: 'var(--primary-blue)', maxWidth: '150px' }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name}</span>
              <X size={14} style={{ marginLeft: '4px', cursor: 'pointer', flexShrink: 0 }} onClick={removeFile} />
            </div>
          )}
          
          <input 
            type="text" 
            placeholder={file ? "Add a message..." : "Type your business analysis query or drag data files..."}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="main-search-actions">
            <input 
              type="file" 
              ref={fileInputRef} 
              style={{ display: 'none' }} 
              accept="image/jpeg, image/png, application/pdf, .xlsx, .xls, .doc, .docx, .ppt, .pptx"
              onChange={handleFileChange}
            />
            <button type="button" className="icon-btn" onClick={triggerFileInput}>
              <FileUp size={18} />
            </button>
            <button type="submit" className="submit-btn" disabled={!query.trim() && !file}>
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

      <div style={{ width: '100%', display: 'flex', justifyContent: 'flex-end', marginBottom: '16px', gap: '8px', alignItems: 'center' }}>
        <div style={{ position: 'relative', display: 'inline-block', minWidth: '110px' }} ref={dropdownRef}>
          <div 
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            style={{
              padding: '7px 32px 7px 16px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              fontSize: '13px',
              color: 'var(--text-dark)',
              backgroundColor: 'white',
              cursor: 'pointer',
              fontWeight: '500',
              boxShadow: 'var(--shadow-sm)',
              display: 'flex',
              alignItems: 'center',
              userSelect: 'none'
            }}
          >
            {timeFilter === 'custom' ? 'Custom' : timeFilter}
            <div style={{ position: 'absolute', right: '12px', color: 'var(--text-muted)', display: 'flex', transition: 'transform 0.2s', transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
            </div>
          </div>

          {isDropdownOpen && (
            <div style={{
              position: 'absolute',
              top: 'calc(100% + 4px)',
              left: 0,
              width: '100%',
              backgroundColor: 'white',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              boxShadow: 'var(--shadow-lg)',
              zIndex: 50,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column'
            }}>
              {['Day', 'Week', '15 Days', 'Month', 'Year'].map(option => (
                <div
                  key={option}
                  onClick={() => {
                    setTimeFilter(option);
                    setDateRange([null, null]);
                    setIsDropdownOpen(false);
                  }}
                  style={{
                    padding: '8px 16px',
                    fontSize: '13px',
                    cursor: 'pointer',
                    backgroundColor: timeFilter === option ? '#EBF3FF' : 'white',
                    color: timeFilter === option ? 'var(--primary-blue)' : 'var(--text-dark)',
                    fontWeight: timeFilter === option ? '600' : '400',
                    transition: 'background-color 0.1s'
                  }}
                  onMouseEnter={(e) => {
                    if (timeFilter !== option) e.currentTarget.style.backgroundColor = '#F3F4F6';
                  }}
                  onMouseLeave={(e) => {
                    if (timeFilter !== option) e.currentTarget.style.backgroundColor = 'white';
                  }}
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
              if (update[0] && update[1]) {
                setTimeFilter('custom');
              } else if (update[0] && !update[1]) {
                // Just starting selection, don't trigger backend yet
                setTimeFilter('custom');
              } else if (!update[0] && !update[1]) {
                // Cleared the selection
                setTimeFilter('Month');
              }
            }}
            placeholderText="Select Date Range"
            className={`custom-datepicker ${timeFilter === 'custom' ? 'active' : ''}`}
            dateFormat="MMM d"
            isClearable={true}
          />
        </div>
      </div>

      <div className="cards-grid">
        {/* Revenue Card */}
        <div className="metric-card">
          <div className="card-header">
            <Activity size={16} color="var(--primary-blue)" />
            Revenue Overview
          </div>
          <div className="card-value">{dashboardData.revenue?.value || '$0'}</div>
          <div className="card-trend">
            <TrendingUp size={14} /> {dashboardData.revenue?.trend || '0%'} vs last year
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

        {/* Trend Card */}
        <div className="metric-card">
          <div className="card-header">
            <TrendingUp size={16} color="var(--primary-blue)" />
            Market Trend
          </div>
          <div className="card-value">{dashboardData.trend?.status || 'No Data'}</div>
          <div style={{fontSize: '13px', color: 'var(--text-muted)'}}>{dashboardData.trend?.description || ''}</div>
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

        {/* Demographics Card */}
        <div className="metric-card">
          <div className="card-header">
            <Users size={16} color="var(--primary-blue)" />
            Demographics
          </div>
          <div className="card-chart-container" style={{ height: '140px', marginTop: 0 }}>
            {dashboardData.demographics?.data?.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={dashboardData.demographics.data}
                    innerRadius={40}
                    outerRadius={60}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {dashboardData.demographics.data.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontSize: '12px' }}>{isLoading ? 'Loading...' : 'No Data Available'}</div>
            )}
          </div>
          {dashboardData.demographics?.data?.length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '16px' }}>
              {dashboardData.demographics.data.map((item) => (
                <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: 'var(--text-muted)' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: item.color }}></div>
                  {item.name}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
