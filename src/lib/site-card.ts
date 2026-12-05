// The list card for a site, shared by /locations and the format pages.
import {
  FORMAT_LABEL, availability, energyPrice, esc, hasPin, maxPowerKw, place, siteHref, siteKey, staticMapUrl, type Site,
} from "./live-sites";

// A site's first photo; until it has one, a small map of where it is.
function thumb(s: Site) {
  if (s.photos?.length) return `<img src="${esc(s.photos[0])}" alt="" loading="lazy" decoding="async" onerror="this.remove()">`;
  if (!hasPin(s)) return "";
  const size = { width: 600, height: 400, zoom: 12.2 };
  return `<picture class="map"><source media="(prefers-color-scheme: dark)" srcset="${esc(staticMapUrl(s, { ...size, dark: true }))}"><img src="${esc(staticMapUrl(s, { ...size, dark: false }))}" alt="" loading="lazy" decoding="async" onerror="this.parentElement.remove()"></picture>`;
}

export function availabilityHtml(s: Site) {
  const a = availability(s);
  if (a.kind !== "known") return `<span class="loc-av ${a.kind}"><i></i>${esc(a.label)}</span>`;
  const tone = a.available > 0 ? "open" : "busy";
  const unknown = a.unknown ? `<span class="loc-unk">${a.unknown} not reporting</span>` : "";
  return `<span class="loc-av ${tone}"><i></i>${esc(a.label)} <b>${a.available} of ${a.total}</b></span>${unknown}`;
}

export function siteCard(s: Site, opts: { showFormat?: boolean } = {}) {
  const kw = maxPowerKw(s);
  const price = s.comingSoon ? null : energyPrice(s);
  const meta = [opts.showFormat !== false && s.format ? FORMAT_LABEL[s.format] : null, kw ? `Up to ${kw} kW` : null, price].filter(Boolean);
  return `<li data-key="${esc(siteKey(s))}"><a class="loc-card" href="${siteHref(s)}">
    <span class="loc-th f-${esc(s.format ?? "none")}${s.comingSoon ? " soon" : ""}">${thumb(s)}</span>
    <span class="loc-tx"><b>${esc(s.name)}</b><span class="mut">${esc(place(s))}</span>
    ${meta.length ? `<span class="loc-meta">${meta.map(esc).join(" · ")}</span>` : ""}
    <span class="loc-avw">${availabilityHtml(s)}</span></span></a></li>`;
}
