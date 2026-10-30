import type { MetadataRoute } from "next";

// Situs privat keluarga: jangan diindeks mesin pencari sama sekali.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
