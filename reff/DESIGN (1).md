# FRESHORA --- Design System & E-commerce UI/UX Specification

**Document:** `DESIGN.md`\
**Brand:** FRESHORA\
**Tagline direction:** Fresh Juice. Real Goodness.\
**Product category:** Fresh juices, cold-pressed juices, smoothies and
related beverages\
**Document purpose:** Primary visual and UX blueprint for the FRESHORA
e-commerce experience\
**Status:** Design specification --- no implementation code

------------------------------------------------------------------------

## 0. Source, Scope and Evidence Labels

### Reference source

The primary visual reference is the uploaded portrait screenshot titled
**"Fresh Juice Website Design Ideas 2026 \| Modern Juice Brand Website
Inspiration"**, measuring **736 × 1104 px**.

The screenshot depicts a juice storefront with: - A compact header and
navigation. - A hero with headline and calls to action on the left, and
juice bottles, fruit and leaves on the right. - A horizontal
trust/benefit strip. - A "Choose Your Boost" category carousel. - A
best-selling products row. - A dark green subscription promotion with
product photography.

The brand name visible in the reference is "Jucery". FRESHORA is the
project brand. Do not reuse the Jucery name, logo, exact product labels,
copy, artwork or distinctive brand assets.

### Evidence labels used in this document

-   **\[VISIBLE\]** Directly observable in the supplied screenshot.
-   **\[ESTIMATED\]** Approximate visual measurement or inferred
    color/typographic value. It is not an exact source measurement.
-   **\[RECOMMENDED\]** A design decision proposed for FRESHORA.
-   **\[INFERRED\]** A likely behavior or structure that cannot be
    confirmed from a static screenshot.

The screenshot does not reveal actual font files, CSS values, original
desktop viewport, breakpoints, animation behavior, hover states, product
data, backend behavior or checkout flow. These are specified as
recommendations rather than facts about the reference.

------------------------------------------------------------------------

# 1. Design Philosophy and Visual Direction

## 1.1 Brand positioning

FRESHORA is a contemporary fresh-juice and beverage brand. Its digital
storefront should feel: - Fresh and natural. - Premium but
approachable. - Bright, clean and optimistic. - Ingredient-led and
trustworthy. - Easy to browse and convenient to purchase.

The visual identity should balance the freshness of a fruit market with
the polish of a premium direct-to-consumer beverage brand.

## 1.2 Core design concept

**Design direction: Fresh Botanical Premium**

Use a warm cream canvas, deep botanical greens, vivid but controlled
fruit accents, generous whitespace and high-quality beverage
photography.

The site should not look like a generic grocery marketplace. It should
feel like a cohesive beverage brand with its own product personality and
editorial storytelling.

## 1.3 Principles

1.  **Product first:** Juice bottles, ingredients and flavour should be
    the main visual focus.
2.  **Natural, not rustic:** Use organic ingredients and botanical
    details without making the interface look old-fashioned.
3.  **Premium clarity:** Spacious layouts, strong alignment and
    consistent typography.
4.  **Colour with purpose:** Use flavour colours to distinguish
    products, not to colour every interface element.
5.  **Simple shopping:** Product discovery, size selection, cart and
    checkout must remain obvious.
6.  **Trust through information:** Clearly communicate ingredients,
    volume, storage, delivery, pricing and verified nutrition details.
7.  **Responsive by design:** Mobile shopping is a first-class
    experience, not a compressed desktop layout.

## 1.4 What to preserve and what to improve

  -----------------------------------------------------------------------
  Preserve from reference             Improve for FRESHORA
  ----------------------------------- -----------------------------------
  Green and warm-white identity       Define consistent accessible color
                                      tokens

  Fruit and bottle-led hero           Use a clearer responsive hero
                                      composition

  Category circles                    Make categories accessible,
                                      clickable and easy to browse

  Compact product cards               Improve image consistency and
                                      product information hierarchy

  Trust/benefit strip                 Use only verified product and
                                      service claims

  Dark green subscription panel       Explain subscription frequency,
                                      price and cancellation clearly

  Premium fruit photography           Establish consistent product image
                                      art direction

  Minimal navigation                  Add clear search, account, wishlist
                                      and cart behavior
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 2. Color System

All values below are **\[ESTIMATED\] / \[RECOMMENDED\] design tokens**,
not exact sampled values from the reference screenshot.

## 2.1 Core brand palette

  -----------------------------------------------------------------------
  Token name              HEX                     Intended use
  ----------------------- ----------------------- -----------------------
  Forest Green            `#254C2B`               Primary brand color,
                                                  main buttons, footer
                                                  and dark promotional
                                                  panels

  Deep Forest             `#193A22`               Hover/active states and
                                                  high-contrast dark
                                                  surfaces

  Leaf Green              `#6F963C`               Secondary actions,
                                                  icons, category accents

  Fresh Lime              `#B8D66B`               Small highlights, tags
                                                  and decorative accents

  Warm Cream              `#FAF8F1`               Main page background

  Soft White              `#FFFFFF`               Product cards, inputs
                                                  and elevated surfaces

  Pale Sage               `#EEF2E5`               Trust strips, subtle
                                                  panels and secondary
                                                  backgrounds

  Soft Border             `#E7E6DA`               Dividers, card outlines
                                                  and input borders

  Charcoal                `#292D27`               Main body text

  Muted Text              `#6C7167`               Secondary text and
                                                  metadata
  -----------------------------------------------------------------------

## 2.2 Flavour accent palette

