/**
 * Pure mode-switching state transition helper.
 * Ensures switching between Voice and Text modes preserves the user's current route and form state.
 */
export function toggleInteractionMode(currentState, nextMode) {
  const validMode = nextMode === "voice" || nextMode === "text"
    ? nextMode
    : (currentState.mode === "voice" ? "text" : "voice");
  return {
    ...currentState,
    mode: validMode,
    route: currentState.route,
    routeParams: currentState.routeParams,
    speechErrorCount: validMode === "text" ? 0 : currentState.speechErrorCount,
  };
}
