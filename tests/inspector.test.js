import test from "node:test";
import assert from "node:assert/strict";
import { analyzeHtml, isPublicIp, validateTarget } from "../engine/inspector.js";

test("rejects non-http protocols and URL credentials", () => {
  assert.throws(() => validateTarget("file:///etc/passwd"), /Only HTTP and HTTPS/);
  assert.throws(() => validateTarget("https://user:pass@example.com"), /credentials/);
  assert.throws(() => validateTarget("http://localhost"), /Local and private/);
});

test("rejects private and reserved IP ranges", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.2", "169.254.1.1", "0.0.0.0"]) {
    assert.equal(isPublicIp(ip), false, ip);
  }
  assert.equal(isPublicIp("8.8.8.8"), true);
});

test("reports missing metadata, heading and image alt", () => {
  const findings = analyzeHtml('<html><body><img src="a.png"><h1>A</h1></body></html>', "https://example.com/");
  const codes = findings.map(f => f.code);
  assert.ok(codes.includes("missing-title"));
  assert.ok(codes.includes("missing-description"));
  assert.ok(codes.includes("images-missing-alt"));
  assert.equal(codes.includes("missing-h1"), false);
});

test("does not flag a well-formed basic page", () => {
  const html = '<title>Home</title><meta name="description" content="Welcome"><h1>Home</h1><img src="a.png" alt="A">';
  assert.deepEqual(analyzeHtml(html, "https://example.com/"), []);
});