Flavour colors should be used as controlled accents on product
photography, flavour labels, small badges and product-specific details.

  Flavour family     HEX         Example use
  ------------------ ----------- ---------------------------------
  Citrus Orange      `#F39A35`   Orange, mango and citrus juices
  Mango Gold         `#F2C24F`   Mango and tropical blends
  Berry Red          `#C94D62`   Strawberry and mixed berry
  Beetroot Plum      `#8C3E63`   Beetroot and berry blends
  Botanical Green    `#729447`   Green detox and cucumber blends
  Pineapple Yellow   `#E8C94D`   Pineapple and tropical blends
  Smoothie Cream     `#D8B58C`   Protein and creamy smoothies

Do not use all flavour accents at equal strength on one page. The brand
green and warm cream remain the dominant interface colors.

## 2.3 Suggested color proportions

**\[RECOMMENDED\] Approximate visual balance:** - 55--65% warm cream and
soft white. - 15--20% forest/deep green. - 10--15% product photography
and fruit colors. - 5--10% pale sage, borders and supporting neutrals. -
Small amounts of lime and flavour accents.

These are composition guidelines, not strict pixel percentages.

## 2.4 Contrast and color use

-   Use white text on Forest Green only when contrast is sufficient.
-   Use Charcoal or Deep Forest text on Warm Cream and Pale Sage.
-   Do not use Fresh Lime for small body text on white.
-   Do not communicate availability, errors or order status through
    color alone; pair color with text and/or an icon.
-   Keep flavor accents out of long paragraphs and dense interface text.

------------------------------------------------------------------------

# 3. Typography System

The screenshot visibly combines strong display headings with simpler
supporting text. Exact font families cannot be identified from the
screenshot.

## 3.1 Recommended font pairing

-   **Display / headings:** DM Serif Display.
-   **Body / interface:** Inter.
-   **Optional accent:** DM Serif Display Italic for short editorial
    statements only.

Use the heading font for brand storytelling and major section titles.
Use the sans-serif font for navigation, product information, forms,
prices, buttons and all functional interface text.

Reference resources: - DM Serif Display:
https://fonts.google.com/specimen/DM+Serif+Display - Inter:
https://fonts.google.com/specimen/Inter

## 3.2 Type scale

The following sizes are **\[RECOMMENDED\] desktop starting points** and
should be adjusted after visual review.

  Text role              Desktop size   Mobile size Weight / line-height
  -------------------- -------------- ------------- -------------------------
  Hero heading              56--68 px     36--44 px Bold/semibold; 1.0--1.1
  Page title                42--52 px     32--38 px Semibold; 1.1
  Section heading           32--40 px     26--32 px Semibold; 1.15
  Card/product title        16--18 px     15--17 px Semibold; 1.3
  Body large                17--18 px     16--17 px Regular; 1.5
  Body default              14--16 px     14--16 px Regular; 1.5
  Metadata                  12--13 px     12--13 px Regular; 1.4
  Button label              14--15 px     14--15 px Medium/semibold

## 3.3 Typography rules

-   Use sentence case for most headings and buttons.
-   Avoid all-caps body text.
-   Keep hero headings to two or three lines on desktop and avoid
    excessive line length.
-   Use consistent text alignment within each section.
-   Prices must be visually clear and easy to compare.
-   Product names should not be truncated if truncation hides meaningful
    flavour information.
-   Use tabular numerals for prices, quantities and order totals where
    supported.

------------------------------------------------------------------------

# 4. Spacing, Grid and Layout System

The screenshot has broad horizontal sections, generous cream space and
compact product cards. The values below are **\[ESTIMATED\] /
\[RECOMMENDED\]**.

## 4.1 Spacing scale

Use a consistent 4 px base rhythm.

  Token     Value Typical use
  ------- ------- ----------------------------------
  1          4 px Tiny icon/text gap
  2          8 px Compact control spacing
  3         12 px Metadata and card internals
  4         16 px Standard component spacing
  5         20 px Compact section spacing
  6         24 px Card padding and mobile gutters
  8         32 px Section content spacing
  10        40 px Larger component gaps
  12        48 px Section separation
  16        64 px Desktop section spacing
  20        80 px Large editorial spacing
  24        96 px Major desktop section separation

## 4.2 Container and grid

**\[RECOMMENDED\]** - Maximum desktop content width: approximately
1200--1280 px. - Desktop side gutters: 40--64 px depending on
viewport. - Tablet side gutters: 24--32 px. - Mobile side gutters:
16--20 px. - Use a 12-column desktop grid where useful. - Use 6--8
columns on tablet where useful. - Use a 4-column or single-column mobile
layout depending on the component. - Keep section content aligned to the
same central container.

## 4.3 Section rhythm

-   Separate major sections with 56--88 px on desktop.
-   Use 36--56 px on tablet.
-   Use 32--48 px on mobile.
-   Keep compact related sections closer together.
-   Do not use decorative whitespace to push key shopping content too
    far down the page.

------------------------------------------------------------------------

# 5. Global Page Structure

## 5.1 Main customer-facing pages

The complete FRESHORA storefront should include:

1.  Homepage.
2.  Shop All.
3.  Category / collection page.
4.  Product detail page.
5.  Search results.
6.  Wishlist.
7.  Shopping cart.
8.  Checkout.
9.  Order confirmation.
10. Order tracking.
11. About Us.
12. Benefits / ingredients information.
13. Blog listing.
14. Blog article.
15. Contact Us.
16. FAQ.
17. Login.
18. Registration.
19. Forgot password / verification.
20. Customer account dashboard.
21. Order history and order details.
22. Saved addresses.
23. Subscription management, if subscriptions are offered.
24. Shipping, cancellation, refund, privacy and terms pages.

## 5.2 Homepage section order

