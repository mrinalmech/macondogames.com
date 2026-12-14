import { createElement, type ReactElement } from "react";
import type { DocumentActionComponent, DocumentActionDescription, DocumentActionProps } from "sanity";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { bustSanityCache } from "@/sanity/lib/bust-cache";
import { clearingAfter } from "./comment-actions";

vi.mock("sanity", () => ({ useClient: vi.fn() }));
vi.mock("@sanity/ui", () => ({}));
vi.mock("@/sanity/lib/bust-cache", () => ({ bustSanityCache: vi.fn() }));

const props = {} as DocumentActionProps;

function action(name: string, description: DocumentActionDescription) {
  const component: DocumentActionComponent = () => description;
  component.action = name as DocumentActionComponent["action"];
  return component;
}

type Confirming = { onConfirm: (...args: unknown[]) => void };

describe("the Studio's Delete on a comment", () => {
  beforeEach(() => vi.mocked(bustSanityCache).mockReset());

  // Delete's click only opens Sanity's dialog. Clearing then found nothing
  // changed, and the deletion itself never cleared the blog.
  it("clears the blog once the delete is confirmed, not when its dialog opens", () => {
    const deleteNow = vi.fn();
    const asked = clearingAfter(
      action("delete", { label: "Delete", onHandle: vi.fn() }),
    )(props) as DocumentActionDescription;
    asked.onHandle?.();
    expect(bustSanityCache).not.toHaveBeenCalled();

    const open = clearingAfter(
      action("delete", {
        label: "Delete",
        dialog: { type: "custom", component: createElement("div", { onConfirm: deleteNow }) },
      }),
    )(props) as DocumentActionDescription;
    const dialog = open.dialog as { component: ReactElement<Confirming> };
    // The dialog hands Sanity's confirm what it needs to delete.
    dialog.component.props.onConfirm({ totalReferenceCount: 0 });

    expect(deleteNow).toHaveBeenCalledWith({ totalReferenceCount: 0 });
    expect(bustSanityCache).toHaveBeenCalledExactlyOnceWith({ comment: true });
  });

  it("clears the blog when an edit is published", () => {
    const publish = vi.fn();
    const wrapped = clearingAfter(action("publish", { label: "Publish", onHandle: publish }))(
      props,
    ) as DocumentActionDescription;
    wrapped.onHandle?.();

    expect(publish).toHaveBeenCalledOnce();
    expect(bustSanityCache).toHaveBeenCalledExactlyOnceWith({ comment: true });
  });
});
