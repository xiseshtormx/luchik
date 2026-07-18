import { useEffect, useRef } from "react";

export const useReveal = () => {
  const observerRef = useRef(null);

  useEffect(() => {
    // Находим все элементы с анимациями
    const elements = document.querySelectorAll(
      ".reveal, .reveal-left, .reveal-right, .reveal-scale"
    );

    // Проверяем, какие элементы уже видны
    elements.forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight - 100) {
        el.classList.add("active");
      }
    });

    // Создаем observer
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // Используем requestAnimationFrame для плавности
            requestAnimationFrame(() => {
              entry.target.classList.add("active");
            });
          }
        });
      },
      {
        threshold: 0.15,
        rootMargin: "0px 0px -30px 0px"
      }
    );

    elements.forEach((el) => observer.observe(el));
    observerRef.current = observer;

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, []);
};
