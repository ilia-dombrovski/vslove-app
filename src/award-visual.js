window.OgonekAwardVisual=(function(){
/* Enamel face, lower facet. No paint-server IDs: a medal can appear in
   statistics, the profile and the chest at the same time. */
const TIERS={
  bronze:["#489ddd","#2165a9"],silver:["#30bda8","#107882"],
  gold:["#397cce","#24488e"],ruby:["#f36569","#ad284e"],
  flame:["#bf4647","#842538"],blue:["#428bd2","#20589b"],
  violet:["#6c7ad7","#373f90"],green:["#45ba91","#1d7964"]
};
const spark='<path fill="#fff3ac" d="M0-7Q.6-.6 6 0Q.6.6 0 7Q-.6.6-6 0Q-.6-.6 0-7"/>';
const flame=`<path fill="#ff791c" d="M50 14C51 26 69 34 69 49A19 19 0 1 1 31 49Q31 39 40 32Q39 42 46 43Q41 29 50 14Z"/>
  <path fill="#ffd044" d="M50 39C51 46 60 49 60 58A10 10 0 0 1 40 58Q40 52 45 49Q44 54 48 55Q46 48 50 39Z"/>`;
const IC={
  flame:n=>`<g transform="translate(0 -3)">${flame}</g>
    <path fill="#d97728" d="M12 63L31 59V83L12 87L18 74ZM88 63L69 59V83L88 87L82 74Z"/>
    <rect x="22" y="58" width="56" height="27" rx="6" fill="#ae5924"/>
    <rect x="22" y="56" width="56" height="26" rx="6" fill="#ffdb76"/>
    <path d="M27 58H73" stroke="#fff1b1" stroke-width="3" stroke-linecap="round"/>
    <text x="50" y="78" text-anchor="middle" fill="#14294c" font-family="Alegreya,Georgia,serif" font-size="27" font-weight="800" style="font-variant-numeric:lining-nums">${n}</text>`,
  book:()=>`<path fill="#173965" d="M20 33Q35 28 50 36Q65 28 80 33V72Q62 67 50 75Q38 67 20 72Z"/>
    <path fill="#ffda83" d="M20 29Q35 24 50 32Q65 24 80 29V68Q62 63 50 71Q38 63 20 68Z"/>
    <path fill="#fff7df" d="M24 25Q38 22 50 30Q62 22 76 25V62Q62 60 50 67Q38 60 24 62Z"/>
    <path fill="#ffebbc" d="M50 30Q62 22 76 25V62Q62 60 50 67Z"/>
    <path fill="#ea5054" d="M59 26L68 24V56L63 51L59 56Z"/>
    <path d="M30 36L43 38M30 44L43 46M30 52L39 53" stroke="#d89c42" stroke-width="3" stroke-linecap="round"/>`,
  gospels:()=>[["#76d7ff",34],["#ffbd50",25],["#83e3bc",30],["#ff8173",34]].map(([c,y],i)=>
    `<g transform="translate(${22+i*14} ${y}) rotate(${i===3?9:0} 6 36)">
       <rect width="12" height="${73-y}" rx="3" fill="${c}"/>
       <path d="M2 7H10M2 ${66-y}H10" stroke="#fff5c9" stroke-width="3"/>
     </g>`).join(""),
  fire3:()=>`<g transform="translate(-1 32) scale(.56)">${flame}</g>
    <g transform="translate(45 32) scale(.56)">${flame}</g>
    <g transform="translate(5 4) scale(.9)">${flame}</g>`,
  sun:()=>`<path d="M50 20V27M30 27L35 33M70 27L65 33M21 45L28 46M79 45L72 46" stroke="#ffdf76" stroke-width="5" stroke-linecap="round"/>
    <circle cx="50" cy="50" r="16" fill="#ffb02e"/><circle cx="50" cy="48" r="14" fill="#ffda59"/>
    <path fill="#77d7bc" d="M17 51Q44 51 59 77L50 83L19 66Z"/>
    <path fill="#32ae91" d="M31 73Q55 50 83 52L81 66L50 83Z"/>`,
  tablets:()=>`<path fill="#b9d1e4" d="M21 72V39A14 14 0 0 1 49 39V72ZM51 72V39A14 14 0 0 1 79 39V72Z"/>
    <path fill="#fff3ce" d="M21 67V37A13 13 0 0 1 47 37V67ZM51 67V37A13 13 0 0 1 77 37V67Z"/>
    <path d="M29 39H39M29 48H39M29 57H37M59 39H69M59 48H69M59 57H67" stroke="#c68e47" stroke-width="4" stroke-linecap="round"/>`,
  wheat:()=>`<path d="M50 77V31" stroke="#ffdc72" stroke-width="4" stroke-linecap="round"/>
    <path fill="#fff0a1" d="M50 38Q38 26 50 15Q62 26 50 38Z"/>
    ${[0,13,26].map((y,i)=>`<path transform="translate(0 ${y})" fill="${["#ffe585","#ffcc50","#ffae35"][i]}" d="M49 46Q31 46 31 29Q48 29 49 46ZM51 46Q69 46 69 29Q52 29 51 46Z"/>`).join("")}`,
  quiz:()=>`<path fill="#e88627" d="M50 23A26 24 0 0 0 32 65L30 79L48 71A26 24 0 1 0 50 23Z"/>
    <path fill="#ffcb42" d="M50 19A26 24 0 0 0 32 61L30 75L48 67A26 24 0 1 0 50 19Z"/>
    <path d="M41 37C42 26 61 26 59 38C58 43 50 43 50 49" stroke="#17396d" stroke-width="6" fill="none" stroke-linecap="round"/>
    <circle cx="50" cy="58" r="3.6" fill="#17396d"/>`,
  crown:()=>`<path fill="#ef8e2d" d="M20 34L36 45L50 25L64 45L80 34L72 70H28Z"/>
    <path fill="#ffda64" d="M20 32L36 42L50 22L64 42L80 32L72 61H28Z"/>
    <path fill="#ea4755" d="M50 39L57 48L50 57L43 48Z"/>
    <rect x="26" y="65" width="48" height="7" rx="3" fill="#ffcf4d"/>`,
  bible:()=>`<g transform="rotate(-9 50 50)">
    <rect x="27" y="20" width="46" height="56" rx="8" fill="#313345"/>
    <rect x="30" y="62" width="41" height="11" rx="5" fill="#ffefcd"/>
    <path fill="#454448" d="M27 68V28Q27 20 36 20H71Q74 20 74 23V62H35Q28 62 27 68Z"/>
    <path d="M35 23V59" stroke="#676573" stroke-width="3"/>
    <path d="M44 34H65M44 43H59" stroke="#f3ce83" stroke-width="4" stroke-linecap="round"/>
    <path fill="#454448" d="M55 66H65V82L60 78L55 82Z"/></g>`
};
function medalSvg(a,size=52){
  const [face,shade]=TIERS[a.tier];
  const frame="M44 4Q50 1 56 4L88 21Q94 24 94 31V65Q94 72 88 75L56 92Q50 95 44 92L12 75Q6 72 6 65V31Q6 24 12 21Z";
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
    <path d="${frame}" transform="translate(0 4)" fill="#b36b2e"/>
    <path d="${frame}" fill="#ffc352"/>
    <path fill="#ffe89b" d="M6 48V31Q6 24 12 21L44 4Q50 1 56 4L88 21Q94 24 94 31V48L50 27Z"/>
    <path d="${frame}" fill="${shade}" transform="translate(7 6.7) scale(.86)"/>
    <path d="M15 54V31Q15 29 19 27L47 12Q50 10 53 12L81 27Q85 29 85 31V46Q49 36 15 54Z" fill="${face}"/>
    <path d="M14 24L44 8" stroke="#fff7ce" stroke-width="3" stroke-linecap="round"/>
    ${a.icon}
    <g transform="translate(19 33) scale(.78)">${spark}</g><g transform="translate(80 22)">${spark}</g>
  </svg>`;
}
return {TIERS,IC,medalSvg};
})();
