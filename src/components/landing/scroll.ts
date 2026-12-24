/** Scrolls to a landing section without changing the URL, so the router's scrollBehavior does not jump to the top. */
export function scrollToSection(id: string, event?: Event): void {
  event?.preventDefault()
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' })
}
