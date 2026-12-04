import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { SectionLoading } from "./section-loading";
import { SocialLinks } from "./social-links";
import { ProductPurchase } from "./product-purchase";
import { useRef, useState } from "react";
import {
  Activity,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardPlus,
  CreditCard,
  CupSoda,
  FlaskConical,
  Globe2,
  Heart,
  HeartHandshake,
  HeartPulse,
  House,
  MapPin,
  Mail,
  Menu,
  MessageCircle,
  PackageSearch,
  Pill,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Syringe,
  Truck,
  Upload,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { api, notifyError } from "@/lib/api";
import { LatestHealthTip } from "./latest-health-tip";
import { NewsletterSignup, newsletterPreferenceKey } from "./newsletter-signup";
import { StoreReviews } from "./store-reviews";
import { FreeResources } from "./free-resources";
import { useAccount } from "./auth-provider";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useCommerce } from "@/components/commerce-provider";
import { useIsMobile } from "@/hooks/use-mobile";
import { openCookieSettings, useCookiePreferences } from "@/lib/cookie-preferences";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ProductVisual } from "@/components/product-visual";
import { HomeHeroBanner } from "@/components/home-hero-banner";
import { filterProducts, formatNaira, products, whatsapp, type Product } from "@/lib/commerce";
import { slugify } from "@/lib/contracts";
import { toast } from "sonner";

export type StoreDesign = "flagship" | "marketplace" | "studio";
export type CatalogRequest = {
  category?: string;
  subcategory?: string;
  query?: string;
  dealsOnly?: boolean;
};

const healthServiceNavigation = [
  { title: "Talk to a Pharmacist", slug: "talk-to-a-pharmacist" },
  { title: "Talk to a Doctor", slug: "talk-to-a-doctor" },
  { title: "Laboratory request", slug: "laboratory-request" },
  { title: "Health checks", slug: "health-checks" },
  { title: "Vaccination", slug: "vaccination" },
  { title: "Shop from abroad", href: "/buy-from-abroad" },
] as const;

function HealthServicesDropdown({
  mobile = false,
  onNavigate,
}: {
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <details
      className={`health-services-dropdown${mobile ? " health-services-dropdown-mobile" : ""}`}
    >
      <summary>
        Health services
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="health-services-menu">
        {healthServiceNavigation.map((service) =>
          "slug" in service ? (
            <Link
              key={service.slug}
              to="/services/$service"
              params={{ service: service.slug }}
              onClick={onNavigate}
            >
              {service.title}
            </Link>
          ) : (
            <Link key={service.href} to={service.href} onClick={onNavigate}>
              {service.title}
            </Link>
          ),
        )}
      </div>
    </details>
  );
}

