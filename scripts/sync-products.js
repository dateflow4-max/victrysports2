import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const productsPath = path.join(rootDir, "data", "products.json");
const sitemapPath = path.join(rootDir, "public", "sitemap.xml");
const robotsPath = path.join(rootDir, "public", "robots.txt");
const llmsPath = path.join(rootDir, "public", "llms.txt");

const SITE_URL = process.env.SITE_URL || "https://victorysports.netlify.app";

if (!fs.existsSync(productsPath)) {
	console.error(`Error: ${productsPath} does not exist.`);
	process.exit(1);
}

const raw = fs.readFileSync(productsPath, "utf-8");
let products = [];
try {
	products = JSON.parse(raw);
} catch (e) {
	console.error("Error parsing /data/products.json:", e);
	process.exit(1);
}

const validProducts = [];
const issues = [];

for (const p of products) {
	const errors = [];
	if (!p.title) errors.push("Missing title");
	if (!p.category) errors.push("Missing category");
	if (typeof p.price !== "number" || p.price <= 0) errors.push("Invalid price");
	if (typeof p.available !== "boolean") errors.push("Missing availability boolean");
	if (!p.photos || p.photos.length === 0) errors.push("Missing product photo");
	if (p.category !== "gear" && !p.size) errors.push("Apparel missing size");

	if (errors.length > 0) {
		issues.push({ slug: p.slug || "unknown", errors });
	} else {
		validProducts.push(p);
	}
}

if (issues.length > 0) {
	console.warn(`[sync-products] Found ${issues.length} product(s) with issues:`);
	for (const issue of issues) {
		console.warn(`  - ${issue.slug}: ${issue.errors.join(", ")}`);
	}
}

// 1. Generate /public/robots.txt
const robotsContent = `User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;
fs.writeFileSync(robotsPath, robotsContent.trim() + "\n");
console.log(`[sync-products] Wrote ${robotsPath}`);

// 2. Generate /public/sitemap.xml
const categories = ["all", "jersey", "outerwear", "shirt", "pants", "footwear", "gear"];
const staticRoutes = [
	"",
	"/collections/all",
	"/footwear",
	"/gallery",
	"/customize",
	"/wishlist",
	"/pages/about-us",
	"/pages/contact",
	"/track",
	"/policies/refund-policy",
	"/policies/shipping-policy",
	"/policies/terms-of-service",
	"/policies/privacy-policy",
];

const categoryRoutes = categories.map((c) => `/collections/${c}`);
const productRoutes = validProducts.map((p) => `/piece/${p.slug}`);

const allUrls = [...staticRoutes, ...categoryRoutes, ...productRoutes];

const sitemapContent = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls
	.map(
		(url) => `  <url>
    <loc>${SITE_URL}${url}</loc>
    <changefreq>weekly</changefreq>
    <priority>${url === "" ? "1.0" : url.startsWith("/piece/") ? "0.8" : "0.7"}</priority>
  </url>`,
	)
	.join("\n")}
</urlset>
`;
fs.writeFileSync(sitemapPath, sitemapContent.trim() + "\n");
console.log(`[sync-products] Wrote ${sitemapPath}`);

