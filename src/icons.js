window.OgonekIcons = (function(){
/* icons */
/* ---------- Иконки в стиле огонька: плоские, двухцветные, с мягкой тенью снизу ---------- */
const ICO={
 phone:'<svg viewBox="0 0 24 24"><path fill="currentColor" d="M5 2h3l2 6-3 2q2 5 7 7l2-3 6 2v3q0 3-4 3C10 22 2 14 2 6q0-4 3-4"/></svg>',
 stats:'<svg viewBox="0 0 32 32"><rect x="2" y="16" width="8" height="14" rx="3" fill="#58b8ef"/><rect x="12" y="3" width="8" height="27" rx="3" fill="#f3b551"/><rect x="22" y="10" width="8" height="20" rx="3" fill="#38b89f"/></svg>',
 mode:'<svg viewBox="0 0 32 32"><path d="M3 9h26M3 23h26" stroke="#408ac6" stroke-width="5" stroke-linecap="round"/><circle cx="10" cy="9" r="6" fill="#f3b551"/><circle cx="22" cy="23" r="6" fill="#59c6ad"/></svg>',
 moon:'<svg viewBox="0 0 32 32"><path fill="#438cca" d="M18 2a14 14 0 1 0 12 17A12 12 0 0 1 18 2"/><path fill="#ffbe47" d="m25 1 2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></svg>',
 privacy:'<svg viewBox="0 0 32 32"><path fill="#368acc" d="M16 1 3 6v8q0 11 13 17 13-6 13-17V6z"/><path fill="#54bcbd" d="M16 1v30q13-6 13-17V6z"/><path d="m10 15 4 4 8-8" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 readerClassic:'<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 15C24 9 13 9 5 13v38c9-4 19-4 27 2 8-6 18-6 27-2V13c-8-4-19-4-27 2Z" fill="#94643f"/><path d="M32 15C24 9 15 9 9 12v34c8-3 15-2 23 3V15Z" fill="#fff3d9"/><path d="M32 15c8-6 17-6 23-3v34c-8-3-15-2-23 3V15Z" fill="#e8d8b7"/><path d="M32 16v33M15 22h11m-11 7h11m-11 7h8m15-14h11m-11 7h11m-11 7h8" stroke="#ad9374" stroke-width="2.3" stroke-linecap="round" fill="none"/><path d="M44 11h6v15l-3-3-3 3Z" fill="#c68e2b"/></svg>',
 user:'<svg viewBox="0 0 64 64"><circle cx="32" cy="21" r="12" fill="#f3b551"/><path fill="#ef9936" d="M9 58c0-13 10-23 23-23s23 10 23 23z"/><path d="M26 16a8 8 0 0 1 9-4" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".45"/></svg>',
 bell:'<svg viewBox="0 0 64 64"><rect x="29" y="3" width="6" height="8" rx="3" fill="#d99634"/><path fill="#ffc53d" d="M32 8c-11 0-19 9-19 20v12l-6 8h50l-6-8V28c0-11-8-20-19-20z"/><path fill="#d99634" d="M7 48h50v3a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z"/><circle cx="32" cy="57" r="5" fill="#ef9936"/><path d="M21 28a11 11 0 0 1 7-11" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none" opacity=".5"/></svg>',
 exit:'<svg viewBox="0 0 64 64"><rect x="9" y="6" width="30" height="52" rx="4" fill="#4395cf"/><path fill="#246daa" d="M9 10l18 6v44l-14-2a4 4 0 0 1-4-4z"/><circle cx="22" cy="35" r="2.5" fill="#ffc53d"/><path d="M35 32h21m-8-8 8 8-8 8" stroke="#e5484d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
 globe:'<svg viewBox="0 0 64 64"><defs><clipPath id="gpc"><circle cx="32" cy="34" r="22"/></clipPath></defs><circle cx="32" cy="34" r="22" fill="#2f6fd6"/><g clip-path="url(#gpc)"><path fill="#cdb174" d="M10 22c6-5 14-4 16 1 1 4-3 6-1 10 2 3 6 4 5 9-1 4-6 4-8 9-3-5-9-6-11-12-2-6 3-8 1-12z"/><path fill="#5db078" d="M36 16c7-1 14 3 18 9-3 2-6 0-8 2-2 3 1 7-2 9-3 2-6-1-8 1-2 3 0 7-3 8-2-4-5-6-4-11 0-5 5-6 4-10-1-3-3-5 3-8z"/><path fill="#5db078" d="M42 44c4-2 8 0 9 3-2 4-6 6-10 6 0-3-2-6 1-9z"/></g><path fill="#fff" opacity=".18" d="M32 12a22 22 0 0 0-19 11c6-5 15-7 24-5 4 1 8 3 11 6A22 22 0 0 0 32 12z"/><g transform="translate(16 30) scale(.16)"><path fill="#ef9936" d="M33 2c3 15 19 24 19 46a20 20 0 0 1-40 0c0-11 6-17 10-21 0 8 4 13 9 13-3-13-1-26 2-38z"/><path fill="#ffc53d" d="M32 40c4 8 10 11 10 21a10 10 0 0 1-20 0c0-6 3-9 6-12 0 4 2 7 5 7-2-5-2-11-1-16z"/></g><g transform="translate(40 18) scale(.16)"><path fill="#ef9936" d="M33 2c3 15 19 24 19 46a20 20 0 0 1-40 0c0-11 6-17 10-21 0 8 4 13 9 13-3-13-1-26 2-38z"/><path fill="#ffc53d" d="M32 40c4 8 10 11 10 21a10 10 0 0 1-20 0c0-6 3-9 6-12 0 4 2 7 5 7-2-5-2-11-1-16z"/></g><g transform="translate(36 40) scale(.13)"><path fill="#ef9936" d="M33 2c3 15 19 24 19 46a20 20 0 0 1-40 0c0-11 6-17 10-21 0 8 4 13 9 13-3-13-1-26 2-38z"/><path fill="#ffc53d" d="M32 40c4 8 10 11 10 21a10 10 0 0 1-20 0c0-6 3-9 6-12 0 4 2 7 5 7-2-5-2-11-1-16z"/></g><path fill="#fff" d="M8 8l1 2.5 2.5 1-2.5 1L8 15l-1-2.5-2.5-1 2.5-1z"/><circle cx="57" cy="56" r="1.5" fill="#fff"/></svg>',
 flame:'<svg viewBox="0 0 64 80"><path fill="#ef9936" d="M33 2c3 15 19 24 19 46a20 20 0 0 1-40 0c0-11 6-17 10-21 0 8 4 13 9 13-3-13-1-26 2-38z"/><path fill="#ffc53d" d="M32 40c4 8 10 11 10 21a10 10 0 0 1-20 0c0-6 3-9 6-12 0 4 2 7 5 7-2-5-2-11-1-16z"/></svg>',
 mount:'<svg viewBox="0 0 64 64"><path fill="#9fb3c8" d="M8 23c3-8 13-9 17-3 4-5 13-4 15 2" stroke="#9fb3c8" stroke-width="5" stroke-linecap="round" fill="none"/><path fill="#2f8f6b" d="M2 58 L26 18 L36 32 L42 24 L62 58Z"/><path fill="#1f6e51" d="M26 18 L36 32 L30 58 L2 58Z" opacity=".35"/><path fill="#fff" d="M26 18 L32 28 L28 27 L24 31 L20 27Z"/><path fill="#ffc53d" d="M31 44 l3-9 3 9z"/></svg>',
 home:'<svg viewBox="0 0 64 64"><path fill="#f3b551" d="M6 30 L32 8 L58 30 L53 35 L32 17 L11 35Z"/><path fill="#ffc53d" d="M13 31 L32 15 L51 31 V56 a3 3 0 0 1-3 3 H16 a3 3 0 0 1-3-3Z"/><path fill="#d99634" d="M13 50 H51 V56 a3 3 0 0 1-3 3 H16 a3 3 0 0 1-3-3Z"/><path fill="#ef9936" d="M26 59 V43 a6 6 0 0 1 12 0 V59Z"/><circle cx="32" cy="29" r="5" fill="#fff"/></svg>',
 friends:'<svg viewBox="0 0 64 64"><circle cx="22" cy="22" r="10" fill="#4395cf"/><path fill="#4395cf" d="M4 54c0-11 8-19 18-19s18 8 18 19z"/><circle cx="43" cy="24" r="9" fill="#3fa7e0"/><path fill="#3fa7e0" d="M28 56c0-10 7-17 15-17s16 7 16 17z"/><path fill="#fff" opacity=".35" d="M17 18a6 6 0 0 1 8-3" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>',
 lib:'<svg viewBox="0 0 64 64"><rect x="10" y="17" width="9" height="34" rx="2" fill="#e8532f"/><rect x="20" y="10" width="9" height="41" rx="2" fill="#ffc53d"/><rect x="30" y="19" width="8" height="32" rx="2" fill="#4395cf"/><rect x="40" y="14" width="9" height="36" rx="2" fill="#3fa7e0" transform="rotate(14 44.5 50)"/><g fill="#fff" opacity=".55"><rect x="10" y="23" width="9" height="2.5"/><rect x="20" y="17" width="9" height="2.5"/><rect x="20" y="42" width="9" height="2.5"/><rect x="30" y="25" width="8" height="2.5"/></g><rect x="5" y="50" width="54" height="8" rx="3" fill="#b07a45"/><rect x="5" y="50" width="54" height="3" rx="1.5" fill="#d29a5e"/></svg>',
 awards:'<svg viewBox="0 0 64 64"><path fill="#d99634" d="M14 10h36v14a18 18 0 0 1-36 0z"/><path fill="#ffc53d" d="M16 10h32v13a16 16 0 0 1-32 0z"/><path fill="none" stroke="#ffc53d" stroke-width="5" d="M14 15H7v5a9 9 0 0 0 9 9M50 15h7v5a9 9 0 0 1-9 9"/><rect x="28" y="40" width="8" height="9" fill="#d99634"/><rect x="18" y="49" width="28" height="9" rx="3" fill="#ef9936"/><path fill="#fff" d="M32 15l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z"/></svg>',
 plan:'<svg viewBox="0 0 64 64"><rect x="7" y="11" width="50" height="46" rx="8" fill="#e8eef6"/><path fill="#f3b551" d="M7 19a8 8 0 0 1 8-8h34a8 8 0 0 1 8 8v7H7z"/><rect x="18" y="5" width="6" height="12" rx="3" fill="#6b7a90"/><rect x="40" y="5" width="6" height="12" rx="3" fill="#6b7a90"/><g fill="#9fb3c8"><rect x="15" y="32" width="8" height="7" rx="2"/><rect x="28" y="32" width="8" height="7" rx="2"/><rect x="15" y="44" width="8" height="7" rx="2"/><rect x="28" y="44" width="8" height="7" rx="2"/><rect x="41" y="44" width="8" height="7" rx="2"/></g><rect x="41" y="32" width="8" height="7" rx="2" fill="#2f8f6b"/></svg>',
 more:'<svg viewBox="0 0 64 64"><path fill="#246daa" d="M32 16c-8-6-18-7-27-4v40c9-3 19-2 27 4z"/><path fill="#4395cf" d="M32 16c8-6 18-7 27-4v40c-9-3-19-2-27 4z"/><path fill="#fff" opacity=".9" d="M10 17c6-2 13-1 18 2v31c-5-3-12-4-18-2zM54 17c-6-2-13-1-18 2v31c5-3 12-4 18-2z"/><path fill="#f3b551" d="M40 8h7v20l-3.5-3-3.5 3z"/></svg>',
 book:'<svg viewBox="0 0 56 64"><path fill="#204980" d="M8 2h40a5 5 0 0 1 5 5v47H12a6 6 0 0 0-6 6V5a3 3 0 0 1 2-3z"/><path fill="#17181d" d="M6 5a3 3 0 0 1 2-3h5v52H12a6 6 0 0 0-6 6z"/><path fill="#fff7ea" d="M12 54h41v8H12a4 4 0 0 1 0-8z"/><path fill="#e3d6bf" d="M14 57h37v1.5H14z"/><path fill="#e9b949" d="M38 2h8v15l-4-3.5-4 3.5z"/><g transform="translate(20.5 16) scale(.33)"><path fill="#ef9936" d="M33 2c3 15 19 24 19 46a20 20 0 0 1-40 0c0-11 6-17 10-21 0 8 4 13 9 13-3-13-1-26 2-38z"/><path fill="#ffc53d" d="M32 40c4 8 10 11 10 21a10 10 0 0 1-20 0c0-6 3-9 6-12 0 4 2 7 5 7-2-5-2-11-1-16z"/></g><rect x="20" y="45" width="23" height="2.5" rx="1.25" fill="#e9b949" opacity=".85"/></svg>',
 // Значки расписаний. Ключи совпадают с data-book-kind на странице чтения.
 bible:'<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="#14151b" d="M17 3h34q5 0 5 5v48q0 3-3 3H17a10 10 0 0 1-10-10V13A10 10 0 0 1 17 3Z"/><path fill="#ffefcd" d="M17 45h37q-3 5.5 0 11H17a5.5 5.5 0 0 1 0-11Z"/><path fill="#d7b481" d="M17 49.5h35.5v1.8H17a.9.9 0 0 1 0-1.8"/><path fill="#454448" d="M17 3h34q5 0 5 5v31q0 4-4 4H17Q10 43 7 49V13A10 10 0 0 1 17 3Z"/><path fill="#101116" opacity=".55" d="M16 3v40q-6 .4-9 6V13q0-9 9-10Z"/><rect x="25" y="17" width="21" height="3.5" rx="1.75" fill="#f3ce83"/><rect x="29" y="24.5" width="13" height="3.5" rx="1.75" fill="#f3ce83"/><path fill="#454448" d="M35 49h10v14l-5-3.5-5 3.5Z"/></svg>',
 "life-study":'<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="none" stroke="#279858" stroke-width="6" stroke-linecap="round" d="M32 57Q30 37 39 24"/><path fill="#279858" d="M33 34C32 13 43 7 60 5 60 24 52 35 33 34Z"/><path fill="#69b94e" d="M33 43C15 45 7 36 3 19 21 17 31 25 33 43Z"/></svg>',
 ministry:'<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="#315e9c" d="M2 16q17-4 30 4 13-8 30-4v37q-16-3-27 4h-6Q18 50 2 53Z"/><path fill="#fff4d8" stroke="#537faf" stroke-width="2.5" stroke-linejoin="round" d="M32 16Q21 8 7 10v36q14-2 25 6 11-8 25-6V10q-14-2-25 6Z"/><path fill="#eedab5" d="M32 18q3-3 7-4v33l-7 4Z"/><path fill="none" stroke="#906f4f" stroke-width="3" stroke-linecap="round" d="M15 22q5 0 10 2m-10 7q5 0 10 2m14-9q5-2 10-2m-10 11q5-2 10-2"/><path fill="#436d9c" d="M30.5 16h3v36h-3Z"/></svg>',
 book:'<svg viewBox="0 0 56 64"><path fill="#204980" d="M8 2h40a5 5 0 0 1 5 5v47H12a6 6 0 0 0-6 6V5a3 3 0 0 1 2-3z"/><path fill="#17181d" d="M6 5a3 3 0 0 1 2-3h5v52H12a6 6 0 0 0-6 6z"/><path fill="#fff7ea" d="M12 54h41v8H12a4 4 0 0 1 0-8z"/><path fill="#e3d6bf" d="M14 57h37v1.5H14z"/><path fill="#e9b949" d="M38 2h8v15l-4-3.5-4 3.5z"/><g transform="translate(20.5 16) scale(.33)"><path fill="#ef9936" d="M33 2c3 15 19 24 19 46a20 20 0 0 1-40 0c0-11 6-17 10-21 0 8 4 13 9 13-3-13-1-26 2-38z"/><path fill="#ffc53d" d="M32 40c4 8 10 11 10 21a10 10 0 0 1-20 0c0-6 3-9 6-12 0 4 2 7 5 7-2-5-2-11-1-16z"/></g><rect x="20" y="45" width="23" height="2.5" rx="1.25" fill="#e9b949" opacity=".85"/></svg>',
 peak:'<svg viewBox="0 0 64 64"><path fill="#7a8db8" d="M2 58 L24 22 L34 36 L42 26 L62 58Z"/><path fill="#5a6c96" d="M24 22 L34 36 L28 58 L2 58Z" opacity=".55"/><path fill="#fff" d="M24 22 L29 30 L26 29 L23 32 L19 29Z"/><path stroke="#5a6c96" stroke-width="2.5" stroke-linecap="round" d="M24 23V6"/><path fill="#f3b551" d="M25 6 L38 10 L25 15Z"/></svg>',
 quiz:'<svg viewBox="0 0 64 64"><path fill="#3fa7e0" d="M10 8h44a6 6 0 0 1 6 6v28a6 6 0 0 1-6 6H28l-12 10v-10h-6a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6z"/><path fill="#fff" d="M25 22a7 7 0 1 1 10 6c-2 1-3 2-3 4v1h-5v-2c0-3 2-5 4-6 1-1 2-2 2-3a2 2 0 0 0-4 0z"/><circle cx="29.5" cy="40" r="3" fill="#fff"/></svg>',
 games:'<svg viewBox="0 0 64 64"><path fill="#b3a991" d="M6 20a12 12 0 0 1 24 0v34H6z"/><path fill="#cfc7b8" d="M34 20a12 12 0 0 1 24 0v34H34z"/><g stroke="#7b725f" stroke-width="2.5" stroke-linecap="round" opacity=".7"><path d="M12 24h12M12 31h12M12 38h12M12 45h9M40 24h12M40 31h12M40 38h12M40 45h9"/></g><path fill="#ffc53d" d="M50 3l2 5 5 .5-4 3.5 1 5-4-2.5-4 2.5 1-5-4-3.5 5-.5z"/></svg>'
};
Object.assign(ICO,{
 sun:'<svg viewBox="0 0 64 64"><g stroke="#f3b551" stroke-width="4" stroke-linecap="round"><path d="M32 6v8M13 15l6 6M51 15l-6 6M4 36h8M52 36h8"/></g><path fill="#ffc53d" d="M14 44a18 18 0 0 1 36 0z"/><path fill="#f3b551" opacity=".35" d="M14 44a18 18 0 0 1 36 0h-6a12 12 0 0 0-24 0z"/><rect x="4" y="46" width="56" height="5" rx="2.5" fill="#3fa7e0"/><rect x="13" y="55" width="38" height="4" rx="2" fill="#3fa7e0" opacity=".55"/></svg>',
 tree:'<svg viewBox="0 0 64 64"><rect x="28" y="34" width="8" height="24" rx="3" fill="#8a5a35"/><circle cx="32" cy="24" r="17" fill="#2f9e6b"/><circle cx="21" cy="31" r="11" fill="#3fbf82"/><circle cx="43" cy="30" r="11" fill="#258a5c"/><circle cx="27" cy="18" r="4" fill="#fff" opacity=".25"/><rect x="14" y="56" width="36" height="4" rx="2" fill="#8a5a35" opacity=".45"/></svg>',
 sprout:'<svg viewBox="0 0 64 64"><path d="M32 56V30" stroke="#2f9e6b" stroke-width="5" stroke-linecap="round"/><path fill="#3fbf82" d="M31 35C29 21 18 14 7 16c0 12 10 21 24 19z"/><path fill="#2f9e6b" d="M33 30c2-14 13-20 24-18 0 12-10 20-24 18z"/><path fill="#8a5a35" d="M12 54h40a5 5 0 0 1-5 7H17a5 5 0 0 1-5-7z"/></svg>',
 wheat:'<svg viewBox="0 0 64 64"><path d="M32 60V12" stroke="#c9902a" stroke-width="3.5" stroke-linecap="round"/><g fill="#e8b33a"><ellipse cx="32" cy="9" rx="4.5" ry="7"/><ellipse cx="25" cy="20" rx="4.5" ry="8" transform="rotate(-35 25 20)"/><ellipse cx="25" cy="31" rx="4.5" ry="8" transform="rotate(-35 25 31)"/><ellipse cx="25" cy="42" rx="4.5" ry="8" transform="rotate(-35 25 42)"/></g><g fill="#f5cf5c"><ellipse cx="39" cy="20" rx="4.5" ry="8" transform="rotate(35 39 20)"/><ellipse cx="39" cy="31" rx="4.5" ry="8" transform="rotate(35 39 31)"/><ellipse cx="39" cy="42" rx="4.5" ry="8" transform="rotate(35 39 42)"/></g></svg>',
 star:'<svg viewBox="0 0 64 64"><path fill="#ffc53d" d="M32 4l8.2 17.6 19.3 2.3-14.2 13.2 3.7 19.1L32 46.8 15 56.2l3.7-19.1L4.5 23.9l19.3-2.3z"/><path fill="#f3b551" opacity=".35" d="M32 4v42.8L15 56.2l3.7-19.1L4.5 23.9l19.3-2.3z"/></svg>',
 lamp:'<svg viewBox="0 0 64 64"><path fill="#ef9936" d="M56 12c5 6 5 13 1 16-5-2-5-9-1-16z"/><path fill="#ffc53d" d="M56 19c2 3 2 6 0 8-2-1-2-5 0-8z"/><path d="M10 37c-7-1-7 10 1 9" stroke="#a6741f" stroke-width="3.5" fill="none" stroke-linecap="round"/><path fill="#c9902a" d="M8 40c0-6 10-10 24-10 9 0 16 2 20 5l7-5-1 9c-4 7-14 11-26 11C18 50 8 46 8 40z"/><path fill="#e8b33a" d="M11 38c3-4 11-7 21-7s18 3 21 7c-4 3-12 5-21 5s-17-2-21-5z"/><path fill="#a6741f" d="M22 50h20l3 7H19z"/></svg>',
 drop:'<svg viewBox="0 0 64 64"><path fill="#3fa7e0" d="M32 4C22 20 12 30 12 42a20 20 0 0 0 40 0C52 30 42 20 32 4z"/><path fill="#1d7fbf" opacity=".35" d="M32 62a20 20 0 0 0 20-20c0-5-2-10-5-15 1 18-8 30-25 33 3 1 6 2 10 2z"/><path fill="#fff" opacity=".5" d="M21 41c0 6 3 10 8 12-7 0-12-6-10-13z"/></svg>',
 heart:'<svg viewBox="0 0 64 64"><path fill="#eb6379" d="M32 57C14 45 6 35 6 23a13 13 0 0 1 26-5 13 13 0 0 1 26 5c0 12-8 22-26 34z"/><path fill="#d93c4c" opacity=".4" d="M32 57c18-12 26-22 26-34 0-4-1-7-3-9 0 14-10 28-23 43z"/><path fill="#fff" opacity=".4" d="M14 20a8 8 0 0 1 10-6c-5 1-8 5-8 10z"/></svg>',
 scroll:'<svg viewBox="0 0 64 64"><rect x="14" y="9" width="36" height="46" rx="3" fill="#f3e6c8"/><rect x="8" y="5" width="48" height="9" rx="4.5" fill="#c9a774"/><rect x="8" y="50" width="48" height="9" rx="4.5" fill="#c9a774"/><g stroke="#b59160" stroke-width="2.5" stroke-linecap="round"><path d="M21 22h22M21 29h22M21 36h16M21 43h20"/></g></svg>',
 camera:'<svg viewBox="0 0 64 64"><rect x="6" y="18" width="52" height="38" rx="9" fill="#ff8a1f"/><path fill="#e0620c" d="M22 18l4-8h12l4 8z"/><circle cx="32" cy="37" r="13" fill="#204980"/><circle cx="32" cy="37" r="8.5" fill="#6aa8ff"/><circle cx="29" cy="34" r="3" fill="#fff" opacity=".85"/><rect x="45" y="24" width="7" height="5" rx="2" fill="#ffd25a"/></svg>',
 compass:'<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="#225586"/><circle cx="32" cy="32" r="22" fill="#e8eef6"/><path fill="#f3b551" d="M32 12l7 20H25z"/><path fill="#6b7a90" d="M32 52l-7-20h14z"/><circle cx="32" cy="32" r="4" fill="#225586"/></svg>'
});
// Match the bottom navigation. Resolve at render time so changing modes is reversible.
const openBook="M2.5 5Q7 3 12 6q5-3 9.5-1v15Q17 18 12 21q-5-3-9.5-1ZM12 6v15";
const book="M5 19V5a2 2 0 0 1 2-2h12v14H7a2 2 0 0 0 0 4h12v-4";
const star="m12 2 3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5L7 14.5l-5-5 7-1Z";
const mountain="m2 20 8-16 5 10 3-5 4 11ZM7 10l3 2 3-2";
const classicPaths={
  stats:"M4 20v-7m8 7V4m8 16V9",
  bell:"M5 15V10a7 7 0 0 1 14 0v5l2 3H3ZM10 21q2 2 4 0M12 2v1",
  mode:"M3 7h3m5 0h10M3 17h10m5 0h3M6 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m7 10a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0",
  moon:"M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z",
  privacy:"M12 2 4 5v6q0 7 8 11 8-4 8-11V5Zm-3.5 9.5L11 14l5-5",
  exit:"M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m-1-8h12m-5-5 5 5-5 5",
  plan:"M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18m-12 5 2 2 4-4",
  flame:"M12 22a8 8 0 0 1-8-8q0-4 4-7 0 4 2 5 4-4 2-10 8 5 8 12a8 8 0 0 1-8 8Z",
  gem:"M3 9l4-5h10l4 5-9 12ZM3 9h18M9 9l3 12 3-12-3-5Z",
  ruby:"M8 3h8l5 6-2 9-7 4-7-4-2-9ZM9 8h6l1 7-4 2-4-2Z",
  bible:book+"M10 7h5m-5 4h3",book,
  "life-study":"M12 21v-6Q3 15 3 7q9 0 9 8v-4q0-8 9-8 0 8-9 8",
  readerClassic:openBook,lib:openBook,ministry:openBook,more:openBook,
  scroll:"M6 17V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v2h-4m2-4a2 2 0 0 0-2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2h10v2a2 2 0 0 0 2 2M9 8h5m-5 4h4",
  star,awards:star,peak:mountain,mount:mountain,plus:"M5 12h14M12 5v14"
};
function iconSvg(key){
  if(window.VSloveReaderMode?.isClassic() && typeof key==="string" && Object.prototype.hasOwnProperty.call(classicPaths,key)){
    return `<svg class="classic-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${classicPaths[key]}"/></svg>`;
  }
  return typeof key==="string"&&Object.prototype.hasOwnProperty.call(ICO,key)?ICO[key]:"";
}
// Small line icons for controls in both reader modes.
const uiPaths={
  eye:["M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z","M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"],
  eyeOff:["M9.9 4.9A10.7 10.7 0 0 1 12 5.5c6.4 0 10 6.5 10 6.5a17 17 0 0 1-2.2 3.1","M6.6 6.6A17.5 17.5 0 0 0 2 12s3.6 6.5 10 6.5a10.4 10.4 0 0 0 5.1-1.3","M9.9 9.9a3 3 0 0 0 4.2 4.2","M3 3l18 18"],
  star:["m12 2 3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5L7 14.5l-5-5 7-1Z"],
  trash:["M3 6h18","M8 6V4h8v2","M19 6l-1 14H6L5 6","M10 11v5M14 11v5"],
  pencil:["m4 16-1 5 5-1L20 8l-4-4L4 16Z","m13.5 6.5 4 4"],
  filter:["M3 5h18l-7 8v6l-4 2v-8Z"],
  search:["M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z","m20 20-3.5-3.5"],
  grip:["M4 7h16M4 12h16M4 17h16"],
  more:["M5 12h.01","M12 12h.01","M19 12h.01"],
  sliders:["M4 7h10","M18 7h2","M4 17h2","M10 17h10","M16 5v4","M8 15v4"],
  check:["m5 12.5 4.5 4.5L19 7"],
  users:["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2","M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z","M22 21v-2a4 4 0 0 0-3-3.87","M16 3.13a4 4 0 0 1 0 7.75"],
  calendar:["M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z","M3 10h18","M8 3v4M16 3v4"],
  camera:["M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z","M12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"],
  lock:["M6 10h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1Z","M8 10V7a4 4 0 0 1 8 0v3","M12 14v3"],
  pin:["M12 21s7-5.6 7-11.2A7 7 0 0 0 5 9.8C5 15.4 12 21 12 21Z","M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"],
  chevron:["m9 5 7 7-7 7"]
};
function uiIconSvg(key){
  const paths=uiPaths[key];if(!paths)return "";
  return `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths.map(d=>`<path d="${d}"/>`).join("")}</svg>`;
}
return {ICO,iconSvg,uiIconSvg};
})();
