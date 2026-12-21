// The sidebar's class list, cached per user so the sub-links don't flicker or refetch on every page.
// Call forgetClasses() after classes or teacher assignments change (admin page) or on sign-out.
export const classCache = { user: null, list: null }

export function forgetClasses() {
  classCache.user = null
  classCache.list = null
}
