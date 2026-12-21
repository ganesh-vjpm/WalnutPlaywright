"""
Jira Cloud REST API v3 happy-path workflow. Nothing is hardcoded: the site, project,
issue types and priorities all come from environment variables or from the Jira project.

One ordered workflow, run top to bottom:
  1. Create two Epics, then Feature, Story, Task and Defect under Epic 1
  2. Create a Sub-task under the Feature and under the Story
  3. Edit the fields of every item and subtask
  4. Update the hierarchy (Task and Defect move under Epic 2)
  5. Delete the subtasks, then the items, leaf first

All created issues carry a per-run tag in the summary. Anything the workflow did not
delete is removed at the end of the session, even when a step fails.

Required environment variables:
  JIRA_BASE_URL       e.g. https://your-site.atlassian.net
  JIRA_EMAIL          the Atlassian account email that owns the API token
  JIRA_API_TOKEN      an API token from id.atlassian.com (never store it in a file)
  JIRA_PROJECT_KEY    the project to test in
  JIRA_ALLOW_WRITE=1  required: these tests create and delete real issues

Optional overrides (otherwise the names are found in the project's issue types):
  JIRA_EPIC_TYPE, JIRA_FEATURE_TYPE, JIRA_STORY_TYPE, JIRA_TASK_TYPE,
  JIRA_DEFECT_TYPE, JIRA_SUBTASK_TYPE

Run (PowerShell, from the project folder with .venv active):
  pip install pytest requests
  pytest -v tests/api/jira/test_jira_api.py
"""

import datetime
import os
import random
import time
import uuid

import pytest
import requests
from requests.auth import HTTPBasicAuth

BASE = os.environ.get("JIRA_BASE_URL", "").rstrip("/")
EMAIL = os.environ.get("JIRA_EMAIL", "")
TOKEN = os.environ.get("JIRA_API_TOKEN", "")
PROJECT = os.environ.get("JIRA_PROJECT_KEY", "")

if not (BASE and EMAIL and TOKEN and PROJECT):
    pytest.skip("Set JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN and JIRA_PROJECT_KEY",
                allow_module_level=True)
if os.environ.get("JIRA_ALLOW_WRITE") != "1":
    pytest.skip("Set JIRA_ALLOW_WRITE=1 to run tests that create and delete issues",
                allow_module_level=True)

RUN_ID = uuid.uuid4().hex[:8]
TAG = f"[APITEST-{RUN_ID}]"
LABEL = f"api-test-{RUN_ID}"
TIMEOUT = 30
SEARCH_WAIT_S = 30  # Jira search can lag a few seconds behind a create

session = requests.Session()
session.auth = HTTPBasicAuth(EMAIL, TOKEN)
session.headers.update({"Accept": "application/json", "Content-Type": "application/json"})

CREATED = []  # every key this run created; used for teardown
W = {}        # keys and expected values shared by the ordered workflow steps


def url(path):
    return f"{BASE}/rest/api/3{path}"


def _get_json(path, what):
    r = session.get(url(path), timeout=TIMEOUT)
    assert r.status_code == 200, f"{what}: {r.status_code} {r.text}"
    return r.json()


def pick_type(env_var, candidates, available):
    """The issue type named by env_var, or the first candidate name the project has."""
    override = os.environ.get(env_var)
    choices = [override] if override else candidates
    by_name = {t["name"].lower(): t["name"] for t in available}
    for choice in choices:
        if choice.lower() in by_name:
            return by_name[choice.lower()]
    raise RuntimeError(f"No issue type for {env_var}; tried {choices}; "
                       f"project {PROJECT} has {[t['name'] for t in available]}")


# Discover the project's issue types and priorities from Jira instead of hardcoding them.
_project_types = _get_json(f"/project/{PROJECT}", f"project {PROJECT}")["issueTypes"]
_subtask_types = [t for t in _project_types if t.get("subtask")]
_standard_types = [t for t in _project_types if not t.get("subtask")]

