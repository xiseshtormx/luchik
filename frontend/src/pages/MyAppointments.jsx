import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import '../styles/my-appointments.css';

const API_BASE = import.meta.env.VITE_API_URL || '/backend';
const CHAT_API = `${API_BASE}/chat-api.php`;

const STICKERS = [
  { id: 'warm-heart', label: 'Тепло', icon: 'fa-heart', color: '#ff7a62' },
  { id: 'sun', label: 'Лучик', icon: 'fa-sun', color: '#ffb84d' },
  { id: 'calm', label: 'Спокойно', icon: 'fa-leaf', color: '#68c98f' },
  { id: 'support', label: 'Поддержка', icon: 'fa-hand-holding-heart', color: '#8f7bea' },
  { id: 'star', label: 'Спасибо', icon: 'fa-star', color: '#ff9f6e' },
  { id: 'wave', label: 'Привет', icon: 'fa-hand-sparkles', color: '#69aee8' },
];

const STATUS_LABELS = {
  pending: 'Ожидает',
  confirmed: 'Подтверждена',
  completed: 'Завершена',
  cancelled: 'Отменена',
};

const WORKSPACE_FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'upcoming', label: 'Ближайшие' },
  { id: 'completed', label: 'История' },
  { id: 'cancelled', label: 'Отменённые' },
];

