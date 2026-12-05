// One id per build. Open location pages compare it with /build.json and reload when it changes.
export const BUILD_ID = process.env.GITHUB_SHA?.slice(0, 12) || String(Date.now());
