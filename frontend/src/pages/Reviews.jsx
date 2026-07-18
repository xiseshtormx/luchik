import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import '../styles/reviews.css';
import { useReveal } from '../hooks/useReveal';

const API_BASE = 'http://localhost:3000/backend';
const PAGE_SIZE = 6;

const ratingFilters = [
  { value: 'all', label: 'Все отзывы' },
  { value: '5', label: '5 звёзд' },
  { value: '4', label: '4+ звезды' },
];

const trustItems = [
  {
    icon: 'fas fa-heart-circle-check',
    title: 'Реальный опыт',
    text: 'На странице появляются отзывы людей, которые поделились своим впечатлением после взаимодействия с сервисом.',
  },
  {
    icon: 'fas fa-shield-heart',
    title: 'Проверка перед публикацией',
    text: 'Мы просматриваем новые отзывы перед публикацией, чтобы сохранить спокойную и безопасную атмосферу.',
  },
  {
    icon: 'fas fa-user-lock',
    title: 'Бережная приватность',
    text: 'Пользователь может оставить отзыв анонимно — без лишнего раскрытия личной информации.',
  },
];

const defaultStats = {
  total: 0,
  averageRating: 0,
  verifiedCount: 0,
  specialistsCount: 0,
};

const initialFormState = {
  specialistId: '',
  rating: 5,
  text: '',
  isAnonymous: false,
};

const createMotion = (shouldReduceMotion) => ({
  section: {
    hidden: { opacity: 0, y: shouldReduceMotion ? 0 : 26 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: shouldReduceMotion ? 0.01 : 0.48, ease: [0.22, 1, 0.36, 1] },
    },
  },
  list: {
    hidden: {},
    visible: {
      transition: { staggerChildren: shouldReduceMotion ? 0 : 0.06 },
    },
  },
  item: {
    hidden: { opacity: 0, y: shouldReduceMotion ? 0 : 22, scale: shouldReduceMotion ? 1 : 0.98 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: shouldReduceMotion ? 0.01 : 0.4, ease: [0.22, 1, 0.36, 1] },
    },
  },
});

function getStoredUser() {
  try {
    const rawUser = localStorage.getItem('user');
    if (rawUser) {
      return JSON.parse(rawUser);
    }

    const userId = localStorage.getItem('user_id') || localStorage.getItem('userId');
    const userName = localStorage.getItem('user_name') || localStorage.getItem('userName');
    const userEmail = localStorage.getItem('user_email') || localStorage.getItem('userEmail');

    if (!userId) {
      return null;
    }

    return {
      id: Number(userId),
      name: userName || 'Пользователь',
      email: userEmail || '',
    };
  } catch {
    return null;
  }
}

