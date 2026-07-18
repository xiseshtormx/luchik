import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import '../styles/home.css';
import { useReveal } from '../hooks/useReveal';

const FEATURED_SPECIALISTS_CACHE_KEY = 'luchik:home-featured-specialists';

const apiBase = (import.meta.env.VITE_API_URL || '/backend').replace(/\/$/, '');
const apiUrl = (path) => `${apiBase}/${path.replace(/^\//, '')}`;

const getFirstValue = (source, keys) => {
  for (const key of keys) {
    const value = source?.[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }

  return undefined;
};

const normalizeAssetUrl = (value) => {
  if (!value) return '';
  const photo = String(value).trim();

  if (/^(https?:)?\/\//i.test(photo) || photo.startsWith('data:')) return photo;
  if (photo.startsWith('/')) return photo;

  return `/${photo.replace(/^\.\//, '')}`;
};

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  return parts.length ? parts.slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') : 'Л';
};

const normalizeRating = (value) => {
  const numeric = Number.parseFloat(String(value ?? '').replace(',', '.'));
  if (!Number.isFinite(numeric) || numeric <= 0) return '—';
  return numeric.toFixed(1).replace('.0', '.0');
};

const normalizeExperience = (value) => {
  if (value === undefined || value === null || value === '') return 'опыт уточняется';
  const numeric = Number.parseInt(value, 10);

  if (Number.isFinite(numeric) && String(value).trim() === String(numeric)) {
    const lastDigit = numeric % 10;
    const lastTwo = numeric % 100;
    const word = lastDigit === 1 && lastTwo !== 11 ? 'год' : [2, 3, 4].includes(lastDigit) && ![12, 13, 14].includes(lastTwo) ? 'года' : 'лет';
    return `${numeric} ${word} опыта`;
  }

  const text = String(value).trim();
  return /опыт/i.test(text) ? text : `${text} опыта`;
};

const normalizePrice = (value) => {
  if (value === undefined || value === null || value === '') return 'стоимость уточняется';
  const numeric = Number.parseInt(String(value).replace(/\D/g, ''), 10);

  if (Number.isFinite(numeric) && numeric > 0) {
    return `от ${numeric.toLocaleString('ru-RU')} ₽`;
  }

  return String(value);
};

const normalizeTags = (source) => {
  const rawTags = getFirstValue(source, ['tags', 'directions', 'specializations', 'specialization', 'specialty', 'categories', 'problems']);

  if (Array.isArray(rawTags)) return rawTags.filter(Boolean).map(String).slice(0, 3);

  if (typeof rawTags === 'string') {
    return rawTags
      .split(/[;,•·|]/)
      .map((tag) => tag.trim())
      .filter(Boolean)
      .slice(0, 3);
  }

  return ['консультация'];
};

const normalizeSpecialist = (specialist, index) => {
  const name = getFirstValue(specialist, ['name', 'full_name', 'specialist_name', 'username']) || `Специалист ${index + 1}`;
  const rawNextSlot = getFirstValue(specialist, ['nextSlot', 'next_slot', 'nearest_slot', 'available_time', 'next_available_time']);
  const nextSlot = rawNextSlot && rawNextSlot !== 'по записи' ? rawNextSlot : '';
  const avatar = getFirstValue(specialist, ['photo', 'image', 'avatar', 'avatar_url', 'photo_url', 'profile_photo']);
  const description = getFirstValue(specialist, ['description', 'about', 'bio', 'short_description']) || 'Помогает разобраться с запросом и подобрать бережный формат консультации.';

  return {
    id: String(getFirstValue(specialist, ['id', 'specialist_id', 'user_id']) || `${name}-${index}`).replace(/\s+/g, '-').toLowerCase(),
    name,
    photo: normalizeAssetUrl(avatar),
    rating: normalizeRating(getFirstValue(specialist, ['rating', 'average_rating', 'avg_rating'])),
    experience: normalizeExperience(getFirstValue(specialist, ['experience', 'experience_years', 'years_experience'])),
    price: normalizePrice(getFirstValue(specialist, ['price', 'price_from', 'cost', 'session_price'])),
    duration: getFirstValue(specialist, ['duration', 'session_duration']) || '50 минут',
    nextSlot,
    format: getFirstValue(specialist, ['format', 'consultation_format']) || 'онлайн',
    tags: normalizeTags(specialist),
    description,
    online: Boolean(Number(getFirstValue(specialist, ['online', 'is_online']) || 0)) || getFirstValue(specialist, ['status']) === 'online',
  };
};

const readCachedSpecialists = () => {
  try {
    const cached = window.localStorage.getItem(FEATURED_SPECIALISTS_CACHE_KEY);
    if (!cached) return [];

    const parsed = JSON.parse(cached);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeCachedSpecialists = (items) => {
  try {
    window.localStorage.setItem(FEATURED_SPECIALISTS_CACHE_KEY, JSON.stringify(items));
  } catch {
    // cache is optional
  }
};

const matchDeckCards = [
  {
    icon: 'fas fa-comment-dots',
    title: 'Запрос',
    text: 'Выберите тему, которая сейчас ближе всего.',
  },
  {
    icon: 'fas fa-sliders',
    title: 'Предпочтения',
    text: 'Формат, стоимость, опыт и удобное время.',
  },
  {
    icon: 'fas fa-user-check',
    title: 'Подходящие анкеты',
    text: 'Сервис покажет специалистов, с которых проще начать.',
  },
];

const trustChips = [
  { icon: 'fas fa-lock', label: 'Конфиденциально' },
  { icon: 'fas fa-calendar-check', label: 'Запись онлайн' },
  { icon: 'fas fa-sliders', label: 'Подбор под запрос' },
  { icon: 'fas fa-book-open', label: 'Личный дневник' },
];

const heroMetrics = [
  { value: '2 мин', label: 'на первичный подбор' },
  { value: '3 шага', label: 'до записи' },
  { value: '4.9', label: 'средняя оценка' },
];

const matchStages = [
  { label: 'Запрос', value: 'тревога и перегрузка', percent: 34 },
  { label: 'Формат', value: 'онлайн-консультация', percent: 56 },
  { label: 'Бюджет', value: 'до 1 800 ₽', percent: 74 },
  { label: 'Совпадение', value: '3 специалиста', percent: 92 },
];

const problems = [
  {
    id: 'anxiety',
    icon: 'fas fa-heartbeat',
    title: 'Мне тревожно',
    description: 'Тревога, паника, постоянное напряжение',
  },
  {
    id: 'confusion',
    icon: 'fas fa-compass',
    title: 'Не понимаю, что делать дальше',
    description: 'Сложный период, потеря опоры, выбор пути',
  },
  {
    id: 'relationships',
    icon: 'fas fa-heart-broken',
    title: 'Проблемы в отношениях',
    description: 'Конфликты, расставание, границы, доверие',
  },
  {
    id: 'burnout',
    icon: 'fas fa-battery-quarter',
    title: 'Я выгорел',
    description: 'Усталость, раздражение, отсутствие сил',
  },
  {
    id: 'low-mood',
    icon: 'fas fa-cloud-sun',
    title: 'Мне просто плохо',
    description: 'Апатия, одиночество, тяжёлые мысли',
  },
];

const steps = [
  {
    number: '01',
    icon: 'fas fa-pen-nib',
    title: 'Расскажите о запросе',
    description: 'Выберите тему или пройдите короткий подбор, чтобы понять, какой специалист подойдёт.',
    detail: '~2 минуты',
  },
  {
    number: '02',
    icon: 'fas fa-user-check',
    title: 'Сравните специалистов',
    description: 'Посмотрите опыт, направления, стоимость, ближайшее свободное время и формат работы.',
    detail: 'без лишних звонков',
  },
  {
    number: '03',
    icon: 'fas fa-calendar-check',
    title: 'Забронируйте время',
    description: 'Выберите удобный слот и получите понятное подтверждение записи в личном кабинете.',
    detail: 'онлайн-запись',
  },
  {
    number: '04',
    icon: 'fas fa-book-open',
    title: 'Отслеживайте состояние',
    description: 'Ведите личный дневник между консультациями и замечайте изменения в своём состоянии.',
    detail: 'личная динамика',
  },
];

const benefits = [
  {
    icon: 'fas fa-shield-heart',
    title: 'Конфиденциальность',
    description: 'Личные заметки, записи и данные пользователя доступны только в рамках личного кабинета.',
  },
  {
    icon: 'fas fa-sliders',
    title: 'Подбор под запрос',
    description: 'Можно выбирать специалиста по теме обращения, опыту, стоимости и ближайшему времени.',
  },
  {
    icon: 'fas fa-user-graduate',
    title: 'Понятные анкеты',
    description: 'Карточки показывают опыт, направления работы, стоимость и формат консультации.',
  },
  {
    icon: 'fas fa-calendar-days',
    title: 'Бронирование онлайн',
    description: 'Пользователь выбирает специалиста и время без звонков, переписок и долгого ожидания.',
  },
  {
    icon: 'fas fa-book-medical',
    title: 'Дневник состояния',
    description: 'Можно фиксировать настроение, мысли и важные наблюдения между консультациями.',
  },
  {
    icon: 'fas fa-chart-line',
    title: 'Осознанная динамика',
    description: 'История записей помогает лучше видеть изменения и готовиться к следующей встрече.',
  },
];

const diaryWeek = [
  { day: 'Пн', value: 42 },
  { day: 'Вт', value: 58 },
  { day: 'Ср', value: 46 },
  { day: 'Чт', value: 68 },
  { day: 'Пт', value: 78 },
];

const onlineBenefits = [
  {
    icon: 'fas fa-house-chimney',
    title: 'Комфортная обстановка',
    description: 'Можно выбрать спокойное место и не тратить силы на дорогу.',
  },
  {
    icon: 'fas fa-clock',
    title: 'Гибкое расписание',
    description: 'Проще найти свободное время и заранее спланировать консультацию.',
  },
  {
    icon: 'fas fa-lock',
    title: 'Больше приватности',
    description: 'Запись и личные заметки остаются внутри вашего аккаунта.',
  },
];

const faqItems = [
  {
    id: 'how-to-start',
    question: 'С чего начать, если я не знаю, какой психолог нужен?',
    answer: 'Можно начать с короткого подбора или выбрать тему обращения. Сервис покажет специалистов, которые лучше подходят под ваш запрос.',
  },
  {
    id: 'registration',
    question: 'Нужно ли регистрироваться сразу?',
    answer: 'Нет. Сначала можно посмотреть специалистов и понять, подходит ли сервис. Аккаунт понадобится на этапе записи и для работы с личным кабинетом.',
  },
  {
    id: 'privacy',
    question: 'Что происходит с личными заметками и дневником?',
    answer: 'Дневник задуман как личное пространство пользователя. Записи помогают отслеживать настроение и готовиться к консультациям.',
  },
  {
    id: 'cancel',
    question: 'Можно ли перенести или отменить запись?',
    answer: 'В развитой версии сервиса это лучше вынести в личный кабинет: пользователь должен видеть активные записи и иметь понятное действие для переноса или отмены.',
  },
  {
    id: 'emergency',
    question: 'Подходит ли сервис для экстренной помощи?',
    answer: 'Нет. Если человек находится в опасности или ему нужна срочная медицинская помощь, необходимо обращаться в экстренные службы. Онлайн-запись не заменяет экстренную помощь.',
  },
];

const sectionMotion = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0 },
};

const heroContainerMotion = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.07, delayChildren: 0.03 },
  },
};

