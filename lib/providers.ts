export type ProviderMeta = {
  slug: string;
  name: string;
  blurb: string;
  /** Can the provider take a free-text query? */
  supportsSearch: boolean;
  /** Env var needed, when the API is not usable anonymously. */
  keyName?: string;
  docs: string;
  home: string;
  license: string;
  /** Roughly how many photos the source holds, for the sidebar hint. */
  scale?: string;
};

export const PROVIDERS: ProviderMeta[] = [
  {
    slug: "wallhaven",
    name: "Wallhaven",
    blurb: "Community wallpapers, safe-for-work by default",
    supportsSearch: true,
    docs: "https://wallhaven.cc/help/api",
    home: "https://wallhaven.cc",
    license: "Wallhaven · artist-owned",
    scale: "1M+",
  },
  {
    slug: "openverse",
    name: "Openverse",
    blurb: "CC-licensed photography from 80+ sources",
    supportsSearch: true,
    docs: "https://api.openverse.org/v1/",
    home: "https://openverse.org",
    license: "Creative Commons",
    scale: "800M+",
  },
  {
    slug: "picsum",
    name: "Lorem Picsum",
    blurb: "Hand-picked photography, no search needed",
    supportsSearch: false,
    docs: "https://picsum.photos",
    home: "https://picsum.photos",
    license: "Unsplash licence",
  },
  {
    slug: "unsplash",
    name: "Unsplash",
    blurb: "Editorial photography from Unsplash",
    supportsSearch: true,
    keyName: "UNSPLASH_ACCESS_KEY",
    docs: "https://unsplash.com/documentation",
    home: "https://unsplash.com",
    license: "Unsplash licence",
    scale: "5M+",
  },
  {
    slug: "pexels",
    name: "Pexels",
    blurb: "Free stock photos and videos",
    supportsSearch: true,
    keyName: "PEXELS_API_KEY",
    docs: "https://www.pexels.com/api/documentation/",
    home: "https://www.pexels.com",
    license: "Pexels licence",
    scale: "3M+",
  },
  {
    slug: "pixabay",
    name: "Pixabay",
    blurb: "Photos, illustrations and vectors",
    supportsSearch: true,
    keyName: "PIXABAY_API_KEY",
    docs: "https://pixabay.com/api/docs/",
    home: "https://pixabay.com",
    license: "Pixabay licence",
    scale: "4M+",
  },
];

export const getProvider = (slug: string) => PROVIDERS.find((p) => p.slug === slug);

export const providerName = (slug: string) => getProvider(slug)?.name ?? slug;
