# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Give every project a "For Approval" state, in the completed group before Done.

New projects get it on creation unless ``PROJECT_FOR_APPROVAL_STATE`` is turned
off; ``manage.py ensure_for_approval_states`` adds it to existing projects.

A project already has it when it has a state of that name in any letter case.
"""

# Django imports
from django.conf import settings
from django.db import transaction
from django.db.models import Exists, OuterRef, Subquery

# Module imports
from plane.db.models import Project, State, StateGroup
from plane.utils.exception_logger import log_exception


FOR_APPROVAL_STATE = {
    "name": "For Approval",
    "slug": "for-approval",
    "color": "#7bdcb5",
    "group": StateGroup.COMPLETED.value,
}
# Placed this far before the project's first completed state (Done), or at this
# sequence when the project has no completed state
SEQUENCE_GAP = 1000
FALLBACK_SEQUENCE = 44000


def projects_missing_for_approval_state(*, workspace_id=None, project_ids=None):
    """Projects (archived ones too) without a "For Approval" state, annotated
    with ``first_completed_sequence``."""
    projects = Project.objects.annotate(
        has_for_approval=Exists(
            State.objects.filter(project_id=OuterRef("pk"), name__iexact=FOR_APPROVAL_STATE["name"])
        ),
        first_completed_sequence=Subquery(
            State.objects.filter(project_id=OuterRef("pk"), group=StateGroup.COMPLETED.value)
            .order_by("sequence")
            .values("sequence")[:1]
        ),
    ).filter(has_for_approval=False)
    if workspace_id is not None:
        projects = projects.filter(workspace_id=workspace_id)
    if project_ids is not None:
        projects = projects.filter(id__in=project_ids)
    return projects.order_by("identifier")


def ensure_for_approval_state(*, workspace_id=None, project_ids=None, actor=None, dry_run=False):
    """Create the missing states and return the projects that got one (or
    would, with ``dry_run``)."""
    projects = list(projects_missing_for_approval_state(workspace_id=workspace_id, project_ids=project_ids))
    if dry_run or not projects:
        return projects

    State.objects.bulk_create(
        [
            State(
                **FOR_APPROVAL_STATE,
                sequence=(
                    FALLBACK_SEQUENCE
                    if project.first_completed_sequence is None
                    else project.first_completed_sequence - SEQUENCE_GAP
                ),
                project_id=project.id,
                workspace_id=project.workspace_id,
                created_by=actor,
            )
            for project in projects
        ],
        batch_size=500,
        ignore_conflicts=True,
    )
    return projects


def add_for_approval_state(project_id, actor=None):
    """Hook for project creation: a no-op unless ``PROJECT_FOR_APPROVAL_STATE``
    is on, and never fails the calling request."""
    if not settings.PROJECT_FOR_APPROVAL_STATE:
        return
    try:
        # A savepoint, so a failure here leaves the caller's transaction usable
        with transaction.atomic():
            ensure_for_approval_state(project_ids=[project_id], actor=actor)
    except Exception as e:
        log_exception(e)
