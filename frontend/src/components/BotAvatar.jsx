// Deterministic colored avatar per bot — same bot always gets the same gradient.
const GRADIENTS = [
  ["#5b52ff", "#a29bff"], // indigo
  ["#0ea5a3", "#5eead4"], // teal
  ["#f59e0b", "#fcd34d"], // amber
  ["#ec4899", "#f9a8d4"], // rose
  ["#22c55e", "#86efac"], // green
  ["#3b82f6", "#93c5fd"], // blue
  ["#a855f7", "#d8b4fe"], // purple
  ["#f97316", "#fdba74"], // orange
];

function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function BotAvatar({ name, id, size = 40, className = "" }) {
  const key = String(id || name || "bot");
  const [a, b] = GRADIENTS[hashStr(key) % GRADIENTS.length];
  const letter = (name || "B").trim().charAt(0).toUpperCase() || "B";
  return (
    <div
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${a}, ${b})`,
        fontSize: size * 0.42,
      }}
      className={`rounded-lg flex items-center justify-center font-semibold text-white shrink-0 ${className}`}
    >
      {letter}
    </div>
  );
}

export default BotAvatar;
