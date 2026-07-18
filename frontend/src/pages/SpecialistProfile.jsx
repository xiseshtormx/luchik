import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpenCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  HeartHandshake,
  Mail,
  MessageSquareText,
  Phone,
  ShieldCheck,
  Star,
  UserRound,
} from 'lucide-react';
import '../styles/specialist-profile.css';

const API_BASE = (import.meta.env.VITE_API_URL || '/backend').replace(/\/$/, '');

const DEFAULT_SPECIALIST = {
  id: 0,
  user_id: 0,
  name: 'Специалист Лучика',
  photo: '',
  specialization: 'Индивидуальные консультации',
  description: 'Помогает бережно разобраться в запросе и подобрать комфортный темп работы.',
  education: 'Информация об образовании уточняется.',
  experience: 0,
  price: 0,
  rating: 0,
  reviews: 0,
  tags: ['консультация'],
  online: false,
  completedAppointments: 0,
  publicReviews: [],
};

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDateValue(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return formatLocalDate(date);
}

function getDateOptions() {
  return [0, 1, 2, 3, 4, 5].map(offset => {
    const date = new Date();
    date.setDate(date.getDate() + offset);

    return {
      value: formatLocalDate(date),
      day: offset === 0 ? 'Сегодня' : offset === 1 ? 'Завтра' : date.toLocaleDateString('ru-RU', { weekday: 'short' }),
      date: date.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' }).replace('.', ''),
    };
  });
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch (error) {
    return null;
  }
}


function toArray(value) {
  if (Array.isArray(value)) return value.map(String).map(item => item.trim()).filter(Boolean);
  if (typeof value === 'string') return value.split(',').map(item => item.trim()).filter(Boolean);
  return [];
}

function normalizeSpecialist(specialist) {
  const tags = toArray(specialist.tags || specialist.specialization);

  return {
    ...DEFAULT_SPECIALIST,
    ...specialist,
    id: Number(specialist.id || specialist.specialist_id || 0),
    user_id: Number(specialist.user_id || 0),
    photo: specialist.photo || specialist.avatar || '',
    rating: Number(specialist.rating || 0),
    reviews: Number(specialist.reviews || specialist.reviews_count || 0),
    price: Number(specialist.price || specialist.price_per_hour || 0),
    experience: Number(specialist.experience || 0),
    completedAppointments: Number(specialist.completedAppointments || specialist.completed_appointments || 0),
    tags: tags.length ? tags : ['консультация'],
    publicReviews: Array.isArray(specialist.publicReviews || specialist.public_reviews)
      ? specialist.publicReviews || specialist.public_reviews
      : [],
  };
}

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  return parts.length ? parts.slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') : 'Л';
}

function formatPrice(price) {
  if (!price) return 'Стоимость уточняется';
  return new Intl.NumberFormat('ru-RU').format(price) + ' ₽';
}

function pluralizeYears(value) {
  const number = Math.abs(Number(value));
  const last = number % 10;
  const lastTwo = number % 100;

  if (lastTwo >= 11 && lastTwo <= 14) return 'лет';
  if (last === 1) return 'год';
  if (last >= 2 && last <= 4) return 'года';
  return 'лет';
}

function pluralizeReviews(value) {
  const number = Math.abs(Number(value));
  const last = number % 10;
  const lastTwo = number % 100;

  if (lastTwo >= 11 && lastTwo <= 14) return 'отзывов';
  if (last === 1) return 'отзыв';
  if (last >= 2 && last <= 4) return 'отзыва';
  return 'отзывов';
}

function getStoredSpecialistId(fallbackId) {
  return fallbackId || Number(localStorage.getItem('luchik:selected-specialist-id') || 0);
}

function isAuthenticated() {
  return Boolean(localStorage.getItem('user') && localStorage.getItem('isAuthenticated') === 'true');
}

