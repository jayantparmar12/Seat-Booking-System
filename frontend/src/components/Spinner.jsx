export default function Spinner({ text, light = false }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-t-transparent ${
          light ? "border-white" : "border-indigo-600"
        }`}
      />
      {text && <span className="text-sm">{text}</span>}
    </span>
  );
}