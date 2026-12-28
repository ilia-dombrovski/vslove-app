const SystemDate = Date;
window.testDay = 28;
window.Date = class extends SystemDate {
  constructor(...args) {
    super(...(args.length ? args : [new SystemDate(2026, 8, window.testDay, 12).getTime()]));
  }

  static now() {
    return new Date().getTime();
  }
};

if (!new URLSearchParams(location.search).has("restore")) {
  localStorage.setItem("ogonek-onb", "1");
  // Seed the normal browser suite with a recoverable gap before the app starts.
  const recovering=location.search==="";
  const hist=recovering?["2026-09-26","2026-09-27","2026-09-28"]:[];
  const track=recovering?{read:[0],log:[{p:0,d:"2026-09-28"}]}:{read:[],log:[]};
  if(recovering)window.testDay=30;
  localStorage.setItem("ogonek-rv-year1", JSON.stringify({ v: 3, planChosen: true, hist,nt:track,ot:track }));
}
