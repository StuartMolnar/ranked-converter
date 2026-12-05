type Point = readonly [number, number];
type Building = { outline: Point[]; height: number; roof: string };

const base: Point[] = [[0, 7], [7, 0], [91, 0], [100, 9], [100, 84], [90, 94], [8, 94], [0, 86]];
const sheet: Point[] = [[3, 9], [9, 3], [90, 3], [97, 10], [97, 83], [89, 91], [9, 91], [3, 85]];
const faceTransform = "matrix(1.72 -.49 .51 1.57 15 78)";
const pathToA = "M50 83 V67 L44 61 V49 H54 L59 44 V35 H74 L80 29";

function project([x, y]: Point, elevation: number) {
  return [15 + 1.72 * x + .51 * y, 78 - .49 * x + 1.57 * y - elevation];
}

function pointString(points: number[][]) {
  return points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
}

// Each wall is a small extrusion. Shared projection keeps roofs, streets and plate edges aligned.
function Relief({ outline, top, bottom, roof, light, dark, edge = "#e1c7a6" }: {
  outline: Point[]; top: number; bottom: number; roof: string; light: string; dark: string; edge?: string;
}) {
  const upper = outline.map(point => project(point, top));
  const lower = outline.map(point => project(point, bottom));
  return <g strokeLinejoin="round">
    {upper.map((point, i) => {
      const next = (i + 1) % upper.length;
      if (upper[next][0] >= point[0]) return null;
      return <polygon key={i} points={pointString([point, upper[next], lower[next], lower[i]])}
        fill={upper[next][1] < point[1] ? dark : light} stroke="#211e1a" strokeWidth=".35" />;
    })}
    <polygon points={pointString(upper)} fill={roof} stroke={edge} strokeWidth=".7" />
  </g>;
}

const blocks = ([
  { outline: [[8,13],[16,7],[29,7],[29,13],[20,13],[16,18],[8,18]], height: 4, roof: "#8e8577" },
  { outline: [[34,7],[57,7],[57,14],[49,14],[49,20],[40,20],[40,13],[34,13]], height: 7, roof: "#a09381" },
  { outline: [[63,7],[86,7],[91,12],[91,17],[82,17],[82,13],[63,13]], height: 4, roof: "#aea18e" },
  { outline: [[7,37],[20,37],[24,33],[31,33],[31,40],[25,46],[11,46],[7,42]], height: 5, roof: "#968675" },
  { outline: [[34,20],[41,20],[41,31],[50,31],[50,36],[37,36],[34,33]], height: 5, roof: "#baa88d" },
  { outline: [[55,18],[69,18],[69,27],[61,27],[61,32],[55,32]], height: 8, roof: "#c3ad8b" },
  { outline: [[70,41],[83,41],[83,37],[93,37],[93,48],[76,48],[70,45]], height: 5, roof: "#b5a58d" },
  { outline: [[8,55],[15,50],[27,50],[27,57],[21,57],[18,60],[8,60]], height: 3, roof: "#a19483" },
  { outline: [[31,47],[38,47],[38,59],[32,65],[25,65],[25,60],[31,55]], height: 6, roof: "#ab9b83" },
  { outline: [[60,48],[71,48],[71,54],[65,54],[65,65],[57,65],[54,62],[54,56],[60,56]], height: 7, roof: "#998d7d" },
  { outline: [[82,55],[93,55],[93,71],[86,77],[76,77],[76,69],[82,64]], height: 4, roof: "#bdad94" },
  { outline: [[8,69],[16,69],[23,76],[39,76],[39,85],[15,85],[8,78]], height: 5, roof: "#978b78" },
  { outline: [[60,75],[66,69],[72,69],[72,81],[69,85],[58,85],[58,79]], height: 4, roof: "#b0a18b" },
] satisfies Building[]).sort((a, b) => Math.max(...a.outline.map(p => project(p, 0)[1])) - Math.max(...b.outline.map(p => project(p, 0)[1])));

