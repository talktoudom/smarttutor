// src/components/PageFade.jsx
import React, { useEffect, useState } from "react";

export default function PageFade({ children, pageKey = "" }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Scroll main container to top on page change
    const main = document.getElementById("app-main");
    if (main) main.scrollTo({ top: 0, behavior: "instant" });

    // Trigger fade-in
    setShow(false);
    const t = setTimeout(() => setShow(true), 0);
    return () => clearTimeout(t);
  }, [pageKey]);

  return (
    <div
      style={{
        opacity: show ? 1 : 0,
        transform: show ? "translateY(0px)" : "translateY(4px)",
        transition: "opacity .18s ease, transform .18s ease",
      }}
      data-uxfade
    >
      {children}
    </div>
  );
}