The reference visibly presents the following order. FRESHORA should
retain the overall rhythm while expanding it into a complete storefront.

1.  Announcement bar.
2.  Main navigation header.
3.  Hero section.
4.  Trust / product promise strip.
5.  Shop by category carousel.
6.  Best sellers product collection.
7.  Featured seasonal campaign or subscription promotion.
8.  Optional build-your-own juice pack feature.
9.  Customer reviews.
10. Brand / ingredient story.
11. Social gallery.
12. Newsletter signup.
13. Footer.

Do not force every section onto the homepage if product range or content
is not ready. Prioritize hero, categories, products, delivery clarity
and brand trust.

------------------------------------------------------------------------

# 6. Header, Announcement Bar and Navigation

## 6.1 Announcement bar

**\[VISIBLE\]** The reference uses a compact top area for promotional
information.

**\[RECOMMENDED\]** - Height: approximately 30--36 px desktop; 30--34 px
mobile. - Background: Forest Green or Deep Forest. - Text: white or warm
cream. - Content examples: delivery threshold, first-order offer,
seasonal launch. - Keep messages short and truthful. - If multiple
messages rotate, provide a pause/accessible control and avoid rapid
rotation.

## 6.2 Main header

**\[VISIBLE\]** The screenshot shows the brand at left, navigation
centered and utility icons at right.

**\[RECOMMENDED\]** - Desktop height: approximately 68--80 px. -
Background: Warm Cream or Soft White. - Logo at left. - Main navigation:
Home, Shop, About Us, Benefits, Blog, Contact. - Utility controls:
Search, Account, Wishlist and Cart. - Use simple line icons with
consistent stroke weight. - Cart icon should display a small item count
when the cart is not empty. - Active page should have a clear visual
indicator, not color alone.

## 6.3 Navigation behavior

-   Shop opens a clear category menu or mega menu.
-   Mega menu should group products by juice family, not overwhelm the
    customer.
-   Search should open a dedicated search field or accessible search
    panel.
-   Account opens login/account routes.
-   Wishlist opens saved products.
-   Cart opens a mini-cart drawer or cart page.
-   All controls need accessible names and keyboard focus states.

## 6.4 Mobile header

-   Use a compact top bar with logo and essential actions.
-   Place navigation in a menu drawer.
-   Keep cart and search easy to reach.
-   Avoid crowding all desktop navigation links into the mobile header.
-   Ensure the menu drawer has a clear close action and does not trap
    users unexpectedly.

------------------------------------------------------------------------

# 7. Homepage Layout Specifications

## 7.1 Hero section

**\[VISIBLE\]** The reference uses a split hero: copy and calls to
action on the left; bottles, fruits and leaves on the right.

**\[RECOMMENDED\]** - Desktop: two-column composition, roughly 42% text
and 58% imagery. - Mobile: stack content, with text and CTA before or
alongside a carefully cropped product visual. - Main headline direction:
"Fresh Juice. Real Goodness." - Supporting copy should describe real
ingredients and product qualities without unsupported health claims. -
Primary CTA: "Shop Juices". - Secondary CTA: "Explore Flavours". -
Include a small natural/quality label only if the claim is verified. -
Use an optimized composite product image or carefully art-directed
separate assets. - Maintain text contrast if text overlays photography.

Hero image guidance: - Feature 3--5 recognizable juice bottles or a
smaller selection that remains legible. - Use fresh fruit associated
with the featured flavours. - Use natural shadows and studio lighting. -
Avoid clutter around the headline. - Avoid cropping bottle caps, labels
or fruit focal points on common screen sizes.

## 7.2 Trust / product promise strip

**\[VISIBLE\]** The reference includes four icon-and-text promises in a
pale rounded horizontal strip.

**\[RECOMMENDED\]** Use up to four verified promises, for example: -
Ingredient transparency. - Fresh preparation. - Secure packaging. -
Delivery information.

Do not state "no preservatives", "cold pressed", "100% natural",
"immunity boost" or similar claims unless the products and business
practices substantiate those claims. Use precise product-specific
statements.

Desktop: one horizontal row.\
Mobile: two-by-two grid or horizontally scrollable row with clear
affordances.

## 7.3 Category carousel

**\[VISIBLE\]** The reference uses circular product/ingredient images
with labels and arrow controls.

**\[RECOMMENDED\]** Suggested categories: - Green Juices. - Citrus
Juices. - Berry Juices. - Tropical Juices. - Smoothies. - Protein
Drinks, if offered. - Wellness Blends, if supported by the product
range.

Design: - Circular image container, approximately 104--136 px desktop. -
Use consistent crop and scale. - Label directly below. - Click/tap
target should include image and label. - Provide previous/next controls
on desktop. - On mobile, allow swipe with visible partial next item. -
Do not make carousel the only way to access categories; provide a
shop/category index too.

## 7.4 Best sellers / product collection

**\[VISIBLE\]** The reference shows five product cards in a desktop row,
with bottle image, title, ingredients, price, rating and add-to-cart
action.

**\[RECOMMENDED\]** - Desktop: 4--5 columns depending on container
width. - Tablet: 2--3 columns. - Mobile: 2 columns where cards remain
readable; otherwise use a horizontal carousel or single-column list. -
Show 4--8 products in the homepage preview. - Include "View all" link. -
Use a consistent product image ratio, preferably 4:5 or 3:4. - Keep
product labels and bottle imagery legible. - Display actual price,
volume and product availability. - Show rating only when genuine reviews
exist. - "Best Seller" badges should be data-driven and used sparingly.

## 7.5 Featured campaign / subscription section