function SpecialistProfile({ setPage, specialistId }) {
  const [specialist, setSpecialist] = useState(() => {
    try {
      const preview = JSON.parse(localStorage.getItem('luchik:selected-specialist-preview') || 'null');
      return preview ? normalizeSpecialist(preview) : null;
    } catch (error) {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDate, setSelectedDate] = useState(getDateValue(0));
  const [selectedTime, setSelectedTime] = useState('');
  const [clientForm, setClientForm] = useState({ name: '', phone: '', email: '', comment: '' });
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [slotsError, setSlotsError] = useState('');
  const [availabilityVersion, setAvailabilityVersion] = useState(0);
  const bookingRef = useRef(null);

  const activeId = getStoredSpecialistId(specialistId);
  const dateOptions = useMemo(() => getDateOptions(), []);

  useEffect(() => {
    if (!activeId) {
      setLoading(false);
      setError('Специалист не выбран. Вернитесь в каталог и откройте профиль заново.');
      return undefined;
    }

    let isMounted = true;
    setLoading(true);
    setError('');

    fetch(`${API_BASE}/get-specialist.php?id=${encodeURIComponent(activeId)}`, { credentials: 'include' })
      .then(async (response) => {
        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Не удалось загрузить профиль специалиста');
        }

        if (isMounted) {
          const normalized = normalizeSpecialist(data.specialist);
          setSpecialist(normalized);
          localStorage.setItem('luchik:selected-specialist-preview', JSON.stringify(normalized));
        }
      })
      .catch((fetchError) => {
        console.error('Specialist profile load error:', fetchError);
        if (isMounted) {
          setError('Не удалось загрузить профиль специалиста. Попробуйте открыть каталог заново.');
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [activeId]);

  const scrollToBooking = useCallback(() => {
    bookingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  useEffect(() => {
    if (!activeId || !selectedDate) return undefined;

    const controller = new AbortController();
    setSlotsLoading(true);
    setSlotsError('');

    fetch(`${API_BASE}/get-availability.php?specialist_id=${encodeURIComponent(activeId)}&date=${encodeURIComponent(selectedDate)}`, {
      credentials: 'include',
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || 'Не удалось загрузить расписание');
        setAvailableSlots(Array.isArray(data.slots) ? data.slots : []);
        setSelectedTime(prev => (data.slots?.includes(prev) ? prev : ''));
      })
      .catch((availabilityError) => {
        if (availabilityError.name === 'AbortError') return;
        console.error('Availability load error:', availabilityError);
        setAvailableSlots([]);
        setSlotsError(availabilityError.message || 'Не удалось проверить свободное время.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setSlotsLoading(false);
      });

    return () => controller.abort();
  }, [activeId, availabilityVersion, selectedDate]);

  useEffect(() => {
    const storedUser = getStoredUser();
    const draftKey = activeId ? `luchik:booking-draft:${activeId}` : '';
    let draft = null;

    try {
      draft = draftKey ? JSON.parse(localStorage.getItem(draftKey) || 'null') : null;
    } catch (error) {
      draft = null;
    }

    setClientForm(prev => ({
      name: draft?.name || prev.name || storedUser?.name || '',
      phone: draft?.phone || prev.phone || storedUser?.phone || '',
      email: draft?.email || prev.email || storedUser?.email || '',
      comment: draft?.comment || prev.comment || '',
    }));

    if (draft?.date) setSelectedDate(draft.date);
    if (draft?.time) setSelectedTime(draft.time);
  }, [activeId]);

  useEffect(() => {
    if (loading || !specialist) return;

    const target = localStorage.getItem('luchik:profile-scroll-target');
    if (target !== 'booking') return;

    localStorage.removeItem('luchik:profile-scroll-target');
    window.setTimeout(() => scrollToBooking(), 170);
  }, [loading, specialist, scrollToBooking]);

  const approachItems = useMemo(() => {
    const tags = specialist?.tags || [];
    const base = tags.slice(0, 4).map(tag => ({ title: tag, text: 'Можно обсудить на консультации и уточнить подход в личном темпе.' }));

    return base.length ? base : [
      { title: 'Первичная консультация', text: 'Разбор запроса и определение комфортного формата работы.' },
      { title: 'План поддержки', text: 'Пошаговое движение без давления и резких решений.' },
    ];
  }, [specialist]);

  const handleBack = () => {
    setPage('specialists');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBook = () => {
    scrollToBooking();
  };

  const handleClientFieldChange = (event) => {
    const { name, value } = event.target;
    setClientForm(prev => ({ ...prev, [name]: value }));
    setBookingError('');
  };

  const saveBookingDraft = () => {
    if (!activeId) return;

    localStorage.setItem(`luchik:booking-draft:${activeId}`, JSON.stringify({
      ...clientForm,
      date: selectedDate,
      time: selectedTime,
    }));
  };

  const handleBookingSubmit = async (event) => {
    event.preventDefault();

    if (!selectedDate || !selectedTime) {
      setBookingError('Выберите дату и свободное время консультации.');
      return;
    }

    if (!clientForm.name.trim()) {
      setBookingError('Укажите имя, чтобы специалист видел, к кому назначена консультация.');
      return;
    }

    if (!isAuthenticated()) {
      saveBookingDraft();
      localStorage.setItem('redirectAfterLogin', 'specialist-profile');
      localStorage.setItem('luchik:selected-specialist-id', String(current.id));
      localStorage.setItem('luchik:selected-specialist-preview', JSON.stringify(current));
      localStorage.setItem('luchik:profile-scroll-target', 'booking');
      setPage('auth');
      return;
    }

    const user = getStoredUser();
    if (!user?.id) {
      setBookingError('Не удалось определить пользователя. Войдите в аккаунт ещё раз.');
      return;
    }

    const notes = [
      `Имя: ${clientForm.name.trim()}`,
      clientForm.phone.trim() ? `Телефон: ${clientForm.phone.trim()}` : '',
      clientForm.email.trim() ? `Email: ${clientForm.email.trim()}` : '',
      clientForm.comment.trim() ? `Запрос: ${clientForm.comment.trim()}` : '',
    ].filter(Boolean).join('\n');

    setBookingLoading(true);
    setBookingError('');
    setBookingSuccess(false);

    try {
      const response = await fetch(`${API_BASE}/book-appointment.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          client_id: user.id,
          specialist_id: current.id,
          date: selectedDate,
          time: selectedTime,
          service_id: 1,
          notes,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Не удалось создать запись');
      }

      setBookingSuccess(true);
      setSelectedTime('');
      setAvailabilityVersion(version => version + 1);
      if (activeId) localStorage.removeItem(`luchik:booking-draft:${activeId}`);
    } catch (bookingSubmitError) {
      console.error('Profile booking error:', bookingSubmitError);
      setBookingError(bookingSubmitError.message || 'Не удалось подтвердить запись. Попробуйте позже.');
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading && !specialist) {
    return (
      <main className="specialist-profile-page specialist-profile-loading" aria-busy="true">
        <div className="specialist-profile-container">
          <div className="specialist-profile-state">
            <div className="specialist-profile-spinner" aria-hidden="true" />
            <h1>Загружаем профиль</h1>
            <p>Получаем данные специалиста из базы.</p>
          </div>
        </div>
      </main>
    );
  }

  if (error && !specialist) {
    return (
      <main className="specialist-profile-page">
        <div className="specialist-profile-container">
          <div className="specialist-profile-state">
            <h1>Профиль не найден</h1>
            <p>{error}</p>
            <button type="button" onClick={handleBack}>Вернуться в каталог</button>
          </div>
        </div>
      </main>
    );
  }

  const current = specialist || DEFAULT_SPECIALIST;

  return (
    <motion.main
      className="specialist-profile-page"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.34 }}
    >
      <div className="profile-bg profile-bg-one" aria-hidden="true" />
      <div className="profile-bg profile-bg-two" aria-hidden="true" />

      <div className="specialist-profile-container">
        <button type="button" className="profile-back-btn" onClick={handleBack}>
          <ArrowLeft size={18} /> Назад к каталогу
        </button>

        {error && (
          <div className="profile-soft-notice" role="status">
            Показываем сохранённые данные. Актуальная информация обновится после восстановления соединения.
          </div>
        )}

        <section className="profile-hero-card">
          <div className="profile-photo-panel">
            {current.photo ? (
              <img src={current.photo} alt={current.name} />
            ) : (
              <span className="profile-photo-fallback" role="img" aria-label={current.name}>
                {getInitials(current.name)}
              </span>
            )}
            {current.online && <span className="profile-online"><span /> Онлайн</span>}
          </div>

          <div className="profile-main-info">
            <span className="profile-kicker"><ShieldCheck size={16} /> Профиль специалиста</span>
            <h1>{current.name}</h1>
            <p className="profile-specialization">{current.specialization}</p>
            <p className="profile-description">{current.description}</p>

            <div className="profile-tags" aria-label="Направления работы">
              {current.tags.map(tag => <span key={tag}>{tag}</span>)}
            </div>
          </div>

          <aside className="profile-book-card">
            <div className="profile-price">
              <span>Стоимость</span>
              <strong>{formatPrice(current.price)}</strong>
              <small>за консультацию 50 минут</small>
            </div>

            <div className="profile-rating-row">
              <span><Star size={16} fill="currentColor" /> {current.rating ? current.rating.toFixed(1) : '—'}</span>
              <span>{current.reviews} {pluralizeReviews(current.reviews)}</span>
            </div>

            <button type="button" className="profile-book-btn" onClick={handleBook}>
              Записаться <ArrowRight size={17} />
            </button>
          </aside>
        </section>

        <section className="profile-facts-grid" aria-label="Ключевая информация">
          <article>
            <Award size={19} />
            <span>Опыт</span>
            <strong>{current.experience} {pluralizeYears(current.experience)}</strong>
          </article>
          <article>
            <CalendarDays size={19} />
            <span>Формат</span>
            <strong>Онлайн, 50 минут</strong>
          </article>
          <article>
            <CheckCircle2 size={19} />
            <span>Записей проведено</span>
            <strong>{current.completedAppointments || '—'}</strong>
          </article>
        </section>

        <section className="profile-content-grid">
          <div className="profile-content-main">
            <article className="profile-section-card">
              <h2><HeartHandshake size={21} /> Как проходит работа</h2>
              <p>
                На первой консультации специалист помогает уточнить запрос, определить цель встречи
                и выбрать спокойный темп дальнейшей работы. Формат подходит для онлайн-записи без звонков
                и лишнего давления.
              </p>
            </article>

            <article className="profile-section-card">
              <h2><BookOpenCheck size={21} /> Образование и подготовка</h2>
              <p>{current.education}</p>
            </article>

            <article className="profile-section-card">
              <h2>С чем можно обратиться</h2>
              <div className="profile-approach-grid">
                {approachItems.map(item => (
                  <div key={item.title}>
                    <strong>{item.title}</strong>
                    <p>{item.text}</p>
                  </div>
                ))}
              </div>
            </article>
          </div>

          <aside className="profile-side-column">
            <article className="profile-sticky-card">
              <h2>Перед записью</h2>
              <ul>
                <li><Clock3 size={16} /> Выберите свободную дату и время.</li>
                <li><ShieldCheck size={16} /> Данные профиля берутся из базы сервиса.</li>
                <li><HeartHandshake size={16} /> После записи консультация появится в личном кабинете.</li>
              </ul>
              <button type="button" onClick={handleBook}>Перейти к записи</button>
            </article>
          </aside>
        </section>

        <section id="booking" ref={bookingRef} className="profile-booking-section" aria-labelledby="booking-title">
          <div className="booking-copy">
            <span className="profile-kicker"><CalendarDays size={16} /> Онлайн-запись</span>
            <h2 id="booking-title">Запись к специалисту</h2>
            <p>
              Выберите дату и время консультации. Контактные данные подтянутся из личного кабинета,
              но их можно уточнить перед отправкой заявки.
            </p>

            <div className="booking-summary-card">
              {current.photo ? (
                <img className="booking-summary-avatar" src={current.photo} alt="" />
              ) : (
                <span className="booking-summary-avatar booking-summary-avatar-fallback" aria-hidden="true">
                  {getInitials(current.name)}
                </span>
              )}
              <div>
                <strong>{current.name}</strong>
                <span>{formatPrice(current.price)} · 50 минут · онлайн</span>
              </div>
            </div>
          </div>

          <form className="profile-booking-form" onSubmit={handleBookingSubmit}>
            <div className="booking-form-block">
              <h3>Дата консультации</h3>
              <div className="profile-date-grid" aria-label="Выбор даты консультации">
                {dateOptions.map(option => (
                  <button
                    type="button"
                    key={option.value}
                    className={selectedDate === option.value ? 'is-active' : ''}
                    onClick={() => {
                      setSelectedDate(option.value);
                      setSelectedTime('');
                      setBookingError('');
                    }}
                  >
                    <span>{option.day}</span>
                    <strong>{option.date}</strong>
                  </button>
                ))}
              </div>
            </div>

            <div className="booking-form-block">
              <h3>Свободное время</h3>
              {slotsLoading && <div className="booking-slots-state" role="status">Проверяем расписание...</div>}
              {!slotsLoading && slotsError && (
                <div className="booking-slots-state is-error" role="alert">
                  <span>{slotsError}</span>
                  <button type="button" onClick={() => setAvailabilityVersion(version => version + 1)}>Повторить</button>
                </div>
              )}
              {!slotsLoading && !slotsError && availableSlots.length === 0 && (
                <div className="booking-slots-state" role="status">На эту дату свободного времени нет. Выберите другой день.</div>
              )}
              {!slotsLoading && !slotsError && availableSlots.length > 0 && (
                <div className="profile-time-grid" aria-label="Выбор времени консультации">
                  {availableSlots.map(time => (
                  <button
                    type="button"
                    key={time}
                    className={selectedTime === time ? 'is-active' : ''}
                    onClick={() => {
                      setSelectedTime(time);
                      setBookingError('');
                    }}
                  >
                    {time}
                  </button>
                  ))}
                </div>
              )}
            </div>

            <div className="booking-fields-grid">
              <label className="booking-field">
                <span><UserRound size={15} /> Имя</span>
                <input
                  type="text"
                  name="name"
                  value={clientForm.name}
                  onChange={handleClientFieldChange}
                  placeholder="Как к вам обращаться"
                  autoComplete="name"
                />
              </label>

              <label className="booking-field">
                <span><Phone size={15} /> Телефон</span>
                <input
                  type="tel"
                  name="phone"
                  value={clientForm.phone}
                  onChange={handleClientFieldChange}
                  placeholder="Для связи при необходимости"
                  autoComplete="tel"
                />
              </label>

              <label className="booking-field booking-field-wide">
                <span><Mail size={15} /> Email</span>
                <input
                  type="email"
                  name="email"
                  value={clientForm.email}
                  onChange={handleClientFieldChange}
                  placeholder="name@example.ru"
                  autoComplete="email"
                />
              </label>

              <label className="booking-field booking-field-wide">
                <span><MessageSquareText size={15} /> Кратко о запросе</span>
                <textarea
                  name="comment"
                  value={clientForm.comment}
                  onChange={handleClientFieldChange}
                  placeholder="Можно написать, с чем хотите обратиться. Это необязательно."
                  rows="4"
                />
              </label>
            </div>

            {bookingError && <div className="profile-booking-message is-error">{bookingError}</div>}
            {bookingSuccess && (
              <div className="profile-booking-message is-success">
                <Check size={20} />
                <div>
                  <strong>Запись создана</strong>
                  <span>Она появится в личном кабинете. Специалист увидит выбранное время.</span>
                </div>
              </div>
            )}

            <button type="submit" className="profile-booking-submit" disabled={bookingLoading}>
              {bookingLoading ? 'Отправляем запись...' : isAuthenticated() ? 'Подтвердить запись' : 'Войти и продолжить запись'}
              {!bookingLoading && <ArrowRight size={17} />}
            </button>
          </form>
        </section>

        {current.publicReviews.length > 0 && (
          <section className="profile-reviews-section">
            <h2>Отзывы пользователей</h2>
            <div className="profile-reviews-grid">
              {current.publicReviews.slice(0, 3).map(review => (
                <article key={review.id}>
                  <span><Star size={15} fill="currentColor" /> {Number(review.rating || 0).toFixed(1)}</span>
                  <p>{review.text}</p>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </motion.main>
  );
}

export default SpecialistProfile;
