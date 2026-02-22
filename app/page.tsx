'use client'

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { FiSend, FiSearch, FiPlus, FiTrash2, FiFlag, FiCopy, FiDownload, FiUsers, FiMessageSquare, FiSettings, FiLogOut, FiX, FiCheck, FiEdit, FiSmile, FiHash, FiLock, FiGlobe, FiChevronLeft, FiChevronRight, FiFilter, FiCalendar, FiUser, FiHome, FiGrid, FiList, FiMoreVertical, FiAlertCircle, FiRefreshCw } from 'react-icons/fi'

// ==================== TYPES ====================

type ScreenType = 'login' | 'lobby' | 'chatroom' | 'admin-rooms' | 'admin-history'

interface UserType {
  username: string
  password: string
  role: 'admin' | 'user'
  avatarColor: string
}

interface RoomType {
  id: string
  name: string
  type: 'public' | 'template'
  cloneCode?: string
  members: string[]
  createdBy: string
}

interface MessageType {
  id: string
  roomId: string
  username: string
  avatarColor: string
  text: string
  timestamp: string
  isAI?: boolean
  flagged?: boolean
}

interface HistoryResult {
  timestamp: string
  username: string
  message: string
  room: string
  flagged: boolean
}

interface AnalyticsData {
  total_messages: number
  unique_users: number
  flagged_count: number
  top_keywords: string[]
}

interface AgentConfig {
  agentName: string
  systemPrompt: string
  temperature: number
  toneStyle: string
  roleInConversation: string
  responseLength: string
  emojiUsage: string
  language: string
  active: boolean
}

const DEFAULT_AGENT_CONFIG: AgentConfig = {
  agentName: 'ChatBot',
  systemPrompt: '',
  temperature: 0.7,
  toneStyle: 'Friendly',
  roleInConversation: 'Assistant',
  responseLength: 'Moderate',
  emojiUsage: 'Moderate',
  language: 'English',
  active: true,
}

const TONE_STYLES = ['Professional', 'Casual', 'Friendly', 'Formal', 'Witty', 'Empathetic', 'Technical', 'Creative']
const ROLES = ['Assistant', 'Moderator', 'Expert', 'Companion', 'Teacher', 'Coach', 'Facilitator']
const RESPONSE_LENGTHS = ['Brief', 'Moderate', 'Detailed']
const EMOJI_LEVELS = ['None', 'Minimal', 'Moderate', 'Generous']
const LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Auto-detect']

// ==================== CONSTANTS ====================

const CHAT_AGENT_ID = '699af0e478b54dbca31acb41'
const HISTORY_AGENT_ID = '699af0e578b54dbca31acb43'

const AVATAR_COLORS = [
  '#374151', '#991b1b', '#92400e', '#166534',
  '#1e40af', '#5b21b6', '#9d174d', '#0e7490',
  '#4338ca', '#7c2d12', '#065f46', '#6b21a8',
]

const HARDCODED_USERS: UserType[] = [
  { username: 'admin', password: 'admin', role: 'admin', avatarColor: AVATAR_COLORS[0] },
  { username: 'user1', password: 'pass1', role: 'user', avatarColor: AVATAR_COLORS[4] },
  { username: 'user2', password: 'pass2', role: 'user', avatarColor: AVATAR_COLORS[6] },
]

const COMMON_EMOJIS = [
  '+1', '-1', 'ok', 'yes', 'no', 'thanks', 'hello', 'bye',
  'great', 'cool', 'nice', 'wow', 'lol', 'ha', 'hmm', 'sure',
]

const DEFAULT_ROOMS: RoomType[] = [
  { id: 'room-general', name: 'General', type: 'public', members: ['admin', 'user1', 'user2'], createdBy: 'admin' },
  { id: 'room-random', name: 'Random', type: 'public', members: ['admin', 'user1'], createdBy: 'admin' },
  { id: 'room-tech', name: 'Tech Talk', type: 'public', members: ['admin', 'user2'], createdBy: 'admin' },
  { id: 'room-alpha', name: 'Project Alpha', type: 'template', cloneCode: 'ALPHA123', members: ['admin'], createdBy: 'admin' },
]

const DEFAULT_MESSAGES: MessageType[] = [
  { id: 'msg-1', roomId: 'room-general', username: 'admin', avatarColor: AVATAR_COLORS[0], text: 'Welcome to the General chat room! Feel free to discuss anything here.', timestamp: '2025-01-15T09:00:00Z' },
  { id: 'msg-2', roomId: 'room-general', username: 'user1', avatarColor: AVATAR_COLORS[4], text: 'Hey everyone! Excited to be here.', timestamp: '2025-01-15T09:05:00Z' },
  { id: 'msg-3', roomId: 'room-general', username: 'user2', avatarColor: AVATAR_COLORS[6], text: 'Hi! This chat app looks great. Looking forward to some interesting conversations.', timestamp: '2025-01-15T09:10:00Z' },
  { id: 'msg-4', roomId: 'room-random', username: 'admin', avatarColor: AVATAR_COLORS[0], text: 'Random thoughts, random conversations. Anything goes!', timestamp: '2025-01-15T10:00:00Z' },
  { id: 'msg-5', roomId: 'room-tech', username: 'user2', avatarColor: AVATAR_COLORS[6], text: 'Has anyone tried the new React 19 features? The compiler looks promising.', timestamp: '2025-01-15T11:00:00Z' },
]

// ==================== HELPERS ====================

function generateId(): string {
  return 'id-' + Math.random().toString(36).substring(2, 11) + Date.now().toString(36)
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return ''
  }
}

function formatFullTimestamp(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleString()
  } catch {
    return ''
  }
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-2 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-2 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-3 mb-1">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// ==================== ERROR BOUNDARY ====================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-white text-[hsl(0,0%,9%)]">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-[hsl(0,0%,45%)] mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-[hsl(0,0%,9%)] text-[hsl(0,0%,98%)] rounded-[0.875rem] text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ==================== SUB-COMPONENTS ====================

function AvatarCircle({ color, letter, size = 'md' }: { color: string; letter: string; size?: 'sm' | 'md' | 'lg' }) {
  const sizeClasses = size === 'sm' ? 'w-7 h-7 text-xs' : size === 'lg' ? 'w-12 h-12 text-lg' : 'w-9 h-9 text-sm'
  return (
    <div className={`${sizeClasses} rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0`} style={{ backgroundColor: color }}>
      {letter.toUpperCase()}
    </div>
  )
}

function StatusDot({ active }: { active: boolean }) {
  return (
    <span className={`inline-block w-2 h-2 rounded-full ${active ? 'bg-green-500' : 'bg-[hsl(0,0%,85%)]'}`} />
  )
}

