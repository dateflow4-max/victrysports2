# Victory Sports Hub UG — Store Facts & Source Inventory

## 1. Store Identity & Contact Details
- **Store Name**: Victory Sports Hub UG
  - *Source*: `/src/custom/store-profile.ts` (line 29), `/src/blueprint/brand.ts` (line 22)
- **Tagline**: "Locked in to bring you nothing but the BEST jerseys and boots. We don't compromise on quality."
  - *Source*: `/src/custom/store-profile.ts` (line 30)
- **Physical Address**: Arua Park Plaza, BEN KIWANUKA STREET, Shop A2-144, Kampala, Uganda
  - *Source*: `/src/custom/store-profile.ts` (line 35)
  - *Note on video asset filename*: Asset filename references `Shop A2-178` (`/assets/aistudio/Victory_Sports_Hub_Arua_Park_Plaza__Shop_A2-178__Kampala_953ecba8.mp4`). Active code configuration sets `Shop A2-144`.
- **Branches**: 1 main retail shop at Arua Park Plaza, Kampala. (No additional branches confirmed in codebase).
- **Phone Number**: `0744 899208`
  - *Source*: `/src/custom/store-profile.ts` (line 37)
- **WhatsApp**: `+256 744 899208` (raw dialer `256744899208`)
  - *Source*: `/src/custom/store-profile.ts` (lines 38–39)
- **Support Email**: `dateflow2.0@gmail.com`
  - *Source*: User prompt & `/src/lib/firebase.ts` (line 13). (Placeholder `support@example.com` in `/src/blueprint/brand.ts` line 26).
- **Opening Hours**: Open 8:00 AM – 8:00 PM (Monday – Saturday). Closed Sundays [UNVERIFIED - Sunday hours not stated].
  - *Source*: `/src/custom/store-profile.ts` (line 36)
- **Google Maps Pin**: `https://maps.google.com/?q=Arua+Park+Plaza+Kampala`
  - *Source*: `/src/custom/store-profile.ts` (line 40)
- **Google Reviews Link**: `https://www.google.com/maps/search/?api=1&query=Victory+Sports+Hub+UG+Arua+Park+Plaza+Kampala`
  - *Source*: `/src/custom/store-profile.ts` (line 41)

---

## 2. Product Categories
*Source*: `/src/shop/categories.ts` (lines 9–17)
1. **All** (`all`): All products
2. **Jerseys** (`jersey`): Authentic & retro football/soccer match kits
3. **Outerwear** (`outerwear`): Track jackets, satin coats & varsity windbreakers
4. **Shirts** (`shirt`): Vintage tees & knit mohair cardigans
5. **Pants** (`pants`): Track pants, double-knee workwear & match shorts
6. **Footwear** (`footwear`): Football boots, sneakers & custom lace jewelry
7. **Gear** (`gear`): Match footballs & carbon shin guards

---

## 3. Product Catalog (Source of Truth)
*Source*: `/src/shop/dev-catalog.ts` (lines 49–62)

| Slug | Title | Category | Size | Measurements | Price (UGX) | Status | Front Image | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `racing-stripe-football-jersey` | Portugal Ronaldo #7 Polo Jersey | jersey | L | Pit: 23", Len: 28" | 145,000 | Available | `/catalog/racing-stripe-football-jersey-front.webp` | Cream textured knit, Portugal crest, arched Ronaldo 7 |
| `pro-match-football` | Victory Pro Match Football | gear | Size 5 | FIFA Spec | 120,000 | Available | `/gear/match-ball-pro.jpg` | Thermo-bonded 12-panel PU skin, air-lock bladder |
| `pro-carbon-shin-guards` | Aero Carbon Shin Guards | gear | Adult M | Pro Armor | 65,000 | Available | `/gear/shin-guards-pro.jpg` | Forged carbon outer shell, EVA cushioning, sleeves |
| `ravenhawks-satin-jacket` | Ravenhawks Satin Jacket | outerwear | XL | Pit: 26", Len: 27" | 165,000 | Available | `/catalog/ravenhawks-satin-jacket-front.webp` | Quilted satin with chain-stitch chest script |
| `glass-coyote-tour-tee` | Glass Coyote Tour Tee | shirt | L | Pit: 22", Len: 28" | 95,000 | Sold Out | `/catalog/glass-coyote-tour-tee-front.webp` | Single-stitch charcoal cotton, boxy fit |
| `faded-duck-work-jacket` | Faded Duck Work Jacket | outerwear | L | Pit: 25", Len: 25" | 195,000 | Available | `/catalog/faded-duck-work-jacket-front.webp` | Sun-faded duck canvas, blanket lining, corduroy collar |
| `forest-track-jacket` | Forest Track Jacket | outerwear | M | Pit: 23", Len: 26" | 115,000 | Available | `/catalog/forest-track-jacket-front.webp` | Shiny nylon with cream yokes & sleeve stripes |
| `brown-leather-bomber` | Brown Leather Bomber | outerwear | L | Pit: 24", Len: 25" | 280,000 | Available | `/catalog/brown-leather-bomber-front.webp` | Heavy distressed leather, brass zip, rib trim |
| `striped-mohair-cardigan` | Striped Mohair Cardigan | shirt | M | Pit: 24", Len: 27" | 135,000 | Available | `/catalog/striped-mohair-cardigan-front.webp` | Fuzzy mohair blend, mustard/olive/burgundy stripes |
| `no-signal-faded-hoodie` | No Signal Faded Hoodie | outerwear | XL | Pit: 26", Len: 27" | 110,000 | Available | `/catalog/no-signal-faded-hoodie-front.webp` | Heavyweight fleece, cracked puff print |
| `camo-double-knee-pants` | Camo Double-Knee Pants | pants | W34 | Waist: 34", Inseam: 30" | 160,000 | Available | `/catalog/camo-double-knee-pants-front.webp` | Faded woodland camo duck, double knees, utility pocket |
| `racing-stripe-leather` | Racing Stripe Leather | outerwear | M | Pit: 21", Len: 24" | 210,000 | Available | `/catalog/racing-stripe-leather-front.webp` | Black leather with cream & red racing stripes |

