import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Briefcase,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Clock3,
  CloudRain,
  FileText,
  Flame,
  HeartHandshake,
  Hash,
  Leaf,
  Loader2,
  LockKeyhole,
  Moon,
  PenLine,
  Plus,
  Mail,
  Phone,
  Save,
  UserRound,
  Search,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  X,
  Zap,
  Check,
} from 'lucide-react';
import '../styles/profile.css';

const API_BASE = import.meta.env.VITE_API_URL || '/backend';

const MOODS = [
  {
    id: 'great',
    label: 'Светло',
    shortLabel: 'Светло',
    description: 'есть силы и лёгкость',
    icon: Sparkles,
    color: '#ffb74d',
    rgb: '255, 183, 77',
    gradient: 'linear-gradient(135deg, #fff4bf 0%, #ffc76d 48%, #ff9d5c 100%)',
  },
  {
    id: 'good',
    label: 'Спокойно',
    shortLabel: 'Спокойно',
    description: 'ровно и бережно',
    icon: Leaf,
    color: '#65c28b',
    rgb: '101, 194, 139',
    gradient: 'linear-gradient(135deg, #dffadf 0%, #8dd9a6 48%, #4fb77d 100%)',
  },
  {
    id: 'normal',
    label: 'Ровно',
    shortLabel: 'Ровно',
    description: 'без сильных перепадов',
    icon: CircleDot,
    color: '#9ca3af',
    rgb: '156, 163, 175',
    gradient: 'linear-gradient(135deg, #f5f0e9 0%, #d9d5cf 52%, #a9a29a 100%)',
  },
  {
    id: 'sad',
    label: 'Грустно',
    shortLabel: 'Грустно',
    description: 'хочется тишины',
    icon: CloudRain,
    color: '#6fa8dc',
    rgb: '111, 168, 220',
    gradient: 'linear-gradient(135deg, #e5f2ff 0%, #8fc4ee 48%, #5d95cf 100%)',
  },
  {
    id: 'anxious',
    label: 'Тревожно',
    shortLabel: 'Тревожно',
    description: 'много напряжения',
    icon: Zap,
    color: '#ff914d',
    rgb: '255, 145, 77',
    gradient: 'linear-gradient(135deg, #ffe3c2 0%, #ffb26f 46%, #ff734d 100%)',
  },
  {
    id: 'tired',
    label: 'Усталость',
    shortLabel: 'Усталость',
    description: 'нужен отдых',
    icon: Moon,
    color: '#9b83dc',
    rgb: '155, 131, 220',
    gradient: 'linear-gradient(135deg, #f4edff 0%, #c2adf2 48%, #8d74d6 100%)',
  },
];

const PROMPTS = [
  'Сегодня я заметил(а), что...',
  'Мне стало немного легче, когда...',
  'Сейчас мне особенно важно...',
  'Я хочу бережно напомнить себе...',
];

const NOTE_PREVIEW_LIMIT = 5;

const CHECKIN_TAGS = [
  'сон',
  'учёба',
  'работа',
  'семья',
  'отношения',
  'тревога',
  'усталость',
  'ресурс',
  'конфликт',
  'самооценка',
];

const SLEEP_OPTIONS = [
  { id: 'poor', label: 'Плохо', description: 'сон не восстановил' },
  { id: 'normal', label: 'Нормально', description: 'без сильных провалов' },
  { id: 'good', label: 'Хорошо', description: 'удалось отдохнуть' },
];

const PROFILE_TABS = [
  { id: 'overview', label: 'Обзор', mobileLabel: 'Главная', icon: Activity },
  { id: 'diary', label: 'Дневник', mobileLabel: 'Дневник', icon: PenLine },
  { id: 'sessions', label: 'Консультации', mobileLabel: 'Записи', icon: CalendarCheck },
  { id: 'progress', label: 'Прогресс', mobileLabel: 'Динамика', icon: BarChart3 },
  { id: 'profile', label: 'Профиль', mobileLabel: 'Профиль', icon: UserRound },
];


const pageMotion = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.58, ease: [0.22, 1, 0.36, 1] },
  },
};

const cardMotion = {
  hidden: { opacity: 0, y: 18, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.52, ease: [0.22, 1, 0.36, 1] },
  },
};

function parseServerDate(value) {
  if (!value) return null;
  const normalized = String(value).replace(' ', 'T');
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value, options = {}) {
  const date = parseServerDate(value);
  if (!date) return 'Дата не указана';

  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    ...options,
  }).format(date);
}

function formatShortDate(value) {
  const date = parseServerDate(value);
  if (!date) return '—';

  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
  }).format(date);
}

function getDayKey(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).toISOString().slice(0, 10);
}

