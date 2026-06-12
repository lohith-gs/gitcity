// ───────────────────────────────────────────────────────────────────────────
//  EDIT THIS to point at your own profiles. Only links with a non-empty
//  href are shown, so delete or comment out any you don't want.
// ───────────────────────────────────────────────────────────────────────────

export type SocialType =
  | "github"
  | "linkedin"
  | "instagram"
  | "x"
  | "email"
  | "portfolio";

export interface SocialLink {
  type: SocialType;
  href: string;
}

export const CREATOR = {
  name: "Lohith Gs",
  role: "Full Stack Developer",
  /** Shows a small "Open to opportunities" badge when true. */
  openToWork: false,
  links: [
    { type: "github", href: "https://github.com/lohith-gs" },
    { type: "linkedin", href: "https://www.linkedin.com/in/LohithGs/" },
    { type: "instagram", href: "https://instagram.com/lohith.gs" },
    // { type: "x", href: "https://x.com/yourusername" },
    // { type: "email", href: "mailto:you@example.com" },
    // { type: "portfolio", href: "https://yoursite.com" },
  ] satisfies SocialLink[],
};

export const SOCIAL_LABELS: Record<SocialType, string> = {
  github: "GitHub",
  linkedin: "LinkedIn",
  instagram: "Instagram",
  x: "X",
  email: "Email",
  portfolio: "Portfolio",
};