**\[VISIBLE\]** The reference shows a dark green text panel beside a
large juice-and-fruit photograph.

**\[RECOMMENDED\]** - Desktop: split layout with copy panel and image
panel. - Mobile: stack copy and image, retaining the campaign CTA. - Use
one clear campaign message. - Subscription promotion must explain
frequency, price, delivery and cancellation terms. - Avoid implying a
subscription is active or flexible unless the actual service supports
it. - Use fruit imagery consistent with the promoted collection.

## 7.6 Additional recommended homepage sections

### Build Your Own Juice Box

-   Explain pack sizes.
-   Let users choose eligible flavours.
-   Show selected count and price.
-   Clearly show any restrictions or unavailable flavours.

### Customer reviews

-   Use verified customer feedback only.
-   Show rating and review count accurately.
-   Provide a path to read all reviews.
-   Do not fabricate testimonials.

### Ingredient / brand story

-   Explain ingredients, sourcing and preparation accurately.
-   Use close-up ingredient photography.
-   Avoid unsupported nutritional or medical claims.

### Social gallery

-   Use authorized brand-owned content.
-   Ensure image links and captions are accessible.
-   Do not use third-party social content without permission.

### Newsletter

-   Explain what subscribers will receive.
-   Keep the form compact.
-   Show validation, success and error states.
-   Provide privacy/consent information where required.

------------------------------------------------------------------------

# 8. Shop All and Category Pages

## 8.1 Shop All

Page hierarchy: 1. Breadcrumb. 2. Page title and short introduction. 3.
Category links or chips. 4. Filter and sort controls. 5. Result count.
6. Product grid. 7. Pagination or "Load more". 8. Optional related
collection.

Filters may include: - Flavour family. - Product type. - Bottle size. -
Price range. - Dietary attributes only where verified. - Availability.

Sorting: - Featured. - Best selling. - Newest. - Price low to high. -
Price high to low.

Filter state should be visible and removable. Provide a clear "Reset
filters" action.

## 8.2 Category page

-   Category hero or compact banner.
-   Category title and accurate description.
-   Category-specific products.
-   Related categories.
-   Product filters and sort.
-   Avoid repeating generic promotional content above every collection.

## 8.3 Search results

-   Search field remains visible.
-   Show query text and result count.
-   Provide useful suggestions and recent searches if appropriate.
-   Handle empty results with alternative categories and popular
    products.
-   Search should support spelling variations and product/flavour names
    where the search system allows.

------------------------------------------------------------------------

# 9. Product Cards and Product Display System

## 9.1 Product card structure

Recommended order: 1. Product image. 2. Optional badge. 3. Wishlist
control. 4. Product name. 5. Short flavour/ingredient summary. 6. Bottle
volume or size. 7. Price. 8. Rating and review count, if available. 9.
Add-to-cart or choose-options action.

## 9.2 Product image rules

-   Use consistent 4:5 or 3:4 portrait image ratios.
-   Keep bottle scale consistent across products.
-   Use a neutral warm-white or pale cream background.
-   Keep labels facing forward and legible.
-   Use a soft realistic grounding shadow.
-   Avoid mixing lifestyle photography and isolated pack shots within
    one grid unless intentionally art-directed.
-   Product images should be crisp and optimized.
-   Provide meaningful alternative text.

## 9.3 Card styling

**\[ESTIMATED / RECOMMENDED\]** - Background: Soft White. - Border: 1 px
Soft Border or subtle shadow, not both strongly. - Radius: 12--16 px. -
Internal padding: 12--16 px. - Grid gap: 16--24 px desktop. - Hover
elevation: subtle, approximately 2--4 px visual lift. - Wishlist icon:
top-right, with a large enough touch target. - Add-to-cart button: full
width or prominent lower action.

## 9.4 Product variations

If a product has sizes or variants: - Show available size options
clearly. - Update price when size changes. - Display stock state. - Do
not preselect unavailable variants. - Clearly distinguish single bottles
from multi-bottle packs.

## 9.5 Quick add

-   If a product has one default purchasable variant, allow quick add.
-   If size or flavour choice is required, open a small accessible
    option selector.
-   Confirm successful addition with a clear cart update.
-   Prevent duplicate accidental submissions while the action is
    processing.

------------------------------------------------------------------------

# 10. Product Detail Page

## 10.1 Desktop layout

Recommended two-column layout: - Left: product image gallery. - Right:
product information and purchase controls.

## 10.2 Information hierarchy

1.  Breadcrumb.
2.  Product name.
3.  Rating and review count, if genuine.
4.  Price.
5.  Short product description.
6.  Bottle size selector.
7.  Quantity selector.
8.  Availability and delivery estimate.
9.  Add-to-cart button.
10. Wishlist action.
11. Ingredients.
12. Nutrition information.
13. Storage and handling instructions.
14. Product details and FAQs.
15. Reviews.
16. Related products.

## 10.3 Gallery behavior

-   Main image with thumbnail navigation.
-   Allow zoom where useful.
-   Include front, back/label, ingredient and lifestyle views when
    available.
-   Preserve image ratio and avoid layout shifts while loading.
-   On mobile, use a swipeable gallery with visible position indicators.

## 10.4 Product information accuracy

For beverages, clearly display: - Ingredients. - Net volume. - Nutrition
information where applicable. - Allergen information where relevant. -
Storage requirements. - Shelf life or best-before information where
applicable. - Preparation/process claims only when verified.

Do not invent health benefits or nutritional facts.

------------------------------------------------------------------------

# 11. Cart, Checkout and Order Journey

## 11.1 Mini-cart drawer

