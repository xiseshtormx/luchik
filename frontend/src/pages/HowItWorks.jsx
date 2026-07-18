import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import '../styles/how-it-works.css';
import { useReveal } from '../hooks/useReveal';

const trustHighlights = [
  {
    value: '3 шага',
    label: 'до понятной записи',
    icon: 'fas fa-route',
  },
  {
    value: '2 мин',
    label: 'на первый выбор',
    icon: 'fas fa-stopwatch',
  },
  {
    value: '24/7',
    label: 'доступ к кабинету',
    icon: 'fas fa-user-shield',
  },
];

const steps = [
  {
    id: 'request',
    number: '01',
    title: 'Рассказываете о запросе',
    eyebrow: 'Бережный старт',
    description:
      'Вы спокойно описываете, что сейчас беспокоит: тревога, усталость, отношения, самооценка или сложный период. Без давления и лишних вопросов.',
    details: [
      'можно начать с короткого описания',
      'не нужно сразу раскрывать всё личное',
      'вы сами выбираете комфортный темп',
    ],
    result: 'Сервис помогает понять, какой тип специалиста может подойти под ваш запрос.',
    icon: 'fas fa-comment-dots',
  },
  {
    id: 'match',
    number: '02',
    title: 'Выбираете специалиста',
    eyebrow: 'Подбор под ситуацию',
    description:
      'Вы смотрите карточки специалистов, направления работы, опыт, стоимость и ближайшее свободное время. Выбор остаётся за вами.',
    details: [
      'видны направления работы и формат консультации',
      'можно сравнить несколько специалистов',
      'нет необходимости звонить или писать вручную',
    ],
    result: 'Вы переходите к тому специалисту, который вызывает больше доверия.',
    icon: 'fas fa-handshake-angle',
  },
  {
    id: 'booking',
    number: '03',
    title: 'Бронируете удобное время',
    eyebrow: 'Онлайн-запись',
    description:
      'После выбора специалиста вы переходите к записи: выбираете подходящий слот и подтверждаете консультацию в понятном интерфейсе.',
    details: [
      'меньше лишних действий при записи',
      'информация о записи сохраняется в кабинете',
      'при необходимости запись можно отменить или перенести',
    ],
    result: 'Запись становится понятной и управляемой, без лишнего стресса.',
    icon: 'fas fa-calendar-check',
  },
  {
    id: 'support',
    number: '04',
    title: 'Продолжаете сопровождение',
    eyebrow: 'После записи',
    description:
      'После консультации вы можете возвращаться в личный кабинет, смотреть свои записи и вести дневник эмоционального состояния.',
    details: [
      'фиксируете настроение и важные мысли',
      'видите динамику состояния между консультациями',
      'лучше готовитесь к следующей встрече',
    ],
    result: 'Лучик помогает не только записаться, но и мягко сопровождать себя дальше.',
    icon: 'fas fa-book-open-reader',
  },
];

const comparisonItems = [
  {
    type: 'online',
    title: 'Онлайн-запись в Лучике',
    icon: 'fas fa-laptop',
    items: [
      'выбор специалиста и времени в одном интерфейсе',
      'личный кабинет с историей записей',
      'дневник состояния между консультациями',
      'меньше звонков, переписок и ожидания',
    ],
  },
  {
    type: 'offline',
    title: 'Обычная запись вручную',
    icon: 'fas fa-building',
    items: [
      'нужно уточнять время через звонки или сообщения',
      'сложнее быстро сравнить специалистов',
      'информация часто хранится в разных местах',
      'меньше инструментов после самой записи',
    ],
  },
];

const formats = [
  {
    title: 'Видео-встреча',
    description: 'Подходит, когда важен живой контакт и полноценный разговор со специалистом.',
    icon: 'fas fa-video',
  },
  {
    title: 'Аудиоформат',
    description: 'Комфортный вариант, если не хочется включать камеру или вы находитесь в дороге.',
    icon: 'fas fa-headphones',
  },
  {
    title: 'Дневник состояния',
    description: 'Помогает фиксировать мысли и настроение между консультациями.',
    icon: 'fas fa-chart-line',
  },
];

