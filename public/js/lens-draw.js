// Draws decorative lens rings ([data-draw]) once, the first time they come into view.
// The drawing itself is a CSS transition on the stroke; with reduced motion it shows at once.

// Marks one drawing as drawn when it is first seen.
function drawWhenSeen(node) {
  if (!("IntersectionObserver" in window)) return node.classList.add("is-drawn");
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    // Wait one frame so the undrawn state is painted before the transition starts.
    requestAnimationFrame(() => node.classList.add("is-drawn"));
    observer.disconnect();
  }, { threshold: 0.4 });
  observer.observe(node);
}

document.querySelectorAll("[data-draw]").forEach(drawWhenSeen);
