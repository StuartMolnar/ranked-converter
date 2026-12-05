/** A faceted crystal held in an open, Art Deco brass induction frame. */
export default function HextechCore() {
  return (
    <svg className="atlas-hexcore" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="hex-brass" x1="0" y1="0" x2=".88" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#fff1c4"/><stop offset=".17" stopColor="#cf9f64"/><stop offset=".4" stopColor="#92704a"/><stop offset=".57" stopColor="#eed1a1"/><stop offset=".74" stopColor="#987148"/><stop offset="1" stopColor="#533a29"/>
        </linearGradient>
        <linearGradient id="hex-chamfer" x2="1" y2=".3">
          <stop stopColor="#83603f"/><stop offset=".2" stopColor="#f0c99b"/><stop offset=".35" stopColor="#ffffde"/><stop offset=".52" stopColor="#d4ae7b"/><stop offset=".79" stopColor="#8f6749"/><stop offset="1" stopColor="#cbb68a"/>
        </linearGradient>
        <linearGradient id="hex-ivory" x1=".05" y1=".12" x2=".85" y2=".85">
          <stop stopColor="#fff4d9"/><stop offset=".4" stopColor="#e0d1b1"/><stop offset=".62" stopColor="#cfc09f"/><stop offset="1" stopColor="#a5967c"/>
        </linearGradient>
        <linearGradient id="hex-copper" x1=".1" x2=".88" y2=".25">
          <stop stopColor="#4b352e"/><stop offset=".22" stopColor="#9e6447"/><stop offset=".4" stopColor="#e8ab78"/><stop offset=".55" stopColor="#80513e"/><stop offset="1" stopColor="#342c2b"/>
        </linearGradient>
        <linearGradient id="hex-mainfacet" x1=".2" y1="0" x2=".87" y2="1">
          <stop stopColor="#c4ffff"/><stop offset=".22" stopColor="#8fd7e7"/><stop offset=".55" stopColor="#6097c1"/><stop offset=".84" stopColor="#3c5a91"/><stop offset="1" stopColor="#2f4869"/>
        </linearGradient>
        <linearGradient id="hex-facet-l" x1=".92" x2=".15" y2=".92">
          <stop stopColor="#b2e5ef"/><stop offset=".44" stopColor="#649db8"/><stop offset=".7" stopColor="#426d92"/><stop offset="1" stopColor="#233956"/>
        </linearGradient>
        <linearGradient id="hex-facet-r" x1=".1" y1=".8" x2=".9" y2="0">
          <stop stopColor="#344371"/><stop offset=".4" stopColor="#526aab"/><stop offset=".72" stopColor="#76b6cf"/><stop offset="1" stopColor="#c3eef3"/>
        </linearGradient>
        <radialGradient id="hex-halo">
          <stop stopColor="#92cde9" stopOpacity=".3"/><stop offset=".55" stopColor="#669fb8" stopOpacity=".1"/><stop offset="1" stopColor="#6095c2" stopOpacity="0"/>
        </radialGradient>
        <radialGradient id="hex-pulse" cx=".37" cy=".43" r=".73">
          <stop stopColor="#e3fffe"/><stop offset=".27" stopColor="#b4ebee"/><stop offset=".62" stopColor="#77b8ce"/><stop offset="1" stopColor="#5585a5"/>
        </radialGradient>
        <radialGradient id="hex-rivet" cx=".3" cy=".23" r=".85">
          <stop stopColor="#fff5d3"/><stop offset=".5" stopColor="#c2a477"/><stop offset=".74" stopColor="#795a3b"/><stop offset="1" stopColor="#45372c"/>
        </radialGradient>
        <g id="hex-bolt">
          <circle r="5.7" fill="#433627"/><circle r="4.2" fill="url(#hex-rivet)"/>
          <path d="m-2 1.4 4-2.8" stroke="#604a34" strokeWidth="1.2"/>
        </g>
      </defs>
      <g transform="rotate(11 200 200)" strokeLinejoin="round">
        {/* The back of an open mounting fork stays visible through the frame. */}
        <path d="m124 94 17-12 9 12-5 142 38 58 44 6 38-50 3-149 13-12 12 12-8 163-49 70-68-7-59-82z" fill="#342f2a" stroke="#725943" strokeWidth="2"/>
        <path d="m138 91-7 148 44 65m103-203-3 154-43 57" fill="none" stroke="#b18a61" strokeWidth="2"/>
        <path d="m138 94-7 136 15 32m133-158-7 144" fill="none" stroke="#8b674a" strokeWidth="6"/>
        <ellipse cx="202" cy="178" rx="102" ry="144" fill="url(#hex-halo)"/>
        {/* Monocrystal, cut with a broad table and irregular reflective side facets. */}
        <g className="atlas-hexcore__crystal">
          <path d="m208 51 43 33 12 38-12 97-53 53-48-43-12-94 16-48z" fill="#355473" stroke="#a4cfda" strokeWidth="1.5"/>
          <path d="m208 51 43 33-31 17-33-8-33-6z" fill="#8fb9c8"/>
          <path d="m208 51 12 50-29-13-37-1z" fill="#cbe4df"/>
          <path d="m154 87 33 6-23 34-26 8z" fill="#a7d3d7"/>
          <path d="m251 84 12 38-20 8-23-29z" fill="#84b5d1"/>
          <path d="m187 93 33 8 23 29-15 83-32 31-24-27-8-90z" fill="url(#hex-mainfacet)"/>
          <path d="m138 135 26-8 8 90-22 12z" fill="url(#hex-facet-l)"/>
          <path d="m243 130 20-8-12 97-23-6z" fill="url(#hex-facet-r)"/>
          <path d="m150 229 22-12 24 27 2 28z" fill="#728caa"/>
          <path d="m196 244 32-31 23 6-53 53z" fill="#8897ba"/>
          <path d="m150 229 46 15 2 28z" fill="#486785"/>
          <path d="m164 127 23-34 33 8m-48 116 24 27 32-31 15-83m-92 99-13-94 26-8" stroke="#e2f5ed" strokeOpacity=".54" fill="none" strokeWidth="1.3"/>
          <g className="atlas-hexcore__light">
            <path d="m185 146 25-12 13 15-8 32-19 16-15-22z" fill="url(#hex-pulse)" opacity=".75"/>
            <path d="m184 152 18 9 18-19-9 30-17 17 6-26z" fill="#b3eced" opacity=".72"/>
            <path d="m187 151 14 9 15-15-8 22-12 12 5-17z" fill="#e5fffe" opacity=".84"/>
          </g>
          <path d="m152 113 18-12-7 16-12 5zm68-11 12 14-19-6z" fill="#edffff" opacity=".6"/>
          <g stroke="#f2ffff" fill="none" strokeOpacity=".46" strokeWidth="1.2">
            <path d="m180 137 7 10 11-13 6 4m5 46 8 10-5 11m-57-53 7 16-4 5m82-27 8-7-3 12"/>
          </g>
        </g>
        {/* Faceted cheek plates and two partly exposed copper windings. */}
        <path d="m109 79 20-16 14 7 2 34 16 12-3 16-16 8-6 65 17 27 26 18 1 23-26-8-29-20-22-35 4-72-13-20z" fill="url(#hex-brass)" stroke="#382c24" strokeWidth="2.6"/>
        <path d="m100 114 12-32 16-12-4 40 12 18-8 77 16 29-14-2-19-26 6-78z" fill="url(#hex-ivory)"/>
        <path d="m108 82 17-15-10 40-10 9-9-3z" fill="url(#hex-chamfer)"/>
        <path d="m122 109 3-27 4-4-3 28 9 13 1 9z" fill="#8c7755"/>
        <path d="m132 77 9-6 2 31 15 11-5 10-13-8-10-10z" fill="url(#hex-copper)"/>
        <path d="m132 82 9-3m-9 10 9-3m-9 10 9-3m-8 10 10-3m-7 9 11-3m-5 9 10-4" stroke="#dcad7c" strokeWidth="2"/>
        <path d="m142 130 16-7-1 8-14 8-7 66 15 25 27 19-6 9-31-18-21-33 8-73z" fill="#65513e"/>
        <path d="m111 138-3 63 4 9m13 20 16 15 22 11" stroke="#f6e4bd" fill="none" strokeWidth="1.7"/>
        <use href="#hex-bolt" x="119" y="119"/>
        <path d="m270 80 19-13 15 12 4 34-12 23-6 80-20 31-35 18-19-8 3-15 30-20 16-26 6-59-17-10 4-15 12-6z" fill="url(#hex-brass)" stroke="#382c24" strokeWidth="2.6"/>
        <path d="m290 71 10 9 4 28-11 23-4 73-11 21 6-85 10-29z" fill="url(#hex-chamfer)"/>
        <path d="m279 85 9-8 3 29-10 17-8-5-15 4 1-10 13-8z" fill="url(#hex-copper)"/>
        <path d="m279 87 9 4m-11 3 12 4m-15 3 15 4m-20 1 16 6m-23 1 17 4" fill="none" stroke="#dcad7c" strokeWidth="2"/>
        <path d="m279 132 10-4-7 76-18 28-33 18-8-5 29-20 17-26z" fill="url(#hex-ivory)"/>
        <path d="m269 210-12 17-24 15" fill="none" stroke="#a28a63" strokeWidth="2"/>
        <use href="#hex-bolt" x="292" y="115"/>
        {/* Front yoke, stepped escutcheon and tapered mounting foot. */}
        <path d="m117 209 17 3 28 33 35 9 39-10 34-28 13 4-5 24-31 32-16 31-10 27-35 14-34-23-8-27-14-27-21-29z" fill="#614b36" stroke="#352c25" strokeWidth="2.5"/>
        <path d="m116 210 12 2 30 38 40 13 43-16 32-29 9 3-5 12-34 29-42 21-54-22-28-34z" fill="url(#hex-chamfer)"/>
        <path d="m128 231 25 29 46 17 40-17 32-27-6 16-35 32-11 34-26 16-25-19-13-37-27-28z" fill="url(#hex-brass)"/>
        <path d="m153 264 20 9 12 16 24 5 16-17 18-12-13 21-9 27-22 15-23-18-11-32z" fill="#504433"/>
        <path d="m164 270 15 8 11 18 18 4 14-12-6 20-15 11-19-13z" fill="url(#hex-ivory)"/>
        <path d="m180 279 17 4 21-9-12 18-16-3z" fill="url(#hex-chamfer)"/>
        <path d="m160 298 12 16 15 12 14 5 17-8 10-17-6 23-32 20-31-21z" fill="url(#hex-copper)"/>
        <path d="m161 311 12 14 18 11 26-14m-55-4 10 12 18 10 25-13" fill="none" stroke="#d2a479" strokeWidth="1.5"/>
        <path d="m168 328 23 14 26-14-3 13-24 12-21-13z" fill="url(#hex-brass)" stroke="#41342a" strokeWidth="1.5"/>
      </g>
    </svg>
  );
}
