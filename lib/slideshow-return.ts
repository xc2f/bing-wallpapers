// Page numbers change as the gallery loads, but the filtered slideshow stays the same.
export function slideshowReturnKey(href: string) {
  const url = new URL(href, "https://gallery.local");
  for (const key of ["page", "view", "from"]) url.searchParams.delete(key);
  url.searchParams.sort();
  return `slideshow-return:${url.pathname}?${url.searchParams}`;
}

export function clearSlideshowReturnStorage() {
  try {
    for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
      const key = window.sessionStorage.key(index);
      if (key?.startsWith("slideshow-return:")) {
        window.sessionStorage.removeItem(key);
      }
    }
  } catch {
    // Storage may be unavailable.
  }
}
