import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  Ban,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileText,
  HeartHandshake,
  Home,
  LayoutDashboard,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  TrendingUp,
  UserCheck,
  Users,
  XCircle
} from 'lucide-react';
import '../styles/admin.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/backend';

const defaultStats = {
  users: 0,
  allUsers: 0,
  blockedUsers: 0,
  activeNotes: 0,
  totalNotes: 0,
  appointments: 0,
  upcomingAppointments: 0,
  pendingAppointments: 0,
  specialists: 0,
  activeSpecialists: 0,
  pendingSpecialists: 0,
  pendingReviews: 0,
  approvedReviews: 0,
  openReports: 0,
  platformHealth: 'Стабильно',
  topMood: 'Нет данных'
};

const sectionVariants = {
  initial: { opacity: 0, y: 18, filter: 'blur(8px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -10, filter: 'blur(6px)' }
};

const statusLabels = {
  pending: 'Ожидает',
  confirmed: 'Подтверждена',
  completed: 'Завершена',
  cancelled: 'Отменена',
  approved: 'Опубликован',
  rejected: 'Отклонён',
  new: 'Новое',
  in_progress: 'В работе',
  resolved: 'Решено'
};

const moodLabels = {
  great: 'Светлое',
  good: 'Спокойное',
  normal: 'Ровное',
  sad: 'Грустное',
  anxious: 'Тревожное',
  tired: 'Усталость'
};

function getStoredAdminId() {
  try {
    const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
    return storedUser?.id ? String(storedUser.id) : '';
  } catch {
    return '';
  }
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' });
}

function formatAppointmentDate(value) {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });
}

function formatAppointmentTime(value) {
  if (!value) return '—';
  return String(value).slice(0, 5);
}

function formatMoney(value) {
  const amount = Number(value || 0);
  if (!amount) return '—';
  return `${amount.toLocaleString('ru-RU')} ₽`;
}

function getInitials(name = '') {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (parts.length === 0) return 'Л';
  return parts.map((part) => part[0]?.toUpperCase()).join('');
}

