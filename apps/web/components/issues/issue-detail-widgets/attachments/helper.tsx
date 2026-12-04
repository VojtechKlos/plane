/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useMemo } from "react";
import { setPromiseToast, setToast } from "@plane/blocks/toast";
import { useTranslation } from "@plane/i18n";
import type { TIssueServiceType } from "@plane/types";
import { EIssueServiceType } from "@plane/types";
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
// types
import type { TAttachmentUploadStatus } from "@/store/issue/issue-details/attachment.store";

export type TAttachmentOperations = {
  create: (file: File) => Promise<void>;
  /** Uploads the files in parallel with one summary toast; rejects if any of them failed. */
  createMany: (files: File[]) => Promise<void>;
  remove: (attachmentId: string) => Promise<void>;
};

export type TAttachmentSnapshot = {
  uploadStatus: TAttachmentUploadStatus[] | undefined;
};

export type TAttachmentHelpers = {
  operations: TAttachmentOperations;
  snapshot: TAttachmentSnapshot;
};

export const useAttachmentOperations = (
  workspaceSlug: string,
  projectId: string,
  issueId: string,
  issueServiceType: TIssueServiceType = EIssueServiceType.ISSUES
): TAttachmentHelpers => {
  const { t } = useTranslation();
  const {
    attachment: { createAttachment, removeAttachment, getAttachmentsUploadStatusByIssueId },
  } = useIssueDetail(issueServiceType);

  const attachmentOperations: TAttachmentOperations = useMemo(() => {
    const create = async (file: File) => {
      if (!workspaceSlug || !projectId || !issueId) throw new Error("Missing required fields");
      const attachmentUploadPromise = createAttachment(workspaceSlug, projectId, issueId, file);
      setPromiseToast(attachmentUploadPromise, {
        loading: "Uploading attachment...",
        success: {
          title: "Attachment uploaded",
          message: () => "The attachment has been successfully uploaded",
        },
        error: {
          title: "Attachment not uploaded",
          message: () => "The attachment could not be uploaded",
        },
      });

      await attachmentUploadPromise;
    };

    return {
      create,
      createMany: async (files) => {
        if (files.length === 0) return;
        if (files.length === 1) return create(files[0]);
        if (!workspaceSlug || !projectId || !issueId) throw new Error("Missing required fields");
        const count = files.length;
        let failed = 0;
        const uploadsPromise = (async () => {
          const results = await Promise.allSettled(
            files.map((file) => createAttachment(workspaceSlug, projectId, issueId, file))
          );
          failed = results.filter((result) => result.status === "rejected").length;
          if (failed > 0) throw new Error(`${failed} of ${count} attachments could not be uploaded`);
        })();
        setPromiseToast(uploadsPromise, {
          loading: t("attachment.upload_many.loading", { count }),
          success: {
            title: t("attachment.upload_many.success_title"),
            message: () => t("attachment.upload_many.success", { count }),
          },
          error: {
            title: t("attachment.upload_many.error_title"),
            message: () => t("attachment.upload_many.error", { failed, count }),
          },
        });

        await uploadsPromise;
      },
      remove: async (attachmentId) => {
        try {
          if (!workspaceSlug || !projectId || !issueId) throw new Error("Missing required fields");
          await removeAttachment(workspaceSlug, projectId, issueId, attachmentId);
          setToast({
            message: "The attachment has been successfully removed",
            type: "success",
            title: "Attachment removed",
          });
        } catch (_error) {
          setToast({
            message: "The Attachment could not be removed",
            type: "error",
            title: "Attachment not removed",
          });
        }
      },
    };
  }, [workspaceSlug, projectId, issueId, createAttachment, removeAttachment, t]);
  const attachmentsUploadStatus = getAttachmentsUploadStatusByIssueId(issueId);

  return {
    operations: attachmentOperations,
    snapshot: { uploadStatus: attachmentsUploadStatus },
  };
};
