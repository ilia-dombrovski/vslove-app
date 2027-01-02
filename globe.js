/* Огонёк: глобус читателей.
   Планета похожа на Землю: материки разделены на страны-книги Библии по порядку.
   Северная Америка — Пятикнижие и исторические книги, Южная Америка — поэтические книги и большие пророки,
   Африка — малые пророки, Европа — Евангелия и Деяния, Азия — послания Павла,
   Австралия — общие послания и Откровение. Читатель стоит на той книге, которую читает сейчас;
   у кого сегодня горит огонёк — над ним пламя, и оно подсвечивает землю вокруг.
   Данные даёт auth.js: OgonekGlobe.open({...}) и OgonekGlobe.setPeople(list). */
(function () {
  "use strict";
  // [сокращение, короткая подпись на глобусе, глав, полное название в карточке]
  const BOOKS = [["Быт.","Бытие",50,"Бытие"],["Исх.","Исход",40,"Исход"],["Лев.","Левит",27,"Левит"],["Числ.","Числа",36,"Числа"],["Втор.","Второзаконие",34,"Второзаконие"],["Иис. Н.","Иисус Навин",24,"Книга Иисуса Навина"],["Суд.","Судьи",21,"Книга Судей Израилевых"],["Руфь","Руфь",4,"Книга Руфи"],["1 Цар.","1 Царств",31,"Первая книга Царств"],["2 Цар.","2 Царств",24,"Вторая книга Царств"],["3 Цар.","3 Царств",22,"Третья книга Царств"],["4 Цар.","4 Царств",25,"Четвёртая книга Царств"],["1 Пар.","1 Паралипоменон",29,"Первая книга Паралипоменон"],["2 Пар.","2 Паралипоменон",36,"Вторая книга Паралипоменон"],["Эздр.","Эздра",10,"Книга Эздры"],["Неем.","Неемия",13,"Книга Неемии"],["Эсф.","Эсфирь",10,"Книга Эсфирь"],["Иов","Иов",42,"Книга Иова"],["Пс.","Псалмы",150,"Псалмы"],["Притч.","Притчи",31,"Книга Притчей Соломоновых"],["Эккл.","Экклезиаст",12,"Книга Экклезиаста"],["Песн.","Песнь Песней",8,"Книга Песни Песней Соломона"],["Ис.","Исайя",66,"Книга пророка Исайи"],["Иер.","Иеремия",52,"Книга пророка Иеремии"],["Плач","Плач Иеремии",5,"Книга Плач Иеремии"],["Иез.","Иезекииль",48,"Книга пророка Иезекииля"],["Дан.","Даниил",12,"Книга пророка Даниила"],["Ос.","Осия",14,"Книга пророка Осии"],["Иоил.","Иоиль",3,"Книга пророка Иоиля"],["Ам.","Амос",9,"Книга пророка Амоса"],["Авд.","Авдий",1,"Книга пророка Авдия"],["Ион.","Иона",4,"Книга пророка Ионы"],["Мих.","Михей",7,"Книга пророка Михея"],["Наум","Наум",3,"Книга пророка Наума"],["Авв.","Аввакум",3,"Книга пророка Аввакума"],["Соф.","Софония",3,"Книга пророка Софонии"],["Агг.","Аггей",2,"Книга пророка Аггея"],["Зах.","Захария",14,"Книга пророка Захарии"],["Мал.","Малахия",4,"Книга пророка Малахии"],["Мф.","По Матфею",28,"Евангелие по Матфею"],["Мк.","По Марку",16,"Евангелие по Марку"],["Лк.","По Луке",24,"Евангелие по Луке"],["Ин.","По Иоанну",21,"Евангелие по Иоанну"],["Деян.","Деяния",28,"Деяния апостолов"],["Рим.","Римлянам",16,"Послание к римлянам"],["1 Кор.","1 Коринфянам",16,"Первое послание к коринфянам"],["2 Кор.","2 Коринфянам",13,"Второе послание к коринфянам"],["Гал.","Галатам",6,"Послание к галатам"],["Эф.","Эфесянам",6,"Послание к эфесянам"],["Флп.","Филиппийцам",4,"Послание к филиппийцам"],["Кол.","Колоссянам",4,"Послание к колоссянам"],["1 Фес.","1 Фессалоникийцам",5,"Первое послание к фессалоникийцам"],["2 Фес.","2 Фессалоникийцам",3,"Второе послание к фессалоникийцам"],["1 Тим.","1 Тимофею",6,"Первое послание к Тимофею"],["2 Тим.","2 Тимофею",4,"Второе послание к Тимофею"],["Тит.","Титу",3,"Послание к Титу"],["Флм.","Филимону",1,"Послание к Филимону"],["Евр.","Евреям",13,"Послание к евреям"],["Иак.","Иакова",5,"Послание Иакова"],["1 Пет.","1 Петра",5,"Первое послание Петра"],["2 Пет.","2 Петра",3,"Второе послание Петра"],["1 Ин.","1 Иоанна",5,"Первое послание Иоанна"],["2 Ин.","2 Иоанна",1,"Второе послание Иоанна"],["3 Ин.","3 Иоанна",1,"Третье послание Иоанна"],["Иуд.","Иуды",1,"Послание Иуды"],["Откр.","Откровение",22,"Откровение"]];

  const NA = [[-168,66],[-162,70],[-156,71],[-140,70],[-128,70],[-115,68],[-100,68],[-95,72],[-85,70],[-80,63],[-90,57],[-82,52],[-78,58],[-70,60],[-64,60],[-60,55],[-56,51],[-60,47],[-66,45],[-70,42],[-74,40],[-76,35],[-81,31],[-80,25],[-82,27],[-84,30],[-90,30],[-97,27],[-97,22],[-94,18],[-90,21],[-87,21],[-88,16],[-84,15],[-83,10],[-79,9],[-81,8],[-86,12],[-92,15],[-98,16],[-105,20],[-106,23],[-112,29],[-110,23],[-115,30],[-118,34],[-121,36],[-124,40],[-124,46],[-126,50],[-133,56],[-140,59],[-148,60],[-155,58],[-162,55],[-165,60]],
    GR = [[-73,78],[-60,82],[-35,83],[-20,80],[-20,72],[-30,68],[-42,60],[-50,64],[-55,70],[-60,76]],
    SA = [[-80,9],[-77,8],[-72,12],[-62,11],[-55,6],[-50,2],[-48,-1],[-40,-3],[-35,-6],[-35,-9],[-39,-14],[-39,-18],[-41,-22],[-48,-26],[-53,-33],[-57,-36],[-58,-39],[-62,-41],[-65,-45],[-68,-51],[-69,-55],[-72,-53],[-75,-47],[-74,-40],[-72,-30],[-71,-20],[-76,-14],[-81,-5],[-80,-1],[-78,2]],
    AF = [[-17,21],[-16,28],[-10,30],[-6,35],[0,36],[10,37],[11,33],[20,31],[25,32],[32,31],[34,28],[36,22],[38,18],[43,12],[51,12],[48,5],[40,-3],[40,-11],[36,-20],[33,-26],[28,-33],[20,-35],[18,-32],[15,-26],[12,-17],[13,-12],[12,-5],[9,0],[9,4],[5,6],[-2,5],[-8,4],[-13,8],[-17,14]],
    MG = [[44,-25],[47,-25],[50,-16],[49,-12],[44,-16]],
    EU = [[-10,36],[-9,43],[-2,44],[-1,46],[-5,48],[2,51],[5,53],[8,54],[8,57],[5,58],[5,62],[12,66],[18,70],[25,71],[32,70],[40,67],[45,68],[55,68],[60,68],[60,50],[50,47],[48,42],[40,41],[29,41],[26,40],[24,37],[22,37],[19,41],[15,45],[13,45],[16,41],[18,40],[16,38],[12,42],[8,44],[3,43],[0,39],[-2,37],[-6,36]],
    UK = [[-5,50],[1,51],[2,53],[-1,55],[-2,58],[-6,58],[-5,55],[-3,54],[-5,52]],
    AS = [[60,68],[70,73],[80,73],[90,76],[100,78],[112,74],[130,72],[140,72],[160,70],[170,70],[179,66],[178,62],[165,60],[160,55],[156,51],[162,57],[150,59],[140,54],[142,47],[135,43],[130,42],[127,38],[126,35],[122,37],[121,31],[120,26],[115,22],[108,21],[106,16],[109,12],[105,9],[100,13],[100,7],[103,1],[100,4],[98,9],[97,16],[94,17],[92,22],[88,22],[80,15],[78,8],[73,17],[72,21],[67,25],[58,25],[56,27],[52,24],[56,23],[59,22],[55,17],[44,12],[43,16],[39,22],[35,28],[34,32],[36,36],[30,36],[27,37],[26,40],[29,41],[40,41],[48,42],[50,47],[60,50]],
    JP = [[130,31],[131,34],[135,34],[140,36],[142,40],[141,45],[144,44],[140,41],[139,38],[136,36],[131,33]],
    AU = [[114,-22],[114,-26],[115,-34],[118,-35],[123,-34],[129,-31],[135,-34],[138,-35],[141,-38],[147,-39],[150,-37],[153,-31],[153,-25],[150,-22],[146,-19],[145,-15],[142,-11],[141,-17],[136,-12],[132,-11],[129,-15],[125,-14],[122,-18]],
    NG = [[131,-1],[141,-3],[150,-10],[143,-9],[138,-8],[132,-4]];
  const CONT = [
    { n: "Северная Америка", sec: "Пятикнижие и исторические книги", nt: false, a: 0, b: 17, p: [NA, GR] },
    { n: "Южная Америка", sec: "Поэтические книги и большие пророки", nt: false, a: 17, b: 27, p: [SA] },
    { n: "Африка", sec: "Малые пророки", nt: false, a: 27, b: 39, p: [AF, MG] },
    { n: "Европа", sec: "Евангелия и Деяния", nt: true, a: 39, b: 44, p: [EU] },
    { n: "Азия", sec: "Послания Павла", nt: true, a: 44, b: 58, p: [AS, JP] },
    { n: "Австралия", sec: "Общие послания и Откровение", nt: true, a: 58, b: 66, p: [AU, NG] }
  ];

  const LOCALITIES = [["moscow","Москва","Россия",55.7558,37.6173],["spb","Санкт-Петербург","Россия",59.9343,30.3351],["kazan","Казань","Россия",55.7961,49.1064],["ekb","Екатеринбург","Россия",56.8389,60.6057],["novosibirsk","Новосибирск","Россия",55.0084,82.9357],["nnov","Нижний Новгород","Россия",56.3269,44.0059],["samara","Самара","Россия",53.1959,50.1002],["rostov","Ростов-на-Дону","Россия",47.2357,39.7015],["krasnodar","Краснодар","Россия",45.0355,38.9753],["voronezh","Воронеж","Россия",51.672,39.1843],["perm","Пермь","Россия",58.0105,56.2502],["ufa","Уфа","Россия",54.7388,55.9721],["chelyabinsk","Челябинск","Россия",55.1644,61.4368],["omsk","Омск","Россия",54.9885,73.3242],["krasnoyarsk","Красноярск","Россия",56.0153,92.8932],["irkutsk","Иркутск","Россия",52.2869,104.305],["vladivostok","Владивосток","Россия",43.1155,131.8855],["khabarovsk","Хабаровск","Россия",48.4802,135.0719],["tyumen","Тюмень","Россия",57.153,65.5343],["tver","Тверь","Россия",56.8587,35.9176],["tula","Тула","Россия",54.193,37.6175],["kaliningrad","Калининград","Россия",54.7104,20.4522],["minsk","Минск","Беларусь",53.9006,27.559],["gomel","Гомель","Беларусь",52.4345,30.9754],["brest","Брест","Беларусь",52.0976,23.7341],["kyiv","Киев","Украина",50.4501,30.5234],["lviv","Львов","Украина",49.8397,24.0297],["odesa","Одесса","Украина",46.4825,30.7233],["kharkiv","Харьков","Украина",49.9935,36.2304],["dnipro","Днепр","Украина",48.4647,35.0462],["almaty","Алматы","Казахстан",43.222,76.8512],["astana","Астана","Казахстан",51.1694,71.4491],["bishkek","Бишкек","Кыргызстан",42.8746,74.5698],["tashkent","Ташкент","Узбекистан",41.2995,69.2401],["tbilisi","Тбилиси","Грузия",41.7151,44.8271],["yerevan","Ереван","Армения",40.1872,44.5152],["baku","Баку","Азербайджан",40.4093,49.8671],["chisinau","Кишинёв","Молдова",47.0105,28.8638],["riga","Рига","Латвия",56.9496,24.1052],["tallinn","Таллин","Эстония",59.437,24.7536],["vilnius","Вильнюс","Литва",54.6872,25.2797],["helsinki","Хельсинки","Финляндия",60.1699,24.9384],["warsaw","Варшава","Польша",52.2297,21.0122],["berlin","Берлин","Германия",52.52,13.405],["prague","Прага","Чехия",50.0755,14.4378],["vienna","Вена","Австрия",48.2082,16.3738],["london","Лондон","Великобритания",51.5072,-0.1276],["paris","Париж","Франция",48.8566,2.3522],["telaviv","Тель-Авив","Израиль",32.0853,34.7818],["istanbul","Стамбул","Турция",41.0082,28.9784],["newyork","Нью-Йорк","США",40.7128,-74.006],["losangeles","Лос-Анджелес","США",34.0522,-118.2437],["toronto","Торонто","Канада",43.6532,-79.3832],["taipei","Тайбэй","Тайвань",25.033,121.5654],["seoul","Сеул","Южная Корея",37.5665,126.978],["tokyo","Токио","Япония",35.6762,139.6503],["singapore","Сингапур","Сингапур",1.3521,103.8198],["sydney","Сидней","Австралия",-33.8688,151.2093],["saopaulo","Сан-Паулу","Бразилия",-23.5505,-46.6333],["capetown","Кейптаун","ЮАР",-33.9249,18.4241],["saki","Саки","Крым",45.134243,33.599965]].map(([id,name,country,lat,lon]) => ({id,name,country,lat,lon,...(id==="saki"?{region:"Крым",aliases:["Саки","Saky","Saki"]}:{})}));
  const CITY_BY_ID = new Map(LOCALITIES.map(c => [c.id,c]));
  const validCityId=id=>typeof id==="string"&&(CITY_BY_ID.has(id)||/^geo_[1-9][0-9]{0,9}$/.test(id));
  const localityName=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/ё/g,"е").trim();
  const lookupCache=new Map();
  const priorityCountries=["RU","UA","KZ","BY","KG","UZ","MD","AM","GE","AZ","TJ","TM"];
  const priorityNames=["россия","российская федерация","украина","казахстан","беларусь","белоруссия","кыргызстан","киргизия","узбекистан","молдова","армения","грузия","азербайджан","таджикистан","туркменистан","крым","russia","ukraine","kazakhstan","belarus","crimea"];
  function preferredPlace(c){
    return priorityCountries.includes(String(c.countryCode||"").toUpperCase())||priorityNames.includes(localityName(c.country))||/крым|crimea|крим/.test(localityName(c.region));
  }
  const searchAliases=[["мюнхен","munich","münchen","munchen"],["минск","minsk"],["саки","saky","saki"]];
  function searchParts(term){
    const parts=String(term||"").trim().split(/[,;]+/).map(s=>s.trim());
    let name=parts.shift()||"",region=parts.filter(Boolean).join(" ");
    if(!region){
      const m=/^(.+?)\s+((?:[\p{L}-]+\s+){0,3}(?:область|обл\.?|край|район|округ|республика|респ\.?))$/iu.exec(name);
      // The final adjective belongs to the region; preserve multiword city names.
      if(m){const tokens=name.split(/\s+/);if(tokens.length>=3){region=tokens.slice(-2).join(" ");name=tokens.slice(0,-2).join(" ");}}
      else if(/^саки\s+(?:крым|крим)$/i.test(name)){region=name.slice(5);name="Саки";}
    }
    return {name,region};
  }
  function searchNames(name){
    const q=localityName(name),group=searchAliases.find(a=>a.includes(q));
    return group?[...new Set([name,...group])]:[name];
  }
  function areaTokens(value){
    return localityName(value).replace(/[^\p{L}\p{N}\s-]/gu," ").split(/\s+/).filter(t=>t&&!/^(обл|область|области|край|края|район|района|округ|республика|респ|region|oblast|district|province)$/.test(t));
  }
  function areaMatches(c,area){
    const tokens=areaTokens(area),where=areaTokens([c.region,c.district,c.country].filter(Boolean).join(" "));
    return tokens.length>0&&tokens.every(t=>where.some(w=>w===t||(t.length>=5&&w.length>=5&&w.slice(0,5)===t.slice(0,5))));
  }
  function placeSearchRank(c,term){
    const {name,region}=searchParts(term),queries=searchNames(name).map(localityName);
    const titles=[c.name,...(c.aliases||[])].map(localityName);
    const exact=titles.some(t=>queries.includes(t)),prefix=titles.some(t=>queries.some(q=>t.startsWith(q))),partial=titles.some(t=>queries.some(q=>t.includes(q)));
    const areaMatch=areaMatches(c,region);
    return (areaMatch?10000:0)+(exact?2000:prefix?600:partial?200:0)+(preferredPlace(c)?100:0)+(c.id==="saki"&&exact?100:0);
  }
  function rankLocalitySuggestions(cities,term){
    const {region}=searchParts(term),unique=[...new Map(cities.map(c=>[c.id,c])).values()];
    const matching=region?unique.filter(c=>areaMatches(c,region)):[];
    return (matching.length?matching:unique).map((c,i)=>({c,i,score:placeSearchRank(c,term)}))
      .sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,50).map(x=>x.c);
  }
  function suggestionArea(c){
    const country=localityName(c.country);
    return [...new Set([c.region,c.district].filter(s=>s&&localityName(s)!==localityName(c.name)&&localityName(s)!==country))].join(" · ");
  }
  function normalizePlace(row){
    if(!row||!Number.isSafeInteger(row.id)||row.id<=0||!/^PPL/.test(row.feature_code||""))return null;
    const name=String(row.name||"").slice(0,120),lat=Number(row.latitude),lon=Number(row.longitude);
    if(!name||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
    const legacy=LOCALITIES.find(c=>Math.hypot(c.lat-lat,(c.lon-lon)*Math.cos(lat*Math.PI/180))<.075&&
      (localityName(c.name)===localityName(name)||c.id==="saki"&&/^(саки|saky|saki)$/i.test(name)));
    if(legacy){legacy.region=String(row.admin1||legacy.region||"").slice(0,120);legacy.district=String(row.admin2||legacy.district||"").slice(0,120);return legacy;}
    const region=String(row.admin1||"").slice(0,120),district=String(row.admin2||"").slice(0,120),country=String(row.country||"").slice(0,120);
    const city={id:"geo_"+row.id,name,lat,lon,region,district,country,countryCode:String(row.country_code||"")};
    CITY_BY_ID.set(city.id,city);return city;
  }
  async function geoFetch(path,params){
    const u=new URL("https://geocoding-api.open-meteo.com/v1/"+path);
    for(const [k,val] of Object.entries(params))u.searchParams.set(k,val);
    const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000);
    try{const response=await fetch(u,{signal:ctl.signal,credentials:"omit",referrerPolicy:"no-referrer"});if(!response.ok)throw Error("Geocoding "+response.status);return await response.json();}
    finally{clearTimeout(timer);}
  }
  async function resolveCity(id){
    if(CITY_BY_ID.has(id))return CITY_BY_ID.get(id);
    if(!validCityId(id))return null;
    if(!lookupCache.has(id)){
      const promise=geoFetch("get",{id:id.slice(4),language:"ru"}).then(normalizePlace).catch(()=>null);
      lookupCache.set(id,promise);
      promise.then(city=>{if(!city)lookupCache.delete(id);else CITY_BY_ID.set(id,city);});
    }
    return lookupCache.get(id);
  }
  function registerAggregatePlace(row){
    if(CITY_BY_ID.has(row?.id)||!validCityId(row?.id)||!row.name||!Number.isFinite(row.lat)||!Number.isFinite(row.lon)||Math.abs(row.lat)>90||Math.abs(row.lon)>180)return;
    CITY_BY_ID.set(row.id,{id:row.id,name:String(row.name).slice(0,120),country:String(row.country||"").slice(0,120),region:String(row.region||"").slice(0,120),lat:row.lat,lon:row.lon});
  }
  // Geographic metadata is retained for search only; display just the locality name.
  function placeLabel(c){return String(c.name||"").trim();}
  const D = Math.PI / 180, TAU = Math.PI * 2;
  const vec = (la, lo) => { const c = Math.cos(la * D); return [c * Math.sin(lo * D), Math.sin(la * D), c * Math.cos(lo * D)]; };
  const nrm = (v) => { const m = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / m, v[1] / m, v[2] / m]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const sum = (arr) => arr.reduce((s, v) => [s[0] + v[0], s[1] + v[1], s[2] + v[2]], [0, 0, 0]);
  function pip(x, y, p) { let s = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) s = !s; } return s; }
  function dens(p) { const o = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let k = 0; k < n; k++) { const t = k / n; o.push(vec(a[1] + (b[1] - a[1]) * t, a[0] + (b[0] - a[0]) * t)); } }); return o; }
  function dens3(p) { const o = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], ang = Math.acos(Math.max(-1, Math.min(1, dot(a, b)))), n = Math.max(1, Math.ceil(ang / (2 * D))); for (let k = 0; k < n; k++) { const t = k / n; o.push(nrm([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t])); } }); return o; }
  // отрезаем от многоугольника на сфере всё, что по другую сторону от плоскости n (граница — ровная дуга)
  function clipPoly(poly, n) { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = dot(a, n), db = dot(b, n); if (da >= 0) out.push(a); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push(nrm([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t])); } } return out; }
  // сглаживание берега (Чайкин): острые углы заливов становятся плавными
  function smooth(p, n) { for (let r = 0; r < n; r++) { const o = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }); p = o; } return p; }
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const OTS = ["#cdb174", "#b39554", "#dcc792"], NTS = ["#5db078", "#43945e", "#7cc692"];

  /* ---------- карта: строится один раз ---------- */
  let books = null, ANT = null, ICE = null, ISL_VS = null, otherPlans = null;
  function build() {
    if (books) return;
    books = [];
    const G = 3;
    CONT.forEach((c) => {
      c.p = c.p.map((p) => smooth(p, 2));
      c.vs = c.p.map(dens);
      const cells = [];
      for (let la = -58; la <= 84; la += G) {
        const st = G / Math.max(0.22, Math.cos(la * D));
        for (let lo = -180 + st / 2; lo < 180; lo += st) if (c.p.some((p) => pip(lo, la, p))) cells.push({ la, lo, v: vec(la, lo) });
      }
      // змейкой с севера на юг: соседние книги по порядку оказываются рядом
      cells.sort((x, y) => { const bx = Math.floor((84 - x.la) / 10), by = Math.floor((84 - y.la) / 10); if (bx !== by) return bx - by; const d = bx % 2 ? -1 : 1; return (x.lo - y.lo) * d || y.la - x.la; });
      const list = BOOKS.slice(c.a, c.b), ws = list.map((b) => 2 + Math.pow(b[2], 0.6)), tot = ws.reduce((s, x) => s + x, 0);
      let pos = 0, acc = 0;
      const bk = list.map((b, i) => {
        acc += ws[i];
        const end = Math.max(pos + 1, Math.round(cells.length * acc / tot)), ch = cells.slice(pos, end); pos = end;
        const o = { i: c.a + i, name: b[1], ch: b[2], title: b[3], cont: c, seed: nrm(sum(ch.map((q) => q.v))), cells: [], people: [], col: hex((c.nt ? NTS : OTS)[i % 3]) };
        books.push(o); return o;
      });
      cells.forEach((q) => { let best = bk[0], bd = -2; bk.forEach((o) => { const d = dot(o.seed, q.v); if (d > bd) { bd = d; best = o; } }); best.cells.push(q); });
      c.bk = bk;
      bk.forEach((o) => {
        // область книги — выпуклая (ровные прямые границы); по берегу её обрезает материк при рисовании
        const s0 = o.seed, ax = Math.abs(s0[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        const e1 = nrm([s0[1] * ax[2] - s0[2] * ax[1], s0[2] * ax[0] - s0[0] * ax[2], s0[0] * ax[1] - s0[1] * ax[0]]);
        const e2 = [s0[1] * e1[2] - s0[2] * e1[1], s0[2] * e1[0] - s0[0] * e1[2], s0[0] * e1[1] - s0[1] * e1[0]];
        const rr = 70 * D; let poly = [];
        for (let k = 0; k < 72; k++) { const a = k / 72 * TAU, ca = Math.cos(a), sa = Math.sin(a); poly.push(nrm([0, 1, 2].map((j) => Math.cos(rr) * s0[j] + Math.sin(rr) * (ca * e1[j] + sa * e2[j])))); }
        bk.forEach((q) => { if (q === o || poly.length < 3) return; poly = clipPoly(poly, [s0[0] - q.seed[0], s0[1] - q.seed[1], s0[2] - q.seed[2]]); });
        o.poly = poly.length > 2 ? dens3(poly) : [];
        if (!o.cells.length) o.cells.push({ v: o.seed });
        o.c = nrm(sum(o.cells.map((q) => q.v)));
        o.cells.sort((x, y) => dot(y.v, o.c) - dot(x.v, o.c));
        o.lat = Math.asin(o.c[1]); o.lon = Math.atan2(o.c[0], o.c[2]);
      });
    });
    books.sort((a, b) => a.i - b.i);
    ANT = []; for (let lo = -180; lo < 180; lo += 3) ANT.push(vec(-70 + 3 * Math.sin(lo * 3 * D) + 2 * Math.sin(lo * 7 * D), lo));
    // «Остров выбора» (остров у Европы): здесь стоят те, кто ещё не выбрал расписание (без книги, огонёк спит)
    const up = smooth(UK.map((x) => x.slice()), 2); ISL_VS = [dens(up)];
    ICE = { i: -1, name: "Выбирают", isle: true, cells: [], people: [] };
    for (let la = 50.4; la <= 58.4; la += 0.45) for (let lo = -6.5; lo <= 2.5; lo += 0.6) if (pip(lo, la, up)) ICE.cells.push({ la, lo, v: vec(la, lo) });
    ICE.c = nrm(sum(ICE.cells.map((q) => q.v)));
    ICE.lat = Math.asin(ICE.c[1]); ICE.lon = Math.atan2(ICE.c[0], ICE.c[2]);
    otherPlans = { name: "Другие расписания", cells: [], people: [], lat: 35 * D, lon: -42 * D };
    otherPlans.c = vec(35, -42);
    for (let la = 32; la <= 38; la++) {
      for (let lo = -46; lo <= -38; lo++) otherPlans.cells.push({ v: vec(la, lo) });
    }
  }

  // «Мф. 8:23–34» → номер книги (0–65), иначе −1
  function bookIndex(ref) {
    ref = String(ref || "").trim().replace(/^Еф\./, "Эф.").replace(/^Есф\./, "Эсф.").replace(/^Еккл\./, "Эккл.").replace(/^Руф\./, "Руфь"); let best = -1, bl = 0;
    BOOKS.forEach((b, i) => { if ((ref === b[0] || ref.startsWith(b[0] + " ")) && b[0].length > bl) { bl = b[0].length; best = i; } });
    return best;
  }

  function schedulePosition(schedule, day) {
    const passages = schedule && Array.isArray(schedule.passages) ? schedule.passages.filter((p) => p && typeof p.ref === "string").slice(0, 3) : [];
    const spots = passages.map((p) => ({ b: bookIndex(p.ref), l: p.last === day })).filter((p) => p.b >= 0);
    return {
      b: spots.length ? spots[0].b : -1,
      spots,
      refs: passages.map((p) => ((p.label ? p.label + ": " : "") + (p.ref || "пройдено")).slice(0, 60)),
      plan: String((schedule && schedule.name) || "").slice(0, 60),
      lit: passages.length && passages.every((p) => p.last === day) ? day : "",
    };
  }

  /* ---------- стили ---------- */
  const CSS = `
.globebtn{display:flex;align-items:center;gap:12px;width:100%;margin:0 0 12px;padding:10px 14px;border-radius:14px;border:1px solid var(--line);background:linear-gradient(120deg,#0b1030,#1a2a6a);color:#eef0fa;text-align:left;cursor:pointer}
.globebtn b{display:block;font-size:.98rem}.globebtn small{display:block;font-size:.8rem;color:#b9c2ee;margin-top:2px}
.gbplanet{flex:none;width:52px;height:52px;background:url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PGRlZnM+PGNsaXBQYXRoIGlkPSJjIj48Y2lyY2xlIGN4PSIzMiIgY3k9IjM0IiByPSIyMiIvPjwvY2xpcFBhdGg+PC9kZWZzPjxjaXJjbGUgY3g9IjMyIiBjeT0iMzQiIHI9IjIyIiBmaWxsPSIjMmY2ZmQ2Ii8+PGcgY2xpcC1wYXRoPSJ1cmwoI2MpIj48cGF0aCBmaWxsPSIjY2RiMTc0IiBkPSJNMTAgMjJjNi01IDE0LTQgMTYgMSAxIDQtMyA2LTEgMTAgMiAzIDYgNCA1IDktMSA0LTYgNC04IDktMy01LTktNi0xMS0xMi0yLTYgMy04IDEtMTJ6Ii8+PHBhdGggZmlsbD0iIzVkYjA3OCIgZD0iTTM2IDE2YzctMSAxNCAzIDE4IDktMyAyLTYgMC04IDItMiAzIDEgNy0yIDktMyAyLTYtMS04IDEtMiAzIDAgNy0zIDgtMi00LTUtNi00LTExIDAtNSA1LTYgNC0xMC0xLTMtMy01IDMtOHoiLz48cGF0aCBmaWxsPSIjNWRiMDc4IiBkPSJNNDIgNDRjNC0yIDggMCA5IDMtMiA0LTYgNi0xMCA2IDAtMy0yLTYgMS05eiIvPjwvZz48cGF0aCBmaWxsPSIjZmZmIiBvcGFjaXR5PSIuMTgiIGQ9Ik0zMiAxMmEyMiAyMiAwIDAgMC0xOSAxMWM2LTUgMTUtNyAyNC01IDQgMSA4IDMgMTEgNkEyMiAyMiAwIDAgMCAzMiAxMnoiLz48ZyB0cmFuc2Zvcm09InRyYW5zbGF0ZSgxNiAzMCkgc2NhbGUoLjE2KSI+PHBhdGggZmlsbD0iI2ZmN2ExYSIgZD0iTTMzIDJjMyAxNSAxOSAyNCAxOSA0NmEyMCAyMCAwIDAgMS00MCAwYzAtMTEgNi0xNyAxMC0yMSAwIDggNCAxMyA5IDEzLTMtMTMtMS0yNiAyLTM4eiIvPjxwYXRoIGZpbGw9IiNmZmM1M2QiIGQ9Ik0zMiA0MGM0IDggMTAgMTEgMTAgMjFhMTAgMTAgMCAwIDEtMjAgMGMwLTYgMy05IDYtMTIgMCA0IDIgNyA1IDctMi01LTItMTEtMS0xNnoiLz48L2c+PGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoNDAgMTgpIHNjYWxlKC4xNikiPjxwYXRoIGZpbGw9IiNmZjdhMWEiIGQ9Ik0zMyAyYzMgMTUgMTkgMjQgMTkgNDZhMjAgMjAgMCAwIDEtNDAgMGMwLTExIDYtMTcgMTAtMjEgMCA4IDQgMTMgOSAxMy0zLTEzLTEtMjYgMi0zOHoiLz48cGF0aCBmaWxsPSIjZmZjNTNkIiBkPSJNMzIgNDBjNCA4IDEwIDExIDEwIDIxYTEwIDEwIDAgMCAxLTIwIDBjMC02IDMtOSA2LTEyIDAgNCAyIDcgNSA3LTItNS0yLTExLTEtMTZ6Ii8+PC9nPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDM2IDQwKSBzY2FsZSguMTMpIj48cGF0aCBmaWxsPSIjZmY3YTFhIiBkPSJNMzMgMmMzIDE1IDE5IDI0IDE5IDQ2YTIwIDIwIDAgMCAxLTQwIDBjMC0xMSA2LTE3IDEwLTIxIDAgOCA0IDEzIDkgMTMtMy0xMy0xLTI2IDItMzh6Ii8+PHBhdGggZmlsbD0iI2ZmYzUzZCIgZD0iTTMyIDQwYzQgOCAxMCAxMSAxMCAyMWExMCAxMCAwIDAgMS0yMCAwYzAtNiAzLTkgNi0xMiAwIDQgMiA3IDUgNy0yLTUtMi0xMS0xLTE2eiIvPjwvZz48cGF0aCBmaWxsPSIjZmZmIiBkPSJNOCA4bDEgMi41IDIuNSAxLTIuNSAxTDggMTVsLTEtMi41LTIuNS0xIDIuNS0xeiIvPjxjaXJjbGUgY3g9IjU3IiBjeT0iNTYiIHI9IjEuNSIgZmlsbD0iI2ZmZiIvPjwvc3ZnPg==") center/contain no-repeat;filter:drop-shadow(0 2px 0 rgba(0,0,0,.25))}
.reader-globe{font-family:var(--body,"Alegreya",Georgia,"Times New Roman",serif);position:fixed;inset:0;z-index:34;display:flex;flex-direction:column;background:#05071a;color:#eef0fa;padding:calc(10px + env(safe-area-inset-top,0px)) 12px calc(10px + env(safe-area-inset-bottom,0px));gap:8px}
.reader-globe,.reader-globe *{touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.gmodal .gtop{display:flex;align-items:center;gap:10px}
.gmodal .gtop h2{margin:0;font-size:1.15rem;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gmodal .gtop .gchip{flex:none;font-size:.8rem;padding:6px 10px}
.gmodal .gx{width:40px;height:40px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#eef0fa;font-size:1.1rem;cursor:pointer}
.gmodal .gmodes{display:flex;gap:4px;padding:3px;background:#141a35;border:1px solid #293252;border-radius:12px}
.gmodal .gmodes button{flex:1;background:transparent;border:0;border-radius:9px;color:#aab2d1;padding:9px 5px;font:inherit;font-weight:600;cursor:pointer}
.gmodal .gmodes button[aria-pressed=true]{background:#293451;color:#ffdcaa}
.gmodal .gchips[hidden],.gmodal .gisl[hidden]{display:none}
.locality-profile{margin:0;min-width:0}
.locality-profile-button{display:inline-flex;align-items:center;box-sizing:border-box;width:auto;max-width:100%;min-height:36px;padding:4px 0;border:0;border-radius:0;background:transparent;color:var(--profile-gold);font:inherit;font-size:1.1rem;text-align:left;cursor:pointer}
.locality-profile-title{min-width:0;overflow-wrap:anywhere;font-weight:600;text-decoration:underline;text-underline-offset:3px}
.friend-locality{margin:0;color:var(--profile-gold);font:inherit;font-size:1.1rem;font-weight:600;overflow-wrap:anywhere}
.friend-locality[hidden]{display:none}
.locality-profile-button:focus-visible{outline:2px solid var(--profile-gold);outline-offset:3px}
.locality-profile .glocaledit[hidden]{display:none}
.locality-profile .glocaledit{display:grid;gap:8px;min-width:0;margin-top:8px;padding:0;color:var(--ink);font-family:var(--body)}
.locality-profile .glocaledit .gcityinput{display:block;width:100%;min-width:0;margin:0;padding:10px 12px;min-height:44px;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:12px;font:inherit;font-size:1rem;-webkit-user-select:text;user-select:text}
.locality-profile .gcityinput:focus{outline:2px solid var(--xp);outline-offset:1px}
.locality-profile .gcityinput::placeholder{color:var(--muted);opacity:1}
.locality-profile .gcityresults{max-height:190px;overflow:auto;overscroll-behavior:contain;border:1px solid var(--line);border-radius:12px;background:var(--bg)}
.locality-profile .gcityresults:empty,.locality-profile .gnotice:empty{display:none}
.locality-profile .gcityresults .gcityrow{box-sizing:border-box;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:3px;width:100%;min-height:44px;margin:0;padding:8px 12px;border:0;border-bottom:1px solid var(--line);border-radius:0;background:transparent;color:var(--ink);text-align:left;white-space:normal;font:inherit;line-height:1.25;cursor:pointer}
.locality-profile .gcityresults .gcityrow:last-child{border-bottom:0}
.locality-profile .gcityrow small{font-size:.77rem;color:var(--muted);font-weight:400}
.locality-profile .glocaledit .gnotice,.locality-profile .gcityhint{margin:0;color:var(--muted);font:inherit;font-size:.78rem;line-height:1.4}
.locality-profile .gcitysave{width:100%;min-height:44px;font-family:var(--body);font-size:1rem}
.locality-profile button:disabled{opacity:.55;cursor:default}
.usermenu .umitem.locality-menu-new{background:rgba(232,166,90,.12);color:var(--text,#eef0fa);border:1px solid rgba(232,166,90,.6);border-radius:10px}

.gmodal .gline[hidden]{display:none}
.gmodal .gsearch{display:flex;gap:8px}
.reader-globe input{flex:1;min-width:0;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#eef0fa;font:inherit}
.gmodal .gbtn{padding:9px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#eef0fa;font:inherit;font-size:.9rem;font-weight:600;cursor:pointer;white-space:nowrap}
.gmodal .gbtn.main{background:#ff8a1f;border-color:#ff8a1f;color:#1c0d00}
.gmodal .gbtn[disabled]{opacity:.6;cursor:default}
.gmodal .gres{display:flex;flex-wrap:wrap;gap:6px}.gmodal .gres:empty{display:none}
.gmodal .gchips{display:flex;gap:6px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.gmodal .gchips::-webkit-scrollbar{display:none}
.gmodal .gchip{flex:none;white-space:nowrap;font:inherit;font-size:.84rem;padding:6px 11px;border-radius:999px;border:1px solid rgba(255,255,255,.2);background:transparent;color:#c9cff0;cursor:pointer}
.gmodal .gchip{display:inline-flex;align-items:center;gap:6px}.gmodal .gchips .gchip{padding-inline:8px}
.gmodal .gchip.gisl{border-color:rgba(47,196,168,.7);color:#bff3e8;background:rgba(47,196,168,.14)}.gmodal .gchip.gisl.on{background:rgba(47,196,168,.32)}
.gmodal .gchip.on{background:rgba(255,138,31,.2);border-color:#ff8a1f;color:#ffe2c4}
.gstk{display:inline-grid;place-items:center;flex:none}.gstk svg{width:100%;height:100%;display:block;filter:drop-shadow(0 2px 0 rgba(0,0,0,.25))}
.gmodal .gfl .gstk{margin:0 auto 2px}.gmodal .gppl .gbtn{display:inline-flex;align-items:center;gap:6px}
.gmodal .gstage{position:relative;flex:1;min-height:220px;border-radius:16px;overflow:hidden}
.gmodal canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab}
.gmodal .gzoom{position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:6px}
.gmodal .gzoom button{width:38px;height:38px;border-radius:10px;background:rgba(20,26,58,.8);border:1px solid rgba(255,255,255,.2);color:#eef0fa;font-size:1.2rem;cursor:pointer}
.gmodal .ghint{position:absolute;left:10px;bottom:8px;font-size:.78rem;color:#7e86b8;pointer-events:none}
.gmodal .gcard{position:absolute;left:12px;right:12px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:3;box-shadow:0 -6px 24px rgba(0,0,0,.35);background:#141a3a;border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:12px 14px;max-height:38vh;overflow-y:auto}
.gmodal .gmuted{font-size:.88rem;color:#a9b0d6;margin:0}
.gmodal .gperson{display:flex;gap:12px;align-items:center}
.gmodal .gav{width:44px;height:44px;border-radius:50%;flex:none;display:grid;place-items:center;font-weight:700;color:#fff;overflow:hidden}
.gmodal .gav img{width:100%;height:100%;object-fit:cover}
.gmodal .gname{font-weight:700;font-size:1.02rem}
.gmodal .gline{font-size:.86rem;color:#a9b0d6}
.gmodal .gfl{margin-left:auto;text-align:center;font-weight:700;color:#7e86b8}.gmodal .gfl.on{color:#ffb020}
.gmodal .gacts{display:flex;gap:8px;margin-top:10px}.gmodal .gacts .gbtn{flex:1}
body.globe-open .toast{z-index:45}
.gmodal .gcard>.globe-friend-action{width:100%;margin-top:8px;min-height:44px}
.gmodal .gppl{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.gmodal .gcard[hidden]{display:none}
.gmodal .gcx{position:sticky;top:0;float:right;z-index:2;margin:-2px -4px 4px 10px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:#222a55;color:#eef0fa;font-size:1rem;line-height:1;cursor:pointer;display:grid;place-items:center}
.gmodal .gvchip{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#ffb020;color:#fff;font-weight:900;font-size:.8rem;line-height:1}
.gmodal .gverse{margin-top:10px;padding:9px 11px;border-radius:12px;background:rgba(255,176,32,.12);border-left:3px solid #ffb020}
.gmodal .gvtop{display:flex;align-items:baseline;gap:8px}.gmodal .gvtop b{color:#ffe2c4}.gmodal .gvtop small{margin-left:auto;color:#a9b0d6;white-space:nowrap}
.gmodal .gvq{color:#ffb020;font-weight:900}
.gmodal .gvw{margin-top:4px;color:#eef0fa;font-size:.9rem;overflow-wrap:anywhere}`;
  function addCss() { if (document.getElementById("globeCss")) return; const s = document.createElement("style"); s.id = "globeCss"; s.textContent = CSS; document.head.append(s); }
  // стикеры в стиле приложения (как значки нижних вкладок)
  const STK = {
    globe: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="#2f6fd6"/><path fill="#5db078" d="M17 15c6-4 14-3 16 2 2 5-3 7-2 11 1 5 8 5 7 11-1 5-7 6-9 12-2-7-8-8-10-14-2-5 3-8 1-12-1-3-5-4-3-10z"/><path fill="#cdb174" d="M44 11c6 3 11 9 13 16-4 1-7-2-10-2s-5 3-8 1c-2-2 0-5-1-8 0-3 3-5 6-7z"/><path fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".4" d="M14 26a19 19 0 0 1 10-12"/></svg>',
    flame: '<svg viewBox="0 0 64 80"><path fill="#ff7a1a" d="M33 2c3 15 19 24 19 46a20 20 0 0 1-40 0c0-11 6-17 10-21 0 8 4 13 9 13-3-13-1-26 2-38z"/><path fill="#ffc53d" d="M32 40c4 8 10 11 10 21a10 10 0 0 1-20 0c0-6 3-9 6-12 0 4 2 7 5 7-2-5-2-11-1-16z"/></svg>',
    flameOff: '<svg viewBox="0 0 64 80"><path fill="#6b7cb0" d="M33 2c3 15 19 24 19 46a20 20 0 0 1-40 0c0-11 6-17 10-21 0 8 4 13 9 13-3-13-1-26 2-38z"/><path fill="#9fb0e0" d="M32 40c4 8 10 11 10 21a10 10 0 0 1-20 0c0-6 3-9 6-12 0 4 2 7 5 7-2-5-2-11-1-16z"/></svg>',
    add: '<svg viewBox="0 0 64 64"><circle cx="25" cy="21" r="11" fill="#8a72f0"/><path fill="#8a72f0" d="M5 56c0-12 9-21 20-21s20 9 20 21z"/><path fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35" d="M20 17a6 6 0 0 1 8-3"/><circle cx="48" cy="45" r="13" fill="#2fb36b"/><path stroke="#fff" stroke-width="5" stroke-linecap="round" d="M48 38v14M41 45h14"/></svg>',
    pin: '<svg viewBox="0 0 64 64"><path fill="#ff5b3b" d="M32 4a20 20 0 0 1 20 20c0 15-20 36-20 36S12 39 12 24A20 20 0 0 1 32 4z"/><path fill="#b8321c" opacity=".35" d="M32 60S12 39 12 24A20 20 0 0 1 22 7c-3 5-4 11-2 18 3 12 12 35 12 35z"/><circle cx="32" cy="24" r="8" fill="#5b6280"/></svg>'
  };
  function stkEl(k, size) { const s = document.createElement("span"); s.className = "gstk"; s.setAttribute("aria-hidden", "true"); s.style.width = s.style.height = size + "px"; s.innerHTML = STK[k] || ""; return s; }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(text, cls) { const b = el("button", "gbtn" + (cls ? " " + cls : ""), text); b.type = "button"; return b; }

  /* ---------- состояние окна ---------- */
  const COL = ["#D85A30", "#534AB7", "#0F6E56", "#993556", "#185FA5", "#854F0B", "#3B6D11"];
  // Canvas does not inherit CSS fonts; read the shared UI typeface once per opening.
  const appFontFamily = () => getComputedStyle(document.body).fontFamily || '"Alegreya", Georgia, "Times New Roman", serif';
  let globeFont = '"Alegreya", Georgia, "Times New Roman", serif';
  let opts = null, people = [], root = null, cv = null, ctx = null, raf = 0, W = 0, H = 0, dpr = 1, ro = null;
  let anim = null, OS = 0, yaw = 0, pitch = 0, ty = 0, tp = 0, zoom = 1, tz = 1, vx = 0, vy = 0, fly = false, sel = null, selB = null, filt = "all", t = 0, drag = false, lastT = 0, idleT = 0;
  let clusters = [];
  let globeMode = 'readers', localityState = {}, localityHits = [], selectedCity = null, savedReaderView = null, publicCityUnsub = null;
  let cyw = 1, syw = 0, cp = 1, sp = 0, newIdx = -1;
  const L = nrm([-0.55, 0.45, 0.7]), ZMAX = 10;
  const maxGlobeZoom=()=>globeMode==="localities"?36:ZMAX; // можно приблизить к самой земле
  const sh = (a) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const hasVerse = (p) => !!(p && p.note && p.nd && p.nd === today()); // стих виден только сегодня
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const stars = Array.from({ length: 170 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.3 + 0.3, p: Math.random() * 6 }));
  function drawStars(ctx, width, height, yaw, pitch, time) {
    for (const star of stars) {
      const x = ((star.x * width + yaw * 25) % width + width) % width;
      const y = ((star.y * height + pitch * 25) % height + height) % height;
      const alpha = .35 + .4 * Math.sin(time * 1.5 + star.p) ** 2;
      ctx.fillStyle = "rgba(255,255,255," + alpha + ")";
      ctx.fillRect(x, y, star.r, star.r);
    }
  }

  function rot(v) { const x1 = v[0] * cyw + v[2] * syw, z1 = -v[0] * syw + v[2] * cyw; return [x1, v[1] * cp - z1 * sp, v[1] * sp + z1 * cp]; }
  // ровный перелёт: поворот и приближение/отдаление идут вместе по одной плавной кривой
  function goTo(y1, p1, z1, ms) { p1 = Math.max(-1.45, Math.min(1.45, p1)); z1 = Math.max(0.8, Math.min(maxGlobeZoom(), z1)); vx = vy = 0; fly = false;
    anim = { t0: performance.now(), d: ms || 1100, y0: yaw, p0: pitch, z0: zoom, y1: yaw + sh(y1 - yaw), p1, z1 }; }
  function flyTo(lat, lon) { ty = yaw + sh(-lon - yaw); tp = Math.max(-1.45, Math.min(1.45, lat)); vx = vy = 0; fly = true; }
  const visibleReader = p => filt !== "friends" || p.rel === "friend";
  const match = (p) => filt === "friends" ? p.rel === "friend" : filt === "fire" ? p.fire : filt === "verse" ? hasVerse(p) : filt === "new" ? (p.rel === "" || p.rel === "req") : true;
  const lit = (c) => 0.55 + 0.45 * Math.max(0, dot(c, L));

  // раскладываем людей по их книгам
  function placePeople() {
    books.forEach((o) => { o.people = []; }); ICE.people = []; otherPlans.people = []; const iceN = people.filter((p) => p.b === -2).length;
    const t0 = today();
    people.forEach((p, i) => {
      const o = p.b === -2 ? ICE : p.b === -1 && p.plan ? otherPlans : books[p.b]; if (!o) { p.o = null; return; }
      const k = o.people.length; o.people.push(p); p.o = o;
      const n = o.cells.length, st = o === ICE ? Math.max(1, Math.floor(n / Math.max(1, Math.min(n, iceN)))) : 2, q = o.cells[(k * st) % n];
      let v = q.v;
      if (k * 2 >= n) { const j = Math.floor(k * 2 / n), a = k * 2.4; v = nrm([v[0] + Math.cos(a) * 0.012 * j, v[1] + Math.sin(a) * 0.012 * j, v[2] + Math.sin(a + 1) * 0.012 * j]); }
      p.v = v; p.lat = Math.asin(v[1]); p.lon = Math.atan2(v[0], v[2]); p.ph = i * 1.3; p.col = COL[i % 7];
      // A book's spotLit flag must expire with its Firestore publication day.
      p.fire = p.spotLit !== undefined ? (p.spotLit === true && p.seen === t0) : p.lit === t0;
    });
  }

  function ring(path, vs, cx, cy, R) {
    const pr = vs.map(rot); if (!pr.some((p) => p[2] > 0)) return false;
    pr.forEach((p, i) => { let x = p[0], y = p[1]; if (p[2] < 0) { const m = Math.hypot(x, y) || 1; x /= m; y /= m; } const X = cx + x * R, Y = cy - y * R; i ? path.lineTo(X, Y) : path.moveTo(X, Y); });
    path.closePath(); return true;
  }
  function coast(vs, cx, cy, R) {
    const pr = vs.map(rot); ctx.beginPath();
    for (let i = 0; i < pr.length; i++) { const a = pr[i], b = pr[(i + 1) % pr.length]; if (a[2] > 0 && b[2] > 0) { ctx.moveTo(cx + a[0] * R, cy - a[1] * R); ctx.lineTo(cx + b[0] * R, cy - b[1] * R); } }
    ctx.stroke();
  }
  // «спящий» огонёк: человек сегодня ещё не читал — синий, неподвижный, чуть «дышит»
  const readerFlameScale = (depth, zoom) => (0.6 + 0.4 * depth) * Math.min(1.5, 0.8 + 0.25 * zoom);
  function drawReaderFlame(ctx, x, y, scale, seconds, phase) {
    window.OgonekProgressVisual.flame(ctx, x + Math.sin(seconds * 5 + phase) * 0.6, y,
      scale, 1 + 0.13 * Math.sin(seconds * 11 + phase));
  }
  function sleepFlame(x,y,s,f){window.OgonekProgressVisual.sleepFlame(ctx,x,y,s,f)}
  function flame(x,y,s,f){window.OgonekProgressVisual.flame(ctx,x,y,s,f)}

  function size() {
    if (!cv) return; const st = cv.parentElement;
    W = st.clientWidth || 360; H = st.clientHeight || 360; dpr = Math.min(2, window.devicePixelRatio || 1); // iPhone 3x → 2x: в 2,25 раза меньше точек на каждый кадр, глобус легче и меньше греет телефон
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }

  function localityRows(includeOwn=false) {
    const rows=(localityState.cities || []).map(row => {
      registerAggregatePlace(row);
      const city = CITY_BY_ID.get(row.id);
      return city && {...city,band:row.band};
    }).filter(Boolean);
    if(includeOwn){
      const own=CITY_BY_ID.get(localityState.ownCity);
      if(own){
        const index=rows.findIndex(c=>c.id===own.id);
        const marker={...own,own:true,fire:localityState.ownLit===today(),band:index>=0?rows[index].band:null};
        if(index>=0)rows[index]=marker;else rows.push(marker);
      }
    }
    return rows;
  }
  async function focusOwnLocality(){
    const currentRoot=root,id=localityState.ownCity;
    if(!currentRoot||!id||globeMode!=="localities")return false;
    const city=await resolveCity(id);
    if(root!==currentRoot||globeMode!=="localities"||localityState.ownCity!==id||!city)return false;
    selectedCity=id;card();stat();goTo(-city.lon*D,city.lat*D,Math.max(1.25,Math.min(zoom,2)),650);return true;
  }
  // Natural Earth 1:110m (public domain). Physical land only: national
  // polygons dissolved, simplified, split into bounded tiles; no state lines.
  // Restored shared vertices lost during simplification at the 45° × 30°
  // tile edges. Coincident edges are split at the same vertices before dens()
  // so their projected polylines agree, even when zoomed into a seam.
  // Source: https://www.naturalearthdata.com/ ; data quantized to 0.05 degrees.
  const LAND_DATA="Bt8x6xhRLGEHJJ84uxoA0wGIDgAA9AS/AysEK9EBI5cCFAwtbCfmAjOpASf3AQqgASUdQaQDNdUEC9sDOgbTMPQFJBgpHgqXKpgSAEidAgCuATtuCwifLuASlQEAAwkGFxSPMMYSNBrLAwBeDQMnxAEKQUv5AWGEAjrOAXII1S+MElMRBhE8BC61LOASngIAAPwCOxejBmKVA3fKAVltFJEBJX4vpgEOGw8eGZcBFy8rDRVMO8wDAFQ0LTOWAQAHGiwKBpc04BI4AAEMBv002BMiDHkUFoU2ihQQMGoWTSRrBggb4QFoAJ0BBCIwCg4bBp84khZgEDcMBsklkxc+GJMBCAbjJ/kWggEPOw4Ghx7TFvUBGD4XGJcqmxcA8wSIDgAAngWzAgvvASYuO2IdFRHRAxhBKOUBHyCPHJAJACCPBwCOAqECKokB0gKRAWoMnAFbAKoCHUeTAS05HE2QARzYAWJCtgEPEuUjsAkxAEI5IyFuQwQxXk0SFsUBgAIunyOwCZAHAAC8CFsAI0Q7BgIqzQwAAEeeAukBEDu4AUkKSxMmPwYgaxPPAZgB4wGEAT08eTIACUhCGQaRKOYPxgFRWUgKzyn2EAYdSi8hIAwsQJcq3BUA+wLODAA8UH5QAMABXyQkFF8+YxUBK1gpS0UCJj0OHx93BbsBLk8FGQ0oDysTtwEMRwg4FDUU9wEkcQ8DHjUZXyglGwbXHvYVPx2mAQsmgSC+FQseRhSJAShRVEsAHCkTD0M0vQELFBIpCKcBRYQBCV0PFg3cAQfFAQ+iATcU3R6iFkIQBiQ7EhoedQQvEywZUQYADQzRJagWMiyUASj3AiAmF09JCP8d+hYYN8QBSEsKCLUh+hY+GyQaHQoGnx24FzEaTRsQ9yK+F1ERxgIgmwE0Iw06J/0BKlszBqse/hecAlcdTAqFIO4XAh9sGVQiHyYGyyT2FyQsiQI9BoUenhhiBBsGCL0jphg8DVgYcQIG7R3AGHsSFh0K9yDUGDAHJwveARMvJAiVI8AYQgAyCEkKDo8cuhgAXr0BGE0pjgEdHxkqDwiXHLIZCCI/BwoNBuUSpxkYJo0CBwqHDo0ZAFqRAQLbAWeSAQ8M4xXRFTkII1VzIfYBAw4wNvEb1RYdGwCdBYgOAADGAr0BBNECOZcGoAECIKwBFI8BMIoCAoYDdiV4mQFujgFGFRwaHMABMhcM6QFBowFhDB8rPThdHx3JAi0+0w+vCdMGABGbAUWBARBTLZ0BQiAVUSsOM2U8CzlDGo8BjAE/GCZsFidAjAGMAU0mDB5GFA4+RiY9FAModg4HSrgBGihIQ2SMASkOqRfBENgBaagBIGsiIzA/CyErBo8TmRCKAQwfEiThDwCnCQAbWTAPQVMGNzwplgGpAuIBkwEp0QPUBgA6SAZcjAFeAPIGbyQfGQAoQsEY0AI0tQF7mQGoCQAUKjV+aT5/CNEBoAEUHncXgwESRUA5LwtLCV4gHBcOfTVNYWsmaRc/VBCmAd0BGlbaAX8JAKkCZA1KhQFwS04hNkYIsxmwCWUAfsMBGkgGjxywCQAfIAQIhROUAwUgIR8IAwa9GNoFVg0bFAb7FOQFAxU2Ag6rFegFYzRfACIxUwt6HR4iEJcZnAdpA0Mrfh58KUAvGRWKAQgGqxjuBwsCEDtkjxzsEQC7CPYBAGYAElLMAYwBMWwaBQAqEE0kMBMsGhUmSFAIRQCWARwbOowBUmwGQyEgI94BXhssJyt1DhlIJhwjFPEBYWhaVDD+AQCuAUwBLD84sQFEEBhzeoUBR0EeCSq5AgArL05ZgwFLMlMzNVlUA0oIjxTODj4fIhQlARTnEJQPDB6DARYmSo0BlQGgAScuIgIlLgUBUgbRE8QPQQZYHRrvG9IVHxEAvwFsID5GYAVUMBsWGigzFHMKAytFPwqXGOASugIAASqpATipAQUG/RjAEw8PHA0GyxnMEwAIUxEGgxn2E+cBUDNXCIcc2hcCNYwDEDMgCOca5hhPJlcMAF0GuxegFVUPChM89RTQFUk25wJYdRsGGkMqiQEvHxgcGmUJPysEMToAKREgDYYDCeIBUxodM0mdAQUZHZQBBtwCbWlImAErDh6FAXKkATFSSpUCSiyHDuYSAOAG1wEc6QMbEBHlAS9cG6kCJYACKbkBD3QlogICngE3aFMtJbIBK3UKDS+aAQ57bQwrsAG7AQaHDsYZADBFCwa/GOQWVgG3ASIojxzUGRoxrAIPywEHSiNxJ3YfgQEOFBtFHeYCCWoYSRCuATY7HuQBFOQBRFUA6AEutwMYCIcOjRlCDBU+KxAahw7JGQDFAogOAADiBZsDDOcBVxApRxnbBX8GK+4BCC4riwU7FocOOwDxBngYKihEpAEYwAGMAaIBEEIhWK8BXLcBBhSrAq4BrAIwANIH/wIAwQGVAWOtASCXATuFASpnpgHDAQyHA+AJCC+AAwAA7gFVH5cBGB4AvAwAiANNBA4tdwKIAWsHT78CJRpbH08aS2AELCeCARw6KAzhAYYRSxhVMRYpISmAARIkAO4PAHQRIGk8LkZTBSosTwAfIQhjFhQIJ0wfQRMQLykLShVfMxa9B6QUVhMlEaQBEcoBQi0aChrzARs9GlcfVhNA+wnYGboDFrkEJIsDGwAvAN8GQAEoSA8geG66BbwBnwEELhQNHJgBH3lEZAUxLKgBKDMiKgQJIkkWggEOLxoBLE44WwK6AiyNARinAh0sGBYArRYA4QWIDgAA8Ab9AUe/ATRJLcMBH6MEFGcjeSYM0gmvCaMEACpBCGMwGfgBIiiyDQDBCgAPK3ydAUjjAUvJAQBZYqEBJscBTnOkBAA2Mg54elIfnAG6AXw2UAueAUXCATyGAQyIDvcHAPICKTEQaStPFF9oiA78AwC0BYcOAADRB0oYZAQ+TyAASBQACTQ5F3nCCgBWQgDkAiMDGSIdEhgIABJTVE04IVQjGBmIATMsARoICD9YNWYNLh45Hh0oSgMKBAkCBQszFABIYRYzKBcWKwQzGiUuIQohOksGIQAZBwEkZawDFKwLEw0A7QGIDgAAsAn9BAApE4cBATEJBBcYDRAGDTUfAR8eIw0TFwY/NQ0JDyUAAwonBosBKz8cPREADicKCyIyKBUGAwwOIi8XIQERFQApHDsbEQUIIQFfFyE7VxkLHzURAIcDICw0CiYaAjA6DFAJXjA0EQwlQDEgER4BRi0cKw8pEAQWIhACBBQbEBAaJAUWEwgOJx4/GgoIBwgfACsgEyIlFA0UBCAgDiAFCQMBDQwNDBIaBQANFBEJASIddC8aFwU5Fg0uPxY5IhEaAA8kGgQLFCYJABYrHhAKGyoGChYVFgAUBhsYMgosBQwZMiIwAggKIwwRKCQsDDAgBgEKLjQmBAINPgkMCS0TLAsHExYHYh4IDikBEwoBGCIQhAEYAgc7DxgPISEbBb4BZwobBQ8vFU8BfyxBAS0JLxlLBBEdOwEtJRoREx8eFRgnLAImFRwECBIsASAVPgQaGDoFDQ8OEQkPBB1FiQETCT0MCQsJFBsEIwMvF18eNQEJDkEMDRI1CDcXDRMKHSUdhwEuESKVASQZGBMCBxYaFAYiDQoAEhQUAQghDwAWGwRFEQ8IKwAlD1UEHsoFthIiKpkEABA3OBM2CE4uHBdAZQwlLgIWIDIDFiYQQgj2A/YLAxVqJxBCENwC5AwVAgxHDgkQDhIBBjQXHAryAvgMDB4FIiEdChkQAOIQAHMWACQWDxQUDAYaMQgKtAO4EQYRKhUYIA0UEKAK/goVAQoPFAUoEgMKHBBBCRKGCIALAAY7ABUOBw8yBwEHOgQGDHKKCeAS/gQAANACPQYeFxMXIhcXG0kSXSccHSEJXxoZDxgPBRNRFgU8Px4cBLQBHUAKLhYDGh0UlwEsawpBGCkNKxo0Cn0ejwEFPSE/AlcRsQFPpwGDAU8paSEjGQpNmgQAPzYeOIwBQgUaKBpEDDgRBBGZAUsTFxQjCSc4G9YBFCCmBJgYVhkwAhQiIggYHGQQtQEsOwENDTkAFQ5rDR4fTiE8CQ6+BqQYRglYEDcKDw5TBxgLFJQHmhknCzkKewssEToACAt0BXQEPBYiiA6fFQDvBogOAACQB08oMSW7AQevAVOXAQ+fAV9LECwuMRBKKh00qQIAkwJWCMYVmQ8HLT4ECBoM5A/hBDOAATtlaz0A8QJUElyQHO4GAMICtwwANFUoCSgfMAtIGhIHEi+kARnCAQ4gHwwbTCsMDxMNNC8eBToYBlUefyQ3EEkkOSJfJiUeKCQKCw4SHhQCAEQSJglWCh5MGgASRjQsMDoaFhgBHkwIBg4aB06aD7AJGwB1AACzBRoYRAwYEB4AIhxoJAogShoWAxIMABAQChoADBosEAY0CAoSATRKKTJLHBEaATxdW1cDDxoILgsMCwMJEwIdGzACHjUoIVwOiA6mAwDjAj4wUmROmgEUOgI2DsgZrAIlRhsWET8GORQfNBYSkBywCQCwCYcOAACvCXYAHAAMDBgLGgBKvg/IDCICHwxTYgQaIyYoKiYGEhhUGkoHBhcFJ0UAAB0nBCo5Lg0IDQkPDiMEHCAKKi0jCyUKByEaAQkbIA0BTz8JNwYbFCUKDTAOCoYBug6qFTEGAM8CiA4AAO4EcREtGSAT+wELBCkkIUkWUQFDDxIbKQgQJhUWEwAKHUcZNB8fJwoXLAETGRgXIRELEysJDw8rBk46EBorGAo4DRwXDCYgBxhpCh0HGSNJIxYrCxMwAyodGxPHATp1DBMNKhUtGS0YOxFJABsNMQQmGB0C3QE1CRc9CR8OABYyBiqoFeoXGgwbEE0FQw2FAQfbAS0KEV8jJgNPIwITKQkGFUgJDBGaAQFNIgcgfE58JhCMEJwZOQg9DwcMgwEHUgEVCywJEpAc/xQAjweIDgAAyAfdBDn5ATanAimFATh9QxS8Jc8KlgEEZETQARySAVUAkgGfBgAgVx1PdiEMlCTNAsUBTFUNZSQbJXYjDoggpwGAAUEMcGleDhytAQAcGQimJJ8BNqAB0wIAMHUm+COvCaAGAADMBX8iICFPESdfZS41EVddDhEhGlWDAaUBJ2FHAx4daSJLIwgI4CWNAyMYJQc2GwbgJvMCFSWcAUoG7CTDAi0lYA4GvCXfAnIGBhYQmCqtAQAyJ1yLAQWAATFDFygzGhYG9Cn1AQQdFBwG2Cd9JwEiFwjiKHtbCgkVdhEctiUAJ28eGwVLLAUFaBoMFkswBBEhJAFBigFKNF8fPIYmsAn1CQAAwQI4IFp3FpMBLg1IMkDbAQ+RAQYYQE00kwFUOx4QIYABpwGwASSmAcgBiwECMzImcFQGSIkB/AFoTk41DiqEAliwAboBEEAOih8ArgEAAgT9Ac4BVwqEAZMBGj8WiCIA1AIAPCRDXkxWYTyVAZcBQQ8HITsGGz8InCLYBSIUEjhVHQrGJQCsARIgJq0BAyEdBvInACgKG0wU6iamAgEvMBUSRA4pAHofEgIdTQs/OwjOJM4CZlgHIBMlCrgm6AIsWh0nDxoVLwaSJsgDASUsLg7sJswDFDUILiAJFTwnABodCPIl6AMMIjEQFh0O3iaoBFcWGJoBQQwfVR5jigEzBvwl9Ac3RRo/MpgqzA0AlAWHDgAArwn2CQATHBoobYABgAFmPRArG1VApAFYFBUrO6oBGhc5Vi8dBRBdJARSLkukAb4BjgFmBAiuKagKSggSJkUDEpgq6AoAKl8Hf1UqJwkjLgIaRCceHpAczhcA7QSIDgAAzgNtDCUpqwFumQQHpQEivgFCeSKZAQdzMI8BMaMDHwiKH6wY4gEQChCBARoKwByOGYYCP1gGCiSpATommCrHFADHB4gOAADUAacDIv8CdE5I0gEQWRYvTmZKgAEeTE6BAyyhAlLZAQaFATzBAgFfMg6uNuUMSQDXAdEBahEyHiJCQhAI8i3RDSoSEFyNAQgSxjaPDB0bLA8OR4IBoAFlBj9cQxxCTxzwL68J1wUAAJEBKDFIUCVdNiIDLzoVLEl2HzokMi2UAUAemCrjAwDLBdgFAA2+AVNyKQIhTmE6KZ4BORI3nAEx5QEpM7sBbDpqCLIzowYoP0IRU0QGwje3BQkdLgAGoDiVBQAUNxcGnDTVBBEMGCsGkjKLAxACLRgGoDLjAh4jGTwG0DGtAhcGRC0e9i2LAiYECRR5WvkBVoUBNwAxiAFLCikpKz4MjAExVER+Y3ARCKowyQEUOx4JBAoMrC7lAU4VRiAOMB8GHTMIli9jTFkMCiMyGNwz4BKnAQCzAVU1YTavAUZOOgoOLkYULG4vGj5AGqgw4BKPBgAAkwXKAcYBNpgBO05FEXcomgKsAbACGD4FAxuYAQ4YmCqSCwApIC04LnoWQqIBFVg5IRFdUTUbEidFFOwrxg0NRywCFixAG14yCS43CU04FVUQzizODh4XJUQYOjwLT9YBKV8U7wE8tDLgEqgBAIgBFj4VggFC3gEaSVxoEACeAasBJtEBCBERIBkvC0UkkwIFTTjxAQCJATbpAhozERwjwQECAM0DkAYAVDpoDCAvrgFQHzcGoDisFjEPMgkGgCyGFyUPlgEFBuAurBcuEK8BEAqsLc4X+QEYSyNQGdYBCA==";
  let physicalLand=null;
  function decodeLand(s){
 const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 const bytes=[];let acc=0,bits=0;
 for(const c of s){if(c==="=")break;const x=alphabet.indexOf(c);if(x<0)throw Error("bad b64");acc=(acc<<6)|x;bits+=6;if(bits>=8){bits-=8;bytes.push((acc>>>bits)&255);}}
 let i=0;
 function read(){let v=0,shift=0,b;do{if(i>=bytes.length||shift>28)throw Error("bad geometry");b=bytes[i++];v|=(b&127)<<shift;shift+=7;}while(b&128);return (v>>>1)^-(v&1);}
 const rings=[];
 while(i<bytes.length){let n=read(),x=0,y=0;const pts=[];if(n<3||n>5000)throw Error("ring length "+n);while(n--){x+=read();y+=read();if(Math.abs(x)>3600||Math.abs(y)>1800)throw Error("invalid coordinate");pts.push([x/20,y/20]);}rings.push(pts);}
 return rings;
}
  // Round the physical shoreline once, before projection. Preserve vertices on
  // the 45° × 30° tile grid so adjacent land tiles still meet without gaps.
  // Limit the cut to a fraction of each edge and 0.45° to retain small islands,
  // narrow peninsulas and the original geographic city coordinates.
  function roundPhysicalCoast(points){
    const out=[],grid=(v,step)=>Math.abs(v/step-Math.round(v/step))<1e-8;
    for(let i=0;i<points.length;i++){
      const a=points[(i+points.length-1)%points.length],b=points[i],c=points[(i+1)%points.length];
      if(grid(b[0],45)||grid(b[1],30)){out.push(b.slice());continue;}
      const u=[a[0]-b[0],a[1]-b[1]],w=[c[0]-b[0],c[1]-b[1]];
      const l1=Math.hypot(...u),l2=Math.hypot(...w);
      if(l1<1e-8||l2<1e-8){out.push(b.slice());continue;}
      const angle=Math.acos(Math.max(-1,Math.min(1,(u[0]*w[0]+u[1]*w[1])/(l1*l2))));
      if(angle>Math.PI*.94){out.push(b.slice());continue;}
      const cut=Math.min(l1*.30,l2*.30,.45);
      const p=[b[0]+u[0]*cut/l1,b[1]+u[1]*cut/l1],q=[b[0]+w[0]*cut/l2,b[1]+w[1]*cut/l2];
      for(let j=0;j<=5;j++){
        const t=j/5,s=1-t;
        out.push([s*s*p[0]+2*s*t*b[0]+t*t*q[0],s*s*p[1]+2*s*t*b[1]+t*t*q[1]]);
      }
    }
    return out;
  }
  function landRings(){
    if(!physicalLand)physicalLand=decodeLand(LAND_DATA).map(p=>dens(roundPhysicalCoast(p)));
    return physicalLand;
  }
  const referenceCities=LOCALITIES.concat([
    {id:"ref-evpatoria",name:"Евпатория",country:"Крым",lat:45.19,lon:33.36},
    {id:"ref-simferopol",name:"Симферополь",country:"Крым",lat:44.95,lon:34.10},
    {id:"ref-sevastopol",name:"Севастополь",country:"Крым",lat:44.60,lon:33.53},
    {id:"ref-kerch",name:"Керчь",country:"Крым",lat:45.36,lon:36.47},
    {id:"ref-yalta",name:"Ялта",country:"Крым",lat:44.50,lon:34.17}
  ]);
  const majorReference=new Set(["moscow","spb","rostov","kyiv","minsk","astana","almaty","kazan","novosibirsk","ekb","berlin","london","paris","newyork","tokyo","sydney"]);
  function drawLocalities(cx,cy,R) {
    ctx.save(); ctx.beginPath(); ctx.arc(cx,cy,R,0,TAU); ctx.clip();
    const land=new Path2D();
    for(const vs of landRings())ring(land,vs,cx,cy,R);
    ctx.fillStyle="#426967";ctx.fill(land);
    ctx.restore();
    ctx.strokeStyle="rgba(140,190,255,.55)";ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(cx,cy,R,0,TAU);ctx.stroke();
    localityHits=[];
    const rows=localityRows(true);
    for(const city of rows){
      const p=rot(vec(city.lat,city.lon)); if(p[2]<=.06)continue;
      const x=cx+p[0]*R,y=cy-p[1]*R;
      if(x<-20||y<-20||x>W+20||y>H+20)continue;
      localityHits.push({...city,x,y,z:p[2]});
    }
    const labels=[];
    function drawCityLabel(label,x,y,color,fontSize=11){
      ctx.font="600 "+fontSize+"px " + globeFont;ctx.textAlign="center";
      const w=ctx.measureText(label).width+8,ht=fontSize+7;
      const candidates=[[x,y+18],[x,y-12],[x+w/2+7,y+4],[x-w/2-7,y+4],[x,y+34]];
      for(const [lx,ly] of candidates){
        const b=[lx-w/2,ly-ht+4,lx+w/2,ly+4];
        if(b[0]<2||b[1]<2||b[2]>W-2||b[3]>H-2||labels.some(q=>b[0]<q[2]&&b[2]>q[0]&&b[1]<q[3]&&b[3]>q[1]))continue;
        labels.push(b);ctx.strokeStyle="#0a1427";ctx.lineWidth=3;ctx.strokeText(label,lx,ly);ctx.fillStyle=color;ctx.fillText(label,lx,ly);return;
      }
    }
    localityHits.slice().sort((a,b)=>(b.id===selectedCity)-(a.id===selectedCity)||Number(b.own===true)-Number(a.own===true)||b.z-a.z).forEach(city=>{
      const {x,y,z}=city;
      ctx.globalAlpha=Math.min(1,z*4);
      if(city.band||city.fire){
        const radius=city.own&&city.fire?23:15,glow=ctx.createRadialGradient(x,y,0,x,y,radius);
        glow.addColorStop(0,"rgba(255,182,76,.8)");glow.addColorStop(1,"rgba(255,153,49,0)");
        ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,radius,0,TAU);ctx.fill();
      }
      if(city.own){
        ctx.strokeStyle=city.fire?"#ffcd80":"#9dcbff";ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,7,0,TAU);ctx.stroke();
        if(city.fire)drawReaderFlame(ctx,x,y,0.78,t,0);
        else {ctx.fillStyle="#9dcbff";ctx.beginPath();ctx.arc(x,y,3,0,TAU);ctx.fill();}
      }else{ctx.fillStyle="#ffdda0";ctx.beginPath();ctx.arc(x,y,3,0,TAU);ctx.fill();}
      if(city.id===selectedCity&&!city.own){ctx.strokeStyle="#fff0ca";ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(x,y,8,0,TAU);ctx.stroke();}
      drawCityLabel(placeLabel(city)+(city.own?" · Я":""),x,y,"#f5e4c9");
      ctx.globalAlpha=1;
    });
    // Neutral geographic reference points do not indicate app users or reading.
    if(zoom>=1.55){
      for(const c of referenceCities){
        const detail=c.country==="Крым";
        if(detail?zoom<6:!majorReference.has(c.id)&&zoom<3)continue;
        if(rows.some(a=>a.id===c.id||localityName(a.name)===localityName(c.name)&&Math.hypot(a.lat-c.lat,a.lon-c.lon)<.15))continue;
        const p=rot(vec(c.lat,c.lon));if(p[2]<.15)continue;
        const x=cx+p[0]*R,y=cy-p[1]*R;
        if(x<3||y<3||x>W-3||y>H-3||localityHits.some(a=>Math.hypot(a.x-x,a.y-y)<5))continue;
        ctx.globalAlpha=Math.min(.85,p[2]*2);
        ctx.fillStyle="#bdcfcb";ctx.beginPath();ctx.arc(x,y,1.8,0,TAU);ctx.fill();
        drawCityLabel(placeLabel(c),x,y,"#c6d6d5",10);
        ctx.globalAlpha=1;
      }
    }
  }
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    t = ts / 1000;
    if (anim) {
      const k = Math.min(1, (performance.now() - anim.t0) / anim.d), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      yaw = anim.y0 + (anim.y1 - anim.y0) * e; pitch = anim.p0 + (anim.p1 - anim.p0) * e; zoom = Math.exp(Math.log(anim.z0) + (Math.log(anim.z1) - Math.log(anim.z0)) * e);
      ty = yaw; tp = pitch; tz = zoom; if (k >= 1) { anim = null; idleT = performance.now(); }
    } else {
    if (!drag) { ty += vx; tp += vy; vx *= 0.95; vy *= 0.95; if (globeMode==="readers" && !fly && !sel && !selB && ts - idleT > 2500) ty += 0.0011; }
    tp = Math.max(-1.45, Math.min(1.45, tp));
    const k = fly ? 0.1 : 0.28; yaw += (ty - yaw) * k; pitch += (tp - pitch) * k; zoom += (tz - zoom) * 0.18;
    }
    if (fly && Math.abs(ty - yaw) < 0.002 && Math.abs(tp - pitch) < 0.002) fly = false;
    cyw = Math.cos(yaw); syw = Math.sin(yaw); cp = Math.cos(pitch); sp = Math.sin(pitch);
    const night=document.getElementById("guestTheme").getAttribute("aria-pressed")==="true";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = night?"#10183c":"#d6eafa"; ctx.fillRect(0, 0, W, H);
    if(night)drawStars(ctx, W, H, yaw, pitch, t);
    // размер окна меняется (карточка внизу появилась/скрылась) — глобус подстраивается плавно, без рывка
    // высоту карточки меряем не каждый кадр (это заставляло браузер пересчитывать вёрстку 60 раз в секунду), а раз в 200 мс
    if (!frame.oT || ts - frame.oT > 200) { frame.oT = ts; const cdv = root && root.querySelector(".gcard"); frame.occ = cdv && !cdv.hidden ? Math.min(H * 0.5, cdv.offsetHeight + 6) : 0; }
    const occ = frame.occ || 0;
    OS += (occ - OS) * 0.12; if (Math.abs(occ - OS) < 0.5) OS = occ;
    const R = Math.min(W, H - OS) * 0.42 * zoom, cx = W / 2, cy = (H - OS) / 2, lx = cx + L[0] * R * 0.55, ly = cy - L[1] * R * 0.55;
    let g = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.22); g.addColorStop(0, "rgba(90,160,255,.45)"); g.addColorStop(1, "rgba(90,160,255,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.22, 0, TAU); ctx.fill();
    g = ctx.createRadialGradient(lx, ly, R * 0.05, cx, cy, R); g.addColorStop(0, "#71ccff"); g.addColorStop(0.55, "#2378bf"); g.addColorStop(1, "#0b3165"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
    if (globeMode === 'localities') { ctx.restore(); drawLocalities(cx,cy,R); return; }
    const ap = new Path2D(); if (ring(ap, ANT, cx, cy, R)) { ctx.fillStyle = "#dde6f0"; ctx.fill(ap); }
    ctx.lineJoin = "round";
    books.forEach((o) => { const c = rot(o.c); o.z = c[2]; o.path = null; o.sx = cx + c[0] * R; o.sy = cy - c[1] * R; o.lc = lit(c); });
    CONT.forEach((c) => {
      const land = new Path2D(); let vis = false; c.vs.forEach((vs) => { if (ring(land, vs, cx, cy, R)) vis = true; });
      c.path = vis ? land : null; if (!vis) return;
      ctx.save(); ctx.clip(land);
      c.bk.forEach((o) => {
        const path = new Path2D(); if (!o.poly.length || !ring(path, o.poly, cx, cy, R)) return;
        const d = o.lc; ctx.fillStyle = "rgb(" + (o.col[0] * d | 0) + "," + (o.col[1] * d | 0) + "," + (o.col[2] * d | 0) + ")"; ctx.fill(path);
        if (o === selB) { ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fill(path); }
        o.path = path;
      });
      ctx.strokeStyle = "rgba(60,40,15,.35)"; ctx.lineWidth = 0.9; c.bk.forEach((o) => { if (o.path) ctx.stroke(o.path); });
      if (selB && selB.cont === c && selB.path) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; ctx.stroke(selB.path); }
      ctx.restore();
    });
    {
      const ip = new Path2D(); let iv = false; ISL_VS.forEach((vs) => { if (ring(ip, vs, cx, cy, R)) iv = true; }); ICE.path = iv ? ip : null;
      const c = rot(ICE.c); ICE.z = c[2]; ICE.sx = cx + c[0] * R; ICE.sy = cy - c[1] * R;
      if (iv) { const d = lit(c); ctx.fillStyle = "rgb(" + (150 * d | 0) + "," + (232 * d | 0) + "," + (214 * d | 0) + ")"; ctx.fill(ip); if (selB === ICE) { ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fill(ip); } }
    }
    ctx.strokeStyle = "rgba(255,245,215,.65)"; ctx.lineWidth = 1.2; CONT.forEach((c) => c.vs.forEach((vs) => coast(vs, cx, cy, R)));
    ctx.strokeStyle = "#2fc4a8"; ctx.lineWidth = 2; ISL_VS.forEach((vs) => coast(vs, cx, cy, R));
    g = ctx.createRadialGradient(lx, ly, R * 0.25, lx, ly, R * 1.9); g.addColorStop(0, "rgba(2,4,24,0)"); g.addColorStop(1, "rgba(2,4,24,.62)"); ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    // свет огоньков
    ctx.globalCompositeOperation = "lighter";
    // свет: горящие рядом люди дают одно общее зарево (чем больше людей, тем ярче и шире, но без пересвета)
    const gl = new Map(), GS = 56;
    people.forEach((p) => {
      if (!p.o) { p.z = -1; return; }
      const v = rot(p.v); p.z = v[2]; p.sx = cx + v[0] * R; p.sy = cy - v[1] * R;
      if (!p.fire || v[2] < 0 || !visibleReader(p)) return;
      const k = Math.floor(p.sx / GS) + "," + Math.floor(p.sy / GS); let b = gl.get(k); if (!b) gl.set(k, b = { x: 0, y: 0, z: 0, n: 0, m: 0, ph: p.ph }); b.x += p.sx; b.y += p.sy; b.z += v[2]; b.n++; if (match(p)) b.m++;
    });
    gl.forEach((b) => {
      const x = b.x / b.n, y = b.y / b.n, z = b.z / b.n, fl = 0.85 + 0.15 * Math.sin(t * 7 + b.ph);
      const rr = Math.min(R * 0.1 * (0.8 + 0.25 * Math.sqrt(b.n)), 64) * (0.4 + 0.6 * z) * (b.m ? 1 : 0.5), a = Math.min(0.5, 0.32 + 0.04 * Math.sqrt(b.n));
      const q = ctx.createRadialGradient(x, y, 0, x, y, rr); q.addColorStop(0, "rgba(255,160,60," + (a * fl) + ")"); q.addColorStop(0.4, "rgba(255,100,30," + (0.18 * fl) + ")"); q.addColorStop(1, "rgba(255,80,20,0)");
      ctx.fillStyle = q; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill();
    });
    ctx.globalCompositeOperation = "source-over"; ctx.restore();
    ctx.strokeStyle = "rgba(140,190,255,.55)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
    if (ICE.path && ICE.z > 0.1 && ICE.people.some(visibleReader)) {
      const ph = (t % 1.8) / 1.8, rr = R * 0.075 + 8 + ph * 10;
      ctx.globalAlpha = Math.min(1, ICE.z * 2) * (0.9 - ph * 0.7); ctx.strokeStyle = "#2fc4a8"; ctx.lineWidth = 2.5; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(ICE.sx, ICE.sy, rr, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    if (otherPlans.people.some(visibleReader)) {
      const c = rot(otherPlans.c);
      otherPlans.z = c[2]; otherPlans.sx = cx + c[0] * R; otherPlans.sy = cy - c[1] * R;
      otherPlans.radius = Math.max(7, R * 0.085);
      if (otherPlans.z > 0.1) {
        ctx.strokeStyle = selB === otherPlans ? "#fff" : "rgba(160,205,255,.65)";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(otherPlans.sx, otherPlans.sy, otherPlans.radius, 0, TAU); ctx.stroke();
      }
    }
    // названия книг
    ctx.textAlign = "center"; const fs = Math.round(12 + 1.2 * Math.min(zoom, 2)); ctx.font = "700 " + fs + "px " + globeFont;
    // подписи без наложения: сначала выбранная и крупные книги, мелкие — если есть место
    ctx.lineJoin = "round"; ctx.miterLimit = 2;
    const taken = [];
    const named = books.filter((o) => o.path && o.z > 0.35);
    if (ICE.path && ICE.z > 0.35) named.push(ICE);
    if (otherPlans.people.some(visibleReader) && otherPlans.z > 0.35) named.push(otherPlans);
    named.sort((a, b) => (b === ICE) - (a === ICE) || (b === selB) - (a === selB) || b.cells.length - a.cells.length).forEach((o) => {
      const oy = o === ICE || o === otherPlans ? o.sy + R * 0.085 : o.sy, w = ctx.measureText(o.name).width + 6, x0 = o.sx - w / 2, y0 = oy + 2, r = [x0, y0, x0 + w, y0 + fs + 4];
      if (r[0]<0 || r[2]>W || (o!==selB && Math.hypot(Math.abs(o.sx-cx)+w/2,oy+fs/2-cy)>R*1.04)) return;
      if (taken.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) return;
      taken.push(r);
      const a = Math.min(1, (o.z - 0.35) / 0.35); ctx.lineWidth = 2.4; ctx.strokeStyle = "rgba(4,8,30," + (0.7 * a) + ")"; ctx.strokeText(o.name, o.sx, oy + fs + 2); ctx.fillStyle = o === ICE ? "rgba(191,243,232," + a + ")" : "rgba(240,244,255," + a + ")"; ctx.fillText(o.name, o.sx, oy + fs + 2);
    });
    // люди. Где плотно — собираем в «костёр» с числом людей; при приближении костры распадаются на отдельных людей.
    // Я и выбранный человек всегда стоят отдельно.
    const vis = people.filter((p) => p.z > 0.05 && p.o && (filt === "all" || filt === "new" || match(p) || p.rel === "me" || p === sel)), CR = 42, grid = new Map(), gk = (x, y) => x + "," + y;
    vis.forEach((p) => { p.cl = null; p.solo = false; const k = gk(Math.floor(p.sx / CR), Math.floor(p.sy / CR)); let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(p); });
    const prio = (p) => (p.rel === "me" ? 100 : 0) + (p === sel ? 90 : 0) + (p.rel === "friend" ? 8 : 0) + (hasVerse(p) ? 4 : 0) + (p.fire ? 2 : 0) + p.z;
    const solo = []; clusters = [];
    vis.slice().sort((x, y) => prio(y) - prio(x)).forEach((p) => {
      if (p.cl || p.solo) return;
      if (p.rel === "me" || p === sel) { p.solo = true; solo.push(p); return; }
      const bx = Math.floor(p.sx / CR), by = Math.floor(p.sy / CR), m = [];
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) (grid.get(gk(bx + i, by + j)) || []).forEach((q) => { if (!q.cl && !q.solo && q.rel !== "me" && q !== sel && Math.hypot(q.sx - p.sx, q.sy - p.sy) < CR) m.push(q); });
      if (m.length <= 2) { m.forEach((q) => { q.solo = true; solo.push(q); }); if (!m.includes(p)) { p.solo = true; solo.push(p); } return; }
      const c = { x: p.sx, y: p.sy, z: p.z, lead: p, m, lit: m.filter((q) => q.fire).length, verse: m.some((q) => hasVerse(q) && !q.twin), any: m.some(match) };
      m.forEach((q) => { q.cl = c; }); clusters.push(c);
    });
    // Костры без круговых обводок: кольца остаются только у «Выбирают» и «Других расписаний».
    // костры
    clusters.sort((x, y) => x.z - y.z).forEach((c) => {
      const s = (0.6 + 0.4 * c.z) * Math.min(1.5, 0.8 + 0.25 * zoom) * 1.15;
      ctx.globalAlpha = (c.any ? 1 : 0.22) * Math.min(1, c.z * 3);
      if (c.lit) flame(c.x, c.y, s, 1 + 0.1 * Math.sin(t * 9 + c.lead.ph)); else sleepFlame(c.x, c.y, s * 0.9, 1);
      const n = c.m.filter((q) => !q.twin).length || c.m.length, vmode = filt === "verse", txt = (vmode ? "❞ " : "") + n;
      ctx.font = "800 " + Math.round(11 * Math.min(1.3, s)) + "px " + globeFont; ctx.textAlign = "center";
      const w = Math.max(18, ctx.measureText(txt).width + 10), h = 16 * Math.min(1.3, s), px = c.x + 9 * s, py = c.y + 2 * s;
      ctx.fillStyle = vmode ? "#ffb020" : c.lit ? "#ff8a1f" : "#3a4270"; ctx.strokeStyle = "#0b1030"; ctx.lineWidth = 1.5;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(px, py, w, h, h / 2); else ctx.rect(px, py, w, h); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.fillText(txt, px + w / 2, py + h * 0.74);
      if (false) { const bx = c.x + 10 * s, by = c.y - 19 * s, br = 6 * s; ctx.fillStyle = "#ffb020"; ctx.strokeStyle = "#0b1030"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#fff"; ctx.font = "900 " + Math.round(9 * s) + "px " + globeFont; ctx.fillText("❞", bx, by + 3.3 * s); }
      ctx.globalAlpha = 1;
    });
    // отдельные люди
    solo.sort((x, y) => x.z - y.z).forEach((p) => {
      const s = readerFlameScale(p.z, zoom);
      ctx.globalAlpha = (match(p) ? 1 : 0.22) * Math.min(1, p.z * 3);
      if (p.fire) drawReaderFlame(ctx, p.sx, p.sy, s, t, p.ph);
      else sleepFlame(p.sx, p.sy, s * 0.9, 1 + 0.04 * Math.sin(t * 1.6 + p.ph));
      if (hasVerse(p) && !p.twin && (filt === "verse" || p === sel || p.rel === "me" || p.rel === "friend" || zoom >= 3)) { const bx = p.sx + 10 * s, by = p.sy - 19 * s, br = 6.5 * s; ctx.fillStyle = "#ffb020"; ctx.strokeStyle = "#0b1030"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#fff"; ctx.font = "900 " + Math.round(10 * s) + "px " + globeFont; ctx.textAlign = "center"; ctx.fillText("❞", bx, by + 3.6 * s); }
      ctx.globalAlpha = 1;
    });
  }

  /* ---------- нажатия ---------- */
  let lx0 = 0, ly0 = 0, moved = 0;
  function bindCanvas() {
    // щипок двумя пальцами — приблизить / отдалить
    const pts = new Map(); let pinch = null;
    const pdist = () => { const a = [...pts.values()]; return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1; };
    cv.addEventListener("pointerdown", (e) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { anim = null; pinch = { d: pdist(), z: tz }; moved = 99; vx = vy = 0; } });
    cv.addEventListener("pointermove", (e) => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pinch && pts.size >= 2) tz = Math.max(0.8, Math.min(maxGlobeZoom(), pinch.z * pdist() / pinch.d)); });
    const pend = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (pts.size === 1) { const a = [...pts.values()][0]; lx0 = a.x; ly0 = a.y; } };
    cv.addEventListener("pointerup", pend); cv.addEventListener("pointercancel", pend);
    cv.addEventListener("pointerdown", (e) => { anim = null; if (pts.size > 1) return; drag = true; fly = false; moved = 0; lx0 = e.clientX; ly0 = e.clientY; vx = vy = 0; ty = yaw; tp = pitch; try { cv.setPointerCapture(e.pointerId); } catch (x) {} cv.style.cursor = "grabbing"; });
    cv.addEventListener("pointermove", (e) => { if (!drag || pinch) return; const dx = e.clientX - lx0, dy = e.clientY - ly0; lx0 = e.clientX; ly0 = e.clientY; moved += Math.abs(dx) + Math.abs(dy); const k = 0.0055 / zoom; ty += dx * k; tp += dy * k; vx = vx * 0.6 + dx * k * 0.4; vy = vy * 0.6 + dy * k * 0.4; lastT = performance.now(); });
    const end = (e) => { if (!drag || pts.size > 0) return; drag = false; idleT = performance.now(); cv.style.cursor = "grab"; if (performance.now() - lastT > 90) vx = vy = 0; if (moved < 7) { const r = cv.getBoundingClientRect(); tap(e.clientX - r.left, e.clientY - r.top); } };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("wheel", (e) => { e.preventDefault(); tz = Math.max(0.8, Math.min(maxGlobeZoom(), tz * (e.deltaY < 0 ? 1.1 : 0.9))); }, { passive: false });
  }
  function tap(x, y) {
    if(globeMode==='localities'){
      const city=localityHits.slice().sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
      if(city&&Math.hypot(city.x-x,city.y-y)<22){selectedCity=city.id;card();goTo(-city.lon*D,city.lat*D,Math.max(zoom,1.7));}
      else {selectedCity=null;card();}
      return;
    }
    let best = null, bd = 22;
    people.forEach((p) => { if (!(p.z > 0.05) || !p.solo || (filt==="friends"&&!match(p)&&p.rel!=="me")) return; const d = Math.hypot(p.sx - x, p.sy - 6 - y); if (d < bd) { bd = d; best = p; } });
    if (best) return pick(best);
    // костёр: приближаемся к нему; на самом близком расстоянии — список людей книги
    let bc = null, cd0 = 26; clusters.forEach((c) => { const d = Math.hypot(c.x + 6 - x, c.y - 2 - y); if (d < cd0) { cd0 = d; bc = c; } });
    if (bc) { const p = bc.lead; if (zoom < ZMAX * 0.7) { sel = selB = null; card(); return goTo(-p.lon, p.lat, Math.min(ZMAX, Math.max(zoom * 2.4, 2.2)), 700); } return pickB(p.o, zoom); }
    if (otherPlans.people.some(visibleReader) && otherPlans.z > 0.1 &&
        Math.hypot(otherPlans.sx - x, otherPlans.sy - y) <= Math.max(12, otherPlans.radius)) {
      return pickB(otherPlans, zoom);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ICE.path && ICE.z > -0.1 && ctx.isPointInPath(ICE.path, x * dpr, y * dpr)) return pickB(ICE);
    let bi = null; books.forEach((o) => { if (o.path && o.cont.path && o.z > -0.1 && ctx.isPointInPath(o.path, x * dpr, y * dpr) && ctx.isPointInPath(o.cont.path, x * dpr, y * dpr) && (!bi || o.z > bi.z)) bi = o; });
    if (bi) return pickB(bi);
    sel = selB = null; card();
  }
  function pick(p, z) { sel = p; selB = null; card(); if (p.o) goTo(-p.lon, p.lat, Math.max(zoom, z || 1.8)); }
  function pickB(o, z) { selB = o; sel = null; card(); goTo(-o.lon, o.lat, Math.max(zoom, z || 1.5)); }

  /* ---------- нижняя карточка ---------- */
  function readerName(p) {
    if (p.rel !== "me") return p.name || "Читатель";
    return p.name && p.name !== "Вы" ? p.name + " (вы)" : "Вы";
  }
  function avatar(p) {
    const a = el("div", "gav"); a.style.background = p.col || COL[0];
    if (p.photo && /^https:\/\//.test(p.photo)) { const img = document.createElement("img"); img.src = p.photo; img.alt = ""; img.referrerPolicy = "no-referrer"; a.append(img); }
    else a.textContent = (p.name || "?").trim().charAt(0).toUpperCase();
    return a;
  }
  // карточка внизу: крестик в правом верхнем углу закрывает её
  function card() {
    if(publicCityUnsub){publicCityUnsub();publicCityUnsub=null;}
    card0();
    if (globeMode === "readers") stat();
    const cd = root && root.querySelector(".gcard"); if (!cd || cd.hidden) return;
    const x = el("button", "gcx", "✕"); x.type = "button"; x.setAttribute("aria-label", "Закрыть карточку");
    x.addEventListener("click", () => { sel = selB = null; selectedCity = null; card(); });
    cd.prepend(x);
  }
  function card0() {
    const cd = root.querySelector(".gcard"); cd.textContent = ""; cd.hidden = false;
    if(globeMode==='localities'){
      const city=localityRows(true).find(c=>c.id===selectedCity);
      if(!city){cd.hidden=true;return;}
      cd.append(el("div","gname",placeLabel(city)));
      if(city.own){
        const line=el("div","gline");line.style.display="flex";line.style.alignItems="center";line.style.gap="6px";line.append(stkEl(city.fire?"flame":"flameOff",19),el("span",null,city.fire?"Сегодня прочитано":"Сегодня ещё не прочитано"));cd.append(line);
        cd.append(el("p","gmuted",localityState.ownCityPublic?"Ваше пламя видно только вам.":"Ваша местность и личное пламя видны только вам."));
      }
      if(city.band)cd.append(el("p","gline","Сегодня прочитали: "+city.band),el("p","gmuted","Общая статистика без имён."));
      return;
    }
    if (sel) {
      const p = sel, row = el("div", "gperson"), mid = el("div"); mid.style.minWidth = "0";
      mid.append(el("div", "gname", readerName(p)));
      (p.refs || []).forEach((r) => mid.append(el("div", "gline", r)));
      if (p.plan) mid.append(el("div", "gline", p.plan));
      let vbox = null;
      if (hasVerse(p)) { const vb = el("div", "gverse"), top = el("div", "gvtop"); top.append(el("span", "gvq", "❞"), el("b", null, p.note), el("small", null, "сегодня")); vb.append(top); if (p.w) vb.append(el("div", "gvw", "«" + p.w + "»")); vbox = vb; }
      const fl = el("div", "gfl" + (p.fire ? " on" : "")); fl.append(stkEl(p.fire ? "flame" : "flameOff", 26), el("div", null, String(p.streak || 0)));
      const gender = p.gender;
      fl.title = p.fire
        ? window.Ogonek.genderText(gender, "Сегодня уже прочитал", "Сегодня уже прочитала", "Прочитано сегодня")
        : window.Ogonek.genderText(gender, "Сегодня ещё не читал", "Сегодня ещё не читала", "Сегодня ещё не прочитано");
      row.append(avatar(p), mid, fl); cd.append(row); if (vbox) cd.append(vbox);
      const acts = el("div", "gacts");
      if (p.rel === "") { const a = btn("Добавить в друзья", "main"); a.addEventListener("click", () => addFriend(p, a)); acts.append(a); }
      else if (p.rel === "req") { const a = btn("Принять заявку", "main"); a.addEventListener("click", () => addFriend(p, a)); acts.append(a); }
      else if (p.rel === "pending") acts.append(Object.assign(btn("Заявка отправлена"), { disabled: true }));
      else if (p.rel === "friend") acts.append(Object.assign(btn("✓ Вы друзья"), { disabled: true }));
      const pr = btn(p.rel === "me" ? "Мой профиль" : "Профиль"); pr.addEventListener("click", () => opts && opts.onProfile && opts.onProfile(p.id)); acts.append(pr);
      cd.append(acts);
      const action = p.rel === "friend" && opts?.friendAction?.(p);
      if (action) {
        action.classList.add("globe-friend-action");
        cd.append(action);
      }
      // скрыть себя с глобуса — в своей карточке («Я»)
      if (p.rel === "me" && opts && opts.onToggle) {
        const on = !!opts.visible, tb = btn(on ? "Скрыть меня с глобуса" : "Показать меня на глобусе");
        tb.style.width = "100%"; tb.style.marginTop = "8px";
        tb.addEventListener("click", async () => { tb.disabled = true; try { opts.visible = await opts.onToggle(); } finally { card(); } });
        cd.append(tb);
      }
      return;
    }
    if (selB === ICE) {
      cd.append(el("div", "gname", filt==="friends" ? "Друзья выбирают расписание" : "Выбирают расписание"));
      if (!ICE.people.some(visibleReader)) cd.append(el("p", "gmuted", "Все уже выбрали расписание."));
      const box = el("div", "gppl");
      ICE.people.filter((p) => !p.twin && visibleReader(p)).slice(0, 40).forEach((p) => { const b = btn(readerName(p)); b.prepend(stkEl("flameOff", 16)); b.addEventListener("click", () => pick(p)); box.append(b); });
      cd.append(box); return;
    }
    if (selB) {
      const o = selB;
      cd.append(el("div", "gname", o.title || o.name));
      if (!o.people.length) return;
      const box = el("div", "gppl");
      const rk = (p) => (p.rel === "friend" || p.rel === "me" ? 4 : 0) + (hasVerse(p) ? 2 : 0) + (p.fire ? 1 : 0);
      const readers = o.people.filter(visibleReader).sort((a, b) => rk(b) - rk(a));
      const appendReader = (p) => { const b = btn(p.name || "Читатель"); b.prepend(stkEl(p.fire ? "flame" : "flameOff", 16)); b.addEventListener("click", () => pick(p)); box.append(b); };
      readers.slice(0, 6).forEach(appendReader);
      if (readers.length > 6) {
        const more = btn("и ещё " + (readers.length - 6) + " ▾");
        more.type = "button"; more.setAttribute("aria-expanded", "false");
        more.style.background = "#203b65"; more.style.color = "#9dcbff"; more.style.borderColor = "#568fe3"; more.style.width = "100%";
        more.addEventListener("click", () => {
          const expanded = more.getAttribute("aria-expanded") === "true";
          if (expanded) {
            while (box.children.length > 6) box.lastElementChild.remove();
          } else {
            more.remove(); readers.slice(6).forEach(appendReader);
          }
          more.setAttribute("aria-expanded", String(!expanded));
          more.textContent = expanded ? "и ещё " + (readers.length - 6) + " ▾" : "Свернуть ▴";
          box.append(more);
        });
        box.append(more);
      }
      cd.append(box); return;
    }
    cd.hidden = true; // пока ничего не выбрано — внизу пусто
  }
  async function addFriend(p, b) {
    if (!opts || !opts.onAdd) return; b.disabled = true;
    const r = await opts.onAdd(p.id).catch(() => false);
    if (r) people.forEach((q) => { if (q.id === p.id) q.rel = r; }); card();
  }

  function verseReaders() {
    return people.filter(p => p.o && !p.twin && hasVerse(p));
  }

  function stat() {
    const s = root.querySelector(".gstat");
    if(globeMode==='localities'){
      const rows=localityRows();
      const own=CITY_BY_ID.get(localityState.ownCity);
      s.textContent=own?(localityState.ownLit===today()?"Моя местность · сегодня прочитано":"Моя местность")+(rows.length?" · местностей: "+rows.length:""):localityState.error?"Общая статистика пока недоступна":localityState.loading?"Загружаю местности…":rows.length?"Местностей, где читают сегодня: "+rows.length:"Сегодня пока нет общих отметок по местностям";
      return;
    }
    // Один читатель может стоять на двух книгах. Учитываем любую отметку за сегодня.
    const ids = new Set(), active = new Set(), day = today();
    for (const p of people) {
      if (!visibleReader(p)) continue;
      ids.add(p.id);
      if (p.o ? p.fire : p.lit === day) active.add(p.id);
    }
    const loading = !!opts.loading;
    const choosing = new Set(ICE.people.filter(visibleReader).map(p => p.id)).size;
    const hint = root.querySelector(".ghint");
    hint.textContent = "Нажмите на огонёк или книгу";
    s.replaceChildren();
    s.classList.remove("has-progress");
    function summary(icon, label, value, total) {
      const title = el("span", "gstat-label", label);
      const symbol = icon === "verse" ? el("span", "gvchip", "❞") : stkEl(icon, 22);
      symbol.setAttribute("aria-hidden", "true");
      s.append(symbol, title);
      if (value == null) return;
      const number = el("b", "gstat-value", String(value));
      if (total) {
        number.append(el("small", null, " из " + total));
        s.style.setProperty("--progress", (100 * value / total) + "%");
        s.classList.add("has-progress");
      }
      s.append(number);
    }
    if (loading) s.textContent = "Загружаю читателей…";
    else if (root.querySelector('[data-filter="me"].on')) {
      const mine = people.filter(p => p.rel === "me");
      const read = mine.filter(p => p.o ? p.fire : p.lit === day).length;
      if (mine.length > 1) summary("flame", "Мои отрывки сегодня", read, mine.length);
      else summary(read ? "flame" : "flameOff", read ? "Сегодня прочитано" : "Сегодня пока без отметки");
    } else if (filt === "verse") {
      const list = verseReaders();
      const position = list.findIndex(p => p.id === sel?.id);
      if (!list.length) summary("verse", "Сегодня стихов пока нет");
      else if (list.length > 1 && position >= 0) summary("verse", "Стихи за сегодня", position + 1, list.length);
      else summary("verse", "Стихи за сегодня", list.length);
      hint.textContent = !list.length ? "Отметьте стих после чтения" : list.length > 1 ? "Нажмите «Стихи» ещё раз, чтобы листать" : "";
    } else if (root.querySelector(".gisl.on")) {
      summary("globe", "Пока без расписания", choosing, ids.size);
    } else if (!ids.size) {
      summary("globe", filt === "friends" ? "На глобусе пока нет друзей" : "На глобусе пока нет читателей");
    } else {
      summary("flame", filt === "friends" ? "Друзья с огоньком" : "Читали сегодня", active.size, ids.size);
    }
    hint.hidden = loading || !hint.textContent;
    const ic = root.querySelector(".gisl");
    ic.hidden = loading || !choosing;
    ic.lastChild.textContent = "Выбирают · " + choosing;
    ic.setAttribute("aria-label", "Выбирают расписание · " + choosing);
  }

  /* ---------- открыть / закрыть ---------- */
  function close() {
    if (!root) return;
    const onClose = opts && opts.onClose;
    cancelAnimationFrame(raf); raf = 0; if (ro) { ro.disconnect(); ro = null; }
    window.removeEventListener("resize", size); document.removeEventListener("keydown", esc);
    if(publicCityUnsub){publicCityUnsub();publicCityUnsub=null;}
    root.remove(); root = cv = ctx = null; sel = selB = null;
    if (typeof onClose === "function") { try { onClose(); } catch (e) { console.warn(e); } }
  }
  function esc(e) { if (e.key === "Escape" && !document.querySelector(".fmodal")) close(); }

  function open(o) {
    addCss(); build(); close();
    opts = o || {}; people = expand(opts.people); filt = "all"; newIdx = -1;
    globeMode="readers"; localityState={loading:true}; selectedCity=null; localityHits=[]; savedReaderView=null;
    root = el("div", "gmodal reader-globe"); root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "Глобус читателей");
    const topb = el("div", "gtop"); topb.append(el("h2", null, "Глобус"));

    const chips = el("div", "gchips");
    function selectChip(button,value){
      filt=value;
      root.querySelectorAll(".gchip").forEach(chip=>{
        chip.classList.toggle("on",chip===button);
        chip.setAttribute("aria-pressed",String(chip===button));
      });
    }
    [["all", "Все", "globe"], ["friends", "Друзья", "friends"], ["fire", "Пламенеют", "flame"], ["verse", "Стихи", ""], ["me", "Я", "pin"]].forEach(([f, txt, ic]) => {
      const c = el("button", "gchip" + (f === "all" ? " on" : "")); c.type = "button"; c.dataset.filter=f;c.setAttribute("aria-pressed",String(f==="all"));
      const icon=ic==="friends"?document.querySelector("#navIcons").content.querySelector('[data-icon="friends"]').cloneNode(true):null;
      if(icon){icon.setAttribute("width","20");icon.setAttribute("height","20")}
      c.append(icon || (ic ? stkEl(ic, 20) : el("span", "gvchip", "❞")), el("span", null, txt));
      if (f === "verse") c.title = "Стихи за сегодня. Нажмите ещё раз, чтобы перейти к следующему.";
      if (f === "new") c.title = "Те, кто не у вас в друзьях. Нажимайте ещё — покажет следующего";
      c.addEventListener("click", () => {
        if (f === "me") { const m = people.find((p) => p.rel === "me"); if (m) { selectChip(c,"all"); pick(m, 2.5); } return; }
        selectChip(c,f);
        if (f === "new") nextNew();
        else if (f === "verse") nextVerse();
        else { sel = selB = null; card(); goTo(yaw, pitch, 1, 1100); }
      });
      chips.append(c);
    });
    const ic = el("button", "gchip gisl"); ic.type = "button"; ic.hidden = true; ic.append(el("span", null, "🏝"), el("span", null, "Выбирают"));
    ic.addEventListener("click", () => { selectChip(ic,filt==="friends"?"friends":"all"); pickB(ICE, 5); });
    topb.append(ic); // «Выбирают» в строке заголовка глобуса, а не среди фильтров
    const stage = el("div", "gstage"); cv = document.createElement("canvas"); stage.append(cv);
    const zm = el("div", "gzoom"), zi = el("button", null, "+"), zo = el("button", null, "−");
    zi.type = zo.type = "button"; zi.setAttribute("aria-label", "Приблизить"); zo.setAttribute("aria-label", "Отдалить");
    zi.addEventListener("click", () => { goTo(yaw, pitch, zoom * 1.5, 450); }); zo.addEventListener("click", () => { goTo(yaw, pitch, zoom / 1.5, 450); });
    const stats = el("div", "gstat");
    stats.setAttribute("role", "status");
    zm.append(zi, zo); stage.append(zm, el("div", "ghint"));
    root.append(topb, chips, stats, stage, el("div", "gcard"));
    document.body.append(root);
    globeFont = appFontFamily();
    ctx = cv.getContext("2d");
    // без увеличения страницы двойным нажатием (iPhone) и щипком
    let lastTouch = 0;
    root.addEventListener("touchend", (e) => { const n = Date.now(); if (n - lastTouch < 350) { e.preventDefault(); const b = e.target.closest && e.target.closest("button"); if (b && !b.disabled) b.click(); } lastTouch = n; }, { passive: false });
    root.addEventListener("dblclick", (e) => e.preventDefault());
    root.addEventListener("gesturestart", (e) => e.preventDefault());

    // «Стихи»: по очереди читатели, отметившие стих сегодня.
    let verseIdx = -1;
    function nextVerse() {
      const list = verseReaders();
      if (!list.length) { sel = selB = null; card(); return; }
      verseIdx = (verseIdx + 1) % list.length; pick(list[verseIdx], 2.2);
    }
    // «Найти новых»: по очереди те, кто не в друзьях; сначала те, у кого ещё нет друзей
    function nextNew() {
      const list = people.filter((p) => p.o && !p.twin && (p.rel === "" || p.rel === "req")).sort((a, b) => ((a.fc || 0) > 0) - ((b.fc || 0) > 0));
      if (!list.length) { const cd = root.querySelector(".gcard"); cd.textContent = ""; cd.hidden = false; cd.append(el("p", "gmuted", "Сейчас на глобусе нет новых людей. Загляните позже.")); return; }
      newIdx = (newIdx + 1) % list.length; pick(list[newIdx]);
    }

    placePeople();
    const me = people.find((p) => p.rel === "me" && p.o), start = me || { lat: 0.5, lon: books[39].lon };
    yaw = -start.lon + 0.6; pitch = start.lat - 0.2; ty = -start.lon + 0.3; tp = start.lat - 0.3; zoom = tz = 1; vx = vy = 0; fly = false; anim = null; OS = 0;
    bindCanvas(); size();
    if (window.ResizeObserver) { ro = new ResizeObserver(size); ro.observe(stage); } else window.addEventListener("resize", size);
    document.addEventListener("keydown", esc);
    card();
    raf = requestAnimationFrame(frame);
  }

  // человек, читающий оба завета, стоит на обеих книгах — на каждой свой огонёк
  function expand(list) {
    const out = [];
    (list || []).forEach((p) => {
      const sp = Array.isArray(p.spots) && p.spots.length ? p.spots.filter((x) => x && typeof x.b === "number" && x.b >= 0 && x.b < 66) : null;
      if (!sp || !sp.length) { out.push(p); return; }
      sp.forEach((x, i) => out.push(Object.assign({}, p, { b: x.b, spotLit: !!x.l, twin: i > 0 })));
    });
    return out;
  }
  function setPeople(list) {
    if (!root) return;
    const keep = sel && sel.id; if (opts) opts.loading = false;
    people = expand(list); placePeople();
    sel = keep ? people.find((p) => p.id === keep) || null : null;
    card();
  }
  // Only a city name is shown in a friend's profile. Ignore late lookups after a change or close.
  function createFriendLocalityLabel(){
    addCss();
    const label=el("div","friend-locality");label.hidden=true;
    let revision=0;
    async function update(id){
      const token=++revision;label.hidden=true;label.textContent="";
      const city=await resolveCity(id);
      if(token!==revision||!label.isConnected)return;
      const name=city?placeLabel(city):"";
      label.textContent=name;label.hidden=!name;
    }
    function dispose(){revision++;label.hidden=true;label.textContent="";}
    return {element:label,update,dispose};
  }
  function createLocalityEditor(config){
    addCss();
    const host=el("section","locality-profile"), choose=el("button","locality-profile-button"), edit=el("div","glocaledit");
    choose.type="button";edit.hidden=true;
    const label=el("span","locality-profile-title","Выбрать местность");
    choose.append(label);
    choose.setAttribute("aria-label","Выбрать местность");
    choose.setAttribute("aria-expanded","false");
    host.append(choose,edit);
    const getState=()=>config.getState()||{};
    const query=el("input","gcityinput"),results=el("div","gcityresults"),notice=el("p","gnotice"),status=el("p","gnotice");
    query.type="search";query.placeholder="Введите город";query.maxLength=100;query.autocomplete="off";query.setAttribute("aria-label","Выберите населённый пункт");
    results.setAttribute("aria-label","Подсказки населённых пунктов");notice.setAttribute("aria-live","polite");status.setAttribute("aria-live","polite");
    const save=el("button","btn btn-xp gcitysave","Сохранить"),hint=el("p","gcityhint","После сохранения город будет виден друзьям в вашем профиле. Чтобы скрыть его, очистите поле и сохраните.");
    save.type="button";save.disabled=true;
    const externalSave=!!config.externalSave;
    edit.append(query,results,notice,hint);
    if(!externalSave) edit.append(save);
    edit.append(status);
    const popular=LOCALITIES.slice().sort((a,b)=>a.name.localeCompare(b.name,"ru"));
    let searchRev=0,searchTimer=null,toolRev=0,saving=false,editing=false,dirty=false,currentSuggestions=[],pendingCity=null;
    function invalidateSearch(){searchRev++;clearTimeout(searchTimer);searchTimer=null;}
    const subtitle=suggestionArea;
    const rankPlaces=rankLocalitySuggestions;
    function localMatches(term){const q=searchNames(searchParts(term).name).map(localityName).filter(Boolean);return q.length?popular.filter(c=>[c.name,...(c.aliases||[])].some(n=>q.some(s=>localityName(n).includes(s)))):[];}
    function showResults(cities){
      currentSuggestions=cities;results.replaceChildren();
      for(const c of cities){
        const row=btn("","gcityrow");row.append(el("span",null,placeLabel(c)));
        const sub=subtitle(c);if(sub)row.append(el("small",null,sub));
        row.addEventListener("click",()=>selectCity(c));results.append(row);
      }
    }
    async function searchPlaces(term,rev){
      if(rev!==searchRev||!edit.isConnected||edit.hidden)return;
      const local=localMatches(term),{name}=searchParts(term);
      if(name.length<2)return;
      try{
        const isCurrent=()=>rev===searchRev&&edit.isConnected&&!edit.hidden;
        const collected=[...local];
        const request=async(countryCode,searchName=name)=>{
          const params={name:searchName,count:100,language:"ru"};
          if(countryCode)params.countryCode=countryCode;
          try{
            const response=await geoFetch("search",params);
            if(!isCurrent())return false;
            collected.push(...(response.results||[]).map(normalizePlace).filter(Boolean));
            showResults(rankPlaces(collected,term));notice.textContent=collected.length?"":"Ищем…";return true;
          }catch(e){return false;}
        };
        // Query the main readership's countries separately: global population ranking
        // alone can omit smaller towns and villages.
        const variants=searchNames(name).filter(n=>localityName(n)!==localityName(name));
        const outcomes=await Promise.all([request("RU"),request("UA"),request("KZ"),request("BY"),request(""),...variants.map(n=>request("",n))]);
        if(!isCurrent())return;
        if(!collected.some(c=>searchNames(name).map(localityName).includes(localityName(c.name)))||(searchParts(term).region&&!collected.some(c=>areaMatches(c,searchParts(term).region)))){
          const extra=await Promise.all(["KG","UZ","MD","AM","GE","AZ","TJ","TM"].map(request));outcomes.push(...extra);
        }
        if(!isCurrent())return;
        showResults(rankPlaces(collected,term));const area=searchParts(term).region;notice.textContent=collected.length?(area&&!collected.some(c=>areaMatches(c,area))?"В указанной области совпадений нет. Проверьте название.":""):outcomes.some(Boolean)?"Не найдено. Проверьте название.":"Поиск недоступен. Попробуйте ещё раз.";
      }catch(e){if(rev===searchRev&&edit.isConnected&&!edit.hidden){showResults(rankPlaces(local,term));notice.textContent=local.length?"":"Поиск недоступен. Попробуйте ещё раз."}}
    }
    function scheduleSearch(){
      invalidateSearch();editing=true;dirty=true;pendingCity=null;updateSave();status.textContent="";
      const term=query.value.trim(),rev=searchRev,{name}=searchParts(term);
      showResults(rankPlaces(localMatches(term),term));
      notice.textContent=name.length>=2?"Ищем…":"";
      if(name.length>=2)searchTimer=setTimeout(()=>searchPlaces(term,rev),350);
    }
    query.addEventListener("input",scheduleSearch);
    query.addEventListener("keydown",e=>{
      if(e.key==="Enter"){e.preventDefault();if(currentSuggestions.length===1)selectCity(currentSuggestions[0]);else {clearTimeout(searchTimer);searchPlaces(query.value.trim(),searchRev);}}
    });
    function canSave(){return !!pendingCity||(editing&&!query.value.trim()&&!!getState().ownCity);}
    function updateSave(){save.disabled=saving||!canSave();}
    function updateStatus(){
      status.textContent=editing?"":getState().draft?"Город сохранён только на этом устройстве.":getState().settingsError?"Не удалось загрузить город.":"";
    }
    const syncTools=async()=>{
      const rev=++toolRev,id=getState().ownCity;
      choose.disabled=saving;updateStatus();
      const city=await resolveCity(id);
      if(rev!==toolRev||!choose.isConnected)return;
      label.textContent=city?placeLabel(city):"Выбрать местность";
      choose.setAttribute("aria-label",city?"Изменить местность: "+placeLabel(city):"Выбрать местность");
      if(!editing&&!saving&&!edit.hidden){
        pendingCity=city;query.value=city?placeLabel(city):"";updateSave();
      }
    };
    function closeEditor(){
      edit.hidden=true;choose.setAttribute("aria-expanded","false");invalidateSearch();editing=false;dirty=false;pendingCity=null;
      showResults([]);notice.textContent="";query.blur();syncTools();
    }
    function toggleEditor(){
      if(saving)return;
      if(!edit.hidden){closeEditor();return;}
      edit.hidden=false;choose.setAttribute("aria-expanded","true");invalidateSearch();editing=false;dirty=false;showResults([]);notice.textContent="";
      const existingCity=CITY_BY_ID.get(getState().ownCity);pendingCity=existingCity||null;query.value=existingCity?placeLabel(existingCity):"";
      updateSave();
      syncTools();query.focus();query.select();
    }
    choose.addEventListener("click",toggleEditor);
    async function submit(id){
      if(saving||!config.onSave)return false;
      invalidateSearch();showResults([]);saving=true;choose.disabled=query.disabled=save.disabled=true;save.textContent="Сохраняем…";
      try{return !!await config.onSave(id,!!id);}
      catch(e){console.warn("Locality save",e);return false;}
      finally{saving=false;choose.disabled=query.disabled=false;updateSave();save.textContent="Сохранить";}
    }
    function selectCity(city){
      if(saving)return;
      invalidateSearch();showResults([]);editing=true;dirty=true;pendingCity=city;query.value=placeLabel(city);query.blur();
      notice.textContent="";status.textContent="";updateSave();
    }
    save.addEventListener("click",async()=>{
      if(saving||!canSave())return;
      notice.textContent="";status.textContent="";
      if(await submit(pendingCity?.id||""))closeEditor();
      else notice.textContent="Не удалось сохранить. Попробуйте снова.";
    });
    host.addEventListener("localitysettings",syncTools);
    host.openLocalityEditor=()=>{if(edit.hidden)toggleEditor();};
    host.closeLocalityEditor=()=>{if(!edit.hidden)closeEditor();};
    host.localityChangeState=()=>{
      if(!dirty)return "none";
      if(canSave())return "valid";
      if(!query.value.trim()&&!getState().ownCity)return "none";
      return "invalid";
    };
    host.commitLocality=async()=>{
      if(saving)return false;
      if(!dirty)return true;
      if(!canSave()){
        if(!query.value.trim()&&!getState().ownCity)return true;
        notice.textContent="Выберите населённый пункт из списка или очистите поле.";
        query.focus();
        return false;
      }
      notice.textContent="";status.textContent="";
      const ok=await submit(pendingCity?.id||"");
      if(ok)closeEditor();
      else notice.textContent="Не удалось сохранить. Попробуйте снова.";
      return ok;
    };
    return host;
  }
  function setLocalities(state) {
    if(!root)return;
    const previous=localityState.ownCity;localityState=state||{};
    if(globeMode==='localities'){
      stat();if(selectedCity)card();
      if(localityState.ownCity&&previous!==localityState.ownCity)focusOwnLocality();
    }
  }
  function setVisible(v) { if (opts) { opts.visible = !!v; if (root && sel && sel.rel === "me") card(); } }

  // стили кнопки на вкладке «Друзья» нужны сразу, а не только после первого открытия глобуса
  if (document.head) addCss(); else document.addEventListener("DOMContentLoaded", addCss);


  /* ---------- личная история чтения на том же глобусе книг ---------- */
  const routePosition = (a, b, t) => nrm(a.map((v, i) => v + (b[i] - v) * t));
  const dateValue = date => Date.parse(date + "T00:00:00Z");

  function mountReading(host, history, reading, onSelect) {
    build();
    if (!host) return () => {};
    const trails = [[], []];
    for (const item of reading) {
      const n = bookIndex(item.id);
      if (n < 0) continue;
      const trail = trails[n < 39 ? 0 : 1];
      trail.push({ n, date: dateValue(item.date), v: books[n].c });
    }
    const entries = history.flatMap(item => {
      if (!item.date) return [];
      if (item.kind === "bible") {
        const n = bookIndex(item.id);
        return n < 0 ? [] : [{ ...item, v: books[n].c }];
      }
      const date = dateValue(item.date);
      let closest = null;
      for (const trail of trails) {
        if (!trail.length) continue;
        const index = trail.findIndex(point => point.date > date);
        const before = index === 0 ? null : trail[index < 0 ? trail.length - 1 : index - 1];
        const after = index < 0 ? null : trail[index];
        const distance = Math.min(before ? date - before.date : Infinity, after ? after.date - date : Infinity);
        if (!closest || distance < closest.distance ||
            (distance === closest.distance && before && (!closest.before || before.date > closest.before.date))) {
          closest = { before, after, distance };
        }
      }
      if (!closest) return [];
      const { before, after } = closest;
      const v = before && after
        ? routePosition(before.v, after.v, (date - before.date) / (after.date - before.date))
        : (before || after).v;
      return [{ ...item, v }];
    });
    const stage = el("div", "reading-globe-stage");
    const detail = host.nextElementSibling;
    const hasDetail = detail?.classList.contains("reading-book-detail");
    let selected = null;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-label", "Карта маршрута чтения");
    canvas.setAttribute("role", "img");
    canvas.tabIndex = 0;
    stage.append(canvas);
    const controls = el("div", "reading-globe-controls");
    const control = (t, label, fn) => {
      const b = el("button", "", t); b.type = "button"; b.setAttribute("aria-label", label);
      b.addEventListener("click", fn); controls.append(b); return b;
    };
    const last = entries[entries.length - 1];
    const latestReading = trails.map(trail => trail.at(-1)).filter(Boolean)
      .sort((a, b) => b.date - a.date)[0];
    const focus = last?.v || latestReading?.v || books[0].c;
    let yaw = -Math.atan2(focus[0], focus[2]), pitch = Math.asin(focus[1]);
    const initialYaw = yaw, initialPitch = pitch;
    let zoom = 1, sizeW = 0, sizeH = 0, dpr = 1, alive = true;
    const maxZoom = 5, hit = [], landHits = [];
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const wrap = angle => ((angle + Math.PI) % TAU + TAU) % TAU - Math.PI;
    const routeFont = appFontFamily();
    const canvasContext = canvas.getContext("2d");
    if (!canvasContext) return () => {};
    const draw = () => {
      if (!alive || !host.isConnected) return;
      const ctx = canvasContext, W = sizeW || 360, H = sizeH || 360;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,W,H);
      landHits.length = 0;
      const scale = W / 2.6 * zoom, cx = W / 2, cy = H / 2;
      const project = v => [
        cx + wrap(Math.atan2(v[0],v[2]) + yaw) * scale,
        cy - (Math.asin(clamp(v[1],-1,1)) - pitch) * scale
      ];
      const worldWidth = TAU * scale;
      const addPath = (path, points, closed=false) => {
        const projected = points.map(project);
        for (let i=1;i<projected.length;i++) {
          const last=projected[i-1][0];
          projected[i][0]-=Math.round((projected[i][0]-last)/worldWidth)*worldWidth;
        }
        for (const offset of [-worldWidth,0,worldWidth]) {
          projected.forEach(([x,y],i)=>i?path.lineTo(x+offset,y):path.moveTo(x+offset,y));
          if(closed)path.closePath();
        }
      };
      const water=ctx.createRadialGradient(W*.42,H*.42,0,cx,cy,Math.max(W,H)*.8);
      water.addColorStop(0,"#2d6fbd");water.addColorStop(.62,"#16417e");water.addColorStop(1,"#0b2047");
      ctx.fillStyle=water;ctx.fillRect(0,0,W,H);
      ctx.lineJoin="round";
      CONT.forEach(cont => {
        const land=new Path2D();
        cont.vs.forEach(vs=>addPath(land,vs,true));
        // В плоской проекции у Бытия и Матфея остаются незакрашенные
        // северные участки. Подложка только для этих двух материков:
        // остальные области книг рисуются поверх неё прежними цветами.
        const fallbackBook = cont.a === 0 || cont.a === 39 ? cont.bk[0] : null;
        if (fallbackBook) {
          const light=.78+.22*Math.max(0,dot(fallbackBook.c,L));
          ctx.fillStyle=selected?.kind==="bible" && selected.v===fallbackBook.c
            ? "#ffd276" : "rgb("+fallbackBook.col.map(v=>Math.round(v*light)).join(",")+")";
          ctx.fill(land);
          landHits.push({book:fallbackBook,area:land,coast:land});
        }
        ctx.save();ctx.clip(land);
        cont.bk.forEach(book=>{
          if(!book.poly.length)return;
          const landBook=new Path2D();
          addPath(landBook,book.poly,true);
          landHits.push({book, area:landBook, coast:land});
          const light=.78+.22*Math.max(0,dot(book.c,L));
          ctx.fillStyle="rgb("+book.col.map(v=>Math.round(v*light)).join(",")+")";
          const chosen = selected?.kind === "bible" && selected.v === book.c;
          if (chosen) ctx.fillStyle = "#ffd276";
          ctx.fill(landBook);
          ctx.lineWidth = chosen ? 2 : .8;
          ctx.strokeStyle = chosen ? "#fff3c5" : "rgba(46,36,21,.55)";
          ctx.stroke(landBook);
        });
        ctx.restore();
        ctx.lineWidth=1.25;ctx.strokeStyle="rgba(254,234,190,.65)";
        ctx.stroke(land);
      });
      // Пройденный путь рисуется поверх участков карты.
      hit.length=0;
      trails.forEach((trail, testament) => {
        ctx.save();
        ctx.strokeStyle = testament === 0 ? "#ffda8b" : "#a4edff";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        const line = new Path2D();
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1], b = trail[i];
          if (a.n === b.n) continue;
          addPath(line, Array.from({length: 25}, (_,k) => routePosition(a.v,b.v,k/24)));
        }
        ctx.shadowColor = ctx.strokeStyle;ctx.shadowBlur = 7;
        ctx.stroke(line);
        ctx.restore();
      });
      const occupied = [[W - 48, 5, W, 138]];
      const markers = [...entries].sort((a, b) => Number(b.kind === "bible") - Number(a.kind === "bible"));
      markers.forEach(e=>{
        const [x,y]=project(e.v);
        if(x<0||x>W||y<0||y>H)return;
        const color=e.kind==="bible"?"#ffca65":"#cfb4ff";
        const radius=e===selected?6:4;
        ctx.save();ctx.shadowColor=color;ctx.shadowBlur=10;
        ctx.fillStyle=color;ctx.strokeStyle="#fff4d9";ctx.lineWidth=1.5;
        ctx.beginPath();ctx.arc(x,y,radius,0,TAU);ctx.fill();ctx.stroke();ctx.restore();
        occupied.push([x-8,y-8,x+8,y+8]);
        hit.push({x,y,e});
      });

      // Подписи подбирают свободное место вокруг отметок.
      if(zoom >= .65){
        const markedBooks = new Set(entries.filter(e=>e.kind==="bible").map(e=>e.v));
        const visibleBooks = books.map(b => ({b,p:project(b.c)}))
          .sort((a,b)=>Number(markedBooks.has(b.b.c))-Number(markedBooks.has(a.b.c))||b.b.cells.length-a.b.cells.length);
        const font=zoom>2?14:12;
        ctx.font="700 "+font+"px " + routeFont;
        ctx.textAlign="center";ctx.textBaseline="alphabetic";
        ctx.lineJoin="round";ctx.lineWidth=2.3;
        ctx.strokeStyle="rgba(4,10,27,.8)";ctx.fillStyle="#f3f6ff";
        for(const {b,p} of visibleBooks){
          const [x,y]=p;
          const width=ctx.measureText(b.name).width+6,half=width/2;
          if(x<0||x>W||y<0||y>H||width>W-8)continue;
          const centered=clamp(x,half+4,W-half-4);
          const positions=[[centered,y],[centered,y+font+9],[centered,y-24],
            [x+half+12,y],[x-half-12,y]];
          for(const [tx,ty] of positions){
            const box=[tx-half,ty-font-2,tx+half,ty+4];
            const [left,top,right,bottom]=box;
            if(left<2||top<2||right>W-2||bottom>H-2||
              occupied.some(q=>left<q[2]&&right>q[0]&&top<q[3]&&bottom>q[1]))continue;
            occupied.push(box);
            ctx.strokeText(b.name,tx,ty);ctx.fillText(b.name,tx,ty);
            break;
          }
        }
      }
    };
    const resize=()=>{
      if(!alive||!host.isConnected)return;
      sizeW=stage.clientWidth;
      sizeH=stage.clientHeight;
      if(!sizeW||!sizeH)return;
      const width=Math.round(sizeW*Math.min(2,window.devicePixelRatio||1));
      const height=Math.round(sizeH*Math.min(2,window.devicePixelRatio||1));
      if(canvas.width===width&&canvas.height===height&&canvas.style.width===sizeW+"px"&&canvas.style.height===sizeH+"px")return;
      dpr=Math.min(2,window.devicePixelRatio||1);
      canvas.width=Math.round(sizeW*dpr);canvas.height=Math.round(sizeH*dpr);
      canvas.style.width=sizeW+"px";canvas.style.height=sizeH+"px";
      draw();
    };
    const zoomTo=v=>{zoom=clamp(v,.43,maxZoom);draw()};
    control("+","Приблизить маршрут",()=>zoomTo(zoom*1.4));
    control("−","Отдалить маршрут",()=>zoomTo(zoom/1.4));
    control("⌖","Вернуть к последней книге",()=>{
      yaw=initialYaw;pitch=initialPitch;zoom=1;draw();
    });
    stage.append(controls);
    const pointers=new Map();
    let lastMove=0,initialPinch=0,initialZoom=1;
    const dist=()=>{const p=[...pointers.values()];return p.length<2?0:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)};
    canvas.addEventListener("pointerdown",ev=>{
      if(ev.pointerType==="mouse"&&ev.button!==0)return;
      pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
      lastMove=0;
      if(pointers.size===2){initialPinch=dist();initialZoom=zoom;}
      try{canvas.setPointerCapture(ev.pointerId)}catch(e){}
    });
    canvas.addEventListener("pointermove",ev=>{
      const p=pointers.get(ev.pointerId);if(!p)return;
      const dx=ev.clientX-p.x,dy=ev.clientY-p.y;
      pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
      lastMove+=Math.abs(dx)+Math.abs(dy);
      if(pointers.size>=2&&initialPinch>1){zoom=clamp(initialZoom*dist()/initialPinch,.43,maxZoom);}
      else if(pointers.size===1){const pixelsPerRadian=sizeW/2.6*zoom;yaw=wrap(yaw+dx/pixelsPerRadian);pitch=clamp(pitch+dy/pixelsPerRadian,-Math.PI/2,Math.PI/2);}
      draw();
    });
    const end=ev=>{
      const p=pointers.get(ev.pointerId);
      pointers.delete(ev.pointerId);
      if(pointers.size===1){initialPinch=0;lastMove=20}
      if(!p||lastMove>=8||pointers.size)return;
      const rect=canvas.getBoundingClientRect();
      const x=(ev.clientX-rect.left)*(sizeW/(rect.width||1));
      const y=(ev.clientY-rect.top)*(sizeH/(rect.height||1));
      const closestMarker = radius => hit.filter(q=>Math.hypot(q.x-x,q.y-y)<radius)
        .sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
      const marker = closestMarker(8);
      const land = marker ? null : landHits.findLast(({area,coast}) =>
        canvasContext.isPointInPath(area,x*dpr,y*dpr) &&
        canvasContext.isPointInPath(coast,x*dpr,y*dpr));
      const target = marker || (land ? null : closestMarker(27));
      const picked = land
        ? entries.find(e=>e.kind==="bible" && e.v===land.book.c)
        : target?.e;
      if(picked&&typeof onSelect==="function") {
        const nearby = land ? [picked] : hit.filter(q => Math.hypot(q.x-target.x,q.y-target.y)<8)
          .map(q => q.e).sort((a,b) => b.date.localeCompare(a.date));
        selected = picked;
        onSelect(nearby);
        draw();
      } else if (selected) {
        selected = null;
        if (hasDetail) detail.hidden = true;
        draw();
      }
    };
    canvas.addEventListener("pointerup",end);
    canvas.addEventListener("pointercancel",ev=>pointers.delete(ev.pointerId));
    canvas.addEventListener("wheel",ev=>{ev.preventDefault();zoomTo(zoom*(ev.deltaY<0?1.15:.87));},{passive:false});
    canvas.addEventListener("keydown",ev=>{
      if(ev.key==="ArrowLeft"){yaw-=.15;draw();ev.preventDefault()}
      else if(ev.key==="ArrowRight"){yaw+=.15;draw();ev.preventDefault()}
      else if(ev.key==="ArrowUp"){pitch=clamp(pitch-.15,-1.4,1.4);draw();ev.preventDefault()}
      else if(ev.key==="ArrowDown"){pitch=clamp(pitch+.15,-1.4,1.4);draw();ev.preventDefault()}
    });
    host.append(stage);
    const observer=window.ResizeObserver?new ResizeObserver(resize):null;
    if(observer)observer.observe(stage);else window.addEventListener("resize",resize);
    requestAnimationFrame(resize);
    // Static route maps also need a redraw once the shared webfont loads.
    document.fonts?.addEventListener("loadingdone",draw);
    return ()=>{
      document.fonts?.removeEventListener("loadingdone",draw);
      alive=false;if(observer)observer.disconnect();else window.removeEventListener("resize",resize);
      stage.remove();
    };
  }

  window.OgonekGlobe = { open, close, setPeople, setVisible, setLocalities, hasLocality: validCityId, resolveLocality: resolveCity, createLocalityEditor, createFriendLocalityLabel, bookIndex, schedulePosition, mountReading, isOpen: () => !!root };
})();
