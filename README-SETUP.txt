SHIVAGAME ADMIN PANEL - SETUP (GitHub main branch)

FILES
- index.html: your existing site plus support for games.json.
- admin.html: admin interface.
- worker.js: Cloudflare Worker API.
- games.json: starts empty; Worker returns [] if it does not exist.

IMPORTANT
1. Upload index.html and admin.html to the ROOT of GitHub repository ramnareshm640-web/Shiva-Maurya, branch main.
2. Create a Cloudflare Worker and paste worker.js into it. Deploy it.
3. In Worker Settings -> Variables and Secrets, add TWO secrets:
   ADMIN_PASSWORD = choose a long unique password
   GH_TOKEN = a GitHub fine-grained personal access token
4. GitHub token permissions: only repository Shiva-Maurya; Contents = Read and write. Do not share the token or put it in HTML.
5. In worker.js, verify OWNER, REPO, BRANCH and SITE_ORIGIN match your repository/site. They are already set for the details supplied.
6. Worker CORS currently allows shiva-maurya.pages.dev and ramnareshm640-web.github.io. If you use a different domain, update SITE_ORIGIN/allowed list.
7. Open https://shiva-maurya.pages.dev/admin.html. Enter Worker URL and ADMIN_PASSWORD.
8. Add a game with its HTTPS URL and optional HTTPS image URL, then Publish. Cloudflare Pages should deploy the GitHub commit automatically if connected to this repo.

ANALYTICS
Enable Cloudflare Web Analytics for the Pages site and use Cloudflare dashboard -> Web Analytics to view real visitors and page views. This version links to Cloudflare analytics; it does not pretend to show visitor counts inside the panel.

NOTES
- Admin-added games are saved in games.json and shown in an extra-games area on the homepage. Existing built-in games/cards are not modified.
- Use full HTTPS URLs for game and image assets.
- Never paste GH_TOKEN into admin.html or index.html.
- Protect admin.html access if desired with Cloudflare Access as an additional security layer.