function AgentStatusCard({ agents, activeAgentId }: { agents: { id: string; name: string; purpose: string }[]; activeAgentId: string | null }) {
  return (
    <div className="border border-[hsl(0,0%,90%)] rounded-[0.875rem] bg-[hsl(0,0%,99%)] p-4">
      <div className="flex items-center gap-2 mb-3">
        <FiSettings className="w-4 h-4 text-[hsl(0,0%,45%)]" />
        <span className="text-xs font-medium text-[hsl(0,0%,45%)] uppercase tracking-wide">AI Agents</span>
      </div>
      <div className="space-y-2">
        {agents.map(agent => (
          <div key={agent.id} className="flex items-center gap-2">
            <StatusDot active={activeAgentId === agent.id} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[hsl(0,0%,9%)] truncate">{agent.name}</p>
              <p className="text-[10px] text-[hsl(0,0%,45%)] truncate">{agent.purpose}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ==================== LOGIN SCREEN ====================

function LoginScreen({ onLogin }: { onLogin: (user: UserType) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [selectedColor, setSelectedColor] = useState(AVATAR_COLORS[0])
  const [error, setError] = useState('')

  const handleLogin = () => {
    setError('')
    const found = HARDCODED_USERS.find(u => u.username === username && u.password === password)
    if (found) {
      onLogin({ ...found, avatarColor: selectedColor })
    } else {
      setError('Invalid username or password. Try admin/admin, user1/pass1, or user2/pass2.')
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleLogin()
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[hsl(0,0%,99%)] via-[hsl(210,10%,98%)] to-[hsl(220,8%,99%)]">
      <div className="w-full max-w-md p-8 bg-white rounded-[0.875rem] shadow-md border border-[hsl(0,0%,90%)]">
        <div className="text-center mb-6">
          <div className="flex items-center justify-center gap-2 mb-2">
            <FiMessageSquare className="w-6 h-6 text-[hsl(0,0%,9%)]" />
            <h1 className="text-2xl font-semibold text-[hsl(0,0%,9%)] tracking-tight">ChatRooms</h1>
          </div>
          <p className="text-sm text-[hsl(0,0%,45%)] leading-relaxed">Sign in to start chatting</p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1.5 uppercase tracking-wide">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter username"
              className="w-full px-3 py-2.5 text-sm border border-[hsl(0,0%,85%)] rounded-[0.875rem] bg-white text-[hsl(0,0%,9%)] placeholder:text-[hsl(0,0%,70%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20 focus:border-[hsl(0,0%,9%)] transition-all"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1.5 uppercase tracking-wide">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter password"
              className="w-full px-3 py-2.5 text-sm border border-[hsl(0,0%,85%)] rounded-[0.875rem] bg-white text-[hsl(0,0%,9%)] placeholder:text-[hsl(0,0%,70%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20 focus:border-[hsl(0,0%,9%)] transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-2 uppercase tracking-wide">Choose Avatar Color</label>
            <div className="grid grid-cols-6 gap-2">
              {AVATAR_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => setSelectedColor(color)}
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-semibold transition-all ${selectedColor === color ? 'ring-2 ring-offset-2 ring-[hsl(0,0%,9%)] scale-110' : 'hover:scale-105'}`}
                  style={{ backgroundColor: color }}
                >
                  {username ? username[0]?.toUpperCase() : <FiUser className="w-4 h-4" />}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded-[0.875rem] text-red-700 text-sm">
              <FiAlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            onClick={handleLogin}
            className="w-full py-2.5 bg-[hsl(0,0%,9%)] text-[hsl(0,0%,98%)] rounded-[0.875rem] text-sm font-medium hover:bg-[hsl(0,0%,15%)] transition-colors"
          >
            Login
          </button>
        </div>

        <p className="text-center text-xs text-[hsl(0,0%,70%)] mt-4">
          Try: admin / admin, user1 / pass1, user2 / pass2
        </p>
      </div>
    </div>
  )
}

// ==================== LOBBY SCREEN ====================

function LobbyScreen({
  currentUser,
  rooms,
  messages,
  onJoinRoom,
  onLogout,
  onNavigate,
}: {
  currentUser: UserType
  rooms: RoomType[]
  messages: Record<string, MessageType[]>
  onJoinRoom: (room: RoomType, code?: string) => void
  onLogout: () => void
  onNavigate: (screen: ScreenType) => void
}) {
  const [showCloneModal, setShowCloneModal] = useState(false)
  const [cloneCode, setCloneCode] = useState('')
  const [cloneError, setCloneError] = useState('')
  const [selectedTemplateRoom, setSelectedTemplateRoom] = useState<RoomType | null>(null)

  const joinedRooms = rooms.filter(r => r.members.includes(currentUser.username))
  const availableRooms = rooms.filter(r => !r.members.includes(currentUser.username) || r.type === 'public')

  const getUnreadCount = (roomId: string): number => {
    const roomMsgs = messages[roomId]
    if (!Array.isArray(roomMsgs)) return 0
    return roomMsgs.length
  }

  const handleCloneSubmit = () => {
    setCloneError('')
    if (!selectedTemplateRoom) return
    if (cloneCode === selectedTemplateRoom.cloneCode) {
      onJoinRoom(selectedTemplateRoom, cloneCode)
      setShowCloneModal(false)
      setCloneCode('')
      setSelectedTemplateRoom(null)
    } else {
      setCloneError('Invalid clone code. Please try again.')
    }
  }

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-[hsl(0,0%,99%)] via-[hsl(210,10%,98%)] to-[hsl(220,8%,99%)]">
      {/* Sidebar */}
      <aside className="w-64 bg-[hsl(0,0%,98%)] border-r border-[hsl(0,0%,90%)] flex flex-col">
        <div className="p-4 border-b border-[hsl(0,0%,90%)]">
          <div className="flex items-center gap-2">
            <FiMessageSquare className="w-5 h-5 text-[hsl(0,0%,9%)]" />
            <span className="text-base font-semibold text-[hsl(0,0%,9%)] tracking-tight">ChatRooms</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          <p className="text-xs font-medium text-[hsl(0,0%,45%)] uppercase tracking-wide mb-2 px-2">Joined Rooms</p>
          {joinedRooms.length === 0 ? (
            <p className="text-xs text-[hsl(0,0%,60%)] px-2">No rooms joined yet</p>
          ) : (
            <div className="space-y-1">
              {joinedRooms.map(room => (
                <button
                  key={room.id}
                  onClick={() => onJoinRoom(room)}
                  className="w-full flex items-center gap-2 px-2 py-2 rounded-[0.625rem] text-left hover:bg-[hsl(0,0%,92%)] transition-colors group"
                >
                  <FiMessageSquare className="w-4 h-4 text-[hsl(0,0%,45%)] flex-shrink-0" />
                  <span className="text-sm text-[hsl(0,0%,9%)] truncate flex-1">{room.name}</span>
                  {getUnreadCount(room.id) > 0 && (
                    <span className="bg-[hsl(0,0%,9%)] text-white text-[10px] font-medium px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                      {getUnreadCount(room.id)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {currentUser.role === 'admin' && (
          <div className="p-3 border-t border-[hsl(0,0%,90%)]">
            <button
              onClick={() => onNavigate('admin-rooms')}
              className="w-full flex items-center gap-2 px-2 py-2 rounded-[0.625rem] text-left hover:bg-[hsl(0,0%,92%)] transition-colors"
            >
              <FiSettings className="w-4 h-4 text-[hsl(0,0%,45%)]" />
              <span className="text-sm text-[hsl(0,0%,9%)]">Admin Panel</span>
            </button>
          </div>
        )}

        <div className="p-3 border-t border-[hsl(0,0%,90%)]">
          <AgentStatusCard
            agents={[
              { id: CHAT_AGENT_ID, name: 'Chat Agent', purpose: 'AI-powered chat responses' },
              { id: HISTORY_AGENT_ID, name: 'History Agent', purpose: 'Search & analytics' },
            ]}
            activeAgentId={null}
          />
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        {/* Header */}
        <header className="h-14 border-b border-[hsl(0,0%,90%)] bg-white/75 backdrop-blur-[16px] flex items-center justify-between px-6">
          <h2 className="text-base font-semibold text-[hsl(0,0%,9%)] tracking-tight">Room Lobby</h2>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <AvatarCircle color={currentUser.avatarColor} letter={currentUser.username[0] ?? 'U'} size="sm" />
              <span className="text-sm text-[hsl(0,0%,9%)]">{currentUser.username}</span>
              <span className={`text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-full ${currentUser.role === 'admin' ? 'bg-[hsl(0,0%,9%)] text-white' : 'bg-[hsl(0,0%,92%)] text-[hsl(0,0%,45%)]'}`}>
                {currentUser.role}
              </span>
            </div>
            <button onClick={onLogout} className="p-2 rounded-[0.625rem] hover:bg-[hsl(0,0%,92%)] text-[hsl(0,0%,45%)] transition-colors" title="Logout">
              <FiLogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Room Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {rooms.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-[hsl(0,0%,60%)]">
              <FiHome className="w-10 h-10 mb-3" />
              <p className="text-sm">No rooms available. Ask an admin to create one.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {rooms.map(room => {
                const isMember = room.members.includes(currentUser.username)
                const msgCount = Array.isArray(messages[room.id]) ? messages[room.id].length : 0
                return (
                  <div key={room.id} className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] p-5 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <FiHash className="w-4 h-4 text-[hsl(0,0%,45%)]" />
                        <h3 className="text-sm font-semibold text-[hsl(0,0%,9%)] tracking-tight">{room.name}</h3>
                      </div>
                      <span className={`flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-full ${room.type === 'public' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
                        {room.type === 'public' ? <FiGlobe className="w-3 h-3" /> : <FiLock className="w-3 h-3" />}
                        {room.type}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-[hsl(0,0%,45%)] mb-4">
                      <span className="flex items-center gap-1"><FiUsers className="w-3 h-3" />{room.members.length} members</span>
                      <span className="flex items-center gap-1"><FiMessageSquare className="w-3 h-3" />{msgCount} messages</span>
                    </div>
                    {isMember ? (
                      <button
                        onClick={() => onJoinRoom(room)}
                        className="w-full py-2 bg-[hsl(0,0%,9%)] text-[hsl(0,0%,98%)] rounded-[0.625rem] text-xs font-medium hover:bg-[hsl(0,0%,15%)] transition-colors"
                      >
                        Open
                      </button>
                    ) : room.type === 'template' ? (
                      <button
                        onClick={() => { setSelectedTemplateRoom(room); setShowCloneModal(true); setCloneCode(''); setCloneError('') }}
                        className="w-full py-2 border border-[hsl(0,0%,85%)] text-[hsl(0,0%,9%)] rounded-[0.625rem] text-xs font-medium hover:bg-[hsl(0,0%,96%)] transition-colors flex items-center justify-center gap-1"
                      >
                        <FiLock className="w-3 h-3" /> Enter Code
                      </button>
                    ) : (
                      <button
                        onClick={() => onJoinRoom(room)}
                        className="w-full py-2 bg-[hsl(0,0%,9%)] text-[hsl(0,0%,98%)] rounded-[0.625rem] text-xs font-medium hover:bg-[hsl(0,0%,15%)] transition-colors"
                      >
                        Join
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </main>

      {/* Clone Code Modal */}
      {showCloneModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
          <div className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] shadow-xl p-6 w-full max-w-sm mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-[hsl(0,0%,9%)]">Enter Clone Code</h3>
              <button onClick={() => setShowCloneModal(false)} className="p-1 rounded-lg hover:bg-[hsl(0,0%,92%)]">
                <FiX className="w-4 h-4 text-[hsl(0,0%,45%)]" />
              </button>
            </div>
            <p className="text-xs text-[hsl(0,0%,45%)] mb-3">Enter the clone code for "{selectedTemplateRoom?.name}"</p>
            <input
              type="text"
              value={cloneCode}
              onChange={(e) => setCloneCode(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleCloneSubmit() }}
              placeholder="Clone code"
              className="w-full px-3 py-2.5 text-sm border border-[hsl(0,0%,85%)] rounded-[0.875rem] bg-white text-[hsl(0,0%,9%)] placeholder:text-[hsl(0,0%,70%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20 focus:border-[hsl(0,0%,9%)] mb-3"
            />
            {cloneError && (
              <div className="flex items-center gap-2 text-red-600 text-xs mb-3">
                <FiAlertCircle className="w-3 h-3" />
                <span>{cloneError}</span>
              </div>
            )}
            <button
              onClick={handleCloneSubmit}
              className="w-full py-2.5 bg-[hsl(0,0%,9%)] text-[hsl(0,0%,98%)] rounded-[0.875rem] text-sm font-medium hover:bg-[hsl(0,0%,15%)] transition-colors"
            >
              Clone & Join
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ==================== CHATROOM SCREEN ====================

function ChatRoomScreen({
  currentUser,
  room,
  messages,
  onSendMessage,
  onBack,
  activeAgentId,
  agentConfig,
}: {
  currentUser: UserType
  room: RoomType
  messages: MessageType[]
  onSendMessage: (text: string) => void
  onBack: () => void
  activeAgentId: string | null
  agentConfig?: AgentConfig
}) {
  const [inputText, setInputText] = useState('')
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = () => {
    const trimmed = inputText.trim()
    if (!trimmed) return
    onSendMessage(trimmed)
    setInputText('')
    setShowEmojiPicker(false)
    inputRef.current?.focus()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-[hsl(0,0%,99%)] via-[hsl(210,10%,98%)] to-[hsl(220,8%,99%)]">
      {/* Header */}
      <header className="h-14 border-b border-[hsl(0,0%,90%)] bg-white/75 backdrop-blur-[16px] flex items-center gap-3 px-4">
        <button onClick={onBack} className="p-2 rounded-[0.625rem] hover:bg-[hsl(0,0%,92%)] transition-colors">
          <FiChevronLeft className="w-5 h-5 text-[hsl(0,0%,9%)]" />
        </button>
        <div className="flex items-center gap-2 flex-1">
          <FiHash className="w-4 h-4 text-[hsl(0,0%,45%)]" />
          <span className="text-sm font-semibold text-[hsl(0,0%,9%)] tracking-tight">{room.name}</span>
          <span className={`flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider px-1.5 py-0.5 rounded-full ${room.type === 'public' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
            {room.type === 'public' ? <FiGlobe className="w-3 h-3" /> : <FiLock className="w-3 h-3" />}
            {room.type}
          </span>
        </div>
        <div className="flex items-center gap-1 text-xs text-[hsl(0,0%,45%)]">
          <FiUsers className="w-3.5 h-3.5" />
          <span>{room.members.length}</span>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-[hsl(0,0%,60%)]">
            <FiMessageSquare className="w-10 h-10 mb-3" />
            <p className="text-sm">No messages yet. Start the conversation!</p>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-3">
            {messages.map((msg) => {
              const isOwn = msg.username === currentUser.username
              const isAI = msg.isAI === true
              return (
                <div key={msg.id} className={`flex gap-2.5 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
                  <AvatarCircle color={isAI ? '#374151' : msg.avatarColor} letter={isAI ? ((agentConfig?.agentName ?? 'C')[0] ?? 'C') : (msg.username[0] ?? 'U')} size="sm" />
                  <div className={`max-w-[70%] ${isOwn ? 'items-end' : 'items-start'}`}>
                    <div className={`flex items-center gap-2 mb-0.5 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
                      <span className="text-xs font-medium text-[hsl(0,0%,9%)]">{isAI ? (agentConfig?.agentName ?? 'ChatBot') : msg.username}</span>
                      <span className="text-[10px] text-[hsl(0,0%,60%)]">{formatTime(msg.timestamp)}</span>
                    </div>
                    <div className={`px-3.5 py-2.5 rounded-[0.875rem] text-sm leading-relaxed ${isAI ? 'bg-[hsl(0,0%,96%)] border border-[hsl(0,0%,90%)] text-[hsl(0,0%,9%)]' : isOwn ? 'bg-[hsl(0,0%,9%)] text-white' : 'bg-white border border-[hsl(0,0%,90%)] text-[hsl(0,0%,9%)]'}`}>
                      {isAI ? renderMarkdown(msg.text) : msg.text}
                    </div>
                  </div>
                </div>
              )
            })}
            {activeAgentId === CHAT_AGENT_ID && (
              <div className="flex gap-2.5">
                <AvatarCircle color="#374151" letter={(agentConfig?.agentName ?? 'C')[0] ?? 'C'} size="sm" />
                <div className="px-3.5 py-2.5 rounded-[0.875rem] bg-[hsl(0,0%,96%)] border border-[hsl(0,0%,90%)]">
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 bg-[hsl(0,0%,45%)] rounded-full animate-pulse" />
                    <div className="w-1.5 h-1.5 bg-[hsl(0,0%,55%)] rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
                    <div className="w-1.5 h-1.5 bg-[hsl(0,0%,65%)] rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
                    <span className="text-xs text-[hsl(0,0%,45%)] ml-1">{agentConfig?.agentName ?? 'ChatBot'} is thinking...</span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input Bar */}
      <div className="border-t border-[hsl(0,0%,90%)] bg-white/75 backdrop-blur-[16px] px-4 py-3">
        <div className="max-w-3xl mx-auto relative">
          {showEmojiPicker && (
            <div className="absolute bottom-full mb-2 left-0 bg-white border border-[hsl(0,0%,90%)] rounded-[0.875rem] shadow-lg p-3 z-10">
              <div className="grid grid-cols-4 gap-1">
                {COMMON_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => { setInputText(prev => prev + ' ' + emoji); setShowEmojiPicker(false); inputRef.current?.focus() }}
                    className="px-2 py-1.5 text-xs rounded-lg hover:bg-[hsl(0,0%,92%)] text-[hsl(0,0%,45%)] transition-colors"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowEmojiPicker(prev => !prev)}
              className="p-2 rounded-[0.625rem] hover:bg-[hsl(0,0%,92%)] text-[hsl(0,0%,45%)] transition-colors"
            >
              <FiSmile className="w-4 h-4" />
            </button>
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              className="flex-1 px-3.5 py-2.5 text-sm border border-[hsl(0,0%,85%)] rounded-[0.875rem] bg-white text-[hsl(0,0%,9%)] placeholder:text-[hsl(0,0%,70%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20 focus:border-[hsl(0,0%,9%)] transition-all"
              disabled={activeAgentId === CHAT_AGENT_ID}
            />
            <button
              onClick={handleSend}
              disabled={!inputText.trim() || activeAgentId === CHAT_AGENT_ID}
              className="p-2.5 rounded-[0.875rem] bg-[hsl(0,0%,9%)] text-white hover:bg-[hsl(0,0%,15%)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <FiSend className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ==================== ADMIN ROOMS SCREEN ====================

function AdminRoomsScreen({
  currentUser,
  rooms,
  users,
  onNavigate,
  onCreateRoom,
  onDeleteRoom,
  onUpdateRoom,
  onAddUser,
  onRemoveMember,
  agentConfigs,
  onUpdateAgentConfig,
}: {
  currentUser: UserType
  rooms: RoomType[]
  users: UserType[]
  onNavigate: (screen: ScreenType) => void
  onCreateRoom: (room: Omit<RoomType, 'id'>) => void
  onDeleteRoom: (id: string) => void
  onUpdateRoom: (id: string, updates: Partial<RoomType>) => void
  onAddUser: (user: UserType) => void
  onRemoveMember: (roomId: string, username: string) => void
  agentConfigs: Record<string, AgentConfig>
  onUpdateAgentConfig: (roomId: string, config: AgentConfig) => void
}) {
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [createForm, setCreateForm] = useState({ name: '', type: 'public' as 'public' | 'template', cloneCode: '' })
  const [addUserForm, setAddUserForm] = useState({ username: '', password: '' })
  const [createError, setCreateError] = useState('')
  const [addUserError, setAddUserError] = useState('')
  const [copiedCode, setCopiedCode] = useState(false)
  const [editingRoom, setEditingRoom] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [localAgentConfig, setLocalAgentConfig] = useState<AgentConfig>({ ...DEFAULT_AGENT_CONFIG })
  const [agentConfigDirty, setAgentConfigDirty] = useState(false)

  const selectedRoom = rooms.find(r => r.id === selectedRoomId)

  // Sync local agent config when selected room changes
  useEffect(() => {
    if (selectedRoomId) {
      const existing = agentConfigs[selectedRoomId]
      setLocalAgentConfig(existing ? { ...existing } : { ...DEFAULT_AGENT_CONFIG })
      setAgentConfigDirty(false)
    }
  }, [selectedRoomId, agentConfigs])

  const handleAgentConfigChange = (field: keyof AgentConfig, value: string | number | boolean) => {
    setLocalAgentConfig(prev => ({ ...prev, [field]: value }))
    setAgentConfigDirty(true)
  }

  const handleSaveAgentConfig = () => {
    if (selectedRoomId) {
      onUpdateAgentConfig(selectedRoomId, localAgentConfig)
      setAgentConfigDirty(false)
    }
  }

  const handleResetAgentConfig = () => {
    setLocalAgentConfig({ ...DEFAULT_AGENT_CONFIG })
    setAgentConfigDirty(true)
  }

  const handleCreateRoom = () => {
    setCreateError('')
    if (!createForm.name.trim()) {
      setCreateError('Room name is required.')
      return
    }
    if (createForm.type === 'template' && !createForm.cloneCode.trim()) {
      setCreateError('Clone code is required for template rooms.')
      return
    }
    onCreateRoom({
      name: createForm.name.trim(),
      type: createForm.type,
      cloneCode: createForm.type === 'template' ? createForm.cloneCode.trim() : undefined,
      members: [currentUser.username],
      createdBy: currentUser.username,
    })
    setShowCreateModal(false)
    setCreateForm({ name: '', type: 'public', cloneCode: '' })
  }

  const handleAddUser = () => {
    setAddUserError('')
    if (!addUserForm.username.trim() || !addUserForm.password.trim()) {
      setAddUserError('Username and password are required.')
      return
    }
    if (users.find(u => u.username === addUserForm.username)) {
      if (selectedRoom && !selectedRoom.members.includes(addUserForm.username)) {
        onRemoveMember(selectedRoom.id, '') // just add member
        onUpdateRoom(selectedRoom.id, { members: [...selectedRoom.members, addUserForm.username] })
      } else {
        setAddUserError('User is already a member of this room.')
        return
      }
    } else {
      onAddUser({
        username: addUserForm.username.trim(),
        password: addUserForm.password.trim(),
        role: 'user',
        avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)] ?? AVATAR_COLORS[0],
      })
      if (selectedRoom) {
        onUpdateRoom(selectedRoom.id, { members: [...selectedRoom.members, addUserForm.username.trim()] })
      }
    }
    setAddUserForm({ username: '', password: '' })
  }

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code).catch(() => {})
    setCopiedCode(true)
    setTimeout(() => setCopiedCode(false), 2000)
  }

  const handleSaveEdit = (roomId: string) => {
    if (editName.trim()) {
      onUpdateRoom(roomId, { name: editName.trim() })
    }
    setEditingRoom(null)
    setEditName('')
  }

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-[hsl(0,0%,99%)] via-[hsl(210,10%,98%)] to-[hsl(220,8%,99%)]">
      {/* Sidebar */}
      <aside className="w-56 bg-[hsl(0,0%,98%)] border-r border-[hsl(0,0%,90%)] flex flex-col">
        <div className="p-4 border-b border-[hsl(0,0%,90%)]">
          <div className="flex items-center gap-2">
            <FiSettings className="w-5 h-5 text-[hsl(0,0%,9%)]" />
            <span className="text-sm font-semibold text-[hsl(0,0%,9%)] tracking-tight">Admin Panel</span>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          <button
            onClick={() => onNavigate('admin-rooms')}
            className="w-full flex items-center gap-2 px-2 py-2 rounded-[0.625rem] text-left bg-[hsl(0,0%,92%)] text-[hsl(0,0%,9%)] text-sm font-medium"
          >
            <FiGrid className="w-4 h-4" /> Room Management
          </button>
          <button
            onClick={() => onNavigate('admin-history')}
            className="w-full flex items-center gap-2 px-2 py-2 rounded-[0.625rem] text-left hover:bg-[hsl(0,0%,92%)] text-[hsl(0,0%,45%)] text-sm transition-colors"
          >
            <FiSearch className="w-4 h-4" /> History & Analytics
          </button>
        </nav>
        <div className="p-3 border-t border-[hsl(0,0%,90%)]">
          <button
            onClick={() => onNavigate('lobby')}
            className="w-full flex items-center gap-2 px-2 py-2 rounded-[0.625rem] text-left hover:bg-[hsl(0,0%,92%)] text-[hsl(0,0%,45%)] text-sm transition-colors"
          >
            <FiChevronLeft className="w-4 h-4" /> Back to Lobby
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex">
        {/* Room List */}
        <div className="w-80 border-r border-[hsl(0,0%,90%)] bg-white flex flex-col">
          <div className="p-4 border-b border-[hsl(0,0%,90%)] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[hsl(0,0%,9%)]">Rooms ({rooms.length})</h3>
            <button
              onClick={() => { setShowCreateModal(true); setCreateError(''); setCreateForm({ name: '', type: 'public', cloneCode: '' }) }}
              className="p-1.5 rounded-lg bg-[hsl(0,0%,9%)] text-white hover:bg-[hsl(0,0%,15%)] transition-colors"
            >
              <FiPlus className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {rooms.map(room => (
              <div
                key={room.id}
                onClick={() => setSelectedRoomId(room.id)}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-[0.625rem] cursor-pointer transition-colors group ${selectedRoomId === room.id ? 'bg-[hsl(0,0%,92%)]' : 'hover:bg-[hsl(0,0%,96%)]'}`}
              >
                <FiHash className="w-3.5 h-3.5 text-[hsl(0,0%,45%)] flex-shrink-0" />
                {editingRoom === room.id ? (
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleSaveEdit(room.id); if (e.key === 'Escape') { setEditingRoom(null); setEditName('') } }}
                    onBlur={() => handleSaveEdit(room.id)}
                    autoFocus
                    className="flex-1 text-sm border border-[hsl(0,0%,85%)] rounded px-1.5 py-0.5 bg-white text-[hsl(0,0%,9%)] focus:outline-none"
                    onClick={(e) => e.stopPropagation()}
                  />
                ) : (
                  <span className="text-sm text-[hsl(0,0%,9%)] flex-1 truncate">{room.name}</span>
                )}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => { e.stopPropagation(); setEditingRoom(room.id); setEditName(room.name) }}
                    className="p-1 rounded hover:bg-[hsl(0,0%,85%)] text-[hsl(0,0%,45%)]"
                  >
                    <FiEdit className="w-3 h-3" />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onDeleteRoom(room.id); if (selectedRoomId === room.id) setSelectedRoomId(null) }}
                    className="p-1 rounded hover:bg-red-100 text-red-500"
                  >
                    <FiTrash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Room Detail */}
        <div className="flex-1 bg-[hsl(0,0%,99%)] overflow-y-auto">
          {selectedRoom ? (
            <div className="p-6 max-w-2xl">
              <div className="flex items-center gap-3 mb-6">
                <FiHash className="w-5 h-5 text-[hsl(0,0%,45%)]" />
                <h2 className="text-lg font-semibold text-[hsl(0,0%,9%)] tracking-tight">{selectedRoom.name}</h2>
                <span className={`flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-full ${selectedRoom.type === 'public' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
                  {selectedRoom.type === 'public' ? <FiGlobe className="w-3 h-3" /> : <FiLock className="w-3 h-3" />}
                  {selectedRoom.type}
                </span>
              </div>

              {/* Clone Code */}
              {selectedRoom.type === 'template' && selectedRoom.cloneCode && (
                <div className="mb-6 p-4 bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)]">
                  <p className="text-xs font-medium text-[hsl(0,0%,45%)] uppercase tracking-wide mb-2">Clone Code</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 px-3 py-2 bg-[hsl(0,0%,96%)] rounded-lg text-sm font-mono text-[hsl(0,0%,9%)]">{selectedRoom.cloneCode}</code>
                    <button
                      onClick={() => handleCopyCode(selectedRoom.cloneCode ?? '')}
                      className="p-2 rounded-lg hover:bg-[hsl(0,0%,92%)] text-[hsl(0,0%,45%)] transition-colors"
                    >
                      {copiedCode ? <FiCheck className="w-4 h-4 text-green-600" /> : <FiCopy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Members */}
              <div className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] p-4 mb-6">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-medium text-[hsl(0,0%,45%)] uppercase tracking-wide">Members ({selectedRoom.members.length})</p>
                </div>
                <div className="space-y-2">
                  {selectedRoom.members.map(member => {
                    const memberUser = users.find(u => u.username === member)
                    return (
                      <div key={member} className="flex items-center justify-between py-1.5">
                        <div className="flex items-center gap-2">
                          <AvatarCircle color={memberUser?.avatarColor ?? '#374151'} letter={member[0] ?? 'U'} size="sm" />
                          <span className="text-sm text-[hsl(0,0%,9%)]">{member}</span>
                          {memberUser?.role === 'admin' && (
                            <span className="text-[10px] font-medium text-[hsl(0,0%,45%)] bg-[hsl(0,0%,92%)] px-1.5 py-0.5 rounded-full">admin</span>
                          )}
                        </div>
                        {member !== currentUser.username && (
                          <button
                            onClick={() => onRemoveMember(selectedRoom.id, member)}
                            className="p-1 rounded hover:bg-red-100 text-red-500 transition-colors"
                          >
                            <FiTrash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Add User */}
              <div className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] p-4 mb-6">
                <p className="text-xs font-medium text-[hsl(0,0%,45%)] uppercase tracking-wide mb-3">Add User to Room</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={addUserForm.username}
                    onChange={(e) => setAddUserForm(prev => ({ ...prev, username: e.target.value }))}
                    placeholder="Username"
                    className="flex-1 px-3 py-2 text-sm border border-[hsl(0,0%,85%)] rounded-[0.625rem] bg-white text-[hsl(0,0%,9%)] placeholder:text-[hsl(0,0%,70%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                  />
                  <input
                    type="password"
                    value={addUserForm.password}
                    onChange={(e) => setAddUserForm(prev => ({ ...prev, password: e.target.value }))}
                    placeholder="Password"
                    className="flex-1 px-3 py-2 text-sm border border-[hsl(0,0%,85%)] rounded-[0.625rem] bg-white text-[hsl(0,0%,9%)] placeholder:text-[hsl(0,0%,70%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                  />
                  <button
                    onClick={handleAddUser}
                    className="px-4 py-2 bg-[hsl(0,0%,9%)] text-white rounded-[0.625rem] text-sm font-medium hover:bg-[hsl(0,0%,15%)] transition-colors"
                  >
                    Add
                  </button>
                </div>
                {addUserError && (
                  <p className="flex items-center gap-1 text-red-600 text-xs mt-2"><FiAlertCircle className="w-3 h-3" />{addUserError}</p>
                )}
              </div>

              {/* AI Agent Configuration */}
              <div className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] p-4">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <FiSettings className="w-4 h-4 text-[hsl(0,0%,45%)]" />
                    <p className="text-xs font-medium text-[hsl(0,0%,45%)] uppercase tracking-wide">AI Agent Configuration</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {agentConfigDirty && (
                      <span className="text-[10px] text-amber-600 font-medium">Unsaved changes</span>
                    )}
                    <button
                      onClick={handleResetAgentConfig}
                      className="px-2.5 py-1.5 text-xs border border-[hsl(0,0%,85%)] rounded-[0.625rem] text-[hsl(0,0%,45%)] hover:bg-[hsl(0,0%,96%)] transition-colors"
                    >
                      Reset Defaults
                    </button>
                    <button
                      onClick={handleSaveAgentConfig}
                      disabled={!agentConfigDirty}
                      className="px-2.5 py-1.5 text-xs bg-[hsl(0,0%,9%)] text-white rounded-[0.625rem] hover:bg-[hsl(0,0%,15%)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      Save Config
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  {/* Active Toggle */}
                  <div className="flex items-center justify-between py-2 border-b border-[hsl(0,0%,94%)]">
                    <div>
                      <p className="text-sm font-medium text-[hsl(0,0%,9%)]">Agent Active</p>
                      <p className="text-xs text-[hsl(0,0%,45%)]">Whether the AI agent responds in this room</p>
                    </div>
                    <button
                      onClick={() => handleAgentConfigChange('active', !localAgentConfig.active)}
                      className={`relative w-10 h-5 rounded-full transition-colors ${localAgentConfig.active ? 'bg-[hsl(0,0%,9%)]' : 'bg-[hsl(0,0%,80%)]'}`}
                    >
                      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${localAgentConfig.active ? 'left-[22px]' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {/* Agent Name */}
                  <div>
                    <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1.5 uppercase tracking-wide">Agent Name</label>
                    <input
                      type="text"
                      value={localAgentConfig.agentName}
                      onChange={(e) => handleAgentConfigChange('agentName', e.target.value)}
                      placeholder="ChatBot"
                      className="w-full px-3 py-2 text-sm border border-[hsl(0,0%,85%)] rounded-[0.625rem] bg-white text-[hsl(0,0%,9%)] placeholder:text-[hsl(0,0%,70%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                    />
                  </div>

                  {/* System Prompt */}
                  <div>
                    <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1.5 uppercase tracking-wide">System Prompt</label>
                    <textarea
                      value={localAgentConfig.systemPrompt}
                      onChange={(e) => handleAgentConfigChange('systemPrompt', e.target.value)}
                      placeholder="Custom instructions for the agent in this room..."
                      rows={3}
                      className="w-full px-3 py-2 text-sm border border-[hsl(0,0%,85%)] rounded-[0.625rem] bg-white text-[hsl(0,0%,9%)] placeholder:text-[hsl(0,0%,70%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20 resize-none"
                    />
                  </div>

                  {/* Temperature */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-[hsl(0,0%,45%)] uppercase tracking-wide">Temperature</label>
                      <span className="text-xs font-semibold text-[hsl(0,0%,9%)] bg-[hsl(0,0%,94%)] px-2 py-0.5 rounded-full">{localAgentConfig.temperature.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.1"
                      value={localAgentConfig.temperature}
                      onChange={(e) => handleAgentConfigChange('temperature', parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-[hsl(0,0%,90%)] rounded-lg appearance-none cursor-pointer accent-[hsl(0,0%,9%)]"
                    />
                    <div className="flex justify-between mt-1">
                      <span className="text-[10px] text-[hsl(0,0%,60%)]">Precise (0)</span>
                      <span className="text-[10px] text-[hsl(0,0%,60%)]">Creative (1)</span>
                    </div>
                  </div>

                  {/* Dropdowns Row 1 */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1.5 uppercase tracking-wide">Tone Style</label>
                      <select
                        value={localAgentConfig.toneStyle}
                        onChange={(e) => handleAgentConfigChange('toneStyle', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[hsl(0,0%,85%)] rounded-[0.625rem] bg-white text-[hsl(0,0%,9%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                      >
                        {TONE_STYLES.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1.5 uppercase tracking-wide">Role in Conversation</label>
                      <select
                        value={localAgentConfig.roleInConversation}
                        onChange={(e) => handleAgentConfigChange('roleInConversation', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[hsl(0,0%,85%)] rounded-[0.625rem] bg-white text-[hsl(0,0%,9%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                      >
                        {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                  </div>

                  {/* Dropdowns Row 2 */}
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1.5 uppercase tracking-wide">Response Length</label>
                      <select
                        value={localAgentConfig.responseLength}
                        onChange={(e) => handleAgentConfigChange('responseLength', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[hsl(0,0%,85%)] rounded-[0.625rem] bg-white text-[hsl(0,0%,9%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                      >
                        {RESPONSE_LENGTHS.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1.5 uppercase tracking-wide">Emoji Usage</label>
                      <select
                        value={localAgentConfig.emojiUsage}
                        onChange={(e) => handleAgentConfigChange('emojiUsage', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[hsl(0,0%,85%)] rounded-[0.625rem] bg-white text-[hsl(0,0%,9%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                      >
                        {EMOJI_LEVELS.map(e => <option key={e} value={e}>{e}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1.5 uppercase tracking-wide">Language</label>
                      <select
                        value={localAgentConfig.language}
                        onChange={(e) => handleAgentConfigChange('language', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[hsl(0,0%,85%)] rounded-[0.625rem] bg-white text-[hsl(0,0%,9%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                      >
                        {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
                      </select>
                    </div>
                  </div>

                  {/* Config Preview */}
                  <div className="p-3 bg-[hsl(0,0%,98%)] rounded-[0.625rem] border border-[hsl(0,0%,92%)]">
                    <p className="text-[10px] font-medium text-[hsl(0,0%,45%)] uppercase tracking-wide mb-1.5">Current Configuration Preview</p>
                    <p className="text-xs text-[hsl(0,0%,9%)] leading-relaxed">
                      <strong>{localAgentConfig.agentName}</strong> is configured as a <strong>{localAgentConfig.roleInConversation.toLowerCase()}</strong> with a <strong>{localAgentConfig.toneStyle.toLowerCase()}</strong> tone.
                      Responses will be <strong>{localAgentConfig.responseLength.toLowerCase()}</strong> with <strong>{localAgentConfig.emojiUsage.toLowerCase()}</strong> emoji usage in <strong>{localAgentConfig.language}</strong>.
                      {localAgentConfig.systemPrompt ? ` Custom instructions: "${localAgentConfig.systemPrompt.substring(0, 80)}${localAgentConfig.systemPrompt.length > 80 ? '...' : ''}"` : ''}
                      {!localAgentConfig.active ? ' (Currently inactive)' : ''}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-[hsl(0,0%,60%)]">
              <FiGrid className="w-10 h-10 mb-3" />
              <p className="text-sm">Select a room to view details</p>
            </div>
          )}
        </div>
      </main>

      {/* Create Room Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
          <div className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] shadow-xl p-6 w-full max-w-sm mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-[hsl(0,0%,9%)]">Create Room</h3>
              <button onClick={() => setShowCreateModal(false)} className="p-1 rounded-lg hover:bg-[hsl(0,0%,92%)]">
                <FiX className="w-4 h-4 text-[hsl(0,0%,45%)]" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1 uppercase tracking-wide">Room Name</label>
                <input
                  type="text"
                  value={createForm.name}
                  onChange={(e) => setCreateForm(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Enter room name"
                  className="w-full px-3 py-2.5 text-sm border border-[hsl(0,0%,85%)] rounded-[0.875rem] bg-white text-[hsl(0,0%,9%)] placeholder:text-[hsl(0,0%,70%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1.5 uppercase tracking-wide">Type</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setCreateForm(prev => ({ ...prev, type: 'public' }))}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-[0.625rem] text-xs font-medium transition-colors border ${createForm.type === 'public' ? 'bg-[hsl(0,0%,9%)] text-white border-[hsl(0,0%,9%)]' : 'border-[hsl(0,0%,85%)] text-[hsl(0,0%,45%)] hover:bg-[hsl(0,0%,96%)]'}`}
                  >
                    <FiGlobe className="w-3 h-3" /> Public
                  </button>
                  <button
                    onClick={() => setCreateForm(prev => ({ ...prev, type: 'template' }))}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-[0.625rem] text-xs font-medium transition-colors border ${createForm.type === 'template' ? 'bg-[hsl(0,0%,9%)] text-white border-[hsl(0,0%,9%)]' : 'border-[hsl(0,0%,85%)] text-[hsl(0,0%,45%)] hover:bg-[hsl(0,0%,96%)]'}`}
                  >
                    <FiLock className="w-3 h-3" /> Template
                  </button>
                </div>
              </div>

              {createForm.type === 'template' && (
                <div>
                  <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1 uppercase tracking-wide">Clone Code</label>
                  <input
                    type="text"
                    value={createForm.cloneCode}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, cloneCode: e.target.value }))}
                    placeholder="Enter clone code"
                    className="w-full px-3 py-2.5 text-sm border border-[hsl(0,0%,85%)] rounded-[0.875rem] bg-white text-[hsl(0,0%,9%)] placeholder:text-[hsl(0,0%,70%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                  />
                </div>
              )}

              {createError && (
                <p className="flex items-center gap-1 text-red-600 text-xs"><FiAlertCircle className="w-3 h-3" />{createError}</p>
              )}

              <button
                onClick={handleCreateRoom}
                className="w-full py-2.5 bg-[hsl(0,0%,9%)] text-[hsl(0,0%,98%)] rounded-[0.875rem] text-sm font-medium hover:bg-[hsl(0,0%,15%)] transition-colors"
              >
                Create Room
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ==================== ADMIN HISTORY SCREEN ====================

function AdminHistoryScreen({
  rooms,
  allMessages,
  onNavigate,
  activeAgentId,
  setActiveAgentId,
}: {
  rooms: RoomType[]
  allMessages: Record<string, MessageType[]>
  onNavigate: (screen: ScreenType) => void
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [filterRoom, setFilterRoom] = useState('')
  const [filterUser, setFilterUser] = useState('')
  const [filterKeyword, setFilterKeyword] = useState('')
  const [filterDateStart, setFilterDateStart] = useState('')
  const [filterDateEnd, setFilterDateEnd] = useState('')
  const [summary, setSummary] = useState('')
  const [historyResults, setHistoryResults] = useState<HistoryResult[]>([])
  const [analytics, setAnalytics] = useState<AnalyticsData>({ total_messages: 0, unique_users: 0, flagged_count: 0, top_keywords: [] })
  const [exportReady, setExportReady] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [sortColumn, setSortColumn] = useState<string>('timestamp')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')

  const handleSearch = async () => {
    setSearching(true)
    setSearchError('')
    setActiveAgentId(HISTORY_AGENT_ID)

    try {
      // Gather all messages into a flat array
      const allMsgs: { room: string; username: string; message: string; timestamp: string }[] = []
      Object.entries(allMessages).forEach(([roomId, msgs]) => {
        if (!Array.isArray(msgs)) return
        const room = rooms.find(r => r.id === roomId)
        msgs.forEach(msg => {
          allMsgs.push({
            room: room?.name ?? roomId,
            username: msg.username,
            message: msg.text,
            timestamp: msg.timestamp,
          })
        })
      })

      const filters: string[] = []
      if (filterRoom) filters.push(`Room: ${filterRoom}`)
      if (filterDateStart) filters.push(`Start date: ${filterDateStart}`)
      if (filterDateEnd) filters.push(`End date: ${filterDateEnd}`)
      if (filterUser) filters.push(`User: ${filterUser}`)
      if (filterKeyword) filters.push(`Keyword: ${filterKeyword}`)

      const query = `Search conversation history. ${filters.join(', ')}. Here are the conversation logs: ${JSON.stringify(allMsgs)}`

      const result = await callAIAgent(query, HISTORY_AGENT_ID)

      if (result.success) {
        const data = result?.response?.result
        setSummary(data?.summary ?? '')
        const results = Array.isArray(data?.results) ? data.results : []
        setHistoryResults(results.map((r: any) => ({
          timestamp: r?.timestamp ?? '',
          username: r?.username ?? '',
          message: r?.message ?? '',
          room: r?.room ?? '',
          flagged: r?.flagged === true,
        })))
        const rawAnalytics = data?.analytics
        setAnalytics({
          total_messages: rawAnalytics?.total_messages ?? 0,
          unique_users: rawAnalytics?.unique_users ?? 0,
          flagged_count: rawAnalytics?.flagged_count ?? 0,
          top_keywords: Array.isArray(rawAnalytics?.top_keywords) ? rawAnalytics.top_keywords : [],
        })
        setExportReady(data?.export_ready === true)
      } else {
        setSearchError(result?.error ?? 'Failed to search history. Please try again.')
      }
    } catch (err) {
      setSearchError('An error occurred while searching history.')
    } finally {
      setSearching(false)
      setActiveAgentId(null)
    }
  }

  const sortedResults = useMemo(() => {
    return [...historyResults].sort((a, b) => {
      let valA = ''
      let valB = ''
      if (sortColumn === 'timestamp') { valA = a.timestamp; valB = b.timestamp }
      else if (sortColumn === 'username') { valA = a.username; valB = b.username }
      else if (sortColumn === 'message') { valA = a.message; valB = b.message }
      else if (sortColumn === 'room') { valA = a.room; valB = b.room }
      else if (sortColumn === 'flagged') { valA = a.flagged ? '1' : '0'; valB = b.flagged ? '1' : '0' }
      const cmp = valA.localeCompare(valB)
      return sortDirection === 'asc' ? cmp : -cmp
    })
  }, [historyResults, sortColumn, sortDirection])

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc')
    } else {
      setSortColumn(column)
      setSortDirection('asc')
    }
  }

  const handleFlagToggle = (index: number) => {
    setHistoryResults(prev => prev.map((r, i) => i === index ? { ...r, flagged: !r.flagged } : r))
  }

  const handleDeleteResult = (index: number) => {
    setHistoryResults(prev => prev.filter((_, i) => i !== index))
  }

  const exportCSV = () => {
    const headers = ['Timestamp', 'Username', 'Message', 'Room', 'Flagged']
    const rows = sortedResults.map(r => [r.timestamp, r.username, r.message, r.room, r.flagged ? 'Yes' : 'No'])
    const csv = [headers.join(','), ...rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'chat_history.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportExcel = () => {
    const headers = ['Timestamp', 'Username', 'Message', 'Room', 'Flagged']
    const rows = sortedResults.map(r => [r.timestamp, r.username, r.message, r.room, r.flagged ? 'Yes' : 'No'])
    const tsv = [headers.join('\t'), ...rows.map(r => r.map(c => String(c).replace(/\t/g, ' ')).join('\t'))].join('\n')
    const blob = new Blob([tsv], { type: 'application/vnd.ms-excel' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'chat_history.xls'
    a.click()
    URL.revokeObjectURL(url)
  }

  const SortIcon = ({ column }: { column: string }) => {
    if (sortColumn !== column) return null
    return sortDirection === 'asc' ? <span className="ml-1 text-[10px]">A-Z</span> : <span className="ml-1 text-[10px]">Z-A</span>
  }

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-[hsl(0,0%,99%)] via-[hsl(210,10%,98%)] to-[hsl(220,8%,99%)]">
      {/* Sidebar */}
      <aside className="w-56 bg-[hsl(0,0%,98%)] border-r border-[hsl(0,0%,90%)] flex flex-col">
        <div className="p-4 border-b border-[hsl(0,0%,90%)]">
          <div className="flex items-center gap-2">
            <FiSettings className="w-5 h-5 text-[hsl(0,0%,9%)]" />
            <span className="text-sm font-semibold text-[hsl(0,0%,9%)] tracking-tight">Admin Panel</span>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          <button
            onClick={() => onNavigate('admin-rooms')}
            className="w-full flex items-center gap-2 px-2 py-2 rounded-[0.625rem] text-left hover:bg-[hsl(0,0%,92%)] text-[hsl(0,0%,45%)] text-sm transition-colors"
          >
            <FiGrid className="w-4 h-4" /> Room Management
          </button>
          <button
            onClick={() => onNavigate('admin-history')}
            className="w-full flex items-center gap-2 px-2 py-2 rounded-[0.625rem] text-left bg-[hsl(0,0%,92%)] text-[hsl(0,0%,9%)] text-sm font-medium"
          >
            <FiSearch className="w-4 h-4" /> History & Analytics
          </button>
        </nav>
        <div className="p-3 border-t border-[hsl(0,0%,90%)]">
          <AgentStatusCard
            agents={[
              { id: CHAT_AGENT_ID, name: 'Chat Agent', purpose: 'AI chat responses' },
              { id: HISTORY_AGENT_ID, name: 'History Agent', purpose: 'Search & analytics' },
            ]}
            activeAgentId={activeAgentId}
          />
        </div>
        <div className="p-3 border-t border-[hsl(0,0%,90%)]">
          <button
            onClick={() => onNavigate('lobby')}
            className="w-full flex items-center gap-2 px-2 py-2 rounded-[0.625rem] text-left hover:bg-[hsl(0,0%,92%)] text-[hsl(0,0%,45%)] text-sm transition-colors"
          >
            <FiChevronLeft className="w-4 h-4" /> Back to Lobby
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        <div className="p-6 max-w-6xl mx-auto">
          <h2 className="text-lg font-semibold text-[hsl(0,0%,9%)] tracking-tight mb-4">History & Analytics</h2>

          {/* Filter Bar */}
          <div className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] p-4 mb-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1 uppercase tracking-wide">Room</label>
                <select
                  value={filterRoom}
                  onChange={(e) => setFilterRoom(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[hsl(0,0%,85%)] rounded-[0.625rem] bg-white text-[hsl(0,0%,9%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                >
                  <option value="">All Rooms</option>
                  {rooms.map(r => <option key={r.id} value={r.name}>{r.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1 uppercase tracking-wide">Start Date</label>
                <input
                  type="date"
                  value={filterDateStart}
                  onChange={(e) => setFilterDateStart(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[hsl(0,0%,85%)] rounded-[0.625rem] bg-white text-[hsl(0,0%,9%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1 uppercase tracking-wide">End Date</label>
                <input
                  type="date"
                  value={filterDateEnd}
                  onChange={(e) => setFilterDateEnd(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[hsl(0,0%,85%)] rounded-[0.625rem] bg-white text-[hsl(0,0%,9%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1 uppercase tracking-wide">User</label>
                <input
                  type="text"
                  value={filterUser}
                  onChange={(e) => setFilterUser(e.target.value)}
                  placeholder="Search by username"
                  className="w-full px-3 py-2 text-sm border border-[hsl(0,0%,85%)] rounded-[0.625rem] bg-white text-[hsl(0,0%,9%)] placeholder:text-[hsl(0,0%,70%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[hsl(0,0%,45%)] mb-1 uppercase tracking-wide">Keyword</label>
                <input
                  type="text"
                  value={filterKeyword}
                  onChange={(e) => setFilterKeyword(e.target.value)}
                  placeholder="Search by keyword"
                  className="w-full px-3 py-2 text-sm border border-[hsl(0,0%,85%)] rounded-[0.625rem] bg-white text-[hsl(0,0%,9%)] placeholder:text-[hsl(0,0%,70%)] focus:outline-none focus:ring-2 focus:ring-[hsl(0,0%,9%)]/20"
                />
              </div>
              <div className="flex items-end">
                <button
                  onClick={handleSearch}
                  disabled={searching}
                  className="w-full py-2 bg-[hsl(0,0%,9%)] text-white rounded-[0.625rem] text-sm font-medium hover:bg-[hsl(0,0%,15%)] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {searching ? (
                    <><FiRefreshCw className="w-3.5 h-3.5 animate-spin" /> Searching...</>
                  ) : (
                    <><FiSearch className="w-3.5 h-3.5" /> Search History</>
                  )}
                </button>
              </div>
            </div>
          </div>

          {searchError && (
            <div className="flex items-center gap-2 px-4 py-3 mb-4 bg-red-50 border border-red-200 rounded-[0.875rem] text-red-700 text-sm">
              <FiAlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{searchError}</span>
            </div>
          )}

          {/* Skeleton Loading */}
          {searching && (
            <div className="space-y-4 mb-4">
              <div className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] p-4">
                <div className="animate-pulse space-y-3">
                  <div className="h-4 bg-[hsl(0,0%,94%)] rounded w-3/4" />
                  <div className="h-4 bg-[hsl(0,0%,94%)] rounded w-1/2" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] p-4 animate-pulse">
                    <div className="h-3 bg-[hsl(0,0%,94%)] rounded w-2/3 mb-2" />
                    <div className="h-6 bg-[hsl(0,0%,94%)] rounded w-1/3" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Analytics Cards */}
          {!searching && (analytics.total_messages > 0 || historyResults.length > 0) && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
                <div className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] p-4">
                  <p className="text-xs text-[hsl(0,0%,45%)] uppercase tracking-wide mb-1">Total Messages</p>
                  <p className="text-2xl font-semibold text-[hsl(0,0%,9%)] tracking-tight">{analytics.total_messages}</p>
                </div>
                <div className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] p-4">
                  <p className="text-xs text-[hsl(0,0%,45%)] uppercase tracking-wide mb-1">Unique Users</p>
                  <p className="text-2xl font-semibold text-[hsl(0,0%,9%)] tracking-tight">{analytics.unique_users}</p>
                </div>
                <div className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] p-4">
                  <p className="text-xs text-[hsl(0,0%,45%)] uppercase tracking-wide mb-1">Flagged</p>
                  <p className="text-2xl font-semibold text-[hsl(0,84%,60%)] tracking-tight">{analytics.flagged_count}</p>
                </div>
                <div className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] p-4">
                  <p className="text-xs text-[hsl(0,0%,45%)] uppercase tracking-wide mb-1">Top Keywords</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {Array.isArray(analytics.top_keywords) && analytics.top_keywords.length > 0 ? (
                      analytics.top_keywords.slice(0, 5).map((kw, i) => (
                        <span key={i} className="text-[10px] bg-[hsl(0,0%,94%)] text-[hsl(0,0%,45%)] px-1.5 py-0.5 rounded-full">{kw}</span>
                      ))
                    ) : (
                      <span className="text-xs text-[hsl(0,0%,60%)]">--</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Summary */}
              {summary && (
                <div className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] p-4 mb-4">
                  <p className="text-xs font-medium text-[hsl(0,0%,45%)] uppercase tracking-wide mb-2">Summary</p>
                  <div className="text-sm text-[hsl(0,0%,9%)] leading-relaxed">{renderMarkdown(summary)}</div>
                </div>
              )}
            </>
          )}

          {/* Results Table */}
          {!searching && historyResults.length > 0 && (
            <div className="bg-white rounded-[0.875rem] border border-[hsl(0,0%,90%)] overflow-hidden mb-4">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-[hsl(0,0%,98%)] border-b border-[hsl(0,0%,90%)]">
                      {['timestamp', 'username', 'message', 'room', 'flagged'].map(col => (
                        <th
                          key={col}
                          onClick={() => handleSort(col)}
                          className="px-4 py-2.5 text-left text-xs font-medium text-[hsl(0,0%,45%)] uppercase tracking-wide cursor-pointer hover:text-[hsl(0,0%,9%)] transition-colors select-none"
                        >
                          <span className="flex items-center">
                            {col === 'timestamp' ? 'Timestamp' : col === 'username' ? 'User' : col === 'message' ? 'Message' : col === 'room' ? 'Room' : 'Status'}
                            <SortIcon column={col} />
                          </span>
                        </th>
                      ))}
                      <th className="px-4 py-2.5 text-right text-xs font-medium text-[hsl(0,0%,45%)] uppercase tracking-wide">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedResults.map((row, i) => (
                      <tr key={i} className="border-b border-[hsl(0,0%,94%)] hover:bg-[hsl(0,0%,99%)] transition-colors">
                        <td className="px-4 py-2.5 text-xs text-[hsl(0,0%,45%)] whitespace-nowrap">{formatFullTimestamp(row.timestamp) || row.timestamp}</td>
                        <td className="px-4 py-2.5 text-xs text-[hsl(0,0%,9%)] font-medium">{row.username}</td>
                        <td className="px-4 py-2.5 text-xs text-[hsl(0,0%,9%)] max-w-xs truncate">{row.message}</td>
                        <td className="px-4 py-2.5 text-xs text-[hsl(0,0%,45%)]">{row.room}</td>
                        <td className="px-4 py-2.5">
                          {row.flagged ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[hsl(0,84%,60%)] bg-red-50 px-1.5 py-0.5 rounded-full"><FiFlag className="w-2.5 h-2.5" /> Flagged</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-green-600 bg-green-50 px-1.5 py-0.5 rounded-full"><FiCheck className="w-2.5 h-2.5" /> OK</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => handleFlagToggle(i)} className="p-1 rounded hover:bg-[hsl(0,0%,92%)] text-[hsl(0,0%,45%)] transition-colors" title="Toggle flag">
                              <FiFlag className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => handleDeleteResult(i)} className="p-1 rounded hover:bg-red-100 text-red-500 transition-colors" title="Delete">
                              <FiTrash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Empty State */}
          {!searching && historyResults.length === 0 && analytics.total_messages === 0 && !searchError && (
            <div className="flex flex-col items-center justify-center py-16 text-[hsl(0,0%,60%)]">
              <FiSearch className="w-10 h-10 mb-3" />
              <p className="text-sm mb-1">No results found</p>
              <p className="text-xs">Use the filters above and click "Search History" to find conversations.</p>
            </div>
          )}

          {/* Export Bar */}
          {!searching && historyResults.length > 0 && (
            <div className="flex items-center gap-3">
              <button
                onClick={exportCSV}
                className="flex items-center gap-1.5 px-4 py-2 border border-[hsl(0,0%,85%)] rounded-[0.625rem] text-sm text-[hsl(0,0%,9%)] hover:bg-[hsl(0,0%,96%)] transition-colors"
              >
                <FiDownload className="w-3.5 h-3.5" /> Export CSV
              </button>
              <button
                onClick={exportExcel}
                className="flex items-center gap-1.5 px-4 py-2 border border-[hsl(0,0%,85%)] rounded-[0.625rem] text-sm text-[hsl(0,0%,9%)] hover:bg-[hsl(0,0%,96%)] transition-colors"
              >
                <FiDownload className="w-3.5 h-3.5" /> Export Excel
              </button>
              <span className="text-xs text-[hsl(0,0%,45%)]">{historyResults.length} result{historyResults.length !== 1 ? 's' : ''}</span>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

// ==================== MAIN PAGE COMPONENT ====================

export default function Page() {
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('login')
  const [currentUser, setCurrentUser] = useState<UserType | null>(null)
  const [users, setUsers] = useState<UserType[]>([...HARDCODED_USERS])
  const [rooms, setRooms] = useState<RoomType[]>([...DEFAULT_ROOMS])
  const [messages, setMessages] = useState<Record<string, MessageType[]>>(() => {
    const grouped: Record<string, MessageType[]> = {}
    DEFAULT_MESSAGES.forEach(msg => {
      if (!grouped[msg.roomId]) grouped[msg.roomId] = []
      grouped[msg.roomId].push(msg)
    })
    return grouped
  })
  const [currentRoom, setCurrentRoom] = useState<RoomType | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [agentConfigs, setAgentConfigs] = useState<Record<string, AgentConfig>>({})

  const handleUpdateAgentConfig = useCallback((roomId: string, config: AgentConfig) => {
    setAgentConfigs(prev => ({ ...prev, [roomId]: config }))
  }, [])

  const handleLogin = useCallback((user: UserType) => {
    setCurrentUser(user)
    // Update the user in the users list with their chosen avatar color
    setUsers(prev => prev.map(u => u.username === user.username ? { ...u, avatarColor: user.avatarColor } : u))
    setCurrentScreen('lobby')
  }, [])

  const handleLogout = useCallback(() => {
    setCurrentUser(null)
    setCurrentRoom(null)
    setCurrentScreen('login')
  }, [])

  const handleJoinRoom = useCallback((room: RoomType, code?: string) => {
    if (!currentUser) return
    // Add user to room members if not already there
    setRooms(prev => prev.map(r => {
      if (r.id === room.id && !r.members.includes(currentUser.username)) {
        return { ...r, members: [...r.members, currentUser.username] }
      }
      return r
    }))
    setCurrentRoom(room)
    setCurrentScreen('chatroom')
  }, [currentUser])

  const handleSendMessage = useCallback(async (text: string) => {
    if (!currentUser || !currentRoom) return

    const config = agentConfigs[currentRoom.id] ?? DEFAULT_AGENT_CONFIG

    const userMsg: MessageType = {
      id: generateId(),
      roomId: currentRoom.id,
      username: currentUser.username,
      avatarColor: currentUser.avatarColor,
      text,
      timestamp: new Date().toISOString(),
      isAI: false,
    }

    setMessages(prev => ({
      ...prev,
      [currentRoom.id]: [...(Array.isArray(prev[currentRoom.id]) ? prev[currentRoom.id] : []), userMsg],
    }))

    // If agent is inactive for this room, don't call AI
    if (!config.active) {
      return
    }

    // Build system instruction from config
    const systemParts: string[] = []
    systemParts.push(`You are "${config.agentName}", a ${config.roleInConversation.toLowerCase()} in a chat room.`)
    systemParts.push(`Tone: ${config.toneStyle}. Response length: ${config.responseLength}. Emoji usage: ${config.emojiUsage}.`)
    if (config.language !== 'Auto-detect') systemParts.push(`Respond in ${config.language}.`)
    if (config.systemPrompt) systemParts.push(`Additional instructions: ${config.systemPrompt}`)
    const systemInstruction = systemParts.join(' ')

    const fullMessage = `[System: ${systemInstruction}]\n\nUser message: ${text}`

    // Call AI agent
    setActiveAgentId(CHAT_AGENT_ID)
    try {
      const result = await callAIAgent(fullMessage, CHAT_AGENT_ID, {
        user_id: currentUser.username,
        session_id: currentRoom.id,
      })

      if (result.success) {
        const data = result?.response?.result
        const replyText = data?.message ?? data?.text ?? 'I received your message.'
        const emojiSuggestions = Array.isArray(data?.emoji_suggestions) ? data.emoji_suggestions : []
        const contextSummary = data?.context_summary ?? ''

        const aiMsg: MessageType = {
          id: generateId(),
          roomId: currentRoom.id,
          username: config.agentName,
          avatarColor: '#374151',
          text: replyText + (emojiSuggestions.length > 0 ? '\n\nSuggested responses: ' + emojiSuggestions.join(', ') : '') + (contextSummary ? '\n\n_Context: ' + contextSummary + '_' : ''),
          timestamp: new Date().toISOString(),
          isAI: true,
        }

        setMessages(prev => ({
          ...prev,
          [currentRoom.id]: [...(Array.isArray(prev[currentRoom.id]) ? prev[currentRoom.id] : []), aiMsg],
        }))
      } else {
        const errorMsg: MessageType = {
          id: generateId(),
          roomId: currentRoom.id,
          username: config.agentName,
          avatarColor: '#374151',
          text: 'Sorry, I could not process your message. Please try again.',
          timestamp: new Date().toISOString(),
          isAI: true,
        }
        setMessages(prev => ({
          ...prev,
          [currentRoom.id]: [...(Array.isArray(prev[currentRoom.id]) ? prev[currentRoom.id] : []), errorMsg],
        }))
      }
    } catch (err) {
      const errorMsg: MessageType = {
        id: generateId(),
        roomId: currentRoom.id,
        username: config.agentName,
        avatarColor: '#374151',
        text: 'An error occurred. Please try again.',
        timestamp: new Date().toISOString(),
        isAI: true,
      }
      setMessages(prev => ({
        ...prev,
        [currentRoom.id]: [...(Array.isArray(prev[currentRoom.id]) ? prev[currentRoom.id] : []), errorMsg],
      }))
    } finally {
      setActiveAgentId(null)
    }
  }, [currentUser, currentRoom, agentConfigs])

  const handleCreateRoom = useCallback((roomData: Omit<RoomType, 'id'>) => {
    const newRoom: RoomType = { ...roomData, id: generateId() }
    setRooms(prev => [...prev, newRoom])
  }, [])

  const handleDeleteRoom = useCallback((id: string) => {
    setRooms(prev => prev.filter(r => r.id !== id))
    setMessages(prev => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }, [])

  const handleUpdateRoom = useCallback((id: string, updates: Partial<RoomType>) => {
    setRooms(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r))
  }, [])

  const handleAddUser = useCallback((user: UserType) => {
    setUsers(prev => {
      if (prev.find(u => u.username === user.username)) return prev
      return [...prev, user]
    })
  }, [])

  const handleRemoveMember = useCallback((roomId: string, username: string) => {
    if (!username) return
    setRooms(prev => prev.map(r => r.id === roomId ? { ...r, members: r.members.filter(m => m !== username) } : r))
  }, [])

  const handleNavigate = useCallback((screen: ScreenType) => {
    if (screen === 'lobby') {
      setCurrentRoom(null)
    }
    setCurrentScreen(screen)
  }, [])

  // Get current room's messages safely
  const currentRoomMessages = currentRoom ? (Array.isArray(messages[currentRoom.id]) ? messages[currentRoom.id] : []) : []

  // Get the updated current room from state (to reflect member changes)
  const updatedCurrentRoom = currentRoom ? rooms.find(r => r.id === currentRoom.id) ?? currentRoom : null

  return (
    <ErrorBoundary>
      {currentScreen === 'login' && (
        <LoginScreen onLogin={handleLogin} />
      )}

      {currentScreen === 'lobby' && currentUser && (
        <LobbyScreen
          currentUser={currentUser}
          rooms={rooms}
          messages={messages}
          onJoinRoom={handleJoinRoom}
          onLogout={handleLogout}
          onNavigate={handleNavigate}
        />
      )}

      {currentScreen === 'chatroom' && currentUser && updatedCurrentRoom && (
        <ChatRoomScreen
          currentUser={currentUser}
          room={updatedCurrentRoom}
          messages={currentRoomMessages}
          onSendMessage={handleSendMessage}
          onBack={() => handleNavigate('lobby')}
          activeAgentId={activeAgentId}
          agentConfig={agentConfigs[updatedCurrentRoom.id] ?? DEFAULT_AGENT_CONFIG}
        />
      )}

      {currentScreen === 'admin-rooms' && currentUser && (
        <AdminRoomsScreen
          currentUser={currentUser}
          rooms={rooms}
          users={users}
          onNavigate={handleNavigate}
          onCreateRoom={handleCreateRoom}
          onDeleteRoom={handleDeleteRoom}
          onUpdateRoom={handleUpdateRoom}
          onAddUser={handleAddUser}
          onRemoveMember={handleRemoveMember}
          agentConfigs={agentConfigs}
          onUpdateAgentConfig={handleUpdateAgentConfig}
        />
      )}

      {currentScreen === 'admin-history' && currentUser && (
        <AdminHistoryScreen
          rooms={rooms}
          allMessages={messages}
          onNavigate={handleNavigate}
          activeAgentId={activeAgentId}
          setActiveAgentId={setActiveAgentId}
        />
      )}
    </ErrorBoundary>
  )
}
