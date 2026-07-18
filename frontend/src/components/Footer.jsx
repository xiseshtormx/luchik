import { useMemo } from 'react';
import '../styles/footer.css';

const serviceLinks = [
  { label: 'Главная', page: 'home' },
  { label: 'Специалисты', page: 'specialists' },
  { label: 'Как это работает', page: 'how-it-works' },
  { label: 'Отзывы', page: 'reviews' },
  { label: 'О нас', page: 'about' },
];

const userLinks = [
  { label: 'Подобрать специалиста', page: 'specialists' },
  { label: 'Личный кабинет', page: 'profile' },
  { label: 'Оставить отзыв', page: 'reviews' },
];

const careLinks = [
  { label: 'Принципы сервиса', page: 'about' },
  { label: 'Конфиденциальность', page: 'about' },
  { label: 'Отзывы пользователей', page: 'reviews' },
];

const trustItems = [
  { icon: 'fas fa-lock', label: 'Конфиденциально' },
  { icon: 'fas fa-calendar-check', label: 'Запись онлайн' },
  { icon: 'fas fa-book-open', label: 'Личный дневник' },
];


const socialLinks = [
  { label: 'ВКонтакте', href: 'https://vk.com/', brand: 'vk' },
  { label: 'Одноклассники', href: 'https://ok.ru/luchik_team', brand: 'ok' },
  { label: 'MAX', href: 'https://max.ru/luchik_team', brand: 'max' },
  { label: 'RUTUBE', href: 'https://rutube.ru/channel/luchik_team/', brand: 'rutube' },
];

const contactLinks = [
  {
    label: 'Почта',
    value: 'luchik_team@mail.ru',
    href: 'mailto:luchik_team@mail.ru',
    icon: 'fas fa-envelope',
  },
  {
    label: 'Телефон',
    value: '+7 (342) 000-00-00',
    href: 'tel:+73420000000',
    icon: 'fas fa-phone',
  },
  {
    label: 'Адрес',
    value: 'Пермь, ул. Пушкина',
    href: 'https://yandex.ru/maps/?text=%D0%9F%D0%B5%D1%80%D0%BC%D1%8C%2C%20%D1%83%D0%BB.%20%D0%9F%D1%83%D1%88%D0%BA%D0%B8%D0%BD%D0%B0',
    icon: 'fas fa-location-dot',
  },
];

const quickStats = [
  { value: '3 шага', label: 'до записи' },
  { value: '24/7', label: 'доступ к кабинету' },
  { value: '112', label: 'экстренная помощь' },
];