function normalizeDateOnly(value) {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseAppointmentDateTime(appointment) {
  const date = appointment?.appointment_date;
  const time = appointment?.appointment_time || '00:00:00';
  if (!date) return null;

  const parsed = new Date(`${date}T${String(time).slice(0, 8)}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function calculateStreak(notes) {
  if (!notes.length) return 0;

  const uniqueDays = [...new Set(
    notes
      .map((note) => parseServerDate(note.created_at))
      .filter(Boolean)
      .map(getDayKey)
  )].sort((a, b) => new Date(b) - new Date(a));

  if (!uniqueDays.length) return 0;

  let streak = 1;
  for (let index = 1; index < uniqueDays.length; index += 1) {
    const previous = normalizeDateOnly(uniqueDays[index - 1]);
    const current = normalizeDateOnly(uniqueDays[index]);
    if (!previous || !current) break;

    const diff = Math.round((previous - current) / (1000 * 60 * 60 * 24));
    if (diff === 1) streak += 1;
    else break;
  }

  return streak;
}

function getMoodById(id) {
  return MOODS.find((mood) => mood.id === id) || MOODS[2];
}

function pluralizeNotes(count) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'запись';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'записи';
  return 'записей';
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 6) return 'Доброй ночи';
  if (hour < 12) return 'Доброе утро';
  if (hour < 18) return 'Добрый день';
  return 'Добрый вечер';
}

function getAppointmentStatus(status) {
  const map = {
    pending: 'Ожидает подтверждения',
    confirmed: 'Подтверждена',
    completed: 'Завершена',
    cancelled: 'Отменена',
  };

  return map[status] || 'Запланирована';
}

function buildWeekData(notes) {
  const now = new Date();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now);
    date.setDate(now.getDate() - (6 - index));
    date.setHours(0, 0, 0, 0);
    const key = getDayKey(date);

    return {
      key,
      date,
      label: new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(date).replace('.', ''),
      day: new Intl.DateTimeFormat('ru-RU', { day: '2-digit' }).format(date),
      count: 0,
      mood: null,
    };
  });

  notes.forEach((note) => {
    const date = parseServerDate(note.created_at);
    if (!date) return;

    const key = getDayKey(date);
    const day = days.find((item) => item.key === key);
    if (!day) return;

    day.count += 1;
    if (!day.mood) day.mood = getMoodById(note.mood);
  });

  const maxCount = Math.max(1, ...days.map((day) => day.count));
  return days.map((day) => ({
    ...day,
    height: day.count === 0 ? 18 : Math.max(28, Math.round((day.count / maxCount) * 84)),
  }));
}


const specialistDefaultData = {
  stats: {
    totalClients: 0,
    activeClients: 0,
    upcomingAppointments: 0,
    completedAppointments: 0,
    notesCount: 0,
    weekLoad: 0,
    averageRating: 0,
  },
  appointments: [],
  clients: [],
  notes: [],
  week: [],
};

const specialistNoteTypes = [
  { id: 'observe', label: 'Наблюдение', icon: FileText },
  { id: 'plan', label: 'План встречи', icon: CalendarCheck },
  { id: 'follow_up', label: 'Вернуться позже', icon: Clock3 },
];


function parseNoteTags(value) {
  if (!value) return [];

  if (Array.isArray(value)) return value.filter(Boolean);

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch (error) {
    return String(value)
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
  }
}

function isNoteImportant(note) {
  return note?.important_for_session === 1 || note?.important_for_session === '1' || note?.important_for_session === true;
}

function getSleepOption(id) {
  return SLEEP_OPTIONS.find((option) => option.id === id) || null;
}

function getNumericValue(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function average(values) {
  const cleanValues = values.filter((value) => Number.isFinite(value));
  if (!cleanValues.length) return null;
  return Math.round((cleanValues.reduce((sum, value) => sum + value, 0) / cleanValues.length) * 10) / 10;
}

function getNotesFromLastDays(notes, daysCount = 7) {
  const border = new Date();
  border.setDate(border.getDate() - (daysCount - 1));
  border.setHours(0, 0, 0, 0);

  return notes.filter((note) => {
    const date = parseServerDate(note.created_at);
    return date && date >= border;
  });
}

function getTopTags(notes, limit = 4) {
  const tagMap = new Map();

  notes.forEach((note) => {
    parseNoteTags(note.tags).forEach((tag) => {
      tagMap.set(tag, (tagMap.get(tag) || 0) + 1);
    });
  });

  return [...tagMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([tag, count]) => ({ tag, count }));
}

function getMoodPrompt(moodId) {
  const map = {
    great: 'Можно отметить, что дало силы и что хочется сохранить.',
    good: 'Попробуйте зафиксировать, что помогло удержать спокойствие.',
    normal: 'Можно коротко описать, что сегодня было ровно и устойчиво.',
    sad: 'Можно написать, чего не хватило и что хотелось бы получить.',
    anxious: 'Можно отметить уровень тревоги и что её усилило.',
    tired: 'Можно зафиксировать, что забрало силы и что помогло восстановиться.',
  };

  return map[moodId] || 'Запишите пару честных слов о состоянии — этого уже достаточно.';
}

function buildSpecialistWeekData(appointments = []) {
  const now = new Date();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now);
    date.setDate(now.getDate() - (6 - index));
    date.setHours(0, 0, 0, 0);
    const key = getDayKey(date);

    return {
      key,
      label: new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(date).replace('.', ''),
      day: new Intl.DateTimeFormat('ru-RU', { day: '2-digit' }).format(date),
      count: 0,
      completed: 0,
      pending: 0,
    };
  });

  appointments.forEach((appointment) => {
    const parsed = parseAppointmentDateTime(appointment);
    if (!parsed) return;
    const key = getDayKey(parsed);
    const day = days.find((item) => item.key === key);
    if (!day) return;
    day.count += 1;
    if (appointment.status === 'completed') day.completed += 1;
    if (appointment.status === 'pending') day.pending += 1;
  });

  const maxCount = Math.max(1, ...days.map((day) => day.count));
  return days.map((day) => ({
    ...day,
    height: day.count === 0 ? 18 : Math.max(28, Math.round((day.count / maxCount) * 92)),
  }));
}

function getClientInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Л';
  return parts.slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');
}

function formatAppointmentTime(appointment) {
  const date = formatShortDate(appointment?.appointment_date);
  const time = String(appointment?.appointment_time || '').slice(0, 5) || '—';
  return `${date} · ${time}`;
}

function MoodIcon({ mood, size = 22 }) {
  const Icon = mood.icon;

  return (
    <span
      className="mood-orb"
      style={{
        '--mood-color': mood.color,
        '--mood-rgb': mood.rgb,
        '--mood-glow-rgb': mood.rgb,
        '--mood-gradient': mood.gradient,
      }}
      aria-hidden="true"
    >
      <span className="mood-orb-aura" />
      <span className="mood-orb-ring" />
      <span className="mood-orb-core">
        <Icon size={size} strokeWidth={2.45} />
      </span>
    </span>
  );
}

function Profile({ setPage }) {
  const [user, setUser] = useState(null);
  const [notes, setNotes] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [moodStats, setMoodStats] = useState([]);
  const [streak, setStreak] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [selectedMood, setSelectedMood] = useState('normal');
  const [activeProfileTab, setActiveProfileTab] = useState('overview');
  const [anxietyLevel, setAnxietyLevel] = useState(4);
  const [energyLevel, setEnergyLevel] = useState(6);
  const [sleepQuality, setSleepQuality] = useState('normal');
  const [selectedTags, setSelectedTags] = useState([]);
  const [importantForSession, setImportantForSession] = useState(false);
  const [updatingImportantId, setUpdatingImportantId] = useState(null);
  const [moodFilter, setMoodFilter] = useState('all');
  const [noteQuery, setNoteQuery] = useState('');
  const [showAllNotes, setShowAllNotes] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '', email: '', phone: '' });
  const [profileSaving, setProfileSaving] = useState(false);

  const [specialistData, setSpecialistData] = useState(specialistDefaultData);
  const [specialistNote, setSpecialistNote] = useState('');
  const [specialistNoteType, setSpecialistNoteType] = useState('observe');
  const [specialistNoteSubmitting, setSpecialistNoteSubmitting] = useState(false);
  const [specialistDeletingId, setSpecialistDeletingId] = useState(null);

  const loadProfileData = useCallback(async (currentUser, options = { silent: false }) => {
    if (!currentUser?.id) return;

    if (options.silent) setRefreshing(true);
    else setLoading(true);

    try {
      const [notesResponse, appointmentsResponse, moodResponse] = await Promise.all([
        fetch(`${API_BASE}/get-notes.php?user_id=${currentUser.id}`, { credentials: 'include' }),
        fetch(`${API_BASE}/get-appointments.php?user_id=${currentUser.id}`, { credentials: 'include' }),
        fetch(`${API_BASE}/get-mood-stats.php?user_id=${currentUser.id}`, { credentials: 'include' }),
      ]);

      const [notesData, appointmentsData, moodData] = await Promise.all([
        notesResponse.json(),
        appointmentsResponse.json(),
        moodResponse.json(),
      ]);

      if (notesData.success) {
        setNotes(notesData.notes || []);
        setStreak(calculateStreak(notesData.notes || []));
      }

      if (appointmentsData.success) setAppointments(appointmentsData.appointments || []);
      if (moodData.success) setMoodStats(moodData.stats || []);
    } catch (requestError) {
      console.error(requestError);
      setError('Не получилось обновить личный кабинет. Попробуйте ещё раз немного позже.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadSpecialistData = useCallback(async (currentUser, options = { silent: false }) => {
    if (!currentUser?.id) return;

    if (options.silent) setRefreshing(true);
    else setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/specialist-dashboard.php?user_id=${currentUser.id}`, {
        credentials: 'include',
      });
      const data = await response.json();

      if (!data.success) {
        setError(data.message || 'Не получилось обновить рабочий кабинет. Попробуйте позже.');
        return;
      }

      setSpecialistData({
        ...specialistDefaultData,
        ...data.dashboard,
        stats: { ...specialistDefaultData.stats, ...(data.dashboard?.stats || {}) },
      });
    } catch (requestError) {
      console.error(requestError);
      setError('Не получилось обновить рабочий кабинет. Попробуйте ещё раз немного позже.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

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
      if (parsedUser.role === 'specialist') {
        loadSpecialistData(parsedUser);
      } else {
        loadProfileData(parsedUser);
      }
    } catch (parseError) {
      console.error(parseError);
      localStorage.removeItem('user');
      localStorage.removeItem('isAuthenticated');
      setPage('auth');
    }
  }, [loadProfileData, loadSpecialistData, setPage]);

  useEffect(() => {
    if (!user) return;

    setProfileForm({
      name: user.name || '',
      email: user.email || '',
      phone: user.phone || user.phone_number || '',
    });
  }, [user]);

  useEffect(() => {
    if (!error && !success) return undefined;

    const timer = window.setTimeout(() => {
      setError('');
      setSuccess('');
    }, 3600);

    return () => window.clearTimeout(timer);
  }, [error, success]);

  const weekData = useMemo(() => buildWeekData(notes), [notes]);

  const latestMood = useMemo(() => {
    if (!notes.length) return getMoodById(selectedMood);
    return getMoodById(notes[0].mood);
  }, [notes, selectedMood]);

  const mostFrequentMood = useMemo(() => {
    const nonEmptyStats = moodStats.filter((stat) => Number(stat.count) > 0);
    if (!nonEmptyStats.length) return latestMood;

    const topStat = nonEmptyStats.sort((a, b) => Number(b.count) - Number(a.count))[0];
    return getMoodById(topStat.id || topStat.mood);
  }, [latestMood, moodStats]);

  const upcomingAppointment = useMemo(() => {
    const activeStatuses = new Set(['pending', 'confirmed']);
    const now = new Date();

    return appointments
      .filter((appointment) => activeStatuses.has(appointment.status))
      .map((appointment) => ({ ...appointment, parsedDate: parseAppointmentDateTime(appointment) }))
      .filter((appointment) => appointment.parsedDate && appointment.parsedDate >= now)
      .sort((a, b) => a.parsedDate - b.parsedDate)[0];
  }, [appointments]);


  const filteredNotes = useMemo(() => {
    const query = noteQuery.trim().toLowerCase();

    return notes.filter((note) => {
      const matchesMood = moodFilter === 'all' || note.mood === moodFilter;
      const noteTags = parseNoteTags(note.tags);
      const matchesQuery = !query || note.content.toLowerCase().includes(query) || noteTags.some((tag) => tag.toLowerCase().includes(query));
      return matchesMood && matchesQuery;
    });
  }, [notes, moodFilter, noteQuery]);

  const visibleNotes = showAllNotes ? filteredNotes : filteredNotes.slice(0, NOTE_PREVIEW_LIMIT);

  const weeklyNotes = useMemo(() => getNotesFromLastDays(notes, 7), [notes]);
  const importantNotes = useMemo(() => notes.filter(isNoteImportant), [notes]);
  const topTags = useMemo(() => getTopTags(weeklyNotes), [weeklyNotes]);
  const averageAnxiety = useMemo(
    () => average(weeklyNotes.map((note) => getNumericValue(note.anxiety_level))),
    [weeklyNotes]
  );
  const averageEnergy = useMemo(
    () => average(weeklyNotes.map((note) => getNumericValue(note.energy_level))),
    [weeklyNotes]
  );
  const weeklyEntryCount = weeklyNotes.length;
  const selectedMoodHint = getMoodPrompt(selectedMood);
  const activeFiltersCount = [moodFilter !== 'all', Boolean(noteQuery.trim())].filter(Boolean).length;

  const noteCharacters = newNote.trim().length;

  const scrollToProfileSection = useCallback((sectionId) => {
    const target = document.getElementById(sectionId);
    if (!target) return;

    const headerOffset = window.innerWidth <= 640 ? 118 : window.innerWidth <= 1024 ? 132 : 148;
    const targetTop = target.getBoundingClientRect().top + window.scrollY - headerOffset;

    window.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });
  }, []);

  const openDiaryComposer = useCallback(() => {
    setActiveProfileTab('diary');
    window.setTimeout(() => scrollToProfileSection('diary-room'), 90);
  }, [scrollToProfileSection]);

  const specialistStats = specialistData.stats || specialistDefaultData.stats;
  const specialistAppointments = useMemo(() => specialistData.appointments || [], [specialistData.appointments]);
  const specialistClients = specialistData.clients || [];
  const specialistNotes = specialistData.notes || [];
  const specialistWeekData = useMemo(
    () => (specialistData.week?.length ? specialistData.week : buildSpecialistWeekData(specialistAppointments)),
    [specialistData.week, specialistAppointments]
  );
  const nextSpecialistAppointment = useMemo(() => {
    const now = new Date();
    return specialistAppointments
      .filter((appointment) => ['pending', 'confirmed'].includes(appointment.status))
      .map((appointment) => ({ ...appointment, parsedDate: parseAppointmentDateTime(appointment) }))
      .filter((appointment) => appointment.parsedDate && appointment.parsedDate >= now)
      .sort((a, b) => a.parsedDate - b.parsedDate)[0];
  }, [specialistAppointments]);


  const toggleTag = (tag) => {
    setSelectedTags((current) => (
      current.includes(tag)
        ? current.filter((item) => item !== tag)
        : [...current, tag].slice(0, 6)
    ));
  };

  const toggleNoteImportant = async (note) => {
    if (!user?.id || !note?.id) return;

    const nextValue = !isNoteImportant(note);
    setUpdatingImportantId(note.id);
    setError('');

    try {
      const response = await fetch(`${API_BASE}/update-note-importance.php`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          note_id: note.id,
          user_id: user.id,
          important_for_session: nextValue ? 1 : 0,
        }),
      });

      const data = await response.json();
      if (!data.success) {
        setError(data.message || 'Не получилось обновить отметку заметки.');
        return;
      }

      await loadProfileData(user, { silent: true });
    } catch (requestError) {
      console.error(requestError);
      setError('Не получилось обновить отметку заметки. Попробуйте ещё раз.');
    } finally {
      setUpdatingImportantId(null);
    }
  };

  const addNote = async () => {
    const content = newNote.trim();

    if (!content) {
      setError('Добавьте пару слов о том, что сейчас чувствуете.');
      return;
    }

    if (!user?.id) {
      setPage('auth');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const response = await fetch(`${API_BASE}/add-note.php`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.id,
          mood: selectedMood,
          content,
          anxiety_level: anxietyLevel,
          energy_level: energyLevel,
          sleep_quality: sleepQuality,
          tags: selectedTags,
          important_for_session: importantForSession ? 1 : 0,
        }),
      });

      const data = await response.json();
      if (!data.success) {
        setError(data.message || 'Не получилось сохранить запись. Попробуйте ещё раз.');
        return;
      }

      setSuccess('Запись сохранена. Спасибо, что бережно фиксируете своё состояние.');
      setNewNote('');
      setSelectedTags([]);
      setImportantForSession(false);
      setAnxietyLevel(4);
      setEnergyLevel(6);
      setSleepQuality('normal');
      await loadProfileData(user, { silent: true });
    } catch (requestError) {
      console.error(requestError);
      setError('Не получилось сохранить запись. Попробуйте ещё раз немного позже.');
    } finally {
      setSubmitting(false);
    }
  };

  const deleteNote = async (noteId) => {
    if (!user?.id || !noteId) return;

    setDeletingId(noteId);
    setError('');

    try {
      const response = await fetch(`${API_BASE}/delete-note.php`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note_id: noteId, user_id: user.id }),
      });

      const data = await response.json();
      if (!data.success) {
        setError(data.message || 'Не получилось удалить запись.');
        return;
      }

      setSuccess('Запись удалена.');
      await loadProfileData(user, { silent: true });
    } catch (requestError) {
      console.error(requestError);
      setError('Не получилось удалить запись. Попробуйте ещё раз.');
    } finally {
      setDeletingId(null);
    }
  };

  const uploadAvatar = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !user?.id) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setError('Подойдёт изображение в формате JPEG, PNG или WEBP.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError('Выберите изображение до 2 МБ.');
      return;
    }

    const formData = new FormData();
    formData.append('avatar', file);
    formData.append('user_id', user.id);

    setAvatarUploading(true);
    setError('');

    try {
      const response = await fetch(`${API_BASE}/upload-avatar.php`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      const data = await response.json();
      if (!data.success) {
        setError(data.message || 'Не получилось обновить фото.');
        return;
      }

      const updatedUser = { ...user, avatar: data.avatar };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      window.dispatchEvent(new Event('luchik:auth-changed'));
      setSuccess('Фото профиля обновлено.');
    } catch (requestError) {
      console.error(requestError);
      setError('Не получилось обновить фото. Попробуйте ещё раз.');
    } finally {
      setAvatarUploading(false);
      event.target.value = '';
    }
  };


  const openProfileEditor = () => {
    if (!user) return;

    setProfileForm({
      name: user.name || '',
      email: user.email || '',
      phone: user.phone || user.phone_number || '',
    });
    setIsProfileEditorOpen(true);
    setError('');
    setSuccess('');
  };

  const handleProfileFormChange = (event) => {
    const { name, value } = event.target;
    setProfileForm((current) => ({ ...current, [name]: value }));
  };

  const saveProfileChanges = async (event) => {
    event.preventDefault();

    if (!user?.id) {
      setPage('auth');
      return;
    }

    const name = profileForm.name.trim();
    const email = profileForm.email.trim().toLowerCase();
    const phone = profileForm.phone.trim();

    if (!name) {
      setError('Укажите, как к вам обращаться.');
      return;
    }

    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      setError('Введите корректный email.');
      return;
    }

    if (phone && !/^[+\d\s()-]{7,}$/.test(phone)) {
      setError('Проверьте номер телефона или оставьте поле пустым.');
      return;
    }

    setProfileSaving(true);
    setError('');

    try {
      const response = await fetch(`${API_BASE}/update-profile.php`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.id,
          name,
          email,
          phone,
        }),
      });

      const data = await response.json();

      if (!data.success) {
        setError(data.message || 'Не получилось обновить данные. Попробуйте ещё раз.');
        return;
      }

      const updatedUser = {
        ...user,
        ...(data.user || {}),
        name,
        email,
        phone,
      };

      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      window.dispatchEvent(new Event('luchik:auth-changed'));
      window.dispatchEvent(new Event('luchik:user-updated'));
      setSuccess('Данные профиля обновлены.');
      setIsProfileEditorOpen(false);
    } catch (requestError) {
      console.error(requestError);
      setError('Не получилось обновить данные. Проверьте соединение и повторите попытку.');
    } finally {
      setProfileSaving(false);
    }
  };

  const appendPrompt = (prompt) => {
    setNewNote((current) => {
      if (!current.trim()) return prompt;
      return `${current.trim()}\n${prompt}`;
    });
  };

  const addSpecialistNote = async () => {
    const content = specialistNote.trim();

    if (!content) {
      setError('Добавьте короткую рабочую заметку.');
      return;
    }

    if (!user?.id) {
      setPage('auth');
      return;
    }

    setSpecialistNoteSubmitting(true);
    setError('');

    try {
      const response = await fetch(`${API_BASE}/specialist-dashboard.php?action=add-note`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.id,
          note_type: specialistNoteType,
          content,
          anxiety_level: anxietyLevel,
          energy_level: energyLevel,
          sleep_quality: sleepQuality,
          tags: selectedTags,
          important_for_session: importantForSession ? 1 : 0,
        }),
      });

      const data = await response.json();
      if (!data.success) {
        setError(data.message || 'Не получилось сохранить рабочую заметку.');
        return;
      }

      setSuccess('Рабочая заметка сохранена.');
      setSpecialistNote('');
      await loadSpecialistData(user, { silent: true });
    } catch (requestError) {
      console.error(requestError);
      setError('Не получилось сохранить рабочую заметку. Попробуйте ещё раз.');
    } finally {
      setSpecialistNoteSubmitting(false);
    }
  };

  const deleteSpecialistNote = async (noteId) => {
    if (!user?.id || !noteId) return;

    setSpecialistDeletingId(noteId);
    setError('');

    try {
      const response = await fetch(`${API_BASE}/specialist-dashboard.php?action=delete-note`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id, note_id: noteId }),
      });

      const data = await response.json();
      if (!data.success) {
        setError(data.message || 'Не получилось удалить рабочую заметку.');
        return;
      }

      setSuccess('Рабочая заметка удалена.');
      await loadSpecialistData(user, { silent: true });
    } catch (requestError) {
      console.error(requestError);
      setError('Не получилось удалить рабочую заметку. Попробуйте ещё раз.');
    } finally {
      setSpecialistDeletingId(null);
    }
  };


  const profileEditorModal = (
    <AnimatePresence>
      {isProfileEditorOpen && (
        <motion.div
          className="profile-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          onMouseDown={() => setIsProfileEditorOpen(false)}
        >
          <motion.section
            className="profile-edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-edit-title"
            initial={{ opacity: 0, y: 24, scale: 0.97, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: 18, scale: 0.98, filter: 'blur(6px)' }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="profile-edit-modal-head">
              <div>
                <span className="section-eyebrow">Профиль</span>
                <h2 id="profile-edit-title">Редактировать данные</h2>
                <p>Обновите имя, email или телефон. Эти данные помогают корректно вести записи и связь с сервисом.</p>
              </div>
              <button type="button" className="profile-modal-close" onClick={() => setIsProfileEditorOpen(false)} aria-label="Закрыть окно">
                <X size={18} />
              </button>
            </div>

            <form className="profile-edit-form" onSubmit={saveProfileChanges}>
              <label className="profile-edit-field">
                <span><UserRound size={17} /> Как к вам обращаться</span>
                <input
                  type="text"
                  name="name"
                  value={profileForm.name}
                  onChange={handleProfileFormChange}
                  placeholder="Ваше имя"
                  autoComplete="name"
                />
              </label>

              <label className="profile-edit-field">
                <span><Mail size={17} /> Email</span>
                <input
                  type="email"
                  name="email"
                  value={profileForm.email}
                  onChange={handleProfileFormChange}
                  placeholder="name@example.ru"
                  autoComplete="email"
                />
              </label>

              <label className="profile-edit-field">
                <span><Phone size={17} /> Телефон</span>
                <input
                  type="tel"
                  name="phone"
                  value={profileForm.phone}
                  onChange={handleProfileFormChange}
                  placeholder="+7 (___) ___-__-__"
                  autoComplete="tel"
                />
              </label>

              <div className="profile-edit-hint">
                <ShieldCheck size={17} />
                <span>Мы показываем только нужную информацию внутри сервиса. Пароль и приватные заметки здесь не раскрываются.</span>
              </div>

              <div className="profile-edit-actions">
                <button type="button" className="profile-ghost-btn" onClick={() => setIsProfileEditorOpen(false)}>
                  Отмена
                </button>
                <button type="submit" className="profile-primary-btn" disabled={profileSaving}>
                  {profileSaving ? <Loader2 size={17} /> : <Save size={17} />}
                  Сохранить
                </button>
              </div>
            </form>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (loading) {
    return (
      <main className="profile-page profile-page-loading">
        <div className="profile-loading-card">
          <span className="profile-loader-orb"><Loader2 size={26} /></span>
          <p>Открываем ваше личное пространство...</p>
        </div>
      </main>
    );
  }

  if (user?.role === 'specialist') {
    return (
      <main className="profile-page specialist-room-page">
        <div className="profile-ambient profile-ambient-one" />
        <div className="profile-ambient profile-ambient-two" />
        <div className="profile-ambient profile-ambient-three" />

        <motion.div className="profile-container" initial="hidden" animate="visible" variants={pageMotion}>
          <motion.section className="profile-hero specialist-hero" variants={cardMotion}>
            <div className="profile-hero-content">
              <div className="profile-avatar-zone">
                <div className="profile-avatar-shell specialist-avatar-shell">
                  {user?.avatar ? (
                    <img src={user.avatar} alt="Фото специалиста" className="profile-avatar" />
                  ) : (
                    <span className="profile-avatar profile-avatar-fallback" role="img" aria-label="Фото специалиста">
                      {getClientInitials(user?.name)}
                    </span>
                  )}
                  {avatarUploading && <span className="avatar-uploading"><Loader2 size={17} /></span>}
                  <label className="profile-avatar-action" htmlFor="specialist-avatar-input" aria-label="Обновить фото профиля">
                    <Camera size={17} />
                  </label>
                  <input
                    id="specialist-avatar-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={uploadAvatar}
                  />
                </div>
              </div>

              <div className="profile-greeting specialist-greeting">
                <span className="profile-kicker"><Briefcase size={16} /> Рабочая комната специалиста</span>
                <h1>{getGreeting()}, {user?.name || 'специалист'}</h1>
                <p>
                  Здесь собраны записи, клиенты, рабочие заметки и спокойная аналитика,
                  чтобы вести консультации без лишней суеты.
                </p>
                <div className="profile-hero-actions">
                  <button type="button" className="profile-primary-btn" onClick={() => setPage('specialists')}>
                    Посмотреть анкету <ArrowRight size={17} />
                  </button>
                  <button type="button" className="profile-ghost-btn" onClick={() => scrollToProfileSection('specialist-notes')}>
                    Рабочие заметки <PenLine size={17} />
                  </button>
                  <button type="button" className="profile-ghost-btn profile-edit-open-btn" onClick={openProfileEditor}>
                    Редактировать данные <UserRound size={17} />
                  </button>
                </div>
              </div>
            </div>

            <div className="profile-hero-side specialist-hero-side">
              <div className="streak-card specialist-stat-card-mini">
                <span className="streak-icon"><Users size={20} /></span>
                <div>
                  <strong>{specialistStats.totalClients || 0}</strong>
                  <span>клиентов в работе</span>
                </div>
              </div>
              <div className="privacy-card specialist-focus-card">
                <ShieldCheck size={18} />
                <span>Рабочие заметки видны только специалисту</span>
              </div>
            </div>
          </motion.section>

          <AnimatePresence mode="wait">
            {(error || success) && (
              <motion.div
                className={`profile-message ${error ? 'is-error' : 'is-success'}`}
                initial={{ opacity: 0, y: -10, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.985 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              >
                {error ? <X size={17} /> : <CheckCircle2 size={17} />}
                <span>{error || success}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {profileEditorModal}

          <section className="profile-care-strip specialist-care-strip" aria-label="Быстрые ориентиры рабочего кабинета">
            <article className="profile-care-card">
              <span><CalendarCheck size={18} /></span>
              <div><strong>Сегодня в работе</strong><p>Проверьте ближайшие консультации и статус записей.</p></div>
            </article>
            <article className="profile-care-card">
              <span><Users size={18} /></span>
              <div><strong>Клиенты рядом</strong><p>Контакты и история встреч собраны в одном спокойном месте.</p></div>
            </article>
            <article className="profile-care-card">
              <span><FileText size={18} /></span>
              <div><strong>Рабочие заметки</strong><p>Коротко фиксируйте наблюдения и планы без лишней рутины.</p></div>
            </article>
          </section>

          <section className="specialist-overview-grid">
            <motion.article className="specialist-metric-card" variants={cardMotion}>
              <span className="metric-icon"><CalendarCheck size={20} /></span>
              <div>
                <strong>{specialistStats.upcomingAppointments || 0}</strong>
                <span>ближайших записей</span>
              </div>
            </motion.article>
            <motion.article className="specialist-metric-card" variants={cardMotion}>
              <span className="metric-icon"><UserCheck size={20} /></span>
              <div>
                <strong>{specialistStats.activeClients || 0}</strong>
                <span>активных клиентов</span>
              </div>
            </motion.article>
            <motion.article className="specialist-metric-card" variants={cardMotion}>
              <span className="metric-icon"><CheckCircle2 size={20} /></span>
              <div>
                <strong>{specialistStats.completedAppointments || 0}</strong>
                <span>завершённых встреч</span>
              </div>
            </motion.article>
            <motion.article className="specialist-metric-card" variants={cardMotion}>
              <span className="metric-icon"><Star size={20} /></span>
              <div>
                <strong>{Number(specialistStats.averageRating || 0).toFixed(1)}</strong>
                <span>средняя оценка</span>
              </div>
            </motion.article>
          </section>

          <section className="profile-room-grid specialist-room-grid">
            <motion.div className="profile-main-column" variants={cardMotion}>
              <section className="diary-card specialist-schedule-card">
                <div className="section-heading">
                  <div>
                    <span className="section-eyebrow">Расписание</span>
                    <h2>Ближайшие консультации</h2>
                  </div>
                  <span className="refresh-status">{refreshing ? 'Обновляем...' : 'рабочий день'}</span>
                </div>

                {nextSpecialistAppointment ? (
                  <div className="specialist-next-session">
                    <div className="appointment-date-badge">
                      <strong>{formatShortDate(nextSpecialistAppointment.appointment_date)}</strong>
                      <span>{String(nextSpecialistAppointment.appointment_time || '').slice(0, 5)}</span>
                    </div>
                    <div>
                      <span className="session-label">Следующая встреча</span>
                      <h3>{nextSpecialistAppointment.client_name || 'Клиент'}</h3>
                      <p>{nextSpecialistAppointment.service_name || 'Индивидуальная консультация'}</p>
                      <small>{getAppointmentStatus(nextSpecialistAppointment.status)}</small>
                    </div>
                  </div>
                ) : (
                  <div className="appointment-empty specialist-empty-block">
                    <Clock3 size={24} />
                    <p>На ближайшее время записей пока нет.</p>
                  </div>
                )}

                <div className="specialist-session-list">
                  {specialistAppointments.slice(0, 6).map((appointment) => (
                    <article className="specialist-session-item" key={appointment.id}>
                      <div className="client-avatar-mini">
                        {appointment.client_avatar ? (
                          <img src={appointment.client_avatar} alt="" />
                        ) : (
                          <span>{getClientInitials(appointment.client_name)}</span>
                        )}
                      </div>
                      <div>
                        <strong>{appointment.client_name || 'Клиент'}</strong>
                        <span>{formatAppointmentTime(appointment)}</span>
                      </div>
                      <em className={`session-status status-${appointment.status || 'pending'}`}>
                        {getAppointmentStatus(appointment.status)}
                      </em>
                    </article>
                  ))}

                  {specialistAppointments.length === 0 && (
                    <div className="empty-notes specialist-empty-block">
                      <CalendarCheck size={38} />
                      <h3>Записей пока нет</h3>
                      <p>Когда клиенты начнут бронировать консультации, ближайшие встречи появятся здесь.</p>
                    </div>
                  )}
                </div>
              </section>

              <section className="notes-card specialist-clients-card">
                <div className="section-heading notes-heading">
                  <div>
                    <span className="section-eyebrow">Клиенты</span>
                    <h2>Люди в сопровождении</h2>
                  </div>
                  <span className="notes-count">{specialistClients.length} всего</span>
                </div>

                <div className="specialist-clients-grid">
                  {specialistClients.slice(0, 6).map((client) => (
                    <article className="specialist-client-card" key={client.id}>
                      <div className="client-avatar-large">
                        {client.avatar ? <img src={client.avatar} alt="" /> : <span>{getClientInitials(client.name)}</span>}
                      </div>
                      <div>
                        <h3>{client.name || 'Клиент'}</h3>
                        <p>{client.email || 'Контакт не указан'}</p>
                        <div className="client-card-meta">
                          <span><CalendarCheck size={14} /> {client.appointments_count || 0} встреч</span>
                          <span><Clock3 size={14} /> {client.last_appointment ? formatDate(client.last_appointment) : 'нет встреч'}</span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                {specialistClients.length === 0 && (
                  <div className="empty-notes specialist-empty-block">
                    <Users size={42} />
                    <h3>Клиенты появятся после первой записи</h3>
                    <p>Список формируется автоматически из консультаций, которые бронируют пользователи.</p>
                  </div>
                )}
              </section>

              <section className="notes-card specialist-notes-card" id="specialist-notes">
                <div className="section-heading notes-heading">
                  <div>
                    <span className="section-eyebrow">Заметки специалиста</span>
                    <h2>Рабочие наблюдения</h2>
                  </div>
                  <span className="notes-count">{specialistNotes.length} заметок</span>
                </div>

                <div className="specialist-note-type-row" aria-label="Тип рабочей заметки">
                  {specialistNoteTypes.map((type) => {
                    const Icon = type.icon;
                    return (
                      <button
                        type="button"
                        key={type.id}
                        className={specialistNoteType === type.id ? 'is-active' : ''}
                        onClick={() => setSpecialistNoteType(type.id)}
                      >
                        <Icon size={16} /> {type.label}
                      </button>
                    );
                  })}
                </div>

                <div className="note-editor specialist-note-editor">
                  <textarea
                    value={specialistNote}
                    onChange={(event) => setSpecialistNote(event.target.value)}
                    placeholder="Короткая рабочая заметка: что важно учесть перед следующей встречей, какой запрос держать в фокусе, что стоит уточнить..."
                    rows={5}
                    maxLength={900}
                  />
                  <div className="note-editor-footer">
                    <span>{specialistNote.trim().length}/900 символов</span>
                    <button
                      type="button"
                      className="profile-primary-btn note-save-btn"
                      onClick={addSpecialistNote}
                      disabled={specialistNoteSubmitting || !specialistNote.trim()}
                    >
                      {specialistNoteSubmitting ? <Loader2 size={17} /> : <Plus size={17} />}
                      Сохранить
                    </button>
                  </div>
                </div>

                <div className="notes-list specialist-notes-list">
                  <AnimatePresence initial={false}>
                    {specialistNotes.map((note) => {
                      const noteType = specialistNoteTypes.find((type) => type.id === note.note_type) || specialistNoteTypes[0];
                      const Icon = noteType.icon;
                      return (
                        <motion.article
                          className="note-item specialist-note-item"
                          key={note.id}
                          layout
                          initial={{ opacity: 0, y: 14, scale: 0.985 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, x: -20, scale: 0.985 }}
                          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                          style={{ '--mood-color': '#ff7348', '--mood-rgb': '255, 115, 72' }}
                        >
                          <div className="note-header">
                            <div className="note-mood specialist-note-head">
                              <span className="specialist-note-icon"><Icon size={17} /></span>
                              <div>
                                <strong>{noteType.label}</strong>
                                <span>{formatDate(note.created_at)}</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              className="delete-note"
                              onClick={() => deleteSpecialistNote(note.id)}
                              aria-label="Удалить рабочую заметку"
                              disabled={specialistDeletingId === note.id}
                            >
                              {specialistDeletingId === note.id ? <Loader2 size={16} /> : <Trash2 size={16} />}
                            </button>
                          </div>
                          <p>{note.content}</p>
                        </motion.article>
                      );
                    })}
                  </AnimatePresence>

                  {specialistNotes.length === 0 && (
                    <div className="empty-notes specialist-empty-block">
                      <FileText size={38} />
                      <h3>Рабочих заметок пока нет</h3>
                      <p>Можно сохранять наблюдения, планы встреч и то, к чему важно вернуться позже.</p>
                    </div>
                  )}
                </div>
              </section>
            </motion.div>

            <motion.aside className="profile-side-column specialist-side-column" variants={cardMotion}>
              <section className="profile-side-card specialist-chart-card">
                <div className="section-heading compact">
                  <div>
                    <span className="section-eyebrow">Неделя</span>
                    <h2>Нагрузка</h2>
                  </div>
                  <BarChart3 size={19} />
                </div>
                <div className="week-chart specialist-week-chart" aria-label="Консультации за неделю">
                  {specialistWeekData.map((day) => (
                    <div className="week-day specialist-week-day" key={day.key}>
                      <span className="week-bar" style={{ height: `${day.height}px` }}>
                        {day.count > 0 && <span />}
                      </span>
                      <strong>{day.label}</strong>
                      <small>{day.count}</small>
                    </div>
                  ))}
                </div>
              </section>

              <section className="profile-side-card current-state-card specialist-current-card">
                <div className="section-heading compact">
                  <div>
                    <span className="section-eyebrow">Фокус</span>
                    <h2>Сегодня</h2>
                  </div>
                  <Activity size={20} />
                </div>
                <div className="state-summary">
                  <strong>{specialistStats.weekLoad || 0}</strong>
                  <p>консультаций попало в текущую неделю. Смотрите на нагрузку мягко, без перегруза.</p>
                </div>
                <div className="state-pills">
                  <span><MessageCircle size={14} /> {specialistStats.notesCount || 0} заметок</span>
                  <span><Users size={14} /> {specialistStats.totalClients || 0} клиентов</span>
                </div>
              </section>

              <section className="profile-side-card room-insight-card specialist-insight-card">
                <div className="insight-icon"><HeartHandshake size={22} /></div>
                <h2>Профессиональная опора</h2>
                <p>
                  Рабочие заметки помогают сохранить контекст между встречами и вернуться к важному без давления.
                </p>
              </section>

              <section className="profile-side-card tiny-stats-card specialist-tiny-stats">
                <div className="tiny-stat">
                  <strong>{specialistStats.completedAppointments || 0}</strong>
                  <span>завершено</span>
                </div>
                <div className="tiny-stat">
                  <strong>{specialistStats.upcomingAppointments || 0}</strong>
                  <span>впереди</span>
                </div>
                <div className="tiny-stat">
                  <strong>{specialistStats.notesCount || 0}</strong>
                  <span>заметок</span>
                </div>
              </section>

              <section className="profile-side-card safe-space-card specialist-safe-card">
                <ShieldCheck size={22} />
                <div>
                  <h2>Бережно к данным</h2>
                  <p>Здесь показывается только рабочая информация, которая помогает сопровождать клиентов аккуратно.</p>
                </div>
              </section>
            </motion.aside>
          </section>
        </motion.div>
      </main>
    );
  }

  const renderNoteItem = (note, compact = false) => {
    const mood = getMoodById(note.mood);
    const tags = parseNoteTags(note.tags);
    const anxiety = getNumericValue(note.anxiety_level);
    const energy = getNumericValue(note.energy_level);
    const sleep = getSleepOption(note.sleep_quality);
    const important = isNoteImportant(note);

    return (
      <motion.article
        className={`crm-note-item ${compact ? 'is-compact' : ''} ${important ? 'is-important' : ''}`}
        key={note.id}
        layout
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, x: -20, scale: 0.985 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        style={{ '--mood-color': mood.color, '--mood-rgb': mood.rgb }}
      >
        <div className="crm-note-shell">
          <MoodIcon mood={mood} size={compact ? 15 : 17} />

          <div className="crm-note-content">
            <div className="crm-note-head">
              <div className="crm-note-title">
                <strong>{mood.label}</strong>
                <span>{formatDate(note.created_at)}</span>
              </div>

              <div className="crm-note-actions">
                <button
                  type="button"
                  className={`crm-important-btn ${important ? 'is-active' : ''}`}
                  onClick={() => toggleNoteImportant(note)}
                  disabled={updatingImportantId === note.id}
                  title={important ? 'Убрать из тем к консультации' : 'Добавить к темам консультации'}
                >
                  {updatingImportantId === note.id ? <Loader2 size={15} /> : <Star size={15} />}
                  {important ? 'К консультации' : 'Отметить'}
                </button>
                {!compact && (
                  <button
                    type="button"
                    className="delete-note"
                    onClick={() => deleteNote(note.id)}
                    aria-label="Удалить запись"
                    disabled={deletingId === note.id}
                  >
                    {deletingId === note.id ? <Loader2 size={16} /> : <Trash2 size={16} />}
                  </button>
                )}
              </div>
            </div>

            {!compact && <p>{note.content}</p>}
            {compact && <p>{String(note.content || '').slice(0, 180)}{String(note.content || '').length > 180 ? '...' : ''}</p>}

            <div className="crm-note-meta-row">
              {anxiety !== null && <span><Zap size={13} /> тревога {anxiety}/10</span>}
              {energy !== null && <span><Activity size={13} /> энергия {energy}/10</span>}
              {sleep && <span><Moon size={13} /> сон: {sleep.label.toLowerCase()}</span>}
            </div>

            {tags.length > 0 && (
              <div className="crm-note-tags">
                {tags.map((tag) => <span key={tag}><Hash size={12} /> {tag}</span>)}
              </div>
            )}
          </div>
        </div>
      </motion.article>
    );
  };

  const renderDiaryComposer = () => (
    <section className="crm-panel crm-diary-composer" id="diary-room">
      <div className="crm-panel-head">
        <div>
          <span className="section-eyebrow">Новая запись в дневнике</span>
          <h2>Зафиксируйте, что происходит сейчас</h2>
          <p>Короткая запись помогает увидеть динамику между консультациями и подготовить важные темы для встречи.</p>
        </div>
        <span className="crm-safe-badge"><LockKeyhole size={15} /> только в кабинете</span>
      </div>

      <div className="crm-mood-grid" role="radiogroup" aria-label="Выберите состояние">
        {MOODS.map((mood) => {
          const isActive = selectedMood === mood.id;
          return (
            <motion.button
              type="button"
              key={mood.id}
              className={`crm-mood-choice ${isActive ? 'is-active' : ''}`}
              onClick={() => setSelectedMood(mood.id)}
              style={{ '--mood-color': mood.color, '--mood-rgb': mood.rgb, '--mood-gradient': mood.gradient }}
              aria-checked={isActive}
              role="radio"
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.98 }}
            >
              <MoodIcon mood={mood} size={22} />
              <span>
                <strong>{mood.label}</strong>
                <small>{mood.description}</small>
              </span>
              {isActive && <em><Check size={14} /></em>}
            </motion.button>
          );
        })}
      </div>

      <div className="crm-mood-hint">
        <HeartHandshake size={17} />
        <span>{selectedMoodHint}</span>
      </div>

      <div className="crm-scale-grid">
        <label className="crm-scale-field">
          <span><Zap size={16} /> Уровень тревоги</span>
          <strong>{anxietyLevel}/10</strong>
          <input
            type="range"
            min="0"
            max="10"
            value={anxietyLevel}
            style={{ '--range-value': `${anxietyLevel * 10}%` }}
            onChange={(event) => setAnxietyLevel(Number(event.target.value))}
          />
        </label>
        <label className="crm-scale-field">
          <span><Activity size={16} /> Уровень энергии</span>
          <strong>{energyLevel}/10</strong>
          <input
            type="range"
            min="0"
            max="10"
            value={energyLevel}
            style={{ '--range-value': `${energyLevel * 10}%` }}
            onChange={(event) => setEnergyLevel(Number(event.target.value))}
          />
        </label>
      </div>

      <div className="crm-sleep-row" aria-label="Качество сна">
        <span className="crm-row-label"><Moon size={16} /> Сон</span>
        {SLEEP_OPTIONS.map((option) => (
          <button
            type="button"
            key={option.id}
            className={sleepQuality === option.id ? 'is-active' : ''}
            onClick={() => setSleepQuality(option.id)}
          >
            <strong>{option.label}</strong>
            <small>{option.description}</small>
          </button>
        ))}
      </div>

      <div className="crm-tags-block">
        <div className="crm-tags-head">
          <span><Hash size={16} /> Темы записи</span>
          <small>{selectedTags.length}/6</small>
        </div>
        <div className="crm-tag-list">
          {CHECKIN_TAGS.map((tag) => (
            <button
              type="button"
              key={tag}
              className={selectedTags.includes(tag) ? 'is-active' : ''}
              onClick={() => toggleTag(tag)}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      <div className="prompt-row crm-prompts" aria-label="Подсказки для дневника">
        {PROMPTS.map((prompt) => (
          <button type="button" key={prompt} onClick={() => appendPrompt(prompt)}>
            {prompt}
          </button>
        ))}
      </div>

      <div className="note-editor crm-note-editor">
        <textarea
          value={newNote}
          onChange={(event) => setNewNote(event.target.value)}
          placeholder="Что важно зафиксировать? Можно написать коротко: что произошло, что почувствовали, что хочется обсудить..."
          rows={7}
          maxLength={1200}
        />
        <div className="crm-important-toggle">
          <button
            type="button"
            className={importantForSession ? 'is-active' : ''}
            onClick={() => setImportantForSession((value) => !value)}
          >
            <Star size={16} />
            Важно обсудить на консультации
          </button>
          <span>Отмеченные записи появятся в блоке подготовки к встрече.</span>
        </div>
        <div className="note-editor-footer">
          <span>{noteCharacters}/1200 символов</span>
          <button
            type="button"
            className="profile-primary-btn note-save-btn"
            onClick={addNote}
            disabled={submitting || !newNote.trim()}
          >
            {submitting ? <Loader2 size={17} /> : <Plus size={17} />}
            Сохранить запись
          </button>
        </div>
      </div>
    </section>
  );

  return (
    <main className="profile-page profile-crm-page">
      <div className="profile-ambient profile-ambient-one" />
      <div className="profile-ambient profile-ambient-two" />
      <div className="profile-ambient profile-ambient-three" />

      <motion.div className="profile-container crm-container" initial="hidden" animate="visible" variants={pageMotion}>
        <motion.section className="crm-hero" variants={cardMotion}>
          <div className="crm-hero-left">
            <div className="profile-avatar-zone">
              <div className="profile-avatar-shell crm-avatar-shell">
                {user?.avatar ? (
                  <img src={user.avatar} alt="Фото профиля" className="profile-avatar" />
                ) : (
                  <span className="profile-avatar profile-avatar-fallback" role="img" aria-label="Фото профиля">
                    {getClientInitials(user?.name)}
                  </span>
                )}
                {avatarUploading && <span className="avatar-uploading"><Loader2 size={17} /></span>}
                <label className="profile-avatar-action" htmlFor="avatar-input" aria-label="Обновить фото профиля">
                  <Camera size={17} />
                </label>
                <input
                  id="avatar-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={uploadAvatar}
                />
              </div>
            </div>

            <div className="crm-hero-text">
              <span className="profile-kicker"><Sparkles size={16} /> Личный дневник</span>
              <h1>{getGreeting()}, {user?.name || 'друг'}</h1>
              <p>
                Здесь собраны консультации, дневник состояния и спокойная аналитика — чтобы видеть динамику и готовиться к встречам без давления.
              </p>
            </div>
          </div>

          <div className="crm-hero-actions">
            <button type="button" className="profile-primary-btn" onClick={openDiaryComposer}>
              Новая запись <PenLine size={17} />
            </button>
            <button type="button" className="profile-ghost-btn" onClick={() => setPage('specialists')}>
              Подобрать специалиста <ArrowRight size={17} />
            </button>
            <button type="button" className="profile-ghost-btn profile-edit-open-btn" onClick={openProfileEditor}>
              Данные профиля <UserRound size={17} />
            </button>
          </div>
        </motion.section>

        <AnimatePresence mode="wait">
          {(error || success) && (
            <motion.div
              className={`profile-message ${error ? 'is-error' : 'is-success'}`}
              initial={{ opacity: 0, y: -10, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.985 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              {error ? <X size={17} /> : <CheckCircle2 size={17} />}
              <span>{error || success}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {profileEditorModal}

        <nav className="crm-tabs" aria-label="Разделы личного кабинета">
          {PROFILE_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                type="button"
                key={tab.id}
                className={activeProfileTab === tab.id ? 'is-active' : ''}
                onClick={() => setActiveProfileTab(tab.id)}
              >
                <Icon size={17} />
                <span className="crm-tab-label">{tab.label}</span>
                <span className="crm-tab-mobile-label">{tab.mobileLabel || tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="crm-mobile-quick-actions" aria-label="Быстрые действия личного кабинета">
          <button type="button" className="crm-mobile-quick-primary" onClick={openDiaryComposer}>
            <Plus size={18} />
            Новая запись
          </button>
          <button type="button" className="crm-mobile-quick-secondary" onClick={() => setPage('specialists')}>
            <CalendarCheck size={18} />
            Консультация
          </button>
        </div>

        <AnimatePresence mode="wait">
          {activeProfileTab === 'overview' && (
            <motion.section
              key="overview"
              className="crm-tab-panel"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="crm-overview-grid">
                <section className="crm-panel crm-next-session-card">
                  <div className="crm-panel-head compact">
                    <div>
                      <span className="section-eyebrow">Ближайшая запись</span>
                      <h2>Консультация</h2>
                    </div>
                    <CalendarCheck size={21} />
                  </div>
                  {upcomingAppointment ? (
                    <div className="appointment-details crm-session-details crm-session-person-card">
                      <div className="crm-appointment-avatar">
                        {upcomingAppointment.specialist_avatar ? (
                          <img src={upcomingAppointment.specialist_avatar} alt="" />
                        ) : (
                          <span>{getClientInitials(upcomingAppointment.specialist_name)}</span>
                        )}
                      </div>
                      <div className="crm-appointment-content">
                        <h3>{upcomingAppointment.specialist_name || 'Специалист'}</h3>
                        <p>{upcomingAppointment.service_name || upcomingAppointment.specialization || 'Консультация'}</p>
                        <div className="crm-appointment-meta">
                          <span><CalendarCheck size={14} /> {formatDate(upcomingAppointment.appointment_date)}</span>
                          <span><Clock3 size={14} /> {String(upcomingAppointment.appointment_time || '').slice(0, 5)}</span>
                          <em>{getAppointmentStatus(upcomingAppointment.status)}</em>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="crm-empty-state compact">
                      <Clock3 size={24} />
                      <p>Запланированных консультаций пока нет.</p>
                    </div>
                  )}
                  <button type="button" className="profile-ghost-btn side-action" onClick={() => setPage('specialists')}>
                    {upcomingAppointment ? 'Выбрать ещё время' : 'Подобрать специалиста'} <ArrowRight size={16} />
                  </button>
                </section>

                <section className="crm-panel crm-current-state-card">
                  <div className="crm-panel-head compact">
                    <div>
                      <span className="section-eyebrow">Сейчас</span>
                      <h2>{latestMood.label}</h2>
                    </div>
                    <MoodIcon mood={latestMood} size={24} />
                  </div>
                  <p>{notes.length ? `Последняя запись: ${formatDate(notes[0].created_at)}.` : 'Сделайте первую запись — здесь появится краткое состояние.'}</p>
                  <div className="crm-mini-metrics">
                    <span><BookOpen size={14} /> {notes.length} {pluralizeNotes(notes.length)}</span>
                    <span><Flame size={14} /> {streak} дней серии</span>
                  </div>
                  <button type="button" className="profile-primary-btn side-action" onClick={openDiaryComposer}>
                    Создать запись <Plus size={16} />
                  </button>
                </section>

                <section className="crm-panel crm-week-summary-card">
                  <div className="crm-panel-head compact">
                    <div>
                      <span className="section-eyebrow">Сводка недели</span>
                      <h2>Динамика</h2>
                    </div>
                    <TrendingUp size={20} />
                  </div>
                  <div className="crm-summary-metrics">
                    <article><strong>{weeklyEntryCount}</strong><span>записей</span></article>
                    <article><strong>{averageAnxiety ?? '—'}</strong><span>тревога</span></article>
                    <article><strong>{averageEnergy ?? '—'}</strong><span>энергия</span></article>
                  </div>
                  <p>
                    {topTags.length
                      ? `Частые темы: ${topTags.map((item) => item.tag).join(', ')}.`
                      : 'Когда появятся теги, здесь будет видно, какие темы повторяются.'}
                  </p>
                </section>

                <section className="crm-panel crm-session-topics-card">
                  <div className="crm-panel-head compact">
                    <div>
                      <span className="section-eyebrow">К следующей встрече</span>
                      <h2>Что обсудить</h2>
                    </div>
                    <Star size={20} />
                  </div>
                  {importantNotes.length ? (
                    <div className="crm-topic-list">
                      {importantNotes.slice(0, 4).map((note) => {
                        const mood = getMoodById(note.mood);
                        return (
                          <article key={note.id} style={{ '--mood-color': mood.color, '--mood-rgb': mood.rgb }}>
                            <strong>{mood.label}</strong>
                            <p>{String(note.content || '').slice(0, 96)}{String(note.content || '').length > 96 ? '...' : ''}</p>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="crm-empty-state compact">
                      <MessageCircle size={24} />
                      <p>Отмечайте важные записи, чтобы собрать темы к консультации.</p>
                    </div>
                  )}
                </section>
              </div>

              <section className="crm-panel crm-latest-notes-panel">
                <div className="crm-panel-head compact">
                  <div>
                    <span className="section-eyebrow">Последние записи</span>
                    <h2>Лента состояния</h2>
                  </div>
                  <button type="button" className="profile-ghost-btn" onClick={openDiaryComposer}>Открыть дневник</button>
                </div>
                {notes.length ? (
                  <div className="crm-note-list compact-list">
                    {notes.slice(0, 3).map((note) => renderNoteItem(note, true))}
                  </div>
                ) : (
                  <div className="crm-empty-state">
                    <BookOpen size={38} />
                    <h3>Дневник пока пуст</h3>
                    <p>Начните с одной короткой записи — без идеальных формулировок.</p>
                  </div>
                )}
              </section>
            </motion.section>
          )}

          {activeProfileTab === 'diary' && (
            <motion.section
              key="diary"
              className="crm-tab-panel crm-diary-layout"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              {renderDiaryComposer()}

              <section className="crm-panel crm-notes-panel">
                <div className="crm-panel-head">
                  <div>
                    <span className="section-eyebrow">История</span>
                    <h2>Ваши записи</h2>
                    <p>Лента помогает увидеть не только отдельные события, но и повторяющиеся состояния.</p>
                  </div>
                  <span className="notes-count">{notes.length} {pluralizeNotes(notes.length)}</span>
                </div>

                <div className="notes-tools crm-notes-tools">
                  <label className="notes-search">
                    <Search size={17} />
                    <input
                      type="search"
                      placeholder="Поиск по дневнику и тегам"
                      value={noteQuery}
                      onChange={(event) => setNoteQuery(event.target.value)}
                    />
                  </label>
                  <div className="notes-filter" aria-label="Фильтр по состоянию">
                    <button
                      type="button"
                      className={moodFilter === 'all' ? 'is-active' : ''}
                      onClick={() => setMoodFilter('all')}
                    >
                      Все
                    </button>
                    {MOODS.map((mood) => (
                      <button
                        type="button"
                        key={mood.id}
                        className={moodFilter === mood.id ? 'is-active' : ''}
                        onClick={() => setMoodFilter(mood.id)}
                        style={{ '--mood-color': mood.color, '--mood-rgb': mood.rgb }}
                      >
                        {mood.shortLabel}
                      </button>
                    ))}
                  </div>
                  {activeFiltersCount > 0 && (
                    <button type="button" className="profile-ghost-btn" onClick={() => { setMoodFilter('all'); setNoteQuery(''); }}>
                      Сбросить фильтры
                    </button>
                  )}
                </div>

                {filteredNotes.length === 0 ? (
                  <div className="crm-empty-state">
                    <BookOpen size={44} />
                    <h3>{notes.length ? 'Под этот фильтр записей нет' : 'Здесь появится ваш дневник'}</h3>
                    <p>Можно начать с пары слов. Дневник не требует идеальных формулировок.</p>
                  </div>
                ) : (
                  <div className="crm-note-list">
                    <AnimatePresence initial={false}>
                      {visibleNotes.map((note) => renderNoteItem(note))}
                    </AnimatePresence>

                    {filteredNotes.length > NOTE_PREVIEW_LIMIT && (
                      <button type="button" className="show-more-notes" onClick={() => setShowAllNotes((value) => !value)}>
                        {showAllNotes ? 'Свернуть записи' : `Показать ещё ${filteredNotes.length - NOTE_PREVIEW_LIMIT}`}
                        <ChevronRight size={16} />
                      </button>
                    )}
                  </div>
                )}
              </section>
            </motion.section>
          )}

          {activeProfileTab === 'sessions' && (
            <motion.section
              key="sessions"
              className="crm-tab-panel"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <section className="crm-panel crm-sessions-panel">
                <div className="crm-panel-head">
                  <div>
                    <span className="section-eyebrow">Консультации</span>
                    <h2>Записи и история</h2>
                    <p>Ближайшие и прошедшие консультации собраны в одном месте.</p>
                  </div>
                  <button type="button" className="profile-primary-btn" onClick={() => setPage('specialists')}>
                    Записаться <ArrowRight size={16} />
                  </button>
                </div>

                {appointments.length ? (
                  <div className="crm-appointment-list">
                    {appointments.map((appointment) => (
                      <article className={`crm-appointment-item status-${appointment.status || 'pending'}`} key={appointment.id}>
                        <div className="crm-appointment-avatar">
                          {appointment.specialist_avatar ? (
                            <img src={appointment.specialist_avatar} alt="" />
                          ) : (
                            <span>{getClientInitials(appointment.specialist_name)}</span>
                          )}
                        </div>
                        <div className="crm-appointment-content">
                          <div className="crm-appointment-topline">
                            <h3>{appointment.specialist_name || 'Специалист'}</h3>
                            <em>{getAppointmentStatus(appointment.status)}</em>
                          </div>
                          <p>{appointment.service_name || appointment.specialization || 'Консультация'}</p>
                          <div className="crm-appointment-meta">
                            <span><CalendarCheck size={14} /> {formatDate(appointment.appointment_date)}</span>
                            <span><Clock3 size={14} /> {String(appointment.appointment_time || '').slice(0, 5)}</span>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="crm-empty-state">
                    <CalendarCheck size={44} />
                    <h3>Консультаций пока нет</h3>
                    <p>Выберите специалиста и удобное время — запись появится здесь автоматически.</p>
                  </div>
                )}
              </section>
            </motion.section>
          )}

          {activeProfileTab === 'progress' && (
            <motion.section
              key="progress"
              className="crm-tab-panel crm-progress-layout"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <section className="crm-panel week-card crm-progress-card">
                <div className="crm-panel-head">
                  <div>
                    <span className="section-eyebrow">Прогресс</span>
                    <h2>Ритм дневника за неделю</h2>
                    <p>Это не оценка и не диагноз — только спокойное самонаблюдение.</p>
                  </div>
                  <TrendingUp size={21} />
                </div>
                <div className="week-chart" aria-label="Активность дневника за 7 дней">
                  {weekData.map((day) => {
                    const mood = day.mood || getMoodById('normal');
                    return (
                      <div className="week-day" key={day.key} style={{ '--mood-color': mood.color, '--mood-rgb': mood.rgb }}>
                        <span className="week-bar" style={{ height: `${day.height}px` }}>
                          {day.count > 0 && <span />}
                        </span>
                        <strong>{day.label}</strong>
                        <small>{day.day}</small>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="crm-panel crm-insights-panel">
                <div className="crm-panel-head compact">
                  <div>
                    <span className="section-eyebrow">Наблюдения</span>
                    <h2>Что повторяется</h2>
                  </div>
                  <HeartHandshake size={21} />
                </div>
                <div className="crm-summary-metrics wide">
                  <article><strong>{weeklyEntryCount}</strong><span>записей за 7 дней</span></article>
                  <article><strong>{averageAnxiety ?? '—'}</strong><span>средняя тревога</span></article>
                  <article><strong>{averageEnergy ?? '—'}</strong><span>средняя энергия</span></article>
                  <article><strong>{importantNotes.length}</strong><span>тем к встрече</span></article>
                </div>
                <div className="crm-tag-cloud">
                  {topTags.length ? topTags.map((item) => (
                    <span key={item.tag}><Hash size={13} /> {item.tag} · {item.count}</span>
                  )) : <p>Добавляйте теги в записях — здесь появятся повторяющиеся темы.</p>}
                </div>
                <div className="room-insight-card crm-soft-observation">
                  <div className="insight-icon"><HeartHandshake size={22} /></div>
                  <h2>Мягкое наблюдение</h2>
                  <p>
                    {weeklyEntryCount >= 3
                      ? `За неделю чаще всего проявлялось состояние «${mostFrequentMood.label.toLowerCase()}». Можно обсудить, что влияет на это состояние и что помогает восстановиться.`
                      : 'Попробуйте сделать несколько записей подряд — так проще увидеть, что поддерживает вас, а что забирает силы.'}
                  </p>
                </div>
              </section>
            </motion.section>
          )}

          {activeProfileTab === 'profile' && (
            <motion.section
              key="profile"
              className="crm-tab-panel"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <section className="crm-panel crm-profile-panel">
                <div className="crm-panel-head">
                  <div>
                    <span className="section-eyebrow">Профиль</span>
                    <h2>Личные данные</h2>
                    <p>Эти данные нужны для корректной записи и связи внутри сервиса.</p>
                  </div>
                  <button type="button" className="profile-primary-btn" onClick={openProfileEditor}>
                    Редактировать <UserRound size={16} />
                  </button>
                </div>

                <div className="crm-profile-grid">
                  <article><span>Имя</span><strong>{user?.name || 'Не указано'}</strong></article>
                  <article><span>Email</span><strong>{user?.email || 'Не указан'}</strong></article>
                  <article><span>Телефон</span><strong>{user?.phone || user?.phone_number || 'Не указан'}</strong></article>
                  <article><span>Роль</span><strong>{user?.role === 'specialist' ? 'Специалист' : 'Пользователь'}</strong></article>
                </div>

                <div className="crm-privacy-note">
                  <ShieldCheck size={20} />
                  <p>Ваши дневниковые записи используются как личный инструмент самонаблюдения. Вы сами решаете, какие темы отмечать для консультации.</p>
                </div>
              </section>
            </motion.section>
          )}
        </AnimatePresence>
      </motion.div>
    </main>
  );
}

export default Profile;
