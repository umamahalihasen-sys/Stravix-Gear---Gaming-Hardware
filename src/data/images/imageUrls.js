/**
 * Optional image URL overrides.
 * Product and category images remain in the existing database fields:
 * product_images.image_url and categories.image_url. Do not duplicate those records here.
 * Add direct remote banner URLs when they are provided.
 */
export const imageUrls = {
  // Product URLs are managed in the existing product_images.image_url database field.
  products: {},
  // Category URLs are managed in the existing categories.image_url database field.
  categories: {},
  banners: {
    // Paste a direct remote image URL here when one is available.
    hero: "",
  },
  fallbacks: {
    hero: "/images/hero.jpg",
  },
};
