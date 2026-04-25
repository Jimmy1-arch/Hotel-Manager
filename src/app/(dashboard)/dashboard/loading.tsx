export default function DashboardLoading() {
  return (
    <div className="p-8 space-y-8 animate-pulse">
      <div className="flex justify-between items-center">
        <div className="space-y-2">
          <div className="h-10 w-64 bg-zinc-200 rounded-lg"></div>
          <div className="h-4 w-48 bg-zinc-100 rounded-lg"></div>
        </div>
        <div className="flex gap-4">
          <div className="h-10 w-32 bg-zinc-200 rounded-xl"></div>
          <div className="h-10 w-10 bg-zinc-200 rounded-full"></div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-32 bg-white border border-zinc-100 rounded-[2rem] p-6 space-y-4">
            <div className="h-4 w-24 bg-zinc-100 rounded"></div>
            <div className="h-8 w-16 bg-zinc-200 rounded"></div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="h-[400px] bg-white border border-zinc-100 rounded-[2.5rem]"></div>
        </div>
        <div className="space-y-6">
          <div className="h-[400px] bg-white border border-zinc-100 rounded-[2.5rem]"></div>
        </div>
      </div>
    </div>
  )
}
