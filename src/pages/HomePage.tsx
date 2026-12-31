const HERO_IMAGE_SRC = '/assets/aistudio/IMG-20261225-WA0378_925a5359.jpg';

export function HomePage() {
  return (
    <main className="flex h-dvh w-full flex-col-reverse overflow-hidden bg-white sm:grid sm:grid-cols-2 sm:grid-rows-1">
      <div className="flex min-h-0 min-w-0 flex-1 items-end justify-center overflow-hidden bg-white">
        <img
          src={HERO_IMAGE_SRC}
          alt="Admoh Edu Consult"
          width={1296}
          height={1616}
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="sync"
          fetchPriority="high"
          draggable={false}
          className="block h-full w-full select-none object-contain object-bottom"
        />
      </div>
      <div className="hidden min-h-0 min-w-0 bg-white sm:block" aria-hidden="true" />
    </main>
  );
}
