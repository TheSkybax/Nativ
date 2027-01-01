# Nativ

Nativ is a social platform prototype exploring a calmer, more intentional approach to online connection. Its current product scope includes social feeds, interest-based discovery, profile identity and customization, a daily picture, and community discovery. The interface emphasizes privacy choices, thoughtful participation, verified identity, accessibility, and a distinctive visual identity.

## Current features

### Social feeds and posts

- Following and discovery feeds with demo ranking, interest signals, and visibility-aware filtering.
- Post composer and feed filters. Following filters by audience, content type, and verified authors. Discovery filters by content type and verified authors. The verified-only choice is remembered in the browser. A signed-in person's posts also join Discovery when their audience allows it, and community posts stay out of Discovery.
- Post interactions including likes, comments, and reposts. Left click on Repost shares a post right away. Right click, or long press on a touch screen for 500 ms (same as Like), opens a pop-up composer to add text, emojis, or a poll to the repost.
- Authors can edit or delete their posts, change the audience, and choose tags suggested from post text.
- Audience options include everyone, verified-only, followers, Verified AND Following, and only me.
- Feed posts identify authors and support links to their profiles. Known people's names and @handles in post text, comments, captions, bios, and community updates also open their profiles.
- Sponsored posts are ads, not accounts: the brand name and avatar open the advertiser's site in a new tab, and an in-post link goes to the advertised product. Sponsored posts appear in Discovery on the free plan and for ad-free subscribers who opt in to see them.

### Profiles and identity

- Owner and visitor profile views with profile details, bio, posts, follower counts, badges, and verified seals. Posts, Following, and Followers counts are live: they come from the account's existing posts and the follow graph, and update when posts, reposts, deletions, follows, or unfollows change.
- Follow and unfollow buttons on profiles and the discovery people list update follower and following counts, verified follower counts, and connection lists for the demo session.
- Sign in or create an account from `/login`. A first-time visitor who opens any page goes to the sign-up view (`/login?new=1`). The sign-up page explains what Nativ is and why to join. Its **Look Around First** links give this browser a guest pass and open Discovery, so people can browse Nativ before signing up; the pass clears when someone signs in or out. An active session can open every page. Account creation asks for a username and display name. A username cannot be changed, and a display name can be changed only until the account is verified.
- Profile editing for display name, bio, and a profile picture, with save and cancel behavior. The picture is cropped to a square, previews in edit mode, and can be changed or removed before saving. Saved pictures stay in this browser for each account and show on that account's profile, header, posts, comments, composers, community and people lists, mail, and Daily Picture cards.
- Earned badges can be selected for display and reordered by dragging; accessible move controls are also available. Badge icons show no numbers; higher tiers add more gold stars or shine lines. Hidden badge choices stay hidden for that account in this browser. Unlock requirements stay secret for normal accounts. Only the primary Founder account sees the **Badge rules** list on its own Badges card. It lists every badge's exact rule and tied rewards, and marks each one Unlocked for the Founder account. The Founder account also sees each badge's requirement and reward in the badge details pop-up.
- Profile customization shows only unlocked colors and the free starter colors. Locked colors, unearned top-rank name color upgrades, and unlock rules stay hidden from normal accounts. The Founder account sees every released color option with its unlock rule and can use every option. Starter colors are the Nativ name color; the Nativ, Sunset, and Lavender headers; and Nativ and Azure Mist (blue tint) for main panels and card and div colors. Every other color unlocks through a badge, account age, event eligibility, or a thank-you grant, as listed under Color schemes and unlock rules below. The Founder account unlocks every badge and every released cosmetic option for debugging in its own signed-in view.
- Profile colors apply across the site: the header color gives each of the author's comments a muted background in that color, the main panel color themes main panels, ad spaces, and input boxes, and the card and div color themes posts, cards, sidebar boxes, and other divs across Nativ. Six legendary goals (Ten Years, Posting Luminary, 1,000 comments, 500 community posts, 100 Daily Pictures, and three years of supporting) unlock the rarest header, panel, and card colors. These rare colors have an optional pattern control in Customize: tick it to add layers that match the color name. Deep Cosmos and Cosmic Glass add stars and space, Solar Flare and Solar Forge add solar rays, Velvet Dusk and Velvet Throne add velvet folds, Emerald Crown and Emerald Keep add emerald facets, Prism Sky and Prism Glass add prism beams, and Sovereign Amethyst and Sovereign Plum add amethyst crystals. Header patterns show on the profile banner, while panel and card patterns show on those surfaces across Nativ; form fields and the Customize window keep the solid color so text and swatches stay clear. The pattern stays off until ticked and only shows for the selected rare color. High-rank badges also unlock profile name colors: Five Years, Posting Legend, 1,000 comments, 500 community posts, and 100 Daily Pictures give a solid color, and Ten Years, Posting Luminary, 10,000 comments, 1,000 community posts, and 365 Daily Pictures replace it with the same color and a shine. Founder Gold also has a shine. Unearned options stay hidden in Customize for normal accounts, and each earned upgrade takes the place of the solid color below it. The Founder account can use both the solid colors and their shine upgrades. Colors chosen in Customize stay while you move between pages and reset when the page is refreshed.
- Profile music searches the Audius catalog for tracks with commercial-use licenses (CC BY, CC BY-SA, or CC BY-ND). Results drop All Rights Reserved, NonCommercial, gated, and non-streamable tracks before a small in-memory cache. Choosing a track saves only its track ID, title, artist, canonical Audius URL, and license label in this browser. The profile and floating players stream from Audius and show linked artist and license credit.
- The signed-in profile name color is shared across supported profile, post, and comment surfaces.
- Verified badges support Verified (blue), Verified Creator (green), and Founder (gold) variants.
- Unverified accounts can start paid identity verification in Account settings (`/settings`). The screen states the one-time $3 fee up front: "We charge a one-time $3 fee strictly to cover third-party identity verification costs and prevent spam. We never profit from or store your ID." A checkout step explains the One-Strike rule in a required checkbox before payment: verification permanently locks the profile to the legal name, and if the account is banned for violating the Terms, the fee is non-refundable and the identity cannot be used to verify a new account. The KYC partner window opens only after payment succeeds, or when resuming a paid check. In production, the partner collects the government ID and selfie and returns only `verified_name` and a non-reversible deduplication fingerprint. On success, the account gets the blue Verified badge, its display name locks to the vendor's verified name, and Nativ saves only that name, the fingerprint, and the $3 payment receipt. Raw ID numbers, photos, and selfies are never collected or stored. A deduplication fingerprint can verify only one Nativ account.
- Experimental gold root artwork grows from beneath the logo through the page background.

