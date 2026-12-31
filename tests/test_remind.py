"""Check reminder decisions without Firebase credentials or network calls."""
import datetime as dt
import runpy
from pathlib import Path
import unittest
from unittest.mock import Mock


remind = runpy.run_path(
    str(Path(__file__).resolve().parents[1] / ".github" / "scripts" / "remind.py")
)


class RemindersTest(unittest.TestCase):
    def setUp(self):
        self.push = {"on": True, "tokens": ["test-token"], "tz": 180}
        self.day = dt.date(2026, 9, 29)

    def decide(self, utc_hour, profile=None, **settings):
        now = dt.datetime.combine(self.day, dt.time(utc_hour))
        return remind["decide"]({**self.push, **settings}, profile, now)

    def test_empty_hours_disable_reminders_and_old_subscriptions_use_defaults(self):
        self.assertEqual(remind["hours_of"]({}), [14, 22])
        self.assertEqual(remind["hours_of"]({"hours": [22, 14, 22, 25, -1, "8"]}), [14, 22])
        self.assertEqual(self.decide(11, hours=[]), (False, self.day, False, 0, None))
        self.assertEqual(self.decide(11, on=False), (False, self.day, False, 0, None))
        self.assertEqual(self.decide(11, tokens=[]), (False, self.day, False, 0, None))

    def test_reminders_use_local_date_and_latest_due_slot(self):
        next_day = self.day + dt.timedelta(days=1)
        self.assertEqual(self.decide(22, hours=[0, 14]), (True, next_day, False, 0, 0))
        self.assertEqual(self.decide(10), (False, self.day, False, 0, None))
        self.assertEqual(self.decide(12), (True, self.day, False, 0, 14))
        self.assertEqual(self.decide(13), (False, self.day, False, 0, 14))

    def test_same_slot_is_not_sent_twice(self):
        self.assertEqual(
            self.decide(11, lastSlot="2026-09-29@14"), (False, self.day, False, 0, 14)
        )
        self.assertEqual(
            self.decide(19, lastSlot="2026-09-29@14"), (True, self.day, False, 0, 22)
        )
        self.assertEqual(
            self.decide(19, lastSent="2026-09-29"), (False, self.day, False, 0, 22)
        )

    def test_reading_either_testament_suppresses_reminder(self):
        for key in ("ntLast", "otLast"):
            with self.subTest(key=key):
                self.assertEqual(
                    self.decide(11, {key: self.day.isoformat()}),
                    (False, self.day, False, 0, 14),
                )

    def test_lit_flame_suppresses_reminder_even_when_last_log_was_yesterday(self):
        for key in ("heroFlameDay", "flameDay"):
            self.assertFalse(self.decide(11, {key: self.day.isoformat(), "ntLast": "2026-09-28"})[0])

    def test_private_reading_suppresses_reminder_when_profile_is_hidden(self):
        now = dt.datetime.combine(self.day, dt.time(11))
        for key in ("nt", "ot"):
            state = {key: {"read": [0], "log": [{"p": 0, "d": self.day.isoformat()}]}}
            self.assertFalse(remind["decide"](self.push, {}, now, state)[0])

    def test_advance_reading_suppresses_reminder_without_opening_app(self):
        now = dt.datetime.combine(self.day, dt.time(11))
        plan = remind["load_plan"]()
        state = {"nt": {"read": [0, 1], "log": [{"p": 0, "d": "2026-09-28"}, {"p": 1, "d": "2026-09-28"}]}}
        self.assertFalse(remind["decide"](self.push, {}, now, state, plan)[0])
        state["nt"]["read"].remove(1)
        state["nt"]["log"].pop()
        self.assertTrue(remind["decide"](self.push, {}, now, state, plan)[0])

    def test_active_custom_reading_and_ministry_exclusion(self):
        now = dt.datetime.combine(self.day, dt.time(11))
        progress = {"def": {"id": "custom", "start": "2026-09-28"},
                    "nt": {"read": [1], "log": [{"p": 1, "d": "2026-09-28"}]}}
        state = {"plans": {"custom": progress}, "extra": {"custom": True}}
        self.assertFalse(remind["decide"](self.push, {}, now, state)[0])
        state["extra"]["custom"] = False
        self.assertTrue(remind["decide"](self.push, {}, now, state)[0])
        progress["def"]["ms"] = 1
        progress["nt"]["log"][0]["d"] = self.day.isoformat()
        self.assertTrue(remind["decide"](self.push, {}, now, state)[0])

    def test_canceled_reading_is_eligible_on_next_run(self):
        today = self.day.isoformat()
        self.assertFalse(self.decide(6, {"ntLast": today}, hours=[9, 22])[0])
        self.assertEqual(
            self.decide(7, {"ntLast": "", "otLast": ""}, hours=[9, 22]),
            (True, self.day, False, 0, 9),
        )

    def test_yesterday_reading_marks_streak_at_risk(self):
        self.assertEqual(
            self.decide(19, {"ntLast": "2026-09-28", "streak": 4}),
            (True, self.day, True, 4, 22),
        )
        self.assertEqual(
            self.decide(19, {"ntLast": "2026-09-27", "streak": 4}),
            (True, self.day, False, 4, 22),
        )

    def test_delivery_checks_private_state_before_sending(self):
        snap, db, firestore, messaging = Mock(), Mock(), Mock(), Mock()
        snap.id = "reader"
        snap.to_dict.return_value = self.push
        public, private = Mock(), Mock()
        public.document.return_value.get.return_value.to_dict.return_value = {}
        private.document.return_value.get.return_value.to_dict.return_value = {
            "ot": {"read": [0], "log": [{"p": 0, "d": self.day.isoformat()}]}}
        db.collection.side_effect = {"profiles": public, "users": private}.__getitem__
        args = (snap, db, firestore, messaging, [], False, dt.datetime(2026, 9, 29, 11))
        self.assertEqual(remind["deliver"](*args), (0, 0))
        messaging.send.assert_not_called()
        private.document.assert_called_once_with("reader")

    def test_retry_only_devices_without_fcm_acknowledgement(self):
        snap, db, firestore, messaging = Mock(), Mock(), Mock(), Mock()
        self.push["tokens"] = ["a", "b", "a"]
        snap.to_dict.return_value = self.push
        snap.reference.update.side_effect = self.push.update
        db.collection.return_value.document.return_value.get.return_value.to_dict.return_value = {}
        messaging.UnregisteredError = KeyError
        messaging.SenderIdMismatchError = ValueError
        messaging.Message.side_effect = lambda **kwargs: kwargs["token"]
        messaging.send.side_effect = [None, TimeoutError(), None]
        args = (snap, db, firestore, messaging, [], False, dt.datetime(2026, 9, 29, 11))
        self.assertEqual(remind["deliver"](*args), (1, 1))
        self.assertNotIn("lastSlot", self.push)
        self.assertEqual(remind["deliver"](*args), (1, 0))
        self.assertEqual(self.push["lastSlot"], "2026-09-29@14")
        self.assertEqual(remind["deliver"](*args), (0, 0))
        self.assertEqual([c.args[0] for c in messaging.send.call_args_list], ["a", "b", "b"])

    def test_bad_subscription_does_not_stop_batch_or_hide_error(self):
        db, bad, good = Mock(), Mock(), Mock()
        bad.to_dict.side_effect = ValueError()
        good.to_dict.return_value = {"tokens": []}
        db.collection.return_value.where.return_value.stream.return_value = [bad, good]
        with self.assertRaises(SystemExit):
            remind["run"](db, Mock(), Mock(), [])
        good.to_dict.assert_called_once()

    def test_plan_refs_match_first_day_and_return_none_out_of_range(self):
        plan = remind["load_plan"]()
        start = remind["PLAN_START"]
        self.assertEqual(remind["todays_refs"](plan, start), ("Мф. 1:1–2", "Быт. 1:1–5"))
        self.assertIsNone(remind["todays_refs"](plan, start - dt.timedelta(days=1)))
        self.assertIsNone(remind["todays_refs"](plan, start + dt.timedelta(days=len(plan))))


if __name__ == "__main__":
    unittest.main()
