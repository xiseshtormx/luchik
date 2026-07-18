import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import '../styles/header.css';

const NAV_ITEMS = [
  { name: 'Как это работает', page: 'how-it-works', icon: 'fa-route' },
  { name: 'Специалисты', page: 'specialists', icon: 'fa-user-doctor' },
  { name: 'Отзывы', page: 'reviews', icon: 'fa-heart' },
  { name: 'О нас', page: 'about', icon: 'fa-circle-info' },
];

const dropdownVariants = {
  hidden: {
    opacity: 0,
    y: -10,
    scale: 0.96,
    filter: 'blur(4px)',
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: {
      type: 'spring',
      stiffness: 420,
      damping: 32,
      mass: 0.8,
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    scale: 0.98,
    filter: 'blur(3px)',
    transition: { duration: 0.16, ease: 'easeOut' },
  },
};

const mobilePanelVariants = {
  hidden: {
    opacity: 0,
    y: -18,
    scale: 0.96,
    filter: 'blur(8px)',
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: {
      type: 'spring',
      stiffness: 360,
      damping: 30,
      staggerChildren: 0.045,
      delayChildren: 0.04,
    },
  },
  exit: {
    opacity: 0,
    y: -12,
    scale: 0.98,
    filter: 'blur(4px)',
    transition: { duration: 0.18, ease: 'easeOut' },
  },
};

const mobileItemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 360, damping: 26 },
  },
};

const getStoredUser = () => {
  try {
    const storedUser = localStorage.getItem('user');
    const isAuthenticated = localStorage.getItem('isAuthenticated') === 'true';

    return storedUser && isAuthenticated ? JSON.parse(storedUser) : null;
  } catch (error) {
    console.error('Failed to parse user from localStorage:', error);
    localStorage.removeItem('user');
    localStorage.removeItem('isAuthenticated');
    return null;
  }
};

