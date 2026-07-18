import { motion, useReducedMotion } from 'framer-motion';
import '../styles/about.css';
import { useReveal } from '../hooks/useReveal';

const trustChips = [
  { icon: 'fas fa-lock', label: 'Бережная приватность' },
  { icon: 'fas fa-calendar-check', label: 'Запись без звонков' },
  { icon: 'fas fa-user-check', label: 'Понятный выбор специалиста' },
  { icon: 'fas fa-book-open', label: 'Поддержка между встречами' },
];

const principles = [
  {
    icon: 'fas fa-heart',
    title: 'Бережность',
    description: 'Мы делаем путь к помощи спокойным: без давления, сложных формулировок и лишних шагов.',
  },
  {
    icon: 'fas fa-shield-alt',
    title: 'Приватность',
    description: 'Личные записи, обращения и данные пользователя остаются внутри защищённого пространства сервиса.',
  },
  {
    icon: 'fas fa-compass',
    title: 'Понятность',
    description: 'Пользователь видит направления работы, стоимость, формат консультации и ближайшее доступное время.',
  },
  {
    icon: 'fas fa-seedling',
    title: 'Непрерывная поддержка',
    description: 'После записи можно возвращаться в личный кабинет и фиксировать своё состояние в дневнике.',
  },
];

const careFlow = [
  {
    number: '01',
    icon: 'fas fa-comment-dots',
    title: 'Сначала — запрос человека',
    description: 'Сервис помогает сформулировать, с чем хочется обратиться, и не заставляет сразу выбирать вслепую.',
  },
  {
    number: '02',
    icon: 'fas fa-sliders',
    title: 'Затем — подходящие варианты',
    description: 'Карточки специалистов показывают важное: опыт, направления, формат, стоимость и доступное время.',
  },
  {
    number: '03',
    icon: 'fas fa-calendar-day',
    title: 'После — простая запись',
    description: 'Пользователь выбирает удобный слот и получает понятное подтверждение без звонков и переписок.',
  },
  {
    number: '04',
    icon: 'fas fa-chart-line',
    title: 'Между встречами — дневник',
    description: 'Личный дневник помогает замечать изменения состояния и лучше понимать динамику самочувствия.',
  },
];

const serviceRoles = [
  {
    icon: 'fas fa-user-md',
    title: 'Специалисты',
    role: 'Психологическая поддержка',
    description: 'Проводят консультации, помогают разобраться в запросе и подобрать комфортный темп работы.',
  },
  {
    icon: 'fas fa-headset',
    title: 'Поддержка сервиса',
    role: 'Помощь пользователям',
    description: 'Помогает с записью, навигацией по сервису и вопросами, которые могут возникнуть до консультации.',
  },
  {
    icon: 'fas fa-laptop-code',
    title: 'Цифровая платформа',
    role: 'Удобный онлайн-путь',
    description: 'Объединяет подбор, бронирование, личный кабинет и дневник состояния в одном спокойном интерфейсе.',
  },
];

const productFacts = [
  { value: '3 шага', label: 'от знакомства до записи' },
  { value: '2 мин', label: 'на первичный подбор' },
  { value: '1 кабинет', label: 'для записей и дневника' },
  { value: 'онлайн', label: 'без лишних звонков' },
];

const safetyNotes = [
  'Сервис помогает выбрать специалиста и организовать консультацию в удобном формате.',
  'Отзывы и публичные материалы проходят проверку перед публикацией.',
  'Личный дневник создан для самонаблюдения и бережного отслеживания состояния.',
];

const motionContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.03 },
  },
};

const motionItem = {
  hidden: { opacity: 0, y: 24, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.46, ease: [0.22, 1, 0.36, 1] },
  },
};

