export function LoadingSkeleton({ variant = "default" }: { variant?: "overview" | "default" }) {
  if (variant === "overview") {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="h-[196px] rounded-xl border border-[#E4E4E7] bg-white p-8 lg:col-span-5">
            <div className="h-3 w-36 rounded bg-zinc-100" />
            <div className="mt-6 h-12 w-48 rounded bg-zinc-100" />
            <div className="mt-4 h-3 w-64 rounded bg-zinc-100" />
          </div>
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#E4E4E7] sm:grid-cols-3 lg:col-span-7">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[196px] bg-white p-6">
                <div className="h-3 w-24 rounded bg-zinc-100" />
                <div className="mt-8 h-8 w-28 rounded bg-zinc-100" />
                <div className="mt-3 h-3 w-32 rounded bg-zinc-100" />
              </div>
            ))}
          </div>
        </div>
        <div className="h-[360px] rounded-xl border border-[#E4E4E7] bg-white p-6">
          <div className="h-4 w-48 rounded bg-zinc-100" />
          <div className="mt-6 h-[260px] rounded bg-zinc-50" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-[110px] rounded-xl border border-[#E4E4E7] bg-white p-6">
        <div className="h-3 w-40 rounded bg-zinc-100" />
        <div className="mt-4 h-5 w-72 rounded bg-zinc-100" />
      </div>
      <div className="h-[400px] rounded-xl border border-[#E4E4E7] bg-white p-6">
        <div className="h-4 w-48 rounded bg-zinc-100" />
        <div className="mt-6 h-[300px] rounded bg-zinc-50" />
      </div>
    </div>
  );
}