function Header({ setPage, currentPage }) {
  const [scrolled, setScrolled] = useState(false);
  const [user, setUser] = useState(null);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const userMenuRef = useRef(null);
  const mobileMenuRef = useRef(null);

  const navigateTo = useCallback(
    (page) => {
      setPage(page);
      setIsUserMenuOpen(false);
      setIsMobileMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setPage]
  );

  useEffect(() => {
    setUser(getStoredUser());
  }, [currentPage]);

  useEffect(() => {
    const handleStorageChange = () => setUser(getStoredUser());
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('luchik:auth-changed', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('luchik:auth-changed', handleStorageChange);
    };
  }, []);

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrolled(window.scrollY > 32);
          ticking = false;
        });
        ticking = true;
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('mobile-menu-opened', isMobileMenuOpen);

    return () => {
      document.body.classList.remove('mobile-menu-opened');
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsUserMenuOpen(false);
        setIsMobileMenuOpen(false);
      }
    };

    const handlePointerDown = (event) => {
      const target = event.target;
      const clickedOutsideUserMenu =
        userMenuRef.current && !userMenuRef.current.contains(target);
      const clickedOutsideMobileMenu =
        mobileMenuRef.current && !mobileMenuRef.current.contains(target);

      if (clickedOutsideUserMenu) setIsUserMenuOpen(false);
      if (clickedOutsideMobileMenu) setIsMobileMenuOpen(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/backend/logout.php', {
        credentials: 'include',
      });
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      localStorage.removeItem('user');
      localStorage.removeItem('isAuthenticated');
      window.dispatchEvent(new Event('luchik:auth-changed'));
      setUser(null);
      navigateTo('home');
    }
  };

  const getInitials = (name) => {
    if (!name) return '?';

    return name
      .trim()
      .split(/\s+/)
      .map((word) => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const renderDesktopNavItems = () =>
    NAV_ITEMS.map((item) => {
      const isActive = currentPage === item.page;

      return (
        <motion.button
          key={item.page}
          type="button"
          className={`nav__link ${isActive ? 'is-active' : ''}`}
          aria-current={isActive ? 'page' : undefined}
          onClick={() => navigateTo(item.page)}
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.97 }}
        >
          <span className="nav__link-text">{item.name}</span>
        </motion.button>
      );
    });

  const renderMobileNavItems = () =>
    NAV_ITEMS.map((item) => {
      const isActive = currentPage === item.page;

      return (
        <motion.button
          key={item.page}
          type="button"
          className={`mobile-nav__link ${isActive ? 'is-active' : ''}`}
          aria-current={isActive ? 'page' : undefined}
          onClick={() => navigateTo(item.page)}
          variants={mobileItemVariants}
          whileTap={{ scale: 0.98 }}
        >
          <i className={`fas ${item.icon}`} aria-hidden="true" />
          <span>{item.name}</span>
        </motion.button>
      );
    });

  return (
    <motion.header
      className={`site-header ${scrolled ? 'site-header--scrolled' : ''}`}
      initial={{ y: -18, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 280, damping: 28 }}
    >
      <div className="header-content">
        <motion.button
          type="button"
          className="logo"
          aria-label="Перейти на главную страницу"
          onClick={() => navigateTo('home')}
          whileHover={{ y: -1, scale: 1.015 }}
          whileTap={{ scale: 0.98 }}
        >
          <span className="logo__halo" aria-hidden="true" />
          <img src="/images/luchik-logo.png" alt="Лучик" />
        </motion.button>

        <nav className="nav" aria-label="Основная навигация">
          {renderDesktopNavItems()}
        </nav>

        <div className="header-right">
          {user ? (
            <div className="user-menu" ref={userMenuRef}>
              <motion.button
                type="button"
                className="user-avatar"
                aria-label="Открыть меню пользователя"
                aria-haspopup="menu"
                aria-expanded={isUserMenuOpen}
                onClick={() => setIsUserMenuOpen((opened) => !opened)}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
              >
                {user.avatar ? (
                  <img src={user.avatar} alt="" aria-hidden="true" />
                ) : (
                  <span className="avatar-initials" aria-hidden="true">
                    {getInitials(user.name)}
                  </span>
                )}
                <span className="user-menu__name">{user.name || 'Профиль'}</span>
                <i className="fas fa-chevron-down" aria-hidden="true" />
              </motion.button>

              <AnimatePresence>
                {isUserMenuOpen && (
                  <motion.div
                    className="dropdown-menu"
                    role="menu"
                    variants={dropdownVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                  >
                    <div className="dropdown-user-info">
                      <strong>{user.name || 'Пользователь'}</strong>
                      {user.email && <span>{user.email}</span>}
                    </div>

                    <div className="dropdown-divider" />

                    <button type="button" role="menuitem" onClick={() => navigateTo('profile')}>
                      <i className="fas fa-user" aria-hidden="true" /> Личный кабинет
                    </button>

                    <button type="button" role="menuitem" onClick={() => navigateTo('appointments')}>
                      <i className="fas fa-calendar-alt" aria-hidden="true" /> Мои записи
                    </button>

                    {user.role === 'admin' && (
                      <button type="button" role="menuitem" onClick={() => navigateTo('admin')}>
                        <i className="fas fa-cog" aria-hidden="true" /> Админ-панель
                      </button>
                    )}

                    <div className="dropdown-divider" />

                    <button type="button" role="menuitem" onClick={handleLogout} className="logout-btn">
                      <i className="fas fa-sign-out-alt" aria-hidden="true" /> Выйти
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="header-actions" aria-label="Действия пользователя">
              <motion.button
                type="button"
                className="login"
                onClick={() => navigateTo('auth')}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
              >
                Войти
              </motion.button>
              <motion.button
                type="button"
                className="cta-btn"
                onClick={() => navigateTo('specialists')}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
              >
                <span>Подобрать специалиста</span>
              </motion.button>
            </div>
          )}
        </div>

        <div className="mobile-menu" ref={mobileMenuRef}>
          <motion.button
            type="button"
            className={`burger-button ${isMobileMenuOpen ? 'is-open' : ''}`}
            aria-label={isMobileMenuOpen ? 'Закрыть меню' : 'Открыть меню'}
            aria-controls="mobile-navigation"
            aria-expanded={isMobileMenuOpen}
            onClick={() => setIsMobileMenuOpen((opened) => !opened)}
            whileTap={{ scale: 0.94 }}
          >
            <span />
            <span />
            <span />
          </motion.button>

          <AnimatePresence>
            {isMobileMenuOpen && (
              <>
                <motion.button
                  type="button"
                  className="mobile-backdrop"
                  aria-label="Закрыть мобильное меню"
                  onClick={() => setIsMobileMenuOpen(false)}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                />

                <motion.div
                  id="mobile-navigation"
                  className="mobile-panel"
                  variants={mobilePanelVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                >
                  <motion.div className="mobile-panel__top" variants={mobileItemVariants}>
                    <span className="mobile-panel__eyebrow">Навигация</span>
                    <strong>{user ? user.name || 'Профиль' : 'Лучик помогает записаться бережно'}</strong>
                    <p>{user ? 'Управляй кабинетом и записями' : 'Выбери специалиста и удобное время без звонков'}</p>
                  </motion.div>

                  <nav className="mobile-nav" aria-label="Мобильная навигация">
                    {renderMobileNavItems()}
                  </nav>

                 <motion.div className="mobile-actions" variants={mobileItemVariants}>
  {user ? (
    <>
      <button type="button" onClick={() => navigateTo('profile')}>
        <i className="fas fa-user" aria-hidden="true" />
        Личный кабинет
      </button>

      <button type="button" onClick={() => navigateTo('appointments')}>
        <i className="fas fa-calendar-alt" aria-hidden="true" />
        Мои записи
      </button>

      {user.role === 'admin' && (
        <button type="button" onClick={() => navigateTo('admin')}>
          <i className="fas fa-cog" aria-hidden="true" />
          Админ-панель
        </button>
      )}

      <button type="button" className="mobile-actions__logout" onClick={handleLogout}>
        <i className="fas fa-sign-out-alt" aria-hidden="true" />
        Выйти
      </button>
    </>
  ) : (
    <>
      <button type="button" className="mobile-actions__secondary" onClick={() => navigateTo('auth')}>
        Войти
      </button>
      <button type="button" className="mobile-actions__primary" onClick={() => navigateTo('specialists')}>
        Подобрать специалиста
      </button>
    </>
  )}
</motion.div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.header>
  );
}

export default Header;
