"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

type Css = Readonly<Record<string, string>>;
type Slide = { title: string; text: string; photo: string; primary: { label: string; href: string }; secondary: { label: string; href: string } };

const DELAY = 7000;

/**
 * Первый экран «разворотом»: слева фото слайда во всю высоту, справа его текст и кнопки, ниже — список всех
 * слайдов (клик переключает). Слайды листаются сами раз в 7 секунд; наведение или фокус — пауза,
 * при «уменьшить движение» автолистания нет.
 */
export function HeroSplit({ slides, css }: { slides: Slide[]; css: Css }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => setActive((i) => (i + 1) % slides.length), DELAY);
    return () => window.clearTimeout(timer);
  }, [active, paused, slides.length]);

  const slide = slides[active];

  return (
    <section
      className={css.hero}
      aria-roledescription="карусель"
      aria-label="Главное на бирже"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className={css.heroPhoto}>
        {slides.map((s, i) => (
          <Image key={s.photo} src={s.photo} alt="" fill priority={i === 0} sizes="(max-width: 900px) 100vw, 50vw" data-on={i === active || undefined} />
        ))}
      </div>
      <div className={css.heroText}>
        <p className={css.counter}>
          {String(active + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
        </p>
        <h1 key={slide.title}>{slide.title}</h1>
        <p className={css.heroLead}>{slide.text}</p>
        <div className={css.actions}>
          <Link href={slide.primary.href} className={css.btn}>
            {slide.primary.label}
          </Link>
          <Link href={slide.secondary.href} className={css.ghostBtn}>
            {slide.secondary.label}
          </Link>
        </div>
        <ol className={css.slideList}>
          {slides.map((s, i) => (
            <li key={s.title}>
              <button type="button" aria-current={i === active ? "true" : undefined} onClick={() => setActive(i)} data-paused={paused || undefined}>
                <small>{String(i + 1).padStart(2, "0")}</small>
                {s.title}
                {i === active ? <i key={active} aria-hidden="true" /> : null}
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
