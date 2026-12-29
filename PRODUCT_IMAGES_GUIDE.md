# Product Images Guide

This guide explains how to replace the placeholder SVG images with real product photos for your gaming hardware e-commerce website.

## Current Image Structure

The website currently uses SVG placeholder images located in:
- `public/images/products/[SKU]/01-main.svg`
- `public/images/products/[SKU]/02-front.svg`
- `public/images/products/[SKU]/03-side.svg`
- `public/images/products/[SKU]/04-detail.svg`

The image paths are managed in `public/images/products/manifest.json`.

## Adding Real Product Images

### Step 1: Prepare Your Images

For each product SKU, you'll need high-quality product photos. Recommended specifications:

- **Format**: JPG, PNG, or WebP
- **Resolution**: Minimum 800x800px for thumbnails, 1200x1200px or higher for detail views
- **File size**: Keep under 500KB per image for optimal loading
- **Background**: White or transparent background works best
- **Views needed** (optional but recommended):
  - Main/hero shot (front view)
  - Front view
  - Side/angle view
  - Detail/close-up shot

### Step 2: Organize Images by SKU

Create folders for each product SKU in `public/images/products/`:

```
public/images/products/
├── CPU-001/
│   ├── 01-main.jpg
│   ├── 02-front.jpg
│   ├── 03-side.jpg
│   └── 04-detail.jpg
├── GPU-001/
│   ├── 01-main.jpg
│   ├── 02-front.jpg
│   ├── 03-side.jpg
│   └── 04-detail.jpg
└── ...
```

### Step 3: Update the Manifest

Edit `public/images/products/manifest.json` to point to your new image files. Replace the `.svg` extensions with your actual file extensions (`.jpg`, `.png`, or `.webp`).

**Example:**

```json
{
  "CPU-001": [
    "/images/products/CPU-001/01-main.jpg",
    "/images/products/CPU-001/02-front.jpg",
    "/images/products/CPU-001/03-side.jpg",
    "/images/products/CPU-001/04-detail.jpg"
  ],
  "GPU-001": [
    "/images/products/GPU-001/01-main.webp",
    "/images/products/GPU-001/02-front.webp",
    "/images/products/GPU-001/03-side.webp",
    "/images/products/GPU-001/04-detail.webp"
  ]
}
```

### Step 4: Run the Image Attachment Script

After updating the manifest, run the following command to attach the images to your database:

```bash
npm run catalogue:images
```

This script will:
1. Read the manifest file
2. Update the database with the correct image paths
3. Ensure all products have their images properly linked

## Image Best Practices

### File Naming
- Use consistent naming: `01-main`, `02-front`, `03-side`, `04-detail`
- Use lowercase extensions: `.jpg`, `.png`, `.webp`
- Avoid spaces in filenames (use hyphens if needed)

### Image Quality
- Use product photos from manufacturer websites or authorized distributors
- Ensure images are well-lit and show the product clearly
- Include multiple angles for better customer understanding
- For gaming hardware, show RGB lighting effects if applicable

### Performance Optimization
- Use WebP format for better compression (supported by modern browsers)
- Compress images using tools like TinyPNG or ImageOptim
- Consider responsive images if you have very high-resolution photos
- Lazy loading is already implemented in the website

## Alternative: Use External Image URLs

If you prefer to host images elsewhere (CDN, manufacturer URLs), you can update the manifest with full URLs:

```json
{
  "CPU-001": [
    "https://example.com/images/cpu-001-main.jpg",
    "https://example.com/images/cpu-001-front.jpg",
    "https://example.com/images/cpu-001-side.jpg",
    "https://example.com/images/cpu-001-detail.jpg"
  ]
}
```

## Category Images

Category hero images are located in `public/images/cat/`. To replace these:

1. Place your category images in `public/images/cat/`
2. Name them according to the category slug (e.g., `processors.svg`, `graphics-cards.svg`)
3. The system will automatically use these images for category pages

## Testing Your Changes

After updating images:

1. Clear your browser cache or use incognito mode
2. Navigate to product pages to verify images load correctly
3. Check the image gallery zoom functionality
4. Test on mobile devices for responsive behavior
5. Verify image alt text is appropriate for accessibility

## Troubleshooting

### Images not appearing
- Check that file paths in `manifest.json` match actual file locations
- Verify file permissions on the `public/images/` directory
- Check browser console for 404 errors

### Images loading slowly
- Compress your images further
- Consider using a CDN for image hosting
- Implement image lazy loading (already included in the website)

### Database not updated
- Ensure you ran `npm run catalogue:images` after updating the manifest
- Check that your database connection is working
- Verify the script has proper permissions

## Animations Added

The website now includes the following animations:

1. **Card Entrance Animation**: Product cards fade in with a subtle scale effect when the page loads
2. **Staggered Animation**: Cards appear one after another with a 50ms delay for a smooth cascade effect
3. **Image Zoom on Hover**: Product images zoom in smoothly when hovered
4. **Badge Pop Animation**: Badges (discount, condition, etc) animate in with a pop effect
5. **Gallery Transitions**: Image gallery thumbnails have smooth transitions when switching images
6. **Enhanced Gallery Zoom**: Product detail gallery has improved zoom (2x) with smooth transitions

All animations respect `prefers-reduced-motion` for accessibility.

## Need Help?

If you encounter issues or need assistance with image optimization, consider:
- Using image compression tools like TinyPNG, ImageOptim, or Squoosh
- Consulting manufacturer's media kits for official product photos
- Hiring a product photographer for custom shots