### Admin and moderation

- `/admin` is open only to Calvin's primary founder account (`calvin@nativ.app`). Other signed-in accounts see an access-denied message, signed-out visitors see a sign-in prompt, and the gold Admin links show only for the founder account.
- Founder badges: the founder can give a Founder badge to another account or remove it. A granted account gets the gold Founder seal and Founder profile badge; removing the badge returns the account to its earlier verification. The primary founder badge cannot be removed.
- Site Moderators: the founder can assign another account as a Site Moderator or remove the role. The role does not change the account's profile at all. Assigned Site Moderators get silver Moderator links in the header, floating navigation, account settings, and login page, and can open `/moderator`. That page only has the warn and ban tools.
- Warnings and bans: the founder (in `/admin`) and Site Moderators (in `/moderator`) can give an account a warning with a reason or ban it. Warnings show a banner across the site for that account, and Account settings shows the account standing with the warning count and each reason. Banned accounts cannot sign in, and any active session is signed out. When a banned account tries to sign in, the site does not sign them in and sends them to `/ban-appeal` instead. The appeal page lets them send a reason to the admins, and submitted appeals show in the Ban appeals section in `/admin`. Only the founder can remove a ban, in `/admin`. Site Moderators cannot warn or ban themselves, the founder, or other Site Moderators. The primary founder account is protected.
- Ad rotation: the ad rotation section has three slots: Banner ad (728 × 90 px at the top of the site on screens wider than 800 px, with a width that scales up to the center content column width), Sidebar ads (300 px wide in the left and right rails on screens wider than 1100 px, with a height from 250 to 750 px), and Mobile sized ad (320 × 50 px at the top of the site on screens 800 px wide or less, and in the lower sidebar spot on Following on screens 1100 px wide or less; on Discovery at those widths only the ad directly below the nav bar shows). Each slot has its own rotation and its own live 24-hour day graphic showing used and available hours based on the active ads, with a warning when ads go over 24 hours.
- The founder can upload PNG, JPG, or WebP ad images up to 10 MB into a chosen slot, set each ad's time in hours (0.01 to 24), turn ads on or off, add an optional destination link, and remove uploaded ads. Banner uploads must be at least 728 × 90 px; at 90 px tall, ads can be 728 to 1920 px wide, such as 728 × 90 px, 970 × 90 px, or 1456 × 180 px, and the site caps desktop width at the center content column. Mobile uploads must be at least 320 × 50 px and match its ratio; larger images with the same ratio are accepted, such as 640 × 100 px. Sidebar uploads must be at least 300 px wide; at 300 px wide, the image height can be 250 to 750 px, and larger images with the same ratio are accepted, such as 600 × 1500 px. Each slot allows up to 10 ads and keeps the built-in Spartan War Games ad as a fallback. Saved rotations from the earlier single-list or seconds models are converted: old uploads move to the Banner ad slot, and old times convert to hours.

