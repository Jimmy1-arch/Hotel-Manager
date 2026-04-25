export default function BuffetLoading() {
  return (
    <div className="p-8 space-y-8 animate-pulse">
      <div className="flex justify-between items-center">
        <div className="space-y-2">
          <div className="h-10 w-64 bg-zinc-200 rounded-lg"></div>
          <div className="h-4 w-48 bg-zinc-100 rounded-lg"></div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {[1, 2, 3, 4, 5, 6].map(i => (
          <div key={i} className="bg-white rounded-[2.5rem] p-6 border border-zinc-100 shadow-sm space-y-4">
            <div className="h-48 w-full bg-zinc-100 rounded-2xl"></div>
            <div className="h-6 w-3/4 bg-zinc-200 rounded"></div>
            <div className="h-4 w-1/2 bg-zinc-100 rounded"></div>
            <div className="flex justify-between pt-4">
               <div className="h-10 w-24 bg-zinc-100 rounded-xl"></div>
               <div className="h-10 w-24 bg-zinc-200 rounded-xl"></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
