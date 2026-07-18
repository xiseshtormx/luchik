import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import '../styles/auth.css';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '/backend').replace(/\/$/, '');
const AUTH_MOBILE_QUERY = '(max-width: 720px)';

const initialFormState = {
  name: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  agree: false,
  remember: true
};

const passwordLevels = [
  { min: 0, label: 'Пока слабый', tone: 'weak' },
  { min: 2, label: 'Уже лучше', tone: 'medium' },
  { min: 3, label: 'Надёжный', tone: 'strong' }
];

const entranceTransition = {
  duration: 0.48,
  ease: [0.22, 1, 0.36, 1]
};


function useAuthMobileLayout() {
  const [isMobileLayout, setIsMobileLayout] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia(AUTH_MOBILE_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;

    const mediaQuery = window.matchMedia(AUTH_MOBILE_QUERY);
    const handleChange = (event) => setIsMobileLayout(event.matches);

    setIsMobileLayout(mediaQuery.matches);

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  return isMobileLayout;
}

function getPasswordScore(password) {
  if (!password) return 0;

  const checks = [
    password.length >= 8,
    /[a-zа-яё]/i.test(password),
    /\d/.test(password),
    /[^a-zа-яё0-9]/i.test(password)
  ];

  return checks.filter(Boolean).length;
}

function getPasswordLevel(score) {
  if (score >= 3) return passwordLevels[2];
  if (score >= 2) return passwordLevels[1];
  return passwordLevels[0];
}

function normalizeApiMessage(message, fallback) {
  if (!message) return fallback;

  const lowerMessage = message.toLowerCase();

  if (lowerMessage.includes('email') && lowerMessage.includes('существ')) {
    return 'Такой email уже используется. Попробуйте войти или укажите другой адрес.';
  }

  if (lowerMessage.includes('неверный email') || lowerMessage.includes('пароль')) {
    return 'Проверьте email и пароль. Возможно, в данных есть ошибка.';
  }

  if (lowerMessage.includes('некорректный email')) {
    return 'Введите корректный email, чтобы мы могли сохранить ваш кабинет.';
  }

  return message;
}

function AuthField({
  id,
  label,
  name,
  value,
  type = 'text',
  icon,
  placeholder,
  autoComplete,
  error,
  onChange,
  rightAction,
  required = false
}) {
  return (
    <label className={`auth-field ${error ? 'has-error' : ''}`} htmlFor={id}>
      <span className="auth-field-label">
        <i className={icon} aria-hidden="true" />
        {label}
      </span>
      <span className="auth-input-shell">
        <input
          id={id}
          name={name}
          type={type}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          onChange={onChange}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          required={required}
        />
        {rightAction}
      </span>
      <AnimatePresence initial={false}>
        {error && (
          <motion.span
            id={`${id}-error`}
            className="auth-field-error"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
          >
            {error}
          </motion.span>
        )}
      </AnimatePresence>
    </label>
  );
}

function Auth({ setPage }) {
  const [activeTab, setActiveTab] = useState(() => (
    ['specialists', 'specialist-profile'].includes(localStorage.getItem('redirectAfterLogin')) ? 'login' : 'register'
  ));
  const [formData, setFormData] = useState(initialFormState);
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: '', text: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const isMobileLayout = useAuthMobileLayout();

  const passwordScore = useMemo(() => getPasswordScore(formData.password), [formData.password]);
  const passwordLevel = useMemo(() => getPasswordLevel(passwordScore), [passwordScore]);

  useEffect(() => {
    const redirectAfterLogin = localStorage.getItem('redirectAfterLogin');

    if (['specialists', 'specialist-profile'].includes(redirectAfterLogin)) {
      setActiveTab('login');
      setStatus({
        type: 'info',
        text: 'Войдите, чтобы продолжить запись к выбранному специалисту.'
      });
    }
  }, []);

  const clearFeedback = () => {
    setStatus({ type: '', text: '' });
    setFieldErrors({});
  };

  const handleTabChange = (tab) => {
    if (loading || tab === activeTab) return;
    setActiveTab(tab);
    clearFeedback();
  };

  const handleInputChange = (event) => {
    const { name, value, type, checked } = event.target;

    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));

    setStatus({ type: '', text: '' });
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validateLogin = () => {
    const errors = {};

    if (!formData.email.trim()) {
      errors.email = 'Укажите email, с которым создавали кабинет.';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      errors.email = 'Введите email в привычном формате: name@example.ru.';
    }

    if (!formData.password) {
      errors.password = 'Введите пароль от личного кабинета.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateRegister = () => {
    const errors = {};

    if (!formData.name.trim()) {
      errors.name = 'Напишите, как к вам обращаться.';
    }

    if (!formData.email.trim()) {
      errors.email = 'Email нужен, чтобы сохранить доступ к кабинету.';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      errors.email = 'Введите корректный email.';
    }

    if (formData.phone.trim() && !/^[+\d\s()-]{7,}$/.test(formData.phone.trim())) {
      errors.phone = 'Проверьте номер телефона или оставьте поле пустым.';
    }

    if (!formData.password) {
      errors.password = 'Придумайте пароль для входа.';
    } else if (formData.password.length < 8) {
      errors.password = 'Минимум 8 символов — так кабинет будет защищённее.';
    }

    if (!formData.confirmPassword) {
      errors.confirmPassword = 'Повторите пароль, чтобы исключить опечатку.';
    } else if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Пароли не совпадают.';
    }

    if (!formData.agree) {
      errors.agree = 'Подтвердите согласие, чтобы создать кабинет.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    setStatus({ type: '', text: '' });

    if (!validateRegister()) return;

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/register.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
          phone: formData.phone.trim(),
          role: 'client'
        })
      });

      const data = await response.json();

      if (data.success) {
        setFormData(initialFormState);
        setStatus({
          type: 'success',
          text: 'Личный кабинет создан. Теперь войдите, чтобы продолжить запись и сохранить свои данные.'
        });
        setTimeout(() => {
          setActiveTab('login');
        }, 900);
      } else {
        setStatus({
          type: 'error',
          text: normalizeApiMessage(data.message, 'Не удалось создать кабинет. Попробуйте ещё раз.')
        });
      }
    } catch (error) {
      console.error('Register error:', error);
      setStatus({
        type: 'error',
        text: 'Не удалось связаться с сервисом. Попробуйте ещё раз немного позже.'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setStatus({ type: '', text: '' });

    if (!validateLogin()) return;

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/login.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: formData.email.trim().toLowerCase(),
          password: formData.password
        })
      });

      const data = await response.json();

      if (data.success) {
        localStorage.setItem('user', JSON.stringify(data.user));
        localStorage.setItem('isAuthenticated', 'true');
        window.dispatchEvent(new Event('luchik:auth-changed'));

        const redirectTo = localStorage.getItem('redirectAfterLogin');
        localStorage.removeItem('redirectAfterLogin');

        setStatus({
          type: 'success',
          text: redirectTo === 'specialists'
            ? 'Готово. Возвращаем вас к выбору специалиста.'
            : 'Готово. Открываем ваш личный кабинет.'
        });

        setTimeout(() => {
          if (redirectTo === 'specialists') {
            setPage('specialists');
            return;
          }

          if (redirectTo === 'specialist-profile') {
            localStorage.setItem('luchik:profile-scroll-target', 'booking');
            setPage('specialist-profile');
            return;
          }

          setPage('profile');
        }, 550);
      } else {
        setStatus({
          type: 'error',
          text: normalizeApiMessage(data.message, 'Проверьте email и пароль. Возможно, в данных есть ошибка.')
        });
      }
    } catch (error) {
      console.error('Login error:', error);
      setStatus({
        type: 'error',
        text: 'Не удалось войти. Проверьте подключение и повторите попытку.'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSpecialistInterest = () => {
    setStatus({
      type: 'info',
      text: 'Для специалистов будет отдельная заявка с проверкой профиля. Сейчас можно познакомиться с принципами сервиса.'
    });
    setTimeout(() => setPage('about'), 650);
  };

  const formVariants = isMobileLayout
    ? {
        hidden: { opacity: 0, y: 8 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1], staggerChildren: 0.025 }
        },
        exit: {
          opacity: 0,
          y: -4,
          transition: { duration: 0.12 }
        }
      }
    : {
        hidden: { opacity: 0, y: 18, filter: 'blur(4px)' },
        visible: {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1], staggerChildren: 0.04 }
        },
        exit: {
          opacity: 0,
          y: -12,
          filter: 'blur(3px)',
          transition: { duration: 0.22 }
        }
      };

  const fieldMotion = isMobileLayout
    ? {
        hidden: { opacity: 0, y: 6 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] } }
      }
    : {
        hidden: { opacity: 0, y: 12 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] } }
      };

  const isRegister = activeTab === 'register';

  const story = isRegister
    ? {
        tone: 'register',
        kicker: 'Первый шаг — без давления',
        title: 'Создайте пространство, где поддержка будет рядом.',
        text: 'Личный кабинет помогает сохранить выбранного специалиста, записаться в удобное время и бережно отслеживать состояние между встречами.',
        benefits: [
          { icon: 'fas fa-lock', text: 'Приватный кабинет' },
          { icon: 'fas fa-calendar-check', text: 'Запись без звонков' },
          { icon: 'fas fa-book-open', text: 'Дневник состояния' }
        ],
        careIcon: 'fas fa-heart',
        care: 'Создавайте кабинет только тогда, когда вам комфортно. Посмотреть специалистов можно и без регистрации.'
      }
    : {
        tone: 'login',
        kicker: 'С возвращением',
        title: 'Продолжите там, где остановились.',
        text: 'Войдите, чтобы открыть свои записи, вернуться к дневнику состояния и продолжить выбор специалиста без лишних шагов.',
        benefits: [
          { icon: 'fas fa-clock', text: 'Ближайшая запись' },
          { icon: 'fas fa-bookmark', text: 'Сохранённый выбор' },
          { icon: 'fas fa-chart-line', text: 'Динамика состояния' }
        ],
        careIcon: 'fas fa-star',
        care: 'После входа мы вернём вас к записи или откроем личный кабинет — в зависимости от того, с чего вы начали.'
      };

  return (
    <main className="auth-page" aria-label="Вход и регистрация в Лучик">
      <div className="auth-background" aria-hidden="true">
        <span className="auth-orb auth-orb-one" />
        <span className="auth-orb auth-orb-two" />
        <span className="auth-orb auth-orb-three" />
        <span className="auth-line auth-line-one" />
        <span className="auth-line auth-line-two" />
        <span className="auth-grain" />
      </div>

      <motion.section
        layout={!isMobileLayout}
        className={`auth-shell ${isRegister ? 'auth-shell-register' : 'auth-shell-login'} ${isMobileLayout ? 'auth-shell-mobile' : ''}`}
        initial={isMobileLayout ? { opacity: 0, y: 14 } : { opacity: 0, y: 34, scale: 0.985 }}
        animate={isMobileLayout ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, scale: 1 }}
        transition={isMobileLayout ? { duration: 0.28, ease: [0.22, 1, 0.36, 1] } : entranceTransition}
      >
        <motion.aside
          layout={!isMobileLayout}
          className={`auth-story-card auth-story-${story.tone}`}
          initial={isMobileLayout ? { opacity: 0, y: 8 } : { opacity: 0, x: -28 }}
          animate={isMobileLayout ? { opacity: 1, y: 0 } : { opacity: 1, x: 0 }}
          transition={isMobileLayout ? { duration: 0.22, ease: [0.22, 1, 0.36, 1] } : { ...entranceTransition, delay: 0.1 }}
        >
          <div className="auth-brand-row">
            <button className="auth-logo-button" type="button" onClick={() => setPage('home')} aria-label="Вернуться на главную">
              <img src="/images/luchik-logo.png" alt="" />
            </button>
            <div>
              <span className="auth-brand-name">Лучик</span>
              <span className="auth-brand-caption">бережная онлайн-запись</span>
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`story-copy-${activeTab}`}
              className="auth-story-copy"
              initial={isMobileLayout ? { opacity: 0, y: 6 } : { opacity: 0, y: 16, filter: 'blur(4px)' }}
              animate={isMobileLayout ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={isMobileLayout ? { opacity: 0, y: -4 } : { opacity: 0, y: -12, filter: 'blur(3px)' }}
              transition={isMobileLayout ? { duration: 0.18, ease: [0.22, 1, 0.36, 1] } : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="auth-kicker">{story.kicker}</span>
              <h1>{story.title}</h1>
              <p>{story.text}</p>
            </motion.div>
          </AnimatePresence>

          <motion.div
            key={`story-benefits-${activeTab}`}
            className="auth-benefit-grid"
            aria-label={isRegister ? 'Преимущества личного кабинета' : 'Что доступно после входа'}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1], delay: 0.08 }}
          >
            {story.benefits.map((benefit) => (
              <motion.div key={benefit.text} className="auth-benefit" whileHover={isMobileLayout ? undefined : { y: -4 }} whileTap={{ scale: 0.98 }}>
                <i className={benefit.icon} aria-hidden="true" />
                <span>{benefit.text}</span>
              </motion.div>
            ))}
          </motion.div>

          <AnimatePresence mode="wait" initial={false}>
            {isRegister ? (
              <motion.div
                key="register-preview"
                className="auth-preview-card"
                initial={isMobileLayout ? { opacity: 0, y: 8 } : { opacity: 0, y: 24, filter: 'blur(4px)' }}
                animate={isMobileLayout ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={isMobileLayout ? { opacity: 0, y: -4 } : { opacity: 0, y: -16, filter: 'blur(3px)' }}
                transition={isMobileLayout ? { duration: 0.18, ease: [0.22, 1, 0.36, 1] } : { ...entranceTransition, delay: 0.04 }}
              >
                <div className="auth-preview-topline">
                  <span>После регистрации</span>
                  <strong>всё рядом</strong>
                </div>
                <div className="auth-mood-preview" aria-hidden="true">
                  <span style={{ height: '38%' }} />
                  <span style={{ height: '54%' }} />
                  <span style={{ height: '44%' }} />
                  <span style={{ height: '66%' }} />
                  <span style={{ height: '78%' }} />
                </div>
                <div className="auth-mini-note">
                  <i className="fas fa-pen-nib" aria-hidden="true" />
                  <div>
                    <span>Дневник состояния</span>
                    <p>“После записи стало понятнее, с чего начать.”</p>
                  </div>
                </div>
                <div className="auth-appointment-chip">
                  <i className="fas fa-clock" aria-hidden="true" />
                  <span>Ближайшая консультация сохраняется в кабинете</span>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="login-preview"
                className="auth-preview-card auth-return-preview"
                initial={isMobileLayout ? { opacity: 0, y: 8 } : { opacity: 0, y: 24, filter: 'blur(4px)' }}
                animate={isMobileLayout ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={isMobileLayout ? { opacity: 0, y: -4 } : { opacity: 0, y: -16, filter: 'blur(3px)' }}
                transition={isMobileLayout ? { duration: 0.18, ease: [0.22, 1, 0.36, 1] } : { ...entranceTransition, delay: 0.04 }}
              >
                <div className="auth-preview-topline">
                  <span>Ваш кабинет</span>
                  <strong>готов к продолжению</strong>
                </div>
                <div className="auth-return-stack">
                  <div className="auth-return-item is-highlighted">
                    <i className="fas fa-calendar-day" aria-hidden="true" />
                    <div>
                      <span>Ближайшая запись</span>
                      <p>Проверьте дату, время и детали консультации.</p>
                    </div>
                  </div>
                  <div className="auth-return-item">
                    <i className="fas fa-book-open" aria-hidden="true" />
                    <div>
                      <span>Дневник состояния</span>
                      <p>Вернитесь к заметкам и динамике самочувствия.</p>
                    </div>
                  </div>
                  <div className="auth-return-item">
                    <i className="fas fa-user-doctor" aria-hidden="true" />
                    <div>
                      <span>Выбор специалиста</span>
                      <p>Продолжите подбор или откройте сохранённую анкету.</p>
                    </div>
                  </div>
                </div>
                <div className="auth-appointment-chip">
                  <i className="fas fa-arrow-right" aria-hidden="true" />
                  <span>После входа вы попадёте туда, где остановились</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`care-${activeTab}`}
              className="auth-care-note"
              initial={isMobileLayout ? { opacity: 0, y: 6 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={isMobileLayout ? { opacity: 0, y: -4 } : { opacity: 0, y: -10 }}
              transition={isMobileLayout ? { duration: 0.18, ease: [0.22, 1, 0.36, 1] } : { duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
              <i className={story.careIcon} aria-hidden="true" />
              <span>{story.care}</span>
            </motion.div>
          </AnimatePresence>
        </motion.aside>

        <motion.section
          layout={!isMobileLayout}
          className="auth-panel"
          initial={isMobileLayout ? { opacity: 0, y: 8 } : { opacity: 0, x: 28 }}
          animate={isMobileLayout ? { opacity: 1, y: 0 } : { opacity: 1, x: 0 }}
          transition={isMobileLayout ? { duration: 0.22, ease: [0.22, 1, 0.36, 1] } : { ...entranceTransition, delay: 0.16 }}
        >
          <div className="auth-tabs" role="tablist" aria-label="Выберите действие">
            <button
              type="button"
              className={`auth-tab ${activeTab === 'login' ? 'is-active' : ''}`}
              onClick={() => handleTabChange('login')}
              disabled={loading}
              role="tab"
              aria-selected={activeTab === 'login'}
            >
              Вход
              {activeTab === 'login' && <motion.span className="auth-tab-indicator" layoutId={isMobileLayout ? undefined : 'auth-tab'} />}
            </button>
            <button
              type="button"
              className={`auth-tab ${activeTab === 'register' ? 'is-active' : ''}`}
              onClick={() => handleTabChange('register')}
              disabled={loading}
              role="tab"
              aria-selected={activeTab === 'register'}
            >
              Регистрация
              {activeTab === 'register' && <motion.span className="auth-tab-indicator" layoutId={isMobileLayout ? undefined : 'auth-tab'} />}
            </button>
          </div>

          <AnimatePresence initial={false} mode="wait">
            <motion.div
              key={activeTab}
              className="auth-panel-copy"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24 }}
            >
              <span className="auth-panel-label">{isRegister ? 'Новый кабинет' : 'Продолжить путь'}</span>
              <h2>{isRegister ? 'Создайте личный кабинет' : 'С возвращением'}</h2>
              <p>
                {isRegister
                  ? 'Сохраните запись, выбранного специалиста и дневник состояния в одном спокойном месте.'
                  : 'Войдите, чтобы продолжить запись, открыть дневник или посмотреть свои консультации.'}
              </p>
            </motion.div>
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {status.text && (
              <motion.div
                className={`auth-status auth-status-${status.type || 'info'}`}
                initial={{ opacity: 0, y: -8, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.985 }}
                role={status.type === 'error' ? 'alert' : 'status'}
              >
                <i
                  className={
                    status.type === 'success'
                      ? 'fas fa-check-circle'
                      : status.type === 'error'
                        ? 'fas fa-circle-exclamation'
                        : 'fas fa-circle-info'
                  }
                  aria-hidden="true"
                />
                <span>{status.text}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait">
            {isRegister ? (
              <motion.form
                key="register-form"
                className="auth-form"
                variants={formVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                onSubmit={handleRegister}
                noValidate
              >
                <motion.div variants={fieldMotion}>
                  <AuthField
                    id="auth-name"
                    name="name"
                    label="Как к вам обращаться"
                    icon="fas fa-user"
                    value={formData.name}
                    placeholder="Например, Анна"
                    autoComplete="name"
                    onChange={handleInputChange}
                    error={fieldErrors.name}
                    required
                  />
                </motion.div>

                <motion.div variants={fieldMotion}>
                  <AuthField
                    id="auth-email-register"
                    name="email"
                    label="Email"
                    icon="fas fa-envelope"
                    type="email"
                    value={formData.email}
                    placeholder="name@example.ru"
                    autoComplete="email"
                    onChange={handleInputChange}
                    error={fieldErrors.email}
                    required
                  />
                </motion.div>

                <motion.div variants={fieldMotion}>
                  <AuthField
                    id="auth-phone"
                    name="phone"
                    label="Телефон — по желанию"
                    icon="fas fa-phone"
                    type="tel"
                    value={formData.phone}
                    placeholder="+7 (___) ___-__-__"
                    autoComplete="tel"
                    onChange={handleInputChange}
                    error={fieldErrors.phone}
                  />
                </motion.div>

                <motion.div className="auth-form-row" variants={fieldMotion}>
                  <AuthField
                    id="auth-password-register"
                    name="password"
                    label="Пароль"
                    icon="fas fa-lock"
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    placeholder="Минимум 8 символов"
                    autoComplete="new-password"
                    onChange={handleInputChange}
                    error={fieldErrors.password}
                    required
                    rightAction={
                      <button
                        className="auth-input-action"
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                      >
                        <i className={showPassword ? 'fas fa-eye-slash' : 'fas fa-eye'} aria-hidden="true" />
                      </button>
                    }
                  />

                  <AuthField
                    id="auth-password-confirm"
                    name="confirmPassword"
                    label="Повторите пароль"
                    icon="fas fa-shield-halved"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={formData.confirmPassword}
                    placeholder="Без опечаток"
                    autoComplete="new-password"
                    onChange={handleInputChange}
                    error={fieldErrors.confirmPassword}
                    required
                    rightAction={
                      <button
                        className="auth-input-action"
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? 'Скрыть повтор пароля' : 'Показать повтор пароля'}
                      >
                        <i className={showConfirmPassword ? 'fas fa-eye-slash' : 'fas fa-eye'} aria-hidden="true" />
                      </button>
                    }
                  />
                </motion.div>

                <motion.div className={`password-strength password-strength-${passwordLevel.tone}`} variants={fieldMotion}>
                  <div className="password-strength-top">
                    <span>Надёжность пароля</span>
                    <strong>{formData.password ? passwordLevel.label : 'Появится после ввода'}</strong>
                  </div>
                  <div className="password-strength-bars" aria-hidden="true">
                    {[1, 2, 3, 4].map((item) => (
                      <span key={item} className={passwordScore >= item ? 'is-filled' : ''} />
                    ))}
                  </div>
                  <p>Лучше использовать не меньше 8 символов, буквы и цифры.</p>
                </motion.div>

                <motion.label className={`auth-checkbox ${fieldErrors.agree ? 'has-error' : ''}`} variants={fieldMotion}>
                  <input
                    type="checkbox"
                    name="agree"
                    checked={formData.agree}
                    onChange={handleInputChange}
                  />
                  <span className="auth-checkbox-control" aria-hidden="true" />
                  <span>
                    Я понимаю, что личный кабинет нужен для записи, сохранения данных и работы дневника состояния.
                  </span>
                </motion.label>

                <AnimatePresence initial={false}>
                  {fieldErrors.agree && (
                    <motion.span
                      className="auth-field-error auth-checkbox-error"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                    >
                      {fieldErrors.agree}
                    </motion.span>
                  )}
                </AnimatePresence>

                <motion.button className="auth-submit" type="submit" disabled={loading} variants={fieldMotion} whileTap={{ scale: 0.985 }}>
                  <span>{loading ? 'Создаём кабинет...' : 'Создать кабинет'}</span>
                  {loading ? <i className="fas fa-spinner auth-spin" aria-hidden="true" /> : <i className="fas fa-arrow-right" aria-hidden="true" />}
                </motion.button>
              </motion.form>
            ) : (
              <motion.form
                key="login-form"
                className="auth-form"
                variants={formVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                onSubmit={handleLogin}
                noValidate
              >
                <motion.div variants={fieldMotion}>
                  <AuthField
                    id="auth-email-login"
                    name="email"
                    label="Email"
                    icon="fas fa-envelope"
                    type="email"
                    value={formData.email}
                    placeholder="name@example.ru"
                    autoComplete="email"
                    onChange={handleInputChange}
                    error={fieldErrors.email}
                    required
                  />
                </motion.div>

                <motion.div variants={fieldMotion}>
                  <AuthField
                    id="auth-password-login"
                    name="password"
                    label="Пароль"
                    icon="fas fa-lock"
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    placeholder="Ваш пароль"
                    autoComplete="current-password"
                    onChange={handleInputChange}
                    error={fieldErrors.password}
                    required
                    rightAction={
                      <button
                        className="auth-input-action"
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                      >
                        <i className={showPassword ? 'fas fa-eye-slash' : 'fas fa-eye'} aria-hidden="true" />
                      </button>
                    }
                  />
                </motion.div>

                <motion.div className="auth-form-options" variants={fieldMotion}>
                  <label className="auth-checkbox auth-checkbox-compact">
                    <input
                      type="checkbox"
                      name="remember"
                      checked={formData.remember}
                      onChange={handleInputChange}
                    />
                    <span className="auth-checkbox-control" aria-hidden="true" />
                    <span>Запомнить вход</span>
                  </label>

                  <button
                    className="auth-quiet-button"
                    type="button"
                    onClick={() => setStatus({ type: 'info', text: 'Восстановление пароля появится чуть позже. Пока можно попробовать войти ещё раз.' })}
                  >
                    Забыли пароль?
                  </button>
                </motion.div>

                <motion.button className="auth-submit" type="submit" disabled={loading} variants={fieldMotion} whileTap={{ scale: 0.985 }}>
                  <span>{loading ? 'Проверяем данные...' : 'Войти в кабинет'}</span>
                  {loading ? <i className="fas fa-spinner auth-spin" aria-hidden="true" /> : <i className="fas fa-arrow-right" aria-hidden="true" />}
                </motion.button>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="auth-soft-divider">
            <span />
            <p>{isRegister ? 'или начните с просмотра специалистов' : 'ещё нет кабинета?'}</p>
            <span />
          </div>

          <div className="auth-secondary-actions">
            <motion.button type="button" className="auth-secondary-button" onClick={() => setPage('specialists')} whileTap={{ scale: 0.985 }}>
              <i className="fas fa-user-doctor" aria-hidden="true" />
              Посмотреть специалистов
            </motion.button>
            <motion.button type="button" className="auth-secondary-button auth-secondary-ghost" onClick={handleSpecialistInterest} whileTap={{ scale: 0.985 }}>
              <i className="fas fa-hand-holding-heart" aria-hidden="true" />
              Я специалист
            </motion.button>
          </div>
        </motion.section>
      </motion.section>
    </main>
  );
}

export default Auth;
