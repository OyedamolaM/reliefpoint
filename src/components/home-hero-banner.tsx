import type { ReactNode } from "react";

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
  return (
    <div className={`hero-banner hero-slide-${tone}`}>
      <img
        src={image}
        alt={alt}
        loading={loading}
        fetchPriority={loading === "eager" ? "high" : "low"}
        decoding="async"
      />
      <div className="hero-shade" />
      <div className="hero-copy">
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
