import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, Cell,
} from 'recharts';
import { Zap, TrendingUp, Hash, ArrowDownUp, Phone } from 'lucide-react';
import axios from 'axios';

const TABS = ['Week', 'Month', 'Year'];

// claude-sonnet-4-6 pricing
const INPUT_PER_M  = 3.00;
const OUTPUT_PER_M = 15.00;

const fmt = (v) => {
  if (v === 0) return '$0.0000';
  if (v < 0.0001) return `$${v.toFixed(6)}`;
  if (v < 0.01) return `$${v.toFixed(5)}`;
  return `$${v.toFixed(4)}`;
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const inp  = payload.find(p => p.dataKey === 'input_cost_usd');
  const outp = payload.find(p => p.dataKey === 'output_cost_usd');
  const total = (inp?.value || 0) + (outp?.value || 0);
  const tokens = payload[0]?.payload?.total_tokens || 0;
  const calls  = payload[0]?.payload?.calls || 0;
  return (
    <div style={{ background: 'white', border: '1px solid #E5E7EB', borderRadius: 8, padding: '10px 14px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', fontSize: 12 }}>
      <div style={{ fontWeight: 700, marginBottom: 6, color: '#1F2937' }}>{label}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 4 }}>
        <span style={{ color: '#6B7280' }}>Total cost</span>
        <span style={{ fontWeight: 700, color: '#0056FF' }}>{fmt(total)}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 2 }}>
        <span style={{ color: '#6B7280', display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: '#0056FF', display: 'inline-block' }} /> Input
        </span>
        <span style={{ fontWeight: 600 }}>{fmt(inp?.value || 0)}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 6 }}>
        <span style={{ color: '#6B7280', display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: '#93C5FD', display: 'inline-block' }} /> Output
        </span>
        <span style={{ fontWeight: 600 }}>{fmt(outp?.value || 0)}</span>
      </div>
      <div style={{ borderTop: '1px solid #F3F4F6', paddingTop: 6, display: 'flex', gap: 16 }}>
        <span style={{ color: '#6B7280' }}>{tokens.toLocaleString()} tokens</span>
        <span style={{ color: '#6B7280' }}>{calls} {calls === 1 ? 'call' : 'calls'}</span>
      </div>
    </div>
  );
};

