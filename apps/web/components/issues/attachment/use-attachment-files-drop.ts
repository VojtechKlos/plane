/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useCallback } from "react";
import type { FileRejection } from "react-dropzone";
import { setToast } from "@plane/blocks/toast";
import { useTranslation } from "@plane/i18n";
// hooks
import { useFileSize } from "@/hooks/use-file-size";
// types
import type { TAttachmentOperations } from "../issue-detail-widgets/attachments/helper";

type TUseAttachmentFilesDrop = {
  workspaceSlug: string;
  attachmentOperations: Pick<TAttachmentOperations, "createMany">;
  /** Runs once every accepted file has finished uploading, successfully or not. */
  onSettled?: () => void;
};

/**
 * The react-dropzone `onDrop` for work item attachments: uploads every accepted file at once and
 * reports the files over the size limit, which are skipped. Upload results are toasted by `createMany`.
 */
export const useAttachmentFilesDrop = ({ workspaceSlug, attachmentOperations, onSettled }: TUseAttachmentFilesDrop) => {
  const { t } = useTranslation();
  const { maxFileSize } = useFileSize();

  return useCallback(
    (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
      if (rejectedFiles.length > 0) {
        setToast({
          type: "error",
          title: t("toast.error"),
          message: t("attachment.files_too_large", {
            count: rejectedFiles.length,
            size: maxFileSize / 1024 / 1024,
            names: rejectedFiles.map(({ file }) => file.name).join(", "),
          }),
        });
      }

      if (acceptedFiles.length === 0 || !workspaceSlug) return;
      attachmentOperations
        .createMany(acceptedFiles)
        .catch(() => {
          // Already reported by the upload toast.
        })
        .finally(() => onSettled?.());
    },
    [attachmentOperations, maxFileSize, onSettled, t, workspaceSlug]
  );
};
