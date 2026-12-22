import { inspectSite } from "./inspector.js";

const target = process.argv[2];
if (!target) {
  console.error("Usage: npm run inspect -- https://example.com");
  process.exitCode = 2;
} else {
  try {
    const report = await inspectSite(target);
    console.log(JSON.stringify(report, null, 2));
    if (report.summary.errors) process.exitCode = 1;
  } catch (error) {
    console.error(`Inspection stopped: ${error.message}`);
    process.exitCode = 2;
  }
}
