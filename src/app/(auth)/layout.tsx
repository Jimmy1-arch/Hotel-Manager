export default function AuthLayout({ children }: { children: React.ReactNode }) {
  // Array of random food image URLs from Unsplash for the grid
  const foodImages = [
    'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=600&auto=format&fit=crop', // breakfast bowl
    'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?q=80&w=600&auto=format&fit=crop', // pizza
    'https://images.unsplash.com/photo-1482049016688-2d3e1b311543?q=80&w=600&auto=format&fit=crop', // sandwich 
    'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?q=80&w=600&auto=format&fit=crop', // grilled meat
    'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?q=80&w=600&auto=format&fit=crop', // pasta
    'https://images.unsplash.com/photo-1504674900247-0877df9cc836?q=80&w=600&auto=format&fit=crop', // steak
    'https://images.unsplash.com/photo-1544025162-d76694265947?q=80&w=600&auto=format&fit=crop', // ribs
    'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?q=80&w=600&auto=format&fit=crop', // salad bowl
    'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?q=80&w=600&auto=format&fit=crop', // fresh salad
    'https://images.unsplash.com/photo-1493770348161-369560ae357d?q=80&w=600&auto=format&fit=crop', // breakfast
    'https://images.unsplash.com/photo-1606787366850-de6330128bfc?q=80&w=600&auto=format&fit=crop', // pastry
    'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?q=80&w=600&auto=format&fit=crop', // pancake dish
  ]

  return (
    <div className="flex h-screen w-full bg-white overflow-hidden">
      {/* Left side - Auth Form */}
      <div className="flex-1 flex flex-col justify-center items-center px-4 sm:px-8 py-8 lg:w-1/2 overflow-y-auto overflow-x-hidden">
        <div className="w-full max-w-md">
          {children}
        </div>
      </div>

      {/* Right side - Image Grid (hidden on mobile) */}
      <div className="hidden lg:grid w-1/2 grid-cols-3 grid-rows-4 bg-zinc-100 h-full">
        {foodImages.map((src, index) => (
          <div key={index} className="relative w-full h-full overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={`Food inspiration ${index + 1}`}
              className="object-cover w-full h-full"
              loading="lazy"
            />
          </div>
        ))}
      </div>
    </div>
  )
}
