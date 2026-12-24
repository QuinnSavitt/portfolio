/** Prints resume.html to source/Quinn_Savitt_Resume.pdf with headless Edge. */
import { execFileSync } from "child_process";
import { mkdtempSync, statSync } from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { fileURLToPath, pathToFileURL } from "url";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = resolve(here, "../../source/Quinn_Savitt_Resume.pdf");
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const started = Date.now();

execFileSync(edge, [
  "--headless=new",
  "--disable-gpu",
  // its own profile, so an Edge window that is already open does not swallow the job
  `--user-data-dir=${mkdtempSync(join(tmpdir(), "resume-"))}`,
  "--no-pdf-header-footer",
  `--print-to-pdf=${out}`,
  pathToFileURL(join(here, "resume.html")).href,
], { stdio: "ignore" });

if (statSync(out).mtimeMs < started - 1000) throw new Error("Edge did not write the PDF");
console.log("wrote " + out);
