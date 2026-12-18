// Events-Box auf der Startseite: zeigt nur das nächste Event mit seinem Titelbild.
// Weitere geplante Events stehen auf /events, ein Hinweis in der Box verlinkt dorthin.
import { esc, eventAnchor, hasDate, regAnchor, splitEvents, type PublicEvent } from "./public-events.ts";
import { bigDate, seatsHTML, weekday, type SeatStatus } from "./event-dial.ts";

const FALLBACK_IMG = "/images/gruppe-ausfahrt.jpg";

/** Inneres HTML der Sektion, im Build und im Browser gleich */
export function stackHTML(all: PublicEvent[], seats: SeatStatus = {}): string {
  const { upcoming } = splitEvents(all, 0);
  const e = upcoming[0];
  const more = upcoming.length - 1;
  const line = (cls: string, html: string) => (html ? `<span class="evs-l ${cls}">${html}</span>` : "");
  const info = e
    ? `${line("evs-kicker", "Nächstes Event")}
    ${line("evs-date", esc(bigDate(e)))}
    ${line("evs-name", esc(e.title))}
    ${line("evs-meta", esc([hasDate(e) ? weekday(e.dateISO) : "", e.time, e.location].filter(Boolean).join(" · ")))}
    <span class="evs-l evs-seats" data-id="${esc(e.id)}" data-reg="${e.registration ? 1 : 0}">${seatsHTML("upcoming", !!e.registration, seats[e.id])}</span>
    <span class="evs-l evs-cta-wrap"><a class="btn evs-cta" href="${e.registration ? `/shop#${regAnchor(e.id)}` : `/events#${eventAnchor(e.id)}`}">${e.registration ? "Zur Anmeldung" : "Zum Event"} →</a></span>`
    : `${line("evs-kicker", "In Planung")}
    ${line("evs-date", "tbd.")}
    ${line("evs-name", "Neue Events folgen")}
    ${line("evs-meta", "Neue Events kündigen wir zuerst im Strava Club an.")}`;
  const moreText =
    more > 0 ? `<strong>+${more}</strong> ${more === 1 ? "weiteres Event" : "weitere Events"} geplant` : "Weitere Events in Planung";
  return `<div class="evs-frame">
  <div class="evs-media"><img src="${esc(e?.image || FALLBACK_IMG)}" alt="" loading="lazy" /></div>
  <div class="evs-head">
    <h2 id="evs-title" class="evs-title"><a href="/events">Events</a></h2>
  </div>
  <div class="evs-info">
    ${info}
  </div>
  <a class="evs-more" href="/events">${moreText}<span>Alle Events ansehen →</span></a>
</div>
<i hidden data-stack-end></i>`; // Endmarke für die Edge Function (live-html.ts)
}

/** Nur noch Platz-Update, keine Scroll-Steuerung mehr */
export function initStack(root: HTMLElement) {
  return {
    stop() {},
    setSeats(seats: SeatStatus) {
      const box = root.querySelector<HTMLElement>(".evs-seats");
      if (box) box.innerHTML = seatsHTML("upcoming", box.dataset.reg === "1", seats[box.dataset.id!]);
    },
  };
}
