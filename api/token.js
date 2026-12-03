// Mints a short-lived Deepgram token so the real API key never reaches the browser.
export default async function handler(req, res) {
  const send = (status, body) => { res.statusCode = status; res.setHeader("content-type","application/json"); res.setHeader("cache-control","no-store"); res.end(JSON.stringify(body)); };
  if (req.method !== "POST") return send(405, {error:"POST only"});
  if (process.env.GAME_CODE && req.headers["x-game-code"] !== process.env.GAME_CODE) return send(401, {error:"wrong game code"});
  if (!process.env.DEEPGRAM_API_KEY) return send(500, {error:"DEEPGRAM_API_KEY is not set"});
  const r = await fetch("https://api.deepgram.com/v1/auth/grant", {method:"POST", headers:{Authorization:"Token "+process.env.DEEPGRAM_API_KEY,"content-type":"application/json"}, body:JSON.stringify({ttl_seconds:30})});
  if (!r.ok) return send(502, {error:"Deepgram refused the token request", status:r.status});
  send(200, await r.json());
}
