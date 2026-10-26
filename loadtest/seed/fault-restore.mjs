// Recovery after interrupted future fixture preparation; starts only the exact
// two possible containers whose stopped intent is recorded in the private journal.
import { faultController } from "./fault-control.mjs";
const [marker] = process.argv.slice(2);
if (process.argv.length !== 3) throw new Error("Usage: fault-restore.mjs EXACT_MARKER");
const control = faultController(marker, true);
try {
  await control.restore();
  process.stdout.write("Captured isolated fault services restored and healthy. Failure evidence preserved.\n");
} finally {
  control.close();
}
