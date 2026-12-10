import { profile } from "../content/profile";

export { profile };

export interface PageMetadata {
  title?: string;
  fullTitle?: string;
  description?: string;
  noIndex?: boolean;
  profilePage?: boolean;
  article?: {
    published: string;
    updated: string | undefined;
    category: string | undefined;
    tags: string[];
  };
}

export const siteConfig = {
  title: profile.name,
  author: profile.publicationName,
  description:
    "Shyam Sundar, computer science Ph.D. candidate at Missouri S&T, studies continuous-time generative modeling, flow matching, and learning under distribution shift.",
  homepage: {
    fullTitle: `${profile.publicationName} | Machine Learning Researcher`,
    description:
      "Computer Science Ph.D. candidate at Missouri S&T. Research in flow matching, generative modeling, anomaly detection, foundation models, and explainable AI.",
  },
  lang: "en-US",
  ogLocale: "en_US",
  date: {
    options: { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" },
  },
} satisfies {
  title: string;
  author: string;
  description: string;
  homepage: Required<Pick<PageMetadata, "fullTitle" | "description">>;
  lang: string;
  ogLocale: string;
  date: { options: Intl.DateTimeFormatOptions };
};

export const menuLinks = [
  { path: "/", title: "Home" },
  { path: "/publications/", title: "Publications" },
  { path: "/notes/", title: "Notes" },
  { path: "/about/", title: "About" },
  { path: "/cv/", title: "CV" },
];

export interface EngagementConfig {
  goatcounter: {
    /** Public GoatCounter site code (subdomain of goatcounter.com). Leave empty to disable. */
    siteCode: string;
  };
  giscus: {
    repo: `${string}/${string}`;
    repoId: string;
    category: string;
    categoryId: string;
    mapping: "pathname";
    strict: boolean;
    reactionsEnabled: boolean;
    emitMetadata: boolean;
    inputPosition: "top" | "bottom";
    lang: string;
  };
}

/**
 * Public client-side identifiers for analytics and article discussions.
 * Never store private API keys or tokens here; values are embedded in static HTML.
 */
export const engagementConfig: EngagementConfig = {
  goatcounter: {
    siteCode: process.env.PUBLIC_GOATCOUNTER_CODE?.trim() || "shyam-ml",
  },
  giscus: {
    repo: "shyam-ml/shyam-ml.github.io",
    repoId: "R_kgDOWJx44A",
    category: process.env.PUBLIC_GISCUS_CATEGORY?.trim() || "Announcements",
    categoryId: process.env.PUBLIC_GISCUS_CATEGORY_ID?.trim() || "DIC_kwDOWJx44M4DNGoa",
    mapping: "pathname",
    strict: true,
    reactionsEnabled: true,
    emitMetadata: false,
    inputPosition: "top",
    lang: "en",
  },
};