// 3. Generate /public/llms.txt
const llmsContent = `# Victory Sports Hub UG
> Locked in to bring you nothing but the BEST jerseys and boots. We don't compromise on quality.

## Store Information
- Name: Victory Sports Hub UG
- Location: Arua Park Plaza, Shop A2-144, Ben Kiwanuka Street, Kampala, Uganda
- Phone / WhatsApp: +256 744 899208 (WhatsApp: 256744899208)
- Support Email: dateflow2.0@gmail.com
- Hours: Monday - Saturday: 8:00 AM - 8:00 PM (Closed Sundays)
- Google Maps: https://maps.google.com/?q=Arua+Park+Plaza+Kampala

## What We Offer
- Football & Soccer Jerseys: Authentic match jerseys, archival vintage kits, and club polo shirts.
- In-House Jersey Customization: Front and back heat pressing for player names, squad numbers, custom sponsors, and team badges.
- Full Team / Club Squad Kits: Custom roster jersey packages with individual sizing.
- Custom Footwear Studio: Match cleats, court trainers, metallic lace dubraes, and engraved lace jewelry plates.
- Gear & Equipment: Match-day FIFA spec footballs, forged carbon-fiber shin guards, and grip socks.

## Ordering, Delivery & Returns
- Delivery: Kampala metropolitan driver GPS delivery dispatched directly to buyer's Google Maps pin.
- Store Pickup: Free in-person pickup at Arua Park Plaza, Shop A2-144, Kampala.
- Shipping Time: Orders process in 1–2 business days; delivery takes 3–5 business days. Same-day Kampala rider delivery available.
- Returns: 14-day return guarantee if an item differs from its description in size, measurements, or condition.
- Payment Methods: MTN Mobile Money (MoMo), Airtel Money, M-Pesa, Cash on Pickup, Card (Visa/Mastercard).

## Available Products
${validProducts
	.map(
		(p) =>
			`- ${p.title} (${p.category}): UGX ${p.price.toLocaleString("en-US")} | Size: ${p.size} | Status: ${p.available ? "Available" : "Sold Out"} | Link: ${SITE_URL}/piece/${p.slug}`,
	)
	.join("\n")}
`;
fs.writeFileSync(llmsPath, llmsContent.trim() + "\n");
// 4. Generate /public/store-schema.json & /public/products-schema.json
const storeSchema = {
	"@context": "https://schema.org",
	"@type": "SportingGoodsStore",
	"name": "Victory Sports Hub UG",
	"image": `${SITE_URL}/brand/logo.png`,
	"telephone": "+256 744 899208",
	"email": "dateflow2.0@gmail.com",
	"url": SITE_URL,
	"priceRange": "UGX 60000 - 350000",
	"address": {
		"@type": "PostalAddress",
		"streetAddress": "Shop A2-144, Arua Park Plaza, Ben Kiwanuka Street",
		"addressLocality": "Kampala",
		"addressRegion": "Central Region",
		"addressCountry": "UG",
	},
	"geo": {
		"@type": "GeoCoordinates",
		"latitude": 0.31628,
		"longitude": 32.58219,
	},
	"openingHoursSpecification": [
		{
			"@type": "OpeningHoursSpecification",
			"dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
			"opens": "08:00",
			"closes": "20:00",
		},
	],
	"areaServed": ["Kampala", "Wakiso", "Entebbe", "Mukono", "Uganda"],
	"paymentAccepted": "Cash, Mobile Money (MTN, Airtel), Visa, Mastercard",
};

const productsSchema = {
	"@context": "https://schema.org",
	"@graph": validProducts.map((p) => ({
		"@type": "Product",
		"name": p.title,
		"image": p.photos?.[0] ? `${SITE_URL}${p.photos[0]}` : undefined,
		"description": p.description || p.title,
		"sku": p.slug,
		"category": p.category,
		"offers": {
			"@type": "Offer",
			"price": p.price,
			"priceCurrency": "UGX",
			"availability": p.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
			"url": `${SITE_URL}/piece/${p.slug}`,
			"seller": {
				"@type": "Organization",
				"name": "Victory Sports Hub UG",
			},
		},
	})),
};

const storeSchemaPath = path.join(rootDir, "public", "store-schema.json");
const productsSchemaPath = path.join(rootDir, "public", "products-schema.json");
fs.writeFileSync(storeSchemaPath, JSON.stringify(storeSchema, null, 2) + "\n");
fs.writeFileSync(productsSchemaPath, JSON.stringify(productsSchema, null, 2) + "\n");
console.log(`[sync-products] Wrote ${storeSchemaPath} & ${productsSchemaPath}`);

console.log(`[sync-products] Successfully verified ${validProducts.length} products.`);
