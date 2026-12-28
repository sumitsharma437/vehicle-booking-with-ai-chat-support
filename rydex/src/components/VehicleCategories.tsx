import { ArrowRight, Bike, CarFront, CarTaxiFront, LayoutGrid, PackageOpen, Truck } from 'lucide-react'

const categories = [
  { label: 'Bikes', vehicle: 'bike', Icon: Bike },
  { label: 'Autos', vehicle: 'auto', Icon: CarTaxiFront },
  { label: 'Cars', vehicle: 'car', Icon: CarFront },
  { label: 'Small cargo', vehicle: 'loading', Icon: PackageOpen },
  { label: 'Trucks', vehicle: 'truck', Icon: Truck },
  { label: 'All vehicles', Icon: LayoutGrid },
]

function VehicleCategories({ onContinue }: { onContinue: (href: string) => void }) {
  return (
    <section id="vehicles" aria-labelledby="vehicles-heading" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-12 sm:px-9 sm:py-16 lg:px-12">
      <h2 id="vehicles-heading" className="text-3xl font-bold tracking-[-0.045em] sm:text-[2.65rem]">Explore vehicles</h2>
      <p className="mt-2 text-home-muted">Find a vehicle for your trip or delivery.</p>

      <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
        {categories.map(({ label, vehicle, Icon }) => (
          <li key={label} className="min-w-0">
            <button
              type="button"
              onClick={() => onContinue(vehicle ? `/user/book?vehicle=${vehicle}` : '/user/book')}
              className="group flex w-full cursor-pointer flex-col gap-3 rounded-2xl border border-home-line bg-home-panel p-2.5 text-left transition-colors hover:border-home-outline hover:bg-home-control active:bg-home-hover focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-home-accent"
            >
              <span className="flex h-20 w-full items-center justify-center rounded-xl bg-home-control text-home-accent transition-colors group-hover:bg-home-hover">
                <Icon size={39} strokeWidth={1.55} aria-hidden="true" />
              </span>
              <span className="flex w-full items-center justify-between gap-1 px-1 pb-1 text-sm font-semibold sm:text-[0.95rem]">
                {label}
                <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-home-muted transition-transform motion-safe:group-hover:translate-x-0.5" />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default VehicleCategories
