import { describe, expect, it } from "vitest";
import { chunkBuffer, credsFromEnv, oauthHeader, oauthSignature, percentEncode } from "./twitter";

describe("percentEncode", () => {
  it("is RFC 3986 strict (encodes the characters encodeURIComponent leaves)", () => {
    expect(percentEncode("Ladies + Gentlemen")).toBe("Ladies%20%2B%20Gentlemen");
    expect(percentEncode("An encoded string!")).toBe("An%20encoded%20string%21");
    expect(percentEncode("Dogs, Cats & Mice")).toBe("Dogs%2C%20Cats%20%26%20Mice");
    expect(percentEncode("☃")).toBe("%E2%98%83");
    expect(percentEncode("'*()")).toBe("%27%2A%28%29");
  });
});

describe("oauthSignature", () => {
  // The worked example from Twitter's own "Creating a signature" docs — the
  // canonical HMAC-SHA1 test vector for OAuth 1.0a user context.
  it("reproduces the Twitter documentation example signature", () => {
    const sig = oauthSignature(
      "POST",
      "https://api.twitter.com/1.1/statuses/update.json",
      {
        status: "Hello Ladies + Gentlemen, a signed OAuth request!",
        include_entities: "true",
        oauth_consumer_key: "xvz1evFS4wEEPTGEFPHBog",
        oauth_nonce: "kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg",
        oauth_signature_method: "HMAC-SHA1",
        oauth_timestamp: "1318622958",
        oauth_token: "370773112-GmHxMAgYyLbNEtIKZeRNFsMKPR9EyMZeS9weJAEb",
        oauth_version: "1.0",
      },
      "kAcSOqF21Fu85e7zjz7ZN2U4ZRhfV3WpwPAoE3Z7kBw",
      "LswwdoUaIvS8ltyTt5jkRh4J50vUPVVHtR2YPi5kE"
    );
    expect(sig).toBe("hCtSmYh+iHYCEqBWrE7C7hYmtUk=");
  });
});

describe("oauthHeader", () => {
  const creds = {
    apiKey: "ck",
    apiSecret: "cs",
    accessToken: "at",
    accessTokenSecret: "ats",
  };

  it("emits a well-formed, sorted OAuth header with a signature", () => {
    const header = oauthHeader("POST", "https://api.x.com/2/tweets", creds, {}, "fixednonce", "1700000000");
    expect(header.startsWith("OAuth ")).toBe(true);
    expect(header).toContain('oauth_consumer_key="ck"');
    expect(header).toContain('oauth_token="at"');
    expect(header).toContain('oauth_signature_method="HMAC-SHA1"');
    expect(header).toContain('oauth_timestamp="1700000000"');
    expect(header).toMatch(/oauth_signature="[A-Za-z0-9%]+"/);
    // Deterministic given fixed nonce + timestamp.
    expect(oauthHeader("POST", "https://api.x.com/2/tweets", creds, {}, "fixednonce", "1700000000")).toBe(header);
  });
});

describe("chunkBuffer", () => {
  it("splits into fixed-size chunks with a short tail", () => {
    const chunks = chunkBuffer(Buffer.alloc(10), 4);
    expect(chunks.map((c) => c.length)).toEqual([4, 4, 2]);
  });

  it("handles exact multiples and empty buffers", () => {
    expect(chunkBuffer(Buffer.alloc(8), 4).map((c) => c.length)).toEqual([4, 4]);
    expect(chunkBuffer(Buffer.alloc(0), 4)).toEqual([]);
  });

  it("reassembles to the original bytes", () => {
    const buf = Buffer.from("abcdefghij");
    expect(Buffer.concat(chunkBuffer(buf, 3)).toString()).toBe("abcdefghij");
  });
});

describe("credsFromEnv", () => {
  it("returns null unless all four vars are present", () => {
    expect(credsFromEnv({})).toBeNull();
    expect(credsFromEnv({ TWITTER_API_KEY: "k", TWITTER_API_SECRET: "s", TWITTER_ACCESS_TOKEN: "t" })).toBeNull();
    expect(
      credsFromEnv({
        TWITTER_API_KEY: "k",
        TWITTER_API_SECRET: "s",
        TWITTER_ACCESS_TOKEN: "t",
        TWITTER_ACCESS_TOKEN_SECRET: "ts",
      })
    ).toEqual({ apiKey: "k", apiSecret: "s", accessToken: "t", accessTokenSecret: "ts" });
  });
});
