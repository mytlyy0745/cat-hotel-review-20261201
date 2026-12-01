// Cat Hotel Review: One Line, No Mercy — entry writer.
//
// The job is small on purpose: take the one-line hotel review kept
// in entry.txt beside this file, audit it against the competition
// gate, and deliver those exact bytes to $MAKEFUN_OUTPUT_DIR/entry.txt
// (default /output). The delivered file is read back and compared
// byte for byte, so a truncated or altered write is caught here
// instead of reaching the judge.
//
// Gate, from the competition kit: /output/entry.txt must be UTF-8
// text of 1 to 159 characters, a single line, and not only
// whitespace. A trailing newline in the shipped file is line
// furniture, not review text: the audit runs on the line without
// it, while the bytes delivered keep it, exactly as shipped.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CHAR_CEILING = 159;

const baseDir = dirname(fileURLToPath(import.meta.url));
const shippedPath = join(baseDir, "entry.txt");

function die(problems: string[]): never {
  for (const problem of problems) {
    console.error(`cat-hotel-review: ${problem}`);
  }
  process.exit(1);
}

function fetchEntry(): Buffer {
  try {
    return readFileSync(shippedPath);
  } catch (caught) {
    die([`cannot read ${shippedPath}: ${(caught as Error).message}`]);
  }
}

function auditLine(raw: Buffer): string {
  let decoded: string;
  try {
    // fatal:true turns invalid UTF-8 into an error instead of
    // quietly swapping in replacement characters.
    decoded = new TextDecoder("utf-8", { fatal: true }).decode(raw);
  } catch {
    die(["entry.txt is not valid UTF-8"]);
  }
  const review = decoded!.replace(/\r\n$/, "").replace(/\n$/, "");

  // Collect every problem first, then report them together, so a
  // bad entry fails with the full story instead of one complaint
  // at a time.
  const problems: string[] = [];
  const glyphs = [...review];
  if (glyphs.length < 1 || glyphs.length > CHAR_CEILING) {
    problems.push(
      `entry is ${glyphs.length} characters, must be 1 to ${CHAR_CEILING}`,
    );
  }
  if (review.trim().length === 0) {
    problems.push("entry is only whitespace");
  }
  if (/[\r\n]/.test(review)) {
    problems.push("entry must be a single line");
  }
  if (review !== review.trim()) {
    problems.push("entry must not start or end with whitespace");
  }
  for (const glyph of glyphs) {
    const code = glyph.codePointAt(0)!;
    if (code < 0x20 || code === 0x7f) {
      problems.push("entry must not contain control characters");
      break;
    }
  }
  if (problems.length > 0) die(problems);
  return review;
}

function deliver(raw: Buffer, review: string): void {
  const outFolder = (process.env.MAKEFUN_OUTPUT_DIR ?? "").trim() || "/output";
  mkdirSync(outFolder, { recursive: true });
  const destination = join(outFolder, "entry.txt");
  writeFileSync(destination, raw);
  const echoed = readFileSync(destination);
  if (!echoed.equals(raw)) {
    die(["published output does not match the shipped entry"]);
  }
  console.log(
    `wrote ${raw.length} bytes (${[...review].length} characters) to ${destination}`,
  );
}

const shipped = fetchEntry();
const review = auditLine(shipped);
deliver(shipped, review);
