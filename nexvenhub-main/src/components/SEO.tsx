import { Helmet } from "react-helmet-async";

interface SEOProps {
  title?: string;
  description?: string;
  pathname?: string;
  image?: string;
  type?: "website" | "article" | "event" | "business.business";
  noindex?: boolean;
  jsonLd?: Record<string, unknown>;
}

const SITE_NAME = "NexvenHub";
const DEFAULT_DESCRIPTION =
  "Créez, organisez et monétisez vos événements en un seul endroit. Marketplace de prestataires, IA et outils intelligents pour des événements inoubliables.";
const BASE_URL =
  typeof window !== "undefined" && window.location?.origin
    ? window.location.origin
    : "https://nexvenhub.com";

export const SEO = ({
  title,
  description = DEFAULT_DESCRIPTION,
  pathname = "",
  image,
  type = "website",
  noindex = false,
  jsonLd,
}: SEOProps) => {
  const fullTitle = title ? `${title} — ${SITE_NAME}` : `${SITE_NAME} — La plateforme tout-en-un pour vos événements`;
  const url = `${BASE_URL}${pathname}`;
  const ogImage = image || "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/975c3b39-1b6a-4a5d-8633-f57aad3d8acd/id-preview-2136726f--33c2fbef-6870-4958-9e58-481b3f42f863.lovable.app-1777662247619.png";

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />

      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:type" content={type} />
      <meta property="og:image" content={ogImage} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={ogImage} />

      {noindex && <meta name="robots" content="noindex, nofollow" />}

      {jsonLd && (
        <script type="application/ld+json">
          {JSON.stringify(jsonLd)}
        </script>
      )}
    </Helmet>
  );
};
