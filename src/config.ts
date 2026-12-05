/**
 * Site-wide configuration. The crawler policy comes from site.config.mjs so the
 * robots file and the meta tag change together at production cutover.
 */
import { SITE_NOINDEX, SITE_ORIGIN } from "../site.config.mjs";

export const SITE = {
  name: "Current Mile",
  legalName: "Rangeway Energy, Inc.",
  copyrightHolder: "Current Mile Group",
  tagline: "Travel farther. Stop better.",
  description:
    "America's first hospitality-driven EV charging network. Designed by hospitality operators, with the stop as the product.",
  origin: SITE_ORIGIN,
  email: "hello@currentmile.com",
  phone: "+16502002423",
  phoneDisplay: "(650) 200-2423",
  address: {
    street: "2661 Market Street, STE 85787",
    city: "San Francisco",
    region: "CA",
    postal: "94114",
    country: "US",
  },
  noindex: SITE_NOINDEX,
};

export const LINKS = {
  fieldNotes: "https://fieldnotes.rangeway.co",
  newsroom: "https://newsroom.rangeway.co",
  investorPortal: "https://investors.rangeway.co",
  linkedinJobs: "https://www.linkedin.com/company/rangewayenergy/jobs/",
  bluesky: "https://bsky.app/profile/rangeway.co",
  instagram: "https://instagram.com/RangewayEV",
  linkedin: "https://www.linkedin.com/company/rangewayenergy",
  x: "https://x.com/RangewayEV",
} as const;
