import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { createHash } from "node:crypto";

const project = "prj_rMjtGPJszkNKe0mMTqVGHpATcROs";
const team = "team_MkEJAArMiAM6dAEnF96D5GLE";
const revision = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
const paths = [
  "index.html",
  "robots.txt",
  "sitemap.xml",
  "app.webmanifest",
  "app-192.png",
  "app-512.png",
  "languages.js",
  "support.js",
  "community.css",
  "community.js",
  "sharing.js",
  "rail.js",
  "sw.js",
  "emergency-card/index.html",
  "emergency-card/card.js",
  "assets/vendor/qrcode.js",
  "LICENSE",
];
const files = paths.map((file) => {
  const path = file.startsWith("emergency-card/")
    ? "tools/" + file
    : file === "LICENSE" || file.startsWith("assets/")
      ? file
      : "tools/community/" + file;
  const bytes = readFileSync(path);
  return file.endsWith(".png")
    ? { file, encoding: "base64", data: bytes.toString("base64") }
    : { file, data: bytes.toString("utf8") };
});
const key = createHash("sha256")
  .update(JSON.stringify(files))
  .digest("hex")
  .slice(0, 20);
const worker = files.find((item) => item.file === "sw.js");
worker.data = worker.data.replace(
  "nymrel-community-development",
  "nymrel-community-" + key,
);
files.push({
  file: "release.json",
  data: JSON.stringify({ revision, assets: key }),
});
const request = {
  name: "nymrel-community-tools",
  project,
  target: "production",
  files,
  meta: { sourceRepo: "nymrel/qr-utm-generator", revision },
};
if (process.argv.includes("--package")) {
  process.stdout.write(JSON.stringify(request));
} else {
  const token = process.env.COMMUNITY_VERCEL_TOKEN;
  if (!token) throw Error("COMMUNITY_VERCEL_TOKEN is required");
  async function vercel(path, options = {}) {
    const response = await fetch(
      "https://api.vercel.com/" + path + "?teamId=" + team,
      {
        ...options,
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
      },
    );
    if (!response.ok)
      throw Error("Deployment request failed with HTTP " + response.status);
    return response.json();
  }
  const remote = execFileSync(
    "git",
    ["ls-remote", "origin", "refs/heads/main"],
    { encoding: "utf8" },
  );
  if (remote.split("\t")[0] !== revision)
    throw Error("A newer revision is on main");
  let deployment = await vercel("v13/deployments", {
    method: "POST",
    body: JSON.stringify(request),
  });
  while (
    ["QUEUED", "INITIALIZING", "BUILDING"].includes(deployment.readyState)
  ) {
    await wait(5000);
    deployment = await vercel("v13/deployments/" + deployment.id);
  }
  if (deployment.readyState !== "READY")
    throw Error("Deployment was not ready");
  console.log("Published", revision, deployment.url);
}
