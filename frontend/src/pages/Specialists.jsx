import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  Clock3,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import '../styles/specialists.css';

const API_BASE = (import.meta.env.VITE_API_URL || '/backend').replace(/\/$/, '');

const DIRECTION_OPTIONS = [
  { value: 'all', label: 'Все направления' },
  { value: 'тревога', label: 'Тревога' },
  { value: 'депрессия', label: 'Депрессия' },
  { value: 'паника', label: 'Панические состояния' },
  { value: 'отношения', label: 'Отношения' },
  { value: 'выгорание', label: 'Выгорание' },
  { value: 'самооценка', label: 'Самооценка' },
];

const PRICE_OPTIONS = [
  { value: 'all', label: 'Любая стоимость' },
  { value: 'upTo2000', label: 'До 2 000 ₽' },
  { value: '2000to3000', label: '2 000–3 000 ₽' },
  { value: 'above3000', label: 'От 3 000 ₽' },
];

const EXPERIENCE_OPTIONS = [
  { value: 'all', label: 'Любой опыт' },
  { value: '0-3', label: 'До 3 лет' },
  { value: '3-6', label: '3–6 лет' },
  { value: '6-10', label: '6–10 лет' },
  { value: '10+', label: '10+ лет' },
];

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Рекомендуемые' },
  { value: 'rating', label: 'По рейтингу' },
  { value: 'priceAsc', label: 'Сначала доступнее' },
  { value: 'experience', label: 'По опыту' },
];

const pageVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.02 },
  },
};

const revealVariants = {
  hidden: { opacity: 0, y: 26 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.46, ease: [0.22, 1, 0.36, 1] },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 28, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
  },
};

