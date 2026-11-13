// Local, untracked: runs fixture-only e2e specs without the built server.
import base from "./playwright.config";
export default { ...base, webServer: undefined, workers: 4 };
