# CampusConnect v2 — Firebase setup (do these once)

Keep your existing `firebase-config.js` (it has YOUR real values). Do not overwrite it.

1. **Authentication → Sign-in method:** enable **Google** and **Email/Password**. You can disable Anonymous.
2. **Firestore Database → Rules:** replace everything with the contents of `firestore.rules`, then **Publish**.
3. **Authentication → Settings → Authorized domains:** make sure `gausieeyy.github.io` (and your Netlify domain) are listed. Google login fails without this.
4. Upload `index.html`, `style.css`, `script.js`, `firestore.rules`, `FIREBASE_SETUP.md` to GitHub (replace old ones). Wait ~1 minute, hard-refresh the site.
5. Test with two accounts: A posts an item, B opens it and sends a message, A replies in Messages. B must NOT see Edit/Recover buttons on A's item.

If a query asks for an index in the browser console, click the link it prints; Firestore creates it in one click.