function About({ setPage }) {
  useReveal();
  const shouldReduceMotion = useReducedMotion();

  const navigateTo = (targetPage) => {
    if (typeof setPage === 'function') {
      setPage(targetPage);
    }

    window.scrollTo({
      top: 0,
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
    });
  };

  const handleCardPointerMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--pointer-x', `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty('--pointer-y', `${event.clientY - rect.top}px`);
  };

  const motionProps = shouldReduceMotion
    ? {}
    : {
        whileHover: { y: -4 },
        whileTap: { scale: 0.98 },
      };

  return (
    <main className="about-page">
      <section className="about-hero-section" aria-labelledby="about-title">
        <div className="about-ambient about-ambient-one" aria-hidden="true" />
        <div className="about-ambient about-ambient-two" aria-hidden="true" />

        <motion.div
          className="about-container about-hero-grid"
          variants={motionContainer}
          initial={shouldReduceMotion ? false : 'hidden'}
          animate="visible"
        >
          <div className="about-hero-content">
            <motion.span className="about-kicker" variants={motionItem}>
              О сервисе Лучик
            </motion.span>

            <motion.h1 id="about-title" variants={motionItem}>
              Бережный путь к психологической поддержке
            </motion.h1>

            <motion.p className="about-hero-text" variants={motionItem}>
              Мы создаём понятное онлайн-пространство, где можно спокойно выбрать специалиста,
              записаться на консультацию и продолжить заботу о себе между встречами.
            </motion.p>

            <motion.div className="about-hero-actions" variants={motionItem}>
              <motion.button
                type="button"
                className="about-btn about-btn-primary"
                onClick={() => navigateTo('specialists')}
                whileHover={shouldReduceMotion ? undefined : { y: -3 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              >
                <span>Подобрать специалиста</span>
                <i className="fas fa-arrow-right" aria-hidden="true" />
              </motion.button>

              <motion.button
                type="button"
                className="about-btn about-btn-secondary"
                onClick={() => navigateTo('how-it-works')}
                whileHover={shouldReduceMotion ? undefined : { y: -3 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              >
                <span>Как это работает</span>
                <i className="fas fa-chevron-right" aria-hidden="true" />
              </motion.button>
            </motion.div>

            <motion.div className="about-trust-row" variants={motionItem} aria-label="Преимущества сервиса">
              {trustChips.map((chip) => (
                <motion.div
                  className="about-trust-chip"
                  key={chip.label}
                  whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.02 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                >
                  <i className={chip.icon} aria-hidden="true" />
                  <span>{chip.label}</span>
                </motion.div>
              ))}
            </motion.div>
          </div>

          <motion.aside className="about-hero-card" variants={motionItem} aria-label="Как устроен сервис">
            <div className="about-card-orbit" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>

            <div className="about-live-badge">
              <span className="about-live-dot" />
              Онлайн-запись доступна
            </div>

            <h2>Всё важное — в одном месте</h2>
            <p>Подбор, запись, личный кабинет и дневник состояния работают как единый спокойный маршрут.</p>

            <div className="about-mini-route" aria-hidden="true">
              <span>Запрос</span>
              <i className="fas fa-arrow-right" />
              <span>Специалист</span>
              <i className="fas fa-arrow-right" />
              <span>Запись</span>
            </div>

            <div className="about-diary-preview">
              <div>
                <strong>Дневник состояния</strong>
                <small>заметки между консультациями</small>
              </div>
              <div className="about-diary-bars" aria-hidden="true">
                <span style={{ '--bar-height': '38%' }} />
                <span style={{ '--bar-height': '56%' }} />
                <span style={{ '--bar-height': '46%' }} />
                <span style={{ '--bar-height': '72%' }} />
                <span style={{ '--bar-height': '82%' }} />
              </div>
            </div>
          </motion.aside>
        </motion.div>
      </section>

      <section className="about-section about-mission-section reveal" aria-labelledby="mission-title">
        <div className="about-container">
          <div className="about-mission-card about-glow-card" onPointerMove={handleCardPointerMove}>
            <div className="about-section-copy">
              <span className="about-section-label">Наша миссия</span>
              <h2 id="mission-title">Сделать обращение за поддержкой проще и спокойнее</h2>
              <p>
                Лучик помогает людям сделать первый шаг к консультации без ощущения хаоса:
                разобраться в запросе, увидеть подходящие варианты и выбрать удобное время.
              </p>
              <p>
                Мы верим, что забота о себе должна быть понятной частью жизни. Поэтому сервис
                соединяет онлайн-запись, личный кабинет и дневник состояния в одном бережном опыте.
              </p>
            </div>

            <div className="about-mission-visual" aria-hidden="true">
              <div className="about-sun-core">
                <i className="fas fa-hand-holding-heart" />
              </div>
              <div className="about-floating-note note-one">без лишних звонков</div>
              <div className="about-floating-note note-two">конфиденциально</div>
              <div className="about-floating-note note-three">в удобное время</div>
            </div>
          </div>
        </div>
      </section>

      <section className="about-section about-values-section reveal" aria-labelledby="values-title">
        <div className="about-container">
          <div className="about-section-heading">
            <span className="about-section-label">Принципы</span>
            <h2 id="values-title">На чём держится Лучик</h2>
            <p>Каждая деталь сервиса должна помогать человеку чувствовать больше ясности, спокойствия и контроля.</p>
          </div>

          <div className="about-values-grid">
            {principles.map((principle, index) => (
              <motion.article
                className="about-value-card about-glow-card reveal-scale"
                key={principle.title}
                onPointerMove={handleCardPointerMove}
                custom={index}
                {...motionProps}
              >
                <div className="about-value-icon">
                  <i className={principle.icon} aria-hidden="true" />
                </div>
                <h3>{principle.title}</h3>
                <p>{principle.description}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="about-section about-care-section reveal" aria-labelledby="care-title">
        <div className="about-container">
          <div className="about-section-heading about-section-heading-left">
            <span className="about-section-label">Подход</span>
            <h2 id="care-title">Не просто запись, а понятный путь к помощи</h2>
            <p>Мы выстраиваем сценарий так, чтобы человеку не приходилось угадывать, что делать дальше.</p>
          </div>

          <div className="about-care-grid">
            {careFlow.map((item) => (
              <motion.article
                className="about-care-card about-glow-card reveal-scale"
                key={item.number}
                onPointerMove={handleCardPointerMove}
                {...motionProps}
              >
                <div className="about-care-topline">
                  <span className="about-care-number">{item.number}</span>
                  <span className="about-care-icon">
                    <i className={item.icon} aria-hidden="true" />
                  </span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="about-section about-team-section reveal" aria-labelledby="team-title">
        <div className="about-container">
          <div className="about-section-heading">
            <span className="about-section-label">Команда сервиса</span>
            <h2 id="team-title">Кто создаёт бережный опыт</h2>
            <p>За сервисом стоят разные роли: специалисты, поддержка и цифровая платформа, которая соединяет всё в один маршрут.</p>
          </div>

          <div className="about-team-grid">
            {serviceRoles.map((member) => (
              <motion.article
                className="about-team-card about-glow-card reveal-scale"
                key={member.title}
                onPointerMove={handleCardPointerMove}
                {...motionProps}
              >
                <div className="about-team-avatar" aria-hidden="true">
                  <i className={member.icon} />
                </div>
                <h3>{member.title}</h3>
                <span>{member.role}</span>
                <p>{member.description}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="about-section about-stats-section reveal" aria-labelledby="facts-title">
        <div className="about-container">
          <div className="about-facts-card">
            <div className="about-section-copy">
              <span className="about-section-label">Факты о сервисе</span>
              <h2 id="facts-title">Мы делаем путь коротким и понятным</h2>
              <p>
                Вместо громких обещаний — конкретные элементы, которые помогают пользователю быстрее перейти от тревоги к действию.
              </p>
            </div>

            <div className="about-stats-grid">
              {productFacts.map((fact) => (
                <motion.div className="about-stat-card" key={fact.label} {...motionProps}>
                  <strong>{fact.value}</strong>
                  <span>{fact.label}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="about-section about-safety-section reveal" aria-labelledby="safety-title">
        <div className="about-container">
          <div className="about-safety-card about-glow-card" onPointerMove={handleCardPointerMove}>
            <div className="about-safety-icon" aria-hidden="true">
              <i className="fas fa-shield-heart" />
            </div>
            <div>
              <span className="about-section-label">Бережная среда</span>
              <h2 id="safety-title">Важно, чтобы человеку было спокойно</h2>
              <ul>
                {safetyNotes.map((note) => (
                  <li key={note}>
                    <i className="fas fa-check" aria-hidden="true" />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
              <p className="about-safety-note">
                Если состояние требует срочной помощи или есть угроза жизни и здоровью, важно обратиться в экстренные службы.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="about-section about-cta-section reveal" aria-labelledby="about-cta-title">
        <div className="about-container">
          <div className="about-cta-card">
            <div className="about-cta-glow" aria-hidden="true" />
            <span className="about-section-label">Первый шаг</span>
            <h2 id="about-cta-title">Можно начать спокойно</h2>
            <p>Посмотрите специалистов, выберите подходящий формат и запишитесь на удобное время без лишнего стресса.</p>
            <div className="about-cta-actions">
              <motion.button
                type="button"
                className="about-btn about-btn-primary"
                onClick={() => navigateTo('specialists')}
                whileHover={shouldReduceMotion ? undefined : { y: -3 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              >
                <span>Перейти к специалистам</span>
                <i className="fas fa-arrow-right" aria-hidden="true" />
              </motion.button>

              <motion.button
                type="button"
                className="about-btn about-btn-ghost"
                onClick={() => navigateTo('reviews')}
                whileHover={shouldReduceMotion ? undefined : { y: -3 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              >
                <span>Почитать отзывы</span>
                <i className="fas fa-comment" aria-hidden="true" />
              </motion.button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default About;
