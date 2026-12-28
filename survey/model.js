export const steps = [
  {title:"Какими функциями вы пользовались за последние 7 дней?",hint:"Отметьте всё, чем пользовались",none:"Ничем из перечисленного"},
  {title:"Какие функции вы обязательно хотели бы сохранить в приложении?",hint:"Выберите до трёх вариантов",none:"Ни одну из перечисленных",limit:3}
];
export const options = [
  ["read","Чтение по плану и отметки","readerClassic","Читаю отрывок и отмечаю его в плане."],
  ["streak","Серия чтения","flame","Стараюсь читать каждый день, чтобы не потерять огонёк."],
  ["stats","Статистика чтения","stats","Смотрю, сколько читаю за неделю."],
  ["library","Моя библиотека","lib","Смотрю список прочитанных книг."],
  ["diamonds","Алмазы","gemicon","Прохожу тесты по прочитанному."],
  ["cheer","Воодушевление друзей","heart","Отправляю друзьям слова поддержки."],
  ["groups","Чтение в группе","friends","Читаем вместе по общему плану."],
  ["globe","Глобус читателей","globe","Смотрю, кто и где читает Библию."]
];
export function valid(ids,step) {
  return Array.isArray(ids) && ids.length>0 && ids.length<=(steps[step].limit??options.length) &&
    ids.length===new Set(ids).size && ids.every(id=>id==="none"?ids.length===1:options.some(([k])=>id===k));
}
export function icon(name){
  if(!name)return "";
  return '<span class="poll-icon" aria-hidden="true">'+
    (window.OgonekIcons.ICO[name]||'<span class="'+name+'"></span>')+'</span>';
}
