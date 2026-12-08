export function createAPI(url, key, request = fetch) {
  async function call(path, body, token) {
    const response = await request(url + path, {
      method: "POST", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(18000),
      headers: { apikey: key, "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: JSON.stringify(body)
    });
    let result;
    try { result = await response.json(); } catch {}
    if (!response.ok) {
      const error = new Error(result?.message || result?.msg || result?.error_description || "请求失败");
      error.status = response.status;
      throw error;
    }
    return result;
  }
  return {
    send: email => call("/auth/v1/otp", { email, create_user: true }),
    verify: (email, token) => call("/auth/v1/verify", { email, token, type: "email" }),
    refresh: refresh_token => call("/auth/v1/token?grant_type=refresh_token", { refresh_token }),
    logout: token => call("/auth/v1/logout?scope=local", {}, token),
    rpc: (name, body, token) => call("/rest/v1/rpc/physics_force_" + name, body, token)
  };
}