function getAppointmentTimestamp(appointment) {
  const rawDate = appointment?.appointment_date || '';
  const rawTime = appointment?.appointment_time || '00:00:00';
  const date = new Date(`${rawDate}T${String(rawTime).slice(0, 8)}`);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function getAppointmentGroup(appointment) {
  const status = appointment?.status || 'pending';
  const timestamp = getAppointmentTimestamp(appointment);
  const isFuture = timestamp >= Date.now() - 60 * 1000;

  if ((status === 'pending' || status === 'confirmed') && isFuture) return 0;
  if (status === 'pending') return 1;
  if (status === 'confirmed') return 2;
  if (status === 'completed') return 3;
  if (status === 'cancelled') return 4;
  return 5;
}

function sortAppointmentsByWorkDate(a, b) {
  const groupDiff = getAppointmentGroup(a) - getAppointmentGroup(b);
  if (groupDiff !== 0) return groupDiff;

  const aTime = getAppointmentTimestamp(a);
  const bTime = getAppointmentTimestamp(b);

  if (getAppointmentGroup(a) === 0) {
    return aTime - bTime;
  }

  return bTime - aTime;
}

function dedupeAppointments(appointments) {
  const map = new Map();

  appointments.forEach((appointment) => {
    if (!appointment?.id) return;
    map.set(String(appointment.id), appointment);
  });

  return Array.from(map.values()).sort(sortAppointmentsByWorkDate);
}

function normalizeStatus(status) {
  return statusLabels[status] || status || '—';
}

function AdminPanel({ setPage }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [adminUser, setAdminUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [data, setData] = useState({
    stats: defaultStats,
    users: [],
    specialists: [],
    appointments: [],
    reviews: [],
    reports: [],
    moodAnalytics: [],
    activity: []
  });

  const apiRequest = useCallback(async (action, options = {}) => {
    const response = await fetch(`${API_BASE_URL}/admin-api.php?action=${action}`, {
      method: options.method || 'GET',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Luchik-Admin-Id': getStoredAdminId(),
        ...(options.headers || {})
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    });

    const payload = await response.json();

    if (!payload.success) {
      throw new Error(payload.message || 'Не удалось выполнить действие');
    }

    return payload;
  }, []);

  const loadData = useCallback(async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const [stats, users, specialists, appointments, reviews, reports, moodAnalytics, activity] = await Promise.all([
        apiRequest('get_stats'),
        apiRequest('get_users'),
        apiRequest('get_specialists'),
        apiRequest('get_appointments'),
        apiRequest('get_reviews'),
        apiRequest('get_reports'),
        apiRequest('get_mood_analytics'),
        apiRequest('get_activity')
      ]);

      setData({
        stats: { ...defaultStats, ...(stats.stats || {}) },
        users: users.users || [],
        specialists: specialists.specialists || [],
        appointments: appointments.appointments || [],
        reviews: reviews.reviews || [],
        reports: reports.reports || [],
        moodAnalytics: moodAnalytics.analytics || [],
        activity: activity.activity || []
      });
    } catch (error) {
      console.error('Admin load error:', error);
      setNotice({
        type: 'error',
        text: error.message || 'Не удалось загрузить данные панели. Попробуйте обновить страницу.'
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [apiRequest]);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const isAuthenticated = localStorage.getItem('isAuthenticated');

    if (!storedUser || isAuthenticated !== 'true') {
      setPage('auth');
      return;
    }

    try {
      const userData = JSON.parse(storedUser);
      if (userData.role !== 'admin') {
        setPage('home');
        return;
      }

      setAdminUser(userData);
      loadData();
    } catch {
      setPage('auth');
    }
  }, [loadData, setPage]);

  useEffect(() => {
    setQuery('');
    setStatusFilter('all');
    setNotice({ type: '', text: '' });
  }, [activeTab]);

  const runAction = async (action, body, successText) => {
    setNotice({ type: '', text: '' });

    try {
      await apiRequest(action, { method: 'POST', body });
      setNotice({ type: 'success', text: successText });
      await loadData(true);
    } catch (error) {
      console.error('Admin action error:', error);
      setNotice({ type: 'error', text: error.message || 'Не удалось выполнить действие. Попробуйте ещё раз.' });
    }
  };

  const updateSpecialistStatus = (specialistId, isActive) => {
    runAction(
      'update_specialist_status',
      { specialist_id: specialistId, is_active: isActive ? 1 : 0 },
      isActive ? 'Специалист опубликован на сайте.' : 'Специалист временно скрыт с сайта.'
    );
  };

  const updateAppointmentStatus = (appointmentId, status) => {
    runAction(
      'update_appointment_status',
      { appointment_id: appointmentId, status },
      'Статус консультации обновлён.'
    );
  };

  const updateReviewStatus = (reviewId, status) => {
    runAction(
      'update_review_status',
      { review_id: reviewId, status },
      status === 'approved' ? 'Отзыв опубликован на сайте.' : 'Отзыв снят с публикации.'
    );
  };

  const updateReportStatus = (reportId, status) => {
    runAction(
      'update_report_status',
      { report_id: reportId, status },
      'Статус обращения обновлён.'
    );
  };

  const updateUserStatus = (userId, isBlocked) => {
    runAction(
      'update_user_status',
      { user_id: userId, is_blocked: isBlocked ? 1 : 0 },
      isBlocked ? 'Профиль временно ограничен.' : 'Ограничение профиля снято.'
    );
  };

  const tabs = useMemo(() => ([
    { id: 'overview', label: 'Обзор', icon: LayoutDashboard, badge: null },
    { id: 'users', label: 'Пользователи', icon: Users, badge: data.stats.blockedUsers || null },
    { id: 'specialists', label: 'Специалисты', icon: Stethoscope, badge: data.stats.pendingSpecialists || null },
    { id: 'appointments', label: 'Консультации', icon: Calendar, badge: data.stats.pendingAppointments || null },
    { id: 'reviews', label: 'Отзывы', icon: Star, badge: data.stats.pendingReviews || null },
    { id: 'diary', label: 'Дневники', icon: BookOpen, badge: null },
    { id: 'support', label: 'Обращения', icon: MessageCircle, badge: data.stats.openReports || null }
  ]), [data.stats]);

  const filteredUsers = useMemo(() => {
    const search = query.trim().toLowerCase();

    return data.users.filter((user) => {
      const matchesSearch = !search
        || user.name?.toLowerCase().includes(search)
        || user.email?.toLowerCase().includes(search)
        || user.role?.toLowerCase().includes(search);

      const matchesStatus = statusFilter === 'all'
        || (statusFilter === 'blocked' && Number(user.is_blocked) === 1)
        || (statusFilter === 'active' && Number(user.is_blocked) !== 1)
        || user.role === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [data.users, query, statusFilter]);

  const filteredSpecialists = useMemo(() => {
    const search = query.trim().toLowerCase();

    return data.specialists.filter((specialist) => {
      const matchesSearch = !search
        || specialist.name?.toLowerCase().includes(search)
        || specialist.email?.toLowerCase().includes(search)
        || specialist.specialization?.toLowerCase().includes(search);

      const active = Number(specialist.is_active) === 1;
      const matchesStatus = statusFilter === 'all'
        || (statusFilter === 'active' && active)
        || (statusFilter === 'pending' && !active);

      return matchesSearch && matchesStatus;
    });
  }, [data.specialists, query, statusFilter]);

  const filteredAppointments = useMemo(() => {
    const search = query.trim().toLowerCase();
    const uniqueAppointments = dedupeAppointments(data.appointments);

    return uniqueAppointments.filter((appointment) => {
      const matchesSearch = !search
        || appointment.client_name?.toLowerCase().includes(search)
        || appointment.specialist_name?.toLowerCase().includes(search)
        || appointment.service_name?.toLowerCase().includes(search)
        || appointment.specialization?.toLowerCase().includes(search);

      const matchesStatus = statusFilter === 'all' || appointment.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [data.appointments, query, statusFilter]);

  const filteredReviews = useMemo(() => {
    const search = query.trim().toLowerCase();

    return data.reviews.filter((review) => {
      const matchesSearch = !search
        || review.user_name?.toLowerCase().includes(search)
        || review.specialist_name?.toLowerCase().includes(search)
        || review.text?.toLowerCase().includes(search);

      const matchesStatus = statusFilter === 'all' || review.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [data.reviews, query, statusFilter]);

  const filteredReports = useMemo(() => {
    const search = query.trim().toLowerCase();

    return data.reports.filter((report) => {
      const matchesSearch = !search
        || report.user_name?.toLowerCase().includes(search)
        || report.type?.toLowerCase().includes(search)
        || report.message?.toLowerCase().includes(search);

      const matchesStatus = statusFilter === 'all' || report.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [data.reports, query, statusFilter]);

  if (loading) {
    return (
      <div className="admin-loading-screen">
        <div className="admin-loading-card">
          <Sparkles size={28} />
          <div className="admin-loader" />
          <p>Открываем панель управления</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-panel-v2">
      <aside className="admin-sidebar-v2" aria-label="Разделы панели управления">
        <div className="admin-brand-card">
          <div className="admin-brand-mark"><Sparkles size={22} /></div>
          <div>
            <strong>Лучик</strong>
            <span>центр управления</span>
          </div>
        </div>

        <nav className="admin-navigation">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                className={`admin-nav-button ${isActive ? 'is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="admin-nav-icon"><Icon size={18} /></span>
                <span>{tab.label}</span>
                {tab.badge ? <span className="admin-nav-badge">{tab.badge}</span> : <ChevronRight size={16} className="admin-nav-arrow" />}
              </button>
            );
          })}
        </nav>

        <div className="admin-sidebar-note">
          <ShieldCheck size={18} />
          <span>Дневники показываются только в обезличенной аналитике.</span>
        </div>
      </aside>

      <main className="admin-main-v2">
        <header className="admin-topbar">
          <div>
            <span className="admin-kicker">Административное пространство</span>
            <h1>{getSectionTitle(activeTab)}</h1>
            <p>{getSectionDescription(activeTab, adminUser?.name)}</p>
          </div>

          <div className="admin-topbar-actions">
            <button type="button" className="admin-ghost-button" onClick={() => setPage('home')}>
              <Home size={17} />
              На сайт
            </button>
            <button type="button" className="admin-primary-button" onClick={() => loadData(true)} disabled={refreshing}>
              <RefreshCw size={17} className={refreshing ? 'is-spinning' : ''} />
              Обновить
            </button>
          </div>
        </header>

        <AnimatePresence>
          {notice.text && (
            <motion.div
              className={`admin-notice ${notice.type}`}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              {notice.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              <span>{notice.text}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {activeTab === 'overview' && (
            <MotionSection key="overview">
              <OverviewSection
                stats={data.stats}
                activity={data.activity}
                moodAnalytics={data.moodAnalytics}
                appointments={data.appointments}
                setActiveTab={setActiveTab}
              />
            </MotionSection>
          )}

          {activeTab === 'users' && (
            <MotionSection key="users">
              <Toolbar
                query={query}
                setQuery={setQuery}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
                placeholder="Найти пользователя"
                options={[
                  { value: 'all', label: 'Все' },
                  { value: 'client', label: 'Клиенты' },
                  { value: 'specialist', label: 'Специалисты' },
                  { value: 'admin', label: 'Администраторы' },
                  { value: 'active', label: 'Без ограничений' },
                  { value: 'blocked', label: 'Ограничены' }
                ]}
              />
              <UsersSection users={filteredUsers} onToggleStatus={updateUserStatus} />
            </MotionSection>
          )}

          {activeTab === 'specialists' && (
            <MotionSection key="specialists">
              <Toolbar
                query={query}
                setQuery={setQuery}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
                placeholder="Найти специалиста"
                options={[
                  { value: 'all', label: 'Все' },
                  { value: 'active', label: 'На сайте' },
                  { value: 'pending', label: 'Скрыты' }
                ]}
              />
              <SpecialistsSection specialists={filteredSpecialists} onUpdateStatus={updateSpecialistStatus} />
            </MotionSection>
          )}

          {activeTab === 'appointments' && (
            <MotionSection key="appointments">
              <Toolbar
                query={query}
                setQuery={setQuery}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
                placeholder="Найти консультацию"
                options={[
                  { value: 'all', label: 'Все' },
                  { value: 'pending', label: 'Ожидают' },
                  { value: 'confirmed', label: 'Подтверждены' },
                  { value: 'completed', label: 'Завершены' },
                  { value: 'cancelled', label: 'Отменены' }
                ]}
              />
              <AppointmentsSection appointments={filteredAppointments} onUpdateStatus={updateAppointmentStatus} />
            </MotionSection>
          )}

          {activeTab === 'reviews' && (
            <MotionSection key="reviews">
              <Toolbar
                query={query}
                setQuery={setQuery}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
                placeholder="Найти отзыв"
                options={[
                  { value: 'all', label: 'Все' },
                  { value: 'pending', label: 'На проверке' },
                  { value: 'approved', label: 'Опубликованы' },
                  { value: 'rejected', label: 'Отклонены' }
                ]}
              />
              <ReviewsSection reviews={filteredReviews} onUpdateStatus={updateReviewStatus} />
            </MotionSection>
          )}

          {activeTab === 'diary' && (
            <MotionSection key="diary">
              <DiarySection stats={data.stats} moodAnalytics={data.moodAnalytics} />
            </MotionSection>
          )}

          {activeTab === 'support' && (
            <MotionSection key="support">
              <Toolbar
                query={query}
                setQuery={setQuery}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
                placeholder="Найти обращение"
                options={[
                  { value: 'all', label: 'Все' },
                  { value: 'new', label: 'Новые' },
                  { value: 'in_progress', label: 'В работе' },
                  { value: 'resolved', label: 'Решены' }
                ]}
              />
              <SupportSection reports={filteredReports} onUpdateStatus={updateReportStatus} />
            </MotionSection>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function MotionSection({ children }) {
  return (
    <motion.section
      className="admin-section"
      variants={sectionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.section>
  );
}

function getSectionTitle(activeTab) {
  const titles = {
    overview: 'Обзор сервиса',
    users: 'Пользователи',
    specialists: 'Специалисты',
    appointments: 'Консультации',
    reviews: 'Отзывы',
    diary: 'Дневники состояния',
    support: 'Обращения'
  };
  return titles[activeTab] || 'Панель управления';
}

function getSectionDescription(activeTab, adminName) {
  const descriptions = {
    overview: `Добро пожаловать${adminName ? `, ${adminName}` : ''}. Здесь собрана ключевая картина сервиса.`,
    users: 'Профили, активность, ограничения и быстрый контроль доступа.',
    specialists: 'Публикация специалистов, статус анкет и качество каталога.',
    appointments: 'Записи пользователей, подтверждения, завершение и отмены.',
    reviews: 'Проверка отзывов перед публикацией на сайте.',
    diary: 'Обезличенная картина активности дневников и состояний пользователей.',
    support: 'Вопросы и обращения, которые требуют внимания команды.'
  };
  return descriptions[activeTab] || 'Управление сервисом';
}

function OverviewSection({ stats, activity, moodAnalytics, appointments, setActiveTab }) {
  const nextAppointments = appointments
    .filter((item) => ['pending', 'confirmed'].includes(item.status))
    .slice(0, 4);

  return (
    <>
      <div className="admin-hero-panel">
        <div>
          <span className="admin-panel-label"><Sparkles size={16} /> Состояние платформы</span>
          <h2>{stats.platformHealth}</h2>
          <p>Следите за активностью, проверяйте публикации и быстро реагируйте на важные события.</p>
        </div>
        <div className="admin-health-card">
          <div className="admin-health-orb"><ShieldCheck size={26} /></div>
          <span>Требуют внимания</span>
          <strong>{Number(stats.pendingReviews) + Number(stats.pendingSpecialists) + Number(stats.openReports)}</strong>
        </div>
      </div>

      <div className="admin-kpi-grid">
        <StatCard icon={Users} label="Пользователей" value={stats.users} hint={`${stats.blockedUsers} с ограничениями`} />
        <StatCard icon={Stethoscope} label="Специалистов" value={stats.specialists} hint={`${stats.activeSpecialists} опубликовано`} />
        <StatCard icon={Calendar} label="Консультаций за неделю" value={stats.appointments} hint={`${stats.upcomingAppointments} ближайших`} />
        <StatCard icon={Star} label="Отзывы на проверке" value={stats.pendingReviews} hint={`${stats.approvedReviews} опубликовано`} attention={Number(stats.pendingReviews) > 0} />
      </div>

      <div className="admin-dashboard-grid">
        <AdminCard title="Очередь внимания" icon={AlertCircle}>
          <button type="button" className="admin-priority-row" onClick={() => setActiveTab('specialists')}>
            <span><Stethoscope size={17} /> Анкеты специалистов</span>
            <strong>{stats.pendingSpecialists}</strong>
          </button>
          <button type="button" className="admin-priority-row" onClick={() => setActiveTab('reviews')}>
            <span><Star size={17} /> Отзывы на проверке</span>
            <strong>{stats.pendingReviews}</strong>
          </button>
          <button type="button" className="admin-priority-row" onClick={() => setActiveTab('support')}>
            <span><MessageCircle size={17} /> Открытые обращения</span>
            <strong>{stats.openReports}</strong>
          </button>
        </AdminCard>

        <AdminCard title="Ближайшие консультации" icon={Calendar}>
          <div className="admin-list-stack">
            {nextAppointments.length > 0 ? nextAppointments.map((appointment) => (
              <div className="admin-compact-row" key={appointment.id}>
                <div>
                  <strong>{appointment.client_name || 'Пользователь'}</strong>
                  <span>{appointment.specialist_name || 'Специалист'} · {appointment.appointment_date} {appointment.appointment_time}</span>
                </div>
                <StatusBadge status={appointment.status} />
              </div>
            )) : <EmptyState text="Ближайших консультаций пока нет" />}
          </div>
        </AdminCard>
      </div>

      <div className="admin-dashboard-grid is-wide-left">
        <AdminCard title="Эмоциональная картина" icon={HeartHandshake}>
          <MoodAnalytics moodAnalytics={moodAnalytics} />
        </AdminCard>

        <AdminCard title="Последние события" icon={Activity}>
          <div className="admin-timeline">
            {activity.length > 0 ? activity.slice(0, 6).map((item) => (
              <div className="admin-timeline-item" key={`${item.type}-${item.id}`}>
                <span className="admin-timeline-dot" />
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.description}</span>
                </div>
                <time>{formatDateTime(item.created_at)}</time>
              </div>
            )) : <EmptyState text="Событий пока нет" />}
          </div>
        </AdminCard>
      </div>
    </>
  );
}

function UsersSection({ users, onToggleStatus }) {
  if (users.length === 0) return <EmptyState title="Пользователи не найдены" text="Попробуйте изменить поиск или фильтр." />;

  return (
    <div className="admin-card-grid">
      {users.map((user) => {
        const isBlocked = Number(user.is_blocked) === 1;

        return (
          <article className="admin-user-card" key={user.id}>
            <div className="admin-user-head">
              <AdminPersonAvatar src={user.avatar} name={user.name} className="admin-avatar" />
              <div>
                <h3>{user.name}</h3>
                <span>{user.email}</span>
              </div>
            </div>
            <div className="admin-meta-grid">
              <span><FileText size={15} /> {user.notes_count || 0} записей</span>
              <span><Calendar size={15} /> {user.appointments_count || 0} консультаций</span>
              <span><Clock3 size={15} /> {formatDate(user.created_at)}</span>
            </div>
            <div className="admin-card-footer">
              <RoleBadge role={user.role} blocked={isBlocked} />
              <button
                type="button"
                className={`admin-small-button ${isBlocked ? 'success' : 'danger'}`}
                onClick={() => onToggleStatus(user.id, !isBlocked)}
              >
                {isBlocked ? <UserCheck size={15} /> : <Ban size={15} />}
                {isBlocked ? 'Снять ограничение' : 'Ограничить'}
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function SpecialistsSection({ specialists, onUpdateStatus }) {
  if (specialists.length === 0) return <EmptyState title="Специалисты не найдены" text="Попробуйте изменить поиск или фильтр." />;

  return (
    <div className="admin-card-grid">
      {specialists.map((specialist) => {
        const isActive = Number(specialist.is_active) === 1;

        return (
          <article className="admin-specialist-card" key={specialist.specialist_id || specialist.id}>
            <div className="admin-user-head">
              <AdminPersonAvatar src={specialist.avatar} name={specialist.name} className="admin-avatar" />
              <div>
                <h3>{specialist.name}</h3>
                <span>{specialist.specialization || 'Направления не указаны'}</span>
              </div>
            </div>

            <div className="admin-specialist-stats">
              <span><Star size={15} /> {Number(specialist.rating || 0).toFixed(1)}</span>
              <span><TrendingUp size={15} /> {specialist.experience || 0} лет</span>
              <span>{specialist.price_per_hour ? `${specialist.price_per_hour} ₽` : 'Цена не указана'}</span>
            </div>

            <p className="admin-card-text">{specialist.description || 'Описание специалиста пока не заполнено.'}</p>

            <div className="admin-card-footer">
              <StatusBadge status={isActive ? 'approved' : 'pending'} label={isActive ? 'На сайте' : 'Скрыт'} />
              <button
                type="button"
                className={`admin-small-button ${isActive ? 'danger' : 'success'}`}
                onClick={() => onUpdateStatus(specialist.specialist_id || specialist.id, !isActive)}
              >
                {isActive ? <XCircle size={15} /> : <CheckCircle2 size={15} />}
                {isActive ? 'Скрыть' : 'Опубликовать'}
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function AdminPersonAvatar({ src, name, className = '' }) {
  const classes = `admin-person-avatar ${className}`.trim();

  if (src) {
    return <img className={classes} src={src} alt={name || 'Пользователь'} />;
  }

  return <span className={`${classes} fallback`}>{getInitials(name)}</span>;
}

function AppointmentsSection({ appointments, onUpdateStatus }) {
  if (appointments.length === 0) return <EmptyState title="Консультации не найдены" text="Попробуйте изменить поиск или фильтр." />;

  const pendingCount = appointments.filter((appointment) => appointment.status === 'pending').length;
  const activeCount = appointments.filter((appointment) => ['pending', 'confirmed'].includes(appointment.status)).length;

  return (
    <div className="admin-appointments-board">
      <div className="admin-appointments-summary">
        <div>
          <span>Всего в списке</span>
          <strong>{appointments.length}</strong>
        </div>
        <div>
          <span>Ожидают решения</span>
          <strong>{pendingCount}</strong>
        </div>
        <div>
          <span>Активные</span>
          <strong>{activeCount}</strong>
        </div>
      </div>

      <div className="admin-appointment-list">
        {appointments.map((appointment) => {
          const clientName = appointment.client_name || 'Пользователь';
          const specialistName = appointment.specialist_name || 'Специалист';
          const isConfirmed = appointment.status === 'confirmed';
          const isCompleted = appointment.status === 'completed';
          const isCancelled = appointment.status === 'cancelled';

          return (
            <article className="admin-appointment-card" key={appointment.id}>
              <div className="admin-appointment-main">
                <div className="admin-appointment-people">
                  <div className="admin-appointment-person">
                    <AdminPersonAvatar src={appointment.client_avatar} name={clientName} />
                    <div>
                      <span>Клиент</span>
                      <strong>{clientName}</strong>
                    </div>
                  </div>

                  <ChevronRight size={18} className="admin-appointment-arrow" />

                  <div className="admin-appointment-person">
                    <AdminPersonAvatar src={appointment.specialist_avatar} name={specialistName} />
                    <div>
                      <span>Специалист</span>
                      <strong>{specialistName}</strong>
                    </div>
                  </div>
                </div>

                <div className="admin-appointment-details">
                  <span><Calendar size={15} /> {formatAppointmentDate(appointment.appointment_date)}</span>
                  <span><Clock3 size={15} /> {formatAppointmentTime(appointment.appointment_time)}</span>
                  <span><FileText size={15} /> {appointment.service_name || 'Консультация'}</span>
                  <span><TrendingUp size={15} /> {formatMoney(appointment.price)}</span>
                </div>

                {appointment.notes && (
                  <p className="admin-appointment-note">{appointment.notes}</p>
                )}
              </div>

              <div className="admin-appointment-side">
                <StatusBadge status={appointment.status} />
                <div className="admin-appointment-actions">
                  <button
                    type="button"
                    className="admin-small-button success"
                    disabled={isConfirmed || isCompleted || isCancelled}
                    onClick={() => onUpdateStatus(appointment.id, 'confirmed')}
                  >
                    <CheckCircle2 size={15} /> Подтвердить
                  </button>
                  <button
                    type="button"
                    className="admin-small-button"
                    disabled={isCompleted || isCancelled}
                    onClick={() => onUpdateStatus(appointment.id, 'completed')}
                  >
                    <UserCheck size={15} /> Завершить
                  </button>
                  <button
                    type="button"
                    className="admin-small-button danger"
                    disabled={isCancelled}
                    onClick={() => onUpdateStatus(appointment.id, 'cancelled')}
                  >
                    <XCircle size={15} /> Отменить
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function ReviewsSection({ reviews, onUpdateStatus }) {
  if (reviews.length === 0) return <EmptyState title="Отзывы не найдены" text="Попробуйте изменить поиск или фильтр." />;

  return (
    <div className="admin-review-list">
      {reviews.map((review) => (
        <article className="admin-review-card" key={review.id}>
          <div className="admin-review-top">
            <div>
              <h3>{review.is_anonymous === '1' || Number(review.is_anonymous) === 1 ? 'Анонимный пользователь' : review.user_name || 'Пользователь'}</h3>
              <span>Специалист: {review.specialist_name || 'не указан'} · {formatDate(review.created_at)}</span>
            </div>
            <div className="admin-rating-pill"><Star size={15} /> {review.rating}/5</div>
          </div>
          <p>{review.text}</p>
          <div className="admin-card-footer">
            <div className="admin-review-badges">
              <StatusBadge status={review.status} />
              {Number(review.is_verified) === 1 && <span className="admin-soft-badge"><ShieldCheck size={14} /> Подтверждённый опыт</span>}
            </div>
            <div className="admin-actions-row">
              <button type="button" className="admin-small-button success" onClick={() => onUpdateStatus(review.id, 'approved')}>
                <CheckCircle2 size={15} /> Опубликовать
              </button>
              <button type="button" className="admin-small-button danger" onClick={() => onUpdateStatus(review.id, 'rejected')}>
                <XCircle size={15} /> Отклонить
              </button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

function DiarySection({ stats, moodAnalytics }) {
  return (
    <div className="admin-diary-layout">
      <div className="admin-hero-panel diary">
        <div>
          <span className="admin-panel-label"><BookOpen size={16} /> Обезличенная аналитика</span>
          <h2>{stats.activeNotes} активных дневников</h2>
          <p>Панель показывает только общие закономерности. Личные записи пользователей не раскрываются.</p>
        </div>
        <div className="admin-health-card">
          <div className="admin-health-orb"><HeartHandshake size={26} /></div>
          <span>Всего записей</span>
          <strong>{stats.totalNotes}</strong>
        </div>
      </div>

      <div className="admin-dashboard-grid is-wide-left">
        <AdminCard title="Распределение состояний" icon={BarChart3}>
          <MoodAnalytics moodAnalytics={moodAnalytics} />
        </AdminCard>
        <AdminCard title="Принцип приватности" icon={ShieldCheck}>
          <div className="admin-privacy-list">
            <span>Не показываем тексты личных записей.</span>
            <span>Используем только общие проценты и количество.</span>
            <span>Помогаем улучшать сервис без нарушения доверия.</span>
          </div>
        </AdminCard>
      </div>
    </div>
  );
}

function SupportSection({ reports, onUpdateStatus }) {
  if (reports.length === 0) return <EmptyState title="Обращений пока нет" text="Когда пользователи напишут в поддержку, они появятся здесь." />;

  return (
    <div className="admin-review-list">
      {reports.map((report) => (
        <article className="admin-review-card support" key={report.id}>
          <div className="admin-review-top">
            <div>
              <h3>{report.type || 'Обращение'}</h3>
              <span>{report.user_name || 'Пользователь'} · {formatDate(report.created_at)}</span>
            </div>
            <StatusBadge status={report.status} />
          </div>
          <p>{report.message}</p>
          <div className="admin-actions-row is-right">
            <button type="button" className="admin-small-button" onClick={() => onUpdateStatus(report.id, 'in_progress')}>В работу</button>
            <button type="button" className="admin-small-button success" onClick={() => onUpdateStatus(report.id, 'resolved')}>Решено</button>
          </div>
        </article>
      ))}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, hint, attention }) {
  return (
    <motion.article className={`admin-stat-card ${attention ? 'attention' : ''}`} whileHover={{ y: -4 }} transition={{ duration: 0.28 }}>
      <div className="admin-stat-icon"><Icon size={22} /></div>
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </div>
    </motion.article>
  );
}

function AdminCard({ title, icon: Icon, children }) {
  return (
    <section className="admin-content-card">
      <div className="admin-card-title">
        <Icon size={18} />
        <h3>{title}</h3>
      </div>
      {children}
    </section>
  );
}

function Toolbar({ query, setQuery, statusFilter, setStatusFilter, placeholder, options }) {
  return (
    <div className="admin-toolbar">
      <label className="admin-search-field">
        <Search size={18} />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
        />
      </label>
      <div className="admin-filter-pills" role="group" aria-label="Фильтр">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={statusFilter === option.value ? 'is-active' : ''}
            onClick={() => setStatusFilter(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function MoodAnalytics({ moodAnalytics }) {
  if (!moodAnalytics.length) return <EmptyState text="Данных пока недостаточно" />;

  return (
    <div className="admin-mood-stack">
      {moodAnalytics.map((mood) => (
        <div className="admin-mood-row" key={mood.id}>
          <div className={`admin-mood-icon mood-${mood.id}`}><HeartHandshake size={16} /></div>
          <div className="admin-mood-info">
            <span>{mood.label || moodLabels[mood.id] || mood.id}</span>
            <div className="admin-mood-track"><i style={{ width: `${mood.percent || 0}%` }} /></div>
          </div>
          <strong>{mood.percent || 0}%</strong>
        </div>
      ))}
    </div>
  );
}

function RoleBadge({ role, blocked }) {
  const label = role === 'admin' ? 'Администратор' : role === 'specialist' ? 'Специалист' : 'Пользователь';

  return (
    <span className={`admin-role-badge ${blocked ? 'blocked' : role}`}>
      {blocked ? 'Ограничен' : label}
    </span>
  );
}

function StatusBadge({ status, label }) {
  return <span className={`admin-status-badge status-${status}`}>{label || normalizeStatus(status)}</span>;
}

function EmptyState({ title = 'Пока нет данных', text = 'Здесь появится информация после первых действий пользователей.' }) {
  return (
    <div className="admin-empty-state">
      <Sparkles size={24} />
      <strong>{title}</strong>
      <span>{text}</span>
    </div>
  );
}

export default AdminPanel;
