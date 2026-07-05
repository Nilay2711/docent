function Spinner({ size = 24, className = "" }) {
  return (
    <span
      className={`material-symbols-outlined animate-spin text-primary ${className}`}
      style={{ fontSize: size }}
    >
      progress_activity
    </span>
  );
}

export default Spinner;
