/* ============ FFLogs 連線（只有總團長用：瀏覽器直接連 FFLogs，不經過 Worker） ============
   用 OAuth「授權碼 + PKCE」：FFLogs 的 client 設成 Public Client，沒有密鑰，所以 repo 裡只放 client ID。
   - 第一次使用：connect() 轉到 FFLogs 登入授權 → 回到這一頁（網址帶 code）→ finishLogin() 換成 token
   - token 存在這台電腦的瀏覽器（localStorage），過期就要重新連結
   - query() 用使用者的 token 呼叫 FFLogs API v2（/api/v2/user），只讀得到公開的 report
   FFLogs client 的 Redirect URL 要填這一頁的網址：https://lq48.github.io/ff14-static/review.html
*/
import { FFLOGS_CLIENT_ID } from "./config.js";

const HOST = "https://www.fflogs.com";
const TOK = "fflogsTok", PEND = "fflogsPkce";
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rand = n => b64url(crypto.getRandomValues(new Uint8Array(n)));
const redirectUri = () => location.origin + location.pathname;

export const configured = () => !!FFLOGS_CLIENT_ID;

export function token() {
  try {
    const t = JSON.parse(localStorage.getItem(TOK) || "null");
    if (t && t.v && t.exp > Date.now() + 60000) return t.v;
  } catch (e) { }
  return "";
}
export const connected = () => !!token();
export function disconnect() { try { localStorage.removeItem(TOK); } catch (e) { } }

// back：授權回來之後要回到哪裡（網址的 search，例如 ?team=s1&r=xxx），存在 sessionStorage
export async function connect(back) {
  if (!configured()) throw new Error("還沒設定 FFLogs client ID（config.js 的 FFLOGS_CLIENT_ID）");
  const verifier = rand(48), state = rand(16);
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  sessionStorage.setItem(PEND, JSON.stringify({ verifier, state, back: back || location.search }));
  const q = new URLSearchParams({ client_id: FFLOGS_CLIENT_ID, code_challenge: challenge, code_challenge_method: "S256", state, redirect_uri: redirectUri(), response_type: "code" });
  location.href = HOST + "/oauth/authorize?" + q;
}

// 網址帶 code 時呼叫：換 token，回傳原本要回去的 search（沒有授權流程就回傳 null）
export async function finishLogin() {
  const p = new URLSearchParams(location.search);
  const code = p.get("code"), state = p.get("state"), err = p.get("error");
  if (!code && !err) return null;
  let pend = null;
  try { pend = JSON.parse(sessionStorage.getItem(PEND) || "null"); } catch (e) { }
  sessionStorage.removeItem(PEND);
  const back = (pend && pend.back) || "";
  if (err) throw Object.assign(new Error("FFLogs 授權被取消"), { back });
  if (!pend || pend.state !== state) throw Object.assign(new Error("授權狀態不符，請重新連結 FFLogs"), { back });
  const res = await fetch(HOST + "/oauth/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", client_id: FFLOGS_CLIENT_ID, code_verifier: pend.verifier, code, redirect_uri: redirectUri() })
  });
  if (!res.ok) throw Object.assign(new Error("FFLogs 換取 token 失敗（HTTP " + res.status + "）"), { back });
  const j = await res.json();
  localStorage.setItem(TOK, JSON.stringify({ v: j.access_token, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000 }));
  return back;
}

// 查詢：回傳 data（GraphQL 的 data 欄位）；report 不存在／不公開時丟出看得懂的錯誤
export async function query(q, variables) {
  const t = token();
  if (!t) throw Object.assign(new Error("FFLogs 連結已過期，請重新連結"), { code: "auth" });
  const res = await fetch(HOST + "/api/v2/user", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + t },
    body: JSON.stringify({ query: q, variables: variables || {} })
  });
  if (res.status === 401) { disconnect(); throw Object.assign(new Error("FFLogs 連結已過期，請重新連結"), { code: "auth" }); }
  if (res.status === 429) throw new Error("FFLogs 查詢額度用完了，請過一陣子再試");
  if (!res.ok) throw new Error("FFLogs 回應錯誤（HTTP " + res.status + "）");
  const j = await res.json();
  if (j.errors && j.errors.length) {
    const m = String(j.errors[0].message || "");
    if (/permission|private|not exist|does not exist|no report/i.test(m)) throw new Error("找不到這份 report，或它不是公開的");
    throw new Error("FFLogs：" + m.slice(0, 120));
  }
  return j.data;
}
