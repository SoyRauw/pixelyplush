import { Children, useEffect, useMemo } from "react";
import { DEFAULT_OG_IMAGE, absoluteUrl } from "../lib/seo";

const SEO_ATTR = "data-pp-seo";

function collectExtras(children) {
  const metas = [];
  const links = [];

  Children.forEach(children, (child) => {
    if (!child || typeof child !== "object") return;
    const props = child.props || {};
    if (child.type === "meta") metas.push(props);
    else if (child.type === "link") links.push(props);
  });

  return { metas, links };
}

function applyAttributes(node, props) {
  Object.entries(props).forEach(([key, value]) => {
    if (key === "children") return;
    if (value === undefined || value === null || value === false) return;
    if (value === true) {
      node.setAttribute(key, "");
      return;
    }
    node.setAttribute(key, String(value));
  });
}

export default function Seo({
  title,
  description,
  path = "/",
  image = DEFAULT_OG_IMAGE,
  imageAlt = "Pixel & Plush",
  type = "website",
  noindex = false,
  canonical = true,
  children,
}) {
  const canonicalUrl = canonical ? absoluteUrl(path) : null;
  const imageUrl = absoluteUrl(image);

  const extras = useMemo(() => collectExtras(children), [children]);

  const metaTags = useMemo(
    () =>
      [
        description ? { name: "description", content: description } : null,
        noindex ? { name: "robots", content: "noindex, follow" } : null,
        { property: "og:site_name", content: "Pixel & Plush" },
        { property: "og:locale", content: "es_VE" },
        { property: "og:type", content: type },
        { property: "og:title", content: title },
        description ? { property: "og:description", content: description } : null,
        canonicalUrl ? { property: "og:url", content: canonicalUrl } : null,
        { property: "og:image", content: imageUrl },
        { property: "og:image:alt", content: imageAlt },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        description ? { name: "twitter:description", content: description } : null,
        { name: "twitter:image", content: imageUrl },
        { name: "twitter:image:alt", content: imageAlt },
        ...extras.metas,
      ].filter(Boolean),
    [
      canonicalUrl,
      description,
      extras.metas,
      imageAlt,
      imageUrl,
      noindex,
      title,
      type,
    ]
  );

  const linkTags = useMemo(
    () =>
      [
        canonicalUrl ? { rel: "canonical", href: canonicalUrl } : null,
        ...extras.links,
      ].filter(Boolean),
    [canonicalUrl, extras.links]
  );

  useEffect(() => {
    document.title = title;

    document
      .querySelectorAll(`meta[${SEO_ATTR}], link[${SEO_ATTR}]`)
      .forEach((node) => node.remove());

    metaTags.forEach((props) => {
      const node = document.createElement("meta");
      node.setAttribute(SEO_ATTR, "true");
      applyAttributes(node, props);
      document.head.appendChild(node);
    });

    linkTags.forEach((props) => {
      const node = document.createElement("link");
      node.setAttribute(SEO_ATTR, "true");
      applyAttributes(node, props);
      document.head.appendChild(node);
    });
  }, [linkTags, metaTags, title]);

  return null;
}
