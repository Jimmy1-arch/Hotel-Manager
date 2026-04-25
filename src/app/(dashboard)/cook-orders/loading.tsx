export default function CookOrdersLoading() {
  return (
    <div className="p-8 space-y-8 animate-pulse">
      <div className="flex justify-between items-center">
        <div className="space-y-2">
          <div className="h-10 w-64 bg-zinc-200 rounded-lg"></div>
          <div className="h-4 w-48 bg-zinc-100 rounded-lg"></div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3, 4, 5, 6].map(i => (
          <div key={i} className="bg-white rounded-[2rem] p-6 border border-zinc-100 shadow-sm h-64 flex flex-col gap-4">
            <div className="flex gap-4">
              <div className="h-20 w-20 bg-zinc-100 rounded-2xl"></div>
              <div className="flex-1 space-y-2">
                <div className="h-6 w-3/4 bg-zinc-200 rounded"></div>
                <div className="h-4 w-1/2 bg-zinc-100 rounded"></div>
              </div>
            </div>
            <div className="mt-auto flex justify-between pt-4 border-t border-zinc-50">
               <div className="space-y-2">
                 <div className="h-2 w-16 bg-zinc-50"></div>
                 <div className="h-4 w-24 bg-zinc-100"></div>
               </div>
               <div className="h-10 w-32 bg-zinc-200 rounded-xl"></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
