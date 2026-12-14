"use client";

import { Button, Flex, Stack, Text, TextArea } from "@sanity/ui";
import { useState } from "react";
import {
  useClient,
  type DocumentActionComponent,
  type DocumentActionProps,
  type DocumentActionsContext,
} from "sanity";
import { newCommentId } from "@/lib/comments/ids";
import { site } from "@/lib/site";
import { bustSanityCache } from "@/sanity/lib/bust-cache";
import type { CommentStatus } from "@/sanity/schema/comment";

// The buttons on a comment: approve, mark as spam, trash, and reply. They
// write the published comment directly, since comments are never drafted,
// and then clear the site's cache. The edge waits a few minutes before it
// clears, so a run of approvals costs CloudFront one invalidation.

const apiVersion = "2026-11-12";

type StoredComment = {
  _id: string;
  name?: string;
  status?: CommentStatus;
  post?: { _ref: string };
  parent?: { _ref: string };
};

function current(props: DocumentActionProps) {
  return (props.draft ?? props.published) as StoredComment | null;
}

function clearSoon() {
  void bustSanityCache({ soon: true });
}

function statusAction(
  status: CommentStatus,
  label: string,
  tone: "positive" | "caution" | "critical",
): DocumentActionComponent {
  const SetStatus: DocumentActionComponent = (props) => {
    const client = useClient({ apiVersion });
    const [busy, setBusy] = useState(false);
    const { onComplete } = props;

    if (!props.published || current(props)?.status === status) return null;

    return {
      label: busy ? "Saving…" : label,
      tone,
      disabled: busy,
      onHandle: async () => {
        setBusy(true);
        try {
          const transaction = client.transaction().patch(props.id, (patch) => patch.set({ status }));
          if (props.draft) transaction.patch(props.draft._id, (patch) => patch.set({ status }));
          await transaction.commit();
          clearSoon();
        } finally {
          setBusy(false);
          onComplete();
        }
      },
    };
  };
  SetStatus.displayName = `SetStatus(${status})`;
  return SetStatus;
}

// The studio's reply goes up at once, with the studio's badge. A reply to a
// reply joins the same thread, which is one level deep. Replying to a
// comment that waits approves it too.
const ReplyAction: DocumentActionComponent = (props) => {
  const client = useClient({ apiVersion });
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const comment = props.published as StoredComment | null;
  const { onComplete } = props;

  if (!comment?.post?._ref) return null;
  const post = comment.post._ref;
  const pending = current(props)?.status === "pending";

  async function send() {
    const body = text.trim();
    if (!body || !comment) return;
    setBusy(true);
    setFailed(false);
    try {
      const transaction = client.transaction().create({
        _id: newCommentId(),
        _type: "comment",
        status: "approved",
        post: { _type: "reference", _ref: post, _weak: true },
        parent: { _type: "reference", _ref: comment.parent?._ref ?? comment._id, _weak: true },
        name: site.name,
        body,
        byStudio: true,
      });
      if (pending) {
        transaction.patch(comment._id, (patch) => patch.set({ status: "approved" }));
        if (props.draft) {
          transaction.patch(props.draft._id, (patch) => patch.set({ status: "approved" }));
        }
      }
      await transaction.commit();
      clearSoon();
      setText("");
      setOpen(false);
      onComplete();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return {
    label: pending ? "Approve and reply" : "Reply",
    onHandle: () => setOpen(true),
    dialog: open && {
      type: "dialog",
      header: `Reply to ${comment.name ?? "this comment"}`,
      onClose: () => setOpen(false),
      content: (
        <Stack gap={4}>
          <Text size={1} muted>
            The reply shows on the post as {site.name}, with the studio&apos;s badge.
            {pending ? " This comment is approved with it." : ""}
          </Text>
          <TextArea
            rows={6}
            value={text}
            onChange={(event) => setText(event.currentTarget.value)}
            aria-label="Reply"
          />
          {failed ? (
            <Text size={1}>The reply was not saved. Try again.</Text>
          ) : null}
          <Flex justify="flex-end">
            <Button
              text={busy ? "Posting…" : "Post reply"}
              tone="primary"
              disabled={busy || !text.trim()}
              onClick={() => void send()}
            />
          </Flex>
        </Stack>
      ),
    },
  };
};
ReplyAction.displayName = "ReplyAction";

// Publishing an edit, or deleting, changes what a post shows.
function clearingAfter(action: DocumentActionComponent): DocumentActionComponent {
  const ClearingAfter: DocumentActionComponent = (props) => {
    const original = action(props);
    if (!original) return null;
    return {
      ...original,
      onHandle: () => {
        original.onHandle?.();
        clearSoon();
      },
    };
  };
  ClearingAfter.action = action.action;
  ClearingAfter.displayName = `ClearingAfter(${action.displayName ?? action.action ?? "action"})`;
  return ClearingAfter;
}

// A duplicate or a fresh document would get an ID outside comments., where
// the public could read it, and the settings are one document.
const kept = new Set(["publish", "discardChanges", "restore", "delete"]);

export function commentActions(
  previous: DocumentActionComponent[],
  context: DocumentActionsContext,
) {
  const builtIn = previous
    .filter((action) => action.action && kept.has(action.action))
    .filter((action) => context.schemaType === "comment" || action.action !== "delete")
    .map((action) =>
      action.action === "publish" || action.action === "delete" ? clearingAfter(action) : action,
    );

  if (context.schemaType !== "comment") return builtIn;

  return [
    statusAction("approved", "Approve", "positive"),
    ReplyAction,
    statusAction("spam", "Spam", "caution"),
    statusAction("trash", "Trash", "critical"),
    statusAction("pending", "Back to waiting", "caution"),
    ...builtIn,
  ];
}
