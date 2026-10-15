import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { afterAll, describe, expect, it } from "vitest";
import { loadEnvFile } from "./env";

const dir = mkdtempSync(join(tmpdir(), "flipdeck-env-"));
const K = (name: string) => `FLIPDECK_TEST_${name}`;

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
  for (const key of Object.keys(process.env)) if (key.startsWith("FLIPDECK_TEST_")) delete process.env[key];
});

describe("loadEnvFile", () => {
  it("strips quotes and inline comments (the mock-provider regression)", () => {
    const file = join(dir, "a.env");
    writeFileSync(
      file,
      [
        `${K("QUOTED")}="tcgcsv"   # tcgcsv | mock — real prices`,
        `${K("SINGLE")}='hello'  # note`,
        `${K("BARE")}=plain # trailing`,
        `${K("URL")}=file:./dev.db?connection_limit=1`,
        `${K("HASH_IN_QUOTES")}="a#b"`,
        `# ${K("COMMENTED")}=nope`,
      ].join("\n")
    );
    loadEnvFile(file);
    expect(process.env[K("QUOTED")]).toBe("tcgcsv");
    expect(process.env[K("SINGLE")]).toBe("hello");
    expect(process.env[K("BARE")]).toBe("plain");
    expect(process.env[K("URL")]).toBe("file:./dev.db?connection_limit=1");
    expect(process.env[K("HASH_IN_QUOTES")]).toBe("a#b");
    expect(process.env[K("COMMENTED")]).toBeUndefined();
  });

  it("never overwrites values already in process.env", () => {
    const file = join(dir, "b.env");
    process.env[K("WINNER")] = "already-set";
    writeFileSync(file, `${K("WINNER")}="from-file"`);
    loadEnvFile(file);
    expect(process.env[K("WINNER")]).toBe("already-set");
  });
});