const heroItemMotion = {
  hidden: { opacity: 0, y: 18, filter: 'blur(3px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.48, ease: [0.22, 1, 0.36, 1] },
  },
};

const cardHoverMotion = {
  y: -6,
  scale: 1.012,
  transition: { type: 'spring', stiffness: 280, damping: 22 },
};

function Home({ setPage }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isSliderPaused, setIsSliderPaused] = useState(false);
  const [openedFaqId, setOpenedFaqId] = useState(faqItems[0].id);
  const [specialists, setSpecialists] = useState(() => readCachedSpecialists());
  const [isSpecialistsLoading, setIsSpecialistsLoading] = useState(true);
  const [specialistsError, setSpecialistsError] = useState(null);
  const prefersReducedMotion = useReducedMotion();
  const diaryTiltCardRef = useRef(null);

  useReveal();

  const featuredSpecialists = useMemo(() => specialists.slice(0, 6), [specialists]);
  const visibleExperts = useMemo(() => featuredSpecialists.slice(0, 3), [featuredSpecialists]);
  const currentPsycho = featuredSpecialists[currentIndex] || null;

  const sliderTransition = useMemo(() => ({ type: 'spring', stiffness: 260, damping: 28 }), []);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const loadSpecialists = async () => {
      setIsSpecialistsLoading(true);
      setSpecialistsError(null);

      try {
        const response = await fetch(apiUrl('/get-specialists.php'), {
          credentials: 'include',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const payload = await response.json();
        const rawItems = Array.isArray(payload)
          ? payload
          : payload.specialists || payload.data || payload.items || [];

        const normalized = rawItems
          .map(normalizeSpecialist)
          .filter((item) => item.name && item.id);

        if (!isMounted) return;

        setSpecialists(normalized);
        writeCachedSpecialists(normalized);
      } catch (error) {
        if (!isMounted || error.name === 'AbortError') return;
        console.error('Не удалось загрузить специалистов для главной:', error);
        setSpecialistsError('Каталог временно обновляется');
        setSpecialists((current) => (current.length ? current : readCachedSpecialists()));
      } finally {
        if (isMounted) setIsSpecialistsLoading(false);
      }
    };

    loadSpecialists();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (!featuredSpecialists.length) {
      setCurrentIndex(0);
      return;
    }

    setCurrentIndex((prevIndex) => (prevIndex >= featuredSpecialists.length ? 0 : prevIndex));
  }, [featuredSpecialists.length]);

  useEffect(() => {
    if (isSliderPaused || prefersReducedMotion || featuredSpecialists.length <= 1) return undefined;

    const intervalId = window.setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % featuredSpecialists.length);
    }, 5200);

    return () => window.clearInterval(intervalId);
  }, [featuredSpecialists.length, isSliderPaused, prefersReducedMotion]);

  const navigateToSpecialists = () => {
    setPage('specialists');
  };

  const handleInteractivePointerMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;

    event.currentTarget.style.setProperty('--mx', `${x}%`);
    event.currentTarget.style.setProperty('--my', `${y}%`);
  };

  const goToSlide = (index) => {
    setCurrentIndex(index);
  };

  const nextSlide = () => {
    if (!featuredSpecialists.length) return;
    setCurrentIndex((prevIndex) => (prevIndex + 1) % featuredSpecialists.length);
  };

  const prevSlide = () => {
    if (!featuredSpecialists.length) return;
    setCurrentIndex((prevIndex) => (prevIndex === 0 ? featuredSpecialists.length - 1 : prevIndex - 1));
  };

  const handleDiaryPointerEnter = (event) => {
    if (event.pointerType === 'touch') return;

    const card = diaryTiltCardRef.current;
    if (!card) return;

    card.style.setProperty('--tilt-scale', '1.018');
    card.style.setProperty('--tilt-transition', 'transform 90ms linear, box-shadow 120ms linear, border-color 220ms var(--home-ease)');
  };

  const handleDiaryPointerMove = (event) => {
    if (event.pointerType === 'touch') return;

    const stage = event.currentTarget;
    const card = diaryTiltCardRef.current;
    if (!stage || !card) return;

    const rect = stage.getBoundingClientRect();
    const rawX = (event.clientX - rect.left) / rect.width;
    const rawY = (event.clientY - rect.top) / rect.height;

    const clampedX = Math.max(0, Math.min(1, rawX));
    const clampedY = Math.max(0, Math.min(1, rawY));
    const offsetX = clampedX - 0.5;
    const offsetY = clampedY - 0.5;

    const rotateX = offsetY * -10;
    const rotateY = offsetX * 12;
    const shadowX = Math.round(offsetX * -28);
    const shadowY = Math.round(32 + Math.abs(offsetY) * 18);
    const shadowBlur = Math.round(78 + Math.abs(offsetX) * 22 + Math.abs(offsetY) * 20);

    card.style.setProperty('--tilt-x', `${rotateX.toFixed(2)}deg`);
    card.style.setProperty('--tilt-y', `${rotateY.toFixed(2)}deg`);
    card.style.setProperty('--tilt-scale', '1.018');
    card.style.setProperty('--shadow-x', `${shadowX}px`);
    card.style.setProperty('--shadow-y', `${shadowY}px`);
    card.style.setProperty('--shadow-blur', `${shadowBlur}px`);
    card.style.setProperty('--shadow-alpha', '0.27');
  };

  const resetDiaryTilt = () => {
    const card = diaryTiltCardRef.current;
    if (!card) return;

    card.style.setProperty('--tilt-x', '0deg');
    card.style.setProperty('--tilt-y', '0deg');
    card.style.setProperty('--tilt-scale', '1');
    card.style.setProperty('--tilt-transition', 'transform 620ms var(--home-ease), box-shadow 620ms var(--home-ease), border-color 360ms var(--home-ease)');
    card.style.setProperty('--shadow-x', '0px');
    card.style.setProperty('--shadow-y', '34px');
    card.style.setProperty('--shadow-blur', '82px');
    card.style.setProperty('--shadow-alpha', '0.2');
  };

  return (
       <main className="home home-v3">
      <section className="hero" aria-labelledby="home-hero-title">
        <div className="hero-bg" aria-hidden="true">
          <span className="orb orb-1" />
          <span className="orb orb-2" />
          <span className="orb orb-3" />
          <span className="orb orb-4" />
          <span className="hero-grid-glow" />
          <span className="hero-light-ray hero-light-ray-1" />
          <span className="hero-light-ray hero-light-ray-2" />
        </div>

        <div className="home-container hero-container">
          <motion.div
            className="hero-content"
            variants={heroContainerMotion}
            initial={prefersReducedMotion ? false : 'hidden'}
            animate={prefersReducedMotion ? undefined : 'visible'}
          >
            <motion.div className="hero-kicker" variants={heroItemMotion}>
              <span className="kicker-dot" aria-hidden="true" />
              Онлайн-запись к специалисту без лишнего стресса
            </motion.div>

            <motion.h1 className="hero-title" id="home-hero-title" variants={heroItemMotion}>
              <span className="hero-title-line">Подбери психолога</span>
              <span className="hero-title-line">под свой запрос</span>
              <span className="hero-title-line">и запишись</span>
              <span className="hero-highlight">в удобное время</span>
            </motion.h1>

            <motion.p className="hero-subtitle" variants={heroItemMotion}>
              «Лучик» помогает спокойно выбрать специалиста, забронировать консультацию и отслеживать своё состояние между встречами.
            </motion.p>

            <motion.div className="hero-trust-chips" aria-label="Преимущества сервиса" variants={heroItemMotion}>
              {trustChips.map((chip) => (
                <motion.span
                  className="trust-chip"
                  key={chip.label}
                  whileHover={prefersReducedMotion ? undefined : { y: -3, scale: 1.025 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                >
                  <i className={chip.icon} aria-hidden="true" />
                  {chip.label}
                </motion.span>
              ))}
            </motion.div>

            <motion.div className="hero-buttons" variants={heroItemMotion}>
              <motion.button
                className="home-primary-btn magnetic-btn"
                type="button"
                onClick={navigateToSpecialists}
                whileHover={prefersReducedMotion ? undefined : { y: -4, scale: 1.018 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              >
                Подобрать специалиста
                <i className="fas fa-arrow-right" aria-hidden="true" />
              </motion.button>
              <motion.button
                className="home-secondary-btn magnetic-btn"
                type="button"
                onClick={() => setPage('how-it-works')}
                whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              >
                Как проходит запись
              </motion.button>
            </motion.div>

            <motion.div className="hero-stats" aria-label="Ключевые показатели сервиса" variants={heroItemMotion}>
              {heroMetrics.map((metric, index) => (
                <motion.div
                  className="stat-item interactive-card"
                  key={metric.label}
                  onPointerMove={handleInteractivePointerMove}
                  whileHover={prefersReducedMotion ? undefined : { y: -5 }}
                  transition={{ delay: index * 0.04 }}
                >
                  <span className="stat-number">{metric.value}</span>
                  <span className="stat-label">{metric.label}</span>
                </motion.div>
              ))}
            </motion.div>
          </motion.div>

          <motion.div
            className="hero-slider breathing-card"
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96, y: 24 }}
            animate={prefersReducedMotion ? undefined : { opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
            onMouseEnter={() => setIsSliderPaused(true)}
            onMouseLeave={() => setIsSliderPaused(false)}
          >
            <div className="slider-container" aria-live="polite">
              <div className="slider-ambient" aria-hidden="true" />
              <div className="floating-note floating-note-top" aria-hidden="true">
                <i className="fas fa-magic" />
                подбор обновляется
              </div>

              <AnimatePresence mode="wait">
                {currentPsycho ? (
                  <motion.article
                    className="psycho-card"
                    key={currentPsycho.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, x: 28, scale: 0.98, filter: 'blur(4px)' }}
                    animate={prefersReducedMotion ? undefined : { opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, x: -28, scale: 0.98, filter: 'blur(4px)' }}
                    transition={sliderTransition}
                  >
                    <div className="card-topline">
                      <span className="verified-badge">
                        <i className="fas fa-circle-check" aria-hidden="true" />
                        профиль из каталога
                      </span>
                      <span className="availability-badge">
                        <span className="availability-dot" aria-hidden="true" />
                        {currentPsycho.nextSlot ? `ближайшее: ${currentPsycho.nextSlot}` : 'расписание в профиле'}
                      </span>
                    </div>

                    <div className="card-header">
                      {currentPsycho.photo ? (
                        <img
                          src={currentPsycho.photo}
                          alt={currentPsycho.name}
                          className="card-avatar-img"
                          loading="eager"
                        />
                      ) : (
                        <span className="card-avatar-img card-avatar-fallback" role="img" aria-label={currentPsycho.name}>
                          {getInitials(currentPsycho.name)}
                        </span>
                      )}
                      <div className="card-info">
                        <h2>{currentPsycho.name}</h2>
                        <div className="card-rating" aria-label={`Рейтинг ${currentPsycho.rating}`}>
                          <span className="stars" aria-hidden="true">★★★★★</span>
                          <span className="rating-number">{currentPsycho.rating}</span>
                        </div>
                      </div>
                    </div>

                    <div className="card-meta-grid">
                      <span>
                        <strong>{currentPsycho.experience}</strong>
                        опыт
                      </span>
                      <span>
                        <strong>{currentPsycho.price}</strong>
                        {currentPsycho.duration}
                      </span>
                      <span>
                        <strong>{currentPsycho.format}</strong>
                        формат
                      </span>
                    </div>

                    <div className="card-tags">
                      {currentPsycho.tags.map((tag) => (
                        <span className="tag" key={tag}>{tag}</span>
                      ))}
                    </div>

                    <p className="psycho-description">{currentPsycho.description}</p>

                    <motion.button className="card-btn magnetic-btn" type="button" onClick={navigateToSpecialists} whileHover={prefersReducedMotion ? undefined : { y: -3 }} whileTap={prefersReducedMotion ? undefined : { scale: 0.975 }}>
                      Посмотреть анкету
                      <i className="fas fa-arrow-right" aria-hidden="true" />
                    </motion.button>
                  </motion.article>
                ) : (
                  <motion.article
                    className="psycho-card psycho-card-state"
                    key="specialists-loading-state"
                    initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.98 }}
                    animate={prefersReducedMotion ? undefined : { opacity: 1, scale: 1 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.98 }}
                    transition={sliderTransition}
                  >
                    <div className="specialists-loading-pulse" aria-hidden="true" />
                    <span className="verified-badge">
                      <i className={isSpecialistsLoading ? 'fas fa-spinner fa-spin' : 'fas fa-circle-info'} aria-hidden="true" />
                      {isSpecialistsLoading ? 'загружаем каталог' : 'каталог обновляется'}
                    </span>
                    <h2>{isSpecialistsLoading ? 'Подбираем специалистов' : 'Специалисты скоро появятся'}</h2>
                    <p>{specialistsError || 'Данные бережно подтягиваются из каталога специалистов.'}</p>
                    <motion.button className="card-btn magnetic-btn" type="button" onClick={navigateToSpecialists} whileHover={prefersReducedMotion ? undefined : { y: -3 }} whileTap={prefersReducedMotion ? undefined : { scale: 0.975 }}>
                      Перейти в каталог
                      <i className="fas fa-arrow-right" aria-hidden="true" />
                    </motion.button>
                  </motion.article>
                )}
              </AnimatePresence>

              {featuredSpecialists.length > 1 && (
                <div className="slider-controls" aria-label="Переключение специалистов">
                  <button
                    className="slider-arrow prev"
                    type="button"
                    onClick={prevSlide}
                    aria-label="Предыдущий специалист"
                  >
                    <i className="fas fa-chevron-left" aria-hidden="true" />
                  </button>

                  <button
                    className="slider-arrow next"
                    type="button"
                    onClick={nextSlide}
                    aria-label="Следующий специалист"
                  >
                    <i className="fas fa-chevron-right" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {featuredSpecialists.length > 1 && (
              <div className="slider-dots" role="tablist" aria-label="Выбор специалиста">
                {featuredSpecialists.map((psychologist, index) => (
                  <button
                    key={psychologist.id}
                    type="button"
                    className={`dot ${index === currentIndex ? 'active' : ''}`}
                    onClick={() => goToSlide(index)}
                    aria-label={`Показать специалиста ${psychologist.name}`}
                    aria-current={index === currentIndex ? 'true' : undefined}
                  />
                ))}
              </div>
            )}

            <div className="more-specialists">
              <span>Каталог специалистов доступен без регистрации</span>
            </div>
          </motion.div>
        </div>

        <motion.button className="scroll-indicator" type="button" onClick={() => document.getElementById('smart-match')?.scrollIntoView({ behavior: 'smooth' })} whileHover={prefersReducedMotion ? undefined : { y: 3 }} whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}>
          <span className="scroll-text">Листай вниз</span>
          <span className="scroll-mouse" aria-hidden="true">
            <span className="scroll-wheel" />
          </span>
        </motion.button>
      </section>

      <section className="smart-match reveal" id="smart-match" aria-labelledby="smart-match-title">
        <div className="home-container">
          <motion.div
            className="match-card interactive-card reveal-scale"
            onPointerMove={handleInteractivePointerMove}
            whileHover={prefersReducedMotion ? undefined : { y: -5, scale: 1.004 }}
            transition={{ type: 'spring', stiffness: 240, damping: 24 }}
          >
            <div className="match-content">
              <span className="section-kicker">Умный подбор</span>
              <h2 id="smart-match-title">Не знаешь, к кому обратиться?</h2>
              <p className="match-description">
                Начни с короткого подбора: выбери тему обращения, комфортный формат, бюджет и удобное время. Сервис покажет специалистов, которые лучше подходят под ситуацию.
              </p>

              <div className="match-points" aria-label="Что учитывает подбор">
                <span>Запрос</span>
                <span>Стоимость</span>
                <span>Опыт</span>
                <span>Свободное время</span>
              </div>

              <motion.button className="home-primary-btn btn-large magnetic-btn" type="button" onClick={navigateToSpecialists} whileHover={prefersReducedMotion ? undefined : { y: -4, scale: 1.012 }} whileTap={prefersReducedMotion ? undefined : { scale: 0.975 }}>
                Начать подбор
                <i className="fas fa-arrow-right" aria-hidden="true" />
              </motion.button>
            </div>

            <div className="match-visual match-visual-deck" aria-hidden="true">
              <div className="match-card-deck">
                {matchDeckCards.map((card, index) => (
                  <motion.div
                    className={`match-deck-card match-deck-card-${index + 1}`}
                    key={card.title}
                    animate={prefersReducedMotion ? undefined : { y: [0, index === 1 ? -8 : 7, 0], rotate: index === 0 ? [-3, -1, -3] : index === 1 ? [2, 0, 2] : [6, 4, 6] }}
                    transition={{ duration: 6 + index, repeat: Infinity, ease: 'easeInOut', delay: index * 0.35 }}
                  >
                    <div className="match-deck-icon">
                      <i className={card.icon} aria-hidden="true" />
                    </div>
                    <span>{card.title}</span>
                    <p>{card.text}</p>
                  </motion.div>
                ))}
              </div>

              <div className="match-process-card">
                <div className="match-process-header">
                  <span>Подбор специалиста</span>
                  <strong>92%</strong>
                </div>

                <div className="match-stages">
                  {matchStages.map((stage, index) => (
                    <div className="match-stage" key={stage.label} style={{ '--stage-width': `${stage.percent}%`, '--stage-delay': `${index * 120}ms` }}>
                      <div className="match-stage-top">
                        <span>{stage.label}</span>
                        <strong>{stage.value}</strong>
                      </div>
                      <div className="match-stage-track">
                        <span />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="problems" aria-labelledby="problems-title">
        <div className="home-container">
          <div className="section-header reveal">
            <span className="section-kicker">Быстрый вход</span>
            <h2 id="problems-title">С чем мы помогаем</h2>
            <p className="section-subtitle">Выбери близкий запрос — и перейди к специалистам, которые работают с этой темой.</p>
          </div>

          <div className="problems-grid">
            {problems.map((problem, index) => (
              <motion.button
                className={`problem-card interactive-card reveal delay-${(index % 3) + 1}`}
                type="button"
                key={problem.id}
                onClick={navigateToSpecialists}
                onPointerMove={handleInteractivePointerMove}
                whileHover={prefersReducedMotion ? undefined : cardHoverMotion}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
              >
                <i className={`${problem.icon} problem-icon`} aria-hidden="true" />
                <h3>{problem.title}</h3>
                <p>{problem.description}</p>
                <span className="problem-link">
                  Подобрать специалиста
                  <i className="fas fa-arrow-right" aria-hidden="true" />
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      <section className="how-it-works" aria-labelledby="how-it-works-title">
        <div className="home-container">
          <div className="section-header reveal">
            <span className="section-kicker">Простой сценарий</span>
            <h2 id="how-it-works-title">Как это работает</h2>
            <p className="section-subtitle">Всего 4 шага: от первого запроса до личного дневника состояния.</p>
          </div>

          <div className="steps-grid polished-steps reveal" aria-label="Сценарий работы сервиса">
            {steps.map((step, index) => (
              <motion.article
                className={`work-step polished-step interactive-card reveal-scale delay-${(index % 3) + 1}`}
                key={step.number}
                onPointerMove={handleInteractivePointerMove}
                whileHover={prefersReducedMotion ? undefined : { y: -5, scale: 1.01 }}
              >
                <div className="step-icon-wrapper">
                  <i className={`${step.icon} step-icon-simple`} aria-hidden="true" />
                  <span className="step-number-simple">{step.number}</span>
                </div>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
                <div className="step-detail">
                  <span>{step.detail}</span>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="benefits reveal" aria-labelledby="benefits-title">
        <div className="home-container">
          <div className="section-header">
            <span className="section-kicker">Почему это удобно</span>
            <h2 id="benefits-title">Почему выбирают нас</h2>
            <p className="section-subtitle">
              Мы усилили главную страницу конкретными функциями проекта: записью, понятными карточками, личным кабинетом и дневником состояния.
            </p>
          </div>

          <div className="benefits-grid">
            {benefits.map((benefit, index) => (
              <motion.article
                className={`benefit-card interactive-card reveal-scale delay-${(index % 3) + 1}`}
                key={benefit.title}
                onPointerMove={handleInteractivePointerMove}
                whileHover={prefersReducedMotion ? undefined : cardHoverMotion}
              >
                <div className="benefit-icon">
                  <i className={benefit.icon} aria-hidden="true" />
                </div>
                <h3>{benefit.title}</h3>
                <p>{benefit.description}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="diary-preview reveal" aria-labelledby="diary-title">
        <div className="home-container diary-container">
          <div className="diary-content">
            <span className="section-kicker">Уникальная функция</span>
            <h2 id="diary-title">Личный дневник эмоционального состояния</h2>
            <p>
              После записи пользователь может фиксировать настроение, мысли и важные события между консультациями. Это делает «Лучик» не просто сервисом бронирования, а инструментом сопровождения.
            </p>
            <motion.button className="home-secondary-btn light magnetic-btn" type="button" onClick={() => setPage('profile')} whileHover={prefersReducedMotion ? undefined : { y: -3, scale: 1.01 }} whileTap={prefersReducedMotion ? undefined : { scale: 0.975 }}>
              Посмотреть личный кабинет
              <i className="fas fa-arrow-right" aria-hidden="true" />
            </motion.button>
          </div>

          <div
            className="diary-tilt-stage"
            aria-hidden="true"
            onPointerEnter={handleDiaryPointerEnter}
            onPointerMove={handleDiaryPointerMove}
            onPointerLeave={resetDiaryTilt}
            onPointerCancel={resetDiaryTilt}
          >
            <div
              ref={diaryTiltCardRef}
              className="diary-card diary-card-live diary-tilt-card"
            >
              <div className="diary-card-header diary-tilt-layer diary-tilt-layer-sm">
                <span>Сегодня</span>
                <strong>Спокойнее</strong>
              </div>

              <div className="diary-mood-summary diary-tilt-layer diary-tilt-layer-md">
                <div className="diary-mood-icon diary-tilt-layer diary-tilt-layer-lg" aria-hidden="true">
                  <i className="fas fa-sun" />
                </div>
                <div>
                  <span>Настроение стало стабильнее</span>
                  <p>+18% к прошлой неделе</p>
                </div>
              </div>

              <div className="diary-chart diary-tilt-layer diary-tilt-layer-md" aria-hidden="true">
                <svg viewBox="0 0 260 96" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="diaryLineGradient" x1="0" x2="1" y1="0" y2="0">
                      <stop offset="0%" stopColor="rgba(255,255,255,0.42)" />
                      <stop offset="100%" stopColor="#ffffff" />
                    </linearGradient>
                  </defs>
                  <path className="diary-chart-area" d="M0 78 C42 64, 62 40, 100 54 S156 74, 188 38 S224 22, 260 30 L260 96 L0 96 Z" />
                  <path className="diary-chart-line" d="M0 78 C42 64, 62 40, 100 54 S156 74, 188 38 S224 22, 260 30" />
                </svg>
                <div className="diary-week">
                  {diaryWeek.map((item) => (
                    <span key={item.day} style={{ '--mood-height': `${item.value}%` }}>
                      <i />
                      {item.day}
                    </span>
                  ))}
                </div>
              </div>

              <p className="diary-tilt-layer diary-tilt-layer-sm">“Удалось заметить, что тревога стала меньше после прогулки и разговора.”</p>
              <div className="diary-tags diary-tilt-layer diary-tilt-layer-sm">
                <span>тревога</span>
                <span>сон</span>
                <span>ресурс</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="experts-preview reveal" aria-labelledby="experts-title">
        <div className="home-container">
          <div className="section-header">
            <span className="section-kicker">Каталог</span>
            <h2 id="experts-title">Наши специалисты</h2>
            <p className="section-subtitle">Превью специалистов с ключевой информацией для быстрой записи.</p>
          </div>

          {visibleExperts.length > 0 ? (
            <div className="experts-grid">
              {visibleExperts.map((expert, index) => (
                <motion.article
                  className="expert-card interactive-card"
                  key={expert.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
                  whileInView={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.24 }}
                  transition={{ duration: 0.52, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
                  onPointerMove={handleInteractivePointerMove}
                  whileHover={prefersReducedMotion ? undefined : { y: -7, scale: 1.01 }}
                >
                  <div className="expert-photo">
                    <img src={expert.photo} alt={expert.name} loading="lazy" />
                    <span className={`expert-online ${expert.online ? 'is-online' : 'is-scheduled'}`}>
                      <span className="availability-dot" aria-hidden="true" />
                      {expert.online ? 'онлайн' : 'по записи'}
                    </span>
                  </div>
                  <div className="expert-body">
                    <h3>{expert.name}</h3>
                    <p className="expert-spec">{expert.tags.slice(0, 2).join(' · ')}</p>
                    <div className="expert-meta">
                      <span>{expert.experience}</span>
                      <span>{expert.price}</span>
                    </div>
                    <p className="expert-slot">
                      {expert.nextSlot ? `Ближайшее время: ${expert.nextSlot}` : 'Расписание доступно в профиле'}
                    </p>
                    <motion.button className="expert-btn magnetic-btn" type="button" onClick={navigateToSpecialists} whileHover={prefersReducedMotion ? undefined : { y: -2 }} whileTap={prefersReducedMotion ? undefined : { scale: 0.975 }}>
                      Подробнее
                      <i className="fas fa-arrow-right" aria-hidden="true" />
                    </motion.button>
                  </div>
                </motion.article>
              ))}
            </div>
          ) : (
            <div className="experts-empty-state interactive-card">
              <i className={isSpecialistsLoading ? 'fas fa-spinner fa-spin' : 'fas fa-circle-info'} aria-hidden="true" />
              <h3>{isSpecialistsLoading ? 'Загружаем специалистов' : 'Каталог временно обновляется'}</h3>
              <p>{specialistsError || 'Как только данные будут доступны, здесь появятся реальные анкеты из каталога.'}</p>
              <button className="home-secondary-btn" type="button" onClick={navigateToSpecialists}>Перейти в каталог</button>
            </div>
          )}

          <div className="experts-more">
            <motion.button className="home-secondary-btn magnetic-btn" type="button" onClick={navigateToSpecialists} whileHover={prefersReducedMotion ? undefined : { y: -3, scale: 1.01 }} whileTap={prefersReducedMotion ? undefined : { scale: 0.975 }}>
              Все специалисты
              <i className="fas fa-arrow-right" aria-hidden="true" />
            </motion.button>
          </div>
        </div>
      </section>

      <section className="why-online reveal" aria-labelledby="why-online-title">
        <div className="home-container">
          <div className="section-header">
            <span className="section-kicker">Онлайн-формат</span>
            <h2 id="why-online-title">Почему онлайн — это удобно</h2>
            <p className="section-subtitle">Формат, который снижает лишние барьеры и помогает начать бережно.</p>
          </div>

          <div className="why-online-grid">
            {onlineBenefits.map((item, index) => (
              <motion.article
                className={`why-online-card interactive-card reveal-left delay-${(index % 3) + 1}`}
                key={item.title}
                onPointerMove={handleInteractivePointerMove}
                whileHover={prefersReducedMotion ? undefined : cardHoverMotion}
              >
                <div className="why-online-icon">
                  <i className={item.icon} aria-hidden="true" />
                </div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="faq" aria-labelledby="faq-title">
        <div className="home-container">
          <motion.div
            className="section-header"
            variants={sectionMotion}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.45 }}
          >
            <span className="section-kicker">FAQ</span>
            <h2 id="faq-title">Частые вопросы</h2>
            <p className="section-subtitle">Коротко и честно о записи, кабинете и личном дневнике.</p>
          </motion.div>

          <div className="faq-list">
            {faqItems.map((item, index) => {
              const isOpen = openedFaqId === item.id;

              return (
                <div className={`faq-item ${isOpen ? 'open' : ''}`} key={item.id}>
                  <button
                    className="faq-question"
                    type="button"
                    onClick={() => setOpenedFaqId(isOpen ? null : item.id)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-answer-${item.id}`}
                  >
                    <span className="faq-number">{String(index + 1).padStart(2, '0')}</span>
                    <span className="faq-question-text">{item.question}</span>
                    <span className="faq-toggle" aria-hidden="true">
                      <span>{isOpen ? '−' : '+'}</span>
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={`faq-answer-${item.id}`}
                        className="faq-answer"
                        initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                        animate={prefersReducedMotion ? undefined : { height: 'auto', opacity: 1 }}
                        exit={prefersReducedMotion ? undefined : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <p>{item.answer}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="final-cta reveal-scale" aria-labelledby="final-cta-title">
        <div className="home-container final-cta-card" onPointerMove={handleInteractivePointerMove}>
          <span className="section-kicker light-kicker">Первый шаг может быть мягким</span>
          <h2 id="final-cta-title">Ты не обязан справляться с этим один</h2>
          <p>Посмотри специалистов, выбери удобное время и начни с бережного шага.</p>
          <div className="final-cta-points" aria-hidden="true">
            <span>Каталог специалистов</span>
            <span>Выбор времени</span>
            <span>Личный кабинет</span>
          </div>
          <div className="final-cta-actions">
            <motion.button className="home-primary-btn inverted magnetic-btn" type="button" onClick={navigateToSpecialists} whileHover={prefersReducedMotion ? undefined : { y: -4, scale: 1.012 }} whileTap={prefersReducedMotion ? undefined : { scale: 0.975 }}>
              Подобрать специалиста
              <i className="fas fa-arrow-right" aria-hidden="true" />
            </motion.button>
            <motion.button className="home-secondary-btn final-secondary magnetic-btn" type="button" onClick={() => setPage('how-it-works')} whileHover={prefersReducedMotion ? undefined : { y: -3, scale: 1.01 }} whileTap={prefersReducedMotion ? undefined : { scale: 0.975 }}>
              Узнать, как это работает
            </motion.button>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Home;
