import { profile, siteConfig, type PageMetadata } from "@/site.config";
import { sitePath } from "@/utils/paths";

function authorData(homepage: URL) {
  return {
    "@type": "Person",
    "@id": new URL("#person", homepage).href,
    name: profile.publicationName,
    url: homepage.href,
  };
}

export function profilePageData(canonical: URL, description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: canonical.href,
    name: siteConfig.homepage.fullTitle,
    description,
    inLanguage: siteConfig.lang,
    mainEntity: {
      ...authorData(canonical),
      alternateName: profile.name,
      description,
      jobTitle: profile.position,
      affiliation: {
        "@type": "CollegeOrUniversity",
        name: profile.affiliation,
        url: profile.affiliationUrl,
      },
      image: profile.photo && new URL(sitePath(profile.photo.path), canonical).href,
      sameAs: profile.socialLinks.map(({ url }) => url),
    },
  };
}

interface BlogPostingMetadata {
  canonical: URL;
  title: string;
  description: string;
  article: NonNullable<PageMetadata["article"]>;
}

export function blogPostingData({ canonical, title, description, article }: BlogPostingMetadata) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    url: canonical.href,
    mainEntityOfPage: canonical.href,
    headline: title,
    description,
    inLanguage: siteConfig.lang,
    author: authorData(new URL(sitePath("/"), canonical)),
    datePublished: article.published,
    dateModified: article.updated,
    articleSection: article.category,
    keywords: article.tags.length > 0 ? article.tags : undefined,
  };
}