-   Opens from the right on desktop.
-   On mobile, use a full-height drawer or dedicated cart page.
-   Show product image, name, variant, quantity and line total.
-   Include quantity adjustment and remove actions.
-   Show subtotal and a clear checkout CTA.
-   Show a delivery threshold only if the store actually uses one.
-   Provide a clear close control and continue-shopping action.

## 11.2 Cart page

-   Product list on one side and order summary on the other for desktop.
-   Stack the summary below products on mobile.
-   Show coupon input only if discount codes are supported.
-   Show delivery charges transparently.
-   Make the final payable total clear.
-   Handle empty cart with a useful shop CTA.

## 11.3 Checkout

Keep checkout focused and low-friction.

Sections: 1. Contact information. 2. Delivery address. 3. Delivery
method / time slot, if supported. 4. Payment method. 5. Order summary.
6. Final review and place-order action.

Rules: - Use clear labels and inline validation. - Preserve entered
information after recoverable errors. - Show all fees before final
confirmation. - Do not hide important charges until the last step. - Use
secure payment provider UI where required. - Never imply a payment
succeeded until the payment provider confirms it.

## 11.4 Order confirmation

Show: - Clear success or pending-payment state. - Order number. - Items
and quantities. - Delivery address. - Payment status. - Expected
delivery information when available. - Track-order action. - Customer
support route.

## 11.5 Order tracking

Use a clear status timeline: - Order placed. - Order confirmed. -
Preparing / packed. - Out for delivery. - Delivered.

Only show states that are actually available from the order system. If
live location is not supported, do not display a fake map or live driver
position.

------------------------------------------------------------------------

# 12. Customer Account and Supporting Pages

## 12.1 Login and registration

-   Simple centered card or split editorial layout.
-   Clear email/mobile and password labels.
-   Password visibility control.
-   Forgot-password route.
-   Verification state where supported.
-   Clear error, loading and success messages.
-   Do not use placeholder text as the only form label.

## 12.2 Customer dashboard

Navigation: - Overview. - My Orders. - Order Tracking. - Wishlist. -
Saved Addresses. - Subscription Management, if offered. - Profile and
Settings. - Logout.

Use clear status labels, compact order cards and visible next actions.

## 12.3 About Us

Suggested content: - Brand story. - Ingredient philosophy. - Sourcing
and preparation. - Packaging. - Brand values. - Contact / shop CTA.

Use real brand photography and truthful claims.

## 12.4 Benefits / ingredients

-   Explain ingredients and flavour profiles.
-   Present nutrition data from approved product information.
-   Use readable tables or structured facts.
-   Avoid claiming that a juice cures, prevents or treats a medical
    condition.
-   Ensure all claims meet applicable food and advertising rules.

## 12.5 Blog

-   Editorial listing with featured article.
-   Category filters if there are enough articles.
-   Readable article typography.
-   Author/date metadata where relevant.
-   Related articles and product links.
-   Avoid placing excessive promotional UI inside long-form content.

## 12.6 Contact and FAQ

-   Contact form with clear required fields.
-   Support email/phone only if monitored.
-   FAQ categories for orders, delivery, products, storage and payments.
-   Provide confirmation after form submission.

------------------------------------------------------------------------

# 13. Buttons, Badges, Icons and UI Components

## 13.1 Buttons

Primary button: - Forest Green background. - White text. - Rounded pill
or softly rounded rectangle. - Medium/semibold label. - Clear hover,
focus, active, disabled and loading states.

Secondary button: - Transparent or Soft White background. - Forest Green
border and text. - Same height and radius as primary button.

Text button: - Forest Green or Deep Forest text. - Underline or subtle
arrow on hover. - Reserved for low-emphasis actions.

**\[ESTIMATED / RECOMMENDED\]** - Desktop button height: 44--50 px. -
Mobile button height: 46--52 px. - Horizontal padding: 18--24 px. -
Radius: 24--28 px for pill actions, or 10--12 px for rectangular
actions.

## 13.2 Badges

Use compact badges for: - Best seller. - New. - Limited availability. -
Discount. - Out of stock.

Rules: - Use a badge only when it communicates meaningful information. -
Do not show multiple badges on every card. - Ensure badge text is
readable. - Do not rely on color alone.

## 13.3 Icons

-   Use a consistent outline icon family.
-   Keep stroke weight consistent.
-   Common icons: search, account, cart, heart, menu, filter, chevron,
    close, delivery, leaf and information.
-   Use text labels or accessible names for icon-only controls.
-   Avoid mixing filled, outline and hand-drawn styles without a
    deliberate system.

## 13.4 Form controls

-   Input height: approximately 46--52 px.
-   Border: Soft Border.
-   Focus: visible Forest Green outline.
-   Label always visible.
-   Error message placed near the field.
-   Clear disabled and loading states.
-   Select controls should be keyboard accessible.

------------------------------------------------------------------------

# 14. Backgrounds, Shadows, Gradients and Depth

## 14.1 Background strategy

-   Main page: Warm Cream.
-   Product cards: Soft White.
-   Trust strip: Pale Sage.
-   Subscription and footer: Forest Green / Deep Forest.
-   Editorial sections: Warm Cream with occasional ingredient
    photography.

## 14.2 Gradients

Use gradients sparingly: - Very subtle cream-to-sage backgrounds for
selected promotional sections. - Natural product-image lighting should
come from photography, not heavy CSS-like gradient overlays. - Avoid
bright neon gradients and excessive multi-color effects.

## 14.3 Shadows

**\[RECOMMENDED\]** - Product cards: soft, low-opacity shadow only when
needed. - Floating mini-cart: slightly stronger shadow to separate it
from the page. - Dropdowns and drawers: subtle elevation. - Avoid dark,
hard-edged shadows. - Do not use a shadow on every section.

