export default function RequestsLoading() {
  return (
    <div className="p-8 space-y-8 animate-pulse">
      <div className="flex justify-between items-center">
        <div className="space-y-2">
          <div className="h-10 w-64 bg-zinc-200 rounded-lg"></div>
          <div className="h-4 w-48 bg-zinc-100 rounded-lg"></div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {[1, 2].map(i => (
          <div key={i} className="bg-white rounded-[2.5rem] p-8 border border-zinc-100 shadow-sm space-y-6">
            <div className="h-8 w-48 bg-zinc-200 rounded"></div>
            <div className="space-y-4">
              {[1, 2, 3].map(j => (
                <div key={j} className="h-24 w-full bg-zinc-50 rounded-2xl"></div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
