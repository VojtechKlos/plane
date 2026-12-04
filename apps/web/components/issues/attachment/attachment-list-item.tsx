/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { observer } from "mobx-react";

import { useTranslation } from "@plane/i18n";
import { DeleteOutline, DownloadOutline, MoreHorizontalOutline } from "@makeplane/propel/icons";
import { Tooltip } from "@makeplane/propel/components/tooltip";
import type { TIssueServiceType } from "@plane/types";
import { EIssueServiceType } from "@plane/types";
// ui
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { convertBytesToSize, getFileExtension, getFileName, getFileURL } from "@plane/utils";
// components
//
import { ButtonAvatars } from "@/components/dropdowns/member/avatar";
import { getFileIcon } from "@/components/icons";
// helpers
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useMember } from "@/hooks/store/use-member";
import { usePlatformOS } from "@/hooks/use-platform-os";
// local imports
import {
  downloadAttachment,
  formatAttachmentUploadedAt,
  getAttachmentInlineURL,
  isPreviewableImageAttachment,
} from "./helper";

type TIssueAttachmentsListItem = {
  attachmentId: string;
  disabled?: boolean;
  issueServiceType?: TIssueServiceType;
};

export const IssueAttachmentsListItem = observer(function IssueAttachmentsListItem(props: TIssueAttachmentsListItem) {
  const { t, currentLocale } = useTranslation();
  // props
  const { attachmentId, disabled, issueServiceType = EIssueServiceType.ISSUES } = props;
  // store hooks
  const { getUserDetails } = useMember();
  const {
    attachment: { getAttachmentById },
    toggleDeleteAttachmentModal,
    toggleAttachmentLightbox,
  } = useIssueDetail(issueServiceType);
  // states
  const [hasThumbnailFailed, setHasThumbnailFailed] = useState(false);
  // derived values
  const attachment = attachmentId ? getAttachmentById(attachmentId) : undefined;
  const fileName = getFileName(attachment?.attributes.name ?? "");
  const fileExtension = getFileExtension(attachment?.attributes.name ?? "");
  const fileIcon = getFileIcon(fileExtension, 18);
  const fileURL = getFileURL(attachment?.asset_url ?? "");
  const isImage = isPreviewableImageAttachment(attachment);
  const thumbnailURL = attachment && isImage && !hasThumbnailFailed ? getAttachmentInlineURL(attachment) : undefined;
  const uploaderName = attachment?.created_by ? getUserDetails(attachment.created_by)?.display_name : undefined;
  const uploadedAt = attachment ? formatAttachmentUploadedAt(attachment, currentLocale) : undefined;
  // hooks
  const { isMobile } = usePlatformOS();

  if (!attachment) return <></>;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isImage) toggleAttachmentLightbox(attachmentId);
          else window.open(fileURL, "_blank");
        }}
      >
        <div className="group flex items-center justify-between gap-3 px-3 py-2 hover:bg-surface-2">
          <div className="flex min-w-0 items-center gap-3 text-13">
            <div className="flex shrink-0 items-center gap-3">
              {thumbnailURL ? (
                <img
                  src={thumbnailURL}
                  alt=""
                  loading="lazy"
                  className="size-7 shrink-0 rounded-sm object-cover"
                  onError={() => setHasThumbnailFailed(true)}
                />
              ) : (
                fileIcon
              )}
            </div>
            <div className="flex min-w-0 flex-col items-start text-left">
              <Tooltip label={`${fileName}.${fileExtension}`} layout="stacked" disabled={isMobile}>
                <p className="max-w-full truncate font-medium text-secondary">{`${fileName}.${fileExtension}`}</p>
              </Tooltip>
              <p className="max-w-full truncate text-11 text-placeholder">
                {[convertBytesToSize(attachment.attributes.size), uploaderName, uploadedAt].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {attachment?.created_by && (
              <div className="flex items-center justify-center">
                <ButtonAvatars showTooltip userIds={attachment?.created_by} />
              </div>
            )}

            {/* The whole row is a button that opens the attachment, so the menu's own
                activation must not reach it. */}
            <div
              role="presentation"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") e.stopPropagation();
              }}
            >
              <Menu>
                {/* Icon-only trigger, so it needs an explicit accessible name. */}
                <MenuTrigger
                  render={
                    <IconButton
                      variant="ghost"
                      size="sm"
                      aria-label={t("aria_labels.common.more_actions")}
                      icon={<Icon icon={MoreHorizontalOutline} />}
                    />
                  }
                />
                <MenuContent side="bottom" align="end">
                  <MenuItem
                    icon={<Icon icon={DownloadOutline} />}
                    label={t("attachment.download")}
                    onClick={() => downloadAttachment(attachment)}
                  />
                  <MenuItem
                    icon={<Icon icon={DeleteOutline} />}
                    label={t("common.actions.delete")}
                    disabled={disabled}
                    onClick={() => {
                      toggleDeleteAttachmentModal(attachmentId);
                    }}
                  />
                </MenuContent>
              </Menu>
            </div>
          </div>
        </div>
      </button>
    </>
  );
});