const AICost = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('Month');
  const [chartData, setChartData] = useState([]);
  const [total, setTotal] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true);
      try {
        const [totalRes, chartRes] = await Promise.all([
          axios.get('http://localhost:5000/api/ai-cost'),
          fetchChartData(activeTab),
        ]);
        setTotal(totalRes.data);
        setChartData(chartRes);
      } catch {
        setChartData([]);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [activeTab]);

  const fetchChartData = async (tab) => {
    if (tab === 'Year') {
      const res = await axios.get('http://localhost:5000/api/ai-cost/monthly?months=12');
      // Reverse so oldest → newest (left → right on chart)
      return res.data.slice().reverse().map(d => ({
        ...d,
        label: formatMonth(d.month),
      }));
    }
    const days = tab === 'Week' ? 7 : 30;
    const res = await axios.get(`http://localhost:5000/api/ai-cost/daily?days=${days}`);
    return res.data.slice().reverse().map(d => ({
      ...d,
      label: formatDay(d.date),
    }));
  };

  const formatDay = (iso) => {
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const formatMonth = (ym) => {
    const [y, m] = ym.split('-');
    return new Date(+y, +m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  };

  const totalCostInView = chartData.reduce((s, d) => s + (d.cost_usd || 0), 0);
  const totalTokensInView = chartData.reduce((s, d) => s + (d.total_tokens || 0), 0);
  const totalCallsInView = chartData.reduce((s, d) => s + (d.calls || 0), 0);

  // Determine y-axis tick formatter
  const yTickFmt = (v) => v === 0 ? '$0' : v < 0.001 ? `$${(v * 1000).toFixed(2)}m` : `$${v.toFixed(4)}`;

  return (
    <div style={{ padding: '32px 40px', backgroundColor: '#F8F9FB', minHeight: '100%' }}>
      {/* Header */}
      <div style={{ marginBottom: '28px' }}>
        <button
          onClick={() => navigate('/')}
          style={{ background: 'none', border: 'none', color: 'var(--primary-blue)', fontSize: '13px', fontWeight: '600', cursor: 'pointer', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '4px', padding: 0 }}
        >
          ← Back to Dashboard
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: '#EBF3FF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Zap size={18} color="var(--primary-blue)" />
          </div>
          <div>
            <h1 style={{ fontSize: '20px', fontWeight: '700', color: 'var(--text-dark)', margin: 0 }}>AI Cost Analytics</h1>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>claude-sonnet-4-6 · $3/MTok input · $15/MTok output</p>
          </div>
        </div>
      </div>

      {/* Summary stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '28px' }}>
        <StatCard
          icon={<Zap size={15} color="var(--primary-blue)" />}
          label="All-time spend"
          value={total ? fmt(total.total_cost_usd) : '—'}
          sub={`${total?.total_calls ?? 0} total AI calls`}
          accent
        />
        <StatCard
          icon={<Hash size={15} color="var(--primary-blue)" />}
          label="Total tokens"
          value={total ? total.total_tokens.toLocaleString() : '—'}
          sub={`In: ${total?.input_tokens?.toLocaleString() ?? 0}  ·  Out: ${total?.output_tokens?.toLocaleString() ?? 0}`}
        />
        <StatCard
          icon={<TrendingUp size={15} color="var(--primary-blue)" />}
          label={`${activeTab} cost`}
          value={fmt(totalCostInView)}
          sub={`${totalTokensInView.toLocaleString()} tokens`}
        />
        <StatCard
          icon={<ArrowDownUp size={15} color="var(--primary-blue)" />}
          label={`${activeTab} calls`}
          value={totalCallsInView}
          sub="AI completions"
        />
      </div>

      {/* Chart card */}
      <div style={{ backgroundColor: 'white', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)', padding: '24px', boxShadow: 'var(--shadow-sm)', marginBottom: '24px' }}>
        {/* Tab bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <h2 style={{ fontSize: '15px', fontWeight: '600', color: 'var(--text-dark)', margin: 0 }}>
            Cost per {activeTab === 'Year' ? 'Month' : 'Day'}
          </h2>
          <div style={{ display: 'flex', backgroundColor: '#F3F4F6', borderRadius: 8, padding: 4, gap: 2 }}>
            {TABS.map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                  padding: '6px 16px',
                  borderRadius: 6,
                  border: 'none',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  backgroundColor: activeTab === tab ? 'white' : 'transparent',
                  color: activeTab === tab ? 'var(--primary-blue)' : 'var(--text-muted)',
                  boxShadow: activeTab === tab ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div style={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 14 }}>
            Loading...
          </div>
        ) : chartData.length === 0 ? (
          <div style={{ height: 300, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', gap: 8 }}>
            <Zap size={36} style={{ opacity: 0.25 }} />
            <p style={{ fontSize: 14 }}>No usage data yet. Start chatting to generate cost data.</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData} margin={{ top: 4, right: 8, left: 8, bottom: 0 }} barSize={activeTab === 'Year' ? 28 : 16}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#9CA3AF' }}
                axisLine={false}
                tickLine={false}
                interval={activeTab === 'Month' ? 2 : 0}
              />
              <YAxis
                tickFormatter={yTickFmt}
                tick={{ fontSize: 11, fill: '#9CA3AF' }}
                axisLine={false}
                tickLine={false}
                width={58}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: '#F3F4F6' }} />
              <Legend
                iconType="square"
                iconSize={10}
                wrapperStyle={{ fontSize: 12, paddingTop: 16 }}
                formatter={(val) => val === 'input_cost_usd' ? 'Input cost' : 'Output cost'}
              />
              <Bar dataKey="input_cost_usd" stackId="cost" fill="#0056FF" radius={[0, 0, 0, 0]} name="input_cost_usd" />
              <Bar dataKey="output_cost_usd" stackId="cost" fill="#93C5FD" radius={[4, 4, 0, 0]} name="output_cost_usd" />
            </BarChart>
          </ResponsiveContainer>
        )}

        {/* Legend note */}
        <div style={{ marginTop: 12, padding: '8px 12px', backgroundColor: '#F8F9FB', borderRadius: 6, fontSize: 11, color: 'var(--text-muted)', display: 'flex', gap: 20, flexWrap: 'wrap' }}>
          <span><b>Input pricing:</b> $3.00 / million tokens</span>
          <span><b>Output pricing:</b> $15.00 / million tokens</span>
          <span><b>Model:</b> claude-sonnet-4-6</span>
        </div>
      </div>

      {/* Detail table */}
      {chartData.length > 0 && (
        <div style={{ backgroundColor: 'white', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--border-color)', fontSize: '14px', fontWeight: '600', color: 'var(--text-dark)' }}>
            Detailed Breakdown
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ backgroundColor: '#F8F9FB' }}>
                  {['Date', 'Total Cost', 'Input Cost', 'Output Cost', 'Input Tokens', 'Output Tokens', 'Total Tokens', 'Calls'].map(h => (
                    <th key={h} style={{ padding: '10px 20px', textAlign: h === 'Date' ? 'left' : 'right', fontWeight: '600', color: 'var(--text-muted)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.4px', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...chartData].reverse().map((row, i) => (
                  <tr key={i} style={{ borderTop: '1px solid var(--border-color)', transition: 'background 0.1s' }}
                    onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F8FAFF'}
                    onMouseLeave={e => e.currentTarget.style.backgroundColor = 'white'}
                  >
                    <td style={{ padding: '10px 20px', fontWeight: '500', color: 'var(--text-dark)' }}>{row.label}</td>
                    <td style={{ padding: '10px 20px', textAlign: 'right', fontWeight: '700', color: 'var(--primary-blue)' }}>{fmt(row.cost_usd)}</td>
                    <td style={{ padding: '10px 20px', textAlign: 'right', color: 'var(--text-dark)' }}>{fmt(row.input_cost_usd)}</td>
                    <td style={{ padding: '10px 20px', textAlign: 'right', color: 'var(--text-dark)' }}>{fmt(row.output_cost_usd)}</td>
                    <td style={{ padding: '10px 20px', textAlign: 'right', color: 'var(--text-muted)' }}>{row.input_tokens.toLocaleString()}</td>
                    <td style={{ padding: '10px 20px', textAlign: 'right', color: 'var(--text-muted)' }}>{row.output_tokens.toLocaleString()}</td>
                    <td style={{ padding: '10px 20px', textAlign: 'right', color: 'var(--text-muted)' }}>{row.total_tokens.toLocaleString()}</td>
                    <td style={{ padding: '10px 20px', textAlign: 'right', color: 'var(--text-muted)' }}>{row.calls}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ borderTop: '2px solid var(--border-color)', backgroundColor: '#F8F9FB' }}>
                  <td style={{ padding: '10px 20px', fontWeight: '700', color: 'var(--text-dark)' }}>Total</td>
                  <td style={{ padding: '10px 20px', textAlign: 'right', fontWeight: '700', color: 'var(--primary-blue)' }}>{fmt(totalCostInView)}</td>
                  <td style={{ padding: '10px 20px', textAlign: 'right', fontWeight: '600' }}>{fmt(chartData.reduce((s,d) => s + d.input_cost_usd, 0))}</td>
                  <td style={{ padding: '10px 20px', textAlign: 'right', fontWeight: '600' }}>{fmt(chartData.reduce((s,d) => s + d.output_cost_usd, 0))}</td>
                  <td style={{ padding: '10px 20px', textAlign: 'right', fontWeight: '600' }}>{chartData.reduce((s,d) => s + d.input_tokens, 0).toLocaleString()}</td>
                  <td style={{ padding: '10px 20px', textAlign: 'right', fontWeight: '600' }}>{chartData.reduce((s,d) => s + d.output_tokens, 0).toLocaleString()}</td>
                  <td style={{ padding: '10px 20px', textAlign: 'right', fontWeight: '600' }}>{totalTokensInView.toLocaleString()}</td>
                  <td style={{ padding: '10px 20px', textAlign: 'right', fontWeight: '600' }}>{totalCallsInView}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

const StatCard = ({ icon, label, value, sub, accent }) => (
  <div style={{
    backgroundColor: 'white',
    border: `1px solid ${accent ? '#BFDBFE' : 'var(--border-color)'}`,
    borderTop: `3px solid ${accent ? 'var(--primary-blue)' : 'var(--border-color)'}`,
    borderRadius: 'var(--radius-md)',
    padding: '16px 20px',
    boxShadow: 'var(--shadow-sm)',
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, color: 'var(--text-muted)', fontSize: 12, fontWeight: 500 }}>
      {icon} {label}
    </div>
    <div style={{ fontSize: 22, fontWeight: 700, color: accent ? 'var(--primary-blue)' : 'var(--text-dark)', marginBottom: 4 }}>
      {value}
    </div>
    <div style={{ fontSize: 11, color: 'var(--text-light)' }}>{sub}</div>
  </div>
);

export default AICost;