/** The storefront navigation shared by the home, shop, and informational pages. */
export function StoreHeader() {
  const account = useAccount();
  const shop = useCommerce();
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMenu = () => setMobileOpen(false);

  return (
    <>
      <div className="store-promo-banner">
        <span className="sr-only">Buy from abroad, we deliver home. Delivery across Nigeria.</span>
        <div className="store-promo-track" aria-hidden="true">
          {[
            { Icon: Globe2, label: "Buy from abroad, we deliver home" },
            { Icon: Truck, label: "Delivery across Nigeria" },
            { Icon: Globe2, label: "Buy from abroad, we deliver home" },
            { Icon: Truck, label: "Delivery across Nigeria" },
          ].map(({ Icon, label }, index) => (
            <span className="store-promo-group" key={`${label}-${index}`}>
              <Icon />
              {label}
            </span>
          ))}
        </div>
      </div>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <button
            type="button"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-brand hover:bg-blue-50 md:hidden"
            aria-label="Open navigation"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={24} />
          </button>
          <Link to="/" className="retail-logo min-w-0" aria-label="ReliefPoint Pharmacy home">
            <span className="logo-symbol">
              <img src="/reliefpoint-logo.png" alt="" />
            </span>
            <span>
              ReliefPoint<small>Pharmacy &amp; everyday care</small>
            </span>
          </Link>
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-6 text-sm font-semibold text-slate-700 md:flex"
          >
            <Link to="/">Home</Link>
            <Link to="/" hash="shop">
              Shop
            </Link>
            <Link to="/health-tips">Health Tips</Link>
            <HealthServicesDropdown />
            <Link to="/about">About us</Link>
            <Link to="/contact">Contact</Link>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => shop.openPanel("account")}
              className="inline-flex size-10 items-center justify-center rounded-lg text-brand hover:bg-blue-50"
              aria-label={account.user ? "Open account" : "Sign in"}
            >
              <UserRound size={21} />
            </button>
            <button
              type="button"
              onClick={shop.openCart}
              className="relative inline-flex size-10 items-center justify-center rounded-lg text-brand hover:bg-blue-50"
              aria-label={`Open cart, ${shop.count} items`}
            >
              <ShoppingBag size={21} />
              <span
                className="absolute right-0 top-0 min-w-4 rounded-full bg-lime-400 px-1 text-center text-[10px] font-bold leading-4 text-brand"
                aria-live="polite"
              >
                {shop.count}
              </span>
            </button>
          </div>
        </div>
      </header>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="flex w-[min(460px,92vw)] flex-col gap-0 overflow-y-auto bg-white p-0 [&>button.absolute]:hidden"
        >
          <SheetTitle className="sr-only">Store navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Browse ReliefPoint pages and pharmacy services.
          </SheetDescription>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <Link to="/" onClick={closeMenu} className="retail-logo">
              <span className="logo-symbol">
                <img src="/reliefpoint-logo.png" alt="" />
              </span>
              <span>
                ReliefPoint<small>Pharmacy &amp; everyday care</small>
              </span>
            </Link>
            <button
              type="button"
              className="rounded-lg border border-slate-200 p-2 text-slate-500"
              aria-label="Close menu"
              onClick={closeMenu}
            >
              <X size={18} />
            </button>
          </div>
          <div className="border-b border-slate-100 p-4">
            <button
              type="button"
              className="flex w-full items-center gap-3 rounded-xl bg-brand px-4 py-3 text-left text-white"
              onClick={() => {
                closeMenu();
                shop.openPanel("account");
              }}
            >
              <span className="rounded-lg bg-white/15 p-2">
                <UserRound size={18} />
              </span>
              <span className="flex-1 text-sm font-bold">
                My account
                <span className="mt-0.5 block text-[11px] font-normal text-blue-100">
                  Orders, profile &amp; saved details
                </span>
              </span>
              <ChevronRight size={16} />
            </button>
          </div>
          <nav aria-label="Mobile store navigation" className="flex-1 px-4 py-3">
            <div className="divide-y divide-slate-100">
              <Link
                to="/"
                onClick={closeMenu}
                className="flex min-h-12 items-center justify-between px-3 text-sm font-semibold text-slate-700"
              >
                Home
                <ChevronRight size={16} />
              </Link>
              <Link
                to="/"
                hash="shop"
                onClick={closeMenu}
                className="flex min-h-12 items-center justify-between px-3 text-sm font-semibold text-slate-700"
              >
                Shop
                <ChevronRight size={16} />
              </Link>
              <HealthServicesDropdown mobile onNavigate={closeMenu} />
              <Link
                to="/health-tips"
                onClick={closeMenu}
                className="flex min-h-12 items-center justify-between px-3 text-sm font-semibold text-slate-700"
              >
                Health tips
                <ChevronRight size={16} />
              </Link>
              <Link
                to="/contact"
                onClick={closeMenu}
                className="flex min-h-12 items-center justify-between px-3 text-sm font-semibold text-slate-700"
              >
                Contact
                <ChevronRight size={16} />
              </Link>
              <Link
                to="/about"
                onClick={closeMenu}
                className="flex min-h-12 items-center justify-between px-3 text-sm font-semibold text-slate-700"
              >
                About us
                <ChevronRight size={16} />
              </Link>
              <a
                href={whatsapp()}
                target="_blank"
                rel="noreferrer"
                onClick={closeMenu}
                className="flex min-h-12 items-center justify-between px-3 text-sm font-semibold text-slate-700"
              >
                Chat on WhatsApp
                <ChevronRight size={16} />
              </a>
            </div>
          </nav>
        </SheetContent>
      </Sheet>
    </>
  );
}
const categoryIcons: [string, LucideIcon][] = [
  ["prescription", ClipboardPlus],
  ["otc", Pill],
  ["vitamin", HeartPulse],
  ["cosmetic", Heart],
  ["mother", HeartHandshake],
  ["device", Activity],
  ["drink", CupSoda],
  ["personal", Sparkles],
  ["oral", ShieldCheck],
  ["first aid", Stethoscope],
];
const categoryIconChoices: Record<string, LucideIcon> = {
  pill: Pill,
  prescription: ClipboardPlus,
  wellness: HeartPulse,
  beauty: Heart,
  baby: HeartHandshake,
  devices: Activity,
  drinks: CupSoda,
  "personal-care": Sparkles,
  "oral-care": ShieldCheck,
  "first-aid": Stethoscope,
  household: House,
};
function CategoryIcon({ category, icon }: { category: string; icon: string | undefined }) {
  const Icon =
    (icon ? categoryIconChoices[icon] : undefined) ??
    categoryIcons.find(([key]) => category.toLowerCase().includes(key))?.[1] ??
    Pill;
  return <Icon size={26} strokeWidth={1.8} />;
}
const slides: {
  title: string;
  text: string;
  image: string;
  alt: string;
  button: string;
  target: "shop" | "abroad" | "prescription" | "pharmacist";
  label?: string;
}[] = [
  {
    title: "Buy Genuine Medicines\n in Nigeria.",
    text: "Shop NAFDAC-approved medications, vitamins and skincare essentials.",
    image: "/buy-genuine-pharmacy.webp",
    alt: "African healthcare professional holding a medicine vial",
    button: "Shop Medicines",
    target: "shop",
    label: "SHOP RELIEFPOINT",
  },
  {
    title: "Order Medications,\nFrom Abroad.",
    text: "Buy from anywhere in the world and send care to loved ones at home.",
    image: "/overseas-delivery.webp",
    alt: "Packages prepared for delivery to loved ones in Nigeria",
    button: "Buy From Abroad",
    target: "abroad",
    label: "FOR FAMILY ABROAD",
  },
  {
    title: "Can’t Find a Medication\nor Product?",
    text: "Send us your prescription or product request. Our team will help source it.",
    image: "/request-medicine.webp",
    alt: "Blister packs of tablets and capsules",
    button: "Request a product",
    target: "prescription",
    label: "MEDICINE REQUESTS",
  },
  {
    title: "Speak With \na Pharmacist",
    text: "Get private help with medicines, doses and possible side effects.",
    image: "/speak-to-pharmacist.webp",
    alt: "A pharmacist standing in front of shelves of medicines",
    button: "Consult A Pharmacist",
    target: "pharmacist",
    label: "PERSONAL PHARMACY CARE",
  },
];
const departmentGroups = [
  {
    title: "Medicines & health",
    items: [
      { label: "Prescription medicines", category: "Prescriptions" },
      { label: "Pain relief & OTC", category: "OTC" },
      { label: "Vitamins & supplements", category: "Vitamins" },
      { label: "Medical devices", category: "Medical Devices" },
      { label: "Health drinks", category: "Health Drinks" },
      { label: "First aid essentials", category: "First Aid" },
    ],
  },
  {
    title: "Beauty & everyday care",
    items: [
      { label: "Cosmetics", category: "Cosmetics" },
      { label: "Body & personal care", category: "Personal Care" },
      { label: "Mother & child", category: "Mother & Child" },
      { label: "Oral Care", category: "Oral Care" },
    ],
  },
];
export function PharmacyStorefront({
  design,
  catalogOnly = false,
  initialCategory = "All",
  initialSubcategory = "",
  initialQuery = "",
  initialDealsOnly = false,
  onOpenCatalog,
  onOpenDeals,
}: {
  design: StoreDesign;
  catalogOnly?: boolean;
  initialCategory?: string;
  initialSubcategory?: string;
  initialQuery?: string;
  initialDealsOnly?: boolean;
  onOpenCatalog?: (request: CatalogRequest) => void;
  onOpenDeals?: () => void;
}) {
  const account = useAccount();
  const shop = useCommerce();
  const isMobile = useIsMobile();
  const cookieChoice = useCookiePreferences();
  const [query, setQuery] = useState(initialQuery);
  const searchQuery = useDebouncedSearch(query);
  const [category, setCategory] = useState(initialCategory);
  const [subcategory, setSubcategory] = useState(initialSubcategory);
  const [sort, setSort] = useState("featured");
  const [maxPrice, setMaxPrice] = useState(100000);
  const [stockOnly, setStockOnly] = useState(false);
  const [dealsOnly, setDealsOnly] = useState(initialDealsOnly);
  const [showAll, setShowAll] = useState(catalogOnly);
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const categoriesOpenScrollY = useRef<number | null>(null);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [newsletterOpen, setNewsletterOpen] = useState(false);
  const [newsletterDone, setNewsletterDone] = useState(false);
  const [newsletterDismissed, setNewsletterDismissed] = useState(false);
  useEffect(() => {
    if (
      catalogOnly ||
      typeof window === "undefined" ||
      cookieChoice === null ||
      cookieChoice === undefined
    )
      return;
    let preference: { state?: string; at?: number } = {};
    try {
      const saved = localStorage.getItem(newsletterPreferenceKey);
      if (saved === "subscribed") preference.state = "subscribed";
      else if (saved) preference = JSON.parse(saved);
    } catch {
      /* Continue without saved preferences. */
    }
    const fresh = preference.at && Date.now() - preference.at < 7 * 24 * 60 * 60 * 1000;
    if (
      ["subscribed", "unsubscribed"].includes(preference.state ?? "") ||
      (fresh && ["pending", "dismissed"].includes(preference.state ?? ""))
    )
      return;
    let opened = false;
    const onScroll = () => {
      if (
        !opened &&
        !shop.hasModalOpen &&
        window.scrollY > Math.max(500, document.documentElement.scrollHeight * 0.35)
      ) {
        opened = true;
        setNewsletterOpen(true);
        window.removeEventListener("scroll", onScroll);
      }
    };
    const timer = setTimeout(() => {
      if (!opened && !shop.hasModalOpen) {
        opened = true;
        setNewsletterOpen(true);
      }
    }, 35000);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [shop.hasModalOpen, cookieChoice, catalogOnly]);
  const dismissNewsletter = () => {
    setNewsletterOpen(false);
    setNewsletterDismissed(true);
    try {
      localStorage.setItem(
        newsletterPreferenceKey,
        JSON.stringify({ state: "dismissed", at: Date.now() }),
      );
    } catch {
      /* Optional preference. */
    }
  };
  const [slide, setSlide] = useState(design === "studio" ? 2 : 0);
  const [slideTimerKey, setSlideTimerKey] = useState(0);
  const activeSlide = slides[slide] ?? slides[0]!;
  const selectSlide = (next: number | ((current: number) => number)) => {
    setSlide(next);
    setSlideTimerKey((key) => key + 1);
  };
  const preloadedHeroImages = useRef(new Set<string>());
  useEffect(() => {
    const next = slides[(slide + 1) % slides.length]!;
    if (preloadedHeroImages.current.has(next.image)) return;
    const image = new Image();
    image.decoding = "async";
    image.src = next.image;
    preloadedHeroImages.current.add(next.image);
  }, [slide]);
  useEffect(() => {
    if (slides.length < 2) return;
    const timer = window.setTimeout(() => {
      if (document.visibilityState === "visible") {
        setSlide((current) => (current + 1) % slides.length);
      }
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [slide, slideTimerKey, slides.length]);
  useEffect(() => {
    const resetWhenVisible = () => {
      if (document.visibilityState === "visible") {
        setSlideTimerKey((key) => key + 1);
      }
    };
    document.addEventListener("visibilitychange", resetWhenVisible);
    return () => document.removeEventListener("visibilitychange", resetWhenVisible);
  }, []);
  const navigationGroups = shop.navigationCategories.length
    ? [...new Set(shop.navigationCategories.map((item) => item.group))].map((title) => ({
        title,
        items: shop.navigationCategories
          .filter((item) => item.group === title)
          .map((item) => ({ label: item.label, category: item.name })),
      }))
    : departmentGroups;
  const topNavigation = shop.navigationCategories.length
    ? shop.navigationCategories
        .filter((item) => item.top)
        .slice(0, 3)
        .map((item) => ({ name: item.name, label: item.topLabel }))
    : [
        { name: "Prescriptions", label: "Medicines" },
        { name: "Vitamins", label: "Vitamins & supplements" },
        { name: "Cosmetics", label: "Cosmetics" },
      ];
  const filtering =
    showAll ||
    !!searchQuery.trim() ||
    category !== "All" ||
    subcategory !== "" ||
    dealsOnly ||
    maxPrice < 100000 ||
    stockOnly;
  const [remote, setRemote] = useState(shop.catalog);
  const [dealProducts, setDealProducts] = useState(() =>
    shop.catalog.filter((product) => product.deal || product.originalPrice),
  );
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [searching, setSearching] = useState(false);
  const [catalogUnavailable, setCatalogUnavailable] = useState(shop.catalogUnavailable);
  const [catalogRetry, setCatalogRetry] = useState(0);
  useEffect(() => {
    if (catalogOnly || !shop.backendEnabled) return;
    const controller = new AbortController();
    void api<{ products: Product[] }>("catalog?deals=1&page=0")
      .then((result) => {
        if (!controller.signal.aborted) {
          const deals = result.products.filter((product) => product.deal || product.originalPrice);
          setDealProducts(deals);
          shop.mergeCatalog(deals);
        }
      })
      .catch(() => {
        // Keep the locally available deal products if the catalogue request is unavailable.
      });
    return () => controller.abort();
  }, [catalogOnly, shop.backendEnabled]);
  useEffect(() => {
    setPage(0);
  }, [searchQuery, category, subcategory, maxPrice, stockOnly, dealsOnly, sort]);
  useEffect(() => {
    if (!shop.backendEnabled) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearching(true);
      const params = new URLSearchParams({
        q: searchQuery,
        category,
        subcategory,
        max: maxPrice === 100000 ? "" : String(maxPrice * 100),
        stock: stockOnly ? "1" : "0",
        deals: dealsOnly ? "1" : "0",
        sort,
        page: String(page),
      });
      void api<{ products: Product[]; more: boolean }>(`catalog?${params}`)
        .then((result) => {
          if (!controller.signal.aborted) {
            setRemote(result.products);
            setMore(result.more);
            setCatalogUnavailable(false);
            shop.mergeCatalog(result.products);
          }
        })
        .catch((error) => {
          if (!controller.signal.aborted) setCatalogUnavailable(true);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    searchQuery,
    category,
    subcategory,
    maxPrice,
    stockOnly,
    dealsOnly,
    sort,
    page,
    shop.backendEnabled,
    catalogRetry,
  ]);
  const matches = (
    shop.backendEnabled
      ? remote
      : filterProducts(searchQuery, category, maxPrice, stockOnly, subcategory)
  )
    .filter((p) => !dealsOnly || p.deal)
    .sort((a, b) =>
      sort === "price-low"
        ? a.price - b.price
        : sort === "price-high"
          ? b.price - a.price
          : sort === "name"
            ? a.name.localeCompare(b.name)
            : 0,
    );
  const filtered = shop.backendEnabled ? matches : matches.slice(page * 20, page * 20 + 20);
  const hasMore = shop.backendEnabled ? more : matches.length > (page + 1) * 20;
  const goShop = () => document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" });
  const choose = (value: string) => {
    if (!catalogOnly && onOpenCatalog) {
      onOpenCatalog({ category: value });
      return;
    }
    setCategory(value);
    setSubcategory("");
    setQuery("");
    setDealsOnly(false);
    setShowAll(true);
    onOpenCatalog?.({ category: value, subcategory: "" });
    setMegaOpen(false);
    setMobileOpen(false);
    setSuggestionsOpen(false);
    goShop();
  };
  const availableSubcategories = shop.subcategories[category] ?? [];
  const chooseSubcategory = (value: string) => {
    setSubcategory(value);
    setPage(0);
    onOpenCatalog?.({ category, subcategory: value });
  };
  const reset = () => {
    setQuery("");
    setCategory("All");
    setSubcategory("");
    setDealsOnly(false);
    setMaxPrice(100000);
    setStockOnly(false);
    setSort("featured");
    setShowAll(catalogOnly);
    onOpenCatalog?.({ category: "All", subcategory: "" });
  };
  const hotDeals = () => {
    if (!catalogOnly && onOpenDeals) {
      onOpenDeals();
      return;
    }
    if (!catalogOnly && onOpenCatalog) {
      onOpenCatalog({ category: "All", dealsOnly: true });
      return;
    }
    setQuery("");
    setCategory("All");
    setSubcategory("");
    setMaxPrice(100000);
    setStockOnly(false);
    setSort("featured");
    setDealsOnly(true);
    setShowAll(true);
    setMobileOpen(false);
    onOpenCatalog?.({ category: "All", dealsOnly: true });
    if (!catalogOnly) goShop();
  };
  const toggleCategories = () => {
    if (categoriesExpanded) {
      const scrollY = categoriesOpenScrollY.current;
      setCategoriesExpanded(false);
      categoriesOpenScrollY.current = null;
      if (scrollY !== null) {
        requestAnimationFrame(() => window.scrollTo({ top: scrollY, behavior: "auto" }));
      }
      return;
    }
    categoriesOpenScrollY.current = window.scrollY;
    setCategoriesExpanded(true);
  };
  const changeProductPage = (nextPage: number) => {
    setPage(nextPage);
    document.getElementById("shop")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const filterControls = (
    <div className="filter-panel">
      <label>
        Category
        <select
          value={category}
          onChange={(e) => {
            choose(e.target.value);
          }}
        >
          <option value="All">All categories</option>
          {shop.categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        Price up to
        <select value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))}>
          <option value={100000}>Any price</option>
          <option value={5000}>₦5,000</option>
          <option value={10000}>₦10,000</option>
          <option value={20000}>₦20,000</option>
          <option value={50000}>₦50,000</option>
        </select>
      </label>
      <label>
        Sort by
        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setShowAll(true);
          }}
        >
          <option value="featured">Featured</option>
          <option value="price-low">Price: low to high</option>
          <option value="price-high">Price: high to low</option>
          <option value="name">Name: A–Z</option>
        </select>
      </label>
      <label className="checkbox-filter">
        <input
          type="checkbox"
          checked={stockOnly}
          onChange={(e) => setStockOnly(e.target.checked)}
        />
        Available products
      </label>
      <button onClick={reset} className="text-sm font-semibold underline">
        Clear filters
      </button>
    </div>
  );
  const searchForm = (id: string) => (
    <form
      className="retail-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (!catalogOnly && onOpenCatalog) {
          onOpenCatalog({ category, query: query.trim() });
          setSuggestionsOpen(false);
          return;
        }
        setShowAll(true);
        setSuggestionsOpen(false);
        goShop();
      }}
    >
      <label className="sr-only" htmlFor={id}>
        Search products
      </label>
      <input
        id={id}
        type="search"
        placeholder="Search for medicines, vitamins, skincare…"
        autoComplete="off"
        value={query}
        onFocus={() => setSuggestionsOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setSuggestionsOpen(true);
        }}
      />
      {query && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setQuery("");
            setPage(0);
            setSuggestionsOpen(false);
          }}
        >
          <X size={18} />
        </button>
      )}
      <button aria-label="Search catalog" type="submit">
        <Search size={21} />
      </button>
      {suggestionsOpen && query.trim() && (
        <div className="search-suggestions">
          <div className="flex items-center justify-between px-4 pb-2 text-xs text-muted-foreground">
            <span>{filtered.length} matching products</span>
            <button
              type="button"
              className="!bg-transparent !p-1 !text-brand"
              aria-label="Close search suggestions"
              onClick={() => setSuggestionsOpen(false)}
            >
              <X size={16} />
            </button>
          </div>
          {filtered.slice(0, 4).map((p) => (
            <button
              type="button"
              className="suggestion"
              key={p.id}
              onClick={() => {
                shop.inspect(p);
                setSuggestionsOpen(false);
              }}
            >
              <span>
                {p.name}
                <small>{p.category}</small>
              </span>
              <strong>{formatNaira(p.price)}</strong>
              {p.originalPrice && (
                <del className="ml-2 text-sm text-slate-500">{formatNaira(p.originalPrice)}</del>
              )}
            </button>
          ))}
          <button type="submit" className="all-search-results">
            {filtered.length ? "View all results" : "View search & filters"}
          </button>
        </div>
      )}
    </form>
  );
  return (
    <div className={`retail-store ${design === "studio" ? "retail-studio" : ""}`}>
      <div className="benefit-strip">
        <div className="retail-container">
          <div className="benefit-strip-track">
            <Link to="/" hash="shop" className="benefit-family-link">
              <Globe2 />
              Buy from abroad, we deliver to your home
            </Link>
            <span>
              <Truck />
              Delivery across Nigeria
            </span>
            <span>
              <ShieldCheck />
              Carefully selected essentials
            </span>
            <a href={whatsapp()} target="_blank" rel="noreferrer" className="benefit-whatsapp-link">
              <HeartHandshake />A caring team, one chat away
            </a>
            <div className="benefit-strip-duplicate" aria-hidden="true" inert>
              <span>
                <Globe2 />
                Buy from abroad, we deliver to your home
              </span>
              <span>
                <Truck />
                Delivery across Nigeria
              </span>
              <span>
                <ShieldCheck />
                Carefully selected essentials
              </span>
              <span>
                <HeartHandshake />A caring team, one chat away
              </span>
            </div>
          </div>
        </div>
      </div>
      <header className="retail-header">
        <div className="retail-container main-header">
          <button
            className="mobile-menu-button"
            aria-label="Open navigation"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={24} />
          </button>
          <a href="#top" className="retail-logo" aria-label="ReliefPoint Pharmacy home">
            <span className="logo-symbol">
              <img src="/reliefpoint-logo.png" alt="" />
            </span>
            <span>
              ReliefPoint<small>Pharmacy &amp; everyday care</small>
            </span>
          </a>
          <div className="desktop-search">{searchForm("desktop-store-search")}</div>
          <div className="header-actions">
            {account.user ? (
              <button
                onClick={() => shop.openPanel("account")}
                className="header-action"
                aria-label="Open account"
              >
                <UserRound />
                <span>
                  <small>
                    {account.user.name ? `Hi, ${account.user.name.split(" ")[0]}` : "Your account"}
                  </small>
                  <strong>My account</strong>
                </span>
              </button>
            ) : (
              <>
                <div className="hidden items-center gap-2 sm:flex">
                  <button
                    onClick={() => shop.openPanel("account")}
                    className="rounded-lg border border-brand/20 px-3 py-2.5 text-sm font-semibold text-brand hover:bg-blue-50"
                  >
                    Sign in
                  </button>
                  <button
                    onClick={() => shop.openPanel("signup")}
                    className="rounded-lg bg-brand px-3 py-2.5 text-sm font-semibold text-white hover:brightness-110"
                  >
                    Sign up
                  </button>
                </div>
                <div className="sm:hidden">
                  <button
                    onClick={() => shop.openPanel("account")}
                    className="header-action"
                    aria-label="Sign in"
                  >
                    <UserRound />
                  </button>
                </div>
              </>
            )}
            <button
              onClick={shop.openWishlist}
              className="header-action wishlist-header"
              aria-label={`Open wishlist, ${shop.wishlist.length} items`}
            >
              <span className="relative">
                <Heart />
                {shop.wishlist.length > 0 && <b className="count-dot">{shop.wishlist.length}</b>}
              </span>
            </button>
            <button
              onClick={shop.openCart}
              className="header-action cart-action"
              aria-label={`Open cart, ${shop.count} items`}
            >
              <span className="relative">
                <ShoppingBag />
                <b className="count-dot" aria-live="polite">
                  {shop.count}
                </b>
              </span>
              <span>
                <small>Your cart</small>
                <strong>
                  {formatNaira(shop.cart.reduce((s, i) => s + i.product.price * i.quantity, 0))}
                </strong>
              </span>
            </button>
          </div>
          <div className="mobile-search">{searchForm("mobile-store-search")}</div>
        </div>
        <div className="retail-nav">
          <div className="retail-container nav-inner">
            <div className="department-control">
              <button
                className="department-toggle"
                aria-expanded={megaOpen}
                onClick={() => setMegaOpen(!megaOpen)}
              >
                <Menu size={19} />
                All products
                <ChevronDown size={16} />
              </button>
              {megaOpen && (
                <>
                  <button
                    className="mega-dismiss"
                    aria-label="Close product menu"
                    onClick={() => setMegaOpen(false)}
                  />
                  <div className="mega-menu">
                    {navigationGroups.map((group) => (
                      <div key={group.title}>
                        <h3>{group.title}</h3>
                        {group.items.map((item) => (
                          <button key={item.label} onClick={() => choose(item.category)}>
                            {item.label}
                          </button>
                        ))}
                      </div>
                    ))}
                    <div className="mega-care">
                      <HeartHandshake className="size-8" />
                      <strong>Not sure where to start?</strong>
                      <p>Our team can help you find what you need.</p>
                      <a href={whatsapp()} target="_blank" rel="noreferrer">
                        Talk to a pharmacist
                      </a>
                    </div>
                  </div>
                </>
              )}
            </div>
            <nav aria-label="Main navigation">
              <button onClick={hotDeals} className="hot-deals">
                <Sparkles size={16} />
                Hot deals
              </button>
              {topNavigation.map((item) => (
                <button key={item.name} onClick={() => choose(item.name)}>
                  {item.label}
                </button>
              ))}
              <button onClick={() => shop.openPanel("prescription")}>
                <Upload size={16} />
                Upload prescription
              </button>
              <HealthServicesDropdown />
              <Link to="/health-tips">Health Tips</Link>
            </nav>
            <button className="track-link" onClick={() => shop.openPanel("tracking")}>
              <PackageSearch size={17} />
              Track order
            </button>
          </div>
        </div>
      </header>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="flex w-[min(340px,90vw)] flex-col gap-0 overflow-y-auto bg-white p-0 [&>button.absolute]:hidden"
        >
          <SheetTitle className="sr-only">Store navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Browse departments and pharmacy services
          </SheetDescription>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <Link to="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5">
              <img src="/reliefpoint-logo.png" alt="" className="h-9 w-[70px] object-contain" />
              <span className="text-base font-bold text-brand">
                ReliefPoint
                <span className="block text-[10px] font-medium text-slate-500">
                  Pharmacy & everyday care
                </span>
              </span>
            </Link>
            <button
              className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
              aria-label="Close menu"
              onClick={() => setMobileOpen(false)}
            >
              <X size={18} />
            </button>
          </div>
          <div className="px-4 py-4">
            {account.user ? (
              <button
                className="flex w-full items-center gap-3 rounded-xl bg-brand px-4 py-3 text-left text-white"
                onClick={() => {
                  setMobileOpen(false);
                  shop.openPanel("account");
                }}
              >
                <span className="rounded-lg bg-white/15 p-2">
                  <UserRound size={18} />
                </span>
                <span className="flex-1 text-sm font-bold">
                  My account
                  <span className="mt-0.5 block text-[11px] font-normal text-blue-100">
                    Orders, profile & saved details
                  </span>
                </span>
                <ChevronRight size={16} />
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  className="rounded-xl bg-brand px-4 py-3 text-sm font-bold text-white"
                  onClick={() => {
                    setMobileOpen(false);
                    shop.openPanel("account");
                  }}
                >
                  Sign in
                </button>
                <button
                  className="rounded-xl border border-brand/20 bg-blue-50 px-4 py-3 text-sm font-bold text-brand"
                  onClick={() => {
                    setMobileOpen(false);
                    shop.openPanel("signup");
                  }}
                >
                  Sign up
                </button>
              </div>
            )}
          </div>
          <nav
            aria-label="Mobile store navigation"
            className="flex-1 border-t border-slate-100 px-4 py-3"
          >
            <div className="divide-y divide-slate-100">
              <HealthServicesDropdown mobile onNavigate={() => setMobileOpen(false)} />
              <Link
                to="/health-tips"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-12 items-center justify-between px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Health tips <ChevronRight size={16} className="text-slate-400" />
              </Link>
              <Link
                to="/contact"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-12 items-center justify-between px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Contact <ChevronRight size={16} className="text-slate-400" />
              </Link>
              <Link
                to="/about"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-12 items-center justify-between px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                About us <ChevronRight size={16} className="text-slate-400" />
              </Link>
              <a
                href={whatsapp()}
                target="_blank"
                rel="noreferrer"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-12 items-center justify-between px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Chat on WhatsApp <ChevronRight size={16} className="text-slate-400" />
              </a>
            </div>
          </nav>
        </SheetContent>
      </Sheet>
      <main id="top">
        {catalogOnly ? (
          <section className="retail-container py-6 sm:py-8" aria-label="Shop navigation">
            <div className="mb-5 flex flex-wrap items-center gap-2 text-sm text-slate-500">
              <Link to="/" className="font-semibold text-brand hover:underline">
                Home
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-slate-700">Shop products</span>
            </div>
            <h1 className="text-2xl font-bold text-brand-ink sm:text-3xl">
              {category === "All" ? "Shop all products" : category}
            </h1>
            <nav
              className="mt-5 flex w-full flex-nowrap gap-2 overflow-x-auto pb-2"
              aria-label="Product categories"
            >
              <button
                type="button"
                aria-pressed={category === "All"}
                className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold ${category === "All" ? "border-brand bg-brand text-white" : "border-slate-200 bg-white text-slate-700 hover:border-brand hover:text-brand"}`}
                onClick={() => choose("All")}
              >
                All products
              </button>
              {shop.categories.map((item) => (
                <button
                  type="button"
                  aria-pressed={category === item}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold ${category === item ? "border-brand bg-brand text-white" : "border-slate-200 bg-white text-slate-700 hover:border-brand hover:text-brand"}`}
                  key={item}
                  onClick={() => choose(item)}
                >
                  {item}
                </button>
              ))}
            </nav>
          </section>
        ) : (
          <section className="retail-container hero-layout" aria-label="Featured collections">
            <HomeHeroBanner
              title={activeSlide.title}
              text={activeSlide.text}
              image={activeSlide.image}
              alt={activeSlide.alt}
              label={activeSlide.label ?? "SHOP RELIEFPOINT"}
              tone={(slide + 1) as 1 | 2 | 3 | 4}
              heading={slide === 0 ? "h1" : "h2"}
              loading={slide === 0 ? "eager" : "lazy"}
              action={
                activeSlide.target === "shop" ? (
                  <Button className="h-12 rounded-lg px-6 font-bold" onClick={() => choose("All")}>
                    {activeSlide.button}
                  </Button>
                ) : activeSlide.target === "pharmacist" ? (
                  <Button asChild className="h-12 rounded-lg px-6 font-bold">
                    <Link to="/services/$service" params={{ service: "talk-to-a-pharmacist" }}>
                      {activeSlide.button}
                    </Link>
                  </Button>
                ) : (
                  <Button asChild className="h-12 rounded-lg px-6 font-bold">
                    <a
                      href={
                        activeSlide.target === "abroad"
                          ? "/buy-from-abroad"
                          : "/request-prescription"
                      }
                    >
                      {activeSlide.button}
                    </a>
                  </Button>
                )
              }
              dots={
                <div className="hero-dots" aria-label="Featured collection">
                  {slides.map((s, i) => (
                    <button
                      aria-label={`Show ${s.button}`}
                      aria-current={slide === i ? "true" : undefined}
                      className={slide === i ? "active" : ""}
                      key={s.button}
                      onClick={() => selectSlide(i)}
                    />
                  ))}
                </div>
              }
              controls={
                <div className="hero-controls">
                  <button
                    aria-label="Previous feature"
                    onClick={() =>
                      selectSlide((current) => (current + slides.length - 1) % slides.length)
                    }
                  >
                    <ChevronLeft size={19} />
                  </button>
                  <button
                    aria-label="Next feature"
                    onClick={() => selectSlide((current) => (current + 1) % slides.length)}
                  >
                    <ChevronRight size={19} />
                  </button>
                </div>
              }
            />
          </section>
        )}
        {!filtering && (
          <section className="shop-category-section" aria-labelledby="shop-category-title">
            <div className="retail-container">
              <div className="shop-category-heading">
                <h2 id="shop-category-title">Shop by category</h2>
                <p>Find what you need from our health and wellness categories.</p>
              </div>
              <div className={`shop-category-grid${categoriesExpanded ? " is-expanded" : ""}`}>
                {shop.categories
                  .slice(0, categoriesExpanded ? undefined : 10)
                  .map((item, index) => (
                    <button
                      type="button"
                      className="shop-category-item"
                      key={item}
                      onClick={() => choose(item)}
                    >
                      <span
                        className={`shop-category-icon shop-category-tone-${index % 3}`}
                        aria-hidden="true"
                      >
                        <CategoryIcon category={item} icon={shop.categoryIcons[item]} />
                      </span>
                      <span>{item}</span>
                    </button>
                  ))}
              </div>
              {(categoriesExpanded || shop.categories.length > 10) && (
                <button
                  type="button"
                  className="shop-category-more shop-category-more--desktop"
                  aria-expanded={categoriesExpanded}
                  onClick={toggleCategories}
                >
                  {categoriesExpanded ? "Show less" : "More categories"}
                  <ChevronDown
                    size={16}
                    className={categoriesExpanded ? "rotate-180" : undefined}
                    aria-hidden="true"
                  />
                </button>
              )}
              {(categoriesExpanded || shop.categories.length > 6) && (
                <button
                  type="button"
                  className="shop-category-more shop-category-more--mobile"
                  aria-expanded={categoriesExpanded}
                  onClick={toggleCategories}
                >
                  {categoriesExpanded ? "Show less" : "More categories"}
                  <ChevronDown
                    size={16}
                    className={categoriesExpanded ? "rotate-180" : undefined}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          </section>
        )}
        <section className="retail-container catalog-section" id="shop">
          <SectionHeading
            eyebrow={filtering ? "BROWSE THE CATALOG" : "RELIEFPOINT PHARMACY"}
            title={
              filtering
                ? dealsOnly
                  ? "Health & wellness deals"
                  : category === "All"
                    ? "Shop all products"
                    : category
                : "Shop products"
            }
            {...(!catalogOnly
              ? { action: filtering ? "Back to featured" : "View all products" }
              : {})}
            onAction={() => {
              if (filtering) reset();
              else if (onOpenCatalog) onOpenCatalog({ category: "All" });
              else setShowAll(true);
            }}
          />
          <div
            className={`grid gap-6 ${availableSubcategories.length ? "lg:grid-cols-[220px_minmax(0,1fr)]" : ""}`}
          >
            {availableSubcategories.length > 0 && (
              <aside className="hidden lg:block" aria-label={`${category} subcategories`}>
                <nav className="sticky top-6 space-y-1 rounded-xl border border-slate-200 bg-white p-3">
                  <button
                    type="button"
                    aria-pressed={!subcategory}
                    className={`w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold ${!subcategory ? "bg-blue-50 text-brand" : "text-slate-700 hover:bg-slate-50"}`}
                    onClick={() => chooseSubcategory("")}
                  >
                    All {category}
                  </button>
                  {availableSubcategories.map((item) => (
                    <button
                      type="button"
                      aria-pressed={subcategory === item}
                      className={`w-full rounded-lg px-3 py-2.5 text-left text-sm ${subcategory === item ? "bg-blue-50 font-semibold text-brand" : "text-slate-700 hover:bg-slate-50"}`}
                      key={item}
                      onClick={() => chooseSubcategory(item)}
                    >
                      {item}
                    </button>
                  ))}
                </nav>
              </aside>
            )}
            <div className="min-w-0">
              {availableSubcategories.length > 0 && (
                <label className="mb-4 block text-sm font-semibold lg:hidden">
                  Subcategory
                  <select
                    className="commerce-input mt-2"
                    value={subcategory}
                    onChange={(event) => chooseSubcategory(event.target.value)}
                  >
                    <option value="">All {category}</option>
                    {availableSubcategories.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
              )}
              <div className="catalog-toolbar">
                <button
                  className="filter-toggle"
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={filtersOpen}
                  onClick={() => setFiltersOpen(!filtersOpen)}
                >
                  <SlidersHorizontal size={16} />
                  Filters
                </button>
              </div>
              <Dialog open={filtersOpen} onOpenChange={setFiltersOpen}>
                <DialogContent className="catalog-filter-dialog max-h-[85dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl p-6 sm:p-7">
                  <DialogTitle className="pr-6 text-xl font-bold">Filter products</DialogTitle>
                  <DialogDescription>Choose a category, price and sort order.</DialogDescription>
                  {filterControls}
                  <Button className="h-11 w-full" onClick={() => setFiltersOpen(false)}>
                    Apply filters
                  </Button>
                </DialogContent>
              </Dialog>
              {filtering && (
                <p role="status" className="my-4 text-sm text-muted-foreground">
                  {filtered.length} {filtered.length === 1 ? "product" : "products"}
                  {query.trim() ? ` matching "${query.trim()}"` : ""}
                </p>
              )}
              {searching && <SectionLoading label="Finding products" compact />}
              {catalogUnavailable && (
                <div className="empty-catalog" role="alert">
                  <h3>Products couldn't load</h3>
                  <p>Please try again. You can keep browsing the rest of the page.</p>
                  <Button className="mt-4" onClick={() => setCatalogRetry((value) => value + 1)}>
                    Try again
                  </Button>
                </div>
              )}
              {!catalogUnavailable && filtered.length ? (
                <div className="retail-product-grid">
                  {filtered.map((p, index) => (
                    <RetailProductCard key={p.id} product={p} imagePriority={index < 5} />
                  ))}
                </div>
              ) : !catalogUnavailable ? (
                <div className="empty-catalog">
                  <Search className="mx-auto size-10 text-brand/30" />
                  <h3>No products found</h3>
                  <p>
                    {query.trim()
                      ? `We couldn't find "${query.trim()}". Ask our pharmacist or send us the prescription and we'll help you find it.`
                      : "Try another search or clear your filters."}
                  </p>
                  {query.trim() && (
                    <div className="mt-5 flex flex-wrap justify-center gap-3">
                      <Button
                        className="h-12 min-h-12 px-5"
                        onClick={() => shop.openPanel("prescription")}
                      >
                        <Upload size={16} />
                        Upload prescription
                      </Button>
                      <a
                        className="inline-flex h-12 min-h-12 items-center justify-center gap-2 rounded-md border border-brand/20 bg-white px-5 text-sm font-bold text-brand transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                        href={whatsapp(
                          `Hello ReliefPoint, I couldn't find ${query.trim()} on your website. Can a pharmacist help me?`,
                        )}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Chat with a pharmacist
                      </a>
                    </div>
                  )}
                  <div className="mt-3 flex justify-center border-t border-slate-100 pt-3">
                    <Button
                      onClick={reset}
                      variant="ghost"
                      className="h-9 px-4 text-sm text-slate-600 underline underline-offset-4 hover:text-brand"
                    >
                      Clear filters
                    </Button>
                  </div>
                </div>
              ) : null}
              {(page > 0 || hasMore) && (
                <nav className="catalog-pagination" aria-label="Product pages">
                  <button
                    type="button"
                    aria-label="Previous product page"
                    disabled={page === 0 || searching}
                    onClick={() => changeProductPage(Math.max(0, page - 1))}
                  >
                    Previous
                  </button>
                  <span aria-current="page">
                    Page {page + 1}
                    {filtered.length > 0 && (
                      <small>
                        {page * 20 + 1}–{page * 20 + filtered.length}
                      </small>
                    )}
                  </span>
                  <button
                    type="button"
                    aria-label="Next product page"
                    disabled={!hasMore || searching}
                    onClick={() => changeProductPage(page + 1)}
                  >
                    Next
                  </button>
                </nav>
              )}
            </div>
          </div>
        </section>
        {!filtering && (
          <>
            <div className="retail-container category-showcase-grid">
              <div className="category-showcase-card">
                <StorefrontPhotoCarousel
                  id="device-photo-rail"
                  label="Medical device pictures"
                  category="Medical Devices"
                  slides={devicePhotoSlides}
                  onChoose={choose}
                />
                <section
                  className="retail-container care-editorial device-feature"
                  aria-labelledby="device-feature-title"
                >
                  <div>
                    <span className="eyebrow">CHECK IN ON YOUR HEALTH</span>
                    <h2 id="device-feature-title">Medical Devices Collections</h2>
                    <p>Browse our collection of medical devices for your vitals</p>
                    <Button className="h-12 px-5" onClick={() => choose("Medical Devices")}>
                      Shop medical devices
                    </Button>
                  </div>
                </section>
              </div>
              <div className="category-showcase-card">
                <StorefrontPhotoCarousel
                  id="health-drinks-photo-rail"
                  label="Health drink pictures"
                  category="Health Drinks"
                  slides={healthDrinkPhotoSlides}
                  onChoose={choose}
                />
                <section
                  className="retail-container health-drinks-feature"
                  aria-labelledby="health-drinks-title"
                >
                  <div>
                    <span className="eyebrow">HEALTH DRINKS</span>
                    <h2 id="health-drinks-title">Health drinks for your daily routine.</h2>
                    <p>Browse our collection of healthy drinks</p>
                    <Button className="h-12 px-5" onClick={() => choose("Health Drinks")}>
                      Shop health drinks
                    </Button>
                  </div>
                </section>
              </div>
              <div className="category-showcase-card">
                <StorefrontPhotoCarousel
                  id="cosmetics-photo-rail"
                  label="Cosmetics pictures"
                  category="Cosmetics"
                  slides={cosmeticsShowcaseSlides}
                  onChoose={choose}
                />
                <section
                  className="retail-container cosmetics-feature"
                  aria-labelledby="cosmetics-feature-title"
                >
                  <div>
                    <span className="eyebrow">COSMETICS & EVERYDAY CARE</span>
                    <h2 id="cosmetics-feature-title">Everyday beauty. A little more care.</h2>
                    <p>Explore familiar skincare brands and find your next everyday favourite.</p>
                    <Button className="h-12 px-5" onClick={() => choose("Cosmetics")}>
                      Shop cosmetics
                    </Button>
                  </div>
                </section>
              </div>
            </div>
            {dealProducts.length > 0 && (
              <section className="retail-container catalog-section" aria-label="Discount deals">
                <SectionHeading
                  eyebrow="LIMITED TIME SAVINGS"
                  title="Discount deals"
                  action="View all deals"
                  onAction={hotDeals}
                />
                <p className="mb-5 max-w-2xl text-sm text-slate-600">
                  Special prices and promotional picks across the shop.
                </p>
                <div className="retail-product-grid">
                  {dealProducts.slice(0, 10).map((product) => (
                    <RetailProductCard key={product.id} product={product} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
        {!filtering && (
          <section className="retail-container storefront-care-cards" aria-label="Pharmacy help">
            <button
              className="hero-service-card prescription-card"
              onClick={() => shop.openPanel("prescription")}
            >
              <span className="service-card-icon">
                <ClipboardPlus />
              </span>
              <span className="text-xs font-bold uppercase tracking-widest">
                REFILLS MADE SIMPLE
              </span>
              <strong>Have a prescription? Let's take care of it.</strong>
              <span className="service-card-link">
                Upload prescription
                <Upload size={15} />
              </span>
            </button>
            <Link
              className="hero-service-card consultation-card"
              to="/services/$service"
              params={{ service: "talk-to-a-pharmacist" }}
            >
              <span className="service-card-icon">
                <Stethoscope />
              </span>
              <span className="text-xs font-bold uppercase tracking-widest">HERE FOR YOU</span>
              <strong>A little advice. A lot of reassurance.</strong>
              <span className="service-card-link">
                Speak to our team
                <HeartHandshake size={15} />
              </span>
            </Link>
          </section>
        )}
        {!catalogOnly && (
          <section className="retail-container services-section" id="services">
            <SectionHeading
              eyebrow="OUR SERVICES"
              title="Services at ReliefPoint Pharmacy"
              action="Explore our services"
              onAction={() => shop.openPanel("service")}
            />
            <div className="service-shortcuts">
              {[
                {
                  Icon: Stethoscope,
                  title: "Speak to a doctor",
                  route: "talk-to-a-doctor",
                },
                {
                  Icon: Pill,
                  title: "Book a pharmacist",
                  route: "talk-to-a-pharmacist",
                },
                { Icon: Globe2, title: "Shop from abroad", href: "/buy-from-abroad" },
                {
                  Icon: Activity,
                  title: "Health checks",
                  route: "health-checks",
                },
                { Icon: FlaskConical, title: "Laboratory request", route: "laboratory-request" },
                {
                  Icon: HeartPulse,
                  title: "Loyalty Points",
                  action: () => shop.openPanel("loyalty"),
                },
                {
                  Icon: Syringe,
                  title: "Vaccination enquiries",
                  route: "vaccination",
                },
                {
                  Icon: Upload,
                  title: "Prescription refill",
                  action: () => shop.openPanel("prescription"),
                },
              ].map(({ Icon, title, action, route, href }) =>
                href ? (
                  <Link key={title} to={href}>
                    <span>
                      <Icon size={24} />
                    </span>
                    <strong>{title}</strong>
                    <small>Find out more</small>
                  </Link>
                ) : route ? (
                  <Link key={title} to="/services/$service" params={{ service: route }}>
                    <span>
                      <Icon size={24} />
                    </span>
                    <strong>{title}</strong>
                    <small>Find out more</small>
                  </Link>
                ) : (
                  <button key={title} onClick={action}>
                    <span>
                      <Icon size={24} />
                    </span>
                    <strong>{title}</strong>
                    <small>Find out more</small>
                  </button>
                ),
              )}
            </div>
          </section>
        )}
        {!filtering && (
          <>
            <section className="retail-container care-editorial">
              <div className="care-editorial-image care-editorial-pharmacist">
                <img
                  src="https://images.pexels.com/photos/13119976/pexels-photo-13119976.jpeg?auto=compress&cs=tinysrgb&w=1600"
                  alt="A pharmacist in a white lab coat organizing medicines in a modern pharmacy"
                  loading="lazy"
                />
              </div>
              <div>
                <h2>Talk to a pharmacist</h2>
                <p>Questions about medicine? We're here to help.</p>
                <a
                  className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-3.5 text-sm font-bold text-white"
                  href={whatsapp(
                    "Hello ReliefPoint, I would like some guidance from your pharmacy team.",
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle size={18} />
                  Chat with a pharmacist
                </a>
              </div>
            </section>
          </>
        )}
        {!catalogOnly && (
          <section className="retail-container faq-section" id="help">
            <div className="faq-heading">
              <h2>Frequently asked questions</h2>
              <p>Answers to common questions about orders, prescriptions and delivery.</p>
            </div>
            <div className="faq-list">
              {[
                {
                  question: "How is my delivery fee calculated?",
                  answer:
                    "Select your delivery area at checkout to see the applicable charge, any free-delivery offer and the estimated delivery time. Contact our team if your area is not listed.",
                },
                {
                  question: "Can I order prescription medicines?",
                  answer:
                    "Select the prescribed items and attach your prescription during checkout. A pharmacist must review your prescription and confirm availability before medicines can be dispensed.",
                },
                {
                  question: "Can I shop for family in Nigeria?",
                  answer:
                    "Yes. Build a basket for your loved one and enter the recipient's delivery details at checkout. Our team can help confirm the items and delivery arrangements.",
                },
                {
                  question: "How do I request a prescription refill?",
                  answer:
                    "Choose Upload prescription and share a clear image of your prescription and contact details. A pharmacist will review your request and get in touch about the next step.",
                },
                {
                  question: "How can I check my order status?",
                  answer:
                    "Use the secure order-tracking link sent after checkout. You can also contact our team with your order reference if you need help.",
                },
                {
                  question: "Which payment options can I use?",
                  answer:
                    "Available payment options are shown during checkout. Follow the checkout instructions and contact us if a payment status does not update.",
                },
                {
                  question: "Can I return or exchange an item?",
                  answer:
                    "Please contact our team before returning an item. We will review your order and explain the options for that product.",
                },
                {
                  question: "Can a pharmacist help me choose a product?",
                  answer:
                    "Yes. Contact our pharmacy team for help choosing everyday health products. For urgent or severe symptoms, seek immediate medical care.",
                },
                {
                  question: "How do I speak with the pharmacy team?",
                  answer:
                    "Use the WhatsApp chat button or call +234 706 589 9908. For a health service enquiry, select your preferred service, location and date and send your request to our team.",
                },
              ].map((faq) => (
                <details key={faq.question}>
                  <summary>
                    {faq.question}
                    <ChevronDown size={17} />
                  </summary>
                  <p>{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>
        )}
        {!catalogOnly && (
          <section className="retail-container contact-strip">
            <HeartHandshake />
            <div>
              <h2>A little more care is just a conversation away.</h2>
              <p>
                Products, prescriptions, delivery or a question on your mind. We're here to help.
              </p>
            </div>
            <a href={whatsapp()} target="_blank" rel="noreferrer">
              Say hello on WhatsApp
            </a>
          </section>
        )}
      </main>
      {!catalogOnly && (
        <>
          <LatestHealthTip />
          <StoreReviews />
          <FreeResources />
          <section
            className="retail-container newsletter-section"
            aria-labelledby="newsletter-title"
          >
            <div className="newsletter-section-card">
              <div className="newsletter-section-copy">
                <div className="newsletter-section-title">
                  <span className="newsletter-section-icon" aria-hidden="true">
                    <Mail size={23} />
                  </span>
                  <h2 id="newsletter-title">ReliefPoint Health & Wellness Newsletter</h2>
                </div>
              </div>
              <div className="newsletter-section-form">
                <NewsletterSignup />
              </div>
            </div>
          </section>
        </>
      )}
      <footer className="retail-footer">
        <div className="retail-container footer-grid">
          <div>
            <a href="#top" className="retail-logo">
              <span className="logo-symbol">
                <img src="/reliefpoint-logo.png" alt="" />
              </span>
              <span>
                ReliefPoint<small>Pharmacy &amp; everyday care</small>
              </span>
            </a>
            <br />
            <a href="tel:+2347065899908" className="font-semibold">
              +234 706 589 9908
            </a>
            <a
              href={whatsapp()}
              target="_blank"
              rel="noreferrer"
              className="mt-3 flex items-center gap-2 text-sm"
            >
              <MessageCircle size={16} />
              Connect on WhatsApp
            </a>
            <SocialLinks settings={shop.settings} />
          </div>
          <div>
            <h3>Shop ReliefPoint</h3>
            {[
              "OTC",
              "Vitamins",
              "Cosmetics",
              "Mother & Child",
              "Medical Devices",
              "Health Drinks",
            ].map((c) => (
              <button key={c} onClick={() => choose(c)}>
                {c === "OTC" ? "Medicines & everyday health" : c}
              </button>
            ))}
          </div>
          <div>
            <h3>Customer care</h3>
            <a href="#help">Delivery & FAQs</a>
            <Link to="/health-tips">Health Tips</Link>
            <Link to="/about">About us</Link>
            <Link to="/contact">Contact us</Link>
            <button onClick={() => shop.openPanel("tracking")}>Track an order</button>
            <button onClick={() => shop.openPanel("account")}>My account</button>
          </div>
          <div className="footer-pharmacy-info">
            <h3>Pharmacy information</h3>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <img
                src={shop.settings.pcn_logo || "/pcn-logo.webp"}
                alt="Pharmacists Council of Nigeria logo"
                className="h-20 w-20 rounded bg-white p-1 object-contain"
                width={80}
                height={80}
                loading="lazy"
              />
              <img
                src={shop.settings.acpn_logo || "/acpn-logo.jpg"}
                alt="Association of Community Pharmacists of Nigeria logo"
                className="h-20 w-20 rounded bg-white p-1 object-contain"
                width={80}
                height={80}
                loading="lazy"
              />
              <img
                src={shop.settings.psn_logo || "/psn-logo.jpg"}
                alt="Pharmaceutical Society of Nigeria logo"
                className="h-20 w-20 rounded bg-white p-1 object-contain"
                width={80}
                height={80}
                loading="lazy"
              />
            </div>
            <p className="text-sm">{shop.settings.founder_name || "Pharm Chisom Onyejegbu"}</p>
            {shop.settings.address && <p className="text-sm">{shop.settings.address}</p>}
            {shop.settings.opening_hours && (
              <p className="text-sm">{shop.settings.opening_hours}</p>
            )}
            <h3 className="footer-services-title">Pharmacy services</h3>
            <button onClick={() => shop.openPanel("prescription")}>Prescription refill</button>
            <button onClick={() => shop.openPanel("service")}>Health services</button>
            <button onClick={() => shop.openPanel("stores")}>Find a location</button>
          </div>
        </div>
        <div className="retail-container footer-bottom">
          <span>(c) {new Date().getFullYear()} ReliefPoint Pharmacy. All rights reserved.</span>
          <span className="inline-flex items-center gap-2">
            <CreditCard size={17} />
            Payments secure by Paystack
          </span>
          <nav className="footer-legal" aria-label="Legal and store policies">
            <Link to="/privacy-policy">Privacy</Link>
            <Link to="/terms-and-conditions">Terms</Link>
            <Link to="/refund-policy">Refunds</Link>
            <Link to="/shipping-policy">Shipping</Link>
            <button type="button" onClick={openCookieSettings}>
              Cookie settings
            </button>
          </nav>
        </div>
      </footer>
      <Dialog
        open={newsletterOpen && !newsletterDone && !newsletterDismissed}
        onOpenChange={(open) => {
          if (!open) dismissNewsletter();
        }}
      >
        <DialogContent className="max-w-md rounded-2xl p-6 sm:p-7">
          <DialogTitle className="text-sm font-bold text-brand">
            ReliefPoint Health & Wellness Newsletter
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-6">
            Sign up for our news and practical health tips.
          </DialogDescription>
          <div className="mt-5">
            <NewsletterSignup compact onSubscribed={() => setNewsletterDone(true)} />
          </div>
          <button
            type="button"
            className="mt-4 w-full py-2 text-sm font-semibold text-slate-600 underline"
            onClick={dismissNewsletter}
          >
            No thanks
          </button>
        </DialogContent>
      </Dialog>
      <a
        className="whatsapp-float"
        href={whatsapp()}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat with ReliefPoint on WhatsApp"
      >
        <MessageCircle size={23} />
        <span>How can we help?</span>
      </a>
      <nav className="retail-mobile-bottom" aria-label="Mobile quick navigation">
        {catalogOnly ? (
          <Link to="/">
            <HeartPulse size={19} />
            Home
          </Link>
        ) : (
          <a href="#top">
            <HeartPulse size={19} />
            Home
          </a>
        )}
        <button onClick={() => choose("All")}>
          <Search size={19} />
          Shop
        </button>
        <button onClick={() => shop.openPanel("prescription")}>
          <Upload size={19} />
          Prescription
        </button>
        <button onClick={shop.openWishlist}>
          <Heart size={19} />
          Wishlist
        </button>
        <button onClick={shop.openCart}>
          <ShoppingBag size={19} />
          Cart ({shop.count})
        </button>
      </nav>
    </div>
  );
}
function SectionHeading({
  eyebrow,
  title,
  action,
  onAction,
}: {
  eyebrow: string;
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="retail-section-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
      </div>
      {action && <button onClick={onAction}>{action}</button>}
    </div>
  );
}
function StorefrontPhotoCarousel({
  id,
  label,
  category,
  slides,
  onChoose,
}: {
  id: string;
  label: string;
  category: string;
  slides: { name: string; image: string }[];
  onChoose: (category: string) => void;
}) {
  const scroll = (direction: -1 | 1) => {
    const rail = document.getElementById(id);
    if (!rail || slides.length === 0) return;
    const width = rail.clientWidth || 300;
    const current = Math.round(rail.scrollLeft / width);
    const next = (current + direction + slides.length) % slides.length;
    rail.scrollTo({ left: next * width, behavior: "smooth" });
  };
  useEffect(() => {
    if (slides.length < 2) return;
    const timer = window.setInterval(() => {
      const rail = document.getElementById(id);
      if (!rail) return;
      const width = rail.clientWidth || 300;
      const current = Math.round(rail.scrollLeft / width);
      const next = (current + 1) % slides.length;
      rail.scrollTo({ left: next * width, behavior: "smooth" });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [id, slides.length]);
  return (
    <section className="retail-container storefront-photo-carousel" aria-label={label}>
      <div className="storefront-photo-controls">
        <button
          type="button"
          aria-label={`Previous ${category.toLowerCase()} picture`}
          onClick={() => scroll(-1)}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          aria-label={`Next ${category.toLowerCase()} picture`}
          onClick={() => scroll(1)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div
        className="storefront-photo-rail"
        id={id}
        role="group"
        aria-roledescription="carousel"
        aria-label={label}
      >
        {slides.map((slide, index) => (
          <button
            className="storefront-photo-slide"
            key={slide.name}
            type="button"
            aria-label={`Picture ${index + 1} of ${slides.length}: ${slide.name}. Shop ${category.toLowerCase()}.`}
            onClick={() => onChoose(category)}
          >
            <img src={slide.image} alt={slide.name} loading="lazy" />
          </button>
        ))}
      </div>
    </section>
  );
}
const devicePhotoSlides = [
  {
    name: "Omron Bronze blood pressure monitor",
    image:
      "https://omronhealthcare.com/images/fit%3Dcrop-50-50%2Cfm%3Djpg%2Ch%3D1600%2Cw%3D1600/products/bp5150-hero-1200x1200.jpg?signature=d635e66c24e1e23236098026fb7fbd725001bec521f4da675212190947d181db",
  },
  {
    name: "Omron 3 Series blood pressure monitor",
    image:
      "https://omronhealthcare.com/images/fit%3Dcrop-50-50%2Cfm%3Djpg%2Ch%3D1600%2Cw%3D1600/products/bp7150-hero-badge-2000x2000_v2.jpg?signature=9d8547cfbec6044c9e96a8ba0353caad4daa82748f513b29f473229f0e9f45e0",
  },
  {
    name: "On Call glucose monitor",
    image: "https://www.uroody.com/cdn/shop/files/104425-18433450_result.jpg?v=1770048648",
  },
  {
    name: "Accu-Chek glucose monitor",
    image:
      "https://eshop.accu-chek.com/dw/image/v2/BLDJ_PRD/on/demandware.static/-/Sites-roche-master-catalog/default/dwea3bc03f/products/08133131006_Product_BG.png",
  },
  {
    name: "Finetest glucose monitor",
    image: "https://www.osanghc.com/files/product/2025/06/4b58276d-d2a2-433a-ae3c-15307e9acd28.jpg",
  },
];
const healthDrinkPhotoSlides = [
  {
    name: "Wellman vitamin drink",
    image: "https://www.vitabioticsnigeria.com/wp-content/uploads/2025/05/Pack-Images-48.png",
  },
  {
    name: "Daravit health drink",
    image:
      "https://www.daravit.com/wp-content/uploads/2021/12/Daravit_Health_Drink_Can-removebg-preview.png",
  },
  {
    name: "Ensure Original nutrition drink",
    image:
      "https://www.ensure.com/content/dam/an/ensure-com/nutrition-products/product-comparsion/ensure-original-updated.jpg",
  },
  {
    name: "Ensure Plus nutrition drink",
    image:
      "https://www.ensure.com/content/dam/an/ensure-com/nutrition-products/product-comparsion/25-0806101-img-ensure-plus-product-comparison%402x.png",
  },
  {
    name: "Ensure Complete nutrition drink",
    image:
      "https://www.ensure.com/content/dam/an/ensure-com/nutrition-products/product-comparsion/ENS_24-0001980_img-ensure-complete-product-comparison.jpg",
  },
];
const cosmeticsShowcaseSlides = [
  {
    name: "CeraVe Moisturizing Cream",
    image: "https://media.ulta.com/i/ulta/2541604?fmt=auto&h=800&w=800",
  },
  {
    name: "Sebamed Clear Face Care Gel",
    image:
      "https://www.sebamed.co.uk/cdn/shop/files/Sebamed-Clear-Face-Care-Gel-50ml_1200x.jpg?v=1782890843",
  },
  {
    name: "Neutrogena Hydro Boost Water Gel",
    image:
      "https://images.ctfassets.net/hziwb47cmkp3/66zVrHkxMIr4oKqBJvpAVn/32b16cc3af870088fe8a7ac12d681ea6/Neutrogena__Hydro_Boost_Hyaluronic_Acid_Moisturizer_SPF_50.JPEG",
  },
];
function RetailProductCard({
  product: p,
  imagePriority = false,
}: {
  product: Product;
  imagePriority?: boolean;
}) {
  const shop = useCommerce();
  const saved = shop.wishlist.includes(p.id);
  const shareProduct = async () => {
    const url = new URL(`/products/${p.slug ?? slugify(p.name)}`, window.location.origin).href;
    const shareData = { title: p.name, text: `${p.name} at ReliefPoint Pharmacy`, url };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          toast.error("Could not share this product. Please try again.");
        }
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Product link copied.");
    } catch {
      toast.error("Could not copy the product link. Please open the product and copy its address.");
    }
  };
  return (
    <article className="retail-product-card">
      <div className="product-image-area">
        <button
          className="product-image-button"
          onClick={() => shop.inspect(p)}
          aria-label={`View ${p.name}`}
        >
          <ProductVisual product={p} priority={imagePriority} />
        </button>
        {p.prescription ? (
          <span className="product-badge rx-badge">Rx required</span>
        ) : p.deal ? (
          <span className="product-badge">Wellness pick</span>
        ) : null}
        <button
          className={`save-product ${saved ? "saved" : ""}`}
          onClick={() => shop.toggleWishlist(p.id)}
          aria-label={`${saved ? "Unsave" : "Save"} ${p.name}`}
          aria-pressed={saved}
        >
          <Heart size={17} fill={saved ? "currentColor" : "none"} />
        </button>
        <button
          className="share-product"
          onClick={() => void shareProduct()}
          aria-label={`Share ${p.name}`}
          title="Share product"
        >
          <Share2 size={16} />
        </button>
      </div>
      <div className="product-card-content">
        <p>{p.category}</p>
        <h3>
          <button onClick={() => shop.inspect(p)}>{p.name}</button>
        </h3>
        <span className="product-detail">{p.detail.split(" · ")[0]}</span>
        <strong className="product-price">{formatNaira(p.price)}</strong>
        {p.originalPrice && (
          <del className="text-sm text-slate-500">{formatNaira(p.originalPrice)}</del>
        )}
        {p.inStock ? (
          <ProductPurchase product={p} onAdd={shop.add} />
        ) : (
          <a
            className="product-add-button unavailable"
            href={whatsapp(`Hello ReliefPoint, please let me know when ${p.name} is available.`)}
            target="_blank"
            rel="noreferrer"
          >
            Notify me
          </a>
        )}
      </div>
    </article>
  );
}