## 14.4 Glassmorphism and blur

The reference does not clearly establish glassmorphism. Do not introduce
it as a core visual language.

If used at all, restrict it to a small overlay control on photography,
with sufficient contrast and a solid fallback. Product cards and
navigation should remain crisp and readable.

## 14.5 Borders and radii

**\[ESTIMATED / RECOMMENDED\]** - Small controls: 8--10 px radius. -
Product cards: 12--16 px radius. - Large promotional panels: 16--22 px
radius. - Pills: fully rounded. - Borders: 1 px Soft Border.

------------------------------------------------------------------------

# 15. Animation and Interaction Specifications

The static screenshot cannot confirm actual animation behavior. The
following are **\[RECOMMENDED\]** interactions for FRESHORA.

## 15.1 Motion principles

-   Motion should communicate state or add subtle delight.
-   Keep interactions quick and predictable.
-   Do not delay access to products or checkout.
-   Respect reduced-motion preferences.
-   Avoid continuous motion that distracts from reading or shopping.

## 15.2 Recommended interactions

  ------------------------------------------------------------------------
  Element               Interaction                       Suggested timing
  --------------------- --------------------- ----------------------------
  Hero content          Gentle fade/slide                      400--650 ms
                        entrance              

  Hero fruit accents    Very subtle                       Slow, restrained
                        floating/parallax     

  Section content       Fade and small upward                  300--500 ms
                        reveal                

  Product card          Slight lift and image                  180--250 ms
                        transition            

  Wishlist              Heart state                            150--220 ms
                        transition            

  Add to cart           Button feedback and                    180--300 ms
                        cart count update     

  Mini-cart             Slide in from right                    250--350 ms

  Mega menu             Fade/slide open                        160--220 ms

  Accordion             Smooth height                          180--250 ms
                        transition            

  Carousel              Smooth horizontal                      250--400 ms
                        movement              
  ------------------------------------------------------------------------

Timing values are starting recommendations, not values observed in the
screenshot.

## 15.3 Hover and focus states

-   Product image may reveal a secondary image on hover.
-   Buttons should have a subtle darkening or contrast change.
-   Navigation links should show a clear active/hover state.
-   Cards may lift slightly, but must not shift surrounding layout.
-   Keyboard focus must be as visible as mouse hover.
-   Touch devices must not depend on hover to reveal essential controls.

## 15.4 Loading and feedback

-   Use skeletons or stable placeholders for product loading.
-   Prevent layout shifts.
-   Show add-to-cart confirmation.
-   Show useful error messages when a request fails.
-   Keep the user's selected product options after recoverable errors.

------------------------------------------------------------------------

# 16. Responsive Design Rules

The screenshot is portrait and does not provide the source's true
responsive breakpoints. The following are **\[RECOMMENDED\]
implementation breakpoints**.

  Range             Layout direction
  ----------------- -------------------
  Small mobile      320--374 px
  Standard mobile   375--767 px
  Tablet            768--1023 px
  Desktop           1024--1439 px
  Wide desktop      1440 px and above

## 16.1 Desktop

-   Full horizontal navigation.
-   Two-column hero.
-   4--5 product columns depending on width.
-   Category carousel with visible controls.
-   Split campaign / subscription panel.
-   Footer with multiple link groups.

## 16.2 Tablet

-   Reduce hero image scale and text width.
-   Use 2--3 product columns.
-   Keep category carousel swipeable.
-   Condense navigation if necessary.
-   Stack campaign content when side-by-side layout becomes cramped.
-   Avoid reducing text size excessively.

## 16.3 Mobile

-   Compact header with menu, logo and cart.
-   Stack hero content and image.
-   Keep primary CTA visible near hero copy.
-   Use two-column product cards only when names, prices and actions
    remain legible.
-   Use horizontal category scrolling with clear partial-item
    affordance.
-   Stack subscription copy and image.
-   Use single-column checkout forms.
-   Keep cart and checkout actions easy to reach.
-   Use adequate touch targets.
-   Avoid horizontal page overflow.

## 16.4 Responsive image behavior

-   Use responsive image sources and appropriate crops.
-   Set image dimensions or aspect ratios to avoid layout shift.
-   Do not use a desktop hero crop on mobile if it cuts off the product.
-   Use mobile-specific art direction where necessary.
-   Keep product labels and bottle details visible.

------------------------------------------------------------------------

# 17. Mobile-Specific UX

Mobile shopping should be treated as a primary journey.

## 17.1 Navigation

-   Menu drawer with grouped categories.
-   Search readily accessible.
-   Cart visible in the header.
-   Optional sticky bottom navigation only if it improves access without
    crowding the page.

## 17.2 Product browsing

-   Filters open in a bottom sheet or full-screen panel.
-   Sort control remains easy to reach.
-   Product cards maintain clear image and text hierarchy.
-   Wishlist controls have adequate touch area.
-   Avoid hover-only product details.

## 17.3 Product detail

-   Swipeable image gallery.
-   Product title, price and size selector close to the top.
-   Add-to-cart action may be sticky near the bottom, provided it does
    not obscure content or accessibility controls.
-   Ingredients and nutrition details should be expandable but not
    hidden from discoverability.

## 17.4 Checkout

-   One-column form.
-   Clear step or section progression.
-   Appropriate mobile keyboard types.
-   Address and payment fields optimized for touch.
-   Order total remains visible before final purchase.
-   Do not make customers pinch-zoom to complete the form.

------------------------------------------------------------------------

