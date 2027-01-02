"""Read-only, aggregate audit. Never print account IDs, names, notes or tokens."""
import datetime
import json
import os
from collections import Counter


def logs(state):
    for track_container in [state, *(state.get("plans") or {}).values()]:
        if not isinstance(track_container, dict):
            continue
        for key in ("nt", "ot"):
            track = track_container.get(key) or {}
            for entry in track.get("log") or []:
                if isinstance(entry, dict):
                    yield entry
    for entry in (state.get("conf") or {}).get("log") or []:
        if isinstance(entry, dict):
            yield entry


def analyse(states, seen, profiles, totals, day):
    count = Counter()
    count["accounts_with_private_state"] = len(states)
    saved_counts = {uid: sum(mark.get("d") == day for mark in logs(state))
                    for uid, state in states.items()}
    count["accounts_with_dated_marks"] = sum(n > 0 for n in saved_counts.values())
    count["saved_dated_marks"] = sum(saved_counts.values())
    markers = {uid for uid, marker in seen.items()
               if marker.get("day") == day and (marker.get("seen") or {}).get("mark") is True}
    count["retained_activity_markers"] = len(markers)
    count["activity_marker_but_no_dated_mark"] = sum(not saved_counts.get(uid) for uid in markers)
    # A missing log can also be deliberate cancellation, a different local
    # calendar day, a deleted schedule, or an offline operation.
    for uid, profile in profiles.items():
        state = states.get(uid, {})
        confirmed = {(f.get("name"), f.get("end")) for f in state.get("finished") or [] if isinstance(f, dict)}
        public = {(f.get("n"), f.get("f")) for f in profile.get("plansDone") or []
                  if isinstance(f, dict) and f.get("f") == day}
        if public - confirmed:
            count["public_archive_without_matching_private_archive"] += 1
        # The old profile may be stale; inspect only exact current plan IDs.
        definition = state.get("schedDef") or {"id": state.get("sched") or "spb"}
        if profile.get("plan") != definition.get("id"):
            continue
        if any(profile.get(key + "Last") == day and
               not any(isinstance(m, dict) and m.get("d") == day
                       for m in (state.get(key) or {}).get("log", []))
               for key in ("nt", "ot")):
            count["public_last_read_without_matching_private_log"] += 1
    count["utc_activity_mark_users"] = int((totals.get("mark") or {}).get("users") or 0)
    count["utc_activity_mark_events"] = int((totals.get("mark") or {}).get("events") or 0)
    return dict(count)


def main():
    import firebase_admin
    from firebase_admin import credentials, firestore
    day = datetime.date.fromisoformat(os.environ.get("AUDIT_DAY", "2027-01-01")).isoformat()
    raw = os.environ.get("FIREBASE_SERVICE_ACCOUNT")
    if not raw:
        raise SystemExit("Service account not configured")
    secret = json.loads(raw)
    if secret.get("project_id") != "fire-app-a69cc":
        raise SystemExit("Unexpected Firebase project; refusing audit")
    firebase_admin.initialize_app(credentials.Certificate(secret))
    db = firestore.client()
    states = {d.id: d.to_dict() for d in db.collection("users").select(
        ["nt.log", "ot.log", "plans", "conf.log", "finished", "schedDef.id", "sched"]).stream()}
    seen = {d.id: d.to_dict() for d in db.collection("usage_seen").select(["day", "seen.mark"]).stream()}
    profiles = {d.id: d.to_dict() for d in db.collection("profiles").select(
        ["plansDone", "plan", "ntLast", "otLast"]).stream()}
    totals = db.collection("usage_daily").document(day).get().to_dict() or {}
    print("READING_AUDIT " + json.dumps({"day": day, **analyse(states, seen, profiles, totals, day)}, sort_keys=True))
    print("Read-only audit. Activity uses UTC; private dates are local. Cancelled/deleted readings can differ; no marks inferred.")


if __name__ == "__main__":
    main()
