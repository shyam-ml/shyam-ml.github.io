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
