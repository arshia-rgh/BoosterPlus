import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { GameAccounts } from "../catalog/game-accounts";
export { loader } from "./game";
export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
export function meta(args: PublicMetaArgs = {}) {
  return [...publicPageMetadata(args), { title: "Game accounts — PLAYORA" }];
}
export default GameAccounts;
