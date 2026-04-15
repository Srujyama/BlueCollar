import { useState, useRef, useEffect } from 'react';
import {
  Bot,
  Send,
  Mic,
  Paperclip,
  Sparkles,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  ArrowLeftRight,
  ShieldCheck,
  DollarSign,
  FileSignature,
  ChevronRight,
  Zap,
} from 'lucide-react';
import { agent } from '../utils/api';
import { formatRelativeTime } from '../utils/format';
import type { AgentMessage, AgentAction } from '../types';

const quickActions = [
  { label: 'Generate Pay App', icon: <FileText size={14} />, prompt: 'Generate the next pay application for Meridian Office Tower' },
  { label: 'Check Compliance', icon: <ShieldCheck size={14} />, prompt: 'What compliance documents are expiring soon?' },
  { label: 'Chase Overdue', icon: <DollarSign size={14} />, prompt: 'Send chase emails for all overdue receivables' },
  { label: 'Daily Briefing', icon: <Zap size={14} />, prompt: 'Give me today\'s daily briefing', isBriefing: true },
  { label: 'Draft Change Order', icon: <ArrowLeftRight size={14} />, prompt: 'Draft a change order from the latest field notes' },
  { label: 'Waiver Status', icon: <FileSignature size={14} />, prompt: 'What lien waivers are overdue or pending?' },
];

export default function Agent() {
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Create a conversation on mount
  useEffect(() => {
    agent.createConversation('Bobby Chat')
      .then((res: any) => {
        const convo = res.data || res;
        setConversationId(convo.id || convo._id);
      })
      .catch((err) => {
        console.error('Failed to create conversation:', err);
        setMessages([{
          id: 'error-init',
          role: 'agent',
          content: 'Failed to initialize conversation. Please refresh the page to try again.',
          timestamp: new Date().toISOString(),
        }]);
      });
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (text?: string, isBriefing?: boolean) => {
    const messageText = text || input.trim();
    if (!messageText) return;

    const userMessage: AgentMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: messageText,
      timestamp: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsThinking(true);

    try {
      if (isBriefing) {
        // Special briefing endpoint
        const res = await agent.getBriefing();
        const briefing = (res as any).briefing || (res as any).data?.briefing || 'No briefing available.';
        const agentResponse: AgentMessage = {
          id: `msg-${Date.now() + 1}`,
          role: 'agent',
          content: briefing,
          timestamp: new Date().toISOString(),
        };
        setMessages(prev => [...prev, agentResponse]);
      } else if (conversationId) {
        const res = await agent.sendMessage(conversationId, messageText);
        const agentMsg = (res as any).agentMessage;
        const agentResponse: AgentMessage = {
          id: agentMsg?.id || `msg-${Date.now() + 1}`,
          role: 'agent',
          content: agentMsg?.content || 'I received your message but got an unexpected response format.',
          timestamp: agentMsg?.timestamp || new Date().toISOString(),
          actions: agentMsg?.actions || undefined,
        };
        setMessages(prev => [...prev, agentResponse]);
      } else {
        // No conversation ID yet
        const errorMsg: AgentMessage = {
          id: `msg-${Date.now() + 1}`,
          role: 'agent',
          content: 'Still initializing conversation... Please try again in a moment.',
          timestamp: new Date().toISOString(),
        };
        setMessages(prev => [...prev, errorMsg]);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred';
      const errorMsg: AgentMessage = {
        id: `msg-${Date.now() + 1}`,
        role: 'agent',
        content: `Sorry, I encountered an error: ${errorMessage}. Please try again.`,
        timestamp: new Date().toISOString(),
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="agent-page">
      <div className="agent-header">
        <div className="agent-header-left">
          <div className="agent-avatar">
            <Bot size={24} />
            <span className="status-dot status-dot--online" />
          </div>
          <div>
            <h1>Bobby AI Agent</h1>
            <p className="agent-status-text">Online — Monitoring 4 projects</p>
          </div>
        </div>
        <div className="agent-header-right">
          <span className="agent-capability">
            <Sparkles size={14} />
            Can generate pay apps, draft change orders, chase payments, track compliance
          </span>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="quick-actions">
        {quickActions.map((action) => (
          <button
            key={action.label}
            className="quick-action-btn"
            onClick={() => handleSend(action.prompt, (action as any).isBriefing)}
          >
            {action.icon}
            {action.label}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="agent-messages">
        {messages.map((msg) => (
          <div key={msg.id} className={`agent-msg agent-msg--${msg.role}`}>
            {msg.role === 'agent' && (
              <div className="agent-msg-avatar">
                <Bot size={18} />
              </div>
            )}
            <div className="agent-msg-body">
              <div className="agent-msg-content">
                {msg.content.split('\n').map((line, i) => {
                  if (line.startsWith('**') && line.endsWith('**')) {
                    return <p key={i}><strong>{line.slice(2, -2)}</strong></p>;
                  }
                  if (line.startsWith('- ')) {
                    return <p key={i} className="agent-msg-bullet">{line}</p>;
                  }
                  return line ? <p key={i}>{line}</p> : <br key={i} />;
                })}
              </div>
              {msg.actions && msg.actions.length > 0 && (
                <div className="agent-actions">
                  {msg.actions.map((action) => (
                    <ActionChip key={action.id} action={action} />
                  ))}
                </div>
              )}
              <span className="agent-msg-time">{formatRelativeTime(msg.timestamp)}</span>
            </div>
            {msg.role === 'user' && (
              <div className="agent-msg-avatar agent-msg-avatar--user">
                JR
              </div>
            )}
          </div>
        ))}

        {isThinking && (
          <div className="agent-msg agent-msg--agent">
            <div className="agent-msg-avatar"><Bot size={18} /></div>
            <div className="agent-msg-body">
              <div className="typing-indicator">
                <span /><span /><span />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="agent-input-area">
        <div className="agent-input-container">
          <button className="agent-input-btn" title="Attach file">
            <Paperclip size={18} />
          </button>
          <textarea
            className="agent-input"
            placeholder="Tell Bobby what you need... (e.g., 'Generate pay app for Meridian Tower' or paste a voice transcription)"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
          />
          <button className="agent-input-btn" title="Voice input">
            <Mic size={18} />
          </button>
          <button
            className="agent-send-btn"
            onClick={() => handleSend()}
            disabled={!input.trim()}
          >
            <Send size={18} />
          </button>
        </div>
        <p className="agent-input-hint">
          Bobby can read contracts, generate AIA pay apps, draft change orders from field notes, track compliance, and chase payments.
        </p>
      </div>
    </div>
  );
}

function ActionChip({ action }: { action: AgentAction }) {
  const iconMap: Record<string, React.ReactNode> = {
    'pay-app-generated': <FileText size={12} />,
    'change-order-drafted': <ArrowLeftRight size={12} />,
    'compliance-alert': <ShieldCheck size={12} />,
    'chase-sent': <DollarSign size={12} />,
    'lien-waiver-tracked': <FileSignature size={12} />,
    'document-submitted': <FileText size={12} />,
  };

  const statusIcon = action.status === 'completed'
    ? <CheckCircle2 size={12} />
    : action.status === 'pending'
      ? <Clock size={12} />
      : <XCircle size={12} />;

  return (
    <div className={`action-chip action-chip--${action.status}`}>
      {iconMap[action.type]}
      <span>{action.label}</span>
      {statusIcon}
      <ChevronRight size={12} />
    </div>
  );
}