const prettyBytes = (bytes = 0) => {
  const size = Number(bytes) || 0;
  if (size < 1024) return `${size} Б`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} КБ`;
  return `${(size / (1024 * 1024)).toFixed(1)} МБ`;
};

const parseDate = (value) => {
  if (!value) return null;
  const normalized = String(value).includes('T') ? String(value) : String(value).replace(' ', 'T');
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
};

const makeAppointmentDate = (dateValue, timeValue = '') => {
  if (!dateValue) return null;
  const time = String(timeValue || '00:00:00').slice(0, 8);
  return parseDate(`${dateValue}T${time}`);
};

const formatTime = (value) => {
  const date = parseDate(value);
  if (!date) return '';
  return new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(date);
};

const formatAppointmentTime = (value) => {
  if (!value) return 'Время не выбрано';
  return String(value).slice(0, 5);
};

const formatAppointmentDate = (value) => {
  const date = parseDate(value);
  if (!date) return 'Дата не выбрана';
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    weekday: 'short',
  }).format(date);
};

const formatDateLabel = (value) => {
  const date = parseDate(value);
  if (!date) return '';

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const key = date.toDateString();
  if (key === today.toDateString()) return 'Сегодня';
  if (key === yesterday.toDateString()) return 'Вчера';

  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(date);
};

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Л';
  return parts.slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');
};

const getStatusLabel = (status = '') => STATUS_LABELS[status] || STATUS_LABELS.pending;
const getThreadBucket = (thread) => {
  const status = thread.status || 'pending';
  if (status === 'cancelled') return 'cancelled';
  if (status === 'completed') return 'completed';

  const appointmentDate = makeAppointmentDate(thread.appointmentDate, thread.appointmentTime);
  if (!appointmentDate) return 'upcoming';
  return appointmentDate.getTime() >= new Date().setHours(0, 0, 0, 0) ? 'upcoming' : 'completed';
};

const normalizeMessage = (message) => ({
  id: String(message.id),
  senderId: Number(message.sender_user_id || message.senderId || 0),
  type: message.message_type || message.type || 'text',
  body: message.body || '',
  stickerKey: message.sticker_key || message.stickerKey || '',
  fileUrl: message.file_url || message.fileUrl || '',
  fileName: message.file_name || message.fileName || '',
  fileMime: message.file_mime || message.fileMime || '',
  fileSize: Number(message.file_size || message.fileSize || 0),
  createdAt: message.created_at || message.createdAt || '',
});

const normalizeThread = (thread) => ({
  id: String(thread.id),
  appointmentId: thread.appointment_id ? String(thread.appointment_id) : '',
  clientUserId: Number(thread.client_user_id || 0),
  specialistUserId: Number(thread.specialist_user_id || 0),
  specialistId: thread.specialist_id ? Number(thread.specialist_id) : null,
  title: thread.title || thread.specialist_name || thread.client_name || 'Диалог',
  subtitle: thread.subtitle || thread.specialization || thread.status_label || 'Консультация',
  avatar: thread.avatar || thread.specialist_avatar || thread.client_avatar || '',
  companionEmail: thread.companion_email || '',
  companionRole: thread.companion_role || '',
  serviceName: thread.service_name || 'Индивидуальная консультация',
  price: Number(thread.price || thread.price_per_hour || 0),
  status: thread.status || thread.appointment_status || 'pending',
  statusLabel: thread.status_label || getStatusLabel(thread.status || thread.appointment_status || 'pending'),
  appointmentDate: thread.appointment_date || '',
  appointmentTime: thread.appointment_time || '',
  appointmentNotes: thread.appointment_notes || thread.notes || '',
  createdAt: thread.created_at || '',
  lastMessage: thread.last_message || 'Диалог готов к общению',
  lastMessageAt: thread.last_message_at || thread.created_at || '',
  unreadCount: Number(thread.unread_count || 0),
});

function Avatar({ src, name, size = 'normal' }) {
  return (
    <span className={`workspace-avatar workspace-avatar-${size}`}>
      {src ? <img src={src} alt="" /> : <span>{getInitials(name)}</span>}
    </span>
  );
}

function StickerBubble({ stickerKey }) {
  const sticker = STICKERS.find((item) => item.id === stickerKey) || STICKERS[0];

  return (
    <span className="chat-sticker" style={{ '--sticker-color': sticker.color }}>
      <i className={`fas ${sticker.icon}`} aria-hidden="true" />
      <span>{sticker.label}</span>
    </span>
  );
}

const MessageBubble = memo(function MessageBubble({ message, isOwn, reduceMotion = false }) {
  const isImage = message.type === 'file' && message.fileMime?.startsWith('image/');

  return (
    <motion.article
      className={`message-row ${isOwn ? 'is-own' : 'is-companion'}`}
      initial={reduceMotion ? false : { opacity: 0, y: 8, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className={`message-bubble message-${message.type}`}>
        {message.type === 'sticker' && <StickerBubble stickerKey={message.stickerKey} />}

        {message.type === 'file' && (
          isImage ? (
            <a className="chat-image-file" href={message.fileUrl} target="_blank" rel="noreferrer">
              <img src={message.fileUrl} alt={message.fileName || 'Изображение'} />
              <span>{message.fileName || 'Изображение'}</span>
            </a>
          ) : (
            <a className="chat-file-card" href={message.fileUrl} target="_blank" rel="noreferrer">
              <span className="chat-file-icon"><i className="fas fa-paperclip" aria-hidden="true" /></span>
              <span>
                <strong>{message.fileName || 'Файл'}</strong>
                <small>{prettyBytes(message.fileSize)}</small>
              </span>
            </a>
          )
        )}

        {message.type === 'text' && <p>{message.body}</p>}

        <time>{formatTime(message.createdAt)}</time>
      </div>
    </motion.article>
  );
});

const ThreadListItem = memo(function ThreadListItem({ thread, active, onSelect }) {
  const time = thread.appointmentTime ? formatAppointmentTime(thread.appointmentTime) : formatTime(thread.lastMessageAt);

  return (
    <button
      type="button"
      className={`workspace-thread ${active ? 'is-active' : ''}`}
      onClick={onSelect}
    >
      <Avatar src={thread.avatar} name={thread.title} />
      <span className="workspace-thread-main">
        <span className="workspace-thread-topline">
          <strong>{thread.title}</strong>
          <time>{time}</time>
        </span>
        <span className="workspace-thread-service">{thread.serviceName || thread.subtitle}</span>
        <span className="workspace-thread-preview">{thread.lastMessage}</span>
      </span>
      <span className="workspace-thread-side">
        <span className={`workspace-status is-${thread.status}`}>{thread.statusLabel}</span>
        {thread.unreadCount > 0 && <b>{thread.unreadCount}</b>}
      </span>
    </button>
  );
});


function MyAppointments({ setPage, setSelectedSpecialistId }) {
  const [user, setUser] = useState(null);
  const [threads, setThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState('');
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [showStickers, setShowStickers] = useState(false);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);
  const [threadQuery, setThreadQuery] = useState('');
  const [filter, setFilter] = useState('all');

  const fileInputRef = useRef(null);
  const composerTextareaRef = useRef(null);
  const messagesViewportRef = useRef(null);
  const messagesEndRef = useRef(null);
  const [hasNewMessages, setHasNewMessages] = useState(false);

  const visibleThreads = useMemo(() => {
    const query = threadQuery.trim().toLowerCase();

    return threads.filter((thread) => {
      const bucket = getThreadBucket(thread);
      const filterMatch = filter === 'all' || filter === bucket;
      const searchMatch = !query || `${thread.title} ${thread.subtitle} ${thread.serviceName} ${thread.lastMessage}`.toLowerCase().includes(query);
      return filterMatch && searchMatch;
    });
  }, [filter, threadQuery, threads]);

  const activeThread = useMemo(
    () => threads.find((thread) => thread.id === activeThreadId) || threads[0] || null,
    [activeThreadId, threads]
  );

  const stats = useMemo(() => {
    const upcoming = threads.filter((thread) => getThreadBucket(thread) === 'upcoming').length;
    const unread = threads.reduce((sum, thread) => sum + Number(thread.unreadCount || 0), 0);
    return { total: threads.length, upcoming, unread };
  }, [threads]);

  const groupedMessages = useMemo(() => {
    const groups = [];
    messages.forEach((message) => {
      const label = formatDateLabel(message.createdAt);
      const lastGroup = groups[groups.length - 1];
      if (lastGroup?.label === label) lastGroup.items.push(message);
      else groups.push({ label, items: [message] });
    });
    return groups;
  }, [messages]);

  const canOpenSpecialistProfile = Boolean(user?.role !== 'specialist' && activeThread?.specialistId);

  const openActiveSpecialistProfile = useCallback(() => {
    if (!canOpenSpecialistProfile) return;

    localStorage.setItem('luchik:selected-specialist-id', String(activeThread.specialistId));
    setSelectedSpecialistId?.(activeThread.specialistId);
    setPage('specialist-profile');
  }, [activeThread, canOpenSpecialistProfile, setPage, setSelectedSpecialistId]);

  const isMessagesNearBottom = useCallback(() => {
    const viewport = messagesViewportRef.current;
    if (!viewport) return true;

    const distance = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
    return distance < 140;
  }, []);

  const scrollMessagesToBottom = useCallback((behavior = 'smooth') => {
    window.requestAnimationFrame(() => {
      const viewport = messagesViewportRef.current;
      if (viewport) {
        viewport.scrollTo({ top: viewport.scrollHeight, behavior });
      } else {
        messagesEndRef.current?.scrollIntoView({ behavior, block: 'end' });
      }
      setHasNewMessages(false);
    });
  }, []);

  const resizeComposerTextarea = useCallback(() => {
    const textarea = composerTextareaRef.current;
    if (!textarea) return;

    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 132)}px`;
  }, []);

  useEffect(() => {
    resizeComposerTextarea();
  }, [messageText, resizeComposerTextarea]);

  const handleMessageTextChange = useCallback((event) => {
    setMessageText(event.target.value);
    window.requestAnimationFrame(resizeComposerTextarea);
  }, [resizeComposerTextarea]);

  const loadThreads = useCallback(async (currentUser) => {
    if (!currentUser?.id) return;

    setLoading(true);
    setError('');

    try {
      const params = new URLSearchParams({
        action: 'threads',
        user_id: currentUser.id,
        role: currentUser.role || 'client',
        email: currentUser.email || '',
      });

      const response = await fetch(`${CHAT_API}?${params.toString()}`, { credentials: 'include' });
      const data = await response.json();

      if (!data.success) {
        setError(data.message || 'Не удалось загрузить записи. Попробуйте позже.');
        setThreads([]);
        return;
      }

      const nextThreads = (data.threads || []).map(normalizeThread);
      setThreads(nextThreads);
      setActiveThreadId((current) => (
        nextThreads.some((thread) => thread.id === current) ? current : nextThreads[0]?.id || ''
      ));
    } catch (requestError) {
      console.error(requestError);
      setError('Не удалось связаться с сервисом. Проверьте, что backend запущен.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (threadId, options = {}) => {
    if (!threadId || !user?.id) return;

    const { silent = false, forceScroll = false } = options;
    const wasNearBottom = isMessagesNearBottom();

    if (!silent) setMessagesLoading(true);

    try {
      const params = new URLSearchParams({
        action: 'messages',
        thread_id: threadId,
        user_id: user.id,
      });

      const response = await fetch(`${CHAT_API}?${params.toString()}`, { credentials: 'include' });
      const data = await response.json();

      if (!data.success) {
        if (!silent) setError(data.message || 'Не удалось загрузить переписку.');
        return;
      }

      const nextMessages = (data.messages || []).map(normalizeMessage);

      setMessages((previousMessages) => {
        const previousLastId = previousMessages[previousMessages.length - 1]?.id || '';
        const nextLastId = nextMessages[nextMessages.length - 1]?.id || '';
        const receivedNewMessage = Boolean(previousLastId && nextLastId && previousLastId !== nextLastId);

        if (forceScroll || wasNearBottom || !silent) {
          scrollMessagesToBottom(forceScroll ? 'auto' : 'smooth');
        } else if (receivedNewMessage) {
          setHasNewMessages(true);
        }

        return nextMessages;
      });
    } catch (requestError) {
      console.error(requestError);
      if (!silent) setError('Не удалось обновить переписку.');
    } finally {
      setMessagesLoading(false);
    }
  }, [isMessagesNearBottom, scrollMessagesToBottom, user]);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const isAuth = localStorage.getItem('isAuthenticated');

    if (!storedUser || isAuth !== 'true') {
      setPage('auth');
      return;
    }

    try {
      const parsedUser = JSON.parse(storedUser);
      setUser(parsedUser);
      loadThreads(parsedUser);
    } catch (parseError) {
      console.error(parseError);
      localStorage.removeItem('user');
      localStorage.removeItem('isAuthenticated');
      setPage('auth');
    }
  }, [loadThreads, setPage]);

  useEffect(() => {
    if (!activeThread?.id || !user?.id) return undefined;

    setMessages([]);
    setHasNewMessages(false);
    loadMessages(activeThread.id, { forceScroll: true });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      loadMessages(activeThread.id, { silent: true });
    }, 4200);

    return () => window.clearInterval(intervalId);
  }, [activeThread?.id, loadMessages, user?.id]);

  const selectThread = (threadId) => {
    if (threadId !== activeThreadId) {
      setMessages([]);
      setHasNewMessages(false);
    }
    setActiveThreadId(threadId);
    setShowStickers(false);
    setMobileDetailsOpen(true);
  };

  const sendTextMessage = async (event) => {
    event?.preventDefault();

    const body = messageText.trim();
    if (!body || !activeThread?.id || !user?.id || sending) return;

    setSending(true);
    setError('');

    try {
      const response = await fetch(`${CHAT_API}?action=send`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.id,
          thread_id: activeThread.id,
          message_type: 'text',
          body,
        }),
      });

      const data = await response.json();
      if (!data.success) {
        setError(data.message || 'Не удалось отправить сообщение.');
        return;
      }

      setMessageText('');
      window.requestAnimationFrame(resizeComposerTextarea);
      await loadMessages(activeThread.id, { silent: true, forceScroll: true });
      await loadThreads(user);
    } catch (requestError) {
      console.error(requestError);
      setError('Не удалось отправить сообщение. Попробуйте ещё раз.');
    } finally {
      setSending(false);
    }
  };

  const sendSticker = async (sticker) => {
    if (!activeThread?.id || !user?.id || sending) return;

    setSending(true);
    setShowStickers(false);
    setError('');

    try {
      const response = await fetch(`${CHAT_API}?action=send`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.id,
          thread_id: activeThread.id,
          message_type: 'sticker',
          sticker_key: sticker.id,
          body: sticker.label,
        }),
      });

      const data = await response.json();
      if (!data.success) {
        setError(data.message || 'Не удалось отправить стикер.');
        return;
      }

      await loadMessages(activeThread.id, { silent: true, forceScroll: true });
      await loadThreads(user);
    } catch (requestError) {
      console.error(requestError);
      setError('Не удалось отправить стикер.');
    } finally {
      setSending(false);
    }
  };

  const uploadFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file || !activeThread?.id || !user?.id || sending) return;

    if (file.size > 8 * 1024 * 1024) {
      setError('Файл должен быть не больше 8 МБ.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('user_id', user.id);
    formData.append('thread_id', activeThread.id);

    setSending(true);
    setError('');

    try {
      const response = await fetch(`${CHAT_API}?action=upload`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      const data = await response.json();
      if (!data.success) {
        setError(data.message || 'Не удалось прикрепить файл.');
        return;
      }

      await loadMessages(activeThread.id, { silent: true, forceScroll: true });
      await loadThreads(user);
    } catch (requestError) {
      console.error(requestError);
      setError('Не удалось прикрепить файл. Попробуйте позже.');
    } finally {
      setSending(false);
    }
  };

  const heading = user?.role === 'specialist' ? 'Клиенты' : 'Записи';
  const emptyLabel = user?.role === 'specialist' ? 'Клиентов пока нет' : 'Записей пока нет';

  return (
    <main className="appointments-page">
      <div className="appointments-bg" aria-hidden="true">
        <span className="appointments-orb appointments-orb-one" />
        <span className="appointments-orb appointments-orb-two" />
      </div>

      <section className="workspace-shell" aria-label="Рабочее пространство записей">
        <aside className={`workspace-sidebar ${mobileDetailsOpen ? 'is-hidden-mobile' : ''}`}>
          <header className="workspace-sidebar-head">
            <span className="workspace-kicker"><i className="fas fa-calendar-check" aria-hidden="true" /> Мои записи</span>
            <h1>{heading}</h1>
            <p>
              Консультации, статусы и переписка — без лишних окон.
            </p>
          </header>

          {user?.role !== 'specialist' && (
            <button type="button" className="workspace-new-appointment" onClick={() => setPage('specialists')}>
              <span><i className="fas fa-plus" aria-hidden="true" /></span>
              <strong>Новая запись</strong>
              <small>Выбрать специалиста</small>
            </button>
          )}

          <div className="workspace-stats" aria-label="Сводка по записям">
            <span><strong>{stats.total}</strong> всего</span>
            <span><strong>{stats.upcoming}</strong> ближайших</span>
            <span><strong>{stats.unread}</strong> новых</span>
          </div>

          <label className="workspace-search">
            <i className="fas fa-search" aria-hidden="true" />
            <input
              value={threadQuery}
              onChange={(event) => setThreadQuery(event.target.value)}
              placeholder={user?.role === 'specialist' ? 'Поиск по клиентам' : 'Поиск по специалистам'}
              aria-label="Поиск по записям"
            />
          </label>

          <nav className="workspace-filters" aria-label="Фильтр записей">
            {WORKSPACE_FILTERS.map((item) => (
              <button
                type="button"
                key={item.id}
                className={filter === item.id ? 'is-active' : ''}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {error && <div className="appointments-error"><i className="fas fa-circle-exclamation" /> {error}</div>}

          <div className="workspace-thread-list" aria-label="Список записей">
            {loading ? (
              Array.from({ length: 5 }).map((_, index) => <span className="thread-skeleton" key={index} />)
            ) : visibleThreads.length ? (
              visibleThreads.map((thread) => (
                <ThreadListItem
                  key={thread.id}
                  thread={thread}
                  active={activeThread?.id === thread.id}
                  onSelect={() => selectThread(thread.id)}
                />
              ))
            ) : (
              <div className="workspace-empty">
                <i className="fas fa-calendar-plus" aria-hidden="true" />
                <h2>{threadQuery ? 'Ничего не найдено' : emptyLabel}</h2>
                <p>{threadQuery ? 'Измените запрос или сбросьте фильтры.' : 'Когда появится запись, она откроется здесь вместе с перепиской.'}</p>
                {!threadQuery && user?.role !== 'specialist' && (
                  <button type="button" onClick={() => setPage('specialists')}>Выбрать специалиста</button>
                )}
              </div>
            )}
          </div>
        </aside>

        <section className={`workspace-main ${mobileDetailsOpen ? 'is-open-mobile' : ''}`}>
          {activeThread ? (
            <>
              <div className="workspace-chat">
                <header className="workspace-chat-header">
                  <button type="button" className="workspace-back" onClick={() => setMobileDetailsOpen(false)} aria-label="Вернуться к списку записей">
                    <i className="fas fa-chevron-left" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={`workspace-companion-link ${canOpenSpecialistProfile ? 'is-clickable' : ''}`}
                    onClick={openActiveSpecialistProfile}
                    disabled={!canOpenSpecialistProfile}
                    title={canOpenSpecialistProfile ? 'Открыть профиль психолога' : undefined}
                    aria-label={canOpenSpecialistProfile ? 'Открыть профиль психолога' : undefined}
                  >
                    <Avatar src={activeThread.avatar} name={activeThread.title} size="large" />
                    <span className="workspace-chat-title">
                      <strong>{activeThread.title}</strong>
                      <p>{activeThread.serviceName} · {activeThread.statusLabel}</p>
                    </span>
                  </button>
                  <button type="button" className="workspace-refresh" onClick={() => loadMessages(activeThread.id, { silent: true })} title="Обновить переписку" aria-label="Обновить переписку">
                    <i className="fas fa-rotate" aria-hidden="true" />
                  </button>
                </header>

                <div className="workspace-context">
                  <span><i className="fas fa-shield-heart" aria-hidden="true" /> Переписка относится к выбранной консультации</span>
                  <strong><i className="fas fa-clock" aria-hidden="true" /> {formatAppointmentDate(activeThread.appointmentDate)} · {formatAppointmentTime(activeThread.appointmentTime)}</strong>
                </div>

                <div
                  ref={messagesViewportRef}
                  className="chat-messages"
                  aria-live="polite"
                  onScroll={() => {
                    if (isMessagesNearBottom()) setHasNewMessages(false);
                  }}
                >
                  {messagesLoading && <span className="messages-loading">Загружаем переписку...</span>}

                  <AnimatePresence initial={false}>
                    {groupedMessages.map((group) => (
                      <div className="message-date-group" key={group.label}>
                        {group.label && <span className="message-date-label">{group.label}</span>}
                        {group.items.map((message) => (
                          <MessageBubble key={message.id} message={message} isOwn={message.senderId === Number(user?.id)} />
                        ))}
                      </div>
                    ))}
                  </AnimatePresence>

                  {!messagesLoading && !messages.length && (
                    <div className="messages-empty">
                      <i className="fas fa-comment-dots" aria-hidden="true" />
                      <h2>Переписка пока пустая</h2>
                      <p>Можно задать вопрос, уточнить детали или подготовить тему к консультации.</p>
                    </div>
                  )}

                  {hasNewMessages && (
                    <button type="button" className="new-messages-jump" onClick={() => scrollMessagesToBottom()}>
                      Новые сообщения
                      <i className="fas fa-arrow-down" aria-hidden="true" />
                    </button>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                <footer className="chat-composer">
                  {showStickers && (
                    <div className="sticker-picker" role="menu" aria-label="Стикеры">
                      {STICKERS.map((sticker) => (
                        <button
                          type="button"
                          key={sticker.id}
                          style={{ '--sticker-color': sticker.color }}
                          onClick={() => sendSticker(sticker)}
                        >
                          <i className={`fas ${sticker.icon}`} aria-hidden="true" />
                          <span>{sticker.label}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <form className="chat-composer-form" onSubmit={sendTextMessage}>
                    <button type="button" className="composer-icon-btn" onClick={() => setShowStickers((value) => !value)} aria-label="Открыть стикеры">
                      <i className="fas fa-face-smile" aria-hidden="true" />
                    </button>
                    <button type="button" className="composer-icon-btn" onClick={() => fileInputRef.current?.click()} aria-label="Прикрепить файл">
                      <i className="fas fa-paperclip" aria-hidden="true" />
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="composer-file-input"
                      onChange={uploadFile}
                      accept="image/*,.pdf,.txt,.rtf,.doc,.docx"
                    />
                    <label className="composer-input-shell">
                      <span className="sr-only">Сообщение</span>
                      <textarea
                        ref={composerTextareaRef}
                        value={messageText}
                        rows={1}
                        placeholder="Напишите сообщение"
                        onChange={handleMessageTextChange}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' && !event.shiftKey) {
                            event.preventDefault();
                            sendTextMessage(event);
                          }
                        }}
                      />
                    </label>
                    <button type="submit" className="composer-send" disabled={sending || !messageText.trim()} aria-label="Отправить сообщение">
                      <i className={sending ? 'fas fa-spinner fa-spin' : 'fas fa-paper-plane'} aria-hidden="true" />
                    </button>
                  </form>
                </footer>
              </div>

            </>
          ) : (
            <div className="workspace-placeholder">
              <i className="fas fa-comments" aria-hidden="true" />
              <h2>Выберите запись</h2>
              <p>Откроется переписка по выбранной консультации.</p>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}

export default MyAppointments;
