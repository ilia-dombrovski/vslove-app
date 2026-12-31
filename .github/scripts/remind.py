"""«В Слове»: напоминания тем, кто сегодня ещё ничего не прочитал из Библии.

Часы напоминаний человек выбирает сам в приложении (меню имени → «Уведомления»): push/{uid}.hours,
например [11, 14, 22]. Если hours нет (старые подписки) — по умолчанию 14:00 и 22:00.
Запускается каждые 15 минут из GitHub Actions (.github/workflows/remind.yml).
Берёт подписки из Firestore (коллекция push/{uid}: tokens, tz, on, hours, lastSlot, lastSent),
смотрит прогресс в users/{uid} и profiles/{uid} (heroFlameDay, ntLast, otLast, streak, friends) и шлёт push через Firebase Cloud Messaging.
Нужен секрет репозитория FIREBASE_SERVICE_ACCOUNT — JSON ключа сервисного аккаунта Firebase.
"""
import datetime as dt
import hashlib
import json
import os
import random
import re
import sys

HOUR = 22
DEFAULT_HOURS = [14, 22]
SITE = "https://bible-fire.ru/"
PLAN_START = dt.date(2026, 9, 28)


def plural(n, one, few, many):
    a, b = n % 10, n % 100
    if a == 1 and b != 11:
        return one
    if 2 <= a <= 4 and not 12 <= b <= 14:
        return few
    return many


def load_plan():
    try:
        path = os.path.join(os.path.dirname(__file__), "..", "..", "src", "bible-schedule.js")
        with open(path, encoding="utf-8") as file:
            html = file.read()
        m = re.search(r"const PLAN(?:_SPB)?=(\[.*?\]\]);", html, re.S)
        return json.loads(m.group(1)) if m else []
    except Exception:
        return []


def todays_refs(plan, day):
    i = (day - PLAN_START).days
    if not plan or i < 0 or i >= len(plan):
        return None
    d = plan[i]
    return f"{d[0]} {d[1]}", f"{d[2]} {d[3]}"


def pick_message(streak_at_risk, streak, refs, friends_read, rnd=random, hour=HOUR):
    """Возвращает (заголовок, текст). Варианты чередуются случайно. До 18:00 — дневные тексты."""
    opts = []
    if hour < 18:
        if streak_at_risk and streak > 0:
            dn = f"{streak} {plural(streak, 'день', 'дня', 'дней')}"
            opts += [
                ("Время читать Библию 🔥", f"Серия {dn} подряд. Найди 10 минут для сегодняшнего отрывка."),
                ("Продолжим серию?", f"{dn} подряд — сегодняшнее чтение ждёт. Пара минут — и пламя разгорится."),
            ]
        else:
            opts += [
                ("Минутка со Словом 🔥", "Сегодняшние отрывки ждут тебя — всего 10 минут."),
                ("Пламя ещё не горит", "Открой сегодняшнее чтение, пока есть свободная минута."),
            ]
        if refs:
            opts.append(("Слово на сегодня", f"{' и '.join(refs)} — 10 минут — и пламя разгорится."))
        if friends_read:
            who = friends_read[0] + (f" и ещё {len(friends_read) - 1}" if len(friends_read) > 1 else "")
            opts.append(("Друзья уже читают", f"{who} уже прочитали сегодня — присоединяйся!" if len(friends_read) > 1 else f"{who} уже читает сегодня — присоединяйся!"))
        return rnd.choice(opts)
    if streak_at_risk and streak > 0:
        dn = f"{streak} {plural(streak, 'день', 'дня', 'дней')}"
        opts += [
            ("Не дай угаснуть пламени 🔥", f"Серия {dn} подряд. Прочитай сегодняшний отрывок — до полуночи ещё есть время."),
            ("Пламя ещё тлеет", f"{dn} подряд — не прерывай серию. Подкинь дров: всего 10 минут чтения."),
            ("Ещё успеваешь!", f"До конца дня пара часов. Прочитай хотя бы один отрывок — и серия {dn} сохранится."),
        ]
    else:
        opts += [
            ("Пора зажечь огонь 🔥", "Сегодняшние отрывки ждут тебя — всего 10 минут."),
            ("Время читать", "Открой сегодняшнее чтение — и пламя снова загорится."),
            ("Вечер со Словом", "Пара коротких отрывков из Нового и Ветхого Завета — и пламя загорится."),
        ]
    if refs:
        opts.append(("Слово на сегодня", f"{' и '.join(refs)} — 10 минут — и пламя разгорится."))
    if friends_read:
        names = friends_read[:1]
        more = len(friends_read) - 1
        who = names[0] + (f" и ещё {more}" if more else "")
        opts.append(("Друзья уже читают", f"{who} уже читали сегодня — присоединяйся!" if more else f"{who} уже читает сегодня — присоединяйся!"))
    return rnd.choice(opts)


