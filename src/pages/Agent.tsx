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
import { mockAgentMessages } from '../data/mockData';
import { formatRelativeTime } from '../utils/format';
import type { AgentMessage, AgentAction } from '../types';

const quickActions = [
  { label: 'Generate Pay App', icon: <FileText size={14} />, prompt: 'Generate the next pay application for Meridian Office Tower' },
  { label: 'Check Compliance', icon: <ShieldCheck size={14} />, prompt: 'What compliance documents are expiring soon?' },
  { label: 'Chase Overdue', icon: <DollarSign size={14} />, prompt: 'Send chase emails for all overdue receivables' },
  { label: 'Daily Briefing', icon: <Zap size={14} />, prompt: 'Give me today\'s daily briefing' },
  { label: 'Draft Change Order', icon: <ArrowLeftRight size={14} />, prompt: 'Draft a change order from the latest field notes' },
  { label: 'Waiver Status', icon: <FileSignature size={14} />, prompt: 'What lien waivers are overdue or pending?' },
];

export default function Agent() {
  const [messages, setMessages] = useState<AgentMessage[]>(mockAgentMessages);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = (text?: string) => {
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

    // Simulate AI response
    setTimeout(() => {
      const agentResponse: AgentMessage = {
        id: `msg-${Date.now() + 1}`,
        role: 'agent',
        content: getSimulatedResponse(messageText),
        timestamp: new Date().toISOString(),
        actions: getSimulatedActions(messageText),
      };
      setMessages(prev => [...prev, agentResponse]);
      setIsThinking(false);
    }, 1500);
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
            onClick={() => handleSend(action.prompt)}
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

function getSimulatedResponse(input: string): string {
  const lower = input.toLowerCase();

  if (lower.includes('pay app') || lower.includes('pay application')) {
    return "I'll generate the next pay application. Let me pull the latest completion data.\n\n**Pay App #7 - Meridian Office Tower**\n- Period: Mar 1 - Mar 31, 2026\n- Current billing based on foreman updates: $272,500\n- Running total completed to date: $1,987,500 (78.3%)\n- Retainage held: $198,750\n\nI've formatted this as an AIA G702/G703 per Turner Construction's requirements. The continuation sheet reflects Mike Torres's latest field updates.\n\nWant me to submit this to Turner, or would you like to review it first?";
  }

  if (lower.includes('compliance') || lower.includes('expiring')) {
    return "Here's your compliance status:\n\n**Expiring Within 30 Days:**\n- TX Contractor License — expires Mar 31 (6 DAYS). All 5 GCs require this.\n- GL Insurance COI — expires Apr 15 (21 days). Auto-renewal set but new certs need distribution.\n\n**Current & Good:**\n- Workers' Comp COI — expires Jul 1 (98 days)\n- EMR Letter — expires Jul 1 (98 days)\n- OSHA 300 Log — expires Feb 2027\n- OSHA 30-Hour (Torres) — expires May 20 (56 days)\n\n**Recommendation:** Renew the TX license immediately. I can prepare the renewal application and remind you daily until it's done.";
  }

  if (lower.includes('chase') || lower.includes('overdue') || lower.includes('payment')) {
    return "I've analyzed your overdue receivables:\n\n**Critical — Needs Escalation:**\n- McCarthy Building Companies: $320,000 overdue 100 days (Airport Cargo Facility). 7 chase emails sent. They're disputing partial scope. I strongly recommend involving your attorney.\n\n**High Priority:**\n- Skanska USA: $68,000 overdue 39 days (Central High School). They say they're missing a Vulcan Materials lien waiver. I can send that waiver today if you approve.\n\n**Medium:**\n- Turner Construction: $245,000 overdue 18 days (Meridian Tower). Their PM says the check is in processing. I'll follow up on Mar 28.\n\nShall I send chase emails to Skanska and Turner now? For McCarthy, I'll draft a formal demand letter for your attorney to review.";
  }

  if (lower.includes('change order') || lower.includes('field note')) {
    return "I found 2 recent field captures that need attention:\n\n**1. CO #4 — Additional Shear Wall, 8th Floor (Meridian Tower)**\nSource: Mike Torres voice memo\nPriced at: 200 SF x $237.50/SF = $47,500\nStatus: Pending approval from Turner\n\n**2. CO #5 — Cold Weather Cure Protocol (Meridian Tower)**\nSource: Mike Torres text\nPriced at: $12,800 (3 days heated blankets + monitoring)\nStatus: Field captured, needs your review\n\nBoth are priced based on your contract unit rates. Want me to formalize CO #5 and send both to Turner for approval?";
  }

  if (lower.includes('briefing') || lower.includes('morning') || lower.includes('status')) {
    return "Good morning! Here's your daily briefing for March 25, 2026:\n\n**Urgent (Act Today):**\n- TX Contractor License expires in 6 days — renew NOW\n- McCarthy $320K is 100 days overdue — consider legal action\n- 2 lien waivers blocking payments on Meridian & Central High\n\n**Money Coming In:**\n- DPR paid $155,500 on Lakeline Medical (avg 24 days — great GC)\n- Turner has $245K in processing, expect by Mar 28\n- Projected 30-day receipts: $428,000\n\n**Work I've Done Overnight:**\n- Drafted Pay App #7 for Meridian Tower ($272,500)\n- Converted Mike's shear wall voice memo to CO #4 ($47,500)\n- Sent chase #3 to Skanska ($68K overdue)\n\n**Revenue at Risk:**\n- 3 pending change orders worth $76,100\n- $198,500 in unbilled completed work\n- $362,100 retainage being held across all projects";
  }

  return "Got it. Let me look into that for you.\n\nI'm reviewing your current project data and will have an update shortly. In the meantime, is there anything specific you'd like me to prioritize?\n\nAs a reminder, I can help with:\n- Generating pay applications (AIA G702/G703)\n- Drafting change orders from field notes\n- Tracking compliance document expirations\n- Chasing overdue payments\n- Managing lien waivers";
}

function getSimulatedActions(input: string): AgentAction[] {
  const lower = input.toLowerCase();

  if (lower.includes('pay app')) {
    return [{ id: `a-${Date.now()}`, type: 'pay-app-generated', label: 'Pay App #7 drafted for review', status: 'completed' }];
  }
  if (lower.includes('chase')) {
    return [
      { id: `a-${Date.now()}`, type: 'chase-sent', label: 'Chase email queued for Skanska', status: 'pending' },
      { id: `a-${Date.now() + 1}`, type: 'chase-sent', label: 'Chase email queued for Turner', status: 'pending' },
    ];
  }
  if (lower.includes('change order')) {
    return [{ id: `a-${Date.now()}`, type: 'change-order-drafted', label: 'CO #5 ready for review', status: 'completed' }];
  }
  return [];
}