EPIC_TYPE = pick_type("JIRA_EPIC_TYPE", ["Epic"], _standard_types)
FEATURE_TYPE = pick_type("JIRA_FEATURE_TYPE", ["Feature"], _standard_types)
STORY_TYPE = pick_type("JIRA_STORY_TYPE", ["Story", "User Story"], _standard_types)
TASK_TYPE = pick_type("JIRA_TASK_TYPE", ["Task"], _standard_types)
DEFECT_TYPE = pick_type("JIRA_DEFECT_TYPE", ["Bug", "Defect"], _standard_types)
SUBTASK_TYPE = pick_type("JIRA_SUBTASK_TYPE", ["Sub-task", "Subtask"], _subtask_types or _project_types)

PRIORITIES = [p["name"] for p in _get_json("/priority", "priorities")]
assert PRIORITIES, "Jira returned no priorities"


def adf(text):
    """Atlassian Document Format paragraph (required for description in v3)."""
    return {"type": "doc", "version": 1,
            "content": [{"type": "paragraph", "content": [{"type": "text", "text": text}]}]}


def create(fields):
    r = session.post(url("/issue"), json={"fields": fields}, timeout=TIMEOUT)
    if r.status_code == 201:
        CREATED.append(r.json()["key"])  # track before asserting so teardown still cleans up
    assert r.status_code == 201, f"expected 201, got {r.status_code}: {r.text}"
    return r.json()["key"]


def get(key):
    return session.get(url(f"/issue/{key}"), timeout=TIMEOUT)


def update(key, fields):
    return session.put(url(f"/issue/{key}"), json={"fields": fields}, timeout=TIMEOUT)


def delete(key, delete_subtasks=False):
    return session.delete(url(f"/issue/{key}"),
                          params={"deleteSubtasks": str(delete_subtasks).lower()},
                          timeout=TIMEOUT)


def children_of(parent_key, expected=None):
    """Keys whose parent is parent_key. If expected is given, retry until it appears (search lag)."""
    deadline = time.time() + SEARCH_WAIT_S
    while True:
        r = session.post(url("/search/jql"),
                         json={"jql": f"parent = {parent_key}", "fields": ["summary"], "maxResults": 100},
                         timeout=TIMEOUT)
        assert r.status_code == 200, r.text
        keys = [i["key"] for i in r.json().get("issues", [])]
        if expected is None or expected in keys or time.time() > deadline:
            return keys
        time.sleep(2)


def summary(label):
    return f"{TAG} {label} {uuid.uuid4().hex[:6]}"


def random_due_date():
    """A due date 1 to 365 days from today, so every run uses a different date."""
    return (datetime.date.today() + datetime.timedelta(days=random.randint(1, 365))).isoformat()


def random_priority():
    return random.choice(PRIORITIES)


def item_fields(issuetype, label, parent=None):
    fields = {"project": {"key": PROJECT},
              "issuetype": {"name": issuetype},
              "summary": summary(label)}
    if parent:
        fields["parent"] = {"key": parent}
    return fields


def subtask_fields(parent_key, label):
    return {"project": {"key": PROJECT},
            "issuetype": {"name": SUBTASK_TYPE},
            "parent": {"key": parent_key},
            "summary": summary(label)}


@pytest.fixture(scope="session", autouse=True)
def teardown_created_issues():
    yield
    failures = []
    # deleteSubtasks=True removes any subtasks along with their parent.
    for key in reversed(CREATED):
        r = delete(key, delete_subtasks=True)
        if r.status_code not in (204, 404):  # 404 = already removed by the workflow
            failures.append(f"{key}: {r.status_code} {r.text}")
    if failures:
        print("\nCLEANUP FAILURES (delete these manually):\n" + "\n".join(failures))


def parent_of(key):
    return get(key).json()["fields"].get("parent", {}).get("key")


# ---------------------------------------------------------------- WORKFLOW (run in order)

