# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

# Django imports
from django.core.management import BaseCommand, CommandError

# Module imports
from plane.db.models import Workspace
from plane.utils.project_for_approval_state import ensure_for_approval_state


class Command(BaseCommand):
    help = (
        'Add a "For Approval" state (completed group, before Done) to every project, archived ones too, '
        "that has no state of that name. Runs whether or not PROJECT_FOR_APPROVAL_STATE is on."
    )

    def add_arguments(self, parser):
        parser.add_argument("--workspace", type=str, help="only this workspace slug")
        parser.add_argument("--dry-run", action="store_true", help="report what would change without writing")

    def handle(self, *args, **options):
        workspaces = Workspace.objects.all()
        slug = (options.get("workspace") or "").strip()
        if slug:
            workspaces = workspaces.filter(slug=slug)
            if not workspaces.exists():
                raise CommandError(f"Workspace '{slug}' does not exist")

        dry_run = options["dry_run"]
        total = 0
        for workspace in workspaces:
            projects = ensure_for_approval_state(workspace_id=workspace.id, dry_run=dry_run)
            for project in projects:
                self.stdout.write(f"{workspace.slug}: {project.identifier}  {project.name}")
            total += len(projects)

        self.stdout.write(
            self.style.SUCCESS(f"{'Would add' if dry_run else 'Added'} a For Approval state to {total} project(s)")
        )
