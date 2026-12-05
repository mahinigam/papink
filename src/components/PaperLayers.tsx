export function PaperBackLayers({ showGrain = true }: { showGrain?: boolean }) {
  if (!showGrain) return null
  return <div className="paper-texture" aria-hidden="true" />
}

export function PaperFrontlightLayers({
  showVignette = true,
}: {
  showVignette?: boolean
}) {
  return (
    <>
      <div className="paper-frontlight" aria-hidden="true" />
      <div className="paper-glow" aria-hidden="true" />
      {showVignette ? <div className="paper-vignette" aria-hidden="true" /> : null}
    </>
  )
}

export function PaperLayers() {
  return (
    <>
      <PaperBackLayers />
      <PaperFrontlightLayers />
    </>
  )
}