const advantages = [
  {
    title: 'Бережное начало',
    description: 'Интерфейс не давит и не требует сложных действий на старте.',
    icon: 'fas fa-heart',
  },
  {
    title: 'Прозрачная запись',
    description: 'Пользователь видит, к кому обращается, зачем и на какое время записывается.',
    icon: 'fas fa-clipboard-check',
  },
  {
    title: 'Личный дневник',
    description: 'Можно отслеживать состояние и возвращаться к важным заметкам.',
    icon: 'fas fa-book-open',
  },
];

const guarantees = [
  {
    title: 'Конфиденциальность',
    description: 'Личные данные и записи пользователя не должны быть публичными или доступными посторонним.',
    icon: 'fas fa-lock',
  },
  {
    title: 'Контроль записи',
    description: 'Пользователь управляет своими консультациями и видит актуальную информацию в кабинете.',
    icon: 'fas fa-sliders',
  },
  {
    title: 'Без лишнего давления',
    description: 'Можно начать с просмотра специалистов и перейти к записи только когда будет комфортно.',
    icon: 'fas fa-seedling',
  },
];

const cardMotion = {
  hidden: { opacity: 0, y: 24, scale: 0.98 },
  visible: { opacity: 1, y: 0, scale: 1 },
};

function HowItWorks({ setPage }) {
  const [openStep, setOpenStep] = useState('request');
  const shouldReduceMotion = useReducedMotion();
  useReveal();

  const motionTransition = useMemo(
    () => ({ duration: shouldReduceMotion ? 0 : 0.46, ease: [0.22, 1, 0.36, 1] }),
    [shouldReduceMotion]
  );

  const navigateTo = (page) => {
    setPage(page);
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth' });
    });
  };

  const handlePointerGlow = (event) => {
    const target = event.currentTarget;
    const rect = target.getBoundingClientRect();
    target.style.setProperty('--pointer-x', `${event.clientX - rect.left}px`);
    target.style.setProperty('--pointer-y', `${event.clientY - rect.top}px`);
  };

  return (
    <main className="how-page">
      <section className="how-hero-section" aria-labelledby="how-title">
        <div className="how-bg-orb how-bg-orb-one" />
        <div className="how-bg-orb how-bg-orb-two" />

        <div className="how-container how-hero-grid">
          <motion.div
            className="how-hero-copy"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 28 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={motionTransition}
          >
            <span className="how-kicker">
              <i className="fas fa-sparkles" aria-hidden="true" />
              Просто и без лишнего стресса
            </span>
            <h1 id="how-title">Как работает запись в Лучике</h1>
            <p>
              Спокойный путь от первого запроса до консультации: вы выбираете специалиста,
              бронируете удобное время и продолжаете заботу о себе через личный кабинет.
            </p>

            <div className="how-hero-actions" aria-label="Основные действия">
              <button type="button" className="how-btn how-btn-primary" onClick={() => navigateTo('specialists')}>
                Подобрать специалиста
                <i className="fas fa-arrow-right" aria-hidden="true" />
              </button>
              <button type="button" className="how-btn how-btn-secondary" onClick={() => navigateTo('auth')}>
                Создать кабинет
              </button>
            </div>

            <div className="how-hero-chips" aria-label="Ключевые преимущества">
              <span><i className="fas fa-lock" aria-hidden="true" /> Конфиденциально</span>
              <span><i className="fas fa-calendar-check" aria-hidden="true" /> Запись онлайн</span>
              <span><i className="fas fa-book-open" aria-hidden="true" /> Дневник состояния</span>
            </div>
          </motion.div>

          <motion.div
            className="how-flow-card"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 34, scale: 0.96 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
            transition={{ ...motionTransition, delay: shouldReduceMotion ? 0 : 0.06 }}
            onMouseMove={handlePointerGlow}
          >
            <div className="how-flow-header">
              <div>
                <span>Ваш путь</span>
                <strong>от запроса до поддержки</strong>
              </div>
              <div className="how-live-badge">
                <span />
                понятно
              </div>
            </div>

            <div className="how-flow-steps" aria-label="Краткий сценарий работы сервиса">
              {steps.map((step, index) => (
                <motion.div
                  className="how-flow-step"
                  key={step.id}
                  initial={shouldReduceMotion ? false : { opacity: 0, x: 18 }}
                  animate={shouldReduceMotion ? undefined : { opacity: 1, x: 0 }}
                  transition={{ ...motionTransition, delay: shouldReduceMotion ? 0 : 0.1 + index * 0.05 }}
                >
                  <span>{step.number}</span>
                  <p>{step.title}</p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      <div className="how-container">
        <section className="trust-numbers reveal" aria-label="Преимущества процесса">
          <div className="trust-numbers-grid">
            {trustHighlights.map((item, index) => (
              <motion.div
                className="trust-item hover-lift"
                key={item.label}
                variants={cardMotion}
                initial={shouldReduceMotion ? false : 'hidden'}
                whileInView={shouldReduceMotion ? undefined : 'visible'}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ ...motionTransition, delay: shouldReduceMotion ? 0 : index * 0.05 }}
                whileHover={shouldReduceMotion ? undefined : { y: -5, scale: 1.015 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
              >
                <div className="trust-icon"><i className={item.icon} aria-hidden="true" /></div>
                <span className="trust-number">{item.value}</span>
                <span className="trust-label">{item.label}</span>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="how-section steps-section reveal" aria-labelledby="steps-title">
          <div className="section-header">
            <span className="section-kicker">Путь пользователя</span>
            <h2 id="steps-title">Четыре понятных шага</h2>
            <p>Без сложных форм и навязчивых действий: вы двигаетесь по процессу в своём темпе.</p>
          </div>

          <div className="steps-container">
            {steps.map((step, index) => {
              const isOpen = openStep === step.id;

              return (
                <motion.article
                  key={step.id}
                  className={`step-card interactive-card ${isOpen ? 'open' : ''}`}
                  onMouseMove={handlePointerGlow}
                  variants={cardMotion}
                  initial={shouldReduceMotion ? false : 'hidden'}
                  whileInView={shouldReduceMotion ? undefined : 'visible'}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ ...motionTransition, delay: shouldReduceMotion ? 0 : index * 0.045 }}
                  whileHover={shouldReduceMotion ? undefined : { y: -4 }}
                >
                  <button
                    type="button"
                    className="step-card-header"
                    aria-expanded={isOpen}
                    aria-controls={`step-panel-${step.id}`}
                    onClick={() => setOpenStep(isOpen ? null : step.id)}
                  >
                    <span className="step-left">
                      <span className="step-icon"><i className={step.icon} aria-hidden="true" /></span>
                      <span className="step-number">{step.number}</span>
                    </span>
                    <span className="step-right">
                      <span className="step-eyebrow">{step.eyebrow}</span>
                      <span className="step-title">{step.title}</span>
                    </span>
                    <span className="step-toggle" aria-hidden="true">
                      <i className="fas fa-chevron-down" />
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={`step-panel-${step.id}`}
                        className="step-card-body"
                        initial={shouldReduceMotion ? false : { height: 0, opacity: 0 }}
                        animate={shouldReduceMotion ? undefined : { height: 'auto', opacity: 1 }}
                        exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
                        transition={{ duration: shouldReduceMotion ? 0 : 0.36, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <div className="step-card-content">
                          <p className="step-description">{step.description}</p>
                          <ul className="step-details">
                            {step.details.map((detail) => (
                              <li key={detail}>
                                <i className="fas fa-check" aria-hidden="true" />
                                <span>{detail}</span>
                              </li>
                            ))}
                          </ul>
                          <div className="step-result">
                            <i className="fas fa-sparkles" aria-hidden="true" />
                            <span>{step.result}</span>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.article>
              );
            })}
          </div>
        </section>

        <section className="how-section comparison reveal" aria-labelledby="comparison-title">
          <div className="section-header">
            <span className="section-kicker">Почему онлайн удобнее</span>
            <h2 id="comparison-title">Онлайн-запись снижает лишнее напряжение</h2>
            <p>Главная задача — убрать хаос вокруг записи и оставить понятный путь к специалисту.</p>
          </div>

          <div className="comparison-grid">
            {comparisonItems.map((item, index) => (
              <motion.article
                className={`comparison-item interactive-card ${item.type}`}
                key={item.title}
                onMouseMove={handlePointerGlow}
                variants={cardMotion}
                initial={shouldReduceMotion ? false : 'hidden'}
                whileInView={shouldReduceMotion ? undefined : 'visible'}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ ...motionTransition, delay: shouldReduceMotion ? 0 : index * 0.06 }}
                whileHover={shouldReduceMotion ? undefined : { y: -5 }}
              >
                <h3><i className={item.icon} aria-hidden="true" /> {item.title}</h3>
                <ul>
                  {item.items.map((line) => (
                    <li key={line}>
                      <i className={item.type === 'online' ? 'fas fa-check-circle' : 'fas fa-minus-circle'} aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="how-section formats reveal" aria-labelledby="formats-title">
          <div className="section-header">
            <span className="section-kicker">Форматы поддержки</span>
            <h2 id="formats-title">Выбирайте комфортный способ взаимодействия</h2>
            <p>Страница показывает не только запись, но и дальнейший сценарий заботы о себе.</p>
          </div>

          <div className="formats-grid">
            {formats.map((format, index) => (
              <motion.article
                className="format-card interactive-card"
                key={format.title}
                onMouseMove={handlePointerGlow}
                variants={cardMotion}
                initial={shouldReduceMotion ? false : 'hidden'}
                whileInView={shouldReduceMotion ? undefined : 'visible'}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ ...motionTransition, delay: shouldReduceMotion ? 0 : index * 0.05 }}
                whileHover={shouldReduceMotion ? undefined : { y: -6, scale: 1.01 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
              >
                <div className="format-icon"><i className={format.icon} aria-hidden="true" /></div>
                <h3>{format.title}</h3>
                <p>{format.description}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="how-section advantages reveal" aria-labelledby="comfort-title">
          <div className="section-header">
            <span className="section-kicker">Комфорт пользователя</span>
            <h2 id="comfort-title">Почему пользоваться Лучиком спокойнее</h2>
          </div>

          <div className="advantages-grid">
            {advantages.map((advantage, index) => (
              <motion.article
                className="advantage-card"
                key={advantage.title}
                variants={cardMotion}
                initial={shouldReduceMotion ? false : 'hidden'}
                whileInView={shouldReduceMotion ? undefined : 'visible'}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ ...motionTransition, delay: shouldReduceMotion ? 0 : index * 0.05 }}
                whileHover={shouldReduceMotion ? undefined : { y: -5 }}
              >
                <div className="advantage-icon"><i className={advantage.icon} aria-hidden="true" /></div>
                <h3>{advantage.title}</h3>
                <p>{advantage.description}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="how-section guarantees reveal" aria-labelledby="guarantees-title">
          <div className="section-header">
            <span className="section-kicker">Безопасность и контроль</span>
            <h2 id="guarantees-title">Что важно для доверия</h2>
            <p>Для сервиса психологической помощи важны не только красивые карточки, но и ощущение защищённости.</p>
          </div>

          <div className="guarantees-grid">
            {guarantees.map((guarantee, index) => (
              <motion.article
                className="guarantee-card interactive-card"
                key={guarantee.title}
                onMouseMove={handlePointerGlow}
                variants={cardMotion}
                initial={shouldReduceMotion ? false : 'hidden'}
                whileInView={shouldReduceMotion ? undefined : 'visible'}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ ...motionTransition, delay: shouldReduceMotion ? 0 : index * 0.05 }}
                whileHover={shouldReduceMotion ? undefined : { y: -5, scale: 1.01 }}
              >
                <div className="guarantee-icon"><i className={guarantee.icon} aria-hidden="true" /></div>
                <h3>{guarantee.title}</h3>
                <p>{guarantee.description}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="how-cta reveal-scale" aria-labelledby="cta-title">
          <div className="how-cta-glow" />
          <span className="section-kicker">Первый шаг</span>
          <h2 id="cta-title">Готовы выбрать специалиста?</h2>
          <p>
            Начните с просмотра специалистов: спокойно сравните карточки, направления и доступное время.
          </p>
          <div className="how-cta-actions">
            <button type="button" className="how-btn how-btn-primary" onClick={() => navigateTo('specialists')}>
              Перейти к специалистам
              <i className="fas fa-arrow-right" aria-hidden="true" />
            </button>
            <button type="button" className="how-btn how-btn-ghost" onClick={() => navigateTo('home')}>
              На главную
            </button>
          </div>
          <p className="how-ethical-note">
            Если состояние требует срочной помощи или есть угроза безопасности, лучше обратиться в экстренные службы.
          </p>
        </section>
      </div>
    </main>
  );
}

export default HowItWorks;