function Footer({ setPage, currentPage }) {
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const navigateTo = (page) => {
    if (typeof setPage !== 'function') return;

    setPage(page);
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  return (
    <footer className="footer footer-luxe">
      <div className="footer-ambient footer-ambient-left" aria-hidden="true" />
      <div className="footer-ambient footer-ambient-right" aria-hidden="true" />
      <div className="footer-noise" aria-hidden="true" />
      <div className="footer-container">
        <section className="footer-hero-card footer-contact-panel">
          <div className="footer-contact-copy">
            <span className="footer-kicker">
              <i className="fas fa-address-card" aria-hidden="true" />
              Контакты и соцсети
            </span>
            <h2>Свяжитесь с «Лучиком» удобным способом.</h2>
            <p>
              Мы на связи для вопросов о записи, работе личного кабинета и сопровождении
              пользователей между консультациями.
            </p>

            <div className="footer-social-row" aria-label="Социальные сети Лучика">
              {socialLinks.map((social) => (
                <a
                  key={social.label}
                  className="footer-social-link"
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <SocialIcon brand={social.brand} />
                  <span>{social.label}</span>
                </a>
              ))}
            </div>
          </div>

          <div className="footer-contact-grid" aria-label="Контактная информация">
            {contactLinks.map((contact) => {
              const externalProps = contact.href.startsWith('http')
                ? { target: '_blank', rel: 'noopener noreferrer' }
                : {};

              return (
                <a
                  key={contact.label}
                  className="footer-contact-item"
                  href={contact.href}
                  {...externalProps}
                >
                  <span className="footer-contact-icon" aria-hidden="true">
                    <i className={contact.icon} />
                  </span>
                  <span className="footer-contact-text">
                    <small>{contact.label}</small>
                    <strong>{contact.value}</strong>
                  </span>
                </a>
              );
            })}
          </div>
        </section>

        <div className="footer-main-grid">
          <section className="footer-brand-card footer-glass-card">
            <button
              type="button"
              className="footer-brand"
              onClick={() => navigateTo('home')}
              aria-label="Перейти на главную страницу Лучика"
            >
              <span className="footer-logo-mark" aria-hidden="true">
                <i className="fas fa-sun" />
              </span>
              <span className="footer-brand-copy">
                <strong>Лучик</strong>
                <span>онлайн-запись и поддержка</span>
              </span>
            </button>

            <p className="footer-description">
              Тёплый сервис для выбора специалиста, записи на консультацию и бережного
              наблюдения за своим состоянием.
            </p>

            <div className="footer-trust" aria-label="Ключевые преимущества сервиса">
              {trustItems.map((item) => (
                <span key={item.label} className="footer-trust-pill">
                  <i className={item.icon} aria-hidden="true" />
                  {item.label}
                </span>
              ))}
            </div>
          </section>

          <nav className="footer-nav-card footer-glass-card" aria-label="Навигация в подвале сайта">
            <FooterColumn
              title="Сервис"
              links={serviceLinks}
              currentPage={currentPage}
              onNavigate={navigateTo}
            />
            <FooterColumn
              title="Пользователю"
              links={userLinks}
              currentPage={currentPage}
              onNavigate={navigateTo}
            />
            <FooterColumn
              title="Забота"
              links={careLinks}
              currentPage={currentPage}
              onNavigate={navigateTo}
            />
          </nav>

          <aside className="footer-care-card footer-glass-card" aria-label="Важное напоминание о безопасности">
            <span className="footer-care-icon" aria-hidden="true">
              <i className="fas fa-heart" />
            </span>
            <span className="footer-care-kicker">Важно помнить</span>
            <h3>Если нужна срочная помощь</h3>
            <p>
              Онлайн-запись не заменяет экстренную помощь. Если есть угроза жизни или
              безопасности, обратитесь в экстренные службы.
            </p>
            <a className="footer-emergency-link" href="tel:112">
              <span>Экстренная помощь: 112</span>
              <i className="fas fa-arrow-right" aria-hidden="true" />
            </a>
          </aside>
        </div>

        <div className="footer-stats" aria-label="Коротко о сервисе">
          {quickStats.map((stat) => (
            <div className="footer-stat" key={stat.label}>
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="footer-bottom">
        <p>© {currentYear} Лучик. Бережный сервис для онлайн-записи и поддержки.</p>
        <div className="footer-bottom-actions" aria-label="Быстрые действия">
          <button type="button" onClick={() => navigateTo('about')}>
            О принципах
          </button>
          <button type="button" onClick={() => navigateTo('reviews')}>
            Отзывы
          </button>
          <button type="button" onClick={() => navigateTo('specialists')}>
            Выбрать специалиста
          </button>
        </div>
      </div>
    </footer>
  );
}


function SocialIcon({ brand }) {
  const commonProps = {
    className: `footer-social-mark footer-social-mark-${brand}`,
    'aria-hidden': 'true',
  };

  if (brand === 'vk') {
    return (
      <span {...commonProps}>
        <svg viewBox="0 0 32 32" focusable="false">
          <path d="M17.05 22.8c-7.3 0-11.46-5.05-11.64-13.45h3.67c.12 6.15 2.82 8.76 4.95 9.3v-9.3h3.45v5.3c2.1-.23 4.28-2.64 5.02-5.3h3.45c-.57 3.28-2.98 5.7-4.69 6.7 1.71.82 4.45 2.92 5.48 6.75H22.9c-.82-2.55-2.82-4.53-5.42-4.8v4.8h-.43Z" />
        </svg>
      </span>
    );
  }

  if (brand === 'ok') {
    return (
      <span {...commonProps}>
        <svg viewBox="0 0 32 32" focusable="false">
          <path d="M16 15.05a5.25 5.25 0 1 1 0-10.5 5.25 5.25 0 0 1 0 10.5Zm0-3.05a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Zm6.03 5.88a1.6 1.6 0 0 1-2.18.6 7.75 7.75 0 0 1-2.25.8l2.35 2.35a1.61 1.61 0 0 1-2.28 2.28L16 22.25l-1.67 1.66a1.61 1.61 0 1 1-2.28-2.28l2.35-2.35a7.72 7.72 0 0 1-2.25-.8 1.6 1.6 0 1 1 1.58-2.78 4.62 4.62 0 0 0 4.54 0 1.6 1.6 0 0 1 1.58 2.78Z" />
        </svg>
      </span>
    );
  }

  if (brand === 'max') {
    return (
      <span {...commonProps}>
        <svg viewBox="0 0 32 32" focusable="false">
          <path d="M7.2 23.8V8.2h4.2l4.6 6.25 4.6-6.25h4.2v15.6h-4.55v-8.25l-3.55 4.8h-1.4l-3.55-4.8v8.25H7.2Z" />
        </svg>
      </span>
    );
  }

  return (
    <span {...commonProps}>
      <svg viewBox="0 0 32 32" focusable="false">
        <path d="M7 8.2h18a3 3 0 0 1 3 3v9.6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-9.6a3 3 0 0 1 3-3Zm7.1 4.95v5.7l5.3-2.85-5.3-2.85Z" />
      </svg>
    </span>
  );
}

function FooterColumn({ title, links, currentPage, onNavigate }) {
  return (
    <div className="footer-column">
      <h4>{title}</h4>
      <ul>
        {links.map((link) => {
          const isActive = currentPage === link.page;

          return (
            <li key={`${title}-${link.label}`}>
              <button
                type="button"
                className={isActive ? 'footer-link is-active' : 'footer-link'}
                onClick={() => onNavigate(link.page)}
                aria-current={isActive ? 'page' : undefined}
              >
                <span>{link.label}</span>
                <i className="fas fa-arrow-right" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default Footer;
