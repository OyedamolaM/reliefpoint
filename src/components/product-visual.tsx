import { Activity, HeartPulse, Plus } from "lucide-react";
import { useState } from "react";
import type { Product } from "@/lib/commerce";

/** Brand-neutral illustrations until approved product packshots are available. */
export function ProductVisual({
  product,
  compact = false,
  priority = false,
}: {
  product: Product;
  compact?: boolean;
  priority?: boolean;
}) {
  const [unavailableImage, setUnavailableImage] = useState<string | null>(null);
  const hasResponsiveVariants = /-(?:small|medium|large)\.webp(?=[?#]|$)/.test(product.image);
  const imageVariant = (size: "small" | "medium" | "large") =>
    product.image.replace(/-(?:small|medium|large)\.webp(?=[?#]|$)/, `-${size}.webp`);
  if (product.live && unavailableImage !== product.image)
    return (
      <img
        src={product.image}
        srcSet={
          hasResponsiveVariants
            ? `${imageVariant("small")} 320w, ${imageVariant("medium")} 800w, ${imageVariant("large")} 1400w`
            : undefined
        }
        sizes={compact ? "96px" : "(max-width: 640px) 45vw, 280px"}
        alt={product.imageAlt ?? product.name}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        width={compact ? 160 : 320}
        height={compact ? 160 : 320}
        className={`aspect-square w-full rounded-xl bg-white object-contain ${compact ? "max-h-24" : "max-h-72"}`}
        onError={() => setUnavailableImage(product.image)}
      />
    );
  const device = product.category === "Medical Devices";
  const bottle = ["Vitamins", "Cosmetics", "Skincare", "Personal Care", "Mother & Child"].includes(
    product.category,
  );
  const blue = product.name.includes("CeraVe");
  return (
    <div
      className={`product-visual ${compact ? "compact" : ""}`}
      role="img"
      aria-label={`${product.name} product image`}
    >
      <div className="product-ground" />
      {device ? (
        <div className="device-pack">
          <span className="device-brand">HOME HEALTH</span>
          <div className="device-screen">
            <span>
              120<span className="text-xs"> SYS</span>
            </span>
            <span>
              80<span className="text-xs"> DIA</span>
            </span>
            <HeartPulse size={16} />
          </div>
          <span className="device-button" />
        </div>
      ) : (
        <div
          className={`product-pack ${bottle ? "bottle-pack" : "carton-pack"} ${blue ? "blue-pack" : ""}`}
        >
          {bottle && <div className="bottle-cap" />}
          <div className="pack-label">
            <span className="pack-category">
              {product.category === "Vitamins"
                ? "DAILY WELLNESS"
                : product.category === "Cosmetics" || product.category === "Skincare"
                  ? "SKIN ESSENTIALS"
                  : "EVERYDAY CARE"}
            </span>
            <Plus size={18} strokeWidth={3} />
            <span className="pack-name">{product.name.replace(/\s(?:\d|Daily Care).*/, "")}</span>
            <span className="pack-detail">{product.detail.split("·")[0]}</span>
            <span className="pack-stripe" />
          </div>
        </div>
      )}
      {device && <Activity className="device-accessory" size={46} />}
    </div>
  );
}
