"""Archiving a patient pauses their plans, restoring continues them, and nobody is blamed for the
days in between; a cancelled plan stops asking for sessions."""

from datetime import UTC, datetime, time, timedelta

import pytest

from app.core.timezones import APP_TIMEZONE, app_today
from app.models.assignment import Assignment
from app.models.session import TrainingSession
from app.services.history import build_patient_history
from app.schemas.history import HistoryPeriod

API = "/api/v1"
TODAY = app_today()


@pytest.fixture
def patient(patient_user, therapist, seed_patient):
    return seed_patient(patient_user, therapist)


def done_on(db_session, assignment, day):
    session = TrainingSession(
        assignment_id=assignment.id,
        pain_score=2,
        completed_at=datetime.combine(day, time(12), tzinfo=APP_TIMEZONE).astimezone(UTC),
    )
    db_session.add(session)
    db_session.commit()
    return session


def archive(api, patient):
    assert api.post(f"{API}/patients/{patient.id}/archive").status_code == 204


def restore(api, patient):
    assert api.post(f"{API}/patients/{patient.id}/restore").status_code == 204


def mine(api):
    return api.get(f"{API}/assignments/mine").json()


def do_today(api, assignment):
    return api.post(f"{API}/sessions/assignments/{assignment.id}", json={})


def pretend_archived_on(db_session, assignment, day):
    db_session.get(Assignment, assignment.id).paused_on = day
    db_session.commit()


def test_the_patient_keeps_the_plan_while_archived_but_cannot_do_it(
    api, login, therapist, patient_user, patient, seed_assignment
):
    assignment = seed_assignment(patient)
    login(therapist)
    archive(api, patient)

    login(patient_user)
    [item] = mine(api)
    refused = do_today(api, assignment)

    assert (item["status"], item["paused_on"]) == ("active", TODAY.isoformat())
    assert (item["scheduled_today"], item["next_session_on"]) == (False, None)
    assert refused.status_code == 409
    assert refused.json()["detail"] == "The assignment is paused"


def test_restoring_the_patient_continues_the_plan(
    api, login, therapist, patient_user, patient, seed_assignment
):
    assignment = seed_assignment(patient)
    login(therapist)
    archive(api, patient)
    restore(api, patient)

    login(patient_user)
    [item] = mine(api)

    assert (item["status"], item["paused_on"], item["scheduled_today"]) == ("active", None, True)
    assert do_today(api, assignment).status_code == 201


def test_a_paused_plan_with_every_session_done_so_far_is_not_finished(
    api, login, db_session, therapist, patient_user, patient, seed_assignment
):
    assignment = seed_assignment(patient, starts_on=(TODAY - timedelta(days=2)).isoformat())
    done_on(db_session, assignment, TODAY - timedelta(days=2))
    done_on(db_session, assignment, TODAY - timedelta(days=1))
    login(therapist)
    archive(api, patient)

    login(patient_user)
    assert mine(api)[0]["status"] == "active"


def test_a_plan_that_ended_during_the_pause_is_finished(
    api, login, therapist, patient_user, patient, seed_assignment
):
    seed_assignment(
        patient, duration_weeks=1, starts_on=(TODAY - timedelta(days=10)).isoformat()
    )
    login(therapist)
    archive(api, patient)
    restore(api, patient)

    login(patient_user)
    assert mine(api)[0]["status"] == "completed"


def test_days_of_the_pause_are_neither_planned_nor_missed(
    api, login, db_session, therapist, patient, seed_assignment
):
    start = TODAY - timedelta(days=9)
    assignment = seed_assignment(patient, starts_on=start.isoformat())
    for offset in range(3):
        done_on(db_session, assignment, start + timedelta(days=offset))
    login(therapist)
    archive(api, patient)
    pretend_archived_on(db_session, assignment, start + timedelta(days=3))
    restore(api, patient)

    missed = api.get(f"{API}/therapists/me/today").json()["missed_yesterday"]
    db_session.expire_all()
    history = build_patient_history(
        db_session, patient.id, HistoryPeriod.last_30_days, TODAY - timedelta(days=1)
    )
    done_weeks = sum(week.planned for week in history.adherence_weeks if week.completed)

    assert db_session.get(Assignment, assignment.id).pauses == [
        [(start + timedelta(days=3)).isoformat(), TODAY.isoformat()]
    ]
    assert missed == []
    assert history.kpis.total_sessions == 3
    assert done_weeks >= 3


def test_archiving_twice_keeps_every_pause(
    api, login, db_session, therapist, patient, seed_assignment
):
    assignment = seed_assignment(patient, starts_on=(TODAY - timedelta(days=9)).isoformat())
    login(therapist)
    for days_ago in (5, 2):
        archive(api, patient)
        pretend_archived_on(db_session, assignment, TODAY - timedelta(days=days_ago))
        restore(api, patient)

    db_session.expire_all()
    assert len(db_session.get(Assignment, assignment.id).pauses) == 2


def test_a_cancelled_plan_stops_counting_as_planned(
    api, login, therapist, patient, seed_assignment
):
    assignment = seed_assignment(patient, starts_on=TODAY.isoformat())
    login(therapist)
    before = api.get(f"{API}/patients/{patient.id}/history").json()["kpis"]["planned_sessions"]
    assert api.post(f"{API}/assignments/{assignment.id}/cancel").status_code == 204

    after = api.get(f"{API}/patients/{patient.id}/history").json()["kpis"]

    assert before > 0
    assert (after["planned_sessions"], after["adherence_pct"]) == (0, None)


def test_the_last_session_of_a_plan_stays_on_todays_lists(
    api, login, therapist, patient_user, patient, seed_assignment
):
    assignment = seed_assignment(patient, duration_weeks=1, weekdays=[TODAY.weekday()])
    login(patient_user)
    assert do_today(api, assignment).status_code == 201
    [item] = mine(api)

    login(therapist)
    today = api.get(f"{API}/therapists/me/today").json()

    assert (item["status"], item["done_today"]) == ("completed", True)
    assert today["counters"]["finished"] == 1
    assert today["finished"][0]["items"][0]["assignment_id"] == str(assignment.id)


def test_a_session_after_midnight_in_kyiv_belongs_to_the_new_day(
    db_session, patient, seed_assignment
):
    monday = TODAY - timedelta(days=TODAY.weekday() + 7)
    assignment = seed_assignment(patient, starts_on=monday.isoformat())
    db_session.add(
        TrainingSession(
            assignment_id=assignment.id,
            completed_at=datetime.combine(monday, time(0, 30), tzinfo=APP_TIMEZONE),
        )
    )
    db_session.commit()

    history = build_patient_history(db_session, patient.id, HistoryPeriod.last_30_days)

    done = {week.week_start: week.completed for week in history.adherence_weeks if week.completed}
    assert done == {monday: 1}


def test_lists_name_the_exercise_even_when_it_is_hidden(
    api, login, therapist, patient, seed_assignment
):
    assignment = seed_assignment(patient)
    login(therapist)
    assert api.post(f"{API}/exercises/{assignment.exercise_id}/hide").status_code == 204

    [item] = api.get(f"{API}/assignments/?patient_id={patient.id}").json()

    assert item["exercise_name"] == "Test exercise"
