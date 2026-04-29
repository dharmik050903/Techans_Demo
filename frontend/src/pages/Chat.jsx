import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Send, Mic, TrendingUp, Users, DollarSign, FileUp, X, MessageSquare } from 'lucide-react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const Chat = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [file, setFile] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isListening, setIsListening] = useState(false);
  // Tracks which histordfdy thread is currently active.
  // When set, follow-up messages stay in that thread (no new sidebar entry).
  const [sessionChatId, setSessionChatId] = useState(null);
  // ID of the message that is currently streaming (shows blinking cursor)
  const [streamingMsgId, setStreamingMsgId] = useState(null);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  // Handle URL params — ?q= for new query, ?history=<id> for loading a past chat
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const initialQuery = params.get('q');
    const historyId = params.get('history');

    if (historyId) {
      // Loading an existing thread — lock onto its ID so follow-ups stay in it
      setSessionChatId(Number(historyId));
      loadChatById(historyId);
    } else if (initialQuery) {
      // Fresh query from dashboard → always a new thread
      setSessionChatId(null);
      setMessages([]);
      handleSend(initialQuery);
    } else {
      // Bare /chat (New Analysis) → always a new thread
      setSessionChatId(null);
      setMessages([]);
    }
  }, [location.search]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isAnalyzing]);

  const loadChatById = async (chatId) => {
    setIsAnalyzing(true);
    setMessages([]);
    try {
      const res = await axios.get(`http://localhost:5000/api/chat-history/${chatId}`);
      const item = res.data;
      setMessages([
        { id: Date.now(),     role: 'user', content: item.query || item.title },
        { id: Date.now() + 1, role: 'ai',   content: item.content, cards: null },
      ]);
    } catch {
      // silently ignore
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSend = async (text = input) => {
    if (!text.trim() && !file) return;

    const userMessage = { id: Date.now(), role: 'user', content: text || `Attached file: ${file.name}` };
    setMessages(prev => [...prev, userMessage]);

    const queryToSend   = text;
    const fileToSend    = file;
    const currentSessionId = sessionChatId;

    setInput('');
    setFile(null);
    setIsAnalyzing(true);

    try {
      // ── File upload: non-streaming (multipart) ────────────────────────
      if (fileToSend) {
        const formData = new FormData();
        formData.append('file', fileToSend);
        if (queryToSend) formData.append('query', queryToSend);
        const response = await axios.post('http://localhost:5000/api/analyze', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          role: 'ai',
          content: response.data.message || 'Analysis complete.',
          cards: response.data.cards || null,
          footer: response.data.footer || null,
        }]);
        if (!currentSessionId) window.dispatchEvent(new Event('chatSaved'));
        return;
      }

      // ── Text query: streaming SSE ─────────────────────────────────────
      const res = await fetch('http://localhost:5000/api/analyze/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: queryToSend,
          ...(currentSessionId ? { session_chat_id: currentSessionId } : {}),
        }),
      });

      if (!res.ok) throw new Error('Stream request failed');

      const reader  = res.body.getReader();
      const decoder = new TextDecoder();
      let   buffer  = '';
      const aiMsgId = Date.now() + 1;
      let   firstToken = true;
      setStreamingMsgId(aiMsgId);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        // Process all complete lines; keep any trailing incomplete line
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const dataStr = line.slice(6).trim();
          if (!dataStr) continue;

          try {
            const event = JSON.parse(dataStr);

            switch (event.type) {
              case 'token':
                if (firstToken) {
                  // First token: hide loader, add the streaming message
                  firstToken = false;
                  setIsAnalyzing(false);
                  setMessages(prev => [...prev, {
                    id: aiMsgId, role: 'ai', content: event.content, cards: null, footer: null,
                  }]);
                } else {
                  // Subsequent tokens: append to the live message
                  setMessages(prev => prev.map(m =>
                    m.id === aiMsgId ? { ...m, content: m.content + event.content } : m
                  ));
                }
                break;

              case 'cards':
                setMessages(prev => prev.map(m =>
                  m.id === aiMsgId ? { ...m, cards: event.cards } : m
                ));
                break;

              case 'footer':
                setMessages(prev => prev.map(m =>
                  m.id === aiMsgId ? { ...m, footer: event.footer } : m
                ));
                break;

              case 'done':
                setStreamingMsgId(null);   // remove blinking cursor
                if (!currentSessionId) window.dispatchEvent(new Event('chatSaved'));
                break;

              case 'error':
                setIsAnalyzing(false);
                setMessages(prev => [...prev, {
                  id: aiMsgId, role: 'ai',
                  content: event.content || 'Something went wrong. Please try again.',
                  cards: null,
                }]);
                break;

              default:
                break;
            }
          } catch { /* ignore malformed SSE lines */ }
        }
      }

    } catch {
      setMessages(prev => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'ai',
          content: 'Error: Unable to connect to the backend API. Please ensure the Python backend is running on port 5000.',
          cards: null,
        },
      ]);
    } finally {
      setIsAnalyzing(false);
      setStreamingMsgId(null);
    }
  };

  const renderIcon = (iconType) => {
    switch (iconType) {
      case 'dollar':   return <DollarSign size={14} color="var(--primary-blue)" />;
      case 'users':    return <Users size={14} color="var(--primary-blue)" />;
      case 'trending': return <TrendingUp size={14} color="var(--primary-blue)" />;
      default:         return <TrendingUp size={14} color="var(--primary-blue)" />;
    }
  };

  const handleFileChange = (e) => { if (e.target.files?.[0]) setFile(e.target.files[0]); };
  const handleDragOver   = (e) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave  = (e) => { e.preventDefault(); setIsDragging(false); };
  const handleDrop       = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.[0]) setFile(e.dataTransfer.files[0]);
  };

  const handleMicClick = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert('Your browser does not support Speech Recognition.');
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SR();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onstart  = () => setIsListening(true);
    recognition.onresult = (e) => {
      const t = e.results[0][0].transcript;
      setInput(prev => prev ? prev + ' ' + t : t);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend   = () => setIsListening(false);
    recognition.start();
  };

  return (
    <div className="chat-container">
      {/* Top bar */}
      <div style={{ padding: '12px 24px', borderBottom: '1px solid var(--border-color)', backgroundColor: 'white', display: 'flex', alignItems: 'center' }}>
        <button
          onClick={() => navigate('/')}
          style={{ background: 'none', border: 'none', color: 'var(--primary-blue)', fontSize: '13px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
        >
          ← Back to Dashboard
        </button>
      </div>

      {/* Messages */}
      <div className="chat-messages">
        {messages.length === 0 && !isAnalyzing && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', gap: '12px' }}>
            <MessageSquare size={40} style={{ opacity: 0.25 }} />
            <p style={{ fontSize: '14px' }}>Ask a question or select a past conversation from the sidebar.</p>
          </div>
        )}

        {messages.map((msg) => {
          const isStreaming = msg.id === streamingMsgId;
          return (
          <div key={msg.id} className={`message-wrapper ${msg.role}`}>
            <div className={`message-avatar ${msg.role}`}>
              {msg.role === 'user' ? 'T' : 'QW'}
            </div>
            <div className="message-content">
              <div className="markdown-body">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                {isStreaming && <span className="streaming-cursor" />}
              </div>
              {msg.cards?.length > 0 && (
                <div className="ai-cards-row">
                  {msg.cards.map((card, i) => (
                    <div key={i} className="ai-metric-card">
                      <div className="ai-metric-title">{card.title} {renderIcon(card.icon)}</div>
                      <div className="ai-metric-value">
                        {card.value}
                        {card.trend && <span className="ai-metric-trend"><TrendingUp size={12} /> {card.trend}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {msg.footer && <div className="mt-4">{msg.footer}</div>}
            </div>
          </div>
          );
        })}

        {isAnalyzing && (
          <div className="message-wrapper ai">
            <div className="message-avatar ai">QW</div>
            <div className="message-content" style={{ backgroundColor: 'transparent', border: 'none', boxShadow: 'none', padding: '0 16px' }}>
              <div className="analyzing-loader">
                <div className="loader-header"><TrendingUp size={16} /> ANALYSING DATA...</div>
                <div className="loader-bar"></div>
                <div className="loader-bar short"></div>
                <div className="loader-box"></div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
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
            placeholder={file ? 'Add a message...' : isListening ? 'Listening...' : 'Type follow-up query or attach file...'}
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
