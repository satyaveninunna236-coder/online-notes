import { useEffect } from "react";
import { buildJsonLdGraph, ROUTE_SEO, SITE_NAME } from "../lib/seoConfig";

function upsertMeta(attrName, attrValue, content) {
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertLink(rel, href) {
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!href) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

function upsertJsonLd(graph) {
  const existing = document.head.querySelector('script[data-seo-jsonld="true"]');
  if (!graph) {
    if (existing) existing.remove();
    return;
  }
  const el = existing || document.createElement("script");
  el.setAttribute("type", "application/ld+json");
  el.setAttribute("data-seo-jsonld", "true");
  el.textContent = JSON.stringify(graph);
  if (!existing) {
    document.head.appendChild(el);
  }
}

export default function SeoHead({ routeKey = "home" }) {
  const config = ROUTE_SEO[routeKey] || ROUTE_SEO.home;

  useEffect(() => {
    document.title = config.title;
    upsertMeta("name", "description", config.description);
    upsertMeta("name", "robots", config.robots);
    upsertLink("canonical", config.canonical);

    upsertMeta("property", "og:site_name", SITE_NAME);
    upsertMeta("property", "og:locale", "en_US");
    upsertMeta("property", "og:title", config.title);
    upsertMeta("property", "og:description", config.description);
    upsertMeta("property", "og:type", config.ogType);
    upsertMeta("property", "og:url", config.canonical || "");
    upsertMeta("property", "og:image", config.ogImage);
    upsertMeta("property", "og:image:width", "1200");
    upsertMeta("property", "og:image:height", "630");
    upsertMeta("property", "og:image:alt", config.ogImageAlt);

    upsertMeta("name", "twitter:card", "summary_large_image");
    upsertMeta("name", "twitter:title", config.title);
    upsertMeta("name", "twitter:description", config.description);
    upsertMeta("name", "twitter:image", config.ogImage);
    upsertMeta("name", "twitter:image:alt", config.ogImageAlt);

    upsertJsonLd(buildJsonLdGraph(config.schemas));
  }, [config]);

  return null;
}
