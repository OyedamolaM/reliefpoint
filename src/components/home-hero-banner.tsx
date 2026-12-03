import { useEffect, useState, type ReactNode } from "react";

type BannerImage = { src: string; alt: string };

type HomeHeroBannerProps = {
  title: string;
  text: string;
  image: string;
  alt: string;
  label: string;
  tone: 1 | 2 | 3 | 4;
  heading?: "h1" | "h2";
  action: ReactNode;
  dots?: ReactNode;
  controls?: ReactNode;
  loading?: "eager" | "lazy";
};

export function HomeHeroBanner({
  title,
  text,
  image,
  alt,
  label,
  tone,
  heading: Heading = "h1",
  action,
  dots,
  controls,
  loading = "eager",
}: HomeHeroBannerProps) {
  const [currentImage, setCurrentImage] = useState<BannerImage>({ src: image, alt });
  const [nextImage, setNextImage] = useState<BannerImage | null>(null);
  const [showNextImage, setShowNextImage] = useState(false);

  useEffect(() => {
    if (currentImage.src === image) return;

    setNextImage(null);
    setShowNextImage(false);
    let cancelled = false;
    let frame = 0;
    let finishTimer: number | undefined;
    const next = { src: image, alt };
    const preload = new window.Image();

    preload.onload = async () => {
      try {
        await preload.decode?.();
      } catch {
        // The loaded image can still be displayed if decoding is unsupported.
      }
      if (cancelled) return;
      setNextImage(next);
      frame = window.requestAnimationFrame(() => {
        if (cancelled) return;
        setShowNextImage(true);
        finishTimer = window.setTimeout(() => {
          if (cancelled) return;
          setCurrentImage(next);
          setNextImage(null);
          setShowNextImage(false);
        }, 560);
      });
    };
    preload.src = image;

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      if (finishTimer !== undefined) window.clearTimeout(finishTimer);
      preload.onload = null;
    };
  }, [alt, currentImage.src, image]);

  return (
    <div className={`hero-banner hero-slide-${tone}`}>
      <img
        className="hero-image-current"
        src={currentImage.src}
        alt={currentImage.alt}
        loading={loading}
        fetchPriority={loading === "eager" ? "high" : "low"}
        decoding="async"
      />
      {nextImage && (
        <img
          className="hero-image-next"
          src={nextImage.src}
          alt=""
          aria-hidden="true"
          decoding="async"
          data-visible={showNextImage || undefined}
        />
      )}
      <div className="hero-shade" />
      <div key={image} className="hero-copy">
        <span className="hero-kicker">
          <span />
          {label}
        </span>
        <Heading>
          {title.split("\n").map((line, index) => (
            <span key={`${line}-${index}`} className={index === 1 ? "text-lime" : ""}>
              {line}
            </span>
          ))}
        </Heading>
        <p>{text}</p>
        {action}
        {dots}
      </div>
      {controls}
    </div>
  );
}
