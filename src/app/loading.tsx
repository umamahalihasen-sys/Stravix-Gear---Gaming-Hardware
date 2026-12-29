export default function Loading() {
  return (
    <div className="container-x py-10 grid gap-6" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-10 w-64" />
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="skeleton h-72" />
        ))}
      </div>
    </div>
  );
}
