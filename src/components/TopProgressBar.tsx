export function TopProgressBar() {
  return (
    <div
      role="progressbar"
      aria-label="Loading"
      aria-busy="true"
      className="fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-blue-100"
    >
      <div className="animate-loading-bar h-full w-1/2 bg-blue-600" />
    </div>
  );
}
