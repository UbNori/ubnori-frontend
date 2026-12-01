/** 첫 화면의 장식 그림: 우리 와펜과 상대를 기다리는 와펜, 던져진 윷가락. 특정 학교를 넣지 않는다. */
export function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 342 226" aria-hidden="true">
      <circle className="hero-art__home" cx="86" cy="68" r="60" />
      <circle className="hero-art__home-stitch" cx="86" cy="68" r="50" />
      <text className="hero-art__home-text" x="86" y="83" textAnchor="middle">
        우리
      </text>
      <circle className="hero-art__away" cx="256" cy="68" r="60" />
      <circle className="hero-art__away-stitch" cx="256" cy="68" r="49" />
      <text className="hero-art__away-text" x="256" y="91" textAnchor="middle">
        ?
      </text>
      <g transform="rotate(-24 66 175)">
        <rect className="ub-yut-face" x="14" y="165" width="104" height="22" rx="11" />
        <path
          className="ub-yut-mark"
          d="M40 170l12 12M52 170l-12 12M60 170l12 12M72 170l-12 12M80 170l12 12M92 170l-12 12"
        />
      </g>
      <g transform="rotate(15 140 186)">
        <rect className="ub-yut-back" x="88" y="176" width="104" height="22" rx="11" />
        <path className="ub-yut-grain" d="M100 182h80" />
      </g>
      <g transform="rotate(-7 216 164)">
        <rect className="ub-yut-face" x="164" y="154" width="104" height="22" rx="11" />
        <path
          className="ub-yut-mark"
          d="M190 159l12 12M202 159l-12 12M210 159l12 12M222 159l-12 12M230 159l12 12M242 159l-12 12"
        />
      </g>
      <g transform="rotate(32 268 190)">
        <rect className="ub-yut-face" x="216" y="180" width="104" height="22" rx="11" />
        <path
          className="ub-yut-mark"
          d="M242 185l12 12M254 185l-12 12M262 185l12 12M274 185l-12 12M282 185l12 12M294 185l-12 12"
        />
      </g>
    </svg>
  );
}