---

## 4. Fulfillment, Delivery, Returns & Payment
- **Fulfillment Options**:
  1. **Store Pickup**: Free pickup at Arua Park Plaza, Shop A2-144, Kampala.
  2. **Driver GPS Delivery**: Pinned GPS location dispatch for Kampala metropolitan areas.
  - *Source*: `/src/custom/checkout/PreviewCheckout.tsx`, `/src/custom/store-profile.ts` (lines 42–45)
- **Delivery Time**: 1 to 2 business days processing, 3 to 5 business days delivery. Same-day Kampala dispatch available via WhatsApp order coordinate.
  - *Source*: `/src/custom/store.config.ts` (line 21)
- **Return & Guarantee Policy**:
  - "Returns within 14 days if it isn't as described."
  - Every piece is measured flat and inspected before sale. Full refund if item differs in size, measurements, or condition. One-of-one vintage items do not support exchange.
  - *Source*: `/src/custom/store.config.ts` (lines 64–67)
- **Payment Methods**:
  - MTN Mobile Money (MoMo)
  - Airtel Money
  - M-Pesa
  - Cash on Store Pickup
  - Visa, MasterCard, Apple Pay, Google Pay
  - *Source*: `/src/custom/checkout/PreviewCheckout.tsx`

---

## 5. Team, Community & Custom Studio Capabilities
- **Jersey Customization Studio**:
  - In-house front and back printing (player name, player number, custom club sponsors, sleeve styles, woven crests).
  - Full squad / team roster order management with individual player sizing.
  - *Source*: `/src/shop/ui/JerseyCustomizer.tsx` & `/src/custom/store-profile.ts`
- **Footwear Customization Studio**:
  - Cleats and court trainers with custom metallic lace charms / dubraes, personalized engraved lace plates, and artwork.
  - *Source*: `/src/shop/ui/FootwearStudio.tsx` & `/src/custom/store-profile.ts`
- **Sponsorships & Community**:
  - Local Kampala club & school team partnerships [UNVERIFIED - names of sponsored teams not explicitly listed].

---

## 6. Frequently Asked Customer Questions (Grouped by Topic)

### Topic A: Ordering & Custom Printing
- **Q**: Can I print my own name and number on a jersey?
  - **A**: Yes. We provide in-house front and back heat pressing for player names, squad numbers, and sponsor logos.
- **Q**: Can we order matching kits for our entire football team or company?
  - **A**: Yes. Our customizer supports full squad roster entries with individual names, numbers, and sizes.

### Topic B: Sizing & Measurements
- **Q**: How do I know if a vintage jersey or jacket fits me?
  - **A**: Every vintage piece is measured flat. We list the exact pit-to-pit (chest width) and collar-to-hem length in inches.
- **Q**: What if the tag size differs from the actual fit?
  - **A**: Vintage sizing often shrinks or stretches. We list the actual measured size prominently and note the original tag in details.

### Topic C: Store Location & Opening Hours
- **Q**: Where is Victory Sports Hub located?
  - **A**: Arua Park Plaza, Shop A2-144, Ben Kiwanuka Street, Kampala, Uganda.
- **Q**: What are your opening hours?
  - **A**: Monday through Saturday from 8:00 AM to 8:00 PM.

### Topic D: Pickup & Delivery
- **Q**: Can I pick up my order in person?
  - **A**: Yes. Choose "Store Pickup" at checkout and collect your order at Shop A2-144.
- **Q**: How does driver delivery work?
  - **A**: Choose "Delivery" at checkout and attach your pinned GPS location. Our Kampala rider delivers directly to your pin.

---

## 7. UNVERIFIED / Conflicts List (Pending Confirmation)
1. **Shop Number**: `/src/custom/store-profile.ts` specifies `Shop A2-144`. Video asset filename mentions `Shop A2-178`. Confirmed used in UI: `Shop A2-144`.
2. **Support Email**: Official business email is `dateflow2.0@gmail.com`. Code config has placeholder `support@example.com`.
3. **Sunday Opening Hours**: Code states "Open 8 am – 8 pm (Mon - Sat)". Sunday opening is currently unverified.
4. **Specific Local Team Sponsorships**: Team kit production capability is verified, but specific team names are unverified.
