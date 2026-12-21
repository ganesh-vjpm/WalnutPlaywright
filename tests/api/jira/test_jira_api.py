"""
Jira Cloud REST API v3 happy-path workflow (project JW1 by default).

One ordered workflow, run top to bottom:
  1. Create two Epics, then Feature under Epic 1, Story under Epic 1, Task and Defect under Epic 1
  2. Create a Sub-task under the Feature and under the Story
  3. Edit the fields of every item and subtask
  4. Update the hierarchy (Task and Defect move under Epic 2)
  5. Delete the subtasks, then the items, leaf first

All created issues carry a per-run tag in the summary. Anything the workflow did not
delete is removed at the end of the session, even when a step fails.

Environments (JIRA_ENV):
  prod -> https://ganeshrvjpm-prod1.atlassian.net    (default)
  qa   -> https://ganeshrvjpm-qa1.atlassian.net
JIRA_BASE_URL overrides the URL when set.

Run (PowerShell):
  $env:JIRA_ENV="prod"
  $env:JIRA_EMAIL="ganeshrvjpm@gmail.com"
  $env:JIRA_API_TOKEN="<api token from id.atlassian.com>"
  $env:JIRA_PROJECT_KEY="JW1"
  $env:JIRA_ALLOW_WRITE="1"      # required: these tests create and delete real issues
  pip install pytest requests
  pytest -v tests/api/jira/test_jira_api.py

Issue-type names (defaults shown; override if JW1 names them differently):
  JIRA_EPIC_TYPE=Epic  JIRA_FEATURE_TYPE=Feature  JIRA_STORY_TYPE=Story
  JIRA_TASK_TYPE=Task  JIRA_DEFECT_TYPE=Bug  JIRA_SUBTASK_TYPE=Sub-task

Hierarchy in JW1: Epic is the top level. Task, Story, Feature and Bug can only sit under an Epic.
Sub-task can sit under any of them.
"""

import datetime
import os
import random
import time
import uuid

import pytest
import requests
from requests.auth import HTTPBasicAuth

JIRA_URLS = {
    "qa": "https://ganeshrvjpm-qa1.atlassian.net",
    "prod": "https://ganeshrvjpm-prod1.atlassian.net",
}
ENV = os.environ.get("JIRA_ENV", "prod").lower()
if ENV not in JIRA_URLS:
    pytest.skip(f"JIRA_ENV must be one of: {', '.join(JIRA_URLS)}", allow_module_level=True)

BASE = os.environ.get("JIRA_BASE_URL", JIRA_URLS[ENV]).rstrip("/")
EMAIL = os.environ.get("JIRA_EMAIL", "")
TOKEN = os.environ.get("JIRA_API_TOKEN", "")
PROJECT = os.environ.get("JIRA_PROJECT_KEY", "JW1")
EPIC_TYPE = os.environ.get("JIRA_EPIC_TYPE", "Epic")
FEATURE_TYPE = os.environ.get("JIRA_FEATURE_TYPE", "Feature")
STORY_TYPE = os.environ.get("JIRA_STORY_TYPE", "Story")
TASK_TYPE = os.environ.get("JIRA_TASK_TYPE", "Task")
DEFECT_TYPE = os.environ.get("JIRA_DEFECT_TYPE", "Bug")
SUBTASK_TYPE = os.environ.get("JIRA_SUBTASK_TYPE", "Sub-task")

if os.environ.get("JIRA_ALLOW_WRITE") != "1":
    pytest.skip("Set JIRA_ALLOW_WRITE=1 to run tests that create and delete issues",
                allow_module_level=True)
if not (EMAIL and TOKEN):
    pytest.skip("Set JIRA_EMAIL and JIRA_API_TOKEN", allow_module_level=True)

RUN_ID = uuid.uuid4().hex[:8]
TAG = f"[APITEST-{RUN_ID}]"
LABEL = f"api-test-{RUN_ID}"
PRIORITIES = ["High", "Medium", "Low"]
TIMEOUT = 30
SEARCH_WAIT_S = 30  # Jira search can lag a few seconds behind a create

session = requests.Session()
session.auth = HTTPBasicAuth(EMAIL, TOKEN)
session.headers.update({"Accept": "application/json", "Content-Type": "application/json"})

CREATED = []  # every key this run created; used for teardown
W = {}        # keys and expected values shared by the ordered workflow steps


def url(path):
    return f"{BASE}/rest/api/3{path}"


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
