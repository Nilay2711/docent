import { useRef, useState } from "react";
import { createPortal } from "react-dom";

// Hover tooltip rendered in a portal with fixed positioning, so it never gets
// clipped by parents with overflow: hidden/auto.
function Tooltip({ label, children, className = "", position = "top" }) {
  const ref = useRef(null);
  const [coords, setCoords] = useState(null);

  const show = () => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let top, left, transform;
    switch (position) {
      case "right":
        top = r.top + r.height / 2;
        left = r.right + 8;
        transform = "translateY(-50%)";
        break;
      case "left":
        top = r.top + r.height / 2;
        left = r.left - 8;
        transform = "translate(-100%, -50%)";
        break;
      case "bottom":
        top = r.bottom + 8;
        left = r.left + r.width / 2;
        transform = "translateX(-50%)";
        break;
      default:
        top = r.top - 8;
        left = r.left + r.width / 2;
        transform = "translate(-50%, -100%)";
    }
    setCoords({ top, left, transform });
  };

  const hide = () => setCoords(null);

  if (!label) return children;

  return (
    <span
      ref={ref}
      onMouseEnter={show}
      onMouseLeave={hide}
      className={`inline-flex ${className}`}
    >
      {children}
      {coords &&
        createPortal(
          <span
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              transform: coords.transform,
            }}
            className="z-[9999] pointer-events-none max-w-xs whitespace-normal break-words text-center
                       rounded-md bg-surface-container-highest text-on-surface text-xs px-2 py-1
                       border border-surface-variant shadow-lg"
          >
            {label}
          </span>,
          document.body
        )}
    </span>
  );
}

export default Tooltip;
