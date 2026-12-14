// Only anonymous, coarse city totals are returned to clients.
const cityIds = new Set(["moscow","spb","kazan","ekb","novosibirsk","nnov","samara","rostov","krasnodar","voronezh","perm","ufa","chelyabinsk","omsk","krasnoyarsk","irkutsk","vladivostok","khabarovsk","tyumen","tver","tula","kaliningrad","minsk","gomel","brest","kyiv","lviv","odesa","kharkiv","dnipro","almaty","astana","bishkek","tashkent","tbilisi","yerevan","baku","chisinau","riga","tallinn","vilnius","helsinki","warsaw","berlin","prague","vienna","london","paris","telaviv","istanbul","newyork","losangeles","toronto","taipei","seoul","tokyo","singapore","sydney","saopaulo","capetown","saki"]);
export function localityBands(rows) {
  const counts = new Map(), seen = new Set();
  for (const {uid,city} of rows) {
    if (!uid || seen.has(uid) || !(cityIds.has(city)||(typeof city==="string"&&/^geo_[1-9][0-9]{0,9}$/.test(city)))) continue;
    seen.add(uid);
    counts.set(city,(counts.get(city)||0)+1);
  }
  return [...counts].filter(([,n])=>n>=3).map(([id,n])=>({
    id, band:n<10?"3–9":n<20?"10–19":n<50?"20–49":n<100?"50–99":"100+"
  })).sort((a,b)=>a.id.localeCompare(b.id));
}
