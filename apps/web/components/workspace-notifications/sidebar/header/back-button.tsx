/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useLocation, useNavigate } from "react-router";
import { ChevronLeftOutline } from "@makeplane/propel/icons";
// plane imports
import { useTranslation } from "@plane/i18n";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Tooltip } from "@makeplane/propel/components/tooltip";
// hooks
import { usePlatformOS } from "@/hooks/use-platform-os";

type TNotificationsBackButton = {
  workspaceSlug: string;
};

/**
 * The notifications page hides the app sidebar, so this is the way out: back to wherever the user
 * came from, or to the workspace home when the page was opened directly (no in-app history).
 */
export function NotificationsBackButton(props: TNotificationsBackButton) {
  const { workspaceSlug } = props;
  const { t } = useTranslation();
  const { isMobile } = usePlatformOS();
  const location = useLocation();
  const navigate = useNavigate();

  const handleBack = () => {
    // React Router keys the first entry of the session "default"; anything else has a previous entry
    if (location.key !== "default") void navigate(-1);
    else void navigate(`/${workspaceSlug}/`);
  };

  return (
    <Tooltip label={t("common.go_back")} side="bottom" disabled={isMobile}>
      <IconButton
        size="sm"
        variant="ghost"
        icon={<Icon icon={ChevronLeftOutline} />}
        aria-label={t("common.go_back")}
        onClick={handleBack}
      />
    </Tooltip>
  );
}
