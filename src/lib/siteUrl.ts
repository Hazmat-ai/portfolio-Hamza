// The live production site. NEXT_PUBLIC_SITE_URL overrides it (for example,
// for a custom domain); an empty value counts as unset.
const LIVE_SITE_URL = "https://hamza-rizvi-portfolio.vercel.app";

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || LIVE_SITE_URL).replace(
  /\/+$/,
  "",
);