# 18. Image and Asset Guidelines

## 18.1 Photography direction

FRESHORA should use: - Realistic juice bottles with legible labels. -
Fresh fruit and vegetables. - Natural leaves and ingredient details. -
Soft daylight or polished studio lighting. - Warm white, cream or pale
botanical backgrounds. - Consistent bottle scale and photography style.

## 18.2 Asset categories

Create an organized asset library for: 1. Brand logo --- transparent
version and suitable light/dark variants. 2. Hero campaign photography.
3. Product pack shots. 4. Product alternate views. 5. Category
thumbnails. 6. Ingredient photographs. 7. Seasonal campaign banners. 8.
Subscription imagery. 9. Customer/brand storytelling imagery. 10. Blog
thumbnails. 11. Empty states and simple illustrations.

## 18.3 Logo usage

Use the approved FRESHORA logo: - On the cream header. - In the
footer. - In suitable packaging and brand imagery.

The logo should have enough clear space and must not be stretched,
recolored arbitrarily or placed on a low-contrast background.

The transparent logo asset should be checked for actual alpha
transparency before use. Do not assume a preview's dark background
indicates transparency.

## 18.4 Product photography consistency

-   Use the same approximate bottle angle and scale across a product
    collection.
-   Keep label text visible.
-   Use accurate bottle colors and product names.
-   Ensure image colors do not misrepresent the actual juice.
-   Provide descriptive alt text.
-   Use modern compressed formats where supported, with fallbacks.
-   Avoid oversized images that slow down product listing pages.

------------------------------------------------------------------------

# 19. Component Design Specifications

The following reusable component families should share the same design
tokens and behavior.

  Component           Required variants / states
  ------------------- ---------------------------------------------
  Announcement bar    Default, dismissible, promotional
  Header              Desktop, mobile, sticky, menu open
  Navigation menu     Default, active, hover, focus
  Search              Closed, open, suggestions, results, empty
  Category tile       Default, hover, active
  Product card        Default, hover, wishlisted, unavailable
  Product badge       New, bestseller, discount, out of stock
  Product gallery     Default, selected image, zoom
  Variant selector    Default, selected, unavailable
  Quantity selector   Minimum, normal, maximum
  Button              Primary, secondary, text, disabled, loading
  Input               Default, focus, error, disabled, success
  Filter panel        Closed, open, selected filters
  Cart drawer         Empty, populated, updating
  Cart item           Default, quantity update, remove
  Order summary       Normal, discounted, delivery fee
  Accordion           Closed, open, focus
  Review card         Verified, rating, text
  Newsletter form     Default, submitting, success, error
  Toast / feedback    Success, warning, error, information
  Footer              Desktop columns, mobile accordions

Every component should have consistent spacing, type styles, border
treatments, accessible states and responsive behavior.

------------------------------------------------------------------------

# 20. Accessibility and Usability Guidelines

Target **WCAG 2.2 AA** as the accessibility goal.

## 20.1 Visual accessibility

-   Ensure sufficient text/background contrast.
-   Do not use color as the only status indicator.
-   Provide visible keyboard focus.
-   Avoid tiny text for product metadata and important delivery
    information.
-   Support browser zoom and text resizing.

## 20.2 Keyboard accessibility

-   All menus, filters, dialogs, carousels and forms should be keyboard
    accessible.
-   Focus order should follow the visual reading order.
-   Drawers and dialogs should manage focus correctly.
-   Escape should close dismissible overlays where appropriate.
-   Return focus to the control that opened a dialog or drawer.

## 20.3 Screen readers

-   Use semantic headings in logical order.
-   Give icon-only controls accessible names.
-   Provide useful alt text for meaningful product imagery.
-   Mark purely decorative images appropriately.
-   Announce cart updates and form errors accessibly.
-   Associate field labels and validation messages with inputs.

## 20.4 Motion accessibility

-   Respect reduced-motion settings.
-   Avoid flashing or aggressive movement.
-   Do not auto-rotate important content rapidly.
-   Provide controls for carousels that move automatically.

## 20.5 E-commerce usability

-   Show product price, size and availability clearly.
-   Make delivery and payment information easy to find.
-   Show all costs before order confirmation.
-   Avoid misleading discounts or urgency messages.
-   Make cancellation, refund and privacy policies accessible.
-   Keep forms short and explain errors clearly.

------------------------------------------------------------------------

# 21. Frontend Implementation Recommendations

This section defines design-system and architecture expectations, not
website code.

## 21.1 Design tokens

Maintain a centralized design-token source for: - Brand and neutral
colors. - Flavour accents. - Font families and type scale. - Spacing. -
Content widths. - Radii. - Borders and shadows. - Breakpoints. - Motion
durations and easing. - Component states.

Avoid one-off values scattered across individual pages.

## 21.2 Component architecture

Organize the visual system into: - Global shell: announcement bar,
header, navigation and footer. - Shared UI: buttons, inputs, badges,
icons, dialogs and toasts. - Commerce components: product cards, product
gallery, variants, filters, cart and order summary. - Content
components: campaign banners, ingredient stories, reviews and article
cards. - Page compositions: homepage, collection, product detail, cart,
checkout and account pages.

## 21.3 State and behavior design

The UI must clearly support: - Cart empty/populated/updating states. -
Wishlist selected/unselected states. - Product variant selection. -
Filtered and sorted collections. - Search loading/results/empty
states. - Form validation. - Payment pending/success/failure states. -
Order status progression. - Subscription active/paused/cancelled states,
if subscriptions exist.

## 21.4 Performance

