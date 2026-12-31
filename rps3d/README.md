# RPS 3D

Files: `index.html` (frontend), `config.js` (your settings), `database.rules.json` (server-side security).

## Firebase setup
1. At console.firebase.google.com create a project.
2. Build > Authentication > Get started > Sign-in method: enable **Anonymous**.
3. Build > Realtime Database > Create database (locked mode).
4. In the Rules tab, paste all of `database.rules.json` and Publish.
5. Project settings > Your apps > Web (</>): register, then copy apiKey, authDomain, databaseURL, projectId and appId into `config.js`. If databaseURL is missing, copy it from the Realtime Database page.
6. Authentication > Settings > Authorized domains: add `yourname.github.io` and your own domain.

## GitHub Pages
Upload the files to a repository, then Settings > Pages > Deploy from a branch > main / root.

## Security
The web config is public by design. The rules block changing a move, reading the opponent's move before you submit, and a third player joining. Each browser works out the result from the two locked moves. Stats are stored on the device, so they can be edited by their owner. Any signed-in user can write to the matchmaking queue, so enable App Check before a large launch. Old rooms are not deleted automatically.

## Test before publishing
Open the site in a normal window and a private window (two different players). Try a private room, the invite link, matchmaking, a refresh mid-match and a rematch.
