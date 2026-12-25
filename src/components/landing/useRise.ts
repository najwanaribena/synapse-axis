import { useEffect } from "react";

/** Elemen bertanda data-rise naik ke tempatnya saat pertama kali terlihat, dan animasi di bagian yang jauh dari layar dijeda. */
export function useRise() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        let n = 0;
        for (const { isIntersecting, target } of entries)
          if (isIntersecting) {
            (target as HTMLElement).style.transitionDelay = `${n++ * 0.07}s`;
            (target as HTMLElement).dataset.seen = "";
            observer.unobserve(target);
          }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    for (const item of document.querySelectorAll("[data-rise]")) observer.observe(item);
    const near = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) target.toggleAttribute("data-far", !isIntersecting);
      },
      { rootMargin: "120px" },
    );
    for (const part of document.querySelectorAll("main section:not(:first-of-type), main > div > section"))
      near.observe(part);
    return () => {
      observer.disconnect();
      near.disconnect();
    };
  }, []);
}
