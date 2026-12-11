# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Test Settings"""

from .common import *  # noqa

DEBUG = True

# Upstream tests expect workspace members to stay out of projects they were not
# added to; the auto-membership tests switch it on themselves
PROJECT_AUTO_MEMBERSHIP = False

# Upstream tests expect exactly the default states on a new project; the
# For Approval tests switch it on themselves
PROJECT_FOR_APPROVAL_STATE = False

# Send it in a dummy outbox
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"

INSTALLED_APPS.append(  # noqa
    "plane.tests"
)