def hours_of(push):
    hs = push.get("hours")
    if isinstance(hs, list):
        return sorted({int(h) for h in hs if isinstance(h, (int, float)) and 0 <= int(h) <= 23})
    return list(DEFAULT_HOURS)


def private_reading_today(state, day, plan):
    """Use private reading marks, never require a publicly visible profile."""
    if not isinstance(state, dict):
        return False
    today = day.isoformat()
    primary = state.get("schedDef") or {"id": state.get("sched") or "spb"}
    if not isinstance(primary, dict):
        return False
    plans = [(primary, state, (state.get("tracks") or {}).get("spb") is not False)]
    for pid, progress in (state.get("plans") or {}).items():
        if isinstance(progress, dict):
            definition = progress.get("def") or (state.get("myScheds") or {}).get(pid) or {"id": pid}
            plans.append((definition, progress, bool((state.get("extra") or {}).get(pid))))
    for definition, progress, active in plans:
        if not isinstance(definition, dict) or definition.get("ms"):
            continue
        pid = definition.get("id")
        try:
            start = PLAN_START if pid == "spb" else dt.date.fromisoformat(definition.get("start") or "")
            position = (day - start).days
        except (ValueError, TypeError):
            position = -1
        for key, book_index in (("nt", 0), ("ot", 2)):
            track = progress.get(key) or {}
            logs = [mark for mark in track.get("log") or [] if isinstance(mark, dict)]
            if any(mark.get("d") == today for mark in logs):
                return True
            if not active or position < 0:
                continue
            if pid == "spb" and (position >= len(plan) or not plan[position][book_index + 1]):
                continue
            if any(mark.get("p") == position and isinstance(mark.get("d"), str)
                   and mark["d"] <= today for mark in logs):
                return True
            # The church plan can verify an old read index without inventing a
            # reading for a blank day; custom plans need an actual dated mark.
            if pid == "spb" and position in (track.get("read") or []):
                return True
    return any(isinstance(mark, dict) and mark.get("d") == today
               for mark in (state.get("conf") or {}).get("log") or [])


def decide(push, profile, now_utc, state=None, plan=()):
    """Нужно ли слать сейчас. Возвращает (send, local_day, at_risk, streak, slot_hour).
    Слот — последний выбранный час, который уже наступил; по каждому слоту — одно напоминание в день."""
    tz = int(push.get("tz", 180))
    local = now_utc + dt.timedelta(minutes=tz)
    day = local.date()
    hs = [h for h in hours_of(push) if h <= local.hour]
    if not push.get("on") or not push.get("tokens") or not hs:
        return False, day, False, 0, None
    slot = hs[-1]
    if local.hour > slot + 1:  # пропущенный запуск: поздно слать дневное — ждём следующий слот
        return False, day, False, 0, slot
    if push.get("lastSlot") == f"{day.isoformat()}@{slot}":
        return False, day, False, 0, slot
    if "lastSlot" not in push and slot >= 22 and push.get("lastSent") == day.isoformat():
        return False, day, False, 0, slot
    p = profile or {}
    today = day.isoformat()
    if (today in (p.get("heroFlameDay"), p.get("flameDay"), p.get("ntLast"), p.get("otLast"))
            or private_reading_today(state, day, plan)):
        return False, day, False, 0, slot
    last = max(p.get("ntLast") or "", p.get("otLast") or "")
    at_risk = last == (day - dt.timedelta(days=1)).isoformat()
    return True, day, at_risk, int(p.get("streak") or 0), slot


