// Next's font loaders are compile-time transforms that only its own build applies; called at
// runtime they produce nothing usable. The gallery substitutes loaders that name the family and
// let the browser fall back, so components that style text with an app font still render.
const font = (family: string, fallback: string) => () => ({
  className: "",
  style: { fontFamily: `'${family}', ${fallback}` },
});

export const Fira_Mono = font("Fira Mono", "monospace");
export const Open_Sans = font("Open Sans", "sans-serif");
