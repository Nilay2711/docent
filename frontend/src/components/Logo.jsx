function Logo({ size = 36, withText = true, className = "" }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <img
        src="/favicon.svg"
        alt="Docent"
        width={size}
        height={size}
        className="shrink-0 rounded-xl"
        style={{ width: size, height: size }}
      />
      {withText && (
        <span className="font-semibold text-lg tracking-tight text-on-surface">
          Docent
        </span>
      )}
    </div>
  );
}

export default Logo;