### Daily Picture and communities

- Daily Picture page with one notification per day at a time that is not shown before it arrives. Until the notification opens today's picture, the page features yesterday's pictures. It has a camera-first photo share with an optional caption, and responses from people you follow whose photos stay hidden until you share yours. Each Daily Picture post shows how long after the notification it was shared. On a phone, **Take today's picture** opens the camera. On a computer, it offers the camera or a screenshot capture where you pick a screen or window and drag a box over the part to keep. Click a Daily Picture to view it larger. Profiles show a Daily Picture section for people who posted today; photos from people you follow stay hidden until you share yours.
- The Daily Picture notification shows only while signed in, and only for accounts that existed when today's notification opened. An account created after that time starts seeing the notification the next day. Accounts saved before creation times were recorded count as existing accounts. Dismissing it is saved for that account.
- Community directory with search, topic categories, joined and discover sections, and sample community pages. Each community has its own composer with the same emoji, image, poll, and tag tools as the Following composer, plus its own post feed. Community posts appear on the community page and in Following for community members only; in Following they carry a community badge, and they never appear on Discovery.
- Community creation page is currently a draft UI; it does not create or persist a community.

### Mail

- Private mail with Inbox and Sent folders. A new letter starts a long thread with one member, replies stay in that thread, and unread counts show on the header mail icon. The To box searches the people you follow by name or username. Threads show the newest letter at the top, with a post-style message composer above the letters that has an emote picker, image attachments, and tags but no polls. Seeded demo accounts have sample threads.

### Shared experience

- Responsive navigation across Following, Discovery, Communities, and Daily Picture.
- Light and dark themes.
- Shared visual styling, including the Nativ logo and background artwork.
- Reusable advertising placements across the shell and page rails. Each ad carries the message "Ads help keep Nativ running" with a "Go ad-free!" link to `/settings#ad-free`. The admin area (`/admin`) manages the three ad rotation slots (banner, sidebar, and mobile) with separate hours-based rotations; the built-in Spartan War Games ad remains the fallback in each slot.
- Ad-free weekly plan in Account settings: users can pay $0.99 per week (simulated payment in a pop-up, no real charge) to hide top banner, sidebar, and page-rail ads. Subscribers can opt in to still see sponsored posts in Discovery; by default those sponsored posts are hidden for them. Free and signed-out visitors see the sponsored Discovery post. A demo plan lasts 7 days in this browser. Canceling stops the plan from renewing, but ad-free stays on through the paid week.
- Top banner ad slots start at 728 × 90 px on desktop (>800 px), keep their ratio with 90 px as the tallest height, and are capped at the center content column width (so they can grow up to that width or scale down when the column is narrower). Banner uploads can be 728 to 1920 px wide at 90 px tall. On mobile (≤800 px, including phones), the top banner is 320 × 50 px. Sidebar ad slots are 300 px wide in the desktop rails, and uploaded sidebar ads can be 250 to 750 px tall. When the layout stacks (≤1100 px), the upper side-banner ad is hidden, Following keeps its lower side banner in the horizontal 320 × 50 px mobile banner shape, and Discovery hides both rail ads.
- Mobile pages show at most two ads: the top banner under the navigation and one bottom banner. Discovery shows only the ad directly below the nav bar on stacked and mobile layouts (≤1100 px). The 320 × 50 slots stay exact down to a 360 px viewport and scale down in proportion below that.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Following feed and post composer; signed-out visitors go to the sign-up page |
| `/discovery` | Interest-ranked discovery feed |
| `/admin` | Founder-only admin tools for Founder badges, Site Moderators, warnings and bans, ban appeals, and the ad rotation |
| `/moderator` | Site Moderator tools for warnings and bans |
| `/ban-appeal` | Ban appeal page for banned accounts, without signing in |
| `/profile` | Your profile; use `?user=<id-or-username>` to view a demo profile (for example, `/profile?user=user-4` for Field Notes) |
| `/login` | Client-side demo sign-in and account creation; sign-in uses the email, and account creation asks for a username and display name. First-time visitors start on the sign-up view; `?signin=1` opens the sign-in view |
| `/mail` | Private mail inbox, sent letters, and long threads |
| `/communities` | Searchable community directory |
| `/communities/new` | Community creation draft |
| `/communities/[slug]` | Sample community detail page |
| `/daily-picture` | Daily Picture gallery and photo capture |

