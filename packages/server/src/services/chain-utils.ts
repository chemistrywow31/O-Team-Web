/**
 * Thin re-export of the shared chain helpers so server modules can keep using
 * a local import path. The canonical implementation lives in @o-team/shared
 * to avoid drift between server and client.
 */
export {
  computeStepId,
  extractNodeRefs,
  slugifyForStepId,
} from "@o-team/shared";
