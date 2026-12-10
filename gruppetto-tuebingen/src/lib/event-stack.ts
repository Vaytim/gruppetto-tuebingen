// Events-Stapel auf der Startseite (Vorbild: Capezzone Architecture „Pinned featured projects“).
// Die Box bleibt beim Scrollen stehen (sticky); jedes weitere Scrollen schiebt das Bild des nächsten
// Events von unten über das aktuelle. Start beim nächsten Event, nur kommende Events – vergangene
// gibt es auf /events. Kein Scroll-Einrasten: man scrollt ganz normal hindurch, auch auf dem Handy.
import { esc, eventAnchor, hasDate, splitEvents, type PublicEvent } from "./public-events.ts";
import { bigDate, seatsHTML, weekday, type SeatStatus } from "./event-dial.ts";

const FALLBACK_IMG = "/images/gruppe-ausfahrt.jpg";

interface StackItem {
  id: string;
  title: string;
  kicker: string;
  date: string;
  meta: string;
  href: string;
  cta: string;
  img: string;
  kind: "upcoming" | "tbd";
  reg: boolean;
}

function stackItems(all: PublicEvent[]): StackItem[] {
  const { upcoming } = splitEvents(all, 0);
  const meta = (e: PublicEvent) => [hasDate(e) ? weekday(e.dateISO) : "", e.time, e.location].filter(Boolean).join(" · ");
  return [
    ...upcoming.map((e, i): StackItem => ({
      id: e.id,
      title: e.title,
      kicker: i === 0 ? "Nächstes Event" : "Kommendes Event",
      date: bigDate(e),
      meta: meta(e),
      href: `/events#${eventAnchor(e.id)}`,
      cta: e.registration ? "Zur Anmeldung" : "Zum Event",
      img: e.image || FALLBACK_IMG,
      kind: "upcoming",
      reg: !!e.registration,
    })),
    {
      id: "",
      title: "Mehr folgt",
      kicker: "In Planung",
      date: "tbd.",
      meta: "Neue Events kündigen wir zuerst im Strava Club an.",
      href: "/events",
      cta: "Alle Events & Rückblicke",
      img: FALLBACK_IMG,
      kind: "tbd",
      reg: false,
    },
  ];
}

/** Anzahl der Folien (für die Höhe der Sektion schon im HTML) */
export const stackCount = (all: PublicEvent[]) => stackItems(all).length;

const pad = (n: number) => String(n).padStart(2, "0");

/** Inneres HTML der Sektion – im Build und im Browser gleich */
export function stackHTML(all: PublicEvent[], seats: SeatStatus = {}): string {
  const items = stackItems(all);
  const line = (cls: string, html: string) => `<span class="evs-l ${cls}"><span>${html}</span></span>`;
  const slides = items
    .map(
      (it, i) => `<article class="evs-slide${i === 0 ? " is-active" : ""}" data-id="${esc(it.id)}" data-kind="${it.kind}" data-reg="${it.reg ? 1 : 0}"${i ? " inert" : ""}>
  <div class="evs-media"><img src="${esc(it.img)}" alt="" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} /></div>
  <div class="evs-info">
    ${line("evs-kicker", esc(it.kicker))}
    ${line("evs-date", esc(it.date))}
    ${line("evs-name", esc(it.title))}
    ${line("evs-meta", esc(it.meta))}
    ${line("evs-seats", seatsHTML(it.kind, it.reg, seats[it.id]))}
    <span class="evs-l evs-cta-wrap"><span><a class="btn evs-cta" href="${esc(it.href)}">${esc(it.cta)} →</a></span></span>
  </div>
</article>`,
    )
    .join("");
  return `<div class="evs-sticky">
  <div class="evs-frame">
    ${slides}
    <div class="evs-head">
      <h2 id="evs-title" class="evs-title"><a href="/events">Events</a></h2>
      <p class="evs-sub"><a href="/events">Alle Events – plus Fotos &amp; Videos →</a></p>
    </div>
    <div class="evs-count" aria-hidden="true"><span><span data-evs-cur>01</span> / ${pad(items.length)}</span><i><b></b></i></div>
  </div>
</div>
<i hidden data-stack-end></i>`; // Endmarke für die Edge Function (live-html.ts)
}

/** Scroll-Steuerung. Gibt Aufräumfunktion und Platz-Update zurück. */
export function initStack(root: HTMLElement) {
  const slides = [...root.querySelectorAll<HTMLElement>(".evs-slide")];
  const cur = root.querySelector<HTMLElement>("[data-evs-cur]");
  const bar = root.querySelector<HTMLElement>(".evs-count b");
  const n = slides.length;
  root.style.setProperty("--n", String(n));
  let active = 0;
  let raf = 0;

  const setActive = (i: number) => {
    if (i === active) return;
    slides[active].classList.remove("is-active");
    slides[active].inert = true;
    active = i;
    slides[i].classList.add("is-active");
    slides[i].inert = false;
    if (cur) cur.textContent = pad(i + 1);
  };

  const update = () => {
    raf = 0;
    if (n < 2) return;
    const r = root.getBoundingClientRect();
    const range = r.height - innerHeight; // Strecke, auf der die Box stehen bleibt
    const p = Math.min(1, Math.max(0, -r.top / Math.max(1, range))) * (n - 1); // 0 … n-1
    for (let i = 1; i < n; i++) {
      const t = Math.min(1, Math.max(0, p - (i - 1))); // Fortschritt des Übergangs zu Folie i
      const s = slides[i].style;
      s.clipPath = `inset(${((1 - t) * 100).toFixed(3)}% 0 0 0)`;
      s.setProperty("--t", t.toFixed(4));
    }
    // Die darunterliegende Folie wandert leicht nach oben weg (Parallaxe)
    slides.forEach((el, i) => {
      const out = Math.min(1, Math.max(0, p - i));
      el.style.setProperty("--out", out.toFixed(4));
    });
    setActive(Math.min(n - 1, Math.round(p)));
    if (bar) bar.style.transform = `scaleX(${(p / (n - 1)).toFixed(4)})`;
  };
  const onScroll = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  update();

  return {
    stop() {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    },
    setSeats(seats: SeatStatus) {
      for (const el of slides) {
        const box = el.querySelector(".evs-seats > span");
        if (box) box.innerHTML = seatsHTML(el.dataset.kind!, el.dataset.reg === "1", seats[el.dataset.id!]);
      }
    },
  };
}
