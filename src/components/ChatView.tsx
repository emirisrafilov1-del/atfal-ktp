import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Trash2,
  Megaphone,
  MessagesSquare,
  UserCheck,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react';
import { formatChatDate, formatChatTime } from '../lib/dates';
import { SCHOOL_BRAND } from '../lib/brand';
import { subscribeMessages, sendChatMessage, deleteChatMessage } from '../lib/firestoreService';
import type {
  ChatChannel,
  ChatMessage,
  ClassMember,
  ClassRoom,
  Student,
  UserRole,
} from '../types';

interface ChatViewProps {
  classRoom: ClassRoom;
  uid: string;
  isAnonymous: boolean;
  displayName: string;
  role: UserRole;
  isClassOwner: boolean;
  students: Student[];
  members: ClassMember[];
  initialChannel?: ChatChannel;
  initialDirectThreadId?: string | null;
  onGoToAiAnnouncement: () => void;
}

export function ChatView({
  classRoom,
  uid,
  isAnonymous,
  displayName,
  role,
  isClassOwner,
  students,
  members,
  initialChannel = 'announcements',
  initialDirectThreadId = null,
  onGoToAiAnnouncement,
}: ChatViewProps) {
  const [channel, setChannel] = useState<ChatChannel>(initialChannel);
  const [directThreadId, setDirectThreadId] = useState<string>(
    initialDirectThreadId ?? students[0]?.id ?? uid,
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatError, setChatError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialDirectThreadId) {
      setChannel('direct');
      setDirectThreadId(initialDirectThreadId);
    }
  }, [initialDirectThreadId]);

  useEffect(() => {
    setLoading(true);
    setChatError('');
    const effectiveThread = channel === 'direct' ? (isClassOwner ? directThreadId : uid) : null;
    const unsubscribe = subscribeMessages(
      classRoom.id,
      channel,
      effectiveThread,
      isClassOwner,
      (items) => {
        setMessages(items);
        setLoading(false);
      },
      (err) => {
        setChatError(err.message || 'Не удалось загрузить сообщения чата.');
        setLoading(false);
      },
    );
    return unsubscribe;
  }, [classRoom.id, channel, directThreadId, isClassOwner, uid]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, channel]);

  const directThreads = [
    ...students.map((s) => ({
      id: s.id,
      name: s.name,
      sub: 'Ученик из журнала',
    })),
    ...members
      .filter((m) => m.role === 'student' && !students.some((s) => s.linkedUid === m.userId))
      .map((m) => ({
        id: m.userId,
        name: m.displayName,
        sub: 'Онлайн-участник',
      })),
  ];

  const displayedMessages =
    channel === 'direct'
      ? messages.filter((m) =>
          isClassOwner ? m.threadId === directThreadId : m.threadId === uid,
        )
      : messages;

  const canPost =
    channel === 'announcements' ? role === 'teacher' && isClassOwner : true;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !canPost) return;
    setSending(true);
    setChatError('');
    try {
      const threadId =
        channel === 'direct' ? (isClassOwner ? directThreadId : uid) : 'all';
      await sendChatMessage(classRoom.id, {
        channel,
        threadId,
        senderName: displayName || (role === 'teacher' ? 'Учитель' : 'Ученик'),
        senderRole: role,
        text: text.trim(),
      });
      setText('');
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Ошибка отправки сообщения.');
    } finally {
      setSending(false);
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(classRoom.joinCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore
    }
  };

  const activeThreadName =
    directThreads.find((t) => t.id === directThreadId)?.name ?? 'Ученик';

  return (
    <div className="max-w-6xl mx-auto flex flex-col h-[calc(100vh-140px)] min-h-[540px] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Общение класса
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] mt-1">
            <span className="inline-flex items-center gap-1.5 text-[#15803D] font-medium">
              <span className="w-2 h-2 rounded-full bg-[#15803D]" aria-hidden="true" />
              Чат в реальном времени (Firestore)
            </span>
            <span aria-hidden="true">·</span>
            <span>{isAnonymous ? 'Анонимная сессия Firebase' : 'Вход через Google'}</span>
            <span aria-hidden="true">·</span>
            <button
              onClick={copyCode}
              className="inline-flex items-center gap-1 font-mono text-[#0F172A] hover:text-[#467A27]"
              title="Скопировать код для приглашения учеников"
            >
              Код: {classRoom.joinCode}
              {copiedCode ? (
                <Check className="w-3 h-3 text-[#15803D]" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
            <span aria-hidden="true">·</span>
            <a
              href={SCHOOL_BRAND.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#467A27] hover:underline font-medium"
            >
              Telegram: {SCHOOL_BRAND.telegramHandle}
            </a>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center p-1 bg-[#E2E8F0]/60 rounded-lg">
            <button
              onClick={() => setChannel('announcements')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                channel === 'announcements'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              Объявления
            </button>
            <button
              onClick={() => setChannel('general')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                channel === 'general'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <MessagesSquare className="w-3.5 h-3.5" />
              Общий чат
            </button>
            <button
              onClick={() => setChannel('direct')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                channel === 'direct'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Личные
            </button>
          </div>

          {channel === 'announcements' && role === 'teacher' && (
            <button
              onClick={onGoToAiAnnouncement}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#467A27] bg-[#F2F8EC] hover:bg-[#E4F0D8] rounded-lg whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Текст с ИИ
            </button>
          )}
        </div>
      </div>

      {/* Main Chat Container */}
      <div className="flex-1 bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex min-h-0">
        {channel === 'direct' && isClassOwner && (
          <aside className="w-56 border-r border-[#E2E8F0] bg-[#F8FAFC] flex flex-col shrink-0 hidden sm:flex">
            <div className="px-4 py-3 border-b border-[#E2E8F0] text-xs font-semibold text-[#475569]">
              Диалоги с учениками
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F9]">
              {directThreads.length === 0 ? (
                <div className="p-4 text-xs text-[#64748B]">
                  Добавьте учеников в класс, чтобы открыть личные переписки.
                </div>
              ) : (
                directThreads.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setDirectThreadId(t.id)}
                    className={`w-full text-left px-4 py-3 transition-colors ${
                      directThreadId === t.id
                        ? 'bg-white text-[#467A27] font-semibold'
                        : 'text-[#0F172A] hover:bg-white/70'
                    }`}
                  >
                    <div className="text-sm truncate">{t.name}</div>
                    <div className="text-[11px] font-normal text-[#64748B] truncate">{t.sub}</div>
                  </button>
                ))
              )}
            </div>
          </aside>
        )}

        <div className="flex-1 flex flex-col min-w-0">
          {/* Channel Subheader */}
          <div className="px-5 py-3 border-b border-[#E2E8F0] bg-white flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#0F172A] truncate">
                {channel === 'announcements'
                  ? `Объявления · ${classRoom.name}`
                  : channel === 'general'
                    ? `Общий чат · ${classRoom.name}`
                    : isClassOwner
                      ? `Личная переписка · ${activeThreadName}`
                      : `Личный чат с учителем · ${classRoom.name}`}
              </div>
              <div className="text-xs text-[#64748B]">
                {channel === 'announcements'
                  ? 'Важные новости и напоминания публикует устаза (учитель)'
                  : channel === 'general'
                    ? 'Вопросы по урокам Zoom, конспектам и домашним заданиям'
                    : 'Сообщения видны только устазе (учителю) и этому ученику'}
              </div>
            </div>

            {channel === 'direct' && isClassOwner && directThreads.length > 0 && (
              <select
                value={directThreadId}
                onChange={(e) => setDirectThreadId(e.target.value)}
                className="sm:hidden rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white max-w-[160px]"
              >
                {directThreads.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8FAFC]/60">
            {loading ? (
              <div className="text-sm text-[#64748B] text-center py-8">
                Подключение к каналу...
              </div>
            ) : displayedMessages.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-sm font-medium text-[#0F172A] mb-1">Сообщений пока нет</p>
                <p className="text-xs text-[#64748B]">
                  {canPost
                    ? 'Напишите первое сообщение ниже — оно появится мгновенно у всех участников.'
                    : 'Здесь появятся объявления устазы.'}
                </p>
              </div>
            ) : (
              displayedMessages.map((msg) => {
                const isMine = msg.senderId === uid;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-2 text-[11px] text-[#64748B] mb-1 px-1">
                      <span className="font-medium text-[#475569]">{msg.senderName}</span>
                      <span>·</span>
                      <span>{msg.senderRole === 'teacher' ? 'Учитель' : 'Ученик'}</span>
                      <span>·</span>
                      <span className="tabular-nums">
                        {formatChatDate(msg.createdAt)} {formatChatTime(msg.createdAt)}
                      </span>
                    </div>
                    <div
                      className={`group relative max-w-[85%] sm:max-w-[70%] rounded-xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line border ${
                        isMine
                          ? 'bg-[#467A27] text-white border-[#467A27]'
                          : 'bg-white text-[#0F172A] border-[#E2E8F0]'
                      }`}
                    >
                      {msg.text}
                      {(isMine || isClassOwner) && (
                        <button
                          onClick={() => deleteChatMessage(classRoom.id, msg.id)}
                          className={`opacity-0 group-hover:opacity-100 transition-opacity absolute -top-2 -right-2 p-1 rounded-full bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#B91C1C] shadow-sm`}
                          title="Удалить сообщение"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {chatError && (
            <div className="px-5 py-2 bg-[#FEF2F2] border-t border-[#FECACA] text-xs text-[#B91C1C]">
              {chatError}
            </div>
          )}

          {/* Composer */}
          {canPost ? (
            <form
              onSubmit={handleSend}
              className="p-4 border-t border-[#E2E8F0] bg-white flex items-end gap-2.5"
            >
              <textarea
                rows={1}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend(e);
                  }
                }}
                maxLength={2000}
                placeholder={
                  channel === 'announcements'
                    ? 'Текст объявления для всего класса...'
                    : 'Напишите сообщение... (Enter — отправить)'
                }
                className="flex-1 resize-none rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm focus:border-[#467A27] focus:outline-none max-h-32"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#467A27] hover:bg-[#38631E] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                Отправить
              </button>
            </form>
          ) : (
            <div className="px-5 py-3 border-t border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
              В канале объявлений сообщения публикует только учитель. Задать вопрос можно во вкладке «Общий чат» или «Личные».
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
