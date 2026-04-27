import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Send, Mic, TrendingUp, Users, DollarSign, FileUp, X, MessageSquare, Download } from 'lucide-react';
import axios from 'axios';

const Chat = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [file, setFile] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [viewState, setViewState] = useState('chat'); // 'chat', 'history', 'saved'
  const [previousViewState, setPreviousViewState] = useState(null);
  const [listData, setListData] = useState([]); // For history or saved items
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const initialQuery = params.get('q');
    const view = params.get('view');
    
    if (view === 'history' || view === 'saved') {
      setViewState(view);
      fetchSpecialView(view);
    } else {
      setViewState('chat');
      if (initialQuery) {
        handleSend(initialQuery);
      }
    }
  }, [location.search]);

  const fetchSpecialView = async (viewType) => {
    setIsAnalyzing(true);
    setListData([]);
    
    try {
      const endpoint = viewType === 'history' ? 'http://localhost:5000/api/chat-history' : 'http://localhost:5000/api/saved-chats';
      const response = await axios.get(endpoint);
      
      if (response.data && Array.isArray(response.data) && response.data.length > 0) {
        setListData(response.data);
      } else {
        setListData([]);
      }
    } catch (error) {
      console.error(`Error fetching ${viewType}:`, error);
      setListData([]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isAnalyzing]);

  const handleSend = async (text = input) => {
    if (!text.trim() && !file) return;

    const userMessage = { id: Date.now(), role: 'user', content: text || (file ? `Attached file: ${file.name}` : '') };
    setMessages(prev => [...prev, userMessage]);
    
    const queryToSend = text;
    const fileToSend = file;
    
    setInput('');
    setFile(null);
    setIsAnalyzing(true);

    try {
      let response;
      if (fileToSend) {
        const formData = new FormData();
        formData.append('file', fileToSend);
        if (queryToSend) formData.append('query', queryToSend);
        
        response = await axios.post('http://localhost:5000/api/analyze', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } else {
        response = await axios.post('http://localhost:5000/api/analyze', { query: queryToSend });
      }
      
      const aiMessage = {
        id: Date.now() + 1,
        role: 'ai',
        content: response.data.message || 'Analysis complete.',
        cards: response.data.cards || null,
        footer: response.data.footer || null
      };
      
      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      console.error('Backend API error:', error);
      
      // Removed dummy data. Displaying actual error to the user
      const errorMessage = {
        id: Date.now() + 1,
        role: 'ai',
        content: 'Error: Unable to connect to the backend API. Please ensure the Python backend is running on port 5000.',
        cards: null
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const renderIcon = (iconType) => {
    switch(iconType) {
      case 'dollar': return <DollarSign size={14} color="var(--primary-blue)" />;
      case 'users': return <Users size={14} color="var(--primary-blue)" />;
      case 'trending': return <TrendingUp size={14} color="var(--primary-blue)" />;
      default: return <TrendingUp size={14} color="var(--primary-blue)" />;
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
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

  const handleExportItem = (item) => {
    // Generate a beautiful HTML report to be printed as PDF
    const htmlContent = `
      <html>
        <head>
          <title>${item.title || 'Report'}</title>
          <style>
            body { font-family: 'Inter', system-ui, -apple-system, sans-serif; padding: 40px; color: #1f2937; line-height: 1.6; max-width: 800px; margin: 0 auto; }
            h1 { color: #2563eb; font-size: 26px; margin: 0 0 8px 0; }
            .date { color: #6b7280; font-size: 14px; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #bfdbfe; }
            .content { font-size: 15px; white-space: pre-wrap; color: #374151; }
            .footer { margin-top: 60px; font-size: 12px; color: #9ca3af; text-align: center; border-top: 1px solid #e5e7eb; padding-top: 20px; }
            @media print {
              body { padding: 0; }
            }
          </style>
        </head>
        <body>
          <h1>${item.title || 'Conversation Report'}</h1>
          <div class="date">${item.date || 'Recent'}</div>
          <div class="content">${item.content || 'No content available.'}</div>
          <div class="footer">Generated by Quikwink Intelligence Hub</div>
        </body>
      </html>
    `;

    // Use an invisible iframe to trigger the browser's native PDF generation
    const iframe = document.createElement('iframe');
    iframe.style.position = 'absolute';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = 'none';
    document.body.appendChild(iframe);
    
    iframe.contentWindow.document.open();
    iframe.contentWindow.document.write(htmlContent);
    iframe.contentWindow.document.close();
    
    // Slight delay to ensure styles are applied before printing
    setTimeout(() => {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      
      // Cleanup iframe after print dialog is handled
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 1000);
    }, 250);
  };

  const [isListening, setIsListening] = useState(false);

  const handleMicClick = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert('Your browser does not support Speech Recognition.');
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    
    recognition.continuous = false;
    recognition.interimResults = false;
    
    recognition.onstart = () => setIsListening(true);
    
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setInput(prev => prev ? prev + ' ' + transcript : transcript);
    };
    
    recognition.onerror = (event) => {
      console.error('Speech recognition error', event.error);
      setIsListening(false);
    };
    
    recognition.onend = () => setIsListening(false);
    
    recognition.start();
  };

  const handleOpenChat = (item) => {
    setPreviousViewState(viewState);
    setViewState('chat');
    setMessages([
      { id: Date.now(), role: 'user', content: `Please retrieve the ${item.title}` },
      { id: Date.now() + 1, role: 'ai', content: item.content, cards: null }
    ]);
  };

  if (viewState === 'history' || viewState === 'saved') {
    return (
      <div className="chat-container" style={{ padding: '40px', backgroundColor: '#F8F9FB', position: 'relative' }}>
        <button 
          onClick={() => { setViewState('chat'); setPreviousViewState(null); }}
          style={{ position: 'absolute', top: '20px', left: '40px', background: 'none', border: 'none', color: 'var(--primary-blue)', fontSize: '13px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
        >
          ← Back to Chat
        </button>
        <h2 style={{ marginBottom: '24px', marginTop: '20px', color: 'var(--text-dark)', fontWeight: '600' }}>
          {viewState === 'history' ? 'Chat History' : 'Saved Chats'}
        </h2>
        
        {isAnalyzing ? (
          <div style={{ color: 'var(--text-muted)' }}>Loading...</div>
        ) : listData.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {listData.map((item, idx) => (
              <div 
                key={idx} 
                onClick={() => handleOpenChat(item)}
                style={{ padding: '20px', backgroundColor: 'white', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', transition: 'box-shadow 0.2s' }} 
                className="history-item"
              >
                <div>
                  <div style={{ fontWeight: '600', marginBottom: '8px' }}>{item.title || 'Conversation'}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{item.date || 'Recent'}</div>
                </div>
                <button 
                  onClick={(e) => { e.stopPropagation(); handleExportItem(item); }}
                  className="icon-btn" 
                  title="Download Data"
                  style={{ backgroundColor: '#F3F4F6', color: 'var(--primary-blue)' }}
                >
                  <Download size={16} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '50vh', color: 'var(--text-muted)' }}>
            <MessageSquare size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
            <p>No {viewState === 'history' ? 'history' : 'saved chats'} found.</p>
            <p style={{ fontSize: '13px', marginTop: '8px' }}>Once your backend sends data to /api/{viewState === 'history' ? 'chat-history' : 'saved-chats'}, it will appear here.</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="chat-container">
      <div style={{ padding: '12px 24px', borderBottom: '1px solid var(--border-color)', backgroundColor: 'white', display: 'flex', alignItems: 'center' }}>
        <button 
          onClick={() => {
            if (previousViewState) {
              setViewState(previousViewState);
              setPreviousViewState(null);
            } else {
              navigate('/');
            }
          }}
          style={{ background: 'none', border: 'none', color: 'var(--primary-blue)', fontSize: '13px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
        >
          ← {previousViewState === 'history' ? 'Back to History' : previousViewState === 'saved' ? 'Back to Saved' : 'Back to Dashboard'}
        </button>
      </div>
      <div className="chat-messages">
        {messages.map((msg) => (
          <div key={msg.id} className={`message-wrapper ${msg.role}`}>
            <div className={`message-avatar ${msg.role}`}>
              {msg.role === 'user' ? 'T' : 'QW'}
            </div>
            <div className="message-content">
              <div>{msg.content}</div>
              
              {msg.cards && msg.cards.length > 0 && (
                <div className="ai-cards-row">
                  {msg.cards.map((card, i) => (
                    <div key={i} className="ai-metric-card">
                      <div className="ai-metric-title">
                        {card.title} {renderIcon(card.icon)}
                      </div>
                      <div className="ai-metric-value">
                        {card.value}
                        {card.trend && (
                          <span className="ai-metric-trend">
                            <TrendingUp size={12} /> {card.trend}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              {msg.footer && <div className="mt-4">{msg.footer}</div>}
            </div>
          </div>
        ))}
        
        {isAnalyzing && (
          <div className="message-wrapper ai">
            <div className="message-avatar ai">QW</div>
            <div className="message-content" style={{ backgroundColor: 'transparent', border: 'none', boxShadow: 'none', padding: '0 16px' }}>
              <div className="analyzing-loader">
                <div className="loader-header">
                  <TrendingUp size={16} /> ANALYSING DATA...
                </div>
                <div className="loader-bar"></div>
                <div className="loader-bar short"></div>
                <div className="loader-box"></div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input-container">
        <form 
          className="chat-input-wrapper"
          onSubmit={(e) => { e.preventDefault(); handleSend(); }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={isDragging ? { borderColor: 'var(--primary-blue)', backgroundColor: '#F0F5FF', transform: 'scale(1.02)' } : {}}
        >
          {file && (
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: '#EBF3FF', padding: '4px 8px', borderRadius: '16px', fontSize: '12px', marginRight: '8px', color: 'var(--primary-blue)', maxWidth: '150px' }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name}</span>
              <X size={14} style={{ marginLeft: '4px', cursor: 'pointer', flexShrink: 0 }} onClick={() => setFile(null)} />
            </div>
          )}
          
          <input 
            type="text" 
            placeholder={file ? "Add a message..." : isListening ? "Listening..." : "Type follow-up query or attach file..."}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isAnalyzing}
          />
          
          <input 
            type="file" 
            ref={fileInputRef} 
            style={{ display: 'none' }} 
            accept="image/jpeg, image/png, application/pdf, .xlsx, .xls, .doc, .docx, .ppt, .pptx"
            onChange={handleFileChange}
          />
          
          <button type="button" className="icon-btn" onClick={() => fileInputRef.current.click()} style={{ marginRight: '4px' }}>
            <FileUp size={18} />
          </button>
          
          <button type="button" className="icon-btn" onClick={handleMicClick} style={{ marginRight: '4px', color: isListening ? 'var(--primary-blue)' : 'var(--text-muted)' }}>
            <Mic size={18} />
          </button>
          
          <button type="submit" className="submit-btn" disabled={(!input.trim() && !file) || isAnalyzing}>
            <Send size={16} style={{ transform: 'translateX(-1px) translateY(1px)' }} />
          </button>
        </form>
      </div>
    </div>
  );
};

export default Chat;