## API routes

The app includes prototype route handlers for registration and login, feed data, profile data, the daily picture, and the community directory:

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/feed`
- `GET /api/profile`
- `GET /api/daily-picture`
- `GET /api/communities`

These handlers are not a complete production backend. Most return demo data. The authentication helper stores users in a process-local in-memory map and hashes passwords, but there is no database, session/token system, or durable account storage.

The UI login is separate from those handlers and works on the static export. `/login` keeps a demo session in `localStorage` (the email only, never the password) and restores the account from it. Created accounts also store their chosen username, display name, and creation time in the browser, and email-only sign-ins record when the account was first seen. The founder and other verified demo emails in `src/lib/auth-session.ts` sign in as their verified accounts; every other email signs in as an unverified account. Creating an account requires a new email (not a demo email), a unique username, and a display name. Usernames cannot be changed. Display names can be changed in Account settings only until the account is verified. Posting, commenting, reposting, Daily Picture photos, and community creation require a session; the feed, discovery, communities, and the Daily Picture page stay readable while signed out. The demo follow graph is seeded for the demo accounts (the founder keeps the fixture follows) and starts empty for new email accounts. Every signed-in account can follow or unfollow people, which affects followers-only content and profile connection counts while that account is signed in; the changes persist for the browser tab and reset when the account signs out. The `POST` API handlers (`/api/auth/register` and `/api/auth/login`) remain `next dev` only.

## Prototype boundaries

- Profile music choices are stored in `localStorage` (`nativ-demo-profile-music`), and the shared play state and volume are stored in `nativ-demo-profile-music-playback`. Because the site is a static export on GitHub Pages, catalog searches and audio streams go from the browser directly to Audius read-only endpoints; there is no backend proxy. Read-only requests work without a key, and the optional `NEXT_PUBLIC_AUDIUS_API_KEY` is public in the browser and only raises rate limits. Do not put an Audius bearer token or API secret in client code.
- Admin and moderation tools are a browser-local prototype: Founder badge grants (`nativ-demo-founder-grants`), the ad rotation (`nativ-demo-ad-rotation`), Site Moderator roles (`nativ-demo-site-moderators`), warnings (`nativ-demo-site-warnings`), bans (`nativ-demo-site-bans`), and ban appeals (`nativ-demo-site-ban-appeals`) are stored in `localStorage`. Access checks and mutation guards run in the browser, so this is not production security and does not protect against a user editing browser storage. In production these tools need server-side authentication, authorization, and storage.

- Demo accounts, feed content, community membership, yesterday's Daily Picture photos, today's demo Daily Picture responses, and badge assignments are used throughout the app. Profile post history includes the seeded Discovery posts for each account, so the Posts count covers all of that account's content. Verified Creator large-following eligibility uses seeded demo follower audiences, separate from the live profile follower counts. The profile's Show more posts button loads another page automatically when it reaches the viewport while the page is open and online.
- Identity verification is a browser-local prototype, not a real payment or identity-verification service. The demo checkout charges no card, and the partner modal simulates the vendor's secure window in the browser. It collects no ID photo, selfie, or ID number; it returns a sample `verified_name` and a stable one-way `dedup_fingerprint` derived from that demo name, so the same demo name cannot verify two accounts in the same browser (a real vendor must derive the fingerprint from the identity document, not the name). Pending paid checks are stored in `nativ-demo-identity-payments` so a closed check can be resumed without paying again. Verified records in `nativ-demo-identity-verifications` hold the account id, partner id, verified name, deduplication fingerprint, payment receipt, and verification date. The receipt records the amount, payment reference, payment time, and One-Strike acceptance time. No raw ID data or card details are saved, and nothing is sent to a server. Records from the earlier free ID-photo prototype are removed on startup; they are also ignored if browser storage cannot be changed. Because there is no server or real vendor, duplicate detection and payment success are enforced only in this browser and are not production security boundaries.
- The ad-free weekly plan is a browser-local demo, not a real subscription service. A pop-up payment sheet simulates checkout, and it stores a $0.99 weekly plan record in `nativ-demo-ad-free` for each account; no card or payment details are collected and no charge is made. Each plan lasts 7 days. Canceling records `canceledAt` and stops renewal, but ad-free stays active until the end of the paid 7-day week; ads return when that week ends. Ad-free status, hidden ads, and the Discovery sponsored-post opt-in are enforced only in this browser. A production version must check subscription and renewal status with a billing provider on the server.
- Mail and uploaded profile pictures are stored in this browser and stay through reloads. Accounts that sign in on the same browser can exchange mail and see the saved pictures for those accounts, but mail is not delivered to real email addresses and pictures do not leave this browser.
- Interactive post and profile changes are client-side prototype state; they reset on refresh and are not synchronized across users. A Daily Picture post belongs to one account and day, stays while you move between pages, and resets on refresh. Follows and community joins persist per account in this browser tab, and follows reset on sign-out.
- The API login and registration endpoints are not connected to a durable identity system. The `/login` page is a client-side prototype session, so the stored email is not a security boundary and should not be treated as authentication.
- Community creation, moderation, access requests, event tracking, background push notifications, and production recommendation infrastructure are not implemented. Daily Picture reminders appear in the app while it is open; they do not arrive when the app is closed.
- Computer camera previews and screenshot clips use the browser's camera and screen-sharing permissions. The browser asks for permission, and screen sharing stops as soon as the clip is taken. A phone opens its camera through the browser's camera input.
- Profile badges and cosmetics use the rules below. Seeded demo accounts keep demo badge history and assignments. For the signed-in account, rules that can be measured use live activity in this browser: account age, posts, comments, community posts, Daily Pictures shared while the app stays open, and the ad-free plan. Hidden badge choices are stored per account in `nativ-demo-profile-hidden-badges`.
- Founding Member (first 1,000 members) and Early Supporter (first 100 subscribers) ranks are not tracked yet, so those badges and their unlock colors are seeded for demo accounts only. Founder is assigned by Nativ. The Early Member cutoff (`2026-01-01`) has passed, so the badge shows as closed for accounts that joined later.
- The 7-day demo ad-free plan does not track subscription time across plans, so One Month Supporting, One Year Supporting, and Three Years Supporting are not earnable yet. The Founder badge rules list marks these badges with a short note, and the colors that need these badges show the same note to the Founder account.
- Cosmetics are not purchasable. Event eligibility and free-promotion grants are represented in the catalog model but have no connected grant workflow.

### Color schemes and unlock rules

On your own profile, select **Customize** to turn on edit mode. In edit mode, each customizable area is a click target: the name, header, main panel, cards, and profile music each open a pop-up for that area only, and the button changes to **Save**. Select **Save** to leave edit mode. On an empty profile music card, **Add** opens the music pop-up without turning on edit mode. Profile name, header, main panel, and card and div colors are chosen separately. Everyone starts with a small set of colors. Every other color is locked and stays hidden in the customizer until it unlocks. Only the Founder account sees every color option and its unlock rule: each option shows its rule, and hovering over or focusing a color shows what unlocks it. The header color also gives the author's comments a muted background in that color, the main panel color applies to main panels, ad spaces, and input boxes across Nativ, and the card and div color applies to posts, cards, sidebar boxes, and other divs.

- **Free starter colors:** Nativ name color; Nativ, Sunset, and Lavender headers; and Nativ and Azure Mist (blue tint) for main panels and card and div colors.
- **Colors unlocked by rules:** every other released color needs the badge, age, event, or thank-you rule in the table below. The table lists whether each color applies to the profile name, header, main panels, or card and div colors.

| Color | Unlock rule |
| --- | --- |
| Founder Gold name with a shine and header | Founder badge: Chosen by Nativ as a founder |
| One-Year Sage name | Unlocks at 1 year on Nativ (account age); the Founder account sees the rule and the days to go |
| Aurora header; Golden Veil (yellow tint) main panels and card and div colors | One Year badge: Have an account for 1 full year |
| Five-Year Silver name; Golden Hour header; Golden Ochre (yellow solid) main panels and card and div colors | Five Years badge: Have an account for 5 full years |
| Crimson Mist (red tint) main panels and card and div colors | First Conversation badge: Post 1 comment |
| Crimson Velvet (red solid) main panels and card and div colors | Active Conversationalist badge: Post 50 comments |
| Crimson Current header | Conversation Regular badge: Post 250 comments |
| Citrus Glow (orange tint) main panels and card and div colors | First Post badge: Publish 1 original post |
| Citrus Clay (orange solid) main panels and card and div colors | Posting Regular badge: Publish 100 original posts |
| Citrus Ember header | Posting Veteran badge: Publish 1,000 original posts |
| Ten-K Coral name | Posting Legend badge: Publish 10,000 original posts |
| Verdant Mist (green tint) main panels and card and div colors | Community Member badge: Post in a community for the first time |
| Verdant Grove (green solid) main panels and card and div colors | Community Regular badge: Post in communities 25 times |
| Verdant Tide header | Community Contributor badge: Post in communities 100 times |
| Azure Slate (blue solid) main panels and card and div colors | First Daily Picture badge: Share 1 Daily Picture |
| Azure Drift header | Daily Picture Regular badge: Share 7 Daily Pictures |
| Amethyst Mist (purple tint) main panels and card and div colors | Ad-Free Supporter badge: Have an active ad-free subscription |
| Amethyst Stone (purple solid) main panels and card and div colors | One Month Supporting badge: Keep a subscription for 30 days |
| Amethyst Haze header | One Year Supporting badge: Keep a subscription for 365 days |
| Founding Midnight main panels | Founding Member badge: Join as one of the first 1,000 members |
| Supporter Plum card and div colors | Early Supporter badge: Subscribe as one of the first 100 subscribers |
| Decade Silver name with a shine, Deep Cosmos header, Cosmic Glass card and div colors | Ten Years badge: Have an account for 10 full years |
| Solar Coral name with a shine; Solar Flare header; Solar Forge main panels | Posting Luminary badge: Publish 50,000 original posts |
| Legend Violet name; Velvet Dusk header; Velvet Throne main panels | Conversation Legend badge: Post 1,000 comments |
| Luminary Violet name with a shine | Conversation Luminary badge: Post 10,000 comments |
| Pillar Jade name; Emerald Crown header; Emerald Keep main panels | Community Pillar badge: Post in communities 500 times |
| Cornerstone Jade name with a shine | Community Cornerstone badge: Post in communities 1,000 times |
| Legend Azure name; Prism Sky header; Prism Glass card and div colors | Daily Picture Legend badge: Share 100 Daily Pictures |
| Luminary Azure name with a shine | Daily Picture Luminary badge: Share 365 Daily Pictures |
| Sovereign Amethyst header, Sovereign Plum card and div colors | Three Years Supporting badge: Keep a subscription for 1,095 days |
| Launch Event Gradient header | Unlocks during the Nativ launch event |
| Community Thank-You Tint main panels and card and div colors | Given by Nativ as a community thank-you |

Founding Member, Early Supporter, One Month Supporting, One Year Supporting, and Three Years Supporting are not tracked live yet. Their colors stay locked for normal accounts and stay hidden in normal customization. The Founder account sees them and the same note as the badge rules list next to the rule. Seeded demo accounts keep demo badge assignments that match their colors. Launch Event Gradient and Community Thank-You Tint are visible only to the Founder account with their rules; event eligibility and free-promotion grants are represented in the catalog model, but no event or grant workflow is connected yet. Normal customization shows only unlocked colors. The Founder account sees every option, including locked colors and all top-rank name colors, and can use them. When a normal account earns a top-rank name color, it replaces the solid color below it: Decade Silver replaces Five-Year Silver, Solar Coral replaces Ten-K Coral, Luminary Violet replaces Legend Violet, Cornerstone Jade replaces Pillar Jade, and Luminary Azure replaces Legend Azure. Only colors marked unreleased in the catalog stay hidden and appear with the developer preview. Solid panel colors are darker in dark mode and lighter in light mode so secondary text stays readable on every panel and div. Founder Gold and top-rank name colors use their solid base color and a soft, fast pulsing glow behind each letter. The glow stays behind the letters, so the name color stays clear. The animation stops when the device asks for reduced motion.

### Badge rules

Badges unlock automatically when their rule is met:

| Badge | Rule |
| --- | --- |
| Early Member | Join before January 1, 2026 |
| One Year / Five Years / Ten Years | Have an account for 1 / 5 / 10 full years |
| First Post / Posting Regular / Posting Veteran / Posting Legend / Posting Luminary | Publish 1, 100, 1,000, 10,000, or 50,000 original posts |
| First Conversation / Active Conversationalist / Conversation Regular / Conversation Legend / Conversation Luminary | Post 1 / 50 / 250 / 1,000 / 10,000 comments |
| Community Member / Community Regular / Community Contributor / Community Pillar / Community Cornerstone | Post in a community 1 / 25 / 100 / 500 / 1,000 times |
| First Daily Picture / Daily Picture Regular / Daily Picture Veteran / Daily Picture Legend / Daily Picture Luminary | Share 1 / 7 / 30 / 100 / 365 Daily Pictures |
| Founder | Chosen by Nativ as a founder |
| Founding Member | Join as one of the first 1,000 members |
| Early Supporter | Subscribe as one of the first 100 subscribers |
| Ad-Free Supporter | Have an active ad-free subscription |
| One Month / One Year / Three Years Supporting | Keep a subscription for 30 / 365 / 1,095 days |

Only the primary Founder account sees the badge rules list with every badge's exact rule, tied color rewards, and notes. The Founder account has every badge and every released cosmetic option unlocked for debugging, so each rule row is marked Unlocked instead of showing progress. The list marks badges whose rules have closed or are not tracked yet (Early Member, Founding Member, Early Supporter, One Month Supporting, One Year Supporting, and Three Years Supporting) with a short note. This debug state is local to the Founder's own signed-in view in this browser; other accounts who open the Founder profile keep the seeded demo badge history. Normal accounts see only their earned badges and no badge rules, rewards, or progress. The thresholds are product rules for this prototype. Comment counts include posted comments in this browser session rather than edits, and Daily Picture counts use the current day's share in this browser session. Seeded demo accounts use demo post totals and assignments.

To preview unreleased colors during development, set `NATIV_PROFILE_COSMETICS_PREVIEW=1` before starting the app:

```powershell
$env:NATIV_PROFILE_COSMETICS_PREVIEW = "1"
npm run dev
```

The preview controls are enabled only in development and only for the primary Founder account. On your own profile, select **Customize**, then click a customizable area (name, header, main panel, cards, or music) to open its customization pop-up, and select **Show developer preview controls** to show statuses and the ability to apply unreleased colors temporarily. Hiding the controls or closing the pop-up clears those previews. The preview flag is server-checked and does not grant production rewards. Unreleased colors, if added later, appear only in this catalog.

## Technology

- Next.js App Router
- React
- TypeScript
- Global CSS
- Vitest
- Zod for API request validation
- `bcryptjs` for prototype password hashing

The Next.js app and `src` directory are at the repository root. The `@/` alias resolves to `src`.

## Local development

Requires Node.js and npm.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Profile music uses Audius read-only endpoints and works without a key. To use a free Audius API key for higher rate limits, set `NEXT_PUBLIC_AUDIUS_API_KEY` before building or starting the app. Do not set an Audius bearer token or API secret in a public environment variable.

## Validation

```bash
npm test
npm run typecheck
npm run build
```

`npm run build` makes the server build used by Freebuff Sites. Set `NATIV_STATIC_EXPORT=1` to make the static export in `out/` that the GitHub Pages workflow deploys. The static export serves the app under `/Nativ`; the server build serves it at the site root.

Keep Next.js on 16.4.x while Freebuff Sites uses `@opennextjs/cloudflare` 1.20.12. Next.js 16.5.x breaks that adapter's Worker build. Test the published site again after any Next.js upgrade.