class TestJiraWorkflow:

    # 1. Create the items

    def test_01_create_epic(self):
        W["epic"] = create(item_fields(EPIC_TYPE, "epic"))
        f = get(W["epic"]).json()["fields"]
        assert f["issuetype"]["name"] == EPIC_TYPE

    def test_01b_create_second_epic(self):
        W["epic2"] = create(item_fields(EPIC_TYPE, "epic 2"))
        assert get(W["epic2"]).json()["fields"]["issuetype"]["name"] == EPIC_TYPE

    def test_02_create_feature_under_epic(self):
        W["feature"] = create(item_fields(FEATURE_TYPE, "feature", parent=W["epic"]))
        assert parent_of(W["feature"]) == W["epic"]

    def test_03_create_story_under_feature(self):
        W["story"] = create(item_fields(STORY_TYPE, "story", parent=W["epic"]))
        assert parent_of(W["story"]) == W["epic"]

    def test_04_create_task_under_epic(self):
        W["task"] = create(item_fields(TASK_TYPE, "task", parent=W["epic"]))
        assert parent_of(W["task"]) == W["epic"]

    def test_05_create_defect_under_epic(self):
        W["defect"] = create(item_fields(DEFECT_TYPE, "defect", parent=W["epic"]))
        assert parent_of(W["defect"]) == W["epic"]

    # 2. Create the subtasks under the Feature and the Story

    def test_06_create_subtasks_under_feature_and_story(self):
        W["feature_sub"] = create(subtask_fields(W["feature"], "feature subtask"))
        W["story_sub"] = create(subtask_fields(W["story"], "story subtask"))
        for key, parent in ((W["feature_sub"], W["feature"]), (W["story_sub"], W["story"])):
            f = get(key).json()["fields"]
            assert f["issuetype"]["subtask"] is True
            assert f["parent"]["key"] == parent

    def test_07_subtasks_listed_under_their_parents(self):
        assert W["feature_sub"] in children_of(W["feature"], expected=W["feature_sub"])
        assert W["story_sub"] in children_of(W["story"], expected=W["story_sub"])

    # 3. Edit all fields of every item and subtask

    def test_08_edit_all_fields(self):
        W["edited"] = {}
        for name in ("epic", "feature", "story", "task", "defect", "feature_sub", "story_sub"):
            key = W[name]
            code = uuid.uuid4().hex[:6]
            values = {"summary": f"{TAG} {name} edited {code}",
                      "priority": random_priority(),
                      "labels": [LABEL, f"edited-{code}"],
                      "description": f"Edited {name} description {code}",
                      "duedate": random_due_date()}
            fields = {"summary": values["summary"],
                      "priority": {"name": values["priority"]},
                      "labels": values["labels"],
                      "description": adf(values["description"]),
                      "duedate": values["duedate"]}
            r = update(key, fields)
            assert r.status_code == 204, f"{name} {key}: {r.status_code} {r.text}"
            W["edited"][name] = values

    def test_09_edited_fields_persist(self):
        assert len(W.get("edited", {})) == 7, "test_08 must edit all seven items before this check runs"
        for name, values in W["edited"].items():
            f = get(W[name]).json()["fields"]
            assert f["summary"] == values["summary"], name
            assert f["priority"]["name"] == values["priority"], name
            assert sorted(f["labels"]) == sorted(values["labels"]), name
            assert f["duedate"] == values["duedate"], name
            assert values["description"] in str(f["description"]), name

    # 4. Update the hierarchy

    def test_10_move_task_and_defect_under_epic2(self):
        r = update(W["task"], {"parent": {"key": W["epic2"]}})
        assert r.status_code == 204, r.text
        r = update(W["defect"], {"parent": {"key": W["epic2"]}})
        assert r.status_code == 204, r.text
        assert parent_of(W["task"]) == W["epic2"]
        assert parent_of(W["defect"]) == W["epic2"]

    def test_11_hierarchy_children_match_after_move(self):
        assert W["task"] in children_of(W["epic2"], expected=W["task"])
        assert W["defect"] in children_of(W["epic2"], expected=W["defect"])
        assert W["feature"] in children_of(W["epic"], expected=W["feature"])
        assert W["story"] in children_of(W["epic"], expected=W["story"])
        assert W["feature_sub"] in children_of(W["feature"], expected=W["feature_sub"])
        assert W["story_sub"] in children_of(W["story"], expected=W["story_sub"])

    # 5. Delete the subtasks, then the items

    def test_12_delete_subtasks(self):
        for key in (W["story_sub"], W["feature_sub"]):
            assert delete(key).status_code == 204
            assert get(key).status_code == 404

    def test_13_delete_items_leaf_first(self):
        for name in ("task", "defect", "story", "feature", "epic", "epic2"):
            assert delete(W[name]).status_code == 204, name
            assert get(W[name]).status_code == 404, name