function CustomSelect({ label, value, options, onChange, className = '' }) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef(null);
  const openTimerRef = useRef(null);
  const closeTimerRef = useRef(null);
  const listboxId = useId();
  const selectedOption = options.find(option => option.value === value) || options[0];

  const clearOpenTimer = () => {
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
  };

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openMenu = (delay = 0) => {
    clearCloseTimer();
    clearOpenTimer();

    if (delay === 0) {
      setIsOpen(true);
      return;
    }

    openTimerRef.current = window.setTimeout(() => {
      setIsOpen(true);
      openTimerRef.current = null;
    }, delay);
  };

  const closeMenu = (delay = 0) => {
    clearOpenTimer();
    clearCloseTimer();

    if (delay === 0) {
      setIsOpen(false);
      return;
    }

    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
      closeTimerRef.current = null;
    }, delay);
  };

  useEffect(() => {
    return () => {
      if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;

    const closeImmediately = () => {
      if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      openTimerRef.current = null;
      closeTimerRef.current = null;
      setIsOpen(false);
    };

    const handlePointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        closeImmediately();
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        closeImmediately();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const handleSelect = (nextValue) => {
    onChange(nextValue);
    closeMenu(0);
  };

  const handleTriggerKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openMenu(0);
    }
  };

  return (
    <div
      ref={rootRef}
      className={`custom-select ${isOpen ? 'is-open' : ''} ${className}`.trim()}
    >
      {label && <span className="custom-select-label">{label}</span>}

      <button
        type="button"
        className="custom-select-trigger"
        onClick={() => (isOpen ? closeMenu(0) : openMenu(0))}
        onFocus={() => clearCloseTimer()}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-label={label ? `${label}: ${selectedOption.label}` : selectedOption.label}
      >
        <span className="custom-select-value">{selectedOption.label}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            id={listboxId}
            className="custom-select-menu"
            role="listbox"
            initial={{ opacity: 0, y: -8, scale: 0.985, filter: 'blur(3px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -5, scale: 0.992, filter: 'blur(2px)' }}
            transition={{
              opacity: { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
              y: { duration: 0.46, ease: [0.16, 1, 0.3, 1] },
              scale: { duration: 0.46, ease: [0.16, 1, 0.3, 1] },
              filter: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
            }}
            onPointerEnter={() => clearCloseTimer()}
          >
            {options.map((option, index) => {
              const isActive = option.value === value;

              return (
                <motion.button
                  type="button"
                  key={option.value}
                  className={`custom-select-option ${isActive ? 'is-active' : ''}`}
                  role="option"
                  aria-selected={isActive}
                  onClick={() => handleSelect(option.value)}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -4 }}
                  transition={{
                    duration: 0.26,
                    delay: index * 0.035,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <span>{option.label}</span>
                  {isActive && <Check size={16} aria-hidden="true" />}
                </motion.button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


function toArray(value) {
  if (Array.isArray(value)) return value.map(String).map(item => item.trim()).filter(Boolean);
  if (typeof value === 'string') return value.split(',').map(item => item.trim()).filter(Boolean);
  return [];
}

function normalizeSpecialist(specialist) {
  const tags = toArray(specialist.tags || specialist.specialization);

  return {
    ...specialist,
    id: Number(specialist.id),
    user_id: Number(specialist.user_id || 0),
    name: specialist.name || 'Специалист Лучика',
    photo: specialist.photo || specialist.avatar || '',
    online: Boolean(Number(specialist.online || 0) || specialist.online === true),
    isActive: Boolean(Number(specialist.is_active ?? specialist.isActive ?? 1)),
    rating: Number(specialist.rating || 0),
    reviews: Number(specialist.reviews || specialist.reviews_count || 0),
    price: Number(specialist.price || specialist.price_per_hour || 0),
    experience: Number(specialist.experience || 0),
    specialization: specialist.specialization || tags.join(', '),
    description: specialist.description || specialist.microOffer || 'Помогает бережно разобраться в запросе и подобрать комфортный темп работы.',
    education: specialist.education || 'Информация об образовании уточняется.',
    tags,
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

function matchesPrice(price, filter) {
  if (filter === 'all') return true;
  if (filter === 'upTo2000') return price > 0 && price <= 2000;
  if (filter === '2000to3000') return price >= 2000 && price <= 3000;
  if (filter === 'above3000') return price >= 3000;
  return true;
}

function matchesExperience(experience, filter) {
  if (filter === 'all') return true;
  if (filter === '0-3') return experience <= 3;
  if (filter === '3-6') return experience > 3 && experience <= 6;
  if (filter === '6-10') return experience > 6 && experience <= 10;
  if (filter === '10+') return experience > 10;
  return true;
}

function SpecialistCard({ specialist, onOpenDetails, onBook }) {
  const [spotlight, setSpotlight] = useState({ x: 50, y: 50 });
  const topTags = specialist.tags.slice(0, 3);

  const handleMouseMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setSpotlight({
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
    });
  };

  return (
    <motion.article
      className="specialist-card"
      variants={cardVariants}
      whileHover={{ y: -6, scale: 1.008 }}
      whileTap={{ scale: 0.992 }}
      onMouseMove={handleMouseMove}
      style={{ '--spotlight-x': `${spotlight.x}%`, '--spotlight-y': `${spotlight.y}%` }}
    >
      <button
        type="button"
        className="specialist-photo"
        onClick={() => onOpenDetails(specialist)}
        aria-label={`Открыть профиль: ${specialist.name}`}
      >
        {specialist.photo ? (
          <img src={specialist.photo} alt={specialist.name} loading="lazy" />
        ) : (
          <span className="specialist-photo-fallback" role="img" aria-label={specialist.name}>
            {getInitials(specialist.name)}
          </span>
        )}
        {specialist.online && (
          <span className="specialist-online-badge">
            <span aria-hidden="true" /> Онлайн
          </span>
        )}
        <span className="specialist-availability">
          <Clock3 size={14} /> Расписание в профиле
        </span>
      </button>

      <div className="specialist-info">
        <div className="specialist-topline">
          <span className="specialist-rating">
            <Star size={15} fill="currentColor" />
            {specialist.rating ? specialist.rating.toFixed(1) : '—'}
          </span>
          <span className="specialist-reviews">
            {specialist.reviews} {pluralizeReviews(specialist.reviews)}
          </span>
        </div>

        <button type="button" className="specialist-name-btn" onClick={() => onOpenDetails(specialist)}>
          {specialist.name}
        </button>

        <p className="specialist-summary">{specialist.description}</p>

        <div className="specialist-tags" aria-label="Направления работы">
          {topTags.map(tag => (
            <span className="specialist-tag" key={tag}>{tag}</span>
          ))}
          {specialist.tags.length > 3 && <span className="specialist-tag specialist-tag-more">+{specialist.tags.length - 3}</span>}
        </div>

        <div className="specialist-metrics">
          <span><Award size={15} /> {specialist.experience} {pluralizeYears(specialist.experience)} опыта</span>
          <span><ShieldCheck size={15} /> Профиль заполнен</span>
        </div>

        <div className="specialist-footer">
          <div className="specialist-price">
            {formatPrice(specialist.price)}
            <span>/ 50 минут</span>
          </div>

          <div className="specialist-actions">
            <button type="button" className="specialist-secondary-btn" onClick={() => onOpenDetails(specialist)}>
              Профиль
            </button>
            <button type="button" className="specialist-primary-btn" onClick={() => onBook(specialist)}>
              Записаться <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}

function Specialists({ setPage, setSelectedSpecialistId }) {
  const [specialists, setSpecialists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [catalogNotice, setCatalogNotice] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [priceFilter, setPriceFilter] = useState('all');
  const [directionFilter, setDirectionFilter] = useState('all');
  const [experienceFilter, setExperienceFilter] = useState('all');
  const [sortBy, setSortBy] = useState('recommended');
  const [visibleCount, setVisibleCount] = useState(6);
  const [showFilters, setShowFilters] = useState(false);

  const activeFiltersCount = useMemo(() => {
    return [
      searchTerm.trim() ? 'search' : null,
      directionFilter !== 'all' ? 'direction' : null,
      priceFilter !== 'all' ? 'price' : null,
      experienceFilter !== 'all' ? 'experience' : null,
    ].filter(Boolean).length;
  }, [directionFilter, experienceFilter, priceFilter, searchTerm]);

  const activeFilterItems = useMemo(() => {
    const items = [];
    const trimmedSearch = searchTerm.trim();

    if (trimmedSearch) {
      items.push({
        key: 'search',
        label: `Запрос: ${trimmedSearch}`,
        onRemove: () => setSearchTerm(''),
      });
    }

    if (directionFilter !== 'all') {
      items.push({
        key: 'direction',
        label: DIRECTION_OPTIONS.find(option => option.value === directionFilter)?.label || 'Направление',
        onRemove: () => setDirectionFilter('all'),
      });
    }

    if (priceFilter !== 'all') {
      items.push({
        key: 'price',
        label: PRICE_OPTIONS.find(option => option.value === priceFilter)?.label || 'Стоимость',
        onRemove: () => setPriceFilter('all'),
      });
    }

    if (experienceFilter !== 'all') {
      items.push({
        key: 'experience',
        label: EXPERIENCE_OPTIONS.find(option => option.value === experienceFilter)?.label || 'Опыт',
        onRemove: () => setExperienceFilter('all'),
      });
    }

    return items;
  }, [directionFilter, experienceFilter, priceFilter, searchTerm]);

  useEffect(() => {
    const controller = new AbortController();

    const fetchSpecialists = async () => {
      setLoading(true);
      setLoadError('');
      setCatalogNotice('');

      try {
        const response = await fetch(`${API_BASE}/get-specialists.php`, {
          credentials: 'include',
          signal: controller.signal,
        });
        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Не удалось загрузить специалистов');
        }

        const normalizedSpecialists = (data.specialists || []).map(normalizeSpecialist);
        setSpecialists(normalizedSpecialists);
        localStorage.setItem('luchik:specialists-cache', JSON.stringify(normalizedSpecialists));
      } catch (error) {
        if (error.name === 'AbortError') return;
        console.error('Error fetching specialists:', error);

        try {
          const cachedSpecialists = JSON.parse(localStorage.getItem('luchik:specialists-cache') || '[]');

          if (Array.isArray(cachedSpecialists) && cachedSpecialists.length > 0) {
            setSpecialists(cachedSpecialists.map(item => normalizeSpecialist({ ...item, online: false })));
            setCatalogNotice('Показываем сохранённые анкеты. Актуальная доступность обновится позже.');
            return;
          }
        } catch (cacheError) {
          console.error('Specialists cache error:', cacheError);
        }

        setLoadError('Не удалось загрузить специалистов. Попробуйте обновить страницу немного позже.');
      } finally {
        setLoading(false);
      }
    };

    fetchSpecialists();

    return () => controller.abort();
  }, []);

  useEffect(() => {
    setVisibleCount(6);
  }, [directionFilter, experienceFilter, priceFilter, searchTerm, sortBy]);

  useEffect(() => {
    document.body.style.overflow = showFilters ? 'hidden' : '';

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setShowFilters(false);
      }
    };

    window.addEventListener('keydown', handleEscape);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleEscape);
    };
  }, [showFilters]);

  const filteredSpecialists = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    const filtered = specialists.filter(specialist => {
      const searchable = [
        specialist.name,
        specialist.specialization,
        specialist.description,
        specialist.education,
        ...specialist.tags,
      ].join(' ').toLowerCase();

      const matchesSearch = !query || searchable.includes(query);
      const matchesDirection = directionFilter === 'all' || searchable.includes(directionFilter.toLowerCase());

      return (
        matchesSearch &&
        matchesDirection &&
        matchesPrice(specialist.price, priceFilter) &&
        matchesExperience(specialist.experience, experienceFilter)
      );
    });

    return filtered.sort((first, second) => {
      if (sortBy === 'rating') return second.rating - first.rating;
      if (sortBy === 'priceAsc') return (first.price || Number.MAX_SAFE_INTEGER) - (second.price || Number.MAX_SAFE_INTEGER);
      if (sortBy === 'experience') return second.experience - first.experience;
      return (second.rating * 10 + second.reviews + second.experience) - (first.rating * 10 + first.reviews + first.experience);
    });
  }, [directionFilter, experienceFilter, priceFilter, searchTerm, sortBy, specialists]);

  const displayedSpecialists = filteredSpecialists.slice(0, visibleCount);
  const hasMore = visibleCount < filteredSpecialists.length;

  const resetFilters = () => {
    setSearchTerm('');
    setPriceFilter('all');
    setDirectionFilter('all');
    setExperienceFilter('all');
    setSortBy('recommended');
  };

  const handleOpenProfile = (specialist) => {
    localStorage.setItem('luchik:selected-specialist-id', String(specialist.id));
    localStorage.setItem('luchik:selected-specialist-preview', JSON.stringify(specialist));

    if (typeof setSelectedSpecialistId === 'function') {
      setSelectedSpecialistId(specialist.id);
    }

    setPage('specialist-profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openBookingPage = (specialist) => {
    localStorage.setItem('luchik:selected-specialist-id', String(specialist.id));
    localStorage.setItem('luchik:selected-specialist-preview', JSON.stringify(specialist));
    localStorage.setItem('luchik:profile-scroll-target', 'booking');

    if (typeof setSelectedSpecialistId === 'function') {
      setSelectedSpecialistId(specialist.id);
    }

    setPage('specialist-profile');
  };

  if (loading) {
    return (
      <main className="specialists-page specialists-page-loading" aria-busy="true">
        <div className="specialists-container">
          <div className="specialists-loading-card">
            <div className="specialists-spinner" aria-hidden="true" />
            <h1>Подбираем специалистов</h1>
            <p>Загружаем анкеты, направления и ближайшее удобное время.</p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <motion.main
      className="specialists-page"
      variants={pageVariants}
      initial="hidden"
      animate="visible"
    >
      <div className="specialists-bg specialists-bg-one" aria-hidden="true" />
      <div className="specialists-bg specialists-bg-two" aria-hidden="true" />

      <div className="specialists-container">
        <motion.section className="specialists-catalog-strip" variants={revealVariants}>
          <div>
            <span className="specialists-strip-kicker"><Sparkles size={16} /> Каталог специалистов</span>
            <h1>Специалисты</h1>
          </div>
          <p>
            {filteredSpecialists.length} из {specialists.length} анкет подходят под текущие параметры.
          </p>
        </motion.section>

        <motion.section className="specialists-search-panel" variants={revealVariants}>
          <div className="specialists-search-main">
            <Search size={20} />
            <input
              type="search"
              placeholder="Имя, запрос или направление"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              aria-label="Поиск специалиста"
            />
            {searchTerm && (
              <button
                type="button"
                className="specialists-search-clear"
                onClick={() => setSearchTerm('')}
                aria-label="Очистить поиск"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <button
            type="button"
            className="specialists-filter-toggle"
            onClick={() => setShowFilters(true)}
            aria-expanded={showFilters}
          >
            <SlidersHorizontal size={18} />
            Фильтры
            {activeFiltersCount > 0 && <span>{activeFiltersCount}</span>}
          </button>
        </motion.section>

        <motion.div className="specialists-quick-filters" variants={revealVariants} aria-label="Быстрые направления">
          {DIRECTION_OPTIONS.slice(0, 6).map(option => (
            <button
              type="button"
              key={option.value}
              className={directionFilter === option.value ? 'is-active' : ''}
              onClick={() => setDirectionFilter(option.value)}
            >
              {option.label}
            </button>
          ))}
        </motion.div>

        {activeFilterItems.length > 0 && (
          <motion.div className="specialists-active-filters" variants={revealVariants} aria-label="Активные фильтры">
            <span>Вы применили:</span>
            {activeFilterItems.map(item => (
              <button type="button" key={item.key} onClick={item.onRemove}>
                {item.label}
                <X size={14} />
              </button>
            ))}
            <button type="button" className="specialists-active-reset" onClick={resetFilters}>
              Сбросить всё
            </button>
          </motion.div>
        )}

        <motion.section className="specialists-layout" variants={revealVariants}>
          <aside className="specialists-sidebar" aria-label="Фильтры специалистов">
            <div className="filters-card">
              <div className="filters-card-header">
                <div>
                  <h2>Фильтры</h2>
                  <p>Направление, стоимость, опыт и порядок показа.</p>
                </div>
                <button type="button" className="filters-reset-icon" onClick={resetFilters} aria-label="Сбросить фильтры">
                  <RotateCcw size={17} />
                </button>
              </div>

              <CustomSelect
                className="filter-field"
                label="Направление"
                value={directionFilter}
                options={DIRECTION_OPTIONS}
                onChange={setDirectionFilter}
              />

              <CustomSelect
                className="filter-field"
                label="Стоимость"
                value={priceFilter}
                options={PRICE_OPTIONS}
                onChange={setPriceFilter}
              />

              <CustomSelect
                className="filter-field"
                label="Опыт"
                value={experienceFilter}
                options={EXPERIENCE_OPTIONS}
                onChange={setExperienceFilter}
              />

              <CustomSelect
                className="filter-field"
                label="Сортировка"
                value={sortBy}
                options={SORT_OPTIONS}
                onChange={setSortBy}
              />

              {activeFilterItems.length > 0 && (
                <div className="filters-applied" aria-label="Активные фильтры в боковой панели">
                  {activeFilterItems.map(item => (
                    <button type="button" key={item.key} onClick={item.onRemove}>
                      {item.label}
                      <X size={13} />
                    </button>
                  ))}
                </div>
              )}

              {activeFiltersCount > 0 && (
                <button type="button" className="filters-reset-btn" onClick={resetFilters}>
                  Сбросить все параметры
                </button>
              )}
            </div>
          </aside>

          <section className="specialists-results" aria-live="polite">
            <div className="specialists-results-top">
              <div>
                <span className="specialists-result-count">
                  {filteredSpecialists.length} {filteredSpecialists.length === 1 ? 'специалист' : 'специалистов'}
                </span>
                <p>Список обновляется сразу после изменения поиска или фильтров.</p>
              </div>

              <CustomSelect
                className="specialists-sort-mobile"
                label="Сортировка"
                value={sortBy}
                options={SORT_OPTIONS}
                onChange={setSortBy}
              />
            </div>

            {catalogNotice && !loadError && (
              <div className="specialists-cache-notice" role="status">
                {catalogNotice}
              </div>
            )}

            {loadError && (
              <div className="specialists-state-card specialists-state-error">
                <h2>Не получилось загрузить анкеты</h2>
                <p>{loadError}</p>
                <button type="button" onClick={() => window.location.reload()}>Обновить страницу</button>
              </div>
            )}

            {!loadError && filteredSpecialists.length === 0 && (
              <div className="specialists-state-card">
                <h2>Пока ничего не нашли</h2>
                <p>Попробуйте изменить запрос, убрать часть фильтров или выбрать другое направление.</p>
                <button type="button" onClick={resetFilters}>Показать всех специалистов</button>
              </div>
            )}

            {!loadError && displayedSpecialists.length > 0 && (
              <motion.div className="specialists-grid" variants={pageVariants} initial="hidden" animate="visible">
                {displayedSpecialists.map(specialist => (
                  <SpecialistCard
                    key={specialist.id}
                    specialist={specialist}
                    onOpenDetails={handleOpenProfile}
                    onBook={openBookingPage}
                  />
                ))}
              </motion.div>
            )}

            {hasMore && (
              <div className="load-more">
                <button type="button" className="load-more-btn" onClick={() => setVisibleCount(prev => prev + 6)}>
                  Показать ещё <ChevronDown size={18} />
                </button>
              </div>
            )}
          </section>
        </motion.section>
      </div>

      <AnimatePresence>
        {showFilters && (
          <motion.div
            className="mobile-filters-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowFilters(false)}
          >
            <motion.aside
              className="mobile-filters-sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              onClick={(event) => event.stopPropagation()}
              aria-label="Фильтры специалистов"
            >
              <div className="mobile-sheet-header">
                <div>
                  <h2>Фильтры</h2>
                  <p>Уточните подбор под свой запрос.</p>
                </div>
                <button type="button" onClick={() => setShowFilters(false)} aria-label="Закрыть фильтры"><X size={20} /></button>
              </div>

              <CustomSelect
                className="filter-field"
                label="Направление"
                value={directionFilter}
                options={DIRECTION_OPTIONS}
                onChange={setDirectionFilter}
              />

              <CustomSelect
                className="filter-field"
                label="Стоимость"
                value={priceFilter}
                options={PRICE_OPTIONS}
                onChange={setPriceFilter}
              />

              <CustomSelect
                className="filter-field"
                label="Опыт"
                value={experienceFilter}
                options={EXPERIENCE_OPTIONS}
                onChange={setExperienceFilter}
              />

              <CustomSelect
                className="filter-field"
                label="Сортировка"
                value={sortBy}
                options={SORT_OPTIONS}
                onChange={setSortBy}
              />

              <div className="mobile-sheet-actions">
                <button type="button" className="filters-reset-btn" onClick={resetFilters}>Сбросить</button>
                <button type="button" className="mobile-apply-btn" onClick={() => setShowFilters(false)}>Показать специалистов</button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

    </motion.main>
  );
}

export default Specialists;
