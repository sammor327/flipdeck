// Requester identity for the TES Tools surface. Cloudflare Access fronts the
// public hostname and stamps the authenticated email onto every request; on
// localhost (Sam at the desk, OBS, tests) there is no tunnel and no header,
// which is deliberate — the local operator is "local".
//
// The tunnel config must NOT allow direct-origin access from the internet;
// hardening beyond header trust (verifying Cf-Access-Jwt-Assertion) is a
// follow-up documented in docs/tes-tools-ops.md.

export function requesterEmail(req: Request): string {
  return req.headers.get("cf-access-authenticated-user-email")?.toLowerCase() || "local";
}
