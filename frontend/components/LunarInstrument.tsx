/** An original winged promotion pin, cast in copper and inlaid with enamel. */
export default function PromotionCrest() {
  return (
    <svg className="promotion-crest" viewBox="0 0 320 320" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="crest-bronze" x1=".12" x2=".82" y1="0" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#f6dfb6" />
          <stop offset=".18" stopColor="#bd865c" />
          <stop offset=".39" stopColor="#6d4937" />
          <stop offset=".55" stopColor="#e3bc91" />
          <stop offset=".74" stopColor="#9a6a4d" />
          <stop offset="1" stopColor="#4a3229" />
        </linearGradient>
        <linearGradient id="crest-silver" x1="0" y1="0" x2=".68" y2="1">
          <stop stopColor="#fff1d6" /><stop offset=".32" stopColor="#d9c9b2" />
          <stop offset=".66" stopColor="#9a968c" /><stop offset="1" stopColor="#6c6860" />
        </linearGradient>
        <linearGradient id="crest-enamel" x1="0" x2=".75" y1="0" y2="1">
          <stop stopColor="#fcf0d5" /><stop offset=".52" stopColor="#dac7aa" /><stop offset="1" stopColor="#a28f73" />
        </linearGradient>
        <linearGradient id="crest-dark" x1="0" y1="0" x2=".84" y2="1">
          <stop stopColor="#433e37" /><stop offset=".5" stopColor="#252624" /><stop offset="1" stopColor="#171918" />
        </linearGradient>
        <linearGradient id="crest-gem" x1="0" y1="0" x2=".85" y2="1">
          <stop stopColor="#ffe6bc" /><stop offset=".36" stopColor="#d78849" />
          <stop offset=".7" stopColor="#a04b23" /><stop offset="1" stopColor="#542c21" />
        </linearGradient>
        <path id="crest-wing-edge" d="M148 112C114 111 87 91 59 72 38 58 25 49 10 46c7 28 24 50 48 65l-23-7c9 19 29 34 49 40l-17-2c11 14 35 26 58 29l22-8z" />
        <g id="crest-wing">
          <use href="#crest-wing-edge" transform="translate(0 4)" fill="#503e34" stroke="#3b3028" strokeWidth="2" strokeLinejoin="round" />
          <use href="#crest-wing-edge" fill="url(#crest-bronze)" stroke="#dcc2a0" strokeWidth=".95" strokeLinejoin="round" />
          <path d="M17 52c36 15 64 56 123 68l-4 11C83 123 35 93 17 52Z" fill="url(#crest-silver)" stroke="#715846" strokeWidth="1.2" />
          <path d="M22 58c33 18 61 51 111 63-44-9-84-34-111-63Z" fill="url(#crest-enamel)" />
          <path d="M19 55c32 15 63 53 117 65" fill="none" stroke="#f2e5ce" strokeWidth="1.1" />
          <path d="M45 111c25 9 56 25 90 27l-4 9c-34-5-68-18-86-36Z" fill="url(#crest-silver)" stroke="#705a48" strokeWidth="1.2" />
          <path d="M49 114c22 9 47 21 78 25" fill="none" stroke="#edddc3" strokeWidth="1.05" />
          <path d="M81 149c14 3 31 9 49 8l-3 8c-20-3-34-8-46-16Z" fill="url(#crest-enamel)" stroke="#705a48" strokeWidth="1" />
          <path d="M34 72c17 16 47 39 74 49m-45 2c15 9 32 16 50 20" fill="none" stroke="#635a4e" strokeWidth=".7" opacity=".8" />
        </g>
        <path id="crest-shield" d="M160 64c13 15 27 22 50 26l-6 50c-3 29-18 52-44 72-26-20-41-43-44-72l-6-50c23-4 37-11 50-26Z" />
        <clipPath id="crest-gem-clip"><path d="M160 87l17 12 4 24-21 26-21-26 4-24z" /></clipPath>
      </defs>
      <g transform="translate(0 1) rotate(-5 160 153)">
        <g className="promotion-crest__left"><use href="#crest-wing" /></g>
        <g className="promotion-crest__right"><use href="#crest-wing" transform="translate(320 0) scale(-1 1)" /></g>
        <g className="promotion-crest__body">
          <use href="#crest-shield" transform="translate(0 5)" fill="#614736" stroke="#332920" strokeWidth="2" />
          <use href="#crest-shield" fill="url(#crest-bronze)" stroke="#edd7b7" strokeWidth="1.3" />
          <path d="M160 72c12 12 25 18 43 22l-5 45c-3 27-16 48-38 66-22-18-35-39-38-66l-5-45c18-4 31-10 43-22Z" fill="url(#crest-dark)" stroke="#584231" strokeWidth="1.5" />
          <path d="M160 78c11 10 23 16 36 19l-4 40c-2 24-12 41-32 60-20-19-30-36-32-60l-4-40c13-3 25-9 36-19Z" fill="none" stroke="#ad8e68" strokeWidth=".9" />
          <path d="m136 147 24 13 24-13-3 8-21 14-21-14z" fill="url(#crest-silver)" stroke="#514438" strokeWidth="1" />
          <path d="m142 167 18 10 18-10-18 18z" fill="url(#crest-bronze)" />
          <path d="m160 82 21 14 5 28-26 32-26-32 5-28z" fill="url(#crest-bronze)" stroke="#201e1b" strokeWidth="1.7" />
          <path d="m160 87 17 12 4 24-21 26-21-26 4-24z" fill="url(#crest-gem)" stroke="#efca99" strokeWidth=".75" />
          <path d="m160 87-8 18-9-6z" fill="#ffdb9d" /><path d="m160 87 9 18 8-6z" fill="#e4a467" />
          <path d="m143 99 9 6-13 18z" fill="#edb479" /><path d="m177 99-8 6 12 18z" fill="#874420" />
          <path d="m139 123 14 2 7 24z" fill="#ba7641" /><path d="m181 123-14 2-7 24z" fill="#71381e" />
          <path d="m152 105 8-4 9 4-2 20-7 7-7-7z" fill="url(#crest-gem)" stroke="#f1c58a" strokeWidth=".5" />
          <path d="m143 99 17-12 8 6m-29 30 4-24" fill="none" stroke="#ffe6bb" strokeWidth="1.1" />
          <g clipPath="url(#crest-gem-clip)"><path className="promotion-crest__glint" d="m126 140 27-63h8l-26 63z" fill="#fff5de" /></g>
        </g>
      </g>
    </svg>
  );
}
