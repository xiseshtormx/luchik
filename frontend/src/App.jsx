import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import '@fortawesome/fontawesome-free/css/all.min.css';
import Header from "./components/Header";
import Footer from "./components/Footer";
import Home from "./pages/Home";

const Auth = lazy(() => import('./pages/Auth'));
const Specialists = lazy(() => import('./pages/Specialists'));
const SpecialistProfile = lazy(() => import('./pages/SpecialistProfile'));
const HowItWorks = lazy(() => import('./pages/HowItWorks'));
const Reviews = lazy(() => import('./pages/Reviews'));
const About = lazy(() => import('./pages/About'));
const Profile = lazy(() => import('./pages/Profile'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const MyAppointments = lazy(() => import('./pages/MyAppointments'));

const VALID_PAGES = new Set([
  'home',
  'auth',
  'specialists',
  'specialist-profile',
  'how-it-works',
  'reviews',
  'about',
  'profile',
  'admin',
  'appointments',
]);

const PAGE_TITLES = {
  home: 'Лучик — онлайн-запись к психологу',
  auth: 'Вход и регистрация — Лучик',
  specialists: 'Специалисты — Лучик',
  'specialist-profile': 'Профиль специалиста — Лучик',
  'how-it-works': 'Как это работает — Лучик',
  reviews: 'Отзывы — Лучик',
  about: 'О сервисе — Лучик',
  profile: 'Личный кабинет — Лучик',
  admin: 'Управление сервисом — Лучик',
  appointments: 'Мои записи — Лучик',
};

function getHashPage() {
  return window.location.hash.replace(/^#\/?/, '').split('?')[0];
}

function getPageFromLocation() {
  const hashPage = getHashPage();
  return VALID_PAGES.has(hashPage) ? hashPage : 'home';
}

function RouteLoading() {
  return (
    <main className="app-route-loading" aria-live="polite" aria-busy="true">
      <span className="app-route-spinner" aria-hidden="true" />
      <p>Загружаем страницу...</p>
    </main>
  );
}

function App() {
  const [page, setPage] = useState(getPageFromLocation);
  const [selectedSpecialistId, setSelectedSpecialistId] = useState(() => {
    const storedId = Number(localStorage.getItem('luchik:selected-specialist-id') || 0);
    return Number.isFinite(storedId) ? storedId : 0;
  });

  const navigateToPage = useCallback((nextPage) => {
    const safePage = VALID_PAGES.has(nextPage) ? nextPage : 'home';
    const nextHash = `#${safePage}`;

    if (window.location.hash !== nextHash) {
      window.history.pushState({ page: safePage }, '', nextHash);
    }

    setPage(safePage);
  }, []);

  useEffect(() => {
    const syncPageWithHistory = () => {
      const hashPage = getHashPage();

      if (hashPage && !VALID_PAGES.has(hashPage)) {
        window.history.replaceState({ page: 'home' }, '', '#home');
        setPage('home');
        return;
      }

      setPage(getPageFromLocation());
    };

    window.addEventListener('popstate', syncPageWithHistory);
    window.addEventListener('hashchange', syncPageWithHistory);
    syncPageWithHistory();

    return () => {
      window.removeEventListener('popstate', syncPageWithHistory);
      window.removeEventListener('hashchange', syncPageWithHistory);
    };
  }, []);

  useEffect(() => {
    document.title = PAGE_TITLES[page] || PAGE_TITLES.home;
  }, [page]);

  useEffect(() => {
    if (localStorage.getItem('isAuthenticated') !== 'true') return undefined;

    const controller = new AbortController();
    fetch('/backend/check-auth.php', {
      credentials: 'include',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.ok) {
          const data = await response.json();
          if (data.authenticated && data.user) {
            localStorage.setItem('user', JSON.stringify(data.user));
            window.dispatchEvent(new Event('luchik:auth-changed'));
            return;
          }
        }

        if (response.status === 401 || response.status === 403) {
          localStorage.removeItem('user');
          localStorage.removeItem('isAuthenticated');
          window.dispatchEvent(new Event('luchik:auth-changed'));
        }
      })
      .catch((error) => {
        if (error.name !== 'AbortError') console.error('Session check failed:', error);
      });

    return () => controller.abort();
  }, []);

  return (
    <>
      <Header setPage={navigateToPage} currentPage={page} />
      <Suspense fallback={<RouteLoading />}>
        {page === "home" && <Home setPage={navigateToPage} />}
        {page === "auth" && <Auth setPage={navigateToPage} />}
        {page === "specialists" && (
          <Specialists
            setPage={navigateToPage}
            setSelectedSpecialistId={setSelectedSpecialistId}
          />
        )}
        {page === "specialist-profile" && (
          <SpecialistProfile
            setPage={navigateToPage}
            specialistId={selectedSpecialistId}
          />
        )}
        {page === "how-it-works" && <HowItWorks setPage={navigateToPage} />}
        {page === "reviews" && <Reviews setPage={navigateToPage} />}
        {page === "about" && <About setPage={navigateToPage} />}
        {page === "profile" && <Profile setPage={navigateToPage} />}
        {page === "admin" && <AdminPanel setPage={navigateToPage} />}
        {page === 'appointments' && (
          <MyAppointments
            setPage={navigateToPage}
            setSelectedSpecialistId={setSelectedSpecialistId}
          />
        )}
      </Suspense>
      {page !== 'appointments' && <Footer setPage={navigateToPage} currentPage={page} />}
    </>
  );
}

export default App;
