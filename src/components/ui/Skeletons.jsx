export function ProductCardSkeleton() {
  return (
    <article className="arc-product-card arc-skeleton-card" aria-hidden="true">
      <span className="arc-skel arc-skel--image" />
      <span className="arc-skel arc-skel--line" style={{ width: "42%" }} />
      <span className="arc-skel arc-skel--line arc-skel--title" style={{ width: "86%" }} />
      <span className="arc-skel arc-skel--line" style={{ width: "62%" }} />
      <span className="arc-skel arc-skel--price" style={{ width: "48%" }} />
      <span className="arc-skel arc-skel--button" />
    </article>
  );
}

export function ProductGridSkeleton({ count = 8 }) {
  return (
    <div className="arc-products">
      {Array.from({ length: count }).map((_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function CharacterCardSkeleton() {
  return (
    <article className="arc-character-card is-active arc-skeleton-card" aria-hidden="true">
      <span className="arc-skel arc-skel--character" />
      <span className="arc-skel arc-skel--line" style={{ width: "36%" }} />
      <span className="arc-skel arc-skel--line arc-skel--title" style={{ width: "78%" }} />
      <span className="arc-skel arc-skel--line" style={{ width: "58%" }} />
      <span className="arc-skel arc-skel--price" style={{ width: "44%" }} />
    </article>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="arc-product-detail arc-skeleton-detail" aria-hidden="true">
      <div className="arc-skeleton-detail__media">
        <span className="arc-skel arc-skel--gallery" />
        <div className="arc-skeleton-thumbs">
          {[1, 2, 3].map((item) => (
            <span className="arc-skel arc-skel--thumb" key={item} />
          ))}
        </div>
      </div>
      <div className="arc-product-info arc-skeleton-panel">
        <span className="arc-skel arc-skel--line" style={{ width: "32%" }} />
        <span className="arc-skel arc-skel--line arc-skel--title" style={{ width: "82%", marginTop: 14 }} />
        <span className="arc-skel arc-skel--line" style={{ width: "52%", marginTop: 14 }} />
        <span className="arc-skel arc-skel--price" style={{ width: "46%", marginTop: 20 }} />
        <span className="arc-skel arc-skel--line" style={{ width: "100%", marginTop: 22 }} />
        <span className="arc-skel arc-skel--line" style={{ width: "92%", marginTop: 8 }} />
        <span className="arc-skel arc-skel--line" style={{ width: "74%", marginTop: 8 }} />
        <span className="arc-skel arc-skel--button" style={{ marginTop: 26 }} />
        <span className="arc-skel arc-skel--button" style={{ marginTop: 12 }} />
      </div>
    </div>
  );
}

export function SpotlightSkeleton() {
  return (
    <div className="arc-lore arc-spotlight" aria-hidden="true">
      <div className="arc-spotlight__stage">
        <span className="arc-skel arc-skel--spotlight" />
      </div>
      <div className="arc-lore__box arc-skeleton-panel">
        <span className="arc-skel arc-skel--line" style={{ width: "38%" }} />
        <span className="arc-skel arc-skel--line arc-skel--title" style={{ width: "88%", marginTop: 14 }} />
        <span className="arc-skel arc-skel--line" style={{ width: "100%", marginTop: 18 }} />
        <span className="arc-skel arc-skel--line" style={{ width: "94%", marginTop: 8 }} />
        <span className="arc-skel arc-skel--line" style={{ width: "70%", marginTop: 8 }} />
        <span className="arc-skel arc-skel--button" style={{ marginTop: 22 }} />
      </div>
    </div>
  );
}

export function SizeGridSkeleton() {
  return (
    <div className="arc-products">
      {[1, 2, 3, 4].map((item) => (
        <div className="arc-card arc-card--pad arc-skeleton-card" key={item}>
          <span className="arc-skel arc-skel--line" style={{ width: "34%", height: 28, margin: "0 auto" }} />
          <span className="arc-skel arc-skel--line" style={{ width: "52%", margin: "14px auto 0" }} />
          <span className="arc-skel arc-skel--line" style={{ width: "64%", margin: "8px auto 0" }} />
        </div>
      ))}
    </div>
  );
}
