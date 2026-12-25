export const releasePointerFocus = () =>
  document.addEventListener("click", ({ detail }) => {
    const focused = document.activeElement;
    if (detail > 0 && focused instanceof HTMLAnchorElement) focused.blur();
  });