export default function TacticalMap() {
  return <svg className="tactical-model" viewBox="0 0 248 246" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="map-copper" x2=".3" y2="1" gradientUnits="objectBoundingBox">
        <stop stopColor="#ebd5a9"/><stop offset=".28" stopColor="#a07655"/><stop offset=".56" stopColor="#c39876"/><stop offset="1" stopColor="#6b4e3d"/>
      </linearGradient>
      <linearGradient id="map-felt" x2="1" y2=".8">
        <stop stopColor="#494a42"/><stop offset=".5" stopColor="#333832"/><stop offset="1" stopColor="#212722"/>
      </linearGradient>
      <pattern id="map-grid" width="4" height="4" patternUnits="userSpaceOnUse">
        <path d="M0 4V0H4" fill="none" stroke="#c7c1aa" strokeOpacity=".2" strokeWidth=".28"/>
      </pattern>
      <pattern id="map-hatch" patternUnits="userSpaceOnUse" width="2.3" height="2.3">
        <path d="m-1 1 2-2m-1 3.3 2.3-2.3m-1 3.3 2-2" fill="none" stroke="#f6c99b" strokeWidth=".38"/>
      </pattern>
      <path id="map-site-b" d="M8 22h13l5-5h4v12l-6 5H8Z"/>
      <path id="map-site-a" d="M73 18h18v13l-5 4H72v-7l3-3z"/>
    </defs>
    <Relief outline={base} top={-7} bottom={-12} roof="#796a58" light="#695043" dark="#453930" edge="#af987b"/>
    <Relief outline={base} top={-4} bottom={-7} roof="#433c35" light="#2f2d29" dark="#24231e" edge="#423d35"/>
    <Relief outline={base} top={0} bottom={-4} roof="url(#map-copper)" light="#b68866" dark="#70543e" edge="#f1d6aa"/>
    <Relief outline={sheet} top={.5} bottom={0} roof="url(#map-felt)" light="#282a23" dark="#201e19" edge="#392e26"/>
    <g transform={faceTransform}>
      <polygon points="3,9 9,3 90,3 97,10 97,83 89,91 9,91 3,85" fill="url(#map-grid)"/>
      <path d="M8 48h13l7-6m44-4h13l8-8M62 73l9-9v-6l6-6m-57 9 8 7h11M8 64h10l13 9h10" fill="none" stroke="#788979" strokeWidth=".7"/>
      <g fill="#794e3e" stroke="#e8b18c" strokeWidth=".7"><use href="#map-site-a"/><use href="#map-site-b"/></g>
      <g fill="url(#map-hatch)" opacity=".37"><use href="#map-site-a"/><use href="#map-site-b"/></g>
      <path d="M17 29v-7h3.6c3.1 0 3.1 3.1.3 3.2 3.4-.1 3.6 3.8-.1 3.8z M17 25.3h3.4 M79.6 28.7l3.1-7.5h1.1l3 7.5m-6-2.2h5.1"
        fill="none" stroke="#fff0d1" strokeWidth="1.4" strokeLinejoin="round"/>
      <path d="M44 42h10m-15 9v8l5 5h6m-4-21h3m-10 1v3" fill="none" stroke="#b5ac91" strokeWidth=".65"/>
      <path className="tactical-route" d={pathToA} fill="none" pathLength="1" stroke="#e7a36e" strokeWidth="1.8" strokeLinejoin="bevel"/>
      <path d={pathToA} fill="none" pathLength="1" stroke="#242a25" strokeWidth=".6" strokeDasharray=".017 .028"/>
      <circle cx="50" cy="83" r="2.1" fill="#d59c72" stroke="#ffe1b3" strokeWidth=".65"/>
    </g>
    {blocks.map(({ outline, height, roof }, i) =>
      <Relief key={i} outline={outline} top={height} bottom={0} roof={roof} light="#84705b" dark="#594d41"/>
    )}
    <g transform={faceTransform}>
      {([[5,10],[92,7],[94,83],[7,83]] as const).map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}>
        <circle r="1.1" fill="#c6ac86" stroke="#3c362d" strokeWidth=".45"/>
        <path d="m-.5.4 1-.8" stroke="#574739" strokeWidth=".4"/>
      </g>)}
    </g>
  </svg>;
}
