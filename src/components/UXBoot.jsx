// src/components/UXBoot.jsx
import React, { useEffect } from "react";

export default function UXBoot() {
  useEffect(() => {
    const style = document.createElement("style");
    style.setAttribute("id", "ux-boot-styles");
    style.innerHTML = `
      /* Smooth scroll & selection */
      html { scroll-behavior: smooth; }
      ::selection { background: #bfdbfe; color: #111827; } /* blue-200 on dark text */

      /* Universal focus-visible ring */
      a:focus-visible, button:focus-visible, [role="button"]:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible {
        outline: 2px solid #2563eb !important; /* blue-600 */
        outline-offset: 2px !important;
      }

      /* Subtle hover transitions (opt-in via data-uxfade) */
      [data-uxfade] { transition: opacity .15s ease, transform .15s ease, box-shadow .15s ease; }

      /* Sticky table headers look crisp on scroll */
      thead.sticky { position: sticky; top: 0; z-index: 10; }

      /* Narrow, unobtrusive scrollbars (supported browsers) */
      * { scrollbar-width: thin; scrollbar-color: #9ca3af transparent; }
      *::-webkit-scrollbar { height: 8px; width: 8px; }
      *::-webkit-scrollbar-thumb { background: #9ca3af; border-radius: 8px; }
      *::-webkit-scrollbar-track { background: transparent; }
    `;
    document.head.appendChild(style);
    return () => {
      const existing = document.getElementById("ux-boot-styles");
      if (existing) existing.remove();
    };
  }, []);

  return null;
}
