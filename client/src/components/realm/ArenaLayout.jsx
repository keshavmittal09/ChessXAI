/**
 * Three-column arena from the design: scene info | board | journal.
 * Collapses to board-first single column on small screens.
 */
export default function ArenaLayout({ info, board, panel }) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,min(calc(100svh-260px),640px))_minmax(300px,1fr)] xl:grid-cols-[minmax(180px,0.8fr)_minmax(0,min(calc(100svh-260px),620px))_minmax(300px,1fr)] xl:gap-[2vw]">
      <aside className="order-2 min-w-0 lg:order-3 lg:col-span-2 xl:order-1 xl:col-span-1">{info}</aside>
      <section aria-label="Board" className="order-1 mx-auto w-full min-w-0 max-w-[640px] xl:order-2">
        {board}
      </section>
      <aside className="realm-panel order-3 flex min-w-0 flex-col gap-3 p-4 lg:order-2 xl:order-3">{panel}</aside>
    </div>
  );
}
