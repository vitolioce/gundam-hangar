import { t } from "../i18n";
import { useLocale } from "../i18n/react";
// Illustrazione astratta originale dell'hangar: non rappresenta una carta o unità ufficiale.
export default function HangarGraphic() {
  useLocale();
  return (
    <div className="hangar-graphic" aria-hidden="true">
      <svg viewBox="0 0 600 440" fill="none">
        <defs>
          <pattern
            id="grid"
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <path d="M28 0H0V28" stroke="#b0a3a8" strokeOpacity=".1" />
          </pattern>
          <linearGradient
            id="platform"
            x1="300"
            y1="190"
            x2="300"
            y2="380"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#a3939a" stopOpacity=".16" />
            <stop offset="1" stopColor="#b7aaaf" stopOpacity=".02" />
          </linearGradient>
          <linearGradient
            id="pillar"
            x1="230"
            y1="70"
            x2="350"
            y2="280"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#a19198" stopOpacity=".23" />
            <stop offset="1" stopColor="#a19198" stopOpacity=".02" />
          </linearGradient>
        </defs>
        <path d="M0 0H600V440H0z" fill="url(#grid)" />
        <g stroke="#a7989e" strokeOpacity=".22" strokeWidth="1">
          <path d="m45 304 252-146 252 146-252 145Z" />
          <path d="m72 288 252 146M101 272l252 146M128 256l252 146M156 240l252 146M184 224l252 146M212 208l252 146M240 192l252 146M268 176l252 146" />
          <path d="M72 320 324 174M100 336l252-146M128 352l252-146M156 368l252-146M184 384l252-146M212 400l252-146M240 416l252-146M268 432l252-146" />
        </g>
        <path
          d="m124 284 173-100 174 100v19L297 404 124 303Z"
          fill="#361c27"
          stroke="#a14462"
        />
        <path
          d="m124 284 173-100 174 100-174 101Z"
          fill="url(#platform)"
          stroke="#b4496b"
        />
        <path
          d="m144 284 153-88 153 88-153 89Z"
          stroke="#a5959c"
          strokeOpacity=".4"
          strokeDasharray="5 6"
        />
        <path
          d="m187 285 110-63 110 63-110 63Z"
          fill="#241b1f"
          stroke="#76656c"
        />
        <ellipse
          cx="297"
          cy="285"
          rx="76"
          ry="42"
          stroke="#c2b8bc"
          strokeOpacity=".45"
        />
        <path
          d="M221 285h152m-76-42v84"
          stroke="#c2b8bc"
          strokeOpacity=".3"
          strokeDasharray="3 5"
        />
        <g fill="url(#pillar)" stroke="#928087" strokeWidth="1">
          <path d="m183 114 27-16 16 9v154l-27 16-16-9Z" />
          <path d="m373 114 27-16 16 9v154l-27 16-16-9Z" />
          <path d="m183 114 190 0 27-16H210Z" />
          <path d="M199 125h190v13H199z" />
        </g>
        <path
          d="M199 125v151m190-151v151M210 98v154m190-154v154"
          stroke="#98868e"
          strokeOpacity=".6"
        />
        <path
          d="M215 143h158M215 153h158"
          stroke="#b7aaaf"
          strokeOpacity=".2"
        />
        <path
          d="M248 138v66m98-66v66"
          stroke="#ae9fa5"
          strokeDasharray="2 5"
          strokeOpacity=".55"
        />
        <path
          d="m273 218 24-14 24 14v28l-24 14-24-14Z"
          stroke="var(--secondary)"
          strokeOpacity=".8"
        />
        <path
          d="m273 218 24 14 24-14m-24 14v28"
          stroke="var(--secondary)"
          strokeOpacity=".5"
        />
        <path
          d="M154 310v9m9-4v9m9-4v9M421 312v9m9-14v9m9-14v9"
          stroke="var(--secondary)"
          strokeWidth="3"
        />
        <path
          d="M60 100h72m-72 0v52M492 355h52v-52M60 100l5 5m479 250-5-5"
          stroke="#c0b5ba"
          strokeOpacity=".6"
        />
        <path
          d="m304 216 54-50h87m-185 98-59-43H99"
          stroke="#a4949b"
          strokeOpacity=".55"
        />
        <circle cx="304" cy="216" r="3" fill="var(--secondary)" />
        <circle cx="260" cy="264" r="3" fill="var(--secondary)" />
        <g
          fill="#ab9da3"
          fontFamily="monospace"
          fontSize="9"
          letterSpacing="1.5"
        >
          <text x="363" y="157">
            {t("hangargraphic.assembly.bay")}</text>
          <text x="99" y="212">
            {t("hangargraphic.system.ready")}</text>
          <text x="58" y="85">
            {t("hangargraphic.hgr.001")}</text>
          <text x="447" y="381">
            {t("hangargraphic.local.system")}</text>
        </g>
      </svg>
      <div className="graphic-coordinate">
        <span className="live-dot" />
        {t("hangargraphic.hangar.online")}<span>01 / ∞</span>
      </div>
    </div>
  );
}
