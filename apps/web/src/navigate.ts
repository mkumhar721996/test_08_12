// Tiny pathname router helper: App listens for 'popstate', so pushing state and dispatching it re-renders.
export function navigate(path: string): void {
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}