-   Prioritize the hero image and first visible products.
-   Lazy-load below-the-fold photography.
-   Use appropriately sized responsive images.
-   Avoid large animation libraries or heavy effects unless justified.
-   Prevent layout shifts.
-   Keep product filters and cart interactions responsive.
-   Provide loading and error states.

## 21.5 Content integrity

All product names, prices, bottle volumes, ingredients, nutrition
values, delivery promises, customer reviews and business claims must
come from approved brand data. Design placeholders must not be mistaken
for live claims.

------------------------------------------------------------------------

# 22. Design Quality Checklist

Before approving each page, verify the following.

## Brand consistency

-   [ ] FRESHORA logo is used consistently.
-   [ ] Green, cream and flavour accents follow the palette.
-   [ ] Heading and body fonts are consistent.
-   [ ] Photography feels like one brand.
-   [ ] Components share the same visual language.

## Layout

-   [ ] Sections align to the shared container.
-   [ ] Spacing follows the design scale.
-   [ ] Heading hierarchy is clear.
-   [ ] No unnecessary content clutter.
-   [ ] Desktop and mobile layouts are intentional.

## Shopping experience

-   [ ] Customers can find categories easily.
-   [ ] Product names, volume and prices are readable.
-   [ ] Product options are understandable.
-   [ ] Add-to-cart feedback is clear.
-   [ ] Cart totals are transparent.
-   [ ] Checkout is simple and accessible.
-   [ ] Order status is accurate.

## Visual quality

-   [ ] Product images are consistent.
-   [ ] Image crops do not hide labels or products.
-   [ ] Buttons have clear hierarchy.
-   [ ] Shadows and borders are subtle.
-   [ ] Animations are purposeful.
-   [ ] No unverified badges or claims.

## Accessibility and performance

-   [ ] Keyboard navigation works.
-   [ ] Focus states are visible.
-   [ ] Text contrast is sufficient.
-   [ ] Images have appropriate alternative text.
-   [ ] Reduced-motion preferences are respected.
-   [ ] Pages avoid layout shifts and oversized assets.

------------------------------------------------------------------------

# 23. Implementation Priorities

Use these priorities to guide design handoff and later implementation
planning.

## Priority 1 --- Core storefront identity

-   Brand logo and visual identity.
-   Color and typography tokens.
-   Announcement bar and header.
-   Homepage hero.
-   Category navigation.
-   Product card system.
-   Footer.

## Priority 2 --- Core shopping journey

-   Shop All and category pages.
-   Search and filters.
-   Product detail page.
-   Product variants.
-   Wishlist.
-   Cart and mini-cart.

## Priority 3 --- Purchase and customer experience

-   Checkout.
-   Payment states.
-   Order confirmation.
-   Order tracking.
-   Login and registration.
-   Customer dashboard and order history.

## Priority 4 --- Brand content and retention

-   About Us.
-   Benefits / ingredients.
-   Blog.
-   Contact and FAQ.
-   Newsletter.
-   Subscription experience, if offered.

## Priority 5 --- Admin and refinement

-   Admin dashboard visual system.
-   Product and inventory management screens.
-   Order management screens.
-   Analytics views.
-   Motion refinement.
-   Accessibility and responsive QA.

------------------------------------------------------------------------

# 24. Final Design Direction Summary

FRESHORA should be built around the visual idea:

## "Fresh Juice. Real Goodness."

A fresh botanical premium e-commerce experience that combines: - Warm
cream backgrounds. - Deep forest-green brand elements. - Leaf-green
supporting accents. - Orange, mango and berry flavour colors. -
Editorial serif headings. - Clean sans-serif interface typography. -
Realistic fruit and juice product photography. - Spacious section
layouts. - Clear product cards and category navigation. - Subtle
purposeful motion. - A simple, trustworthy shopping journey.

The uploaded reference is the visual starting point, not a template to
reproduce. FRESHORA should retain its fresh fruit-led character while
developing its own logo, product presentation, content, page structure
and interaction patterns.

**Design approval rule:** Do not treat the design system as complete
until the homepage, collection page, product detail page, cart,
checkout, mobile experience and admin interface have each been reviewed
against this document.

------------------------------------------------------------------------

## Appendix A --- Reference facts versus design recommendations

  -----------------------------------------------------------------------
  Topic                               Evidence status
  ----------------------------------- -----------------------------------
  Green, cream and fruit-color visual Visible
  identity                            

  Brand positioned as a juice         Visible
  storefront                          

  Header with navigation and utility  Visible
  icons                               

  Hero with copy left and products    Visible
  right                               

  Trust/benefit strip                 Visible

  Circular category row               Visible

  Five product cards in the captured  Visible
  layout                              

  Dark green subscription promotion   Visible

  Exact HEX values                    Estimated / recommended

  Exact font families and weights     Not identifiable; recommended

  Exact spacing and dimensions        Estimated / recommended

  Hover effects                       Not visible; recommended

  Animation timing                    Not visible; recommended

  Responsive breakpoints              Not visible; recommended

  Actual cart and checkout behavior   Not visible; recommended

  Product claims and nutritional      Must be supplied and verified by
  facts                               the brand
  -----------------------------------------------------------------------

## Appendix B --- Design resources

-   Google Fonts: https://fonts.google.com/
-   Coolors: https://coolors.co/
-   Adobe Color: https://color.adobe.com/
-   Pinterest: https://www.pinterest.com/
-   Dribbble: https://dribbble.com/
-   Behance: https://www.behance.net/
-   Awwwards: https://www.awwwards.com/
-   Mobbin: https://mobbin.com/
-   WCAG 2.2: https://www.w3.org/TR/WCAG22/

**End of FRESHORA DESIGN.md**
