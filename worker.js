const OWNER = "ramnareshm640-web";
const REPO = "Shiva-Maurya";
const BRANCH = "main";
const FILE_PATH = "games.json";
const SITE_ORIGIN = "https://shiva-maurya.pages.dev";

function cors(origin) {
  const allowed = [SITE_ORIGIN, "https://ramnareshm640-web.github.io"];
  const ok = allowed.includes(origin) ? origin : SITE_ORIGIN;
  return {
    "Access-Control-Allow-Origin": ok,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Admin-Password",
    "Vary": "Origin"
  };
}
function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status, headers: { "Content-Type":"application/json; charset=utf-8", ...cors(origin) }
  });
}
async function github(path, env, init={}) {
  return fetch("https://api.github.com/repos/"+OWNER+"/"+REPO+"/contents/"+path, {
    ...init,
    headers: {
      "Accept":"application/vnd.github+json",
      "Authorization":"Bearer "+env.GH_TOKEN,
      "X-GitHub-Api-Version":"2022-11-28",
      "Content-Type":"application/json",
      ...(init.headers||{})
    }
  });
}
export default {
 async fetch(request, env) {
  const url=new URL(request.url), origin=request.headers.get("Origin")||"";
  if(request.method==="OPTIONS") return new Response(null,{headers:cors(origin)});
  if(url.pathname==="/health") return json({ok:true},200,origin);
  if(url.pathname!=="/games") return json({error:"Not found"},404,origin);
  if(request.method==="GET") {
    const r=await github(FILE_PATH,env);
    if(r.status===404) return json({games:[]},200,origin);
    if(!r.ok) return json({error:"GitHub read failed"},502,origin);
    const d=await r.json();
    try { return json({games:JSON.parse(decodeURIComponent(escape(atob(d.content.replace(/\n/g,""))))),sha:d.sha},200,origin); }
    catch { return json({error:"games.json is invalid"},500,origin); }
  }
  if(request.method==="POST") {
    const password=request.headers.get("X-Admin-Password")||"";
    if(!env.ADMIN_PASSWORD || password!==env.ADMIN_PASSWORD) return json({error:"Wrong admin password"},401,origin);
    let body; try { body=await request.json(); } catch { return json({error:"Invalid JSON"},400,origin); }
    if(!Array.isArray(body.games) || body.games.length>200) return json({error:"Invalid games list"},400,origin);
    for(const g of body.games) {
      if(!g || typeof g.name!=="string" || typeof g.url!=="string" ||
         !/^https:\/\//i.test(g.url) || (g.image && !/^https:\/\//i.test(g.image)))
        return json({error:"Each game needs a name and HTTPS game URL; image must be HTTPS too."},400,origin);
    }
    const current=await github(FILE_PATH,env);
    let sha;
    if(current.ok) sha=(await current.json()).sha;
    else if(current.status!==404) return json({error:"Could not check GitHub file"},502,origin);
    const content=btoa(unescape(encodeURIComponent(JSON.stringify(body.games,null,2))));
    const save=await github(FILE_PATH,env,{method:"PUT",body:JSON.stringify({
      message:"Update SHIVAGAME game catalog from Admin Panel",
      content, branch:BRANCH, ...(sha?{sha}:{})
    })});
    if(!save.ok) return json({error:"GitHub publish failed. Check token permissions and repository settings."},502,origin);
    return json({ok:true,message:"Published to GitHub main branch. Cloudflare Pages will deploy from the repository."},200,origin);
  }
  return json({error:"Method not allowed"},405,origin);
 }
};
