
const OWNER = "ramnareshm640-web";
const REPO = "Shiva-Maurya";
const BRANCH = "main";
const FILE_PATH = "games.json";

const SITE_ORIGIN = "https://shiva-maurya.pages.dev";

function cors(origin) {
  const allowed = [
    SITE_ORIGIN,
    "https://ramnareshm640-web.github.io"
  ];

  const ok = allowed.includes(origin)
    ? origin
    : SITE_ORIGIN;

  return {
    "Access-Control-Allow-Origin": ok,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, X-Admin-Password",
    "Vary": "Origin"
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...cors(origin)
    }
  });
}

// GitHub API request
async function github(path, env, init = {}) {
  if (!env.GH_TOKEN) {
    throw new Error("GH_TOKEN secret is missing");
  }

  return fetch(
    `https://api.github.com/repos/${OWNER}/${REPO}/contents/${path}`,
    {
      ...init,
      headers: {
        "Accept": "application/vnd.github+json",
        "Authorization": `Bearer ${env.GH_TOKEN}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
        ...(init.headers || {})
      }
    }
  );
}

// Safe GitHub error response
async function githubError(response) {
  let message = "GitHub API request failed";

  try {
    const data = await response.json();

    if (data.message) {
      message = data.message;
    }
  } catch {}

  return {
    error: "GitHub API error",
    status: response.status,
    message
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";

    // CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: cors(origin)
      });
    }

    // Health check
    if (url.pathname === "/health") {
      return json({ ok: true }, 200, origin);
    }

    // Only /games API
    if (url.pathname !== "/games") {
      return json({ error: "Not found" }, 404, origin);
    }

    try {

      // GET games
      if (request.method === "GET") {
        const r = await github(FILE_PATH, env);

        if (r.status === 404) {
          return json({ games: [] }, 200, origin);
        }

        if (!r.ok) {
          return json(
            await githubError(r),
            502,
            origin
          );
        }

        const data = await r.json();

        try {
          const decoded = decodeURIComponent(
            escape(
              atob(data.content.replace(/\n/g, ""))
            )
          );

          const games = JSON.parse(decoded);

          if (!Array.isArray(games)) {
            return json({
              error: "games.json must contain an array"
            }, 500, origin);
          }

          return json({
            games,
            sha: data.sha
          }, 200, origin);

        } catch {
          return json({
            error: "games.json is invalid JSON"
          }, 500, origin);
        }
      }

      // POST publish games
      if (request.method === "POST") {

        if (!env.ADMIN_PASSWORD) {
          return json({
            error: "ADMIN_PASSWORD secret is missing"
          }, 500, origin);
        }

        if (!env.GH_TOKEN) {
          return json({
            error: "GH_TOKEN secret is missing"
          }, 500, origin);
        }

        const password =
          request.headers.get("X-Admin-Password") || "";

        if (password !== env.ADMIN_PASSWORD) {
          return json({
            error: "Wrong admin password"
          }, 401, origin);
        }

        let body;

        try {
          body = await request.json();
        } catch {
          return json({
            error: "Invalid JSON request"
          }, 400, origin);
        }

        if (
          !Array.isArray(body.games) ||
          body.games.length > 200
        ) {
          return json({
            error: "Invalid games list"
          }, 400, origin);
        }

        // Validate games
        for (const game of body.games) {
          if (
            !game ||
            typeof game.name !== "string" ||
            typeof game.url !== "string" ||
            !/^https:\/\//i.test(game.url) ||
            (
              game.image &&
              !/^https:\/\//i.test(game.image)
            )
          ) {
            return json({
              error: "Each game needs a name and HTTPS game URL; image must be HTTPS too."
            }, 400, origin);
          }
        }

        // Get current file SHA
        const current = await github(FILE_PATH, env);

        let sha;

        if (current.ok) {
          const currentData = await current.json();
          sha = currentData.sha;

        } else if (current.status !== 404) {
          return json(
            await githubError(current),
            502,
            origin
          );
        }

        // Encode games.json
        const content = btoa(
          unescape(
            encodeURIComponent(
              JSON.stringify(body.games, null, 2)
            )
          )
        );

        // Save to GitHub
        const save = await github(FILE_PATH, env, {
          method: "PUT",
          body: JSON.stringify({
            message: "Update SHIVAGAME game catalog from Admin Panel",
            content,
            branch: BRANCH,
            ...(sha ? { sha } : {})
          })
        });

        if (!save.ok) {
          return json(
            await githubError(save),
            502,
            origin
          );
        }

        return json({
          ok: true,
          message: "Published to GitHub main branch. Cloudflare Pages will deploy from the repository."
        }, 200, origin);
      }

      return json({
        error: "Method not allowed"
      }, 405, origin);

    } catch (error) {
      return json({
        error: "Worker internal error",
        message: error.message
      }, 500, origin);
    }
  }
};
