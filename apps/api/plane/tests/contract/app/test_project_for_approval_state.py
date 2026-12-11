# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""PROJECT_FOR_APPROVAL_STATE gives every new project a "For Approval" state in
the completed group, before Done; ensure_for_approval_states adds it to
existing projects."""

from io import StringIO

import pytest
from django.core.management import CommandError, call_command
from django.utils import timezone
from rest_framework import status

from plane.db.models import Project, State
from plane.utils.project_for_approval_state import ensure_for_approval_state


@pytest.fixture
def for_approval_on(settings):
    settings.PROJECT_FOR_APPROVAL_STATE = True
    return settings


def for_approval(project):
    return State.objects.filter(project=project, name="For Approval")


def make_project(workspace, identifier, states=(("Done", "completed", 45000),)):
    project = Project.objects.create(name=f"Project {identifier}", identifier=identifier, workspace=workspace)
    for name, group, sequence in states:
        State.objects.create(name=name, group=group, sequence=sequence, color="#000000", project=project)
    return project


def assert_before_done(project):
    state = for_approval(project).get()
    assert state.group == "completed"
    assert state.color == "#7bdcb5"
    assert state.slug == "for-approval"
    assert state.default is False
    assert state.sequence < State.objects.get(project=project, name="Done").sequence


@pytest.mark.contract
@pytest.mark.django_db
class TestProjectCreation:
    def test_app_api_adds_it(self, for_approval_on, session_client, workspace, create_user):
        response = session_client.post(
            f"/api/workspaces/{workspace.slug}/projects/", {"name": "Approvals", "identifier": "APR"}, format="json"
        )

        assert response.status_code == status.HTTP_201_CREATED
        project = Project.objects.get(id=response.data["id"])
        assert_before_done(project)
        assert for_approval(project).get().created_by == create_user
        assert State.objects.filter(project=project).count() == 6

    def test_external_api_adds_it(self, for_approval_on, api_key_client, workspace):
        response = api_key_client.post(
            f"/api/v1/workspaces/{workspace.slug}/projects/", {"name": "Approvals", "identifier": "APR"}, format="json"
        )

        assert response.status_code == status.HTTP_201_CREATED
        assert_before_done(Project.objects.get(id=response.data["id"]))

    def test_off_adds_nothing(self, settings, session_client, workspace):
        settings.PROJECT_FOR_APPROVAL_STATE = False

        response = session_client.post(
            f"/api/workspaces/{workspace.slug}/projects/", {"name": "Approvals", "identifier": "APR"}, format="json"
        )

        assert response.status_code == status.HTTP_201_CREATED
        assert not for_approval(Project.objects.get(id=response.data["id"])).exists()


@pytest.mark.contract
@pytest.mark.django_db
class TestEnsureForApprovalState:
    def test_adds_it_only_where_missing(self, workspace):
        missing = make_project(workspace, "MIS")
        archived = make_project(workspace, "ARC")
        Project.objects.filter(id=archived.id).update(archived_at=timezone.now())
        lowercase = make_project(workspace, "LOW", states=(("For approval", "completed", 100),))

        projects = ensure_for_approval_state(workspace_id=workspace.id)

        assert {project.id for project in projects} == {missing.id, archived.id}
        assert_before_done(missing)
        assert_before_done(archived)
        assert State.objects.filter(project=lowercase).count() == 1

        # A second run finds nothing to do
        assert ensure_for_approval_state(workspace_id=workspace.id) == []
        assert for_approval(missing).count() == 1

    def test_project_without_completed_states(self, workspace):
        project = make_project(workspace, "NOC", states=())

        ensure_for_approval_state(project_ids=[project.id])

        assert for_approval(project).get().sequence == 44000

    def test_readds_a_deleted_one(self, workspace):
        project = make_project(workspace, "DEL", states=(("For Approval", "completed", 100),))
        for_approval(project).update(deleted_at=timezone.now())

        ensure_for_approval_state(project_ids=[project.id])

        assert for_approval(project).count() == 1


@pytest.mark.contract
@pytest.mark.django_db
class TestCommand:
    def test_dry_run_writes_nothing(self, workspace):
        project = make_project(workspace, "DRY")
        out = StringIO()

        call_command("ensure_for_approval_states", "--dry-run", stdout=out)

        assert "DRY" in out.getvalue()
        assert "Would add a For Approval state to 1 project(s)" in out.getvalue()
        assert not for_approval(project).exists()

    def test_adds_it(self, workspace):
        project = make_project(workspace, "RUN")
        out = StringIO()

        call_command("ensure_for_approval_states", "--workspace", workspace.slug, stdout=out)

        assert "Added a For Approval state to 1 project(s)" in out.getvalue()
        assert_before_done(project)

    def test_unknown_workspace(self, db):
        with pytest.raises(CommandError, match="does not exist"):
            call_command("ensure_for_approval_states", "--workspace", "nope")
