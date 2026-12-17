const SystemDate = Date;
window.testDay = 28;
window.Date = class extends SystemDate {
  constructor(...args) {
    super(...(args.length ? args : [new SystemDate(2026, 8, window.testDay, window.testHour?.() ?? 12).getTime()]));
  }

  static now() {
    return new Date().getTime();
  }
};

if (!new URLSearchParams(location.search).has("restore")) {
  localStorage.setItem("ogonek-onb", "1");
  // Seed the normal browser suite with a recoverable gap before the app starts.
  const hist=location.search==="?home=book"?["2026-09-24","2026-09-25","2026-09-26"]:[];
  localStorage.setItem("ogonek-rv-year1", JSON.stringify({ v: 3, planChosen: true, hist }));
}