def main():
    import firebase_admin
    from firebase_admin import credentials, firestore, messaging

    raw = os.environ.get("FIREBASE_SERVICE_ACCOUNT", "")
    if not raw:
        print("Нет секрета FIREBASE_SERVICE_ACCOUNT")
        sys.exit(1)
    firebase_admin.initialize_app(credentials.Certificate(json.loads(raw)))
    db = firestore.client()
    force = os.environ.get("FORCE") == "true"
    run(db, firestore, messaging, load_plan(), force)


def fingerprint(token):
    return hashlib.sha256(token.encode()).hexdigest()


def deliver(snap, db, firestore, messaging, plan, force, now):
    push = snap.to_dict()
    tokens = list(dict.fromkeys(t for t in (push.get("tokens") or []) if isinstance(t, str) and t))
    if not tokens or (not force and not decide(push, {}, now)[0]):
        return 0, 0
    if force:
        title, body = "Проверка напоминания", "Так будет выглядеть напоминание «В Слове» 🔥"
    else:
        profile = db.collection("profiles").document(snap.id).get().to_dict() or {}
        state = db.collection("users").document(snap.id).get().to_dict() or {}
        ok, day, at_risk, streak, slot = decide(push, profile, now, state, plan)
        if not ok:
            return 0, 0
        slot_id = f"{day.isoformat()}@{slot}"
        progress = push.get("reminderProgress") or {}
        accepted = set(progress.get("accepted", [])) if progress.get("slot") == slot_id else set()
        friends_read = []
        for fid in (profile.get("friends") or [])[:30]:
            f = db.collection("profiles").document(fid).get()
            fd = f.to_dict() if f.exists else {}
            if day.isoformat() in (fd.get("ntLast"), fd.get("otLast")):
                friends_read.append((fd.get("name") or "Друг").split(" ")[0])
        # отрывки, которые человеку читать сейчас (по его расписанию), если приложение их сохранило
        keys = profile.get("keys") or ["nt", "ot"]
        own = [profile.get(k + "Ref") for k in keys if profile.get(k + "Ref")]
        refs = tuple(own) if own else (todays_refs(plan, day) if (profile.get("plan") or "spb") == "spb" else None)
        title, body = pick_message(at_risk, streak, refs, friends_read, hour=slot if slot is not None else HOUR)
    sent = failed = 0
    for tok in tokens:
        if not force and fingerprint(tok) in accepted:
            continue
        msg = messaging.Message(
            token=tok,
            data={"title": title, "body": body, "url": SITE, "tag": "remind"},
            notification=messaging.Notification(title=title, body=body),
            webpush=messaging.WebpushConfig(headers={"Urgency": "high", "TTL": "7200"}, fcm_options=messaging.WebpushFCMOptions(link=SITE)),
        )
        try:
            messaging.send(msg)
        except (messaging.UnregisteredError, messaging.SenderIdMismatchError):
            snap.reference.update({"tokens": firestore.ArrayRemove([tok])})
        except Exception as exc:
            print("FCM error:", type(exc).__name__)
            failed += 1
        else:
            sent += 1
            if not force:
                accepted.add(fingerprint(tok))
                # Both triggers share one Actions concurrency group. Persist each
                # acknowledgement before moving on, even if a later send fails.
                snap.reference.update({"reminderProgress": {"slot": slot_id, "accepted": sorted(accepted)}})
    if not force and accepted and not failed:
        snap.reference.update({"lastSent": day.isoformat(), "lastSlot": slot_id,
                               "reminderProgress": firestore.DELETE_FIELD})
    return sent, failed


def run(db, firestore, messaging, plan, force=False):
    sent = skipped = failed = 0
    # Finish the query before slow FCM calls can time out the Firestore stream.
    subscriptions = list(db.collection("push").where("on", "==", True).stream())
    for snap in subscriptions:
        try:
            now = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
            count, errors = deliver(snap, db, firestore, messaging, plan, force, now)
            sent += count
            failed += errors
            skipped += int(not count and not errors)
        except Exception as exc:
            print("Subscription error:", type(exc).__name__)
            failed += 1
    print(f"FCM accepted: {sent}, skipped: {skipped}, errors: {failed}")
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