function formatDate(dateValue) {
  if (!dateValue) {
    return 'недавно';
  }

  const date = new Date(dateValue.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) {
    return dateValue;
  }

  return new Intl.DateTimeFormat('ru-RU', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function getInitials(name) {
  if (!name) {
    return 'Л';
  }

  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

function Stars({ rating, interactive = false, onChange }) {
  return (
    <div className={`reviews-stars ${interactive ? 'is-interactive' : ''}`} aria-label={`Оценка ${rating} из 5`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const isFilled = star <= rating;

        if (interactive) {
          return (
            <button
              type="button"
              key={star}
              className={`reviews-star-btn ${isFilled ? 'is-filled' : ''}`}
              aria-label={`Поставить ${star} ${star === 1 ? 'звезду' : 'звёзд'}`}
              onClick={() => onChange(star)}
            >
              <i className="fas fa-star" aria-hidden="true" />
            </button>
          );
        }

        return <i key={star} className={`fas fa-star ${isFilled ? 'is-filled' : ''}`} aria-hidden="true" />;
      })}
    </div>
  );
}

function SkeletonCard() {
  return (
    <article className="review-card review-card-skeleton" aria-hidden="true">
      <div className="skeleton-line skeleton-avatar" />
      <div className="skeleton-block">
        <div className="skeleton-line skeleton-title" />
        <div className="skeleton-line skeleton-small" />
      </div>
      <div className="skeleton-line skeleton-text" />
      <div className="skeleton-line skeleton-text short" />
      <div className="skeleton-line skeleton-footer" />
    </article>
  );
}

function Reviews({ setPage }) {
  useReveal();

  const shouldReduceMotion = useReducedMotion();
  const motionConfig = useMemo(() => createMotion(shouldReduceMotion), [shouldReduceMotion]);

  const [reviews, setReviews] = useState([]);
  const [specialists, setSpecialists] = useState([]);
  const [stats, setStats] = useState(defaultStats);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selectedRating, setSelectedRating] = useState('all');
  const [selectedSpecialist, setSelectedSpecialist] = useState('all');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formState, setFormState] = useState(initialFormState);
  const [formStatus, setFormStatus] = useState({ type: '', message: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const user = useMemo(() => getStoredUser(), []);

  const fetchReviews = useCallback(async () => {
    setIsLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_BASE}/get-reviews.php`, {
        credentials: 'include',
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Не удалось загрузить отзывы');
      }

      setReviews(Array.isArray(data.reviews) ? data.reviews : []);
      setStats({
        total: Number(data.stats?.total || 0),
        averageRating: Number(data.stats?.averageRating || 0),
        verifiedCount: Number(data.stats?.verifiedCount || 0),
        specialistsCount: Number(data.stats?.specialistsCount || 0),
      });
    } catch (requestError) {
      console.error('Reviews request failed:', requestError);
      setError('Не удалось обновить отзывы. Попробуйте немного позже.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchSpecialists = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/get-specialists.php`, {
        credentials: 'include',
      });
      const data = await response.json();

      if (data.success && Array.isArray(data.specialists)) {
        setSpecialists(data.specialists);
      }
    } catch {
      setSpecialists([]);
    }
  }, []);

  useEffect(() => {
    fetchReviews();
    fetchSpecialists();
  }, [fetchReviews, fetchSpecialists]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((review) => {
      const rating = Number(review.rating || 0);
      const matchesRating =
        selectedRating === 'all' ||
        (selectedRating === '5' && rating === 5) ||
        (selectedRating === '4' && rating >= 4);
      const matchesSpecialist =
        selectedSpecialist === 'all' || String(review.specialist_id) === String(selectedSpecialist);

      return matchesRating && matchesSpecialist;
    });
  }, [reviews, selectedRating, selectedSpecialist]);

  const displayedReviews = filteredReviews.slice(0, visibleCount);
  const hasMore = visibleCount < filteredReviews.length;

  const heroStats = useMemo(
    () => [
      {
        value: stats.total,
        suffix: '',
        label: 'опубликованных отзывов',
        icon: 'fas fa-comments',
      },
      {
        value: stats.averageRating.toFixed(1),
        suffix: '/5',
        label: 'средняя оценка',
        icon: 'fas fa-star',
      },
      {
        value: stats.verifiedCount,
        suffix: '',
        label: 'связаны с записью',
        icon: 'fas fa-circle-check',
      },
    ],
    [stats]
  );

  const handlePointerMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;

    event.currentTarget.style.setProperty('--pointer-x', `${x}%`);
    event.currentTarget.style.setProperty('--pointer-y', `${y}%`);
  };

  const handleLoadMore = () => {
    setIsLoadingMore(true);
    window.setTimeout(() => {
      setVisibleCount((currentCount) => currentCount + PAGE_SIZE);
      setIsLoadingMore(false);
    }, 260);
  };

  const resetFilters = () => {
    setSelectedRating('all');
    setSelectedSpecialist('all');
    setVisibleCount(PAGE_SIZE);
  };

  const openReviewForm = () => {
    setFormStatus({ type: '', message: '' });
    setIsFormOpen(true);
  };

  const closeReviewForm = () => {
    if (!isSubmitting) {
      setIsFormOpen(false);
    }
  };

  const handleFormChange = (field, value) => {
    setFormState((currentState) => ({ ...currentState, [field]: value }));
  };

  const handleSubmitReview = async (event) => {
    event.preventDefault();
    setFormStatus({ type: '', message: '' });

    if (!user?.id) {
      setFormStatus({
        type: 'error',
        message: 'Чтобы оставить отзыв, сначала войдите в личный кабинет.',
      });
      return;
    }

    if (!formState.specialistId) {
      setFormStatus({ type: 'error', message: 'Выберите специалиста, с которым была консультация.' });
      return;
    }

    if (formState.text.trim().length < 20) {
      setFormStatus({ type: 'error', message: 'Напишите чуть подробнее: минимум 20 символов.' });
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch(`${API_BASE}/submit-review.php`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.id,
          specialist_id: Number(formState.specialistId),
          rating: Number(formState.rating),
          text: formState.text.trim(),
          is_anonymous: formState.isAnonymous ? 1 : 0,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Не удалось отправить отзыв');
      }

      setFormState(initialFormState);
      setFormStatus({
        type: 'success',
        message: data.message || 'Спасибо! Отзыв отправлен на проверку.',
      });
      fetchReviews();
    } catch (submitError) {
      setFormStatus({
        type: 'error',
        message: submitError.message || 'Не удалось отправить отзыв. Попробуйте позже.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="reviews-page">
      <section className="reviews-hero" aria-labelledby="reviews-title">
        <div className="reviews-orb orb-one" />
        <div className="reviews-orb orb-two" />
        <div className="reviews-container reviews-hero-grid">
          <motion.div
            className="reviews-hero-copy"
            initial="hidden"
            animate="visible"
            variants={motionConfig.section}
          >
            <span className="reviews-kicker">
              <i className="fas fa-heart" aria-hidden="true" />
              Опыт пользователей
            </span>
            <h1 id="reviews-title">Отзывы, которые помогают выбрать специалиста спокойнее</h1>
            <p>
              Здесь собраны впечатления пользователей, которые помогают спокойнее выбрать специалиста и понять,
              как проходит взаимодействие с сервисом. Новые отзывы появляются после бережной проверки.
            </p>
            <div className="reviews-hero-actions" aria-label="Основные действия">
              <motion.button
                type="button"
                className="reviews-btn reviews-btn-primary"
                whileHover={shouldReduceMotion ? undefined : { y: -3 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                onClick={() => setPage?.('specialists')}
              >
                Выбрать специалиста
                <i className="fas fa-arrow-right" aria-hidden="true" />
              </motion.button>
              <motion.button
                type="button"
                className="reviews-btn reviews-btn-secondary"
                whileHover={shouldReduceMotion ? undefined : { y: -3 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                onClick={openReviewForm}
              >
                Оставить отзыв
                <i className="fas fa-pen" aria-hidden="true" />
              </motion.button>
            </div>
          </motion.div>

          <motion.aside
            className="reviews-hero-panel interactive-review-card"
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 34, scale: shouldReduceMotion ? 1 : 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: shouldReduceMotion ? 0.01 : 0.56, delay: shouldReduceMotion ? 0 : 0.06, ease: [0.22, 1, 0.36, 1] }}
            onPointerMove={handlePointerMove}
          >
            <div className="hero-panel-topline">
              <span className="live-dot" />
              Отзывы после консультаций
            </div>
            <div className="hero-rating-circle" aria-label={`Средняя оценка ${stats.averageRating.toFixed(1)} из 5`}>
              <span>{stats.averageRating ? stats.averageRating.toFixed(1) : '—'}</span>
              <small>из 5</small>
            </div>
            <div className="hero-panel-text">
              <strong>Честные впечатления пользователей</strong>
              <p>Если опубликованных отзывов пока нет, мы не заменяем их выдуманными историями.</p>
            </div>
          </motion.aside>
        </div>
      </section>

      <section className="reviews-section reviews-stats-section reveal" aria-label="Статистика отзывов">
        <div className="reviews-container">
          <motion.div className="reviews-stats-grid" initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.3 }} variants={motionConfig.list}>
            {heroStats.map((stat) => (
              <motion.div
                className="reviews-stat-card interactive-review-card"
                key={stat.label}
                variants={motionConfig.item}
                onPointerMove={handlePointerMove}
                whileHover={shouldReduceMotion ? undefined : { y: -5 }}
              >
                <i className={stat.icon} aria-hidden="true" />
                <strong>
                  {stat.value}
                  {stat.suffix}
                </strong>
                <span>{stat.label}</span>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="reviews-section reveal" aria-labelledby="reviews-list-title">
        <div className="reviews-container">
          <div className="reviews-section-header">
            <span className="reviews-kicker">Отзывы клиентов</span>
            <h2 id="reviews-list-title">Что говорят пользователи после консультаций</h2>
            <p>
              Вы можете посмотреть отзывы по оценке или конкретному специалисту — так проще найти опыт, близкий
              к вашему запросу.
            </p>
          </div>

          <div className="reviews-toolbar" aria-label="Фильтры отзывов">
            <div className="reviews-filter-group" role="group" aria-label="Фильтр по рейтингу">
              {ratingFilters.map((filter) => (
                <button
                  type="button"
                  key={filter.value}
                  className={`reviews-filter-chip ${selectedRating === filter.value ? 'is-active' : ''}`}
                  onClick={() => {
                    setSelectedRating(filter.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            <label className="reviews-select-wrap">
              <span>Специалист</span>
              <select
                value={selectedSpecialist}
                onChange={(event) => {
                  setSelectedSpecialist(event.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
              >
                <option value="all">Все специалисты</option>
                {specialists.map((specialist) => (
                  <option key={specialist.id} value={specialist.id}>
                    {specialist.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {isLoading && (
            <div className="reviews-grid" aria-label="Загрузка отзывов">
              {[1, 2, 3].map((item) => (
                <SkeletonCard key={item} />
              ))}
            </div>
          )}

          {!isLoading && error && (
            <div className="reviews-state reviews-state-error" role="alert">
              <i className="fas fa-triangle-exclamation" aria-hidden="true" />
              <h3>Не удалось загрузить отзывы</h3>
              <p>{error}</p>
              <button type="button" className="reviews-btn reviews-btn-secondary" onClick={fetchReviews}>
                Повторить
              </button>
            </div>
          )}

          {!isLoading && !error && displayedReviews.length > 0 && (
            <motion.div className="reviews-grid" initial="hidden" animate="visible" variants={motionConfig.list}>
              <AnimatePresence initial={false}>
                {displayedReviews.map((review) => (
                  <motion.article
                    className="review-card interactive-review-card"
                    key={review.id}
                    variants={motionConfig.item}
                    layout
                    onPointerMove={handlePointerMove}
                    whileHover={shouldReduceMotion ? undefined : { y: -7 }}
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
                  >
                    <div className="review-card-glow" aria-hidden="true" />
                    <div className="review-card-header">
                      <div className="review-user-block">
                        <div className="review-avatar" aria-hidden="true">
                          {getInitials(review.user_name)}
                        </div>
                        <div>
                          <h3>{review.user_name || 'Пользователь Лучика'}</h3>
                          <span>{review.is_anonymous ? 'анонимно' : 'пользователь сервиса'}</span>
                        </div>
                      </div>
                      {Boolean(Number(review.is_verified)) && (
                        <span className="review-verified">
                          <i className="fas fa-circle-check" aria-hidden="true" />
                          консультация подтверждена
                        </span>
                      )}
                    </div>

                    <div className="review-rating-row">
                      <Stars rating={Number(review.rating || 0)} />
                      <span>{formatDate(review.created_at)}</span>
                    </div>

                    <blockquote>“{review.text}”</blockquote>

                    <div className="review-card-footer">
                      <span>
                        Специалист: <strong>{review.specialist_name || 'не указан'}</strong>
                      </span>
                      <button
                        type="button"
                        className="review-mini-action"
                        onClick={() => setPage?.('specialists')}
                      >
                        Смотреть специалистов
                        <i className="fas fa-arrow-right" aria-hidden="true" />
                      </button>
                    </div>
                  </motion.article>
                ))}
              </AnimatePresence>
            </motion.div>
          )}

          {!isLoading && !error && filteredReviews.length === 0 && (
            <div className="reviews-state reviews-state-empty">
              <i className="fas fa-comment-slash" aria-hidden="true" />
              <h3>Пока нет опубликованных отзывов</h3>
              <p>
                Пока никто не оставил отзыв, доступный для публикации. Вы можете поделиться своим опытом и помочь
                другим людям сделать выбор спокойнее.
              </p>
              <div className="reviews-state-actions">
                <button type="button" className="reviews-btn reviews-btn-primary" onClick={openReviewForm}>
                  Оставить отзыв
                  <i className="fas fa-pen" aria-hidden="true" />
                </button>
                {(selectedRating !== 'all' || selectedSpecialist !== 'all') && (
                  <button type="button" className="reviews-btn reviews-btn-secondary" onClick={resetFilters}>
                    Сбросить фильтры
                  </button>
                )}
              </div>
            </div>
          )}

          {hasMore && !isLoading && !error && (
            <div className="reviews-load-more">
              <motion.button
                type="button"
                className="reviews-btn reviews-btn-secondary"
                onClick={handleLoadMore}
                disabled={isLoadingMore}
                whileHover={shouldReduceMotion ? undefined : { y: -3 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
              >
                {isLoadingMore ? 'Показываем…' : 'Показать ещё'}
                <i className="fas fa-chevron-down" aria-hidden="true" />
              </motion.button>
            </div>
          )}
        </div>
      </section>

      <section className="reviews-section reveal" aria-labelledby="reviews-trust-title">
        <div className="reviews-container reviews-trust-grid">
          <div className="reviews-section-header reviews-section-header-left">
            <span className="reviews-kicker">Как устроено доверие</span>
            <h2 id="reviews-trust-title">Доверие строится на бережности и честности</h2>
            <p>
              Мы не публикуем отзывы автоматически: сначала они проходят проверку, а пользователь может выбрать
              анонимный формат. Так страница остаётся спокойной, полезной и безопасной для всех.
            </p>
          </div>
          <motion.div className="reviews-trust-list" initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }} variants={motionConfig.list}>
            {trustItems.map((item) => (
              <motion.article
                className="reviews-trust-card interactive-review-card"
                key={item.title}
                variants={motionConfig.item}
                onPointerMove={handlePointerMove}
                whileHover={shouldReduceMotion ? undefined : { y: -5 }}
              >
                <span>
                  <i className={item.icon} aria-hidden="true" />
                </span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </motion.article>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="reviews-section reveal" aria-labelledby="reviews-cta-title">
        <div className="reviews-container">
          <div className="reviews-cta interactive-review-card" onPointerMove={handlePointerMove}>
            <span className="reviews-kicker">Ваш опыт важен</span>
            <h2 id="reviews-cta-title">Помогите другим выбрать специалиста бережнее</h2>
            <p>
              Отзыв не появляется на странице сразу: сначала он проходит проверку. Так мы сохраняем уважительный
              тон, приватность и доверие к сервису.
            </p>
            <div className="reviews-cta-actions">
              <button type="button" className="reviews-btn reviews-btn-primary" onClick={openReviewForm}>
                Оставить отзыв
                <i className="fas fa-arrow-right" aria-hidden="true" />
              </button>
              <button type="button" className="reviews-btn reviews-btn-ghost" onClick={() => setPage?.('specialists')}>
                Перейти к специалистам
              </button>
            </div>
          </div>
        </div>
      </section>

      <AnimatePresence>
        {isFormOpen && (
          <motion.div
            className="reviews-modal-backdrop"
            role="presentation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={closeReviewForm}
          >
            <motion.div
              className="reviews-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="review-form-title"
              initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 28, scale: shouldReduceMotion ? 1 : 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: shouldReduceMotion ? 0 : 18, scale: shouldReduceMotion ? 1 : 0.96 }}
              transition={{ duration: shouldReduceMotion ? 0.01 : 0.32, ease: [0.22, 1, 0.36, 1] }}
              onMouseDown={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                className="reviews-modal-close"
                aria-label="Закрыть форму отзыва"
                onClick={closeReviewForm}
              >
                <i className="fas fa-xmark" aria-hidden="true" />
              </button>

              <div className="reviews-modal-header">
                <span className="reviews-kicker">Новый отзыв</span>
                <h2 id="review-form-title">Расскажите о консультации</h2>
                <p>После проверки отзыв появится на странице, если он соответствует правилам сервиса.</p>
              </div>

              <form className="reviews-form" onSubmit={handleSubmitReview}>
                <label className="reviews-field">
                  <span>Специалист</span>
                  <select
                    value={formState.specialistId}
                    onChange={(event) => handleFormChange('specialistId', event.target.value)}
                    required
                  >
                    <option value="">Выберите специалиста</option>
                    {specialists.map((specialist) => (
                      <option key={specialist.id} value={specialist.id}>
                        {specialist.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="reviews-field">
                  <span>Оценка</span>
                  <Stars
                    rating={Number(formState.rating)}
                    interactive
                    onChange={(rating) => handleFormChange('rating', rating)}
                  />
                </div>

                <label className="reviews-field">
                  <span>Отзыв</span>
                  <textarea
                    value={formState.text}
                    rows="5"
                    maxLength="1200"
                    placeholder="Например: что помогло, насколько удобно было записаться, что понравилось в работе специалиста…"
                    onChange={(event) => handleFormChange('text', event.target.value)}
                    required
                  />
                  <small>{formState.text.trim().length}/1200 символов</small>
                </label>

                <label className="reviews-checkbox">
                  <input
                    type="checkbox"
                    checked={formState.isAnonymous}
                    onChange={(event) => handleFormChange('isAnonymous', event.target.checked)}
                  />
                  <span>Показывать отзыв анонимно</span>
                </label>

                {formStatus.message && (
                  <div className={`reviews-form-status is-${formStatus.type}`} role="alert">
                    {formStatus.message}
                  </div>
                )}

                <div className="reviews-form-actions">
                  {!user?.id && (
                    <button type="button" className="reviews-btn reviews-btn-secondary" onClick={() => setPage?.('auth')}>
                      Войти
                    </button>
                  )}
                  <button type="submit" className="reviews-btn reviews-btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? 'Отправляем…' : 'Отправить отзыв'}
                    <i className="fas fa-paper-plane" aria-hidden="true" />
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

export default Reviews;
