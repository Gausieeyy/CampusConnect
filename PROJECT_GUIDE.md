# CampusConnect v2 — Project Guide (for explaining to your professor)

## 1. One-line summary
A website where logged-in students post lost/found items, search them, chat privately, and the poster alone controls their post.

## 2. How the pieces fit (the "architecture")
- **Frontend** (runs in the browser): `index.html` = structure, `style.css` = looks, `script.js` = behaviour.
- **Backend as a service: Firebase.** We wrote no server. Firebase gives us:
  - **Authentication** – accounts (Google or email+password).
  - **Firestore** – a cloud database with two collections: `listings` and `messages`.
  - **Security Rules** (`firestore.rules`) – the database's own guard.
- **Hosting:** GitHub Pages serves the static files.

## 3. Key concepts to know
- **Authentication vs authorization.** Auth = *who are you* (login). Authorization = *what may you do* (rules).
- **Why owner-only works now:** each listing stores `createdBy` = the poster's permanent user ID (uid). Rules say: update/delete allowed only if `resource.data.createdBy == request.auth.uid`. Hiding a button in JavaScript is NOT security because anyone can edit page code; the rule runs on Google's servers, so it can't be bypassed. The old version used anonymous login, so the "owner" was just a browser and was lost on clearing data.
- **Live sync:** `onSnapshot` makes Firestore push changes to every open browser instantly.
- **Privacy in messaging:** a message stores `participants:[ownerUid, askerUid]`. Rules let only those two read it; the rule also checks the listing's real owner is one of them, so nobody can spam a stranger. Phone numbers are no longer public.
- **XSS protection:** `escapeHTML` converts `<script>` etc. to harmless text before displaying user input.
- **Photos:** resized in the browser with a `<canvas>` to ~640px JPEG, stored as text (base64) inside the listing. Rules cap it at ~180 KB. Simple, but a larger system would use Firebase Storage.
- **Single-page app:** all pages are in one HTML file; `navigate()` shows one and hides the rest.
- **Event delegation:** one click listener reads `data-*` attributes on buttons instead of many listeners.

## 4. What changed from v1 (and why)
| Problem in v1 | Fix in v2 |
|---|---|
| Anonymous login, identity lost per browser | Google + email accounts |
| Fake demo items mixed with real data | Removed; real data only |
| Public WhatsApp number | Private in-app chat |
| Photo only previewed | Compressed and saved |
| Owner could only mark recovered | Edit, delete, recover; "My items" dashboard |
| Rules only covered recover | Rules cover create/edit/delete/messages |

## 5. Honest limitations (say these first; examiners like honesty)
- Anyone can create an account; no college-email verification yet.
- No admin moderation or report-abuse button.
- Photos stored in the database (size-limited).
- No notifications for new messages.
- Firebase free-tier limits apply.

## 6. Future scope
College-email-only signup, admin role, notifications, matching lost↔found automatically, QR codes at help desks.

## 7. Viva Q&A
**Q: Why Firebase and not your own server?** Faster and safer for a first-year project; it gives login, a database and rules without running servers. Trade-off: dependence on Google.
**Q: How do you ensure only the owner edits?** Rules compare the stored `createdBy` to the logged-in user's uid on Google's servers.
**Q: Is the Firebase API key in the code a leak?** No. It only identifies the project; security comes from Auth + Rules.
**Q: What if someone tries to hack the page?** They can change page code, but cannot get past the rules.
**Q: How do two users chat privately?** Messages carry both user IDs; rules allow only those two to read.
**Q: What is a database collection/document?** Collection = table-like group; document = one record (a listing or message).
**Q: What is async/await?** Network calls take time; `await` pauses that function until the answer arrives without freezing the page.
**Q: Biggest challenge?** Moving from "browser identity" to real accounts, and learning to write security rules.
