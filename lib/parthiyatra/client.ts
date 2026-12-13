const endpoint = "https://script.google.com/macros/s/AKfycbxBXL_nVFsT25knZcLKHoNqVFTNODv7fkFAwJ1VN8ltw-u4WFhr9kobB6Unex9Ifqym/exec";
let session = "";

export async function requestApi(path: string, data: object = {}) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=UTF-8" },
    body: JSON.stringify({ action: path.slice(1), ...data, session }),
    credentials: "omit",
    redirect: "follow",
  });
  const result = await response.json() as { status?: number; session?: string };
  if (!response.ok || !Number.isInteger(result.status) || !result.status || result.status < 200 || result.status > 599) {
    throw new Error("The registration service returned an invalid response.");
  }
  if (path === "/login" && result.status === 200 && typeof result.session === "string") session = result.session;
  if (path === "/logout" || result.status === 401) session = "";
  return new Response(JSON.stringify(result), {
    status: result.status,
    headers: { "Content-Type": "application/json" },
  });
}

export function hasSession() {
  return Boolean(session);
}
